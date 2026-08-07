/** Length conversions — store cm in DB, display inches in UI. */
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
