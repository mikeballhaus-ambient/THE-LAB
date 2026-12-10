import { afterEach, describe, expect, test } from '@jest/globals';
import {
  clearLabTodoListsForChatSession,
  getLabTodoList,
  listLabTodoListsForChatSession,
  replaceLabTodoListsForChatSession,
  upsertLabTodoList,
} from '@/backend/mcp/mcp-servers/todo-list/lab-todo-list-store';
import type { TodoList } from '@/shared/types';

const SESSION_A = 'store-test-session-a';
const SESSION_B = 'store-test-session-b';
const SHARED_LIST_ID = 'shared-todo-list-id';

describe('lab-todo-list-store', () => {
  afterEach(() => {
    clearLabTodoListsForChatSession(SESSION_A);
    clearLabTodoListsForChatSession(SESSION_B);
  });

  test('replaceLabTodoListsForChatSession replaces the whole bucket', () => {
    const list: TodoList = {
      todoListId: 'list-1',
      sessionId: SESSION_A,
      name: 'One',
      items: [],
      completed: false,
    };
    replaceLabTodoListsForChatSession(SESSION_A, [list]);
    replaceLabTodoListsForChatSession(SESSION_A, []);
    expect(listLabTodoListsForChatSession(SESSION_A)).toEqual([]);
  });

  test('upsert preserves items when updating metadata', () => {
    const list: TodoList = {
      todoListId: SHARED_LIST_ID,
      sessionId: SESSION_A,
      name: 'Original',
      items: [
        {
          itemId: 'item-1',
          item: 'Keep',
          itemData: '',
          completed: false,
        },
      ],
      completed: false,
    };
    upsertLabTodoList(SESSION_A, list);
    const existing = getLabTodoList(SESSION_A, SHARED_LIST_ID);
    expect(existing).toBeDefined();
    existing!.name = 'Renamed';
    upsertLabTodoList(SESSION_A, existing!);
    const after = getLabTodoList(SESSION_A, SHARED_LIST_ID);
    expect(after?.name).toBe('Renamed');
    expect(after?.items).toHaveLength(1);
    expect(after?.items[0]?.item).toBe('Keep');
  });

  test('same todoListId in two sessions stays isolated', () => {
    upsertLabTodoList(SESSION_A, {
      todoListId: SHARED_LIST_ID,
      sessionId: SESSION_A,
      name: 'On A',
      items: [],
      completed: false,
    });
    upsertLabTodoList(SESSION_B, {
      todoListId: SHARED_LIST_ID,
      sessionId: SESSION_B,
      name: 'On B',
      items: [],
      completed: false,
    });
    expect(getLabTodoList(SESSION_A, SHARED_LIST_ID)?.name).toBe('On A');
    expect(getLabTodoList(SESSION_B, SHARED_LIST_ID)?.name).toBe('On B');
    expect(listLabTodoListsForChatSession(SESSION_A)).toHaveLength(1);
    expect(listLabTodoListsForChatSession(SESSION_B)).toHaveLength(1);
  });
});