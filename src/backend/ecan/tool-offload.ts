import { peekNextOwmTurnIndex, renderAndLedgerToolResult } from '@ecan-framework/node';
import { estimatePromptTokensFromText, isLabEcanReferenceEnabled } from '@/shared/config/lab-ecan';
import { ensureLabEcanSqliteReady } from './bootstrap';
import { labEcanToolResultOffloadMode } from './lab-ecan-effective';
import { getLabEcanRuntime, getLabToolRegistry } from './lab-ecan-runtime';
import { adjustLabEcanToolTokens, noteLabEcanToolUsed } from './turn-context';
import {
  clearLabEcanDigestContext,
  setLabEcanDigestContext,
} from './tool-digests/lab-digest-context';
import { resolveLabOwmContext } from './lab-owm-session-scope';
import { recordLabToolPointer } from './lab-tool-offload-store';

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
  toolArgs?: Record<string, unknown>;
}): string {
  if (!isLabEcanReferenceEnabled() || !ensureLabEcanSqliteReady()) {
    return input.content;
  }

  noteLabEcanToolUsed(input.sessionId, input.toolName);

  const fullText = input.content ?? '';
  const offloadMode = labEcanToolResultOffloadMode();
  if (offloadMode === 'inline') {
    return fullText;
  }

  try {
    setLabEcanDigestContext(input.toolArgs, input.ok);
    const runtime = getLabEcanRuntime();
    const owmCtx = resolveLabOwmContext(input.sessionId);
    const rendered = renderAndLedgerToolResult({
      toolName: input.toolName,
      fullText,
      offloadMode,
      adapter: runtime.tools,
      registry: getLabToolRegistry(),
      sessionId: owmCtx.owmSessionId,
      agentScope: owmCtx.agentScope,
      eventType: 'tool_execution',
      extraPayload: {
        toolCallId: input.toolCallId,
        ok: input.ok,
        provenance: 'tool',
        toolArgs: input.toolArgs,
      },
    });
    if (!rendered.offloaded) {
      return rendered.modelText;
    }

    if (rendered.ledgerEventId) {
      let ok = input.ok;
      if (rendered.digest && typeof rendered.digest.ok === 'boolean') {
        ok = rendered.digest.ok;
      }
      let turnIndex = 0;
      try {
        turnIndex = Math.max(
          0,
          peekNextOwmTurnIndex(owmCtx.owmSessionId, owmCtx.agentScope) - 1,
        );
      } catch {
        /* sqlite optional in unit paths */
      }
      recordLabToolPointer(input.sessionId, {
        ledgerEventId: rendered.ledgerEventId,
        turnIndex,
        toolName: input.toolName,
        ok,
        byteLen: fullText.length,
        digestSummary: rendered.digestSummary ?? '',
      });
    }

    const baselineTok = estimatePromptTokensFromText(fullText);
    const ecanTok = estimatePromptTokensFromText(rendered.modelText);
    adjustLabEcanToolTokens(input.sessionId, baselineTok, ecanTok);

    return rendered.modelText;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[ECAN] tool offload failed (inline fallback): ${message}`);
    return fullText;
  } finally {
    clearLabEcanDigestContext();
  }
}
