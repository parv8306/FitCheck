import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatINR(n) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}

/** Hide third-party supplier names in the UI. */
export function displayBrandName(name) {
  if (!name) return name;
  if (/bonkers\s*corner/i.test(name) || /^bonkers$/i.test(name.trim())) return "FitCheck";
  return name;
}

/** Strip supplier branding from product copy shown on-site. */
export function sanitizeProductCopy(text) {
  if (!text) return text;
  return text
    .replace(/Bonkers\s*Corner/gi, "FitCheck")
    .replace(/\bBonkers\b/gi, "FitCheck")
    .replace(/bonkerscorner\.com/gi, "");
}

/** Bottoms: numeric waist sizes only (28, 30, …). Other categories unchanged. */
export function isNumericBottomSize(label) {
  const raw = String(label ?? "").trim();
  if (/^\d{2}$/.test(raw) && Number(raw) >= 24 && Number(raw) <= 44) return true;
  if (/^\d{2}\.\d$/.test(raw)) return true;
  return false;
}

export function filterSizeLabelsForCategory(sizes, garmentCategory) {
  const cat = String(garmentCategory ?? "TOP").toUpperCase();
  if (cat !== "BOTTOM" || !Array.isArray(sizes)) return sizes;
  const numeric = sizes.filter(isNumericBottomSize);
  return numeric.length ? numeric : ["28", "30", "32", "34", "36"];
}

/** Client-side guard — only products whose name/category/brand match every search word. */
export function productMatchesSearch(product, query) {
  const raw = String(query || "").trim();
  if (!raw) return true;
  const parts = raw.split(/\s+/).filter(Boolean);
  const tokens =
    parts.length === 1 && parts[0].length === 1
      ? parts
      : parts.filter((t) => t.length >= 2);
  if (!tokens.length) return false;

  const haystack = [
    product.name,
    product.slug,
    product.fabric,
    product.brand?.name,
    product.category?.name,
    product.category?.slug,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return tokens.every((term) => haystack.includes(term.toLowerCase()));
}

/** Split text into segments for highlighting search terms in product titles. */
export function splitSearchHighlight(text, query) {
  const raw = String(text || "");
  const tokens = String(query || "")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 1);
  if (!tokens.length) return [{ text: raw, highlight: false }];

  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = raw.split(re).filter(Boolean);
  const lowerTokens = tokens.map((t) => t.toLowerCase());

  return parts.map((part) => ({
    text: part,
    highlight: lowerTokens.includes(part.toLowerCase()),
  }));
}
