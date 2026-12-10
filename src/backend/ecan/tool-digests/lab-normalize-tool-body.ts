import { parseReadFileMetadataPrefix } from './lab-read-file-format';

/** Map agent-facing tool text to JSON body for registered buildDigest handlers. */
export function labNormalizeToolResultBody(
  toolName: string,
  fullText: string,
  toolOk: boolean,
  toolArgs?: Record<string, unknown>,
): Record<string, unknown> {
  const trimmed = fullText.trim();
  if (!trimmed) {
    return { ok: toolOk, note: 'empty tool result' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    const body: Record<string, unknown> = {
      ok: toolOk,
      text: trimmed,
      content: trimmed,
    };
    if (toolArgs) {
      for (const key of ['path', 'url', 'slug', 'appId', 'articleId', 'workflowId', 'query'] as const) {
        const v = toolArgs[key];
        if (typeof v === 'string' && v.trim()) body[key] = v;
      }
    }
    if (toolName === 'read_file') {
      const { metadata, body: fileBody } = parseReadFileMetadataPrefix(trimmed);
      if (metadata) {
        body.start = metadata.start;
        body.total = metadata.total;
        body.returned = metadata.returned;
        body.contentPreview = fileBody;
        body.text = fileBody;
      }
    }
    return body;
  }

  if (Array.isArray(parsed)) {
    return { ok: toolOk, paths: parsed, entryCount: parsed.length };
  }
  if (parsed && typeof parsed === 'object') {
    const obj = { ...(parsed as Record<string, unknown>) };
    if (obj.ok === undefined && obj.success !== undefined) {
      obj.ok = obj.success !== false;
    } else if (obj.ok === undefined) {
      obj.ok = toolOk;
    }
    return obj;
  }
  return { ok: toolOk, preview: String(parsed) };
}