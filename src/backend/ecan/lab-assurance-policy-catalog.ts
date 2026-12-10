/**
 * Code-only assurance catalog for THE-LAB ECAN reference host (env picks id or profile).
 * Mirrors _null-void_ assurance-policy-catalog pattern without SQLite.
 */
import {
  assurancePolicyFromProfileId,
  assurancePresets,
  AssurancePolicySchema,
  defineAssurancePolicy,
  type AssurancePolicy,
  type EcanAssuranceProfile,
} from '@ecan-framework/core';

export const ECAN_PRESET_POLICY_IDS = ['baseline', 'standard', 'high-assurance'] as const;

export type EcanPresetPolicyId = (typeof ECAN_PRESET_POLICY_IDS)[number];

export const LAB_HIGH_ASSURANCE_SPAWN_POLICY_ID = 'lab.high-assurance-spawn';
export const LAB_BASELINE_SPAWN_POLICY_ID = 'lab.baseline-spawn';

const catalogById = new Map<string, AssurancePolicy>();

function seedCatalog(): void {
  if (catalogById.size > 0) return;
  for (const preset of [
    assurancePresets.baseline,
    assurancePresets.standard,
    assurancePresets.highAssurance,
  ]) {
    catalogById.set(preset.id, { ...preset });
  }
  catalogById.set(
    LAB_BASELINE_SPAWN_POLICY_ID,
    defineAssurancePolicy(assurancePresets.baseline, {
      id: LAB_BASELINE_SPAWN_POLICY_ID,
      zeroSpawn: false,
    }),
  );
  catalogById.set(
    LAB_HIGH_ASSURANCE_SPAWN_POLICY_ID,
    defineAssurancePolicy(assurancePresets.highAssurance, {
      id: LAB_HIGH_ASSURANCE_SPAWN_POLICY_ID,
      zeroSpawn: false,
    }),
  );
}

export function listLabAssurancePolicyCatalog(): AssurancePolicy[] {
  seedCatalog();
  return [...catalogById.values()].sort((a, b) => a.id.localeCompare(b.id));
}

export function getLabAssurancePolicyById(id: string): AssurancePolicy | undefined {
  seedCatalog();
  const found = catalogById.get(id.trim());
  return found ? { ...found } : undefined;
}

export function buildLabHighAssuranceSpawnPolicy(): AssurancePolicy {
  const p = getLabAssurancePolicyById(LAB_HIGH_ASSURANCE_SPAWN_POLICY_ID);
  if (!p) {
    throw new Error(`${LAB_HIGH_ASSURANCE_SPAWN_POLICY_ID} missing from lab assurance catalog`);
  }
  return p;
}

export function buildLabBaselineSpawnPolicy(): AssurancePolicy {
  const p = getLabAssurancePolicyById(LAB_BASELINE_SPAWN_POLICY_ID);
  if (!p) {
    throw new Error(`${LAB_BASELINE_SPAWN_POLICY_ID} missing from lab assurance catalog`);
  }
  return p;
}

/** Resolve env `LAB_ECAN_ASSURANCE_POLICY_ID` or profile shorthand to a full policy document. */
export function resolveLabAssurancePolicyFromEnv(input: {
  policyId?: string;
  profile: EcanAssuranceProfile;
}): AssurancePolicy {
  const explicitId = input.policyId?.trim();
  if (explicitId) {
    const fromCatalog = getLabAssurancePolicyById(explicitId);
    if (fromCatalog) {
      return AssurancePolicySchema.parse(fromCatalog);
    }
    return assurancePolicyFromProfileId(explicitId);
  }
  return assurancePolicyFromProfileId(input.profile);
}