/**
 * Map Laboratory chat-tab session ids → OWM (owmSessionId, agentScope) partitions.
 * Parent tabs: owmSessionId = tab id, agentScope = root.
 * Delegation child tabs: owmSessionId = parentSessionId, agentScope = delegate.<childSessionId>
 * (child tab UUID is the delegation id — 1:1 with persona delegation tabs).
 */
export const LAB_OWM_ROOT_AGENT_SCOPE = 'root';

export type LabOwmContext = {
  /** Canonical OWM session row key (parent for child tabs). */
  owmSessionId: string;
  /** Agent partition within the OWM session. */
  agentScope: string;
  /** Dexie / chat tab id (MCP inject). */
  chatTabSessionId: string;
  parentSessionId?: string;
};

/** In-memory child tab → parent tab (volatile like todoListsStore until persisted). */
const delegationChildToParent = new Map<string, string>();

export function labDelegateAgentScope(childSessionId: string): string {
  return `delegate.${childSessionId}`;
}

export function registerLabDelegationChild(input: {
  childSessionId: string;
  parentSessionId: string;
}): void {
  const child = input.childSessionId.trim();
  const parent = input.parentSessionId.trim();
  if (!child || !parent) return;
  delegationChildToParent.set(child, parent);
}

export function clearLabDelegationRegistry(): void {
  delegationChildToParent.clear();
}

export function getLabDelegationParent(childSessionId: string): string | undefined {
  return delegationChildToParent.get(childSessionId.trim());
}

/**
 * Resolve OWM partition for a chat tab. Always pass the tab UUID from the client / tool context.
 */
export function resolveLabOwmContext(chatTabSessionId: string): LabOwmContext {
  const tab = chatTabSessionId.trim();
  if (!tab) {
    return {
      owmSessionId: tab,
      agentScope: LAB_OWM_ROOT_AGENT_SCOPE,
      chatTabSessionId: tab,
    };
  }

  const parentSessionId = delegationChildToParent.get(tab);
  if (parentSessionId) {
    return {
      owmSessionId: parentSessionId,
      agentScope: labDelegateAgentScope(tab),
      chatTabSessionId: tab,
      parentSessionId,
    };
  }

  return {
    owmSessionId: tab,
    agentScope: LAB_OWM_ROOT_AGENT_SCOPE,
    chatTabSessionId: tab,
  };
}

export function labOwmSyncMapKey(owmSessionId: string, agentScope: string): string {
  return `${owmSessionId}::${agentScope}`;
}