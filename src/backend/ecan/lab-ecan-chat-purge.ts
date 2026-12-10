import { purgeOwmSession } from '@ecan-framework/node';
import { isLabEcanReferenceEnabled } from '@/shared/config/lab-ecan';
import { ensureLabEcanSqliteReady } from './bootstrap';
import { clearLabOwmTodoSyncMaps } from './lab-owm-todo-sync';
import { resolveLabOwmContext } from './lab-owm-session-scope';
import { clearLabToolPointers } from './lab-tool-offload-store';

/** Drop in-memory ECAN artifacts for a chat tab (pointer ring + todo id maps + OWM rows). */
export function purgeLabEcanChatTab(chatSessionId: string): void {
  if (!chatSessionId) return;
  clearLabToolPointers(chatSessionId);
  clearLabOwmTodoSyncMaps(chatSessionId);
  if (!isLabEcanReferenceEnabled() || !ensureLabEcanSqliteReady()) {
    return;
  }
  try {
    const ctx = resolveLabOwmContext(chatSessionId);
    purgeOwmSession(ctx.owmSessionId);
  } catch {
    /* unknown session shape */
  }
}