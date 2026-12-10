import type { ToolResultDigest } from '@ecan-framework/core';
import type { LabToolDigestModule } from './types';
import { asBoolOk, strField } from './shared';

type OkDigest = ToolResultDigest & { ok: boolean };

export function createExternalToolDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      return {
        ok: asBoolOk(body),
        preview: strField(body, 'preview', 'note', 'text')?.slice(0, 120),
        error: strField(body, 'error'),
      };
    },
    summarizeDigest(d) {
      const preview = typeof d.preview === 'string' ? d.preview : '';
      return `external_tool ${toolName}${preview ? ` ${preview}` : ''}`.trim();
    },
  };
}