import { afterEach, describe, expect, test } from '@jest/globals';
import {
  LAB_OWM_ROOT_AGENT_SCOPE,
  clearLabDelegationRegistry,
  labDelegateAgentScope,
  registerLabDelegationChild,
  resolveLabOwmContext,
} from '@/backend/ecan/lab-owm-session-scope';

describe('resolveLabOwmContext', () => {
  afterEach(() => {
    clearLabDelegationRegistry();
  });

  test('root tab maps to itself with root agent scope', () => {
    const tab = 'aaaaaaaa-bbbb-4ccc-dddd-eeeeeeeeeeee';
    expect(resolveLabOwmContext(tab)).toEqual({
      owmSessionId: tab,
      agentScope: LAB_OWM_ROOT_AGENT_SCOPE,
      chatTabSessionId: tab,
    });
  });

  test('delegation child maps to parent owm session and delegate scope', () => {
    const parent = '11111111-1111-1111-1111-111111111111';
    const child = '22222222-2222-2222-2222-222222222222';
    registerLabDelegationChild({ childSessionId: child, parentSessionId: parent });
    expect(resolveLabOwmContext(child)).toEqual({
      owmSessionId: parent,
      agentScope: labDelegateAgentScope(child),
      chatTabSessionId: child,
      parentSessionId: parent,
    });
  });
});