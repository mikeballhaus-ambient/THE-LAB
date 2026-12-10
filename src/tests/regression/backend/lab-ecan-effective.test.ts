import { describe, expect, test } from '@jest/globals';
import {
  resolveLabEcanAssurancePolicyIdFromEnv,
  resolveLabEcanAssuranceProfile,
} from '@/shared/config/lab-ecan';
import { resolveLabEcanAssurancePolicy } from '@/backend/ecan/lab-ecan-effective';
import { LAB_HIGH_ASSURANCE_SPAWN_POLICY_ID } from '@/backend/ecan/lab-assurance-policy-catalog';

describe('lab ECAN effective assurance', () => {
  test('profile and policy id resolve to AssurancePolicy documents', () => {
    const prevProfile = process.env.LAB_ECAN_ASSURANCE_PROFILE;
    const prevPolicyId = process.env.LAB_ECAN_ASSURANCE_POLICY_ID;
    delete process.env.LAB_ECAN_ASSURANCE_POLICY_ID;

    process.env.LAB_ECAN_ASSURANCE_PROFILE = 'high-assurance';
    expect(resolveLabEcanAssuranceProfile()).toBe('high-assurance');
    expect(resolveLabEcanAssurancePolicy().zeroSpawn).toBe(true);

    process.env.LAB_ECAN_ASSURANCE_PROFILE = 'baseline';
    expect(resolveLabEcanAssurancePolicy().zeroSpawn).toBe(false);

    process.env.LAB_ECAN_ASSURANCE_POLICY_ID = LAB_HIGH_ASSURANCE_SPAWN_POLICY_ID;
    delete process.env.LAB_ECAN_ASSURANCE_PROFILE;
    expect(resolveLabEcanAssurancePolicyIdFromEnv()).toBe(LAB_HIGH_ASSURANCE_SPAWN_POLICY_ID);
    expect(resolveLabEcanAssurancePolicy().id).toBe(LAB_HIGH_ASSURANCE_SPAWN_POLICY_ID);
    expect(resolveLabEcanAssurancePolicy().zeroSpawn).toBe(false);

    if (prevProfile !== undefined) process.env.LAB_ECAN_ASSURANCE_PROFILE = prevProfile;
    else delete process.env.LAB_ECAN_ASSURANCE_PROFILE;
    if (prevPolicyId !== undefined) process.env.LAB_ECAN_ASSURANCE_POLICY_ID = prevPolicyId;
    else delete process.env.LAB_ECAN_ASSURANCE_POLICY_ID;
  });
});