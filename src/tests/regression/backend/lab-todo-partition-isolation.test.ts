import { afterEach, beforeAll, describe, expect, test } from '@jest/globals';
import MCPToolRegistry from '@/backend/mcp/mcp-tool';
import {
  clearLabDelegationRegistry,
  registerLabDelegationChild,
} from '@/backend/ecan/lab-owm-session-scope';
import { MCPUtils } from '@/backend/utils/mcp-utils';
import {
  syncTodoLists,
  todoListMcpServer,
  todoListToolsManifest,
} from '@/backend/mcp/mcp-servers/todo-list/todo-list-mcp-server';
import type { TodoList } from '@/shared/types';

const SESSION_A = 'lab-todo-partition-session-a';
const SESSION_B = 'lab-todo-partition-session-b';

describe('lab session todo partition isolation', () => {
  const registry = MCPToolRegistry.getInstance();
  const mcpUtils = new MCPUtils();

  beforeAll(() => {
    registry.registerMCPServer(todoListMcpServer, todoListToolsManifest);
  });

  afterEach(() => {
    syncTodoLists(SESSION_A, []);
    syncTodoLists(SESSION_B, []);
    clearLabDelegationRegistry();
  });

  test('fetchTodoListItems returns only lists for the requested session', async () => {
    const listA: TodoList = {
      todoListId: 'list-a',
      sessionId: SESSION_A,
      name: 'A',
      items: [],
      completed: false,
    };
    const listB: TodoList = {
      todoListId: 'list-b',
      sessionId: SESSION_B,
      name: 'B',
      items: [],
      completed: false,
    };
    syncTodoLists(SESSION_A, [listA]);
    syncTodoLists(SESSION_B, [listB]);

    const result = await mcpUtils.fetchTodoListItems(SESSION_B, 1);
    expect(result.success).toBe(true);
    const parsed = JSON.parse(result.content) as TodoList[];
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.todoListId).toBe('list-b');
    expect(parsed[0]?.sessionId).toBe(SESSION_B);
  });

  test('todo_list_list_todo_lists is scoped per session', async () => {
    syncTodoLists(SESSION_A, [
      {
        todoListId: 'list-a',
        sessionId: SESSION_A,
        name: 'A',
        items: [],
        completed: false,
      },
    ]);
    syncTodoLists(SESSION_B, []);

    const listTool = registry.getTool('todo_list_list_todo_lists', 1);
    expect(listTool).not.toBeNull();
    const response = await listTool!.execute({ sessionId: SESSION_B });
    const parsed = JSON.parse(response.content as string) as TodoList[];
    expect(parsed).toEqual([]);
  });

  test('add_todo_item rejects foreign todoListId for this session', async () => {
    syncTodoLists(SESSION_A, [
      {
        todoListId: 'list-a',
        sessionId: SESSION_A,
        name: 'A',
        items: [],
        completed: false,
      },
    ]);

    const addTool = registry.getTool('todo_list_add_todo_item', 1);
    const response = await addTool!.execute({
      sessionId: SESSION_B,
      todoListId: 'list-a',
      itemId: 'item-1',
      item: 'Nope',
      itemData: '',
    });
    expect(response.success).toBe(false);
    expect(String(response.content)).toContain('does not exist');
  });

  test('delegate child partition isolates lists from parent root', async () => {
    const parent = SESSION_A;
    const child = SESSION_B;
    registerLabDelegationChild({ childSessionId: child, parentSessionId: parent });

    syncTodoLists(parent, [
      {
        todoListId: 'parent-list',
        sessionId: parent,
        name: 'Parent',
        items: [],
        completed: false,
      },
    ]);
    syncTodoLists(child, [
      {
        todoListId: 'child-list',
        sessionId: child,
        parentSessionId: parent,
        name: 'Child',
        items: [],
        completed: false,
      },
    ]);

    const listParent = registry.getTool('todo_list_list_todo_lists', 1);
    const parentLists = JSON.parse(
      (await listParent!.execute({ sessionId: parent })).content as string,
    ) as TodoList[];
    expect(parentLists.map((l) => l.todoListId)).toEqual(['parent-list']);

    const childLists = JSON.parse(
      (await listParent!.execute({ sessionId: child })).content as string,
    ) as TodoList[];
    expect(childLists.map((l) => l.todoListId)).toEqual(['child-list']);
  });

  test('duplicate create_list in same chat tab upserts without clearing items', async () => {
    const create = registry.getTool('todo_list_create_list', 1);
    expect(create).toBeDefined();
    const params = {
      sessionId: SESSION_A,
      name: 'Random Tasks',
      todoListId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    };
    const first = await create!.execute(params);
    expect(first.success).toBe(true);
    await registry.getTool('todo_list_add_todo_item', 1)!.execute({
      sessionId: SESSION_A,
      todoListId: params.todoListId,
      itemId: 'item-1',
      item: 'Keep me',
      itemData: '',
    });
    const second = await create!.execute({ ...params, name: 'Renamed Tasks' });
    expect(second.success).toBe(true);
    const upserted = JSON.parse(second.content) as TodoList;
    expect(upserted.name).toBe('Renamed Tasks');
    expect(upserted.items).toHaveLength(1);
    expect(upserted.items[0]?.item).toBe('Keep me');
    const listed = JSON.parse(
      (await registry.getTool('todo_list_list_todo_lists', 1)!.execute({ sessionId: SESSION_A }))
        .content as string,
    ) as TodoList[];
    expect(listed).toHaveLength(1);
    expect(listed[0]?.todoListId).toBe(params.todoListId);
  });

  test('same todoListId in two chat sessions are independent lists', async () => {
    const create = registry.getTool('todo_list_create_list', 1);
    const listId = 'cross-session-list-id';
    syncTodoLists(SESSION_A, [
      {
        todoListId: listId,
        sessionId: SESSION_A,
        name: 'On A',
        items: [
          {
            itemId: 'item-a',
            item: 'Carry',
            itemData: '',
            completed: false,
          },
        ],
        completed: false,
      },
    ]);
    const result = await create!.execute({
      sessionId: SESSION_B,
      name: 'On B',
      todoListId: listId,
    });
    expect(result.success).toBe(true);
    const parsed = JSON.parse(result.content) as TodoList;
    expect(parsed.sessionId).toBe(SESSION_B);
    expect(parsed.name).toBe('On B');
    expect(parsed.items).toEqual([]);
    const listedA = JSON.parse(
      (await registry.getTool('todo_list_list_todo_lists', 1)!.execute({ sessionId: SESSION_A }))
        .content as string,
    ) as TodoList[];
    expect(listedA).toHaveLength(1);
    expect(listedA[0]?.items[0]?.item).toBe('Carry');
    const listedB = JSON.parse(
      (await registry.getTool('todo_list_list_todo_lists', 1)!.execute({ sessionId: SESSION_B }))
        .content as string,
    ) as TodoList[];
    expect(listedB).toHaveLength(1);
    expect(listedB[0]?.name).toBe('On B');
  });
});