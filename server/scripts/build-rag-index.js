/**
 * Build RAG index file from catalog + sync pgvector when LLM key is set.
 *
 * Usage:
 *   npm run rag:build        — file index + pgvector sync
 *   npm run rag:sync-vectors — pgvector only
 */
import "dotenv/config";
import { prisma } from "../src/config/db.js";
import { productSearchText, writeIndexFile } from "../src/lib/rag/documents.js";
import { buildTfidfIndex } from "../src/lib/rag/tfidf.js";
import {
  embedTexts,
  getEmbedModel,
  getLLMProvider,
  hasLLM,
} from "../src/lib/rag/llm.js";
import {
  clearProductEmbeddings,
  getVectorStoreStats,
  isPgVectorReady,
  upsertProductEmbedding,
} from "../src/lib/rag/pgvector.js";

async function syncPgVector(products, documents) {
  if (!(await isPgVectorReady())) {
    console.log("pgvector not available — skipped DB vector sync (run migration on Neon).");
    return;
  }

  if (!hasLLM()) {
    console.log("No LLM API key — skipped pgvector sync.");
    return;
  }

  const model = getEmbedModel();
  console.log(`Syncing ${products.length} embeddings to pgvector (${model})…`);
  await clearProductEmbeddings();

  const batchSize = 16;
  for (let i = 0; i < documents.length; i += batchSize) {
    const batch = documents.slice(i, i + batchSize);
    const productBatch = products.slice(i, i + batchSize);
    const vectors = await embedTexts(batch.map((d) => d.text));

    for (let j = 0; j < batch.length; j++) {
      await upsertProductEmbedding(productBatch[j].id, model, vectors[j]);
    }

    console.log(`pgvector ${Math.min(i + batchSize, documents.length)}/${documents.length}`);
  }

  const stats = await getVectorStoreStats();
  console.log(`pgvector ready: ${stats.count} vectors`);
}

async function main() {
  const products = await prisma.product.findMany({
    where: { active: true },
    include: { brand: true, category: true },
    orderBy: { createdAt: "desc" },
  });

  console.log(`Building RAG index for ${products.length} products…`);

  const documents = products.map((p) => ({
    id: p.id,
    slug: p.slug,
    text: productSearchText(p),
  }));

  let index;
  if (hasLLM()) {
    const provider = getLLMProvider();
    const batchSize = 32;
    const entries = [];
    for (let i = 0; i < documents.length; i += batchSize) {
      const batch = documents.slice(i, i + batchSize);
      const vectors = await embedTexts(batch.map((d) => d.text));
      for (let j = 0; j < batch.length; j++) {
        entries.push({
          id: batch[j].id,
          slug: batch[j].slug,
          vector: vectors[j],
        });
      }
      console.log(`Embedded ${Math.min(i + batchSize, documents.length)}/${documents.length}`);
    }
    index = {
      type: "vector",
      provider,
      model: getEmbedModel(),
      builtAt: new Date().toISOString(),
      docCount: documents.length,
      entries,
    };

    await syncPgVector(products, documents);
  } else {
    index = buildTfidfIndex(documents);
    console.log(
      "No GEMINI_API_KEY or OPENAI_API_KEY — built TF-IDF index only."
    );
  }

  const path = writeIndexFile(index);
  console.log(`RAG file index written to ${path}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
