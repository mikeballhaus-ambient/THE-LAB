/**
 * Shared digest helpers — redact + shape only (void parity).
 */
export function asBoolOk(obj: Record<string, unknown>): boolean {
  if (obj.ok === false || obj.success === false) return false;
  return true;
}

export function strField(
  obj: Record<string, unknown>,
  ...keys: string[]
): string | undefined {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'string' && v.trim()) return v;
  }
  return undefined;
}

export function numField(
  obj: Record<string, unknown>,
  ...keys: string[]
): number | undefined {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return undefined;
}

export function textFromToolBody(body: Record<string, unknown>): string | undefined {
  if (typeof body.content === 'string') return body.content;
  if (typeof body.text === 'string') return body.text;
  return undefined;
}

export type DigestEvidenceMarkers = { begin: string; end: string };

export function digestSummaryLead(toolName: string, path?: string, insert?: string): string {
  const at = path?.trim() ? ` @${path.trim()}` : '';
  return `${toolName}${at}${insert ?? ''}`;
}

export function formatDigestEvidenceBlock(
  lead: string,
  content: string,
  markers: DigestEvidenceMarkers,
): string {
  return `${lead}\n${markers.begin}\n${content}\n${markers.end}`;
}

export function entriesFromDirText(text: string): { path: string; type?: string }[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.map((line) => {
    const dirSuffix = /[/\\]$/.test(line) || line.endsWith('/');
    const base = line.replace(/[/\\]+$/, '');
    return { path: base, type: dirSuffix ? 'dir' : 'file' };
  });
}