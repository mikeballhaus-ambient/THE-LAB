import {
  assurancePresets,
  mergeEcanEffectiveConfig,
  resolveAssurancePolicy,
  type AssurancePolicy,
  type EcanEffectiveConfig,
  type EcanHostSettings,
  type EcanToolResultOffloadMode,
} from '@ecan-framework/core';
import {
  isLabEcanReferenceEnabled,
  resolveLabEcanAssurancePolicyIdFromEnv,
  resolveLabEcanAssuranceProfile,
} from '@/shared/config/lab-ecan';
import { resolveLabAssurancePolicyFromEnv } from '@/backend/ecan/lab-assurance-policy-catalog';

/**
 * Env-only ECAN effective config (no persisted host Settings UI in THE-LAB v1).
 * Mirrors Big Brain's merge pattern with hostSettingsEnabled=false.
 */
function envHostSettings(): EcanHostSettings {
  const ecanReference = isLabEcanReferenceEnabled();
  const assuranceProfile = resolveLabEcanAssuranceProfile();
  const toolResultOffload: EcanToolResultOffloadMode = ecanReference
    ? 'hybrid'
    : 'inline';
  return {
    ecanReference,
    assuranceProfile,
    toolResultOffload,
    compactCompiler: false,
    ncpBenchmarkMode: false,
    chatPromptDebug: false,
  };
}

export function getLabEcanEffectiveConfig(): EcanEffectiveConfig {
  const env = envHostSettings();
  const assurancePolicy = resolveLabAssurancePolicyFromEnv({
    policyId: resolveLabEcanAssurancePolicyIdFromEnv(),
    profile: env.assuranceProfile ?? 'baseline',
  });
  const mergedAssurancePolicy = resolveAssurancePolicy({
    assurancePolicy,
    assuranceProfile: env.assuranceProfile ?? 'baseline',
    defaultProfile: 'baseline',
  });

  const merged = mergeEcanEffectiveConfig({
    hostSettingsEnabled: false,
    host: {},
    env,
    assurancePolicy: mergedAssurancePolicy,
    assuranceProfileSource: 'env',
  });

  if (!merged.ecanReference) {
    return {
      ...merged,
      assurancePolicy: { ...assurancePresets.baseline },
      assuranceProfile: assurancePresets.baseline.id,
      toolResultOffload: 'inline',
    };
  }

  return merged;
}

export function resolveLabEcanAssurancePolicy(): AssurancePolicy {
  return getLabEcanEffectiveConfig().assurancePolicy;
}

export function labEcanToolResultOffloadMode(): EcanToolResultOffloadMode {
  return getLabEcanEffectiveConfig().toolResultOffload;
}
