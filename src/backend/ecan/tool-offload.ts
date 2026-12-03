import {
  buildToolResultActionHint,
  buildToolResultDigest,
  buildToolResultPointerPayload,
  classifyToolResultOffload,
  formatToolResultPointerMessage,
} from '@ecan-framework/core';
import { appendOwmLedgerEvent, peekNextOwmTurnIndex } from '@ecan-framework/node';
import { estimatePromptTokensFromText, isLabEcanReferenceEnabled } from '@/shared/config/lab-ecan';
import { ensureLabEcanSqliteReady } from './bootstrap';
import { adjustLabEcanToolTokens, noteLabEcanToolUsed } from './turn-context';

/**
 * Hybrid offload: inline for tiny classified results; otherwise ledger + pointer for the model.
 * Adjusts turn baseline/ecan token estimates without a second LLM call.
 */
export function maybeOffloadToolResultForEcan(input: {
  sessionId: string;
  toolCallId: string;
  toolName: string;
  ok: boolean;
  content: string;
}): string {
  if (!isLabEcanReferenceEnabled() || !ensureLabEcanSqliteReady()) {
    return input.content;
  }

  noteLabEcanToolUsed(input.sessionId, input.toolName);

  const fullText = input.content ?? '';
  const offloadClass = classifyToolResultOffload(input.toolName);
  if (offloadClass === 'inline' && fullText.length < 768) {
    return fullText;
  }

  try {
    const turnIndex = peekNextOwmTurnIndex(input.sessionId);
    const digest = buildToolResultDigest(input.toolName, fullText);
    const actionHint = buildToolResultActionHint({
      toolName: input.toolName,
      fullText,
    });
    const event = appendOwmLedgerEvent({
      sessionId: input.sessionId,
      turnIndex,
      eventType: 'tool_execution',
      payload: {
        toolCallId: input.toolCallId,
        toolName: input.toolName,
        ok: input.ok,
        preview: fullText.slice(0, 320),
        fullText: fullText.slice(0, 200_000),
        byteLen: fullText.length,
        provenance: 'tool',
      },
    });
    const pointerPayload = buildToolResultPointerPayload({
      ledgerEventId: event.id,
      toolName: input.toolName,
      ok: input.ok,
      byteLen: fullText.length,
      actionHint,
      offloadClass,
      digest,
    });
    const pointerMessage = formatToolResultPointerMessage(pointerPayload);

    const baselineTok = estimatePromptTokensFromText(fullText);
    const ecanTok = estimatePromptTokensFromText(pointerMessage);
    adjustLabEcanToolTokens(input.sessionId, baselineTok, ecanTok);

    return pointerMessage;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[ECAN] tool offload failed (inline fallback): ${message}`);
    return fullText;
  }
}
