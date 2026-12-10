/**
 * Lab digest helpers for tests (void-tool-digests parity).
 */
import {
  buildDigestForTool,
  digestSummaryForTool,
  formatDigestSummary,
  type ToolResultDigest,
} from '@ecan-framework/core';
import {
  labDigestBuilderFor,
  labDigestSummaryFor,
  labDigestCatalogToolNames,
} from './tool-digests/catalog';
import {
  getLabToolRegistry,
  labBuildDigestFromFullText,
  labClassifyOffload,
} from './lab-ecan-runtime';

export { labClassifyOffload };

export function labBuildDigest(
  toolName: string,
  fullText: string,
): ToolResultDigest | undefined {
  const reg = getLabToolRegistry();
  if (reg.tools.size > 0) {
    return labBuildDigestFromFullText(toolName, fullText);
  }
  const trimmed = fullText.trim();
  if (!trimmed) return { note: 'empty tool result' };
  try {
    JSON.parse(trimmed);
  } catch {
    return labBuildDigestFromFullText(toolName, fullText);
  }
  return buildDigestForTool(reg, toolName, fullText);
}

export function digestSummaryFromDigest(
  toolName: string,
  digest: ToolResultDigest | undefined,
): string {
  const reg = getLabToolRegistry();
  if (reg.tools.size > 0) {
    return digestSummaryForTool(reg, toolName, digest);
  }
  const custom = labDigestSummaryFor(toolName);
  if (custom && digest) {
    const s = custom(digest);
    if (typeof s === 'string' && s.trim()) return s.trim();
  }
  return formatDigestSummary(toolName, digest);
}

export function getLabDigestCatalogToolNamesList(): string[] {
  return labDigestCatalogToolNames();
}

export { labDigestBuilderFor, labDigestCatalogToolNames };