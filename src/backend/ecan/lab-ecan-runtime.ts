/**
 * Process-scoped ECAN runtime + tool registry for THE-LAB (void reference host).
 * Execution stays in mcp-utils; registry supplies digest / classify / audit only.
 */
import {
  buildDigestForTool,
  createEcanRuntime,
  createToolRegistry,
  defaultToolSurfaceAdapter,
  registerTool,
  type EcanRuntime,
  type RegisteredTool,
  type ToolRegistry,
  type ToolSurfaceAdapter,
  type ToolResultDigest,
} from '@ecan-framework/core';
import { resolveLabEcanAssurancePolicy } from './lab-ecan-effective';
import {
  LAB_BUILTIN_MCP_TOOL_IDS,
  LAB_TOOL_DIGEST_MODULES,
  labDigestCatalogToolNames,
} from './tool-digests/catalog';
import { eraseDigestModule, asRegistryDigest } from './tool-digests/types';
import { createExternalToolDigest } from './tool-digests/external-generic';
import { labNormalizeToolResultBody } from './tool-digests/lab-normalize-tool-body';
import {
  clearLabEcanDigestContext,
  getLabEcanDigestToolArgs,
  getLabEcanDigestToolOk,
} from './tool-digests/lab-digest-context';
import { LAB_LEDGER_RECALL_TOOL_NAME } from './lab-host-tools';

const PATH_TOOLS = new Set([
  'read_file',
  'list_files',
  'create_file',
  'update_file_update_file',
  'update_file_get_line_content',
  'update_file_get_diff_template',
  'remove_file',
  'create_directory',
  'remove_directory',
  'documentor_save_document',
  'documentor_update_document',
  'documentor_get_line_content',
  'documentor_get_diff_template',
  'search_repository',
]);

const URL_TOOLS = new Set(['web_fetch', 'web_query']);

const INLINE_OFFLOAD_TOOLS = new Set([
  LAB_LEDGER_RECALL_TOOL_NAME,
  'awaiter',
  /** KB tools return prose/slug lists agents must read to call lab_kb_get. */
  'lab_kb_search',
  'lab_kb_get',
  'lab_kb_app_context',
  'todo_list_get_todo_list_state',
  'todo_list_list_todo_lists',
  'app_management_get_app',
  'app_management_get_apps',
  'lab_workflow_get',
  'lab_workflow_list',
  'lab_workflow_list_node_types',
  'lab_workflow_list_trigger_events',
  'lab_workflow_list_app_services',
  'lab_workflow_list_executions',
  'lab_workflow_list_versions',
  'lab_workflow_get_failures',
  'lab_integrations_list_bindings',
  'lab_integrations_hub_discovery',
  'persona_manager_response_persona',
]);

let registry: ToolRegistry | null = null;
let runtime: EcanRuntime | null = null;
let catalogToolNames: string[] = [...LAB_BUILTIN_MCP_TOOL_IDS];

export function labClassifyOffload(
  toolName: string,
): 'inline' | 'opaque' | 'stateful' {
  if (INLINE_OFFLOAD_TOOLS.has(toolName)) return 'inline';
  if (PATH_TOOLS.has(toolName)) return 'opaque';
  if (URL_TOOLS.has(toolName)) return 'opaque';
  if (toolName === 'run_terminal_command' || toolName === 'search_repository') return 'opaque';
  if (toolName.startsWith('todo_list_')) return 'stateful';
  if (toolName.startsWith('lab_workflow_')) return 'stateful';
  if (toolName.startsWith('app_management_')) return 'stateful';
  if (toolName.startsWith('lab_integrations_')) return 'stateful';
  if (toolName.startsWith('persona_manager_')) return 'stateful';
  if (toolName === 'ui_automation_discover_elements') return 'opaque';
  if (toolName.startsWith('lab_kb_')) return 'inline';
  if (toolName.startsWith('documentor_')) return 'opaque';
  if (toolName.startsWith('context7_')) return 'opaque';
  return defaultToolSurfaceAdapter.classifyOffload(toolName);
}

function projectAuditArgsForLab(
  toolName: string,
  args: Record<string, unknown>,
): { mcpToolName: string; arguments: Record<string, unknown> } | null {
  if (PATH_TOOLS.has(toolName)) {
    const pathArg = typeof args.path === 'string' ? args.path : undefined;
    return {
      mcpToolName: 'read_file',
      arguments: pathArg != null ? { path: pathArg } : {},
    };
  }
  if (URL_TOOLS.has(toolName)) {
    const url = typeof args.url === 'string' ? args.url : undefined;
    return {
      mcpToolName: 'web_fetch',
      arguments: url != null ? { url } : {},
    };
  }
  return null;
}

function buildRegisteredTool(name: string): RegisteredTool {
  const digestMod = LAB_TOOL_DIGEST_MODULES[name];
  if (!digestMod && LAB_BUILTIN_MCP_TOOL_IDS.includes(name as (typeof LAB_BUILTIN_MCP_TOOL_IDS)[number])) {
    throw new Error(`lab_ecan_missing_digest_module:${name}`);
  }
  const digestAdapters = digestMod ? asRegistryDigest(digestMod) : undefined;
  return {
    name,
    classifyOffload: labClassifyOffload(name),
    ...(digestAdapters
      ? {
          buildDigest: (body: Record<string, unknown>) => digestAdapters.buildDigest(body),
          digestSummary: (digest) => digestAdapters.digestSummary(digest),
        }
      : {}),
    projectAuditArgs: (toolName, args) => projectAuditArgsForLab(toolName, args),
  };
}

function rebuildRegistry(toolNames: string[]): ToolRegistry {
  registry = createToolRegistry();
  const unique = [...new Set(toolNames.filter(Boolean))].sort();
  for (const name of unique) {
    registerTool(registry, buildRegisteredTool(name));
  }
  return registry;
}

function ensureRegistry(): ToolRegistry {
  if (registry) return registry;
  return rebuildRegistry(catalogToolNames);
}

export function labBuildDigestFromFullText(
  toolName: string,
  fullText: string,
): ToolResultDigest | undefined {
  const reg = ensureRegistry();
  const body = labNormalizeToolResultBody(
    toolName,
    fullText,
    getLabEcanDigestToolOk(),
    getLabEcanDigestToolArgs(),
  );
  const registered = reg.tools.get(toolName);
  if (registered?.buildDigest) {
    return registered.buildDigest(body);
  }
  return buildDigestForTool(reg, toolName, fullText);
}

function createLabToolSurfaceAdapter(): ToolSurfaceAdapter {
  return {
    recallToolName: LAB_LEDGER_RECALL_TOOL_NAME,
    classifyOffload: labClassifyOffload,
    buildDigest(toolName, fullText) {
      return labBuildDigestFromFullText(toolName, fullText);
    },
    argAuditFamily(toolName: string) {
      if (PATH_TOOLS.has(toolName)) return 'filesystem';
      if (URL_TOOLS.has(toolName)) return 'fetch';
      return defaultToolSurfaceAdapter.argAuditFamily?.(toolName) ?? null;
    },
  };
}

/** Merge MCP tool names into the ECAN registry (built-ins + optional external). */
export function registerLabMcpToolsWithEcan(toolNames?: string[]): ToolRegistry {
  const incoming = toolNames ?? labDigestCatalogToolNames();
  let addedExternal = false;
  for (const name of incoming) {
    if (!LAB_TOOL_DIGEST_MODULES[name]) {
      LAB_TOOL_DIGEST_MODULES[name] = eraseDigestModule(createExternalToolDigest(name));
      addedExternal = true;
    }
  }
  for (const id of LAB_BUILTIN_MCP_TOOL_IDS) {
    if (!LAB_TOOL_DIGEST_MODULES[id]) {
      throw new Error(`lab_ecan_missing_builtin_digest:${id}`);
    }
  }
  const next = [...new Set([...LAB_BUILTIN_MCP_TOOL_IDS, ...incoming])].sort();
  const unchanged =
    !addedExternal &&
    next.length === catalogToolNames.length &&
    next.every((n, i) => n === catalogToolNames[i]);
  if (unchanged) {
    return ensureRegistry();
  }
  catalogToolNames = next;
  registry = null;
  runtime = null;
  return rebuildRegistry(catalogToolNames);
}

export function getLabToolRegistry(): ToolRegistry {
  return ensureRegistry();
}

export function getLabEcanRuntime(): EcanRuntime {
  if (!runtime) {
    runtime = createEcanRuntime({
      assurance: resolveLabEcanAssurancePolicy(),
      tools: createLabToolSurfaceAdapter(),
      registry: getLabToolRegistry(),
      defaultProfile: 'baseline',
    });
  }
  return runtime;
}

export function getLabCatalogToolNames(): readonly string[] {
  return catalogToolNames;
}

/** Rebuild after env/assurance changes (mainly for tests). */
export function resetLabEcanRuntime(): void {
  registry = null;
  runtime = null;
  catalogToolNames = [...LAB_BUILTIN_MCP_TOOL_IDS];
}

ensureRegistry();