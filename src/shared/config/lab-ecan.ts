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

/**
 * Legacy assurance profile id from env (expands to AssurancePolicy via
 * `@ecan-framework/core` resolveAssurancePolicy in backend effective config).
 * Persona allowlists remain source of truth for tool routing.
 */
export type LabEcanAssuranceProfile = 'baseline' | 'standard' | 'high-assurance';

export function resolveLabEcanAssuranceProfile(): LabEcanAssuranceProfile {
  const raw = (process.env.LAB_ECAN_ASSURANCE_PROFILE ?? 'baseline').trim().toLowerCase();
  if (raw === 'standard') return 'standard';
  if (raw === 'high-assurance' || raw === 'highassurance') return 'high-assurance';
  return 'baseline';
}

/** When set, wins over {@link resolveLabEcanAssuranceProfile} (catalog id or preset id). */
export function resolveLabEcanAssurancePolicyIdFromEnv(): string | undefined {
  const raw = process.env.LAB_ECAN_ASSURANCE_POLICY_ID?.trim();
  return raw ? raw : undefined;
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
