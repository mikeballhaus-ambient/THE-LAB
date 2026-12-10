import type { OwmLedgerToolPointerHint } from '@ecan-framework/core';
import { listOwmToolPointerHints } from '@ecan-framework/node';
import { listLabToolPointers } from './lab-tool-offload-store';
import { resolveLabOwmContext } from './lab-owm-session-scope';

/**
 * Offloaded tool digests for this chat tab (lifetime retention — never a last-N window).
 */
export function labChatLedgerPointersToNeuralHints(
  chatSessionId: string,
): OwmLedgerToolPointerHint[] {
  const ring = listLabToolPointers(chatSessionId);
  if (ring.length > 0) {
    return ring;
  }
  try {
    const owmCtx = resolveLabOwmContext(chatSessionId);
    return listOwmToolPointerHints(owmCtx.owmSessionId, {
      limit: 10_000,
      eventTypes: ['tool_execution', 'tool_result', 'void_tool_result'],
      agentScope: owmCtx.agentScope,
    });
  } catch {
    return [];
  }
}