/**
 * Lab per-tool digest module contract (void harness parity).
 */
import type { ToolResultDigest } from '@ecan-framework/core';

export type LabDigestSummaryLine = string;

export type LabToolDigestModule<D extends ToolResultDigest = ToolResultDigest> = {
  readonly toolName: string;
  buildDigest: (body: Record<string, unknown>) => D;
  summarizeDigest: (digest: D) => LabDigestSummaryLine;
};

export type AnyLabToolDigestModule = {
  readonly toolName: string;
  buildDigest: (body: Record<string, unknown>) => ToolResultDigest;
  summarizeDigest: (digest: ToolResultDigest) => LabDigestSummaryLine;
};

export function asRegistryDigest(mod: AnyLabToolDigestModule): {
  buildDigest: (body: Record<string, unknown>) => ToolResultDigest;
  digestSummary: (digest: ToolResultDigest) => string;
} {
  return {
    buildDigest: (body) => mod.buildDigest(body),
    digestSummary: (digest) => mod.summarizeDigest(digest),
  };
}

export function eraseDigestModule<D extends ToolResultDigest>(
  mod: LabToolDigestModule<D>,
): AnyLabToolDigestModule {
  return {
    toolName: mod.toolName,
    buildDigest: (body) => mod.buildDigest(body),
    summarizeDigest: (digest) => mod.summarizeDigest(digest as D),
  };
}