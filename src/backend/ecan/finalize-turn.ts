import type { EcanPlaneId, NcpETurnSummary } from '@ecan-framework/core';
import {
  commitOwmCheckpoint,
  peekNextOwmTurnIndex,
  recordEcanTurnMetrics,
} from '@ecan-framework/node';
import { isLabEcanReferenceEnabled } from '@/shared/config/lab-ecan';
import type { LabEcanSavingsPayload } from '@/shared/types/lab-ecan-savings';
import { ensureLabEcanSqliteReady } from './bootstrap';
import { resolveLabEcanAssurancePolicy } from './lab-ecan-effective';
import { syncLabOwmTodosForChatSession } from './lab-owm-todo-sync';
import { resolveLabOwmContext } from './lab-owm-session-scope';
import {
  buildLabEcanSavingsPayload,
  takeLabEcanTurn,
} from './turn-context';

/**
 * Best-effort OWM commit + NCP-E metrics. Never throws to callers (chat must not break).
 */
export function finalizeLabEcanTurn(input: {
  sessionId: string;
  assistantPublicText?: string;
}): LabEcanSavingsPayload | undefined {
  if (!isLabEcanReferenceEnabled() || !ensureLabEcanSqliteReady()) {
    return undefined;
  }

  const turn = takeLabEcanTurn(input.sessionId);
  if (!turn) {
    return undefined;
  }

  try {
    const owmCtx = resolveLabOwmContext(input.sessionId);
    const turnIndex = peekNextOwmTurnIndex(
      owmCtx.owmSessionId,
      owmCtx.agentScope,
    );
    const planesActive: EcanPlaneId[] = ['P0', 'P3', 'P4'];
    if (turn.toolNamesUsed.length > 0) {
      planesActive.push('P2');
    }

    const assurancePolicy = resolveLabEcanAssurancePolicy();

    // Re-mirror host todo_list SoT before checkpoint so open/done ids stay aligned.
    syncLabOwmTodosForChatSession(input.sessionId, {
      assuranceProfile: assurancePolicy,
      turnIndex,
    });

    commitOwmCheckpoint({
      sessionId: owmCtx.owmSessionId,
      agentScope: owmCtx.agentScope,
      lastUserMessage: turn.lastUserMessage,
      ragDatasetIds: [],
      toolNamesUsed: turn.toolNamesUsed,
      planesActive,
      compiler: 'orchestrator',
      assuranceProfile: assurancePolicy,
      assistantPublicText: input.assistantPublicText?.slice(0, 8000),
      episodicSnapshot: input.assistantPublicText?.slice(0, 2000),
      episodicSnapshotProvenance: 'model_hypothesis',
    });

    const ncpE: NcpETurnSummary = {
      estimatedPromptTokens: turn.ecanPromptTokens,
      forwardPasses: 1,
      energyProxy: turn.ecanPromptTokens,
    };
    recordEcanTurnMetrics({
      sessionId: input.sessionId,
      ncpE,
      compiler: 'orchestrator',
      assuranceProfile: assurancePolicy.id,
      ncpBenchArm: 'ecan',
    });

    const payload = buildLabEcanSavingsPayload(turn, turnIndex);
    console.log(
      `[ECAN] turn finalize session=${input.sessionId} label=${payload.label} ecan=${payload.estimatedPromptTokens} baseline=${payload.counterfactualPromptTokens}`,
    );
    return payload;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[ECAN] finalize turn failed (ignored): ${message}`);
    return buildLabEcanSavingsPayload(turn, 0);
  }
}
