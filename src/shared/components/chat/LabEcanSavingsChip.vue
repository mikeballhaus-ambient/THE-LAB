<script setup lang="ts">
import type { LabEcanSavingsPayload } from '@/shared/types/lab-ecan-savings';
import { useUniqueElementId } from '@/shared/composables/useUniqueElementId';

defineProps<{
  savings: LabEcanSavingsPayload;
}>();

const { generateUniqueId } = useUniqueElementId();
</script>

<template>
  <div
    class="lab-ecan-savings-chip mt-1 inline-flex max-w-full items-center gap-1 rounded px-1.5 py-0.5 text-[11px] leading-tight text-lab-general-text-muted"
    :id="generateUniqueId('lab-ecan-savings')"
    :title="savings.tooltip || savings.label"
    role="status"
  >
    <span class="font-medium tracking-wide text-lab-general-text-muted">ECAN</span>
    <span class="truncate">{{ savings.label }}</span>
  </div>
</template>
