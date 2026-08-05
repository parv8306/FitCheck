import { publicBrandName } from "./public-brand.js";
import { filterSizeLabelsForCategory } from "./fit-scoring.js";

function parseJsonArray(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
}

function sanitizeCopy(text) {
  if (!text) return text;
  return text
    .replace(/Bonkers\s*Corner/gi, "FitCheck")
    .replace(/\bBonkers\b/gi, "FitCheck")
    .replace(/bonkerscorner\.com/gi, "");
}

/** Attach parsed images/sizes arrays for API responses. */
export function formatProduct(product) {
  if (!product) return product;

  const fromJson = parseJsonArray(product.imagesJson);
  const images = [...fromJson];
  if (product.imageUrl) {
    if (!images.includes(product.imageUrl)) {
      images.unshift(product.imageUrl);
    }
  }

  const sizes = filterSizeLabelsForCategory(
    parseJsonArray(product.sizesJson),
    product.garmentCategory
  );

  const brand = product.brand
    ? { ...product.brand, name: publicBrandName(product.brand.name) }
    : product.brand;

  return {
    ...product,
    brand,
    overview: sanitizeCopy(product.overview),
    description: sanitizeCopy(product.description),
    images,
    sizes,
  };
}

export function formatProducts(products) {
  return products.map(formatProduct);
}
