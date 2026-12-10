/**
 * Mirror THE-LAB session todo_list SoT into OWM via syncOwmTodosFromForeignList.
 * Host checklist remains authoritative; OWM is persistence/observability for checkpoints.
 */
import type { AssurancePolicy, OwmTodoHintLine, OwmTodoStatus } from '@ecan-framework/core';
import {
  isEcanSqliteConfigured,
  syncOwmTodosFromForeignList,
} from '@ecan-framework/node';
import { isLabEcanReferenceEnabled } from '@/shared/config/lab-ecan';
import type { TodoList } from '@/shared/types';
import { listLabTodoListsForOwmPartition } from '@/backend/mcp/mcp-servers/todo-list/todo-list-mcp-server';
import { ensureLabEcanSqliteReady } from './bootstrap';
import { resolveLabEcanAssurancePolicy } from './lab-ecan-effective';
import {
  LAB_OWM_ROOT_AGENT_SCOPE,
  labDelegateAgentScope,
  resolveLabOwmContext,
} from './lab-owm-session-scope';

export { LAB_OWM_ROOT_AGENT_SCOPE } from './lab-owm-session-scope';

function ensureEcanReadyForTodoSync(): boolean {
  if (!isLabEcanReferenceEnabled()) return false;
  // Honor an already-injected SQLite handle (tests / alternate hosts).
  if (isEcanSqliteConfigured()) return true;
  return ensureLabEcanSqliteReady();
}

export const LAB_TODO_ID_MARKER = 'labTodoId=';

/** Per owmSessionId::agentScope → Map<itemId, owmUuid> */
const idMaps = new Map<string, Map<string, string>>();

export type LabOwmTodoContext = {
  owmSessionId: string;
  agentScope: string;
};

function syncMapKey(owmSessionId: string, agentScope: string): string {
  return `${owmSessionId}::${agentScope}`;
}

function getIdMap(owmSessionId: string, agentScope: string): Map<string, string> {
  const k = syncMapKey(owmSessionId, agentScope);
  let m = idMaps.get(k);
  if (!m) {
    m = new Map();
    idMaps.set(k, m);
  }
  return m;
}

export function clearLabOwmTodoSyncMaps(owmSessionId: string): void {
  const prefix = `${owmSessionId}::`;
  for (const k of [...idMaps.keys()]) {
    if (k.startsWith(prefix)) idMaps.delete(k);
  }
}

export function resolveLabOwmTodoContextFromList(list: TodoList): LabOwmTodoContext {
  if (list.parentSessionId) {
    return {
      owmSessionId: list.parentSessionId,
      agentScope: labDelegateAgentScope(list.sessionId),
    };
  }
  return {
    owmSessionId: list.sessionId,
    agentScope: LAB_OWM_ROOT_AGENT_SCOPE,
  };
}

/**
 * Resolve OWM partition for a chat/tool sessionId (injected at execute time).
 * Child/persona sessions with parentSessionId mirror under the parent + delegate scope.
 */
export function resolveLabOwmTodoContextForChatSession(
  chatSessionId: string,
): LabOwmTodoContext {
  const ctx = resolveLabOwmContext(chatSessionId);
  return {
    owmSessionId: ctx.owmSessionId,
    agentScope: ctx.agentScope,
  };
}

function mapLabStatusToOwm(status: string): OwmTodoStatus {
  if (status === 'done') return 'done';
  if (status === 'in_progress') return 'in_progress';
  if (status === 'cancelled') return 'cancelled';
  return 'pending';
}

function flattenListsToForeignItems(
  lists: TodoList[],
): Array<{ id: string; title: string; status: string }> {
  const items: Array<{ id: string; title: string; status: string }> = [];
  for (const list of lists) {
    for (const item of list.items) {
      items.push({
        id: item.itemId,
        title: item.item,
        status: item.completed ? 'done' : 'pending',
      });
    }
  }
  return items;
}

/** Host SoT → Neural hint lines (host itemIds, never OWM UUIDs). */
export function listLabHostTodoHintLinesForChatSession(
  chatSessionId: string,
): OwmTodoHintLine[] {
  const ctx = resolveLabOwmTodoContextForChatSession(chatSessionId);
  const lists = listLabTodoListsForOwmPartition(ctx.owmSessionId, ctx.agentScope);
  return flattenListsToForeignItems(lists).map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
  }));
}

/**
 * After a mutating host todo change, mirror into OWM for this partition.
 * Failures warn only — host SoT remains authoritative.
 */
export function syncLabOwmTodosFromHost(input: {
  owmSessionId: string;
  agentScope: string;
  assuranceProfile?: AssurancePolicy | string;
  turnIndex?: number;
}): void {
  if (!ensureEcanReadyForTodoSync()) {
    return;
  }

  try {
    const lists = listLabTodoListsForOwmPartition(
      input.owmSessionId,
      input.agentScope,
    );
    const map = getIdMap(input.owmSessionId, input.agentScope);
    const result = syncOwmTodosFromForeignList({
      sessionId: input.owmSessionId,
      agentScope: input.agentScope,
      items: flattenListsToForeignItems(lists),
      idMarker: LAB_TODO_ID_MARKER,
      mapStatus: mapLabStatusToOwm,
      assuranceProfile:
        input.assuranceProfile ?? resolveLabEcanAssurancePolicy(),
      turnIndex: input.turnIndex,
      idMap: map,
    });
    if (!result.ok) {
      console.warn(`[ECAN] syncLabOwmTodosFromHost failed: ${result.reason}`);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[ECAN] syncLabOwmTodosFromHost error: ${message}`);
  }
}

/** Resolve chat session → sync host partition into OWM. */
export function syncLabOwmTodosForChatSession(
  chatSessionId: string,
  options?: { turnIndex?: number; assuranceProfile?: AssurancePolicy | string },
): void {
  if (!chatSessionId || !isLabEcanReferenceEnabled()) {
    return;
  }
  const ctx = resolveLabOwmTodoContextForChatSession(chatSessionId);
  syncLabOwmTodosFromHost({
    owmSessionId: ctx.owmSessionId,
    agentScope: ctx.agentScope,
    assuranceProfile: options?.assuranceProfile,
    turnIndex: options?.turnIndex,
  });
}

/** Sync from a known list (after mutation) using that list's session mapping. */
export function syncLabOwmTodosForTodoList(list: TodoList): void {
  if (!isLabEcanReferenceEnabled()) {
    return;
  }
  const ctx = resolveLabOwmTodoContextFromList(list);
  syncLabOwmTodosFromHost({
    owmSessionId: ctx.owmSessionId,
    agentScope: ctx.agentScope,
  });
}
