/** Detect Chroma KeyError('_type') shapes from mismatched server / empty collection configs. */
export function isChromaConfigTypeError(err: unknown): boolean {
  if (err == null) {
    return false;
  }
  if (typeof err === 'object' && 'key' in err && (err as { key?: unknown }).key === '_type') {
    return true;
  }
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes("KeyError('_type')") ||
    message.includes('KeyError: \'_type\'') ||
    message.includes('KeyError("_type")') ||
    /KeyError.*_type/.test(message) ||
    message.includes("json_map['_type']")
  );
}
