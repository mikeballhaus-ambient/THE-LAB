import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { getOwmLedgerEventById } from '@ecan-framework/node';
import {
  memoryGetParamsSchema,
  memoryGetSchemaFields,
} from '@/shared/types/schemas/memory-get-schema';
import { ensureLabEcanSqliteReady } from '@/backend/ecan/bootstrap';
import { LAB_LEDGER_RECALL_TOOL_NAME } from '@/backend/ecan/lab-host-tools';
import { resolveLabOwmContext } from '@/backend/ecan/lab-owm-session-scope';
import { isLabEcanReferenceEnabled } from '@/shared/config/lab-ecan';

export const memoryGetMcpServer = new McpServer({
  name: 'the-lab-ecan-memory-get',
  version: '1.0.0',
});

const MEMORY_GET_DESC =
  'Replay the full body of one OWM tool-result ledger row by id. ' +
  'Use after a tool returned a compact pointer; this is not Chroma chat memory or Knowledge Base. ' +
  'Requires ECAN reference mode.';

memoryGetMcpServer.registerTool(
  LAB_LEDGER_RECALL_TOOL_NAME,
  {
    description: MEMORY_GET_DESC,
    inputSchema: memoryGetSchemaFields,
  },
  async ({ sessionId, owmLedgerId }) => {
    const id = String(owmLedgerId ?? '').trim();
    if (!id) {
      return {
        content: [{ type: 'text', text: JSON.stringify({ ok: false, error: 'owmLedgerId_required' }) }],
        isError: true,
      };
    }
    if (!sessionId) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ ok: false, error: 'session_required' }),
          },
        ],
        isError: true,
      };
    }
    if (!isLabEcanReferenceEnabled() || !ensureLabEcanSqliteReady()) {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              ok: false,
              error: 'memory_get_requires_ecan',
              detail: 'OWM ledger recall is only available when LAB_ECAN_REFERENCE is enabled.',
            }),
          },
        ],
        isError: true,
      };
    }

    try {
      const owmCtx = resolveLabOwmContext(sessionId);
      const event = getOwmLedgerEventById(owmCtx.owmSessionId, id, owmCtx.agentScope);
      if (!event) {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ ok: false, error: 'ledger_event_not_found', owmLedgerId: id }),
            },
          ],
          isError: true,
        };
      }
      let payload: unknown = event.payloadJson;
      try {
        payload = JSON.parse(event.payloadJson);
      } catch {
        /* keep raw string */
      }
      const text = JSON.stringify({
        ok: true,
        event: {
          id: event.id,
          turnIndex: event.turnIndex,
          eventType: event.eventType,
          createdAt: event.createdAt,
          payload,
        },
      });
      return { content: [{ type: 'text', text }], isError: false };
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ ok: false, error: 'memory_get_failed', detail }),
          },
        ],
        isError: true,
      };
    }
  },
);

export const memoryGetToolsManifest = [
  {
    id: LAB_LEDGER_RECALL_TOOL_NAME,
    name: 'ECAN - OWM Ledger Recall',
    description: MEMORY_GET_DESC,
    params: memoryGetParamsSchema,
  },
];