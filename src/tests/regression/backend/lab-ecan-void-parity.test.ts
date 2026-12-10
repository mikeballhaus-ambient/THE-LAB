import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { databaseManager } from '@/backend/db/DatabaseManager';
import { configureEcanSqlite, ensureOwmP3Schema } from '@ecan-framework/node';
import { bootstrapLabEcanSqlite } from '@/backend/ecan/bootstrap';
import { LAB_LEDGER_RECALL_TOOL_NAME } from '@/backend/ecan/lab-host-tools';
import {
  labClassifyOffload,
  registerLabMcpToolsWithEcan,
  resetLabEcanRuntime,
} from '@/backend/ecan/lab-ecan-runtime';
import { projectConversationalMessagesForEcan } from '@/backend/ecan/project-messages';
import {
  clearLabToolPointers,
  listLabToolPointers,
  recordLabToolPointer,
} from '@/backend/ecan/lab-tool-offload-store';
import { maybeOffloadToolResultForEcan } from '@/backend/ecan/tool-offload';
import MCPToolRegistry from '@/backend/mcp/mcp-tool';
import type { ChatMessage } from '@/shared/types';

describe('lab ECAN void parity', () => {
  const prevFlag = process.env.LAB_ECAN_REFERENCE;
  /** OWM ledger rows require UUID session_id (Dexie chat tab ids in production). */
  const sessionId = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';

  beforeAll(async () => {
    process.env.LAB_ECAN_REFERENCE = '1';
    await databaseManager.initialize();
    configureEcanSqlite(() => databaseManager.getDb());
    ensureOwmP3Schema();
    bootstrapLabEcanSqlite();
    resetLabEcanRuntime();
    await MCPToolRegistry.getInstance().loadDefaultServers();
    registerLabMcpToolsWithEcan();
    clearLabToolPointers(sessionId);
  });

  afterAll(() => {
    clearLabToolPointers(sessionId);
    resetLabEcanRuntime();
    if (prevFlag !== undefined) process.env.LAB_ECAN_REFERENCE = prevFlag;
    else delete process.env.LAB_ECAN_REFERENCE;
  });

  test('memory_get classifies inline and recallToolName is not memory_ledger_get', () => {
    expect(labClassifyOffload(LAB_LEDGER_RECALL_TOOL_NAME)).toBe('inline');
    expect(LAB_LEDGER_RECALL_TOOL_NAME).toBe('memory_get');
  });

  test('offload records pointer on ring', () => {
    clearLabToolPointers(sessionId);
    const body = JSON.stringify({ ok: true, path: 'secrets/token.txt', text: 'SECRET=1' });
    const pointed = maybeOffloadToolResultForEcan({
      sessionId,
      toolCallId: 'call-offload-1',
      toolName: 'read_file',
      ok: true,
      content: body,
      toolArgs: { filePath: 'secrets/token.txt' },
    });
    expect(pointed).toContain('owmLedgerId');
    const parsed = JSON.parse(pointed) as { recallTool?: string };
    expect(parsed.recallTool).toBe('memory_get');
    expect(listLabToolPointers(sessionId).length).toBeGreaterThanOrEqual(1);
  });

  test('projected prompt includes Neural digestSummaries and preserves last tool turn', () => {
    recordLabToolPointer(sessionId, {
      ledgerEventId: 'ledger-test-1',
      turnIndex: 2,
      toolName: 'read_file',
      ok: true,
      byteLen: 120,
      digestSummary: 'read_file ok @secrets/token.txt',
    });
    const messages: ChatMessage[] = [
      { role: 'system', content: 'system instructions' },
      { role: 'user', content: 'read the token file' },
      {
        role: 'assistant',
        content: '',
        tool_calls: [
          {
            id: 'call-1',
            type: 'function',
            function: { name: 'read_file', arguments: '{}' },
          },
        ],
      },
      {
        role: 'tool',
        tool_call_id: 'call-1',
        name: 'read_file',
        content: '{"owmLedgerId":"ledger-test-1","tool":"read_file","recallTool":"memory_get"}',
      },
      { role: 'user', content: 'what did you find?' },
    ];
    const projected = projectConversationalMessagesForEcan({
      sessionId,
      chatId: 'chat-1',
      messages,
    });
    const roles = projected.map((m) => m.role);
    expect(roles.filter((r) => r === 'system')).toHaveLength(1);
    expect(roles.includes('tool')).toBe(true);
    const userBlob = projected
      .filter((m) => m.role === 'user')
      .map((m) => (typeof m.content === 'string' ? m.content : ''))
      .join('\n');
    expect(userBlob).toMatch(/Offloaded tool results/);
    expect(userBlob).toMatch(/secrets\/token|read_file/);
    expect(userBlob).toMatch(/memory_get/);
    expect(userBlob).toContain('what did you find?');
  });

  test('memory_get MCP returns ledger payload when ECAN on', async () => {
    const body = JSON.stringify({ ok: true, path: 'recall-me.txt', text: 'RECALL_BODY' });
    const pointed = maybeOffloadToolResultForEcan({
      sessionId,
      toolCallId: 'call-recall-1',
      toolName: 'read_file',
      ok: true,
      content: body,
    });
    const ledgerId = (JSON.parse(pointed) as { owmLedgerId?: string }).owmLedgerId;
    expect(ledgerId).toBeTruthy();

    const tool = MCPToolRegistry.getInstance().getTool(LAB_LEDGER_RECALL_TOOL_NAME, 1);
    expect(tool).toBeTruthy();
    const result = await tool!.execute({
      sessionId,
      userId: 1,
      persona: 'Chat',
      owmLedgerId: ledgerId,
    });
    expect(result.success).toBe(true);
    const payload = JSON.parse(result.content) as {
      ok?: boolean;
      event?: { payload?: { body?: string } };
    };
    expect(payload.ok).toBe(true);
    expect(payload.event?.payload).toBeDefined();
  });
});