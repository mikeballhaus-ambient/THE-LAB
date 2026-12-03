import { describe, expect, test } from '@jest/globals';
import {
  estimatePromptTokensFromMessages,
  estimatePromptTokensFromText,
  isLabEcanReferenceEnabled,
} from '@/shared/config/lab-ecan';

describe('lab ECAN shared config', () => {
  test('flag defaults on; opt out with 0', () => {
    const prev = process.env.LAB_ECAN_REFERENCE;
    delete process.env.LAB_ECAN_REFERENCE;
    expect(isLabEcanReferenceEnabled()).toBe(true);

    process.env.LAB_ECAN_REFERENCE = '0';
    expect(isLabEcanReferenceEnabled()).toBe(false);

    process.env.LAB_ECAN_REFERENCE = '1';
    expect(isLabEcanReferenceEnabled()).toBe(true);

    if (prev !== undefined) process.env.LAB_ECAN_REFERENCE = prev;
    else delete process.env.LAB_ECAN_REFERENCE;
  });

  test('char÷4 token proxy', () => {
    expect(estimatePromptTokensFromText('abcd')).toBe(1);
    expect(estimatePromptTokensFromText('')).toBe(0);
    expect(
      estimatePromptTokensFromMessages([
        { role: 'user', content: 'abcd' },
      ]),
    ).toBeGreaterThan(0);
  });
});
