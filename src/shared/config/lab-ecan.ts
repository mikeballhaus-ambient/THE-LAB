/**
 * ECAN (Externalized Cognition Attention Network) feature flag for THE-LAB.
 * Default ON — Laboratory + Sidecar use OWM/metrics unless explicitly opted out.
 * Opt out: LAB_ECAN_REFERENCE=0 (or false / off / no).
 */

function parseEnvFlag(raw: string | undefined, defaultEnabled: boolean): boolean {
  if (raw == null || raw.trim() === '') return defaultEnabled;
  const v = raw.trim().toLowerCase();
  if (v === '0' || v === 'false' || v === 'off' || v === 'no') return false;
  if (v === '1' || v === 'true' || v === 'on' || v === 'yes') return true;
  return defaultEnabled;
}

export function isLabEcanReferenceEnabled(): boolean {
  return parseEnvFlag(process.env.LAB_ECAN_REFERENCE, true);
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
