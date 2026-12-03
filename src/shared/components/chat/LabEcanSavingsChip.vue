<script setup lang="ts">
import { computed } from 'vue';
import type { LabEcanSavingsPayload } from '@/shared/types/lab-ecan-savings';
import { useUniqueElementId } from '@/shared/composables/useUniqueElementId';

const props = defineProps<{
  savings: LabEcanSavingsPayload;
}>();

const { generateUniqueId } = useUniqueElementId();

function tokChip(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return `~${Math.round(n).toLocaleString()}`;
}

const tip = computed(
  () => props.savings.tooltip || props.savings.label || 'ECAN vs baseline prompt tokens (char÷4 proxy)',
);

const savingsBadge = computed(() => {
  const pct = props.savings.savingsPercent;
  if (pct == null || !Number.isFinite(pct)) return null;
  if (pct <= 0) return '≤0% saved';
  return `~${pct}% saved`;
});
</script>

<template>
  <div
    class="lab-ecan-savings-chip m-0 flex w-full min-w-0 flex-wrap items-center gap-2"
    :id="generateUniqueId('lab-ecan-savings')"
    :title="tip"
    role="group"
    aria-label="ECAN prompt tokens vs baseline"
  >
    <span
      class="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-normal leading-snug text-lab-general-text"
      style="
        background: color-mix(in srgb, var(--lab-button-border-hover) 15%, var(--lab-general-bg));
      "
    >
      <span class="font-medium uppercase tracking-wide text-lab-button-border-hover">ECAN</span>
      <span>{{ tokChip(savings.estimatedPromptTokens) }}</span>
    </span>
    <span
      class="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-normal leading-snug text-lab-general-text"
      style="
        background: color-mix(in srgb, var(--lab-general-border) 22%, var(--lab-general-bg-muted, var(--lab-general-bg)));
      "
    >
      <span class="font-medium uppercase tracking-wide text-lab-general-text-muted">Baseline</span>
      <span>{{ tokChip(savings.counterfactualPromptTokens) }}</span>
    </span>
    <span
      v-if="savingsBadge"
      class="ml-auto inline-block shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-[11px] font-normal leading-snug text-lab-general-text-muted"
      style="
        background: color-mix(in srgb, var(--lab-general-border) 14%, var(--lab-general-bg));
      "
    >
      {{ savingsBadge }}
    </span>
  </div>
</template>
