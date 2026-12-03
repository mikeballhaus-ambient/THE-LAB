import { onMounted, ref, watch } from 'vue';
import { SessionManager } from '@/shared/composables/session/session-manager';

const sessionManager = new SessionManager();

/** Dexie-backed show/hide for ECAN savings chips (Laboratory + Sidecar). Default visible. */
export function useLabEcanSavingsIndicators() {
  const showEcanSavings = ref(true);
  const persistenceReady = ref(false);

  onMounted(async () => {
    await sessionManager.init();
    showEcanSavings.value = await sessionManager.getLabEcanSavingsIndicatorsVisible();
    persistenceReady.value = true;
  });

  watch(showEcanSavings, async (on) => {
    if (!persistenceReady.value) return;
    await sessionManager.setLabEcanSavingsIndicatorsVisible(on);
  });

  function toggleShowEcanSavings(): void {
    showEcanSavings.value = !showEcanSavings.value;
  }

  return {
    showEcanSavings,
    toggleShowEcanSavings,
  };
}
