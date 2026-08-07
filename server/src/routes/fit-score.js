import { Router } from "express";
import { prisma } from "../config/db.js";
import { protect } from "../middleware/auth.js";
import {
  recommendSize,
  applyFitBias,
  toGarmentCategory,
  filterSizeChartEntries,
} from "../utils/fit-scoring.js";
import { publicBrandName } from "../utils/public-brand.js";

const router = Router();

function parseSizesJson(json) {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

router.get("/", protect, async (req, res) => {
  try {
    const productId = req.query.productId;
    if (!productId) {
      return res.status(400).json({ error: "productId is required" });
    }

    const product = await prisma.product.findUnique({
      where: { id: String(productId) },
      include: { brand: true },
    });
    if (!product) return res.status(404).json({ error: "Product not found" });

    const sizeChart = await prisma.sizeChart.findUnique({
      where: {
        brandId_category: {
          brandId: product.brandId,
          category: product.garmentCategory,
        },
      },
      include: { entries: { orderBy: { sortOrder: "asc" } } },
    });
    if (!sizeChart || sizeChart.entries.length === 0) {
      return res.status(404).json({ error: "No size chart available for this product" });
    }

    const profile = await prisma.bodyProfile.findUnique({
      where: { userId: req.user.id },
    });
    if (!profile) {
      return res.status(400).json({
        error: "Complete onboarding to add your measurements first",
      });
    }

    const measurements = {
      chest: profile.chestCm,
      waist: profile.waistCm,
      hip: profile.hipCm,
      shoulder: profile.shoulderCm,
    };
    const fitBias = product.brand.fitBias ?? 0;
    const adjusted = applyFitBias(measurements, fitBias);
    const category = toGarmentCategory(product.garmentCategory);
    let chartEntries = filterSizeChartEntries(sizeChart.entries, category);
    const productSizes = parseSizesJson(product.sizesJson);
    if (productSizes.length) {
      const wanted = new Set(productSizes.map((s) => String(s).toUpperCase()));
      const filtered = chartEntries.filter((e) => wanted.has(String(e.label).toUpperCase()));
      if (filtered.length) chartEntries = filtered;
    }
    const profileMeta = { heightCm: profile.heightCm, gender: profile.gender };
    const allSizes = recommendSize(adjusted, chartEntries, category, profileMeta);

    res.json({
      product: {
        id: product.id,
        name: product.name,
        brand: publicBrandName(product.brand.name),
        fitBias,
      },
      garmentCategory: category,
      measurements,
      adjustedMeasurements: fitBias !== 0 ? adjusted : undefined,
      recommended: allSizes[0] ?? null,
      allSizes,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to score fit" });
  }
});

export default router;
