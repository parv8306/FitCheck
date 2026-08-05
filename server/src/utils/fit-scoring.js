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
  const halfRange = (max - min) / 2 || 1;
  let deviationPct;
  if (userValue < min) deviationPct = ((userValue - min) / halfRange) * 100;
  else if (userValue > max) deviationPct = ((userValue - max) / halfRange) * 100;
  else deviationPct = ((userValue - mid) / halfRange) * 20;

  const abs = Math.abs(deviationPct);
  let label;
  if (abs <= 10) label = "PERFECT";
  else if (abs <= 25) label = "GOOD";
  // User smaller than garment → loose; user larger → tight
  else if (deviationPct < 0) label = "LOOSE";
  else label = "TIGHT";

  return { dimension, userValue, min, max, deviationPct, label };
}

function labelToScore(label) {
  if (label === "PERFECT") return 100;
  if (label === "GOOD") return 75;
  if (label === "TIGHT" || label === "LOOSE") return 40;
  return 0;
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
    if (overallScore >= 85) overallLabel = "PERFECT";
    else if (overallScore >= 65) overallLabel = "GOOD";
    else {
      const net = dimensions.reduce(
        (sum, d) => sum + d.deviationPct * (weights[d.dimension] ?? 0),
        0
      );
      overallLabel = net < 0 ? "LOOSE" : "TIGHT";
    }
  }

  return {
    sizeLabel: entry.label,
    overallLabel,
    overallScore,
    confidence,
    dimensions,
  };
}

export function recommendSize(user, sizeChart, category) {
  return sizeChart
    .map((entry) => scoreSizeEntry(user, entry, category))
    .sort((a, b) => b.overallScore - a.overallScore);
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
