import { describe, expect, test } from '@jest/globals';
import { isChromaConfigTypeError } from '@/shared/chroma/lab-chroma-config-errors';

describe('isChromaConfigTypeError', () => {
  test('detects KeyError(_type) message shapes from Chroma', () => {
    expect(isChromaConfigTypeError(new Error("KeyError('_type')"))).toBe(true);
    expect(isChromaConfigTypeError(new Error('KeyError: \'_type\''))).toBe(true);
    expect(isChromaConfigTypeError(new Error('KeyError("_type")'))).toBe(true);
    expect(isChromaConfigTypeError({ key: '_type' })).toBe(true);
  });

  test('ignores unrelated errors', () => {
    expect(isChromaConfigTypeError(new Error('Collection kb-chunks does not exist'))).toBe(false);
    expect(isChromaConfigTypeError(new Error('fetch failed'))).toBe(false);
    expect(isChromaConfigTypeError(null)).toBe(false);
  });
});
