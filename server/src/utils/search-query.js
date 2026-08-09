/**
 * Parse natural-language shop queries: "cargo pants for men" → gender men + terms [cargo, pants]
 */
const STOP = new Set([
  "the", "and", "for", "with", "in", "on", "a", "an", "to", "of", "is", "your",
  "this", "that", "from", "our", "are", "was", "be", "or", "as", "at", "by",
  "i", "me", "my", "we", "need", "want", "looking", "find", "show", "get", "some",
  "any", "please", "buy", "wear", "outfit", "style", "clothes", "clothing",
]);

const MEN_RE = /\b(men'?s?|mans?|male|gents?|boys?)\b/i;
const WOMEN_RE = /\b(women'?s?|womans?|female|ladies|girls?)\b/i;

const MEN_TOKENS = new Set([
  "men", "mens", "man's", "men's", "man", "mans", "male", "males", "gents", "gent", "boy", "boys",
]);
const WOMEN_TOKENS = new Set([
  "women", "womens", "woman's", "women's", "woman", "womans", "female", "females", "lady", "ladies",
  "girl", "girls",
]);

function normalizeToken(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function isGenderToken(token) {
  const n = normalizeToken(token);
  return MEN_TOKENS.has(n) || WOMEN_TOKENS.has(n);
}

export function parseNaturalSearchQuery(query) {
  const raw = String(query || "").trim();
  if (!raw) {
    return { raw: "", terms: [], gender: null, cleanedQuery: "" };
  }

  let gender = null;
  if (WOMEN_RE.test(raw)) gender = "women";
  else if (MEN_RE.test(raw)) gender = "men";

  const parts = raw.split(/\s+/).filter(Boolean);
  const terms = parts
    .map((p) => p.replace(/[^a-z0-9'-]/gi, ""))
    .filter((t) => t.length >= 2)
    .filter((t) => !STOP.has(t.toLowerCase()))
    .filter((t) => !isGenderToken(t));

  if (parts.length === 1 && parts[0].length === 1 && !terms.length) {
    terms.push(parts[0]);
  }

  return {
    raw,
    terms,
    gender,
    cleanedQuery: terms.join(" "),
  };
}
