import { onMounted, ref, watch } from 'vue';
import { SessionManager } from '@/shared/composables/session/session-manager';

const sessionManager = new SessionManager();

/** Shared across Laboratory + Sidecar so the composer toggle and chips stay in sync. */
const showEcanSavings = ref(true);
const persistenceReady = ref(false);
let hydrateStarted = false;

async function hydrateFromDexie(): Promise<void> {
  if (hydrateStarted) return;
  hydrateStarted = true;
  await sessionManager.init();
  showEcanSavings.value = await sessionManager.getLabEcanSavingsIndicatorsVisible();
  persistenceReady.value = true;
}

watch(showEcanSavings, async (on) => {
  if (!persistenceReady.value) return;
  await sessionManager.setLabEcanSavingsIndicatorsVisible(on);
});

/** Dexie-backed show/hide for ECAN savings chips (Laboratory + Sidecar). Default visible. */
export function useLabEcanSavingsIndicators() {
  onMounted(() => {
    void hydrateFromDexie();
  });

  function toggleShowEcanSavings(): void {
    showEcanSavings.value = !showEcanSavings.value;
  }

  return {
    showEcanSavings,
    toggleShowEcanSavings,
  };
}
