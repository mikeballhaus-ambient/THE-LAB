import type { ToolResultDigest } from '@ecan-framework/core';
import { asBoolOk, entriesFromDirText, strField, textFromToolBody } from './shared';

export function buildLabFsDigest(body: Record<string, unknown>): ToolResultDigest & { ok: boolean } {
  const digest: ToolResultDigest & { ok: boolean } = {
    ok: asBoolOk(body),
    path: strField(body, 'path', 'file_path', 'requested', 'directory'),
    error: strField(body, 'error'),
  };
  if (Array.isArray(body.paths)) {
    const paths = body.paths.filter((p): p is string => typeof p === 'string');
    digest.entries = paths.map((p) => ({ path: p }));
    digest.entryCount = paths.length;
  } else if (Array.isArray(body.entries)) {
    digest.entries = body.entries as ToolResultDigest['entries'];
    digest.entryCount = Array.isArray(body.entries) ? body.entries.length : undefined;
  } else {
    const text = textFromToolBody(body);
    if (text) {
      try {
        const parsed = JSON.parse(text) as unknown;
        if (Array.isArray(parsed)) {
          const paths = parsed.filter((p): p is string => typeof p === 'string');
          digest.entries = paths.map((p) => ({ path: p }));
          digest.entryCount = paths.length;
        }
      } catch {
        const entries = entriesFromDirText(text);
        if (entries.length) {
          digest.entries = entries;
          digest.entryCount = entries.length;
        }
      }
    }
  }
  const content = typeof body.content === 'string' ? body.content : textFromToolBody(body);
  if (content !== undefined) digest.contentPreview = content;
  return digest;
}

export function summarizeLabFsDigest(
  toolName: string,
  d: ToolResultDigest & { ok: boolean },
): string {
  if (d.error) return `${toolName} error=${d.error}`;
  const path = typeof d.path === 'string' ? d.path : '';
  if (Array.isArray(d.entries)) {
    const names = d.entries
      .map((e) => {
        if (!e || typeof e !== 'object') return '';
        const p = (e as { path?: string }).path;
        return p ? p.split(/[/\\]/).pop() || p : '';
      })
      .filter(Boolean);
    const n = typeof d.entryCount === 'number' ? d.entryCount : names.length;
    const list = names.length ? ` [${names.join(',')}]` : '';
    return `${toolName} dir ${path}${list} n=${n}`.trim();
  }
  return `${toolName} ok path=${path}`.trim();
}