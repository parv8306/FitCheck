/**
 * Product search — match high-signal fields only (not long description copy).
 */
export function parseSearchTokens(query) {
  const raw = String(query || "").trim();
  if (!raw) return [];
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length === 1 && parts[0].length === 1) return parts;
  return parts.filter((t) => t.length >= 2);
}

export function buildProductSearchWhere(query) {
  const tokens = parseSearchTokens(query);
  if (!tokens.length) return null;

  return tokens.map((term) => ({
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
  const tokens = parseSearchTokens(query);
  if (!tokens.length) return true;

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
