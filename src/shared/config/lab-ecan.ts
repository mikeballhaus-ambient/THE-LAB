/**
 * ECAN (Externalized Cognition Attention Network) feature flag for THE-LAB.
 * Default OFF — zero behavior change until LAB_ECAN_REFERENCE=1.
 */

export function isLabEcanReferenceEnabled(): boolean {
  return process.env.LAB_ECAN_REFERENCE === '1';
}

/** Assurance profile for light P4; persona allowlists remain source of truth. */
export type LabEcanAssuranceProfile = 'baseline' | 'standard';

export function resolveLabEcanAssuranceProfile(): LabEcanAssuranceProfile {
  const raw = (process.env.LAB_ECAN_ASSURANCE_PROFILE ?? 'baseline').trim().toLowerCase();
  return raw === 'standard' ? 'standard' : 'baseline';
}

/** Char÷4 token proxy (same spirit as Big Brain / whitepaper §7.4). */
export function estimatePromptTokensFromText(text: string): number {
  if (!text) return 0;
  return Math.max(0, Math.ceil(text.length / 4));
}

export function estimatePromptTokensFromMessages(
  messages: Array<{ role?: string; content?: string }>,
): number {
  let chars = 0;
  for (const message of messages) {
    chars += message.role?.length ?? 0;
    chars += message.content?.length ?? 0;
    chars += 4;
  }
  return Math.max(0, Math.ceil(chars / 4));
}
