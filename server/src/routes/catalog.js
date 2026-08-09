import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/db.js";
import { cacheGet, cacheSet, cacheKey } from "../lib/cache.js";
import { formatProduct, formatProducts } from "../utils/format-product.js";
import { buildProductSearchWhere, parseSearchTokens } from "../utils/product-search.js";
import { parsePagination, paginationMeta } from "../utils/pagination.js";

const router = Router();

const productsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  take: z.coerce.number().int().positive().max(100).optional(),
  gender: z.string().max(20).optional(),
  category: z.string().max(100).optional(),
  badge: z.string().max(50).optional(),
  q: z.string().max(200).optional(),
});

router.get("/categories", async (req, res) => {
  try {
    const { gender } = req.query;
    const cacheParams = { gender: gender ? String(gender) : "" };
    const key = cacheKey("categories", cacheParams);
    const cached = cacheGet(key);
    if (cached) {
      res.set("Cache-Control", "public, max-age=300");
      return res.json(cached);
    }

    const where = gender ? { gender: String(gender) } : {};
    const categories = await prisma.category.findMany({
      where,
      orderBy: [{ gender: "asc" }, { sortOrder: "asc" }],
      include: { _count: { select: { products: true } } },
    });

    const body = { categories };
    cacheSet(key, body, 300_000);
    res.set("Cache-Control", "public, max-age=300");
    res.json(body);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to load categories" });
  }
});

router.get("/products", async (req, res) => {
  try {
    const parsed = productsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid query parameters" });
    }
    const query = { ...req.query, ...parsed.data };

    const { page, limit, skip } = parsePagination(query, { defaultLimit: 48 });
    const { gender, category, badge, q } = query;
    const where = { active: true };
    if (gender) where.gender = String(gender);
    if (badge) where.badge = String(badge);

    const search = String(q || "").trim();
    const searchTokens = parseSearchTokens(search);
    if (search) {
      if (!searchTokens.length) {
        return res.json({
          products: [],
          q: search,
          pagination: paginationMeta(page, limit, 0),
        });
      }
      where.AND = buildProductSearchWhere(search);
    }

    if (category) {
      const slug = String(category);
      if (gender) {
        const cat = await prisma.category.findUnique({
          where: { gender_slug: { gender: String(gender), slug } },
        });
        if (cat) {
          where.categoryId = cat.id;
          where.gender = cat.gender;
        } else {
          return res.json({
            products: [],
            pagination: paginationMeta(page, limit, 0),
          });
        }
      } else {
        const cats = await prisma.category.findMany({ where: { slug } });
        if (cats.length) where.categoryId = { in: cats.map((c) => c.id) };
        else {
          return res.json({
            products: [],
            pagination: paginationMeta(page, limit, 0),
          });
        }
      }
    }

    const cacheParams = {
      page,
      limit,
      gender: gender || "",
      category: category || "",
      badge: badge || "",
      q: search,
    };
    const listKey = cacheKey("products", cacheParams);
    const cached = cacheGet(listKey);
    if (cached) {
      res.set("Cache-Control", "public, max-age=120");
      return res.json(cached);
    }

    const [rows, total] = await prisma.$transaction([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: { brand: true, category: true },
      }),
      prisma.product.count({ where }),
    ]);

    const body = {
      products: formatProducts(rows),
      q: search || undefined,
      pagination: paginationMeta(page, limit, total),
    };

    cacheSet(listKey, body, 120_000);
    res.set("Cache-Control", "public, max-age=120");
    res.json(body);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to load products" });
  }
});

router.get("/products/:slug", async (req, res) => {
  try {
    const key = cacheKey("product", { slug: req.params.slug });
    const cached = cacheGet(key);
    if (cached) {
      res.set("Cache-Control", "public, max-age=300");
      return res.json(cached);
    }

    const product = await prisma.product.findUnique({
      where: { slug: req.params.slug },
      include: { brand: true, category: true },
    });
    if (!product || !product.active) {
      return res.status(404).json({ error: "Product not found" });
    }

    const body = { product: formatProduct(product) };
    cacheSet(key, body, 300_000);
    res.set("Cache-Control", "public, max-age=300");
    res.json(body);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Failed to load product" });
  }
});

export default router;
