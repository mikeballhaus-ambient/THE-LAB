import { auditToolCall } from '@ecan-framework/node';
import {
  isLabEcanReferenceEnabled,
  resolveLabEcanAssuranceProfile,
} from '@/shared/config/lab-ecan';

/**
 * Light P4: treat persona allowlist membership as "route known".
 * Does not replace persona/Sidecar/production enforcer — compose after those pass.
 */
export function auditPersonaToolCallForEcan(input: {
  toolId: string;
  personaAllowsTool: boolean;
}): { ok: true } | { ok: false; reason: string } {
  if (!isLabEcanReferenceEnabled()) {
    return { ok: true };
  }
  const profile =
    resolveLabEcanAssuranceProfile() === 'standard' ? 'standard' : 'baseline';
  const result = auditToolCall(input.toolId, input.personaAllowsTool, profile);
  if (result.ok) {
    return { ok: true };
  }
  return { ok: false, reason: result.reason };
}
