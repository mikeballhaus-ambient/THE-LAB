let activeToolArgs: Record<string, unknown> | undefined;
let activeToolOk = true;

export function setLabEcanDigestContext(
  toolArgs: Record<string, unknown> | undefined,
  toolOk: boolean,
): void {
  activeToolArgs = toolArgs;
  activeToolOk = toolOk;
}

export function getLabEcanDigestToolArgs(): Record<string, unknown> | undefined {
  return activeToolArgs;
}

export function getLabEcanDigestToolOk(): boolean {
  return activeToolOk;
}

export function clearLabEcanDigestContext(): void {
  activeToolArgs = undefined;
  activeToolOk = true;
}