import { describe, expect, it } from '@jest/globals';
import { digestSummaryFromDigest, labBuildDigest } from '@/backend/ecan/lab-tool-digests';
import { registerLabMcpToolsWithEcan, resetLabEcanRuntime } from '@/backend/ecan/lab-ecan-runtime';
import { setLabEcanDigestContext, clearLabEcanDigestContext } from '@/backend/ecan/tool-digests/lab-digest-context';

describe('lab-tool-digests', () => {
  beforeAll(() => {
    resetLabEcanRuntime();
    registerLabMcpToolsWithEcan();
  });

  afterAll(() => {
    resetLabEcanRuntime();
  });

  it('read_file plain text includes START/TOTAL and file markers', () => {
    const fullText = '(START:1, TOTAL:42, RETURNED:2)\nconst x = 1;\n';
    setLabEcanDigestContext({ path: 'src/foo.ts' }, true);
    try {
      const digest = labBuildDigest('read_file', fullText);
      expect(digest).toBeDefined();
      const summary = digestSummaryFromDigest('read_file', digest);
      expect(summary).toMatch(/read_file/);
      expect(summary).toMatch(/START=1/);
      expect(summary).toMatch(/TOTAL=42/);
      expect(summary).toMatch(/RETURNED=2/);
      expect(summary).toMatch(/src\/foo\.ts/);
      expect(summary).toMatch(/file begin/);
      expect(summary).toMatch(/const x = 1/);
    } finally {
      clearLabEcanDigestContext();
    }
  });

  it('lab_kb_search summarizes slug list without dumping body', () => {
    const body = {
      ok: true,
      query: 'crm',
      articles: [{ slug: 'crm-guide', title: 'CRM Guide' }],
    };
    const digest = labBuildDigest('lab_kb_search', JSON.stringify(body));
    const summary = digestSummaryFromDigest('lab_kb_search', digest);
    expect(summary).toMatch(/lab_kb_search/);
    expect(summary).toMatch(/query=crm/);
    expect(summary).toMatch(/n=1/);
    expect(summary).toMatch(/crm-guide/);
  });
});