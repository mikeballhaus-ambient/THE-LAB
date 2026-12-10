import { describe, expect, test } from '@jest/globals';
import { labClassifyOffload } from '@/backend/ecan/lab-ecan-runtime';
import { maybeOffloadToolResultForEcan } from '@/backend/ecan/tool-offload';

describe('lab ECAN tool offload', () => {
  test('lab_kb_search classifies inline so agents see slug list (no ledger pointer)', () => {
    expect(labClassifyOffload('lab_kb_search')).toBe('inline');
    expect(labClassifyOffload('lab_kb_get')).toBe('inline');
    expect(labClassifyOffload('lab_kb_app_context')).toBe('inline');
  });

  test('flag off returns content unchanged (no SQLite required)', () => {
    const prev = process.env.LAB_ECAN_REFERENCE;
    process.env.LAB_ECAN_REFERENCE = '0';
    try {
      const body = JSON.stringify({ ok: true, content: 'x'.repeat(2000) });
      const out = maybeOffloadToolResultForEcan({
        sessionId: 'test-session-offload',
        toolCallId: 'call-1',
        toolName: 'read_file',
        ok: true,
        content: body,
      });
      expect(out).toBe(body);
    } finally {
      if (prev !== undefined) process.env.LAB_ECAN_REFERENCE = prev;
      else delete process.env.LAB_ECAN_REFERENCE;
    }
  });
});
