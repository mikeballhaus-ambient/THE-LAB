import { afterEach, beforeEach, describe, expect, test } from '@jest/globals';
import {
  LAB_TODO_ID_MARKER,
  listLabHostTodoHintLinesForChatSession,
  resolveLabOwmTodoContextFromList,
  syncLabOwmTodosForChatSession,
} from '@/backend/ecan/lab-owm-todo-sync';
import { syncTodoLists } from '@/backend/mcp/mcp-servers/todo-list/todo-list-mcp-server';
import type { TodoList } from '@/shared/types';

describe('lab ECAN todo_list ↔ OWM sync', () => {
  const prevFlag = process.env.LAB_ECAN_REFERENCE;
  const sessionId = 'lab-ecan-todo-sync-session';

  beforeEach(() => {
    syncTodoLists(sessionId, []);
  });

  afterEach(() => {
    syncTodoLists(sessionId, []);
    if (prevFlag !== undefined) process.env.LAB_ECAN_REFERENCE = prevFlag;
    else delete process.env.LAB_ECAN_REFERENCE;
  });

  test('resolve context uses parentSessionId for delegate scope', () => {
    const list = {
      todoListId: 'l1',
      sessionId: 'child-1',
      parentSessionId: 'parent-1',
      name: 'Child',
      items: [],
      completed: false,
    } satisfies TodoList;
    expect(resolveLabOwmTodoContextFromList(list)).toEqual({
      owmSessionId: 'parent-1',
      agentScope: 'delegate.child-1',
    });
    expect(LAB_TODO_ID_MARKER).toBe('labTodoId=');
  });

  test('host SoT flattens to Neural hint lines with host item ids', () => {
    process.env.LAB_ECAN_REFERENCE = '0';
    const list: TodoList = {
      todoListId: 'list-1',
      sessionId,
      name: 'Plan',
      items: [
        {
          itemId: 'item-a',
          item: 'Write tests',
          itemData: 'detail',
          completed: false,
        },
        {
          itemId: 'item-b',
          item: 'Ship',
          itemData: '',
          completed: true,
        },
      ],
      completed: false,
    };
    syncTodoLists(sessionId, [list]);

    const hints = listLabHostTodoHintLinesForChatSession(sessionId);
    expect(hints).toEqual([
      { id: 'item-a', title: 'Write tests', status: 'pending' },
      { id: 'item-b', title: 'Ship', status: 'done' },
    ]);
  });

  test('sync is a no-op when ECAN flag is off', () => {
    process.env.LAB_ECAN_REFERENCE = '0';
    syncTodoLists(sessionId, [
      {
        todoListId: 'list-1',
        sessionId,
        name: 'Plan',
        items: [
          {
            itemId: 'item-a',
            item: 'Nope',
            itemData: '',
            completed: false,
          },
        ],
        completed: false,
      },
    ]);
    expect(() => syncLabOwmTodosForChatSession(sessionId)).not.toThrow();
  });
});
