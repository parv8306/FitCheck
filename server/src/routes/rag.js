import { Router } from "express";
import { prisma } from "../config/db.js";
import { optionalAuth } from "../middleware/auth.js";
import {
  recommendSize,
  applyFitBias,
  toGarmentCategory,
  filterSizeChartEntries,
} from "../utils/fit-scoring.js";
import { publicBrandName } from "../utils/public-brand.js";
import { getRagStatus, ragSearch } from "../lib/rag/index.js";
import { parseNaturalSearchQuery } from "../utils/search-query.js";
import { chatAnswer, getLLMProvider, hasLLM } from "../lib/rag/llm.js";
import { productSearchText } from "../lib/rag/documents.js";

const router = Router();

const FIT_HINTS = {
  PERFECT: "This size aligns closely with your measurements.",
  GOOD: "This size should feel comfortable with a little room.",
  TIGHT: "This size may feel snug — consider sizing up.",
  LOOSE: "This size may feel roomy — consider sizing down.",
};

async function loadFitContext(userId, product) {
  const profile = await prisma.bodyProfile.findUnique({ where: { userId } });
  if (!profile) return null;

  const sizeChart = await prisma.sizeChart.findUnique({
    where: {
      brandId_category: {
        brandId: product.brandId,
        category: product.garmentCategory,
      },
    },
    include: { entries: { orderBy: { sortOrder: "asc" } } },
  });
  if (!sizeChart?.entries?.length) return null;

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

  let productSizes = [];
  if (product.sizesJson) {
    try {
      const parsed = JSON.parse(product.sizesJson);
      if (Array.isArray(parsed)) productSizes = parsed;
    } catch {
      /* ignore */
    }
  }
  if (productSizes.length) {
    const wanted = new Set(productSizes.map((s) => String(s).toUpperCase()));
    const filtered = chartEntries.filter((e) =>
      wanted.has(String(e.label).toUpperCase())
    );
    if (filtered.length) chartEntries = filtered;
  }

  const profileMeta = { heightCm: profile.heightCm, gender: profile.gender };
  const allSizes = recommendSize(adjusted, chartEntries, category, profileMeta);
  const recommended = allSizes[0] ?? null;

  return { measurements, recommended, allSizes, fitBias, category };
}

function formatDimSummary(sizeResult) {
  if (!sizeResult?.dimensions?.length) return "";
  return sizeResult.dimensions
    .map((d) => `${d.dimension}: ${d.label}`)
    .join(", ");
}

function templateAnswer(product, fit, question) {
  const brand = publicBrandName(product.brand?.name);
  const q = String(question || "").toLowerCase();
  const fabricLine = product.fabric ? `Fabric: ${product.fabric}.` : "";
  const productLine = `${product.name} (${brand}) — ${product.garmentCategory}.`;

  if (!fit?.recommended) {
    return [
      fabricLine,
      productLine,
      "Sign in and save your body measurements to get a personalized size recommendation for this item.",
    ]
      .filter(Boolean)
      .join(" ");
  }

  const rec = fit.recommended;
  const dimSummary = formatDimSummary(rec);
  const base = `For this item, size ${rec.sizeLabel} is your best match — ${rec.overallLabel.toLowerCase()} fit (${rec.overallScore}/100). ${FIT_HINTS[rec.overallLabel] || ""}`;
  const withDims = dimSummary ? `${base} By measurement: ${dimSummary}.` : base;

  if (/size up|bigger|larger|roomier|loose|baggy|relaxed|oversized/.test(q)) {
    const alt = fit.allSizes?.find(
      (s) => s.overallLabel === "LOOSE" || (s.overallLabel === "GOOD" && s.sizeLabel !== rec.sizeLabel)
    );
    if (alt && alt.sizeLabel !== rec.sizeLabel) {
      return `${withDims} If you want more room, try ${alt.sizeLabel} (${alt.overallLabel.toLowerCase()} fit).`;
    }
    return `${withDims} This size should already feel comfortable; size up only if you prefer an oversized look.`;
  }

  if (/size down|smaller|tighter|snug|slim|fitted/.test(q)) {
    const alt = fit.allSizes?.find(
      (s) => s.overallLabel === "TIGHT" || (s.overallLabel === "GOOD" && s.sizeLabel !== rec.sizeLabel)
    );
    if (alt && alt.sizeLabel !== rec.sizeLabel) {
      return `${withDims} For a slimmer fit, ${alt.sizeLabel} (${alt.overallLabel.toLowerCase()} fit) is worth trying.`;
    }
    return withDims;
  }

  if (/tight|small|snug/.test(q)) {
    const alt = fit.allSizes?.find((s) => s.overallLabel === "LOOSE");
    if (alt) {
      return `${withDims} If ${rec.sizeLabel} feels tight, ${alt.sizeLabel} should give more room.`;
    }
    return withDims;
  }

  if (/waist|chest|hip|shoulder|measure|body/.test(q)) {
    return dimSummary
      ? `${withDims}`
      : `${base} Your saved profile is matched against this brand's size chart for this category.`;
  }

  if (/fabric|material|stretch|cotton|wool|linen/.test(q) && product.fabric) {
    return `${fabricLine} ${withDims}`;
  }

  if (/true to size|usual size|normal size/.test(q)) {
    return `${withDims} This recommendation is based on your saved measurements, not generic sizing.`;
  }

  return withDims;
}

router.get("/status", (_req, res) => {
  res.json(getRagStatus());
});

router.get("/search", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    if (!q) return res.status(400).json({ error: "Query q is required" });

    const parsed = parseNaturalSearchQuery(q);
    const take = Math.min(48, Math.max(1, parseInt(String(req.query.take || "24"), 10) || 24));
    const gender = req.query.gender || parsed.gender;

    const hits = await ragSearch(parsed.cleanedQuery || q, { topK: take, gender });
    res.json({
      products: hits.map((h) => h.product),
      q,
      parsed: { terms: parsed.terms, gender: parsed.gender || gender || null },
      mode: getRagStatus().type || "tfidf",
      count: hits.length,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Semantic search failed" });
  }
});

router.post("/ask", optionalAuth, async (req, res) => {
  try {
    const question = String(req.body?.question || "").trim();
    const productId = req.body?.productId;

    if (!question) return res.status(400).json({ error: "question is required" });

    let product = null;
    if (productId) {
      product = await prisma.product.findUnique({
        where: { id: String(productId) },
        include: { brand: true, category: true },
      });
    }

    let related = [];
    if (product) {
      related = await ragSearch(`${product.name} ${product.garmentCategory}`, {
        topK: 3,
      });
    } else {
      related = await ragSearch(question, { topK: 3 });
    }

    let fit = null;
    if (product && req.user?.id) {
      fit = await loadFitContext(req.user.id, product);
    }

    if (!hasLLM()) {
      if (product) {
        return res.json({
          answer: templateAnswer(product, fit, question),
          mode: "template",
          productId: product.id,
        });
      }
      const names = related.map((h) => h.product.name).join(", ");
      return res.json({
        answer: names
          ? `Here are some matches from our catalog: ${names}. Open a product page for size advice after you save your fit profile.`
          : "Try searching the shop for a style name, color, or category.",
        mode: "template",
      });
    }

    const contextParts = [];
    if (product) {
      contextParts.push(
        `Product: ${product.name}`,
        `Brand: ${publicBrandName(product.brand?.name)}`,
        `Category: ${product.garmentCategory}`,
        `Gender: ${product.gender}`,
        `Fabric: ${product.fabric || "unknown"}`,
        `Details: ${productSearchText(product).slice(0, 1200)}`
      );
      if (fit?.recommended) {
        contextParts.push(
          `Fit recommendation: size ${fit.recommended.sizeLabel}, ${fit.recommended.overallLabel} fit, score ${fit.recommended.overallScore}/100`,
          `Measurement breakdown for recommended size: ${formatDimSummary(fit.recommended) || "not available"}`,
          `Other sizes: ${fit.allSizes
            .slice(0, 8)
            .map((s) => `${s.sizeLabel}=${s.overallLabel}`)
            .join(", ")}`
        );
      } else {
        contextParts.push("User has no saved fit profile for personalized sizing.");
      }
    }
    if (related.length) {
      contextParts.push(
        `Related catalog items: ${related.map((h) => h.product.name).join("; ")}`
      );
    }

    const systemPrompt =
      "You are FitCheck, a friendly streetwear fit assistant on a product page. " +
      "Answer the user's question in natural language using the context provided. " +
      "Accept any wording — never ask the user to rephrase or use specific keywords. " +
      "Never invent sizes or measurements. If fit data is provided, your size advice must match it exactly. " +
      "Be concise (2-5 sentences). Use plain language.";

    const answer = await chatAnswer(
      systemPrompt,
      `Context:\n${contextParts.join("\n")}\n\nUser question: ${question}`
    );

    res.json({
      answer,
      mode: getLLMProvider() || "template",
      productId: product?.id || null,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not answer question" });
  }
});

export default router;
