import { describe, expect, test } from '@jest/globals';
import {
  estimatePromptTokensFromMessages,
  estimatePromptTokensFromText,
  isLabEcanReferenceEnabled,
  resolveLabEcanAssurancePolicyIdFromEnv,
  resolveLabEcanAssuranceProfile,
} from '@/shared/config/lab-ecan';
import { resolveLabEcanAssurancePolicy } from '@/backend/ecan/lab-ecan-effective';
import { LAB_HIGH_ASSURANCE_SPAWN_POLICY_ID } from '@/backend/ecan/lab-assurance-policy-catalog';

describe('lab ECAN shared config', () => {
  test('flag defaults on; opt out with 0', () => {
    const prev = process.env.LAB_ECAN_REFERENCE;
    delete process.env.LAB_ECAN_REFERENCE;
    expect(isLabEcanReferenceEnabled()).toBe(true);

    process.env.LAB_ECAN_REFERENCE = '0';
    expect(isLabEcanReferenceEnabled()).toBe(false);

    process.env.LAB_ECAN_REFERENCE = '1';
    expect(isLabEcanReferenceEnabled()).toBe(true);

    if (prev !== undefined) process.env.LAB_ECAN_REFERENCE = prev;
    else delete process.env.LAB_ECAN_REFERENCE;
  });

  test('assurance profile resolves baseline standard high-assurance', () => {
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

  test('char÷4 token proxy', () => {
    expect(estimatePromptTokensFromText('abcd')).toBe(1);
    expect(estimatePromptTokensFromText('')).toBe(0);
    expect(
      estimatePromptTokensFromMessages([
        { role: 'user', content: 'abcd' },
      ]),
    ).toBeGreaterThan(0);
  });
});
