import { Router } from "express";
import { prisma } from "../config/db.js";
import { protect } from "../middleware/auth.js";
import { formatProduct } from "../utils/format-product.js";

const router = Router();

router.get("/", protect, async (req, res) => {
  const items = await prisma.wishlistItem.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: "desc" },
    include: {
      product: { include: { brand: true, category: true } },
    },
  });
  res.json({
    items: items.map((i) => ({
      id: i.id,
      createdAt: i.createdAt,
      product: formatProduct(i.product),
    })),
  });
});

router.post("/:productId", protect, async (req, res) => {
  const productId = req.params.productId;
  const product = await prisma.product.findFirst({
    where: { id: productId, active: true },
  });
  if (!product) return res.status(404).json({ error: "Product not found" });

  const item = await prisma.wishlistItem.upsert({
    where: {
      userId_productId: { userId: req.user.id, productId },
    },
    create: { userId: req.user.id, productId },
    update: {},
    include: { product: true },
  });
  res.status(201).json({ item });
});

router.delete("/:productId", protect, async (req, res) => {
  try {
    await prisma.wishlistItem.delete({
      where: {
        userId_productId: {
          userId: req.user.id,
          productId: req.params.productId,
        },
      },
    });
    res.json({ ok: true });
  } catch {
    res.status(404).json({ error: "Not in wishlist" });
  }
});

export default router;
