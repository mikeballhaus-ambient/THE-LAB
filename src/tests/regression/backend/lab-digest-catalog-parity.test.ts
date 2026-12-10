import { describe, expect, it } from '@jest/globals';
import MCPToolRegistry from '@/backend/mcp/mcp-tool';
import { LAB_BUILTIN_MCP_TOOL_IDS } from '@/backend/ecan/tool-digests/lab-builtin-tool-ids';
import { labDigestCatalogToolNames } from '@/backend/ecan/tool-digests/catalog';

describe('lab digest catalog parity', () => {
  it('LAB_BUILTIN_MCP_TOOL_IDS matches digest catalog keys', () => {
    const catalog = labDigestCatalogToolNames().sort();
    const builtins = [...LAB_BUILTIN_MCP_TOOL_IDS].sort();
    expect(catalog).toEqual(builtins);
  });

  it('every loaded default MCP tool has a digest module', async () => {
    const registry = MCPToolRegistry.getInstance();
    await registry.loadDefaultServers();
    const loaded = registry.getRegisteredTools().map((t) => t.id).sort();
    const catalog = new Set(labDigestCatalogToolNames());
    const missing = loaded.filter((id) => !catalog.has(id));
    expect(missing).toEqual([]);
  });
});