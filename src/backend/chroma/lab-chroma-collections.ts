import { isChromaConfigTypeError } from '@/shared/chroma/lab-chroma-config-errors';
import { KB_CHUNKS_COLLECTION_NAME } from '@/shared/rag/kb-chunks-constants';
import { chroma } from './chroma';

export { isChromaConfigTypeError } from '@/shared/chroma/lab-chroma-config-errors';

/** Collections THE-LAB expects on the Chroma server (provider-supplied embeddings). */
export const LAB_CHROMA_COLLECTION_NAMES = [
  'chat-memory',
  KB_CHUNKS_COLLECTION_NAME,
] as const;

export type LabChromaCollectionName = (typeof LAB_CHROMA_COLLECTION_NAMES)[number];

/**
 * THE-LAB embeds via ProviderService (`provider-embed.ts`), not Chroma's default ONNX EF.
 * Runtime API accepts `embeddingFunction: null` (docs); published typings still omit `null`.
 */
const labCollectionEmbedOpts = {
  embeddingFunction: null,
} as unknown as { embeddingFunction?: undefined };

export async function getLabChromaCollection(name: LabChromaCollectionName | string) {
  return chroma.getCollection({
    name,
    ...labCollectionEmbedOpts,
  });
}

export async function ensureLabChromaCollection(
  name: LabChromaCollectionName | string,
  options?: { metadata?: Record<string, string | number | boolean> },
) {
  return chroma.getOrCreateCollection({
    name,
    ...labCollectionEmbedOpts,
    metadata: options?.metadata,
  });
}

/**
 * Ensure core collections exist. Recovers from legacy empty/`_type` collection configs
 * by falling back to getCollection(null EF) when getOrCreate fails with KeyError('_type').
 */
export async function ensureLabChromaCollections(): Promise<void> {
  const specs: Array<{ name: string; metadata?: Record<string, string | number | boolean> }> = [
    { name: 'chat-memory' },
    { name: KB_CHUNKS_COLLECTION_NAME, metadata: { 'hnsw:space': 'cosine' } },
  ];

  for (const spec of specs) {
    try {
      await ensureLabChromaCollection(spec.name, { metadata: spec.metadata });
    } catch (err) {
      if (!isChromaConfigTypeError(err)) {
        throw err;
      }
      // Collection may already exist with a legacy/empty config_json_str that breaks
      // getOrCreate's create path. Opening with explicit null EF is enough for our writes.
      try {
        await getLabChromaCollection(spec.name);
        console.warn(
          `[Chroma] Collection "${spec.name}" opened via getCollection after KeyError('_type') ` +
            '(legacy config). Prefer upgrading Python chromadb (`pip install -U chromadb`) ' +
            'and restarting so lab-stack does not reuse a stale server on :8000.',
        );
      } catch (getErr) {
        const detail = getErr instanceof Error ? getErr.message : String(getErr);
        throw new Error(
          `Chroma collection "${spec.name}" failed with KeyError('_type') and could not be opened. ` +
            `Stop listeners on :8000, upgrade Python chromadb (pip install -U 'chromadb>=1.5.2'), ` +
            `then npm run lab:stop && npm run lab. Underlying: ${detail}`,
          { cause: getErr instanceof Error ? getErr : err },
        );
      }
    }
  }
}
