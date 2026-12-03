import { describe, expect, test } from '@jest/globals';
import { projectConversationalMessagesForEcan } from '@/backend/ecan/project-messages';
import { savingsPercentFromPair } from '@/backend/ecan/turn-context';
import type { ChatMessage } from '@/shared/types';

describe('lab ECAN projection (flag off)', () => {
  test('projection is identity when flag off', () => {
    const prev = process.env.LAB_ECAN_REFERENCE;
    delete process.env.LAB_ECAN_REFERENCE;
    const messages: ChatMessage[] = [
      { role: 'system', content: 'sys' },
      { role: 'user', content: 'hello' },
    ];
    const out = projectConversationalMessagesForEcan({
      sessionId: 'test-session',
      chatId: 'c1',
      messages,
    });
    expect(out).toBe(messages);
    if (prev !== undefined) process.env.LAB_ECAN_REFERENCE = prev;
    else delete process.env.LAB_ECAN_REFERENCE;
  });

  test('savingsPercentFromPair', () => {
    expect(savingsPercentFromPair(50, 100)).toBe(50);
    expect(savingsPercentFromPair(0, 0)).toBeNull();
  });
});
