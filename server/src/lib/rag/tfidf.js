const STOP = new Set([
  "the", "and", "for", "with", "in", "on", "a", "an", "to", "of", "is", "your",
  "this", "that", "from", "our", "are", "was", "be", "or", "as", "at", "by",
]);

export function tokenize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP.has(w));
}

export function buildTfidfIndex(documents) {
  const docTokens = documents.map((d) => ({
    id: d.id,
    slug: d.slug,
    tokens: tokenize(d.text),
  }));
  const docCount = docTokens.length;
  const df = new Map();

  for (const doc of docTokens) {
    const seen = new Set();
    for (const term of doc.tokens) {
      if (!seen.has(term)) {
        df.set(term, (df.get(term) || 0) + 1);
        seen.add(term);
      }
    }
  }

  const entries = docTokens.map((doc) => {
    const tf = new Map();
    for (const term of doc.tokens) tf.set(term, (tf.get(term) || 0) + 1);

    const weights = {};
    let normSq = 0;
    const len = doc.tokens.length || 1;

    for (const [term, count] of tf) {
      const w =
        (count / len) * Math.log((docCount + 1) / ((df.get(term) || 0) + 1));
      weights[term] = w;
      normSq += w * w;
    }

    return {
      id: doc.id,
      slug: doc.slug,
      weights,
      norm: Math.sqrt(normSq) || 1,
    };
  });

  return {
    type: "tfidf",
    builtAt: new Date().toISOString(),
    docCount,
    df: Object.fromEntries(df),
    entries,
  };
}

export function searchTfidf(index, query, topK = 24) {
  const tokens = tokenize(query);
  if (!tokens.length) return [];

  const df = new Map(Object.entries(index.df || {}));
  const docCount = index.docCount || index.entries?.length || 0;

  const qtf = new Map();
  for (const term of tokens) qtf.set(term, (qtf.get(term) || 0) + 1);

  const qweights = {};
  let qnormSq = 0;
  for (const [term, count] of qtf) {
    const w =
      (count / tokens.length) *
      Math.log((docCount + 1) / ((df.get(term) || 0) + 1));
    qweights[term] = w;
    qnormSq += w * w;
  }
  const qnorm = Math.sqrt(qnormSq) || 1;

  const scored = (index.entries || []).map((entry) => {
    let dot = 0;
    let matched = 0;
    for (const [term, w] of Object.entries(qweights)) {
      if (entry.weights[term]) {
        dot += w * entry.weights[term];
        matched++;
      }
    }
    const baseScore = dot / ((entry.norm || 1) * qnorm);
    const coverage = tokens.length ? matched / tokens.length : 0;
    const score =
      tokens.length > 1 ? baseScore * (0.25 + 0.75 * coverage) : baseScore;

    return {
      id: entry.id,
      slug: entry.slug,
      score,
      coverage,
      matched,
    };
  });

  const minCoverage = tokens.length >= 2 ? 1 : 0;

  return scored
    .filter((s) => s.score > 0.01 && s.coverage >= minCoverage)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}
