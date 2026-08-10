import { prisma } from "../../config/db.js";
import { formatProducts } from "../../utils/format-product.js";
import { productSearchText, readIndexFile } from "./documents.js";
import { buildTfidfIndex, searchTfidf } from "./tfidf.js";
import { searchVectorIndex } from "./vectors.js";
import { embedQuery, getEmbedModel, getLLMProvider, hasLLM } from "./llm.js";
import { parseNaturalSearchQuery } from "../../utils/search-query.js";
import {
  getVectorStoreStats,
  isPgVectorReady,
  searchPgVector,
} from "./pgvector.js";

let index = null;
let initPromise = null;
let vectorStats = null;
let vectorStatsPromise = null;

async function loadProductsForIndex() {
  return prisma.product.findMany({
    where: { active: true },
    include: { brand: true, category: true },
    orderBy: { createdAt: "desc" },
  });
}

async function buildFromDatabase() {
  const products = await loadProductsForIndex();
  const documents = products.map((p) => ({
    id: p.id,
    slug: p.slug,
    text: productSearchText(p),
  }));
  index = buildTfidfIndex(documents);
  return index;
}

async function loadVectorStats() {
  if (vectorStats) return vectorStats;
  if (vectorStatsPromise) return vectorStatsPromise;

  vectorStatsPromise = getVectorStoreStats().then((stats) => {
    vectorStats = stats;
    return stats;
  });

  return vectorStatsPromise;
}

export async function initRagIndex() {
  if (index) return index;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await loadVectorStats();

    const fromFile = readIndexFile();
    if (fromFile?.entries?.length) {
      index = fromFile;
      console.log(
        `[rag] Loaded ${index.entries.length} products (${index.type}) from data/rag-index.json`
      );
      return index;
    }

    index = await buildFromDatabase();
    const vs = vectorStats?.count
      ? `pgvector: ${vectorStats.count} embeddings`
      : "pgvector: empty (TF-IDF fallback)";
    console.log(
      `[rag] Built in-memory TF-IDF index for ${index.entries.length} products · ${vs}`
    );
    return index;
  })();

  try {
    return await initPromise;
  } catch (e) {
    initPromise = null;
    throw e;
  }
}

export async function getRagStatus() {
  const provider = getLLMProvider();
  const vs = await loadVectorStats();
  const usePgVector = vs.ready && vs.count > 0 && hasLLM();

  return {
    ready: Boolean(index?.entries?.length) || vs.count > 0,
    type: usePgVector ? "pgvector" : index?.type || null,
    searchMode: usePgVector ? "pgvector" : index?.type || null,
    productCount: index?.entries?.length || vs.count || 0,
    builtAt: index?.builtAt || null,
    llmEnabled: hasLLM(),
    provider,
    chatProvider: provider,
    geminiKeySet: Boolean(process.env.GEMINI_API_KEY?.trim()),
    openaiKeySet: Boolean(process.env.OPENAI_API_KEY?.trim()),
    openai: hasLLM(),
    vectorDb: vs.ready ? "pgvector" : null,
    vectorCount: vs.count || 0,
    vectorModel: vs.model || null,
    vectorDimensions: vs.dimensions || null,
    storage: usePgVector ? "pgvector+memory" : "file-or-memory",
  };
}

async function searchWithPgVector(searchText, { topK, effectiveGender }) {
  const embedModel = getEmbedModel();
  const queryVector = await embedQuery(searchText);
  const hits = await searchPgVector(queryVector, {
    topK: topK * 2,
    gender: effectiveGender,
    model: embedModel,
  });

  if (hits.length) return hits;

  return searchPgVector(queryVector, {
    topK: topK * 2,
    gender: effectiveGender,
  });
}

export async function ragSearch(query, { topK = 24, gender } = {}) {
  await initRagIndex();

  const parsed = parseNaturalSearchQuery(query);
  const q = parsed.cleanedQuery || String(query || "").trim();
  if (!q && !parsed.terms.length) return [];

  const effectiveGender = gender || parsed.gender || null;
  const searchText = q || parsed.raw;

  const vs = await loadVectorStats();
  let hits = [];

  if (vs.ready && vs.count > 0 && hasLLM()) {
    try {
      hits = await searchWithPgVector(searchText, { topK, effectiveGender });
    } catch (e) {
      console.warn("[rag] pgvector search failed, falling back:", e.message);
    }
  }

  if (!hits.length && index?.entries?.length) {
    if (
      (index.type === "vector" || index.type === "openai" || index.type === "gemini") &&
      hasLLM()
    ) {
      const queryVector = await embedQuery(searchText);
      hits = searchVectorIndex(index, queryVector, topK * 2);
    } else {
      hits = searchTfidf(index, searchText, topK * 2);
    }
  }

  if (!hits.length) return [];

  const ids = hits.map((h) => h.id);
  const where = { id: { in: ids }, active: true };
  if (effectiveGender === "men" || effectiveGender === "women") where.gender = effectiveGender;

  const rows = await prisma.product.findMany({
    where,
    include: { brand: true, category: true },
  });

  const scoreMap = new Map(hits.map((h) => [h.id, h.score]));
  const ordered = ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean);

  return ordered.map((p) => ({
    product: formatProducts([p])[0],
    score: scoreMap.get(p.id) ?? 0,
  }));
}

export async function reloadRagIndex() {
  index = null;
  initPromise = null;
  vectorStats = null;
  vectorStatsPromise = null;
  return initRagIndex();
}
