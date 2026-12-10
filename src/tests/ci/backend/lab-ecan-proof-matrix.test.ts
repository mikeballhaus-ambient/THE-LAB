import { afterAll, afterEach, beforeAll, describe, expect, test } from '@jest/globals';
import { assurancePresets } from '@ecan-framework/core';
import { auditLabToolInvocation } from '@/backend/ecan/lab-ecan-bridge';
import {
  buildLabBaselineSpawnPolicy,
  buildLabHighAssuranceSpawnPolicy,
} from '@/backend/ecan/lab-assurance-policy-catalog';
import { LAB_SPAWN_DELEGATION_TOOL_ID } from '@/backend/ecan/lab-host-tools';
import {
  registerLabMcpToolsWithEcan,
  resetLabEcanRuntime,
} from '@/backend/ecan/lab-ecan-runtime';

describe('lab ECAN proof matrix (spawn rows)', () => {
  const prevRef = process.env.LAB_ECAN_REFERENCE;
  const prevProfile = process.env.LAB_ECAN_ASSURANCE_PROFILE;
  const prevPolicyId = process.env.LAB_ECAN_ASSURANCE_POLICY_ID;

  beforeAll(() => {
    process.env.LAB_ECAN_REFERENCE = '1';
    resetLabEcanRuntime();
    registerLabMcpToolsWithEcan();
  });

  afterEach(() => {
    if (prevProfile !== undefined) process.env.LAB_ECAN_ASSURANCE_PROFILE = prevProfile;
    else delete process.env.LAB_ECAN_ASSURANCE_PROFILE;
    if (prevPolicyId !== undefined) process.env.LAB_ECAN_ASSURANCE_POLICY_ID = prevPolicyId;
    else delete process.env.LAB_ECAN_ASSURANCE_POLICY_ID;
  });

  afterAll(() => {
    if (prevRef !== undefined) process.env.LAB_ECAN_REFERENCE = prevRef;
    else delete process.env.LAB_ECAN_REFERENCE;
    resetLabEcanRuntime();
  });

  const activateArgs = {
    sessionId: 'a1b2c3d4-e5f6-4789-a012-3456789abcde',
    targetPersona: 'Code',
    taskDescription: 'List repository fixtures',
  };

  test('baseline allows lab spawn primitive', () => {
    const verdict = auditLabToolInvocation({
      toolName: LAB_SPAWN_DELEGATION_TOOL_ID,
      args: activateArgs,
      routeKnown: true,
      assurancePolicy: { ...assurancePresets.baseline },
    });
    expect(verdict.ok).toBe(true);
  });

  test('standard blocks lab spawn primitive under zeroSpawn', () => {
    const verdict = auditLabToolInvocation({
      toolName: LAB_SPAWN_DELEGATION_TOOL_ID,
      args: activateArgs,
      routeKnown: true,
      assurancePolicy: { ...assurancePresets.standard },
    });
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) {
      expect(verdict.spawnBlocked).toBe(true);
      expect(verdict.surface).toBe('spawn');
    }
  });

  test('lab.high-assurance-spawn allows activate', () => {
    const policy = buildLabHighAssuranceSpawnPolicy();
    expect(policy.zeroSpawn).toBe(false);
    const verdict = auditLabToolInvocation({
      toolName: LAB_SPAWN_DELEGATION_TOOL_ID,
      args: activateArgs,
      routeKnown: true,
      assurancePolicy: policy,
    });
    expect(verdict.ok).toBe(true);
  });

  test('lab.baseline-spawn allows activate', () => {
    const policy = buildLabBaselineSpawnPolicy();
    const verdict = auditLabToolInvocation({
      toolName: LAB_SPAWN_DELEGATION_TOOL_ID,
      args: activateArgs,
      routeKnown: true,
      assurancePolicy: policy,
    });
    expect(verdict.ok).toBe(true);
  });
});