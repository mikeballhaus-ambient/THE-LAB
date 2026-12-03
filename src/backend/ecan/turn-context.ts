import type { LabEcanSavingsPayload } from '@/shared/types/lab-ecan-savings';

export interface LabEcanTurnAccum {
  sessionId: string;
  chatId: string;
  baselinePromptTokens: number;
  ecanPromptTokens: number;
  toolNamesUsed: string[];
  lastUserMessage: string;
  startedAt: number;
}

const bySession = new Map<string, LabEcanTurnAccum>();

export function beginLabEcanTurn(input: {
  sessionId: string;
  chatId: string;
  baselinePromptTokens: number;
  ecanPromptTokens: number;
  lastUserMessage: string;
}): void {
  bySession.set(input.sessionId, {
    sessionId: input.sessionId,
    chatId: input.chatId,
    baselinePromptTokens: input.baselinePromptTokens,
    ecanPromptTokens: input.ecanPromptTokens,
    toolNamesUsed: [],
    lastUserMessage: input.lastUserMessage,
    startedAt: Date.now(),
  });
}

export function noteLabEcanToolUsed(sessionId: string, toolName: string): void {
  const turn = bySession.get(sessionId);
  if (!turn) return;
  if (!turn.toolNamesUsed.includes(toolName)) {
    turn.toolNamesUsed.push(toolName);
  }
}

/** Adjust token estimates after tool offload (baseline would have kept fat body). */
export function adjustLabEcanToolTokens(
  sessionId: string,
  deltaBaselineTokens: number,
  deltaEcanTokens: number,
): void {
  const turn = bySession.get(sessionId);
  if (!turn) return;
  turn.baselinePromptTokens = Math.max(0, turn.baselinePromptTokens + deltaBaselineTokens);
  turn.ecanPromptTokens = Math.max(0, turn.ecanPromptTokens + deltaEcanTokens);
}

export function getLabEcanTurn(sessionId: string): LabEcanTurnAccum | undefined {
  return bySession.get(sessionId);
}

export function takeLabEcanTurn(sessionId: string): LabEcanTurnAccum | undefined {
  const turn = bySession.get(sessionId);
  bySession.delete(sessionId);
  return turn;
}

export function savingsPercentFromPair(
  ecanTokens: number,
  baselineTokens: number,
): number | null {
  if (baselineTokens <= 0) return null;
  const pct = (1 - ecanTokens / baselineTokens) * 100;
  if (!Number.isFinite(pct)) return null;
  return Math.round(pct * 10) / 10;
}

export function buildLabEcanSavingsPayload(
  turn: LabEcanTurnAccum,
  turnIndex: number,
): LabEcanSavingsPayload {
  const savingsPercent = savingsPercentFromPair(
    turn.ecanPromptTokens,
    turn.baselinePromptTokens,
  );
  const label =
    savingsPercent == null
      ? `~${turn.ecanPromptTokens} prompt tok`
      : savingsPercent <= 0
        ? `~${turn.ecanPromptTokens} prompt tok (≤0% vs baseline)`
        : `~${savingsPercent}% prompt saved vs baseline`;
  const tooltip = `ECAN ~${turn.ecanPromptTokens} tok · baseline ~${turn.baselinePromptTokens} tok (char÷4 proxy)`;
  return {
    framework: 'ECAN',
    specVersion: '1.2',
    turnIndex,
    estimatedPromptTokens: turn.ecanPromptTokens,
    counterfactualPromptTokens: turn.baselinePromptTokens,
    savingsPercent,
    label,
    tooltip,
  };
}
