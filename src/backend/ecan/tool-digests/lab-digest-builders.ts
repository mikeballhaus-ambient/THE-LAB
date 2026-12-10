import type { ToolResultDigest } from '@ecan-framework/core';
import type { LabToolDigestModule } from './types';
import { getLabEcanDigestToolArgs, getLabEcanDigestToolOk } from './lab-digest-context';
import { asBoolOk, numField, strField, textFromToolBody } from './shared';
import { buildLabFsDigest, summarizeLabFsDigest } from './lab-fs-digest';
import { parseReadFileMetadataPrefix } from './lab-read-file-format';
import { summarizeLabFileReadDigest } from './lab-read-summarize';

type OkDigest = ToolResultDigest & { ok: boolean };

export function createPathPlainDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      const path =
        strField(body, 'path', 'file_path') ??
        (typeof body.text === 'string' ? extractPathFromPlainAck(body.text) : undefined);
      return {
        ok: asBoolOk(body),
        path,
        error: asBoolOk(body) ? undefined : strField(body, 'error') ?? strField(body, 'text', 'content'),
      };
    },
    summarizeDigest(d) {
      if (!d.ok && d.error) return `${toolName} error=${d.error}`;
      const p = typeof d.path === 'string' ? d.path : '';
      return `${toolName} ok @${p}`.trim();
    },
  };
}

function extractPathFromPlainAck(text: string): string | undefined {
  const m = text.match(/(?:at|to)\s+([^\s]+)$/i);
  return m?.[1];
}

export function createFsListDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      return buildLabFsDigest(body);
    },
    summarizeDigest(d) {
      return summarizeLabFsDigest(toolName, d);
    },
  };
}

export function createReadFileDigest(): LabToolDigestModule<OkDigest> {
  return {
    toolName: 'read_file',
    buildDigest(body) {
      const digest: OkDigest = {
        ok: asBoolOk(body),
        path: strField(body, 'path'),
        error: strField(body, 'error'),
      };
      if (typeof body.start === 'number') digest.start = body.start;
      if (typeof body.total === 'number') digest.total = body.total;
      if (typeof body.returned === 'number') digest.returned = body.returned;
      const text = textFromToolBody(body);
      if (text) {
        const { metadata, body: fileBody } = parseReadFileMetadataPrefix(text);
        if (metadata) {
          digest.start = metadata.start;
          digest.total = metadata.total;
          digest.returned = metadata.returned;
          digest.contentPreview = fileBody;
        } else {
          digest.contentPreview = text;
        }
      } else if (typeof body.contentPreview === 'string') {
        digest.contentPreview = body.contentPreview;
      }
      return digest;
    },
    summarizeDigest(d) {
      return summarizeLabFileReadDigest('read_file', d);
    },
  };
}

export function createLineTextDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      const digest: OkDigest = {
        ok: asBoolOk(body),
        path: strField(body, 'path', 'filePath', 'documentPath'),
      };
      const text = textFromToolBody(body);
      if (text) {
        const len = text.length;
        digest.preview = `len=${len}`;
        if (len <= 240) digest.contentPreview = text;
      }
      return digest;
    },
    summarizeDigest(d) {
      const path = typeof d.path === 'string' ? d.path : '';
      const len =
        typeof d.contentPreview === 'string'
          ? d.contentPreview.length
          : typeof d.preview === 'string'
            ? d.preview
            : '';
      return `${toolName}${path ? ` @${path}` : ''} ${len}`.trim();
    },
  };
}

export function createTodoDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      const ok = getLabEcanDigestToolOk() && asBoolOk(body);
      const digest: OkDigest = { ok };
      const listId = strField(body, 'todoListId');
      if (listId) digest.todoListId = listId;
      const itemId = strField(body, 'itemId');
      if (itemId) digest.itemId = itemId;
      if (Array.isArray(body.items)) digest.itemCount = body.items.length;
      if (Array.isArray(body.todoLists)) digest.listCount = body.todoLists.length;
      const name = strField(body, 'name');
      if (name) digest.name = name;
      if (!ok) {
        const toolArgs = getLabEcanDigestToolArgs();
        const err =
          strField(body, 'error') ??
          textFromToolBody(body) ??
          (typeof body.message === 'string' ? body.message : undefined);
        if (err) digest.error = err;
        if (!digest.todoListId && toolArgs) {
          const argListId = strField(toolArgs, 'todoListId');
          if (argListId) digest.todoListId = argListId;
        }
        if (!digest.name && toolArgs) {
          const argName = strField(toolArgs, 'name');
          if (argName) digest.name = argName;
        }
      }
      return digest;
    },
    summarizeDigest(d) {
      if (!d.ok) {
        if (typeof d.error === 'string' && d.error.trim()) {
          return `${toolName} error=${d.error.trim()}`;
        }
      }
      const bits: string[] = [];
      if (typeof d.todoListId === 'string') bits.push(`list=${d.todoListId}`);
      if (typeof d.itemId === 'string') bits.push(`item=${d.itemId}`);
      if (typeof d.name === 'string') bits.push(`name=${d.name}`);
      if (typeof d.itemCount === 'number') bits.push(`items=${d.itemCount}`);
      if (typeof d.listCount === 'number') bits.push(`lists=${d.listCount}`);
      return `${toolName} ${bits.join(' ')}`.trim();
    },
  };
}

const WORKFLOW_ID_KEYS = [
  'workflowId',
  'id',
  'executionId',
  'runId',
  'versionId',
] as const;

export function createWorkflowDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      const digest: OkDigest = {
        ok: asBoolOk(body),
        error: strField(body, 'error', 'message'),
      };
      for (const k of WORKFLOW_ID_KEYS) {
        const v = strField(body, k);
        if (v) (digest as Record<string, unknown>)[k] = v;
      }
      const title = strField(body, 'title', 'name');
      if (title) digest.title = title;
      const status = strField(body, 'status');
      if (status) digest.status = status;
      digest.nodeCount = numField(body, 'nodeCount');
      digest.count = numField(body, 'count');
      return digest;
    },
    summarizeDigest(d) {
      if (!d.ok && d.error) return `${toolName} error=${d.error}`;
      const parts: string[] = [toolName];
      for (const k of WORKFLOW_ID_KEYS) {
        const v = (d as Record<string, unknown>)[k];
        if (typeof v === 'string' && v) parts.push(`${k}=${v}`);
      }
      if (typeof d.status === 'string') parts.push(`status=${d.status}`);
      if (typeof d.title === 'string') parts.push(`title=${d.title}`);
      if (typeof d.count === 'number') parts.push(`n=${d.count}`);
      return parts.join(' ');
    },
  };
}

export function createIntegrationsDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      return {
        ok: asBoolOk(body),
        hostAppId: strField(body, 'hostAppId', 'hostId'),
        slot: strField(body, 'slot', 'slotId', 'formSlot', 'chartSlot'),
        bindingId: strField(body, 'bindingId', 'id'),
        error: strField(body, 'error'),
        count: numField(body, 'count'),
      };
    },
    summarizeDigest(d) {
      if (d.error) return `${toolName} error=${d.error}`;
      const bits = [
        typeof d.hostAppId === 'string' ? `host=${d.hostAppId}` : '',
        typeof d.slot === 'string' ? `slot=${d.slot}` : '',
        typeof d.bindingId === 'string' ? `binding=${d.bindingId}` : '',
        typeof d.count === 'number' ? `n=${d.count}` : '',
      ].filter(Boolean);
      return `${toolName} ${bits.join(' ')}`.trim();
    },
  };
}

export function createKbSearchDigest(): LabToolDigestModule<OkDigest> {
  return createKbDigest('lab_kb_search', ['query', 'appId', 'category'], 'articles');
}

export function createKbGetDigest(): LabToolDigestModule<OkDigest> {
  return createKbDigest('lab_kb_get', ['slug', 'articleId'], 'article');
}

export function createKbAppContextDigest(): LabToolDigestModule<OkDigest> {
  return {
    toolName: 'lab_kb_app_context',
    buildDigest(body) {
      const instructions = strField(body, 'appSystemInstructions', 'systemInstructions');
      return {
        ok: asBoolOk(body),
        appId: strField(body, 'appId'),
        title: strField(body, 'name', 'title'),
        instructionsLen: instructions?.length,
        port: numField(body, 'port'),
        enabled: body.enabled === true,
      };
    },
    summarizeDigest(d) {
      const appId = typeof d.appId === 'string' ? d.appId : '';
      const len = typeof d.instructionsLen === 'number' ? ` instructionsLen=${d.instructionsLen}` : '';
      const port = typeof d.port === 'number' ? ` port=${d.port}` : '';
      return `lab_kb_app_context appId=${appId}${port}${len}`.trim();
    },
  };
}

function createKbDigest(
  toolName: string,
  argKeys: string[],
  listKey: string,
): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      const digest: OkDigest = { ok: asBoolOk(body) };
      for (const k of argKeys) {
        const v = strField(body, k);
        if (v) (digest as Record<string, unknown>)[k] = v;
      }
      const articles = body[listKey] ?? body.articles ?? body.results;
      if (Array.isArray(articles)) {
        digest.entryCount = articles.length;
        const slugs = articles
          .map((a) => {
            if (!a || typeof a !== 'object') return '';
            const row = a as Record<string, unknown>;
            const slug = strField(row, 'slug');
            const title = strField(row, 'title');
            return slug ?? title ?? '';
          })
          .filter(Boolean)
          .slice(0, 8);
        if (slugs.length) digest.preview = slugs.join(',');
      }
      const title = strField(body, 'title');
      if (title) digest.title = title;
      const slug = strField(body, 'slug');
      if (slug) digest.slug = slug;
      return digest;
    },
    summarizeDigest(d) {
      const parts = [toolName];
      for (const k of argKeys) {
        const v = (d as Record<string, unknown>)[k];
        if (typeof v === 'string') parts.push(`${k}=${v}`);
      }
      if (typeof d.slug === 'string') parts.push(`slug=${d.slug}`);
      if (typeof d.title === 'string') parts.push(`title=${d.title}`);
      if (typeof d.entryCount === 'number') parts.push(`n=${d.entryCount}`);
      if (typeof d.preview === 'string' && d.preview) parts.push(`[${d.preview}]`);
      return parts.join(' ');
    },
  };
}

export function createAppSqlDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      return {
        ok: asBoolOk(body),
        appId: strField(body, 'appId'),
        table: strField(body, 'table', 'tableName'),
        rowCount: numField(body, 'rowCount', 'count', 'affectedRows'),
        error: strField(body, 'error'),
      };
    },
    summarizeDigest(d) {
      if (d.error) return `${toolName} error=${d.error}`;
      const bits = [
        typeof d.appId === 'string' ? `app=${d.appId}` : '',
        typeof d.table === 'string' ? `table=${d.table}` : '',
        typeof d.rowCount === 'number' ? `rows=${d.rowCount}` : '',
      ].filter(Boolean);
      return `${toolName} ${bits.join(' ')}`.trim();
    },
  };
}

export function createAppMetaDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      return {
        ok: asBoolOk(body),
        appId: strField(body, 'appId', 'id'),
        name: strField(body, 'name'),
        table: strField(body, 'table', 'tableName'),
        column: strField(body, 'column', 'columnName'),
        error: strField(body, 'error'),
        count: numField(body, 'count'),
      };
    },
    summarizeDigest(d) {
      if (d.error) return `${toolName} error=${d.error}`;
      const bits = [
        typeof d.appId === 'string' ? `appId=${d.appId}` : '',
        typeof d.name === 'string' ? `name=${d.name}` : '',
        typeof d.table === 'string' ? `table=${d.table}` : '',
        typeof d.column === 'string' ? `column=${d.column}` : '',
        typeof d.count === 'number' ? `n=${d.count}` : '',
      ].filter(Boolean);
      return `${toolName} ${bits.join(' ')}`.trim();
    },
  };
}

export function createPersonaDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      return {
        ok: asBoolOk(body),
        persona: strField(body, 'persona', 'personaName', 'name'),
        todoSeedCount: numField(body, 'todoSeedCount', 'seedCount'),
        error: strField(body, 'error'),
      };
    },
    summarizeDigest(d) {
      const persona = typeof d.persona === 'string' ? d.persona : '';
      const seeds = typeof d.todoSeedCount === 'number' ? ` seeds=${d.todoSeedCount}` : '';
      return `${toolName} persona=${persona}${seeds}`.trim();
    },
  };
}

export function createSearchDigest(): LabToolDigestModule<OkDigest> {
  return {
    toolName: 'search_repository',
    buildDigest(body) {
      return {
        ok: asBoolOk(body),
        query: strField(body, 'query'),
        matchCount: numField(body, 'matchCount', 'count'),
        error: strField(body, 'error'),
      };
    },
    summarizeDigest(d) {
      const q = typeof d.query === 'string' ? d.query : '';
      const n = typeof d.matchCount === 'number' ? ` n=${d.matchCount}` : '';
      return `search_repository query=${q}${n}`.trim();
    },
  };
}

export function createFetchDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      const text = textFromToolBody(body);
      return {
        ok: asBoolOk(body),
        url: strField(body, 'url'),
        statusCode: numField(body, 'statusCode'),
        contentPreview: text && text.length > 500 ? text.slice(0, 500) : text,
        error: strField(body, 'error'),
      };
    },
    summarizeDigest(d) {
      const url = typeof d.url === 'string' ? d.url : '';
      const len =
        typeof d.contentPreview === 'string' ? ` len=${d.contentPreview.length}` : '';
      return `${toolName} @${url}${len}`.trim();
    },
  };
}

export function createTerminalDigest(): LabToolDigestModule<OkDigest> {
  return {
    toolName: 'run_terminal_command',
    buildDigest(body) {
      const stdout = strField(body, 'stdout', 'output', 'text');
      return {
        ok: asBoolOk(body),
        exitCode: numField(body, 'exitCode', 'code'),
        stdoutPreview: stdout && stdout.length > 200 ? stdout.slice(0, 200) : stdout,
        error: strField(body, 'error', 'stderr'),
      };
    },
    summarizeDigest(d) {
      const exit = typeof d.exitCode === 'number' ? `exit=${d.exitCode}` : '';
      const out =
        typeof d.stdoutPreview === 'string' ? ` out=${d.stdoutPreview.slice(0, 80)}` : '';
      return `run_terminal_command ${exit}${out}`.trim();
    },
  };
}

export function createUiDiscoverDigest(): LabToolDigestModule<OkDigest> {
  return {
    toolName: 'ui_automation_discover_elements',
    buildDigest(body) {
      return {
        ok: asBoolOk(body),
        elementCount: numField(body, 'elementCount', 'count'),
        error: strField(body, 'error'),
      };
    },
    summarizeDigest(d) {
      const n = typeof d.elementCount === 'number' ? `elements=${d.elementCount}` : 'elements=?';
      return `ui_automation_discover_elements ${n}`;
    },
  };
}

export function createUiActionDigest(): LabToolDigestModule<OkDigest> {
  return {
    toolName: 'ui_automation_element_action',
    buildDigest(body) {
      return {
        ok: asBoolOk(body),
        action: strField(body, 'action'),
        elementRef: strField(body, 'elementRef', 'ref'),
        error: strField(body, 'error'),
      };
    },
    summarizeDigest(d) {
      const action = typeof d.action === 'string' ? d.action : '';
      const ref = typeof d.elementRef === 'string' ? ` ref=${d.elementRef}` : '';
      return `ui_automation_element_action ${action}${ref}`.trim();
    },
  };
}

export function createMiscDigest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      return {
        ok: asBoolOk(body),
        token: strField(body, 'token', 'waitToken', 'id'),
        kind: strField(body, 'kind', 'type'),
        note: strField(body, 'note', 'message', 'text'),
        error: strField(body, 'error'),
      };
    },
    summarizeDigest(d) {
      const token = typeof d.token === 'string' ? `token=${d.token}` : '';
      const kind = typeof d.kind === 'string' ? ` kind=${d.kind}` : '';
      const note = typeof d.note === 'string' ? ` ${d.note.slice(0, 96)}` : '';
      return `${toolName} ${token}${kind}${note}`.trim();
    },
  };
}

export function createContext7Digest(toolName: string): LabToolDigestModule<OkDigest> {
  return {
    toolName,
    buildDigest(body) {
      const text = textFromToolBody(body);
      return {
        ok: asBoolOk(body),
        libraryId: strField(body, 'libraryId', 'library'),
        query: strField(body, 'query', 'topic'),
        contentLen: text?.length,
        error: strField(body, 'error'),
      };
    },
    summarizeDigest(d) {
      const lib = typeof d.libraryId === 'string' ? `lib=${d.libraryId}` : '';
      const q = typeof d.query === 'string' ? ` query=${d.query}` : '';
      const len = typeof d.contentLen === 'number' ? ` len=${d.contentLen}` : '';
      return `${toolName} ${lib}${q}${len}`.trim();
    },
  };
}

export function digestKindForTool(toolName: string): string {
  if (toolName === 'read_file') return 'read_file';
  if (toolName === 'list_files') return 'list_files';
  if (['create_file', 'remove_file', 'create_directory', 'remove_directory'].includes(toolName)) {
    return 'path_plain';
  }
  if (toolName.startsWith('update_file_') || toolName.startsWith('documentor_')) return 'line_text';
  if (toolName.startsWith('todo_list_')) return 'todo';
  if (toolName.startsWith('lab_workflow_')) return 'workflow';
  if (toolName.startsWith('lab_integrations_')) return 'integrations';
  if (toolName === 'lab_kb_search') return 'kb_search';
  if (toolName === 'lab_kb_get') return 'kb_get';
  if (toolName === 'lab_kb_app_context') return 'kb_app';
  if (
    [
      'app_management_select',
      'app_management_insert',
      'app_management_update',
      'app_management_delete',
      'app_management_execute_raw',
    ].includes(toolName)
  ) {
    return 'app_sql';
  }
  if (toolName.startsWith('app_management_')) return 'app_meta';
  if (toolName.startsWith('persona_manager_')) return 'persona';
  if (toolName === 'search_repository') return 'search';
  if (toolName === 'web_fetch' || toolName === 'web_query') return 'fetch';
  if (toolName === 'run_terminal_command') return 'terminal';
  if (toolName === 'ui_automation_discover_elements') return 'ui_discover';
  if (toolName === 'ui_automation_element_action') return 'ui_action';
  if (toolName === 'awaiter' || toolName === 'followup_generate_followup') return 'misc';
  if (toolName.startsWith('context7_')) return 'context7';
  return 'misc';
}

export function createDigestModuleForTool(toolName: string): LabToolDigestModule<OkDigest> {
  switch (digestKindForTool(toolName)) {
    case 'read_file':
      return createReadFileDigest();
    case 'list_files':
      return createFsListDigest(toolName);
    case 'path_plain':
      return createPathPlainDigest(toolName);
    case 'line_text':
      return createLineTextDigest(toolName);
    case 'todo':
      return createTodoDigest(toolName);
    case 'workflow':
      return createWorkflowDigest(toolName);
    case 'integrations':
      return createIntegrationsDigest(toolName);
    case 'kb_search':
      return createKbSearchDigest();
    case 'kb_get':
      return createKbGetDigest();
    case 'kb_app':
      return createKbAppContextDigest();
    case 'app_sql':
      return createAppSqlDigest(toolName);
    case 'app_meta':
      return createAppMetaDigest(toolName);
    case 'persona':
      return createPersonaDigest(toolName);
    case 'search':
      return createSearchDigest();
    case 'fetch':
      return createFetchDigest(toolName);
    case 'terminal':
      return createTerminalDigest();
    case 'ui_discover':
      return createUiDiscoverDigest();
    case 'ui_action':
      return createUiActionDigest();
    case 'context7':
      return createContext7Digest(toolName);
    default:
      return createMiscDigest(toolName);
  }
}
