/**
 * Import data/bonkers-products.json into PostgreSQL.
 * Usage: node scripts/import-bonkers.js
 *        REPLACE=1 node scripts/import-bonkers.js  # wipe non-demo products first
 */
import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { prisma } from "../src/config/db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "../data/bonkers-products.json");

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "misc";
}

function categoryName(productType, garmentCategory) {
  if (productType && productType.trim()) return productType.trim().slice(0, 80);
  const map = {
    TOP: "Tops",
    BOTTOM: "Bottoms",
    OUTERWEAR: "Outerwear",
    DRESS: "Dresses",
    FOOTWEAR: "Footwear",
  };
  return map[garmentCategory] || "Apparel";
}

/** Approximate Bonkers streetwear size chart (cm) for fit scoring */
const BC_CHARTS = {
  TOP: [
    { label: "XS", chestMin: 86, chestMax: 91, shoulderMin: 40, shoulderMax: 42, waistMin: 70, waistMax: 76, sortOrder: 0 },
    { label: "S", chestMin: 91, chestMax: 96, shoulderMin: 42, shoulderMax: 44, waistMin: 74, waistMax: 80, sortOrder: 1 },
    { label: "M", chestMin: 96, chestMax: 101, shoulderMin: 44, shoulderMax: 46, waistMin: 78, waistMax: 86, sortOrder: 2 },
    { label: "L", chestMin: 101, chestMax: 106, shoulderMin: 46, shoulderMax: 48, waistMin: 84, waistMax: 92, sortOrder: 3 },
    { label: "XL", chestMin: 106, chestMax: 112, shoulderMin: 48, shoulderMax: 50, waistMin: 90, waistMax: 98, sortOrder: 4 },
    { label: "XXL", chestMin: 112, chestMax: 120, shoulderMin: 50, shoulderMax: 53, waistMin: 96, waistMax: 106, sortOrder: 5 },
  ],
  BOTTOM: [
    { label: "26", waistMin: 66, waistMax: 70, hipMin: 86, hipMax: 90, sortOrder: 0 },
    { label: "28", waistMin: 70, waistMax: 74, hipMin: 90, hipMax: 94, sortOrder: 1 },
    { label: "30", waistMin: 74, waistMax: 78, hipMin: 94, hipMax: 98, sortOrder: 2 },
    { label: "32", waistMin: 78, waistMax: 82, hipMin: 98, hipMax: 102, sortOrder: 3 },
    { label: "34", waistMin: 82, waistMax: 86, hipMin: 102, hipMax: 106, sortOrder: 4 },
    { label: "36", waistMin: 86, waistMax: 92, hipMin: 106, hipMax: 112, sortOrder: 5 },
    { label: "S", waistMin: 70, waistMax: 76, hipMin: 90, hipMax: 96, sortOrder: 6 },
    { label: "M", waistMin: 76, waistMax: 82, hipMin: 96, hipMax: 102, sortOrder: 7 },
    { label: "L", waistMin: 82, waistMax: 88, hipMin: 102, hipMax: 108, sortOrder: 8 },
    { label: "XL", waistMin: 88, waistMax: 96, hipMin: 108, hipMax: 116, sortOrder: 9 },
  ],
  OUTERWEAR: null, // reuse TOP
  DRESS: null,
  FOOTWEAR: [
    { label: "UK 6", sortOrder: 0 },
    { label: "UK 7", sortOrder: 1 },
    { label: "UK 8", sortOrder: 2 },
    { label: "UK 9", sortOrder: 3 },
    { label: "UK 10", sortOrder: 4 },
  ],
};

async function ensureCharts(brandId) {
  for (const category of ["TOP", "BOTTOM", "OUTERWEAR", "DRESS", "FOOTWEAR"]) {
    const existing = await prisma.sizeChart.findFirst({ where: { brandId, category } });
    if (existing) continue;
    const entries = BC_CHARTS[category] || BC_CHARTS.TOP;
    if (!entries?.length) continue;
    await prisma.sizeChart.create({
      data: {
        brandId,
        category,
        name: `Bonkers Corner ${category}`,
        entries: { create: entries },
      },
    });
  }
}

async function main() {
  if (!fs.existsSync(OUT)) {
    console.error(`Missing ${OUT} — run scrape-bonkers.js first`);
    process.exit(1);
  }
  const products = JSON.parse(fs.readFileSync(OUT, "utf8"));
  console.log(`Importing ${products.length} Bonkers products…`);

  if (process.env.REPLACE === "1") {
    console.log("REPLACE=1 — deleting existing products…");
    await prisma.wishlistItem.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.product.deleteMany();
  }

  const brand = await prisma.brand.upsert({
    where: { slug: "bonkers-corner" },
    update: { name: "Bonkers Corner", fitBias: 0.15 },
    create: { name: "Bonkers Corner", slug: "bonkers-corner", fitBias: 0.15 },
  });
  await ensureCharts(brand.id);

  const catCache = new Map();
  async function getCategory(gender, productType, garmentCategory) {
    const name = categoryName(productType, garmentCategory);
    const key = `${gender}:${slugify(name)}`;
    if (catCache.has(key)) return catCache.get(key);
    const slug = slugify(name);
    const cat = await prisma.category.upsert({
      where: { gender_slug: { gender, slug } },
      update: { name },
      create: { name, slug, gender, sortOrder: 10 },
    });
    catCache.set(key, cat);
    return cat;
  }

  let upserted = 0;
  let skipped = 0;
  const batch = 50;
  for (let i = 0; i < products.length; i += batch) {
    const slice = products.slice(i, i + batch);
    for (const p of slice) {
      if (!p?.name || !p.slug || !p.price) {
        skipped++;
        continue;
      }
      const gender = p.gender === "women" ? "women" : "men";
      const cat = await getCategory(gender, p.productType, p.garmentCategory);
      const badge =
        p.compareAt && p.compareAt > p.price
          ? "SALE"
          : upserted < 24
            ? "NEW DROP"
            : upserted < 48
              ? "BESTSELLER"
              : null;

      await prisma.product.upsert({
        where: { slug: p.slug },
        update: {
          name: p.name,
          description: p.description,
          overview: p.overview,
          price: p.price,
          compareAt: p.compareAt,
          imageUrl: p.imageUrl,
          imagesJson: p.images?.length ? JSON.stringify(p.images) : null,
          gender,
          garmentCategory: p.garmentCategory || "TOP",
          fabric: p.fabric,
          sizesJson: p.sizes?.length ? JSON.stringify(p.sizes) : null,
          sourceUrl: p.sourceUrl,
          externalId: p.externalId,
          active: p.available !== false,
          badge,
          brandId: brand.id,
          categoryId: cat.id,
        },
        create: {
          name: p.name,
          slug: p.slug,
          description: p.description,
          overview: p.overview,
          price: p.price,
          compareAt: p.compareAt,
          imageUrl: p.imageUrl,
          imagesJson: p.images?.length ? JSON.stringify(p.images) : null,
          gender,
          garmentCategory: p.garmentCategory || "TOP",
          fabric: p.fabric,
          sizesJson: p.sizes?.length ? JSON.stringify(p.sizes) : null,
          sourceUrl: p.sourceUrl,
          externalId: p.externalId,
          active: p.available !== false,
          badge,
          brandId: brand.id,
          categoryId: cat.id,
        },
      });
      upserted++;
    }
    console.log(`… ${Math.min(i + batch, products.length)} / ${products.length}`);
  }

  console.log(`DONE upserted=${upserted} skipped=${skipped}`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
