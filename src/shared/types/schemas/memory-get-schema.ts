import { z } from 'zod';

export const memoryGetSchemaFields = {
  userId: z
    .number()
    .describe(
      'REQUIRED Obtained from System Instructions {{userId}} context. Agents must use the EXACT value provided in System Instructions.',
    ),
  sessionId: z
    .string()
    .describe(
      'REQUIRED Obtained from System Instructions {{sessionId}} context. Agents must use the EXACT value provided in System Instructions.',
    ),
  persona: z
    .string()
    .describe(
      'REQUIRED Your current persona (e.g. Chat, Architect, Code).',
    ),
  owmLedgerId: z
    .string()
    .min(1)
    .describe('Ledger event id from an offloaded tool pointer (owmLedgerId field).'),
};

export const memoryGetParamsSchema = z.object(memoryGetSchemaFields);