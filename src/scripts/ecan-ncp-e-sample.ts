/**
 * Scripted NCP-E sample for THE-LAB ECAN reference (token-proxy, no second LLM call).
 * Run: npm run ecan:ncp-sample
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { estimatePromptTokensFromText } from '../shared/config/lab-ecan';

function estimateMessages(messages: Array<{ role?: string; content?: string }>): number {
  let chars = 0;
  for (const message of messages) {
    chars += message.role?.length ?? 0;
    chars += message.content?.length ?? 0;
    chars += 4;
  }
  return Math.max(0, Math.ceil(chars / 4));
}

function savingsPercent(ecan: number, baseline: number): number | null {
  if (baseline <= 0) return null;
  const pct = (1 - ecan / baseline) * 100;
  if (!Number.isFinite(pct)) return null;
  return Math.round(pct * 10) / 10;
}

const FAT_TOOL = 'x'.repeat(12_000);
const HISTORY_USER = 'Please summarize the repository layout and list open tasks.';
const HISTORY_ASSISTANT =
  'I will scan the tree, then open the task list. Here is a long prior reply: ' +
  'y'.repeat(4_000);

type TurnSample = {
  turnIndex: number;
  label: string;
  baselinePromptTokens: number;
  ecanPromptTokens: number;
  savingsPercent: number | null;
  notes: string;
};

function buildTurns(): TurnSample[] {
  const turns: TurnSample[] = [];

  {
    const baselineMsgs = [
      { role: 'system', content: 'You are Lab Assistant.' },
      { role: 'user', content: 'Hi' },
    ];
    const baseline = estimateMessages(baselineMsgs);
    const ecan = estimateMessages(baselineMsgs);
    turns.push({
      turnIndex: 0,
      label: 'cold-start',
      baselinePromptTokens: baseline,
      ecanPromptTokens: ecan,
      savingsPercent: savingsPercent(ecan, baseline),
      notes: 'No OWM history yet; baseline ≈ ECAN',
    });
  }

  {
    const history = [
      { role: 'system', content: 'You are Lab Assistant.' },
      { role: 'user', content: HISTORY_USER },
      { role: 'assistant', content: HISTORY_ASSISTANT },
      { role: 'user', content: HISTORY_USER },
      { role: 'assistant', content: HISTORY_ASSISTANT },
      { role: 'user', content: 'What changed since last turn?' },
    ];
    const owmBlock =
      '[OWM projection]\n- prior: scanned repo\n- prior: listed tasks\n---\n';
    const projected = [
      { role: 'system', content: 'You are Lab Assistant.' },
      {
        role: 'user',
        content: `${owmBlock}\n<<<CURRENT_USER>>>\nWhat changed since last turn?`,
      },
    ];
    const baseline = estimateMessages(history);
    const ecan = estimateMessages(projected);
    turns.push({
      turnIndex: 1,
      label: 'owm-projection',
      baselinePromptTokens: baseline,
      ecanPromptTokens: ecan,
      savingsPercent: savingsPercent(ecan, baseline),
      notes: 'Full-history counterfactual vs OWM projection + latest user',
    });
  }

  {
    const fatTok = estimatePromptTokensFromText(FAT_TOOL);
    const pointer =
      '[ECAN tool pointer] list_files ok bytes=12000 digest=abc… fetch ledger if needed';
    const pointerTok = estimatePromptTokensFromText(pointer);
    const basePrompt = 800;
    const baseline = basePrompt + fatTok;
    const ecan = basePrompt + pointerTok;
    turns.push({
      turnIndex: 2,
      label: 'tool-offload',
      baselinePromptTokens: baseline,
      ecanPromptTokens: ecan,
      savingsPercent: savingsPercent(ecan, baseline),
      notes: 'Fat tool body counterfactual vs hybrid pointer message',
    });
  }

  return turns;
}

function main(): void {
  const turns = buildTurns();
  const totalBaseline = turns.reduce((s, t) => s + t.baselinePromptTokens, 0);
  const totalEcan = turns.reduce((s, t) => s + t.ecanPromptTokens, 0);
  const epsilonGross = savingsPercent(totalEcan, totalBaseline);

  const qualityFloor = {
    minTurns: 3,
    requirePositiveSavingsOnLabeled: ['owm-projection', 'tool-offload'] as string[],
    passed: true as boolean,
    failures: [] as string[],
  };

  for (const need of qualityFloor.requirePositiveSavingsOnLabeled) {
    const hit = turns.find((t) => t.label === need);
    if (!hit || hit.savingsPercent == null || hit.savingsPercent <= 0) {
      qualityFloor.passed = false;
      qualityFloor.failures.push(`${need}: expected savingsPercent > 0`);
    }
  }
  if (turns.length < qualityFloor.minTurns) {
    qualityFloor.passed = false;
    qualityFloor.failures.push('too few turns');
  }

  const payload = {
    framework: 'ECAN',
    specVersion: '1.2',
    host: 'THE-LAB',
    method: 'char÷4 token proxy; no second live LLM call',
    generatedAt: new Date().toISOString(),
    epsilonGrossPercent: epsilonGross,
    totals: {
      baselinePromptTokens: totalBaseline,
      ecanPromptTokens: totalEcan,
    },
    qualityFloor,
    turns,
  };

  const here = dirname(fileURLToPath(import.meta.url));
  const outPath = join(here, '../../docs/samples/ecan-ncp-e-sample.json');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  console.log(`[ecan:ncp-sample] wrote ${outPath}`);
  console.log(
    `[ecan:ncp-sample] ε_gross=${epsilonGross}% baseline=${totalBaseline} ecan=${totalEcan} qualityFloor=${qualityFloor.passed}`,
  );

  if (!qualityFloor.passed) {
    console.error('[ecan:ncp-sample] quality floor failed:', qualityFloor.failures);
    process.exit(1);
  }
}

main();
