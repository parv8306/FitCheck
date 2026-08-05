/**
 * Import data/kwabey-products.json into PostgreSQL.
 * Usage: REPLACE=1 node scripts/import-kwabey.js   # wipe products first
 *        node scripts/import-kwabey.js            # upsert only
 */
import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { prisma } from "../src/config/db.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, "../data/kwabey-products.json");

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "misc";
}

/** Kwabey-oriented size charts (cm) for fit engine */
const CHARTS = {
  TOP: [
    { label: "S", chestMin: 91, chestMax: 96, shoulderMin: 41, shoulderMax: 43, waistMin: 72, waistMax: 78, sortOrder: 0 },
    { label: "M", chestMin: 97, chestMax: 102, shoulderMin: 43, shoulderMax: 45, waistMin: 78, waistMax: 84, sortOrder: 1 },
    { label: "L", chestMin: 103, chestMax: 108, shoulderMin: 45, shoulderMax: 47, waistMin: 84, waistMax: 90, sortOrder: 2 },
    { label: "XL", chestMin: 109, chestMax: 114, shoulderMin: 47, shoulderMax: 49, waistMin: 90, waistMax: 96, sortOrder: 3 },
    { label: "XXL", chestMin: 115, chestMax: 122, shoulderMin: 49, shoulderMax: 52, waistMin: 96, waistMax: 104, sortOrder: 4 },
  ],
  BOTTOM: [
    { label: "28", waistMin: 70, waistMax: 74, hipMin: 90, hipMax: 94, sortOrder: 0 },
    { label: "30", waistMin: 74, waistMax: 78, hipMin: 94, hipMax: 98, sortOrder: 1 },
    { label: "32", waistMin: 78, waistMax: 82, hipMin: 98, hipMax: 102, sortOrder: 2 },
    { label: "34", waistMin: 82, waistMax: 86, hipMin: 102, hipMax: 106, sortOrder: 3 },
    { label: "36", waistMin: 86, waistMax: 92, hipMin: 106, hipMax: 112, sortOrder: 4 },
    { label: "S", waistMin: 70, waistMax: 76, hipMin: 90, hipMax: 96, sortOrder: 5 },
    { label: "M", waistMin: 76, waistMax: 82, hipMin: 96, hipMax: 102, sortOrder: 6 },
    { label: "L", waistMin: 82, waistMax: 88, hipMin: 102, hipMax: 108, sortOrder: 7 },
    { label: "XL", waistMin: 88, waistMax: 96, hipMin: 108, hipMax: 116, sortOrder: 8 },
  ],
  OUTERWEAR: null,
  DRESS: null,
  FOOTWEAR: [{ label: "UK 7", sortOrder: 0 }, { label: "UK 8", sortOrder: 1 }, { label: "UK 9", sortOrder: 2 }],
};

async function ensureCharts(brandId) {
  for (const category of ["TOP", "BOTTOM", "OUTERWEAR", "DRESS", "FOOTWEAR"]) {
    const existing = await prisma.sizeChart.findFirst({ where: { brandId, category } });
    if (existing) continue;
    const entries = CHARTS[category] || CHARTS.TOP;
    await prisma.sizeChart.create({
      data: {
        brandId,
        category,
        name: `Kwabey ${category}`,
        entries: { create: entries },
      },
    });
  }
}

async function main() {
  if (!fs.existsSync(OUT)) {
    console.error(`Missing ${OUT} — run scrape-kwabey.js first`);
    process.exit(1);
  }
  const products = JSON.parse(fs.readFileSync(OUT, "utf8"));
  console.log(`Importing ${products.length} Kwabey products…`);

  if (process.env.REPLACE === "1") {
    console.log("REPLACE=1 — clearing products/wishlist/order items…");
    await prisma.wishlistItem.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.product.deleteMany();
  }

  const brand = await prisma.brand.upsert({
    where: { slug: "kwabey" },
    update: { name: "Kwabey", fitBias: 0.1 },
    create: { name: "Kwabey", slug: "kwabey", fitBias: 0.1 },
  });
  await ensureCharts(brand.id);

  // Canonical discover categories
  const canon = [
    { gender: "men", name: "T-Shirts", slug: "t-shirts", fitType: "tops", sortOrder: 1 },
    { gender: "men", name: "Shirts", slug: "shirts", fitType: "tops", sortOrder: 2 },
    { gender: "men", name: "Joggers", slug: "joggers", fitType: "bottoms", sortOrder: 3 },
    { gender: "men", name: "Jeans", slug: "jeans", fitType: "bottoms", sortOrder: 4 },
    { gender: "men", name: "Outerwear", slug: "outerwear", fitType: "outerwear", sortOrder: 5 },
    { gender: "women", name: "T-Shirts", slug: "t-shirts", fitType: "tops", sortOrder: 1 },
    { gender: "women", name: "Tops", slug: "tops", fitType: "tops", sortOrder: 2 },
    { gender: "women", name: "Outerwear", slug: "outerwear", fitType: "outerwear", sortOrder: 3 },
    { gender: "women", name: "Dresses", slug: "dresses", fitType: "dresses", sortOrder: 4 },
  ];

  const catCache = new Map();
  for (const def of canon) {
    const cat = await prisma.category.upsert({
      where: { gender_slug: { gender: def.gender, slug: def.slug } },
      update: { name: def.name, fitType: def.fitType, sortOrder: def.sortOrder },
      create: def,
    });
    catCache.set(`${def.gender}:${def.slug}`, cat);
  }

  function mapCategory(p) {
    const gender = p.gender === "women" ? "women" : "men";
    const slug = p.categorySlug || "";
    const garment = p.garmentCategory || "TOP";
    let key;
    if (gender === "men") {
      if (/jean/.test(slug)) key = "jeans";
      else if (/jogger|cargo|pant|short/.test(slug) || garment === "BOTTOM") key = "joggers";
      else if (/jacket|sweat|hoodie|outer/.test(slug) || garment === "OUTERWEAR") key = "outerwear";
      else if (/shirt/.test(slug) && !/t-shirt|tee/.test(slug)) key = "shirts";
      else key = "t-shirts";
    } else {
      if (garment === "DRESS" || /dress/.test(slug)) key = "dresses";
      else if (/outer|jacket|sweat/.test(slug) || garment === "OUTERWEAR") key = "outerwear";
      else if (/top/.test(slug) && !/t-shirt/.test(slug)) key = "tops";
      else key = "t-shirts";
    }
    return catCache.get(`${gender}:${key}`) || catCache.get(`${gender}:t-shirts`);
  }

  let upserted = 0;
  let skipped = 0;
  const imagesByCat = new Map();

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    if (!p?.name || !p.slug || !p.price) {
      skipped++;
      continue;
    }
    const gender = p.gender === "women" ? "women" : "men";
    const cat = mapCategory(p);
    if (!cat) {
      skipped++;
      continue;
    }
    if (!imagesByCat.has(cat.id) && p.imageUrl) imagesByCat.set(cat.id, p.imageUrl);

    const badge =
      upserted < 24
        ? "NEW DROP"
        : upserted < 48
          ? "BESTSELLER"
          : p.compareAt && p.compareAt > p.price
            ? "SALE"
            : null;

    const desc = [
      p.description,
      p.sizeChartImage ? `\nSize chart image: ${p.sizeChartImage}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    await prisma.product.upsert({
      where: { slug: p.slug },
      update: {
        name: p.name,
        description: desc,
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
        active: true,
        badge,
        brandId: brand.id,
        categoryId: cat.id,
      },
      create: {
        name: p.name,
        slug: p.slug,
        description: desc,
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
        active: true,
        badge,
        brandId: brand.id,
        categoryId: cat.id,
      },
    });
    upserted++;
    if ((i + 1) % 50 === 0) console.log(`… ${i + 1}/${products.length}`);
  }

  for (const [catId, url] of imagesByCat) {
    await prisma.category.update({ where: { id: catId }, data: { imageUrl: url } });
  }

  // Deactivate empty legacy categories from discover by leaving counts at 0
  const counts = await prisma.category.findMany({
    include: { _count: { select: { products: true } } },
  });
  console.log(
    "categories",
    counts.filter((c) => c._count.products > 0).map((c) => `${c.gender}/${c.slug}:${c._count.products}`)
  );
  console.log(`DONE upserted=${upserted} skipped=${skipped}`);
  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
