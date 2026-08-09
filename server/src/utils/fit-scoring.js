// Fit scoring engine — pure computation, no external APIs.

export const CATEGORY_WEIGHTS = {
  TOP: { chest: 0.45, shoulder: 0.35, waist: 0.2, hip: 0 },
  OUTERWEAR: { chest: 0.4, shoulder: 0.4, waist: 0.2, hip: 0 },
  DRESS: { chest: 0.3, waist: 0.3, hip: 0.3, shoulder: 0.1 },
  BOTTOM: { waist: 0.55, hip: 0.45, chest: 0, shoulder: 0 },
  FOOTWEAR: { chest: 0, waist: 0, hip: 0, shoulder: 0 },
};

export function toGarmentCategory(value) {
  const v = (value ?? "TOP").toUpperCase();
  if (["TOP", "TOPS", "SHIRTS", "TEES"].includes(v)) return "TOP";
  if (["BOTTOM", "BOTTOMS", "PANTS", "JEANS"].includes(v)) return "BOTTOM";
  if (["DRESS", "DRESSES"].includes(v)) return "DRESS";
  if (["OUTERWEAR", "JACKETS", "HOODIES"].includes(v)) return "OUTERWEAR";
  if (["FOOTWEAR", "SHOES"].includes(v)) return "FOOTWEAR";
  return "TOP";
}

/** Waist/inseam numeric labels for bottoms (e.g. 28, 30, 32). */
export function isNumericBottomSize(label) {
  const raw = String(label ?? "").trim();
  if (/^\d{2}$/.test(raw) && Number(raw) >= 24 && Number(raw) <= 44) return true;
  if (/^\d{2}\.\d$/.test(raw)) return true;
  return false;
}

/** Bottoms use numeric waist sizes only — drop S/M/L chart rows and combined labels. */
export function filterSizeChartEntries(entries, category) {
  const cat = toGarmentCategory(category);
  if (cat !== "BOTTOM") return entries;
  const numeric = entries.filter((e) => isNumericBottomSize(e.label));
  return numeric.length ? numeric : entries;
}

export function filterSizeLabelsForCategory(sizes, category) {
  const cat = toGarmentCategory(category);
  if (cat !== "BOTTOM" || !Array.isArray(sizes)) return sizes;
  const numeric = sizes.filter(isNumericBottomSize);
  return numeric.length ? numeric : ["28", "30", "32", "34", "36"];
}

function scoreDimension(dimension, userValue, min, max) {
  if (userValue == null || min == null || max == null) return null;
  const mid = (min + max) / 2;
  const halfRange = (max - min) / 2 || Math.max(mid * 0.05, 2);
  let deviationPct;
  if (userValue < min) deviationPct = ((userValue - min) / halfRange) * 100;
  else if (userValue > max) deviationPct = ((userValue - max) / halfRange) * 100;
  else deviationPct = ((userValue - mid) / halfRange) * 20;

  const abs = Math.abs(deviationPct);
  let label;
  if (abs <= 10) label = "PERFECT";
  else if (abs <= 25) label = "GOOD";
  else if (deviationPct < 0) label = "LOOSE";
  else label = "TIGHT";

  return { dimension, userValue, min, max, deviationPct, label };
}

function parseUkShoeSize(label) {
  const raw = String(label ?? "").trim();
  const match = raw.match(/UK\s*(\d{1,2}(?:\.\d)?)/i);
  if (match) return Number(match[1]);
  if (/^\d{1,2}(?:\.\d)?$/.test(raw)) {
    const n = Number(raw);
    if (n >= 3 && n <= 15) return n;
  }
  return null;
}

/** Rough UK shoe size from height — used when charts have labels only. */
export function estimateUkShoeSize(heightCm, gender = "neutral") {
  if (!heightCm) return 8;
  const male = gender === "male" || gender === "men";
  const female = gender === "female" || gender === "women";
  const base = male
    ? (heightCm - 130) / 6.5
    : female
      ? (heightCm - 125) / 6.3
      : (heightCm - 127.5) / 6.4;
  return Math.round(Math.max(4, Math.min(13, base)));
}

function scoreFootwearEntry(userUk, entry) {
  const uk = parseUkShoeSize(entry.label);
  if (uk == null) {
    return {
      sizeLabel: entry.label,
      sortOrder: entry.sortOrder ?? 0,
      overallLabel: "UNKNOWN",
      overallScore: 0,
      confidence: 0,
      dimensions: [],
    };
  }

  const diff = userUk - uk;
  const abs = Math.abs(diff);
  let overallLabel;
  let overallScore;
  if (abs === 0) {
    overallLabel = "PERFECT";
    overallScore = 100;
  } else if (abs === 1) {
    overallLabel = "GOOD";
    overallScore = 75;
  } else if (diff > 0) {
    overallLabel = "TIGHT";
    overallScore = 40;
  } else {
    overallLabel = "LOOSE";
    overallScore = 40;
  }

  const dimLabel =
    abs === 0 ? "PERFECT" : abs === 1 ? "GOOD" : diff > 0 ? "TIGHT" : "LOOSE";

  return {
    sizeLabel: entry.label,
    sortOrder: entry.sortOrder ?? 0,
    overallLabel,
    overallScore,
    confidence: 1,
    dimensions: [
      {
        dimension: "foot",
        userValue: userUk,
        min: uk,
        max: uk,
        deviationPct: diff * 50,
        label: dimLabel,
      },
    ],
  };
}

function labelToScore(label) {
  if (label === "PERFECT") return 100;
  if (label === "GOOD") return 75;
  if (label === "TIGHT" || label === "LOOSE") return 40;
  return 0;
}

function resolveOverallLabel(dimensions, weights, overallScore) {
  const weightedDims = dimensions.filter((d) => (weights[d.dimension] ?? 0) > 0);
  if (!weightedDims.length) return "UNKNOWN";

  if (overallScore >= 85) return "PERFECT";
  if (overallScore >= 65) return "GOOD";

  const tight = weightedDims.filter((d) => d.label === "TIGHT").length;
  const loose = weightedDims.filter((d) => d.label === "LOOSE").length;

  // Mixed fit (e.g. loose waist + tight hip on a larger size) should not read as overall tight.
  if (tight > 0 && loose > 0) return "GOOD";
  if (tight > 0) return "TIGHT";
  if (loose > 0) return "LOOSE";

  const net = weightedDims.reduce(
    (sum, d) => sum + d.deviationPct * (weights[d.dimension] ?? 0),
    0
  );
  return net < 0 ? "LOOSE" : "TIGHT";
}

export function scoreSizeEntry(user, entry, category) {
  const weights = CATEGORY_WEIGHTS[category] || CATEGORY_WEIGHTS.TOP;
  const dimensions = [
    scoreDimension("chest", user.chest, entry.chestMin, entry.chestMax),
    scoreDimension("waist", user.waist, entry.waistMin, entry.waistMax),
    scoreDimension("hip", user.hip, entry.hipMin, entry.hipMax),
    scoreDimension("shoulder", user.shoulder, entry.shoulderMin, entry.shoulderMax),
  ].filter(Boolean);

  let weightedScoreSum = 0;
  let weightSum = 0;
  for (const d of dimensions) {
    const w = weights[d.dimension] ?? 0;
    if (w <= 0) continue;
    weightedScoreSum += labelToScore(d.label) * w;
    weightSum += w;
  }

  const overallScore = weightSum > 0 ? Math.round(weightedScoreSum / weightSum) : 0;
  const confidence = weightSum > 0 ? Math.min(1, dimensions.length / 4) : 0;

  let overallLabel = "UNKNOWN";
  if (weightSum > 0) {
    overallLabel = resolveOverallLabel(dimensions, weights, overallScore);
  }

  return {
    sizeLabel: entry.label,
    sortOrder: entry.sortOrder ?? 0,
    overallLabel,
    overallScore,
    confidence,
    dimensions,
  };
}

export function recommendSize(user, sizeChart, category, profileMeta = {}) {
  const cat = toGarmentCategory(category);
  if (cat === "FOOTWEAR") {
    const userUk = estimateUkShoeSize(profileMeta.heightCm, profileMeta.gender);
    return sizeChart
      .map((entry) => scoreFootwearEntry(userUk, entry))
      .sort((a, b) => b.overallScore - a.overallScore || a.sortOrder - b.sortOrder);
  }
  return sizeChart
    .map((entry) => scoreSizeEntry(user, entry, category))
    .sort((a, b) => b.overallScore - a.overallScore || a.sortOrder - b.sortOrder);
}

/** Negative fitBias = brand runs small → size up (inflate user cm slightly). */
export function applyFitBias(user, fitBias = 0) {
  const delta = -fitBias * 4;
  const shift = (v) => (v == null ? v : Math.round((v + delta) * 10) / 10);
  return {
    chest: shift(user.chest),
    waist: shift(user.waist),
    hip: shift(user.hip),
    shoulder: shift(user.shoulder),
  };
}
