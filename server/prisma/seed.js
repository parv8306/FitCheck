import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../src/config/db.js";
import { calculateBodyDimensions } from "../src/utils/body-dimensions.js";

const img = (id) =>
  `https://images.unsplash.com/${id}?w=600&h=800&fit=crop&auto=format`;

async function main() {
  const fresh =
    process.env.SEED_FRESH === "1" ||
    process.argv.includes("--fresh");

  const existingProducts = await prisma.product.count();

  if (existingProducts > 0 && !fresh) {
    console.log("Database already has data — seed skipped (nothing was deleted).");
    console.log("  Products in DB:", existingProducts);
    console.log("  To wipe ALL data and load demo catalog: npm run seed:fresh");
    return;
  }

  if (fresh && existingProducts > 0) {
    console.warn("SEED_FRESH: deleting all existing data before seeding…");
  }

  console.log("Seeding FitCheck 2.0 (PostgreSQL)...");
  await prisma.wishlistItem.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.product.deleteMany();
  await prisma.sizeChartEntry.deleteMany();
  await prisma.sizeChart.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.category.deleteMany();
  await prisma.bodyProfile.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash("demo123", 12);
  const adminHash = await bcrypt.hash("admin123", 12);

  const demo = await prisma.user.create({
    data: {
      name: "Demo User",
      email: "demo@gmail.com",
      passwordHash,
      role: "user",
    },
  });
  await prisma.user.create({
    data: {
      name: "Admin",
      email: "admin@fitcheck.com",
      passwordHash: adminHash,
      role: "admin",
    },
  });

  const dims = calculateBodyDimensions({
    heightCm: 170,
    weightKg: 68,
    gender: "neutral",
  });
  const { chestCm, waistCm, hipCm, shoulderCm } = dims;
  await prisma.bodyProfile.create({
    data: {
      userId: demo.id,
      heightCm: 170,
      weightKg: 68,
      gender: "neutral",
      chestCm,
      waistCm,
      hipCm,
      shoulderCm,
    },
  });

  const urban = await prisma.brand.create({
    data: { name: "Urban Threads", slug: "urban-threads", fitBias: 0 },
  });
  const slimline = await prisma.brand.create({
    data: { name: "Slimline Co.", slug: "slimline-co", fitBias: -0.4 },
  });
  const studio = await prisma.brand.create({
    data: { name: "Studio Line", slug: "studio-line", fitBias: 0 },
  });

  await prisma.sizeChart.create({
    data: {
      brandId: urban.id,
      category: "TOP",
      name: "Urban Threads Tops",
      entries: {
        create: [
          { label: "S", chestMin: 86, chestMax: 91, shoulderMin: 42, shoulderMax: 44, waistMin: 71, waistMax: 78, sortOrder: 0 },
          { label: "M", chestMin: 92, chestMax: 97, shoulderMin: 44, shoulderMax: 46, waistMin: 78, waistMax: 86, sortOrder: 1 },
          { label: "L", chestMin: 98, chestMax: 103, shoulderMin: 46, shoulderMax: 48, waistMin: 86, waistMax: 94, sortOrder: 2 },
          { label: "XL", chestMin: 104, chestMax: 110, shoulderMin: 48, shoulderMax: 50, waistMin: 94, waistMax: 102, sortOrder: 3 },
        ],
      },
    },
  });
  await prisma.sizeChart.create({
    data: {
      brandId: urban.id,
      category: "BOTTOM",
      name: "Urban Threads Bottoms",
      entries: {
        create: [
          { label: "28", waistMin: 71, waistMax: 74, hipMin: 89, hipMax: 93, sortOrder: 0 },
          { label: "30", waistMin: 76, waistMax: 79, hipMin: 94, hipMax: 98, sortOrder: 1 },
          { label: "32", waistMin: 81, waistMax: 84, hipMin: 99, hipMax: 103, sortOrder: 2 },
          { label: "34", waistMin: 86, waistMax: 89, hipMin: 104, hipMax: 108, sortOrder: 3 },
        ],
      },
    },
  });
  await prisma.sizeChart.create({
    data: {
      brandId: slimline.id,
      category: "TOP",
      name: "Slimline Tops",
      entries: {
        create: [
          { label: "S", chestMin: 90, chestMax: 95, shoulderMin: 43, shoulderMax: 45, waistMin: 74, waistMax: 80, sortOrder: 0 },
          { label: "M", chestMin: 96, chestMax: 101, shoulderMin: 45, shoulderMax: 47, waistMin: 80, waistMax: 88, sortOrder: 1 },
          { label: "L", chestMin: 102, chestMax: 107, shoulderMin: 47, shoulderMax: 49, waistMin: 88, waistMax: 96, sortOrder: 2 },
        ],
      },
    },
  });
  await prisma.sizeChart.create({
    data: {
      brandId: urban.id,
      category: "OUTERWEAR",
      name: "Urban Outerwear",
      entries: {
        create: [
          { label: "S", chestMin: 94, chestMax: 100, shoulderMin: 43, shoulderMax: 45, waistMin: 78, waistMax: 86, sortOrder: 0 },
          { label: "M", chestMin: 100, chestMax: 108, shoulderMin: 45, shoulderMax: 47, waistMin: 86, waistMax: 94, sortOrder: 1 },
          { label: "L", chestMin: 108, chestMax: 116, shoulderMin: 47, shoulderMax: 50, waistMin: 94, waistMax: 102, sortOrder: 2 },
        ],
      },
    },
  });
  await prisma.sizeChart.create({
    data: {
      brandId: studio.id,
      category: "DRESS",
      name: "Studio Dresses",
      entries: {
        create: [
          { label: "XS", chestMin: 78, chestMax: 84, waistMin: 60, waistMax: 66, hipMin: 84, hipMax: 90, shoulderMin: 35, shoulderMax: 37, sortOrder: 0 },
          { label: "S", chestMin: 84, chestMax: 90, waistMin: 66, waistMax: 72, hipMin: 90, hipMax: 96, shoulderMin: 37, shoulderMax: 39, sortOrder: 1 },
          { label: "M", chestMin: 90, chestMax: 96, waistMin: 72, waistMax: 78, hipMin: 96, hipMax: 102, shoulderMin: 39, shoulderMax: 41, sortOrder: 2 },
          { label: "L", chestMin: 96, chestMax: 104, waistMin: 78, waistMax: 86, hipMin: 102, hipMax: 110, shoulderMin: 41, shoulderMax: 43, sortOrder: 3 },
        ],
      },
    },
  });
  await prisma.sizeChart.create({
    data: {
      brandId: studio.id,
      category: "TOP",
      name: "Studio Women's Tops",
      entries: {
        create: [
          { label: "XS", chestMin: 78, chestMax: 84, waistMin: 62, waistMax: 68, shoulderMin: 35, shoulderMax: 37, sortOrder: 0 },
          { label: "S", chestMin: 84, chestMax: 90, waistMin: 68, waistMax: 74, shoulderMin: 37, shoulderMax: 39, sortOrder: 1 },
          { label: "M", chestMin: 90, chestMax: 96, waistMin: 74, waistMax: 80, shoulderMin: 39, shoulderMax: 41, sortOrder: 2 },
          { label: "L", chestMin: 96, chestMax: 104, waistMin: 80, waistMax: 88, shoulderMin: 41, shoulderMax: 43, sortOrder: 3 },
        ],
      },
    },
  });

  const cats = [
    { name: "New Drops", slug: "new-drops", gender: "men", fitType: "tops", sortOrder: 1, imageUrl: img("photo-1523381210434-271e8be1f52b") },
    { name: "T-Shirts", slug: "tees", gender: "men", fitType: "tops", sortOrder: 2, imageUrl: img("photo-1521572163474-6864f9cf17ab") },
    { name: "Shirts", slug: "shirts", gender: "men", fitType: "tops", sortOrder: 3, imageUrl: img("photo-1596755094514-f87e34085b56") },
    { name: "Bottoms", slug: "bottoms", gender: "men", fitType: "bottoms", sortOrder: 4, imageUrl: img("photo-1542272454315-7f6d60f95c45") },
    { name: "Outerwear", slug: "outerwear", gender: "men", fitType: "outerwear", sortOrder: 5, imageUrl: img("photo-1551028719-00167b16eac5") },
    { name: "Tops", slug: "tops", gender: "women", fitType: "tops", sortOrder: 1, imageUrl: img("photo-1434389677669-e08b4cac3105") },
    { name: "Dresses", slug: "dresses", gender: "women", fitType: "dresses", sortOrder: 2, imageUrl: img("photo-1595777457583-95e059d581b8") },
    { name: "Bottoms", slug: "bottoms", gender: "women", fitType: "bottoms", sortOrder: 3, imageUrl: img("photo-1594633312681-425c7b97ccd1") },
  ];

  const categoryMap = {};
  for (const c of cats) {
    const created = await prisma.category.create({ data: c });
    categoryMap[`${c.gender}::${c.slug}`] = created.id;
  }

  const products = [
    { name: "Acid Wash Oversized Tee", slug: "acid-wash-oversized-tee", gender: "men", category: "tees", brand: urban, garmentCategory: "TOP", price: 1299, badge: "NEW DROP", imageUrl: img("photo-1521572163474-6864f9cf17ab"), fabric: "100% cotton jersey" },
    { name: "Classic Crew Tee", slug: "classic-crew-tee", gender: "men", category: "tees", brand: urban, garmentCategory: "TOP", price: 799, badge: "BESTSELLER", imageUrl: img("photo-1583743814966-8936f5b7be1a"), fabric: "Organic cotton" },
    { name: "Slim Fit Oxford Shirt", slug: "slim-oxford-shirt", gender: "men", category: "shirts", brand: slimline, garmentCategory: "TOP", price: 1899, badge: null, imageUrl: img("photo-1596755094514-f87e34085b56"), fabric: "Cotton oxford" },
    { name: "Checked Flannel Shirt", slug: "checked-flannel", gender: "men", category: "shirts", brand: slimline, garmentCategory: "TOP", price: 1699, badge: "NEW DROP", imageUrl: img("photo-1602810318383-e386cc2a3ccf"), fabric: "Brushed flannel" },
    { name: "Straight Fit Chinos", slug: "straight-chinos", gender: "men", category: "bottoms", brand: urban, garmentCategory: "BOTTOM", price: 1499, badge: "BESTSELLER", imageUrl: img("photo-1473966968600-fa801b869a1a"), fabric: "Cotton twill" },
    { name: "Relaxed Denim Jeans", slug: "relaxed-denim", gender: "men", category: "bottoms", brand: urban, garmentCategory: "BOTTOM", price: 2199, badge: null, imageUrl: img("photo-1542272454315-7f6d60f95c45"), fabric: "12oz denim" },
    { name: "Bomber Jacket Essential", slug: "bomber-jacket", gender: "men", category: "outerwear", brand: urban, garmentCategory: "OUTERWEAR", price: 3499, badge: "NEW DROP", imageUrl: img("photo-1551028719-00167b16eac5"), fabric: "Nylon shell" },
    { name: "Heavyweight Hoodie", slug: "heavyweight-hoodie", gender: "men", category: "outerwear", brand: urban, garmentCategory: "OUTERWEAR", price: 2499, badge: "BESTSELLER", imageUrl: img("photo-1556821840-3a63f95609a7"), fabric: "Fleece cotton" },
    { name: "Linen Resort Shirt", slug: "linen-resort", gender: "men", category: "shirts", brand: urban, garmentCategory: "TOP", price: 1599, badge: null, imageUrl: img("photo-1603252109303-940105bcb3a1"), fabric: "Linen blend" },
    { name: "Graphic Print Tee", slug: "graphic-print-tee", gender: "men", category: "tees", brand: urban, garmentCategory: "TOP", price: 999, badge: null, imageUrl: img("photo-1503342217505-b0a15ec3261c"), fabric: "Cotton jersey" },
    { name: "Ribbed Tank Top", slug: "ribbed-tank", gender: "women", category: "tops", brand: studio, garmentCategory: "TOP", price: 899, badge: "NEW DROP", imageUrl: img("photo-1434389677669-e08b4cac3105"), fabric: "Rib knit" },
    { name: "Relaxed Blouse", slug: "relaxed-blouse", gender: "women", category: "tops", brand: studio, garmentCategory: "TOP", price: 1399, badge: null, imageUrl: img("photo-1564257577-2c2a1e1a0c0d"), fabric: "Viscose" },
    { name: "Midi Slip Dress", slug: "midi-slip-dress", gender: "women", category: "dresses", brand: studio, garmentCategory: "DRESS", price: 2499, badge: "BESTSELLER", imageUrl: img("photo-1595777457583-95e059d581b8"), fabric: "Satin" },
    { name: "Shirt Dress", slug: "shirt-dress", gender: "women", category: "dresses", brand: studio, garmentCategory: "DRESS", price: 2299, badge: "NEW DROP", imageUrl: img("photo-1496747611176-843222e1e57c"), fabric: "Cotton poplin" },
    { name: "Wide Leg Trousers", slug: "wide-leg-trousers", gender: "women", category: "bottoms", brand: studio, garmentCategory: "BOTTOM", price: 1899, badge: null, imageUrl: img("photo-1594633312681-425c7b97ccd1"), fabric: "Crepe" },
    { name: "High Rise Jeans", slug: "high-rise-jeans", gender: "women", category: "bottoms", brand: studio, garmentCategory: "BOTTOM", price: 2099, badge: "BESTSELLER", imageUrl: img("photo-1541099649105-f69ad21f3246"), fabric: "Stretch denim" },
    { name: "Cropped Polo", slug: "cropped-polo", gender: "women", category: "tops", brand: studio, garmentCategory: "TOP", price: 1199, badge: null, imageUrl: img("photo-1558171813-4c088754af7f"), fabric: "Pique cotton" },
    { name: "Oversized Shirt", slug: "oversized-shirt-w", gender: "women", category: "tops", brand: studio, garmentCategory: "TOP", price: 1499, badge: "NEW DROP", imageUrl: img("photo-1485462537746-965f3396c2f0"), fabric: "Cotton" },
  ];

  // Studio bottoms need a chart — reuse urban bottom bands via studio BOTTOM chart
  await prisma.sizeChart.create({
    data: {
      brandId: studio.id,
      category: "BOTTOM",
      name: "Studio Bottoms",
      entries: {
        create: [
          { label: "XS", waistMin: 60, waistMax: 66, hipMin: 84, hipMax: 90, sortOrder: 0 },
          { label: "S", waistMin: 66, waistMax: 72, hipMin: 90, hipMax: 96, sortOrder: 1 },
          { label: "M", waistMin: 72, waistMax: 78, hipMin: 96, hipMax: 102, sortOrder: 2 },
          { label: "L", waistMin: 78, waistMax: 86, hipMin: 102, hipMax: 110, sortOrder: 3 },
        ],
      },
    },
  });

  for (const p of products) {
    const categoryId = categoryMap[`${p.gender}::${p.category}`];
    if (!categoryId) continue;
    await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        description: `${p.name} — quality everyday fashion from ${p.brand.name}.`,
        price: p.price,
        imageUrl: p.imageUrl,
        gender: p.gender,
        garmentCategory: p.garmentCategory,
        fabric: p.fabric,
        badge: p.badge,
        brandId: p.brand.id,
        categoryId,
        active: true,
      },
    });
  }

  const counts = {
    users: await prisma.user.count(),
    products: await prisma.product.count(),
    brands: await prisma.brand.count(),
    charts: await prisma.sizeChart.count(),
  };
  console.log("Seed complete:", counts);
  console.log("Demo: demo@gmail.com / demo123");
  console.log("Admin: admin@fitcheck.com / admin123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
