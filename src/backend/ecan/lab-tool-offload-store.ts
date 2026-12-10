import type { OwmLedgerToolPointerHint } from '@ecan-framework/core';
import { createToolPointerRing } from '@ecan-framework/node';

/** Process-scoped write-through of render/ledger digests per chat tab (full retention, no maxPerKey). */
const ring = createToolPointerRing();

export function recordLabToolPointer(
  chatSessionId: string,
  hint: OwmLedgerToolPointerHint,
): void {
  ring.record(chatSessionId, hint);
}

export function listLabToolPointers(chatSessionId: string): OwmLedgerToolPointerHint[] {
  return ring.list(chatSessionId);
}

export function clearLabToolPointers(chatSessionId: string): void {
  ring.clear(chatSessionId);
}