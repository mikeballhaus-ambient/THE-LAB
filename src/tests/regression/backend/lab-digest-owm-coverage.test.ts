import { describe, expect, it } from '@jest/globals';
import {
  digestKindForTool,
} from '@/backend/ecan/tool-digests/lab-digest-builders';
import {
  labDigestCatalogToolNames,
} from '@/backend/ecan/tool-digests/catalog';
import { digestSummaryFromDigest, labBuildDigest } from '@/backend/ecan/lab-tool-digests';
import { registerLabMcpToolsWithEcan, resetLabEcanRuntime } from '@/backend/ecan/lab-ecan-runtime';

const MARKER = 'OWM_COVERAGE_MARKER';

function fixtureForTool(toolName: string): { body?: Record<string, unknown>; fullText?: string } {
  const kind = digestKindForTool(toolName);
  switch (kind) {
    case 'read_file':
      return {
        fullText: `(START:1, TOTAL:5, RETURNED:1)\n${MARKER}\n`,
      };
    case 'list_files':
      return { body: { ok: true, path: '.', paths: [`dir/${MARKER}.txt`] } };
    case 'path_plain':
      return { body: { ok: true, path: `${MARKER}.txt`, text: `created at ${MARKER}.txt` } };
    case 'line_text':
      return { body: { ok: true, path: `${MARKER}.md`, text: MARKER } };
    case 'todo':
      return { body: { ok: true, todoListId: 'list-1', name: MARKER } };
    case 'workflow':
      return { body: { success: true, workflowId: 'wf-1', title: MARKER, status: 'active' } };
    case 'integrations':
      return { body: { ok: true, hostAppId: 'task-list', slot: MARKER } };
    case 'kb_search':
      return { body: { ok: true, query: MARKER, articles: [{ slug: MARKER, title: MARKER }] } };
    case 'kb_get':
      return { body: { ok: true, slug: MARKER, title: MARKER } };
    case 'kb_app':
      return {
        body: { ok: true, appId: 'chess', name: MARKER, appSystemInstructions: MARKER.repeat(20) },
      };
    case 'app_sql':
      return { body: { ok: true, appId: 'demo', table: MARKER, rowCount: 2 } };
    case 'app_meta':
      return { body: { ok: true, appId: MARKER, name: MARKER } };
    case 'persona':
      return { body: { ok: true, persona: MARKER } };
    case 'search':
      return { body: { ok: true, query: MARKER, matchCount: 1 } };
    case 'fetch':
      return { body: { ok: true, url: `https://example.com/${MARKER}`, text: MARKER } };
    case 'terminal':
      return { body: { ok: true, exitCode: 0, stdout: MARKER } };
    case 'ui_discover':
      return { body: { ok: true, elementCount: 3 } };
    case 'ui_action':
      return { body: { ok: true, action: 'click', elementRef: MARKER } };
    case 'context7':
      return { body: { ok: true, libraryId: MARKER, query: MARKER } };
    default:
      return { body: { ok: true, token: MARKER, note: MARKER } };
  }
}

function patternsForTool(toolName: string): RegExp[] {
  const kind = digestKindForTool(toolName);
  const patterns: RegExp[] = [new RegExp(toolName.replace(/_/g, '_'))];
  if (kind === 'kb_app') {
    patterns.push(/instructionsLen=/, /appId=chess/);
    return patterns;
  }
  if (kind !== 'ui_discover') {
    patterns.push(new RegExp(MARKER));
  }
  return patterns;
}

describe('lab digest OWM coverage (all catalog tools)', () => {
  beforeAll(() => {
    resetLabEcanRuntime();
    registerLabMcpToolsWithEcan();
  });

  afterAll(() => {
    resetLabEcanRuntime();
  });

  it('catalog tool count matches builtin list', () => {
    expect(labDigestCatalogToolNames().length).toBeGreaterThanOrEqual(79);
  });

  const catalog = labDigestCatalogToolNames().sort();

  for (const toolName of catalog) {
    describe(toolName, () => {
      it('digestSummary preserves critical fields', () => {
        const fixture = fixtureForTool(toolName);
        const digest = fixture.fullText
          ? labBuildDigest(toolName, fixture.fullText)
          : labBuildDigest(toolName, JSON.stringify(fixture.body));
        expect(digest).toBeDefined();
        const summary = digestSummaryFromDigest(toolName, digest);
        expect(summary.trim().length).toBeGreaterThan(0);
        for (const re of patternsForTool(toolName)) {
          expect(summary).toMatch(re);
        }
      });
    });
  }
});