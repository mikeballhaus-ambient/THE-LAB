import { ensureLabChromaCollections } from './lab-chroma-collections';

export async function initChroma() {
  await ensureLabChromaCollections();
}
