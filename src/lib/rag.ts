import { RagChunk, RagCitation } from "@/types/chat";

export function chunkDocumentText(
  text: string,
  fileName: string,
  chunkSize = 900,
  overlap = 150
): Array<{ section: string; text: string }> {
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];

  const chunks: Array<{ section: string; text: string }> = [];
  let start = 0;
  let idx = 1;

  while (start < cleaned.length && chunks.length < 48) {
    const end = Math.min(cleaned.length, start + chunkSize);
    const slice = cleaned.slice(start, end).trim();
    if (slice) {
      chunks.push({
        section: `Section ${idx} (${fileName})`,
        text: slice,
      });
      idx += 1;
    }
    if (end >= cleaned.length) break;
    start = end - overlap;
  }

  return chunks;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function retrieveTopRagChunks(
  queryEmbedding: number[],
  chunks: RagChunk[],
  topK = 5
): RagCitation[] {
  const scored = chunks
    .map((chunk) => ({
      chunk,
      score: cosineSimilarity(queryEmbedding, chunk.embedding),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored.map(({ chunk, score }) => ({
    fileName: chunk.fileName,
    section: chunk.section,
    score: Number(score.toFixed(3)),
    excerpt: chunk.text,
  }));
}
