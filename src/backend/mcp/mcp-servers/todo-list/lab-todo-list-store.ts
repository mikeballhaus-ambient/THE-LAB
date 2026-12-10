import type { TodoList } from '@/shared/types';

type TodoListBucket = Record<string, TodoList>;

/** Outer key: chat tab sessionId. Inner key: todoListId (unique per tab). */
const listsByChatSession: Record<string, TodoListBucket> = {};

export function cloneTodoList(list: TodoList): TodoList {
  return {
    todoListId: list.todoListId,
    sessionId: list.sessionId,
    parentSessionId: list.parentSessionId,
    name: list.name,
    description: list.description,
    items: list.items.map((entry) => ({ ...entry })),
    completed: list.completed,
  };
}

export function getLabTodoList(
  chatSessionId: string,
  todoListId: string,
): TodoList | undefined {
  return listsByChatSession[chatSessionId]?.[todoListId];
}

export function listLabTodoListsForChatSession(chatSessionId: string): TodoList[] {
  const bucket = listsByChatSession[chatSessionId];
  if (!bucket) return [];
  return Object.values(bucket);
}

export function replaceLabTodoListsForChatSession(
  chatSessionId: string,
  lists: TodoList[],
): void {
  const bucket: TodoListBucket = {};
  for (const todoList of lists) {
    bucket[todoList.todoListId] = cloneTodoList(todoList);
  }
  listsByChatSession[chatSessionId] = bucket;
}

export function upsertLabTodoList(chatSessionId: string, list: TodoList): void {
  if (!listsByChatSession[chatSessionId]) {
    listsByChatSession[chatSessionId] = {};
  }
  listsByChatSession[chatSessionId][list.todoListId] = list;
}

export function removeLabTodoList(chatSessionId: string, todoListId: string): void {
  const bucket = listsByChatSession[chatSessionId];
  if (!bucket) return;
  delete bucket[todoListId];
  if (Object.keys(bucket).length === 0) {
    delete listsByChatSession[chatSessionId];
  }
}

export function clearLabTodoListsForChatSession(chatSessionId: string): void {
  delete listsByChatSession[chatSessionId];
}