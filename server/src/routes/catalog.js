import { Router } from "express";
import { prisma } from "../config/db.js";
import { formatProduct, formatProducts } from "../utils/format-product.js";
import { buildProductSearchWhere, parseSearchTokens } from "../utils/product-search.js";
import { parseNaturalSearchQuery } from "../utils/search-query.js";

const router = Router();

router.get("/categories", async (req, res) => {
  const { gender } = req.query;
  const where = gender ? { gender: String(gender) } : {};
  const categories = await prisma.category.findMany({
    where,
    orderBy: [{ gender: "asc" }, { sortOrder: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  res.json({ categories });
});

router.get("/products", async (req, res) => {
  const { gender, category, badge, take, q } = req.query;
  const where = { active: true };

  const search = String(q || "").trim();
  const parsed = parseNaturalSearchQuery(search);
  const searchTokens = parsed.terms;
  const effectiveGender = gender || parsed.gender || null;

  if (effectiveGender) where.gender = String(effectiveGender);
  if (badge) where.badge = String(badge);

  if (search) {
    if (!searchTokens.length) {
      return res.json({ products: [], q: search, gender: effectiveGender || undefined });
    }
    where.AND = buildProductSearchWhere(search);
  }

  if (category) {
    const slug = String(category);
    if (effectiveGender) {
      const cat = await prisma.category.findUnique({
        where: { gender_slug: { gender: String(effectiveGender), slug } },
      });
      if (cat) {
        where.categoryId = cat.id;
        where.gender = cat.gender;
      } else return res.json({ products: [] });
    } else {
      const cats = await prisma.category.findMany({ where: { slug } });
      if (cats.length) where.categoryId = { in: cats.map((c) => c.id) };
      else return res.json({ products: [] });
    }
  }
  const products = await prisma.product.findMany({
    where,
    take: take ? Number(take) : searchTokens.length ? 200 : 48,
    orderBy: { createdAt: "desc" },
    include: { brand: true, category: true },
  });
  res.json({ products: formatProducts(products), q: search || undefined });
});

router.get("/products/:slug", async (req, res) => {
  const product = await prisma.product.findUnique({
    where: { slug: req.params.slug },
    include: { brand: true, category: true },
  });
  if (!product || !product.active) {
    return res.status(404).json({ error: "Product not found" });
  }
  res.json({ product: formatProduct(product) });
});

export default router;
