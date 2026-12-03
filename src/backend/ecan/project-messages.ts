import {
  OWM_CURRENT_USER_DIVIDER,
  buildOwmProjectionBlock,
} from '@ecan-framework/core';
import { listOwmCheckpoints } from '@ecan-framework/node';
import type { ChatMessage, ChatMessageContent } from '@/shared/types';
import {
  isLabEcanReferenceEnabled,
  resolveLabEcanAssuranceProfile,
} from '@/shared/config/lab-ecan';
import { ensureLabEcanSqliteReady } from './bootstrap';
import { beginLabEcanTurn } from './turn-context';

function resolveAssuranceForCore(): 'baseline' | 'standard' | 'high-assurance' {
  return resolveLabEcanAssuranceProfile() === 'standard' ? 'standard' : 'baseline';
}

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
 * When ECAN is on: keep system messages, replace prior transcript with OWM projection + latest user.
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

  const system = input.messages.filter((m) => m.role === 'system');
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
    const checkpoints = listOwmCheckpoints(input.sessionId, 64);
    const built = buildOwmProjectionBlock(checkpoints, {
      assuranceProfile: resolveAssuranceForCore(),
    });
    block = built.block.trim();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(`[ECAN] OWM projection failed (using last user only): ${message}`);
  }

  const userContent = block
    ? `${block}${OWM_CURRENT_USER_DIVIDER}${lastUser}`
    : lastUser;
  const projected: ChatMessage[] = [
    ...system,
    { role: 'user', content: userContent },
  ];
  const ecanPromptTokens = estimateTokensForMessages(projected);

  beginLabEcanTurn({
    sessionId: input.sessionId,
    chatId: input.chatId,
    baselinePromptTokens,
    ecanPromptTokens,
    lastUserMessage: lastUser,
  });

  console.log(
    `[ECAN] projected session=${input.sessionId} baseline~${baselinePromptTokens} ecan~${ecanPromptTokens}`,
  );

  return projected;
}
