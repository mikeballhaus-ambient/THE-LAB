export type ReadFileMetadata = {
  start: number;
  total: number;
  returned: number;
};

const META_RE = /^\(START:(\d+), TOTAL:(\d+), RETURNED:(\d+)\)\s*/;

export function parseReadFileMetadataPrefix(text: string): {
  metadata?: ReadFileMetadata;
  body: string;
} {
  const match = text.match(META_RE);
  if (!match) {
    return { body: text };
  }
  return {
    metadata: {
      start: Number.parseInt(match[1] ?? '0', 10),
      total: Number.parseInt(match[2] ?? '0', 10),
      returned: Number.parseInt(match[3] ?? '0', 10),
    },
    body: text.slice(match[0].length),
  };
}