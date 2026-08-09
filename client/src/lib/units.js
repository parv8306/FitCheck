/** Length conversions — API stores cm; UI shows inches. */
export const CM_PER_INCH = 2.54;

export function cmToInches(cm, digits = 1) {
  if (cm == null || Number.isNaN(Number(cm))) return null;
  const n = Number(cm) / CM_PER_INCH;
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

export function inchesToCm(inches, digits = 1) {
  if (inches == null || Number.isNaN(Number(inches))) return null;
  const n = Number(inches) * CM_PER_INCH;
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

export function formatInches(cm, digits = 1) {
  const inches = cmToInches(cm, digits);
  if (inches == null) return "—";
  return `${inches} in`;
}

export function formatInchesRange(minCm, maxCm, digits = 1) {
  const min = cmToInches(minCm, digits);
  const max = cmToInches(maxCm, digits);
  if (min == null || max == null) return "—";
  return `${min}–${max} in`;
}

export function formatCm(cm, digits = 1) {
  if (cm == null || Number.isNaN(Number(cm))) return "—";
  const factor = 10 ** digits;
  const n = Math.round(Number(cm) * factor) / factor;
  return `${n} cm`;
}

export function formatCmRange(minCm, maxCm, digits = 1) {
  if (minCm == null || maxCm == null) return "—";
  const factor = 10 ** digits;
  const min = Math.round(Number(minCm) * factor) / factor;
  const max = Math.round(Number(maxCm) * factor) / factor;
  return `${min}–${max} cm`;
}

/** Format a body/chart measurement for display. mode: inches | cm | both */
export function formatLength(cm, mode = "inches", digits = 1) {
  if (cm == null || Number.isNaN(Number(cm))) return "—";
  if (mode === "cm") return formatCm(cm, digits);
  if (mode === "both") return `${formatInches(cm, digits)} (${formatCm(cm, digits)})`;
  return formatInches(cm, digits);
}

export function formatLengthRange(minCm, maxCm, mode = "inches", digits = 1) {
  if (minCm == null || maxCm == null) return "—";
  if (mode === "cm") return formatCmRange(minCm, maxCm, digits);
  if (mode === "both") {
    return `${formatInchesRange(minCm, maxCm, digits)} (${formatCmRange(minCm, maxCm, digits)})`;
  }
  return formatInchesRange(minCm, maxCm, digits);
}
