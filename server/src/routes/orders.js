import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/db.js";
import { protect } from "../middleware/auth.js";

const router = Router();

const orderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string(),
        size: z.string().min(1),
        qty: z.number().int().min(1).max(10),
      })
    )
    .min(1),
});

router.get("/mine", protect, async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });
  res.json({ orders });
});

router.post("/", protect, async (req, res) => {
  try {
    const parsed = orderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid order items" });
    }

    const ids = parsed.data.items.map((i) => i.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: ids }, active: true },
    });
    const byId = Object.fromEntries(products.map((p) => [p.id, p]));

    const lineItems = [];
    let total = 0;
    for (const item of parsed.data.items) {
      const product = byId[item.productId];
      if (!product) {
        return res.status(400).json({ error: `Unknown product ${item.productId}` });
      }
      const lineTotal = product.price * item.qty;
      total += lineTotal;
      lineItems.push({
        productId: product.id,
        name: product.name,
        imageUrl: product.imageUrl,
        size: item.size,
        qty: item.qty,
        price: product.price,
      });
    }

    const order = await prisma.order.create({
      data: {
        userId: req.user.id,
        status: "confirmed",
        total,
        items: { create: lineItems },
      },
      include: { items: true },
    });

    res.status(201).json({ order, message: "Order confirmed (simulated checkout)" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Checkout failed" });
  }
});

export default router;
