/**
 * Sync product embeddings to PostgreSQL pgvector.
 * Usage: npm run rag:sync-vectors
 */
import "dotenv/config";
import { prisma } from "../src/config/db.js";
import { productSearchText } from "../src/lib/rag/documents.js";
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

async function main() {
  if (!(await isPgVectorReady())) {
    console.error(
      "pgvector is not enabled on this database. Run migrations on Neon (or install pgvector locally)."
    );
    process.exit(1);
  }

  if (!hasLLM()) {
    console.error("Set GEMINI_API_KEY or OPENAI_API_KEY to generate embeddings.");
    process.exit(1);
  }

  const provider = getLLMProvider();
  const model = getEmbedModel();
  console.log(`Syncing embeddings to pgvector (${provider} / ${model})…`);

  const products = await prisma.product.findMany({
    where: { active: true },
    include: { brand: true, category: true },
    orderBy: { createdAt: "desc" },
  });

  console.log(`Embedding ${products.length} products…`);
  await clearProductEmbeddings();

  const batchSize = 16;
  let synced = 0;

  for (let i = 0; i < products.length; i += batchSize) {
    const batch = products.slice(i, i + batchSize);
    const texts = batch.map((p) => productSearchText(p));
    const vectors = await embedTexts(texts);

    for (let j = 0; j < batch.length; j++) {
      await upsertProductEmbedding(batch[j].id, model, vectors[j]);
      synced++;
    }

    console.log(`Synced ${Math.min(i + batchSize, products.length)}/${products.length}`);
  }

  const stats = await getVectorStoreStats();
  console.log(`Done — ${synced} vectors in pgvector (model: ${stats.model})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
