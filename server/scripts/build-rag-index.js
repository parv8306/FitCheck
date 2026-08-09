/**
 * Build RAG index file from catalog (no database schema changes).
 * Uses Gemini or OpenAI embeddings when API key is set; otherwise TF-IDF.
 *
 * Usage: npm run rag:build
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
  } else {
    index = buildTfidfIndex(documents);
    console.log(
      "No GEMINI_API_KEY or OPENAI_API_KEY — built TF-IDF index (still works for semantic-style search)."
    );
  }

  const path = writeIndexFile(index);
  console.log(`RAG index written to ${path}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
