import type { ToolResultDigest } from '@ecan-framework/core';
import {
  digestSummaryLead,
  formatDigestEvidenceBlock,
  type DigestEvidenceMarkers,
} from './shared';

const FILE_MARKERS: DigestEvidenceMarkers = {
  begin: '--- file begin ---',
  end: '--- file end ---',
};

type LabReadDigest = ToolResultDigest & {
  ok: boolean;
  path?: string;
  start?: number;
  total?: number;
  returned?: number;
  contentPreview?: string;
  error?: string;
};

export function summarizeLabFileReadDigest(toolName: string, d: LabReadDigest): string {
  const path = typeof d.path === 'string' ? d.path : undefined;
  if (d.error) {
    return `${toolName} error=${d.error}${path ? ` @${path}` : ''}`;
  }
  const meta =
    typeof d.start === 'number' && typeof d.total === 'number' && typeof d.returned === 'number'
      ? ` START=${d.start} TOTAL=${d.total} RETURNED=${d.returned}`
      : '';
  const lead = `${digestSummaryLead(toolName, path)}${meta}`.trim();
  if (typeof d.contentPreview === 'string' && d.contentPreview.length > 0) {
    return formatDigestEvidenceBlock(lead, d.contentPreview, FILE_MARKERS);
  }
  return lead;
}