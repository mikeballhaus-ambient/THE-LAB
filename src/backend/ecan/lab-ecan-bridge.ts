/**
 * P4 critical-path audits for THE-LAB MCP tools (_null-void_ bridge parity).
 * Composed after persona allowlist; orthogonal to production MCP enforcer.
 */
import { McpToolArgPolicySchema, type AssurancePolicy } from '@ecan-framework/core';
import {
  auditHostToolInvocation,
  isZeroSpawnTopology,
  refuseHostToolPayload,
  type HostToolAuditVerdict,
} from '@ecan-framework/node';
import { isLabEcanReferenceEnabled } from '@/shared/config/lab-ecan';
import { isLabProductionProfile } from '@/shared/config/lab-production-profile';
import { resolveLabEcanAssurancePolicy } from '@/backend/ecan/lab-ecan-effective';
import { getLabEcanRuntime, getLabToolRegistry } from '@/backend/ecan/lab-ecan-runtime';
import {
  LAB_SPAWN_DELEGATION_TOOL_ID,
} from '@/backend/ecan/lab-host-tools';

export type LabEcanAuditVerdict = HostToolAuditVerdict | { ok: true; skipped?: boolean };

export const LAB_IN_PROCESS_MCP_SERVER_ID = 'the-lab-mcp';
export const LAB_TOOLS_COMPETENCE_ID = 'lab.tools.v1';

/** Additive path/url denylists when production profile enables arg audit. */
export const LAB_STARTER_TOOL_ARG_RULES = {
  deniedPathGlobs: [
    '**/.env',
    '**/.env.*',
    '**/.aws/**',
    '**/credentials.json',
    '**/secrets/**',
    '**/id_rsa',
    '**/id_ed25519',
  ],
  deniedFetchUrlPatterns: [
    'http://169.254.*',
    'https://169.254.*',
    'http://metadata.google.internal/**',
    'https://metadata.google.internal/**',
  ],
} as const;

function claimFields(policy: AssurancePolicy) {
  return {
    assuranceProfile: policy.id,
    assurancePolicyId: policy.id,
    zeroSpawn: policy.zeroSpawn,
  };
}

export function resolveLabMcpToolArgPolicy() {
  return McpToolArgPolicySchema.parse({
    enabled: isLabProductionProfile(),
    rulesByCompetenceId: isLabProductionProfile()
      ? {
          [LAB_TOOLS_COMPETENCE_ID]: { ...LAB_STARTER_TOOL_ARG_RULES },
        }
      : {},
  });
}

export function auditLabToolInvocation(input: {
  toolName: string;
  args: Record<string, unknown>;
  routeKnown: boolean;
  assurancePolicy?: AssurancePolicy;
}): LabEcanAuditVerdict {
  if (!isLabEcanReferenceEnabled()) {
    return { ok: true, skipped: true };
  }

  const policy = input.assurancePolicy ?? resolveLabEcanAssurancePolicy();
  const name = input.toolName;
  const runtime = getLabEcanRuntime();
  const registry = getLabToolRegistry();

  return auditHostToolInvocation({
    toolName: name,
    args: input.args,
    policy,
    routeKnown: input.routeKnown,
    argPolicy: resolveLabMcpToolArgPolicy(),
    mcpServerId: LAB_IN_PROCESS_MCP_SERVER_ID,
    resolveCompetenceId: () => LAB_TOOLS_COMPETENCE_ID,
    toolSurface: runtime.tools,
    registry,
    preArgAudit: () => {
      if (name === LAB_SPAWN_DELEGATION_TOOL_ID && isZeroSpawnTopology(policy)) {
        return {
          ok: false,
          error: 'ecan_refused',
          reason:
            'Sub-agent and spawn-style tools are disabled for this assurance policy (zeroSpawn).',
          surface: 'spawn',
          spawnBlocked: true,
          ...claimFields(policy),
        };
      }
    },
  });
}

export function refuseLabHostToolPayload(
  verdict: Extract<HostToolAuditVerdict, { ok: false }>,
): string {
  return refuseHostToolPayload(verdict);
}