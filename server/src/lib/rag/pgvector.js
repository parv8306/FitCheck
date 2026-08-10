import { prisma } from "../../config/db.js";

export const PGVECTOR_DIM = 3072;

function toVectorLiteral(values) {
  const nums = values.map((v) => Number(v));
  if (nums.some((n) => !Number.isFinite(n))) {
    throw new Error("Invalid embedding values");
  }
  return `[${nums.join(",")}]`;
}

export async function isPgVectorReady() {
  try {
    const rows = await prisma.$queryRaw`
      SELECT 1 AS ok FROM pg_extension WHERE extname = 'vector' LIMIT 1
    `;
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

export async function getVectorStoreStats() {
  if (!(await isPgVectorReady())) {
    return { ready: false, count: 0, model: null };
  }

  try {
    const countRows = await prisma.$queryRaw`
      SELECT COUNT(*)::int AS count FROM "ProductEmbedding"
    `;
    const count = Number(countRows?.[0]?.count ?? 0);

    if (!count) {
      return { ready: true, count: 0, model: null, dimensions: PGVECTOR_DIM };
    }

    const modelRows = await prisma.$queryRaw`
      SELECT "model", COUNT(*)::int AS count
      FROM "ProductEmbedding"
      GROUP BY "model"
      ORDER BY count DESC
      LIMIT 1
    `;
    const top = modelRows?.[0];

    return {
      ready: true,
      count,
      model: top?.model ?? null,
      dimensions: PGVECTOR_DIM,
    };
  } catch (e) {
    console.warn("[pgvector] stats failed:", e.message);
    return { ready: false, count: 0, model: null };
  }
}

export async function upsertProductEmbedding(productId, model, vector) {
  if (!(await isPgVectorReady())) {
    throw new Error("pgvector extension is not available on this database");
  }

  const dimensions = vector.length;
  if (dimensions !== PGVECTOR_DIM) {
    throw new Error(
      `Embedding dimension ${dimensions} does not match pgvector column (${PGVECTOR_DIM}). Use Gemini embeddings (gemini-embedding-001).`
    );
  }

  const literal = toVectorLiteral(vector);

  await prisma.$executeRawUnsafe(
    `
    INSERT INTO "ProductEmbedding" ("productId", "model", "dimensions", "embedding", "updatedAt")
    VALUES ($1, $2, $3, $4::vector, NOW())
    ON CONFLICT ("productId") DO UPDATE SET
      "model" = EXCLUDED."model",
      "dimensions" = EXCLUDED."dimensions",
      "embedding" = EXCLUDED."embedding",
      "updatedAt" = NOW()
    `,
    productId,
    model,
    dimensions,
    literal
  );
}

export async function searchPgVector(queryVector, { topK = 24, gender, model } = {}) {
  if (!(await isPgVectorReady())) return [];

  const dimensions = queryVector.length;
  if (dimensions !== PGVECTOR_DIM) {
    throw new Error(`Query vector dimension ${dimensions} != ${PGVECTOR_DIM}`);
  }

  const literal = toVectorLiteral(queryVector);
  const limit = Math.min(96, Math.max(1, topK));

  const genderFilter =
    gender === "men" || gender === "women"
      ? `AND p."gender" = '${gender}'`
      : "";

  const modelFilter = model ? `AND pe."model" = '${model.replace(/'/g, "''")}'` : "";

  const rows = await prisma.$queryRawUnsafe(
    `
    SELECT
      pe."productId" AS id,
      1 - (pe."embedding" <=> $1::vector) AS score
    FROM "ProductEmbedding" pe
    INNER JOIN "Product" p ON p.id = pe."productId"
    WHERE p."active" = true
    ${modelFilter}
    ${genderFilter}
    ORDER BY pe."embedding" <=> $1::vector
    LIMIT ${limit}
    `,
    literal
  );

  return (rows || []).map((row) => ({
    id: row.id,
    score: Number(row.score),
  }));
}

export async function clearProductEmbeddings() {
  if (!(await isPgVectorReady())) return 0;
  const rows = await prisma.$queryRaw`DELETE FROM "ProductEmbedding" RETURNING 1`;
  return Array.isArray(rows) ? rows.length : 0;
}
