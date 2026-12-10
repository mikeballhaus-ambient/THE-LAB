import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  TODO_LIST_ADD_TODO_ITEM_DESC,
  TODO_LIST_COMPLETE_TODO_LIST_DESC,
  TODO_LIST_CREATE_LIST_DESC,
  TODO_LIST_GET_TODO_LIST_STATE_DESC,
  TODO_LIST_LIST_TODO_LISTS_DESC,
  TODO_LIST_MARK_TODO_ITEM_COMPLETED_DESC,
  TODO_LIST_MARK_TODO_ITEM_INCOMPLETE_DESC,
  TODO_LIST_REMOVE_TODO_ITEM_DESC,
  TODO_LIST_REMOVE_TODO_LIST_DESC,
  TODO_LIST_UPDATE_TODO_ITEM_DESC,
} from '@/shared/constants/lab-session-todo-tools';
import {
  createListSchemaFields,
  addTodoItemSchemaFields,
  updateTodoItemSchemaFields,
  markTodoItemCompletedSchemaFields,
  markTodoItemIncompleteSchemaFields,
  completeTodoListSchemaFields,
  getTodoListStateSchemaFields,
  listTodoListsSchemaFields,
  removeTodoListSchemaFields,
  removeTodoItemSchemaFields,
  TodoList,
  TodoItemCodeTaskSchema,
} from '@/shared/types';
import { resolveLabOwmContext } from '@/backend/ecan/lab-owm-session-scope';
import {
  cloneTodoList,
  getLabTodoList,
  listLabTodoListsForChatSession as storeListLabTodoListsForChatSession,
  removeLabTodoList,
  replaceLabTodoListsForChatSession,
  upsertLabTodoList,
} from '@/backend/mcp/mcp-servers/todo-list/lab-todo-list-store';

type McpToolResult = {
  content: Array<{ type: 'text'; text: string }>;
  isError: boolean;
};

// 1. Initialize the Todo List MCP Server
export const todoListMcpServer = new McpServer({
  name: 'system-todo-list-server',
  version: '1.0.0',
});

/** Lists in the chat tab bucket (host SoT). */
export function listLabTodoListsForChatSession(sessionId: string): TodoList[] {
  return storeListLabTodoListsForChatSession(sessionId);
}

/**
 * Lists belonging to an OWM partition (root chat vs delegate child session).
 * agentScope `root` → lists for owmSessionId without parentSessionId.
 * agentScope `delegate.<childSessionId>` → child lists under parent owmSessionId.
 */
export function listLabTodoListsForOwmPartition(
  owmSessionId: string,
  agentScope: string,
): TodoList[] {
  if (agentScope.startsWith('delegate.')) {
    const childSessionId = agentScope.slice('delegate.'.length);
    return storeListLabTodoListsForChatSession(childSessionId).filter(
      (list) => list.parentSessionId === owmSessionId,
    );
  }
  return storeListLabTodoListsForChatSession(owmSessionId).filter(
    (list) => !list.parentSessionId,
  );
}

/** Lists visible to this chat tab (OWM partition). */
export function listLabTodoListsForChatTab(chatTabSessionId: string): TodoList[] {
  const ctx = resolveLabOwmContext(chatTabSessionId);
  return listLabTodoListsForOwmPartition(ctx.owmSessionId, ctx.agentScope);
}

function partitionDeniedMessage(todoListId: string, chatTabSessionId: string): McpToolResult {
  return {
    content: [
      {
        type: 'text',
        text: `Todo list '${todoListId}' is not available for chat session '${chatTabSessionId}'.`,
      },
    ],
    isError: true,
  };
}

export function assertTodoListInChatTab(
  chatTabSessionId: string,
  todoListId: string,
): { ok: true; list: TodoList } | { ok: false; result: McpToolResult } {
  const list = getLabTodoList(chatTabSessionId, todoListId);
  if (!list) {
    return {
      ok: false,
      result: {
        content: [{ type: 'text', text: `Todo list with id '${todoListId}' does not exist.` }],
        isError: true,
      },
    };
  }
  const allowed = listLabTodoListsForChatTab(chatTabSessionId);
  if (!allowed.some((entry) => entry.todoListId === todoListId)) {
    return { ok: false, result: partitionDeniedMessage(todoListId, chatTabSessionId) };
  }
  return { ok: true, list };
}

/** Best-effort ECAN OWM mirror after host SoT mutation (dynamic import avoids cycles). */
function mirrorLabTodosToEcan(sessionId: string | undefined, list?: TodoList): void {
  if (!sessionId && !list) return;
  void import('@/shared/config/lab-ecan')
    .then(({ isLabEcanReferenceEnabled }) => {
      if (!isLabEcanReferenceEnabled()) return;
      return import('@/backend/ecan/lab-owm-todo-sync').then((m) => {
        if (list) {
          m.syncLabOwmTodosForTodoList(list);
          return;
        }
        if (sessionId) {
          m.syncLabOwmTodosForChatSession(sessionId);
        }
      });
    })
    .catch((err) => {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[ECAN] todo mirror hook failed: ${message}`);
    });
}

export const syncTodoLists = (sessionId: string, todoLists: TodoList[]): void => {
  replaceLabTodoListsForChatSession(sessionId, todoLists);
  mirrorLabTodosToEcan(sessionId);
};

// ==========================================
// TOOL 1: Create List
// ==========================================

todoListMcpServer.registerTool(
  'todo_list_create_list',
  {
    description: TODO_LIST_CREATE_LIST_DESC,
    inputSchema: createListSchemaFields,
  },
  async ({ sessionId, name, todoListId, parentSessionId }) => {
    const owmCtx = resolveLabOwmContext(sessionId);
    const resolvedParent =
      parentSessionId ?? owmCtx.parentSessionId;

    const existing = getLabTodoList(sessionId, todoListId);
    if (existing) {
      existing.name = name;
      if (resolvedParent) {
        existing.parentSessionId = resolvedParent;
      } else {
        existing.parentSessionId = undefined;
      }
      mirrorLabTodosToEcan(sessionId, existing);
      return {
        content: [{ type: 'text', text: JSON.stringify(existing) }],
        isError: false,
      };
    }

    const newList: TodoList = {
      todoListId,
      sessionId,
      ...(resolvedParent ? { parentSessionId: resolvedParent } : {}),
      name,
      items: [],
      completed: false,
    };

    upsertLabTodoList(sessionId, newList);
    mirrorLabTodosToEcan(sessionId, newList);
    return {
      content: [{ type: 'text', text: JSON.stringify(newList) }],
      isError: false,
    };
  }
);

// ==========================================
// TOOL 2: Add Todo Item
// ==========================================

todoListMcpServer.registerTool(
  'todo_list_add_todo_item',
  {
    description: TODO_LIST_ADD_TODO_ITEM_DESC,
    inputSchema: addTodoItemSchemaFields,
  },
  async ({ sessionId, todoListId, itemId, item, itemData, ...taskParams }) => {
    const access = assertTodoListInChatTab(sessionId, todoListId);
    if (!access.ok) {
      return access.result;
    }
    const todoList = access.list;

    const newTodoItem = {
      itemId,
      item,
      itemData,
      completed: false,
    };

    // Add optional flattened task if provided
    if (taskParams.task) {
      const taskObj = taskParams.task;
      Object.assign(newTodoItem, { task: taskObj });
    }

    todoList.items.push(newTodoItem);
    mirrorLabTodosToEcan(sessionId, todoList);
    return {
      content: [{ type: 'text', text: JSON.stringify(newTodoItem) }],
      isError: false,
    };
  }
);

// ==========================================
// TOOL 3: Update Todo Item
// ==========================================

todoListMcpServer.registerTool(
  'todo_list_update_todo_item',
  {
    description: TODO_LIST_UPDATE_TODO_ITEM_DESC,
    inputSchema: updateTodoItemSchemaFields,
  },
  async ({ sessionId, todoListId, itemId, item, itemData, ...taskParams }) => {
    const access = assertTodoListInChatTab(sessionId, todoListId);
    if (!access.ok) {
      return access.result;
    }
    const todoList = access.list;

    const itemIndex = todoList.items.findIndex((itemItem: { itemId: string }) => itemItem.itemId === itemId);
    if (itemIndex === -1) {
      return {
        content: [{ type: 'text', text: `Todo item with id '${itemId}' not found in todo list '${todoListId}'.` }],
        isError: true,
      };
    }

    todoList.items[itemIndex].item = item;
    if (itemData) todoList.items[itemIndex].itemData = itemData;

    // Update optional flattened task if provided
    if (taskParams.task) {
      todoList.items[itemIndex].task = TodoItemCodeTaskSchema.parse(taskParams.task)
    }

    mirrorLabTodosToEcan(sessionId, todoList);
    return {
      content: [{ type: 'text', text: JSON.stringify(todoList.items[itemIndex]) }],
      isError: false,
    };
  }
);

// ==========================================
// TOOL 4: Mark Todo Item Completed
// ==========================================

todoListMcpServer.registerTool(
  'todo_list_mark_todo_item_completed',
  {
    description: TODO_LIST_MARK_TODO_ITEM_COMPLETED_DESC,
    inputSchema: markTodoItemCompletedSchemaFields,
  },
  async ({ sessionId, todoListId, itemId }) => {
    const access = assertTodoListInChatTab(sessionId, todoListId);
    if (!access.ok) {
      return access.result;
    }
    const todoList = access.list;

    const itemIndex = todoList.items.findIndex(item => item.itemId === itemId);
    if (itemIndex === -1) {
      return {
        content: [{ type: 'text', text: `Todo item with id '${itemId}' not found in todo list '${todoListId}'.` }],
        isError: true,
      };
    }

    todoList.items[itemIndex].completed = true;
    const allCompleted = todoList.items.every(item => item.completed);
    todoList.completed = allCompleted;

    mirrorLabTodosToEcan(sessionId, todoList);
    return {
      content: [{ type: 'text', text: JSON.stringify(todoList.items[itemIndex]) }],
      isError: false,
    };
  }
);

// ==========================================
// TOOL 5: Mark Todo Item Incomplete
// ==========================================


todoListMcpServer.registerTool(
  'todo_list_mark_todo_item_incomplete',
  {
    description: TODO_LIST_MARK_TODO_ITEM_INCOMPLETE_DESC,
    inputSchema: markTodoItemIncompleteSchemaFields,
  },
  async ({ sessionId, todoListId, itemId }) => {
    const access = assertTodoListInChatTab(sessionId, todoListId);
    if (!access.ok) {
      return access.result;
    }
    const todoList = access.list;

    const itemIndex = todoList.items.findIndex((itemItem: { itemId: string }) => itemItem.itemId === itemId);
    if (itemIndex === -1) {
      return {
        content: [{ type: 'text', text: `Todo item with id '${itemId}' not found in todo list '${todoListId}'.` }],
        isError: true,
      };
    }

    todoList.items[itemIndex].completed = false;
    mirrorLabTodosToEcan(sessionId, todoList);
    return {
      content: [{ type: 'text', text: JSON.stringify(todoList.items[itemIndex]) }],
      isError: false,
    };
  }
);

// ==========================================
// TOOL 6: Complete Todo List
// ==========================================


todoListMcpServer.registerTool(
  'todo_list_complete_todo_list',
  {
    description: TODO_LIST_COMPLETE_TODO_LIST_DESC,
    inputSchema: completeTodoListSchemaFields,
  },
  async ({ sessionId, todoListId }) => {
    const access = assertTodoListInChatTab(sessionId, todoListId);
    if (!access.ok) {
      return access.result;
    }
    const todoList = access.list;

    todoList.completed = true;
    mirrorLabTodosToEcan(sessionId, todoList);
    return {
      content: [{ type: 'text', text: JSON.stringify(todoList) }],
      isError: false,
    };
  }
);

// ==========================================
// TOOL 7: Get Todo List State
// ==========================================


todoListMcpServer.registerTool(
  'todo_list_get_todo_list_state',
  {
    description: TODO_LIST_GET_TODO_LIST_STATE_DESC,
    inputSchema: getTodoListStateSchemaFields,
  },
  async ({ sessionId, todoListId }) => {
    const access = assertTodoListInChatTab(sessionId, todoListId);
    if (!access.ok) {
      return access.result;
    }

    return {
      content: [{ type: 'text', text: JSON.stringify(access.list) }],
      isError: false,
    };
  }
);

// ==========================================
// TOOL 8: List Todo Lists
// ==========================================


todoListMcpServer.registerTool(
  'todo_list_list_todo_lists',
  {
    description: TODO_LIST_LIST_TODO_LISTS_DESC,
    inputSchema: listTodoListsSchemaFields,
  },
  async ({ sessionId, limit }) => {
    const todoListsArray = listLabTodoListsForChatTab(sessionId);
    const limitedTodoLists = limit ? todoListsArray.slice(0, limit) : todoListsArray;

    return {
      content: [{ type: 'text', text: JSON.stringify(limitedTodoLists) }],
      isError: false,
    };
  }
);

// ==========================================
// TOOL 9: Remove Todo List
// ==========================================


todoListMcpServer.registerTool(
  'todo_list_remove_todo_list',
  {
    description: TODO_LIST_REMOVE_TODO_LIST_DESC,
    inputSchema: removeTodoListSchemaFields,
  },
  async ({ sessionId, todoListId }) => {
    const access = assertTodoListInChatTab(sessionId, todoListId);
    if (!access.ok) {
      return access.result;
    }
    const existing = access.list;

    const mirrorSessionId = existing.sessionId;
    const mirrorList = cloneTodoList(existing);
    removeLabTodoList(sessionId, todoListId);
    // Sync after delete so removed foreign ids cancel in OWM.
    mirrorLabTodosToEcan(mirrorSessionId, mirrorList);
    return {
      content: [{ type: 'text', text: `Todo list '${todoListId}' has been removed.` }],
      isError: false,
    };
  }
);

// ==========================================
// TOOL 10: Remove Todo Item
// ==========================================


todoListMcpServer.registerTool(
  'todo_list_remove_todo_item',
  {
    description: TODO_LIST_REMOVE_TODO_ITEM_DESC,
    inputSchema: removeTodoItemSchemaFields,
  },
  async ({ sessionId, todoListId, itemId }) => {
    const access = assertTodoListInChatTab(sessionId, todoListId);
    if (!access.ok) {
      return access.result;
    }
    const todoList = access.list;

    const itemIndex = todoList.items.findIndex(item => item.itemId === itemId);
    if (itemIndex === -1) {
      return {
        content: [{ type: 'text', text: `Todo item with id '${itemId}' not found in todo list '${todoListId}'.` }],
        isError: true,
      };
    }

    todoList.items.splice(itemIndex, 1);
    mirrorLabTodosToEcan(sessionId, todoList);
    return {
      content: [{ type: 'text', text: `Todo item '${itemId}' has been removed from list '${todoListId}'.` }],
      isError: false,
    };
  }
);

// ==========================================
// Export Manifest Definitions For Registry Mapping
// ==========================================
export const todoListToolsManifest = [
  {
    id: 'todo_list_create_list',
    name: 'Todo List - Create List',
    description: TODO_LIST_CREATE_LIST_DESC,
    params: createListSchemaFields,
  },
  {
    id: 'todo_list_add_todo_item',
    name: 'Todo List - Add Todo Item',
    description: TODO_LIST_ADD_TODO_ITEM_DESC,
    params: addTodoItemSchemaFields,
  },
  {
    id: 'todo_list_update_todo_item',
    name: 'Todo List - Update Todo Item',
    description: TODO_LIST_UPDATE_TODO_ITEM_DESC,
    params: updateTodoItemSchemaFields,
  },
  {
    id: 'todo_list_mark_todo_item_completed',
    name: 'Todo List - Mark Todo Item Completed',
    description: TODO_LIST_MARK_TODO_ITEM_COMPLETED_DESC,
    params: markTodoItemCompletedSchemaFields,
  },
  {
    id: 'todo_list_mark_todo_item_incomplete',
    name: 'Todo List - Mark Todo Item Incomplete',
    description: TODO_LIST_MARK_TODO_ITEM_INCOMPLETE_DESC,
    params: markTodoItemIncompleteSchemaFields,
  },
  {
    id: 'todo_list_complete_todo_list',
    name: 'Todo List - Complete Todo List',
    description: TODO_LIST_COMPLETE_TODO_LIST_DESC,
    params: completeTodoListSchemaFields,
  },
  {
    id: 'todo_list_get_todo_list_state',
    name: 'Todo List - Get Todo List State',
    description: TODO_LIST_GET_TODO_LIST_STATE_DESC,
    params: getTodoListStateSchemaFields,
  },
  {
    id: 'todo_list_list_todo_lists',
    name: 'Todo List - List Todo Lists',
    description: TODO_LIST_LIST_TODO_LISTS_DESC,
    params: listTodoListsSchemaFields,
  },
  {
    id: 'todo_list_remove_todo_list',
    name: 'Todo List - Remove Todo List',
    description: TODO_LIST_REMOVE_TODO_LIST_DESC,
    params: removeTodoListSchemaFields,
  },
  {
    id: 'todo_list_remove_todo_item',
    name: 'Todo List - Remove Todo Item',
    description: TODO_LIST_REMOVE_TODO_ITEM_DESC,
    params: removeTodoItemSchemaFields,
  },
];
