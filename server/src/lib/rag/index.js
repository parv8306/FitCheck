import { prisma } from "../../config/db.js";
import { formatProducts } from "../../utils/format-product.js";
import { productSearchText, readIndexFile } from "./documents.js";
import { buildTfidfIndex, searchTfidf } from "./tfidf.js";
import { searchVectorIndex } from "./vectors.js";
import { embedQuery, getLLMProvider, hasLLM } from "./llm.js";
import { parseNaturalSearchQuery } from "../../utils/search-query.js";

let index = null;
let initPromise = null;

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

export async function initRagIndex() {
  if (index) return index;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const fromFile = readIndexFile();
    if (fromFile?.entries?.length) {
      index = fromFile;
      console.log(
        `[rag] Loaded ${index.entries.length} products (${index.type}) from data/rag-index.json`
      );
      return index;
    }

    index = await buildFromDatabase();
    console.log(
      `[rag] Built in-memory TF-IDF index for ${index.entries.length} products (no DB schema change)`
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

export function getRagStatus() {
  const provider = getLLMProvider();
  return {
    ready: Boolean(index?.entries?.length),
    type: index?.type || null,
    searchMode: index?.type || null,
    productCount: index?.entries?.length || 0,
    builtAt: index?.builtAt || null,
    llmEnabled: hasLLM(),
    provider,
    chatProvider: provider,
    geminiKeySet: Boolean(process.env.GEMINI_API_KEY?.trim()),
    openaiKeySet: Boolean(process.env.OPENAI_API_KEY?.trim()),
    // legacy field — true when any LLM key is configured
    openai: hasLLM(),
    storage: "file-or-memory",
  };
}

export async function ragSearch(query, { topK = 24, gender } = {}) {
  await initRagIndex();
  if (!index?.entries?.length) return [];

  const parsed = parseNaturalSearchQuery(query);
  const q = parsed.cleanedQuery || String(query || "").trim();
  if (!q && !parsed.terms.length) return [];

  const effectiveGender = gender || parsed.gender || null;
  const searchText = q || parsed.raw;

  let hits;
  if ((index.type === "vector" || index.type === "openai" || index.type === "gemini") && hasLLM()) {
    const queryVector = await embedQuery(searchText);
    hits = searchVectorIndex(index, queryVector, topK * 2);
  } else {
    hits = searchTfidf(index, searchText, topK * 2);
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
  const ordered = ids
    .map((id) => rows.find((r) => r.id === id))
    .filter(Boolean);

  return ordered.map((p) => ({
    product: formatProducts([p])[0],
    score: scoreMap.get(p.id) ?? 0,
  }));
}

export async function reloadRagIndex() {
  index = null;
  initPromise = null;
  return initRagIndex();
}
