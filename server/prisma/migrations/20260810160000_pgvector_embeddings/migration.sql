-- pgvector for semantic product search (Gemini embedding-001 = 3072 dimensions)
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE "ProductEmbedding" (
    "productId" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "dimensions" INTEGER NOT NULL,
    "embedding" vector(3072) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductEmbedding_pkey" PRIMARY KEY ("productId")
);

ALTER TABLE "ProductEmbedding"
ADD CONSTRAINT "ProductEmbedding_productId_fkey"
FOREIGN KEY ("productId") REFERENCES "Product"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "ProductEmbedding_model_idx" ON "ProductEmbedding"("model");
