/** Payload attached to chat RESPONSE / CONTENT_DONE metadata when ECAN is on. */
export interface LabEcanSavingsPayload {
  framework: 'ECAN';
  specVersion: string;
  turnIndex: number;
  estimatedPromptTokens: number;
  counterfactualPromptTokens: number;
  /** Gross ε = 1 − ecan/baseline (null when baseline is 0). */
  savingsPercent: number | null;
  label: string;
  tooltip?: string;
}

export const LAB_ECAN_SAVINGS_METADATA_KEY = 'ecanSavings' as const;
