import { parseNaturalSearchQuery } from "./search-query";

/** Client-side guard — products must match all meaningful search terms. */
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
