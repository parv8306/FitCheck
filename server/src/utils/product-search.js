/**
 * Product search — match high-signal fields only (not long description copy).
 */
import { parseNaturalSearchQuery } from "./search-query.js";

export function parseSearchTokens(query) {
  return parseNaturalSearchQuery(query).terms;
}

export function buildProductSearchWhere(query) {
  const { terms } = parseNaturalSearchQuery(query);
  if (!terms.length) return null;

  return terms.map((term) => ({
    OR: [
      { name: { contains: term, mode: "insensitive" } },
      { slug: { contains: term, mode: "insensitive" } },
      { fabric: { contains: term, mode: "insensitive" } },
      { brand: { name: { contains: term, mode: "insensitive" } } },
      { category: { name: { contains: term, mode: "insensitive" } } },
      { category: { slug: { contains: term, mode: "insensitive" } } },
    ],
  }));
}

export function productMatchesSearch(product, query) {
  const { terms } = parseNaturalSearchQuery(query);
  if (!terms.length) return true;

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

  return terms.every((term) => haystack.includes(term.toLowerCase()));
}
