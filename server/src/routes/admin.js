import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/db.js";
import { protect, adminOnly } from "../middleware/auth.js";

const router = Router();
router.use(protect, adminOnly);

router.get("/users", async (_req, res) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      bodyProfile: { select: { id: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({ users });
});

router.put("/users/:id", async (req, res) => {
  const schema = z.object({
    name: z.string().min(1).optional(),
    role: z.enum(["user", "admin"]).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid user update" });
  }
  try {
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: parsed.data,
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
    res.json({ user });
  } catch {
    res.status(404).json({ error: "User not found" });
  }
});

router.get("/orders", async (_req, res) => {
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      items: true,
      user: { select: { id: true, name: true, email: true } },
    },
    take: 100,
  });
  res.json({ orders });
});

router.patch("/orders/:id", async (req, res) => {
  const schema = z.object({ status: z.enum(["pending", "confirmed"]) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid order update" });
  }
  try {
    const order = await prisma.order.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
      include: {
        items: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });
    res.json({ order });
  } catch {
    res.status(404).json({ error: "Order not found" });
  }
});

router.get("/categories", async (_req, res) => {
  const categories = await prisma.category.findMany({
    orderBy: [{ gender: "asc" }, { sortOrder: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  res.json({ categories });
});

router.get("/products", async (_req, res) => {
  const products = await prisma.product.findMany({
    include: { brand: true, category: true },
    orderBy: { updatedAt: "desc" },
  });
  res.json({ products });
});

const garmentCategories = ["TOP", "BOTTOM", "DRESS", "OUTERWEAR", "FOOTWEAR"];

function jsonArrayField(schema) {
  return z
    .union([schema, z.array(z.string())])
    .optional()
    .nullable()
    .transform((val) => {
      if (val == null) return val;
      if (Array.isArray(val)) return JSON.stringify(val);
      return val;
    });
}

const productSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().optional().nullable(),
  overview: z.string().optional().nullable(),
  price: z.number().positive(),
  compareAt: z.number().positive().optional().nullable(),
  imageUrl: z.string().min(1),
  imagesJson: jsonArrayField(z.string()),
  sizesJson: jsonArrayField(z.string()),
  gender: z.string(),
  garmentCategory: z.enum(garmentCategories),
  brandId: z.string(),
  categoryId: z.string(),
  fabric: z.string().optional().nullable(),
  badge: z.string().optional().nullable(),
  active: z.boolean().optional(),
});

router.post("/products", async (req, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid product", details: parsed.error.flatten() });
  }
  const product = await prisma.product.create({ data: parsed.data });
  res.status(201).json({ product });
});

router.put("/products/:id", async (req, res) => {
  const parsed = productSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid product update", details: parsed.error.flatten() });
  }
  try {
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: parsed.data,
      include: { brand: true, category: true },
    });
    res.json({ product });
  } catch {
    res.status(404).json({ error: "Product not found" });
  }
});

router.delete("/products/:id", async (req, res) => {
  try {
    await prisma.product.update({
      where: { id: req.params.id },
      data: { active: false },
    });
    res.json({ ok: true });
  } catch {
    res.status(404).json({ error: "Product not found" });
  }
});

router.get("/size-charts", async (_req, res) => {
  const charts = await prisma.sizeChart.findMany({
    include: {
      brand: true,
      entries: { orderBy: { sortOrder: "asc" } },
    },
  });
  res.json({ charts });
});

const chartSchema = z.object({
  brandId: z.string(),
  category: z.enum(["TOP", "BOTTOM", "DRESS", "OUTERWEAR", "FOOTWEAR"]),
  name: z.string().optional(),
  entries: z.array(
    z.object({
      label: z.string(),
      chestMin: z.number().optional().nullable(),
      chestMax: z.number().optional().nullable(),
      waistMin: z.number().optional().nullable(),
      waistMax: z.number().optional().nullable(),
      hipMin: z.number().optional().nullable(),
      hipMax: z.number().optional().nullable(),
      shoulderMin: z.number().optional().nullable(),
      shoulderMax: z.number().optional().nullable(),
      sortOrder: z.number().optional(),
    })
  ),
});

router.put("/size-charts", async (req, res) => {
  const parsed = chartSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid size chart" });
  }
  const { brandId, category, name, entries } = parsed.data;

  const chart = await prisma.sizeChart.upsert({
    where: { brandId_category: { brandId, category } },
    create: {
      brandId,
      category,
      name: name || "Default",
      entries: { create: entries },
    },
    update: {
      name: name || undefined,
      entries: {
        deleteMany: {},
        create: entries,
      },
    },
    include: { entries: true, brand: true },
  });
  res.json({ chart });
});

router.get("/brands", async (_req, res) => {
  const brands = await prisma.brand.findMany({ orderBy: { name: "asc" } });
  res.json({ brands });
});

export default router;
