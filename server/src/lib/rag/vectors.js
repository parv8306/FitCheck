export function cosineSimilarity(a, b) {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom ? dot / denom : 0;
}

export function searchVectorIndex(index, queryVector, topK = 24) {
  const scored = (index.entries || []).map((entry) => ({
    id: entry.id,
    slug: entry.slug,
    score: cosineSimilarity(queryVector, entry.vector),
  }));
  return scored
    .filter((s) => s.score > 0.1)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
