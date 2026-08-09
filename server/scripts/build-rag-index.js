/**
 * Build RAG index file from catalog (no database schema changes).
 * Uses OpenAI embeddings when OPENAI_API_KEY is set; otherwise TF-IDF.
 *
 * Usage: npm run rag:build
 */
import "dotenv/config";
import { prisma } from "../src/config/db.js";
import { productSearchText, writeIndexFile } from "../src/lib/rag/documents.js";
import { buildTfidfIndex } from "../src/lib/rag/tfidf.js";
import { embedTexts, hasOpenAI, OPENAI_EMBED_MODEL } from "../src/lib/rag/openai.js";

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
  if (hasOpenAI()) {
    const batchSize = 64;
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
      type: "openai",
      model: OPENAI_EMBED_MODEL,
      builtAt: new Date().toISOString(),
      docCount: documents.length,
      entries,
    };
  } else {
    index = buildTfidfIndex(documents);
    console.log("OPENAI_API_KEY not set — built TF-IDF index (still works for semantic-style search).");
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
