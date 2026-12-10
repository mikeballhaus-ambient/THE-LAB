import {
  buildOwmProjectionBlock,
  projectMessagesForOwm,
} from '@ecan-framework/core';
import { listOwmCheckpoints } from '@ecan-framework/node';
import type { ChatMessage, ChatMessageContent } from '@/shared/types';
import { isLabEcanReferenceEnabled } from '@/shared/config/lab-ecan';
import { ensureLabEcanSqliteReady } from './bootstrap';
import { resolveLabEcanAssurancePolicy } from './lab-ecan-effective';
import { LAB_LEDGER_RECALL_TOOL_NAME, LAB_TODO_LIST_TOOL_NAME } from './lab-host-tools';
import { labChatLedgerPointersToNeuralHints } from './lab-owm-projection-hints';
import { listLabHostTodoHintLinesForChatSession } from './lab-owm-todo-sync';
import { resolveLabOwmContext } from './lab-owm-session-scope';
import { beginLabEcanTurn } from './turn-context';

function messageContentToText(content: string | ChatMessageContent[] | undefined): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((part) => {
      if (part.type === 'input_text') return part.text;
      if (part.type === 'input_image') return '[image]';
      return '';
    })
    .join('');
}

function estimateTokensForMessages(messages: ChatMessage[]): number {
  let chars = 0;
  for (const message of messages) {
    chars += message.role?.length ?? 0;
    chars += messageContentToText(message.content).length;
    chars += 4;
  }
  return Math.max(0, Math.ceil(chars / 4));
}

/**
 * When ECAN is on: OWM projection + preserveLatest tool turn (void harness parity).
 * Records baseline vs ECAN token estimates for chat indicators (no second LLM call).
 */
export function projectConversationalMessagesForEcan(input: {
  sessionId: string;
  chatId: string;
  messages: ChatMessage[];
}): ChatMessage[] {
  if (!isLabEcanReferenceEnabled() || !ensureLabEcanSqliteReady()) {
    return input.messages;
  }

  const baselinePromptTokens = estimateTokensForMessages(input.messages);

  const convo = input.messages.filter((m) => m.role !== 'system');
  let lastUser = '';
  for (let i = convo.length - 1; i >= 0; i--) {
    if (convo[i]?.role === 'user') {
      lastUser = messageContentToText(convo[i]!.content);
      break;
    }
  }
  if (!lastUser) {
    beginLabEcanTurn({
      sessionId: input.sessionId,
      chatId: input.chatId,
      baselinePromptTokens,
      ecanPromptTokens: baselinePromptTokens,
      lastUserMessage: '',
    });
    return input.messages;
  }

  let block = '';
  try {
    const owmCtx = resolveLabOwmContext(input.sessionId);
    const checkpoints = listOwmCheckpoints(
      owmCtx.owmSessionId,
      64,
      owmCtx.agentScope,
    );
    const hostTodos = listLabHostTodoHintLinesForChatSession(input.sessionId);
    const ledgerPointers = labChatLedgerPointersToNeuralHints(input.sessionId);
    const built = buildOwmProjectionBlock(checkpoints, {
      assuranceProfile: resolveLabEcanAssurancePolicy(),
      neuralMemoryHints: {
        todos: hostTodos,
        ...(ledgerPointers.length > 0 ? { ledgerPointers } : {}),
        todoToolName: LAB_TODO_LIST_TOOL_NAME,
        recallToolName: LAB_LEDGER_RECALL_TOOL_NAME,
        hostPrefix: '[THE-LAB]',
        checklistDiscipline: false,
      },
    });
    block = built.block.trim();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[ECAN] OWM projection failed (using full transcript): ${message}`);
    beginLabEcanTurn({
      sessionId: input.sessionId,
      chatId: input.chatId,
      baselinePromptTokens,
      ecanPromptTokens: baselinePromptTokens,
      lastUserMessage: lastUser,
    });
    return input.messages;
  }

  const projected = projectMessagesForOwm({
    messages: input.messages as Parameters<typeof projectMessagesForOwm>[0]['messages'],
    projectionBlock: block,
    preserveLastToolTurn: true,
    agentInteractionType: 'chat',
  });

  const ecanPromptTokens = estimateTokensForMessages(projected.messages as ChatMessage[]);

  beginLabEcanTurn({
    sessionId: input.sessionId,
    chatId: input.chatId,
    baselinePromptTokens,
    ecanPromptTokens,
    lastUserMessage: lastUser,
  });

  const ptrCount = labChatLedgerPointersToNeuralHints(input.sessionId).length;
  console.log(
    `[ECAN] projected session=${input.sessionId} baseline~${baselinePromptTokens} ecan~${ecanPromptTokens} msgs=${input.messages.length}→${projected.messages.length} ptrs=${ptrCount}`,
  );

  return projected.messages as ChatMessage[];
}