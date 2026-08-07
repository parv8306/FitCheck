import { Router } from "express";
import { prisma } from "../config/db.js";
import { protect } from "../middleware/auth.js";
import {
  recommendSize,
  applyFitBias,
  toGarmentCategory,
  filterSizeChartEntries,
} from "../utils/fit-scoring.js";
import {
  normalizeUrl,
  isBlockedHost,
  resolveAnyProduct,
  parseShopifyPath,
} from "../utils/external-product.js";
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

async function scoreForUser(userId, {
  brandId,
  garmentCategory,
  fitBias = 0,
  productSizes = [],
  productName,
  brandName,
}) {
  const profile = await prisma.bodyProfile.findUnique({ where: { userId } });
  if (!profile) {
    return { error: "Complete your fit profile first", status: 400 };
  }

  const category = toGarmentCategory(garmentCategory);
  const sizeChart = await prisma.sizeChart.findUnique({
    where: { brandId_category: { brandId, category } },
    include: { entries: { orderBy: { sortOrder: "asc" } } },
  });

  if (!sizeChart?.entries?.length) {
    return { error: "No size chart for this product type", status: 404 };
  }

  const measurements = {
    chest: profile.chestCm,
    waist: profile.waistCm,
    hip: profile.hipCm,
    shoulder: profile.shoulderCm,
  };
  const adjusted = applyFitBias(measurements, fitBias);
  let entries = filterSizeChartEntries(sizeChart.entries, category);

  if (productSizes.length) {
    const wanted = new Set(productSizes.map((s) => String(s).toUpperCase()));
    const filtered = entries.filter((e) => wanted.has(String(e.label).toUpperCase()));
    if (filtered.length) entries = filtered;
  }

  const allSizes = recommendSize(adjusted, entries, category, {
    heightCm: profile.heightCm,
    gender: profile.gender,
  });
  return {
    product: { name: productName, brand: publicBrandName(brandName), fitBias },
    garmentCategory: category,
    measurements,
    adjustedMeasurements: fitBias !== 0 ? adjusted : undefined,
    recommended: allSizes[0] ?? null,
    allSizes,
  };
}

async function findCatalogProduct(norm) {
  const shop = parseShopifyPath(norm.pathname);
  const or = [
    { sourceUrl: { equals: norm.url, mode: "insensitive" } },
    { sourceUrl: { contains: norm.pathname, mode: "insensitive" } },
  ];
  if (shop?.handle) {
    or.push({ slug: `bc-${shop.handle}` });
    or.push({ sourceUrl: { contains: `/products/${shop.handle}`, mode: "insensitive" } });
  }
  const lastSegment = norm.pathname.split("/").filter(Boolean).pop();
  if (lastSegment && lastSegment.length > 3) {
    or.push({ slug: { contains: lastSegment.slice(0, 40), mode: "insensitive" } });
  }

  return prisma.product.findFirst({
    where: { OR: or, active: true },
    include: { brand: true },
  });
}

router.post("/", protect, async (req, res) => {
  try {
    const url = String(req.body?.url || "").trim();
    if (!url) return res.status(400).json({ error: "Product URL is required" });

    const norm = normalizeUrl(url);
    if (!norm) {
      return res.status(400).json({ error: "Paste a valid product page link (https://…)" });
    }
    if (isBlockedHost(norm.hostname)) {
      return res.status(400).json({ error: "That URL cannot be checked" });
    }

    const dbProduct = await findCatalogProduct(norm);

    if (dbProduct) {
      const productSizes = parseSizesJson(dbProduct.sizesJson);
      const result = await scoreForUser(req.user.id, {
        brandId: dbProduct.brandId,
        garmentCategory: dbProduct.garmentCategory,
        fitBias: dbProduct.brand.fitBias ?? 0,
        productSizes,
        productName: dbProduct.name,
        brandName: publicBrandName(dbProduct.brand.name),
      });
      if (result.error) return res.status(result.status).json({ error: result.error });

      return res.json({
        source: "catalog",
        method: "database",
        url: dbProduct.sourceUrl || norm.url,
        catalogProductId: dbProduct.id,
        catalogSlug: dbProduct.slug,
        external: {
          title: dbProduct.name,
          imageUrl: dbProduct.imageUrl,
          sizes: productSizes,
          vendor: publicBrandName(dbProduct.brand.name),
          sourceUrl: dbProduct.sourceUrl,
          garmentCategory: dbProduct.garmentCategory,
        },
        ...result,
        note: "Matched in FitCheck catalog.",
      });
    }

    const { meta, method } = await resolveAnyProduct(url);
    const defaultBrand =
      (await prisma.brand.findUnique({ where: { slug: "bonkers-corner" } })) ||
      (await prisma.brand.findFirst({ orderBy: { createdAt: "asc" } }));
    const brand = defaultBrand;

    if (!brand) {
      return res.status(500).json({ error: "No brand size charts configured" });
    }

    const result = await scoreForUser(req.user.id, {
      brandId: brand.id,
      garmentCategory: meta.garmentCategory,
      fitBias: brand.fitBias ?? 0,
      productSizes: meta.sizes,
      productName: meta.name,
      brandName: publicBrandName(meta.vendor || brand.name),
    });
    if (result.error) return res.status(result.status).json({ error: result.error });

    const sizesNote =
      meta.sizes.length > 0
        ? `Found ${meta.sizes.length} size option(s) on the page.`
        : "No sizes detected on page — recommendation uses standard chart.";

    res.json({
      source: "external",
      method,
      url: meta.sourceUrl,
      external: {
        title: meta.name,
        imageUrl: meta.imageUrl,
        sizes: meta.sizes,
        vendor: publicBrandName(meta.vendor),
        sourceUrl: meta.sourceUrl,
        garmentCategory: meta.garmentCategory,
      },
      ...result,
      note: `${sizesNote} Sized with FitCheck streetwear charts — double-check on the brand site.`,
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({
      error:
        err.message ||
        "Could not read that link. Try the full product page URL from the store.",
    });
  }
});

export default router;
