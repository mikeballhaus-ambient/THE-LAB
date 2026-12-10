import { isLabEcanReferenceEnabled } from '@/shared/config/lab-ecan';
import {
  auditLabToolInvocation,
  refuseLabHostToolPayload,
  type LabEcanAuditVerdict,
} from '@/backend/ecan/lab-ecan-bridge';

export type PersonaEcanAuditResult =
  | { ok: true }
  | { ok: false; reason: string; refusePayload?: string };

/**
 * P4 composed after persona allowlist (void reference host bridge).
 * Does not replace Sidecar/production enforcer.
 */
export function auditPersonaToolCallForEcan(input: {
  toolId: string;
  personaAllowsTool: boolean;
  args?: Record<string, unknown>;
}): PersonaEcanAuditResult {
  if (!isLabEcanReferenceEnabled()) {
    return { ok: true };
  }

  const verdict: LabEcanAuditVerdict = auditLabToolInvocation({
    toolName: input.toolId,
    args: input.args ?? {},
    routeKnown: input.personaAllowsTool,
  });

  if (verdict.ok) {
    return { ok: true };
  }

  return {
    ok: false,
    reason: verdict.reason,
    refusePayload: refuseLabHostToolPayload(verdict),
  };
}