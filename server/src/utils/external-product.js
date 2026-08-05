/**
 * Resolve product metadata from any public product page URL.
 * Shopify JSON → JSON-LD → HTML heuristics.
 */
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

const LETTER_SIZES = new Set([
  "XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL", "4XL",
  "SMALL", "MEDIUM", "LARGE", "X-LARGE", "XX-LARGE",
]);

const SIZE_SKIP = new Set([
  "default", "title", "select", "choose", "size", "color", "colour",
  "select size", "pick size", "one size", "os", "free size",
]);

const COLOR_WORDS = /^(black|white|red|blue|green|navy|grey|gray|pink|beige|brown|cream|olive|maroon|yellow|orange|purple|teal)$/i;

export function mapGarment(productType, title, tags) {
  const blob = `${productType} ${title} ${(tags || []).join(" ")}`.toLowerCase();
  if (/shoe|sneaker|slipper|footwear|sandal/.test(blob)) return "FOOTWEAR";
  if (/dress/.test(blob)) return "DRESS";
  if (/hoodie|jacket|bomber|parka|outerwear|sweatshirt|sweater|cardigan|coat/.test(blob)) return "OUTERWEAR";
  if (/pant|cargo|jogger|short|bottom|trouser|jean|sweatpant|skirt|legging/.test(blob)) return "BOTTOM";
  return "TOP";
}

export function normalizeUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  try {
    const withProto = trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
    const u = new URL(withProto);
    if (!["http:", "https:"].includes(u.protocol) || !u.hostname) return null;
    return {
      url: u.href.split("#")[0],
      origin: u.origin,
      hostname: u.hostname.replace(/^www\./i, ""),
      pathname: u.pathname,
    };
  } catch {
    return null;
  }
}

export function isBlockedHost(hostname) {
  const h = String(hostname || "").toLowerCase();
  if (!h || h === "localhost" || h.endsWith(".local")) return true;
  if (h === "127.0.0.1" || h === "0.0.0.0") return true;
  if (/^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  return false;
}

export function parseShopifyPath(pathname) {
  const productMatch = String(pathname || "").match(/\/products\/([^/]+)/i);
  const handle = productMatch?.[1]?.split(".")[0];
  if (!handle) return null;
  return { handle, normalizedUrl: null }; // origin set by caller
}

function decodeEntities(s) {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeSizeLabel(s) {
  const t = decodeEntities(s).trim();
  const upper = t.toUpperCase().replace(/\s+/g, "");
  if (upper === "SMALL") return "S";
  if (upper === "MEDIUM") return "M";
  if (upper === "LARGE") return "L";
  if (upper === "XLARGE" || upper === "X-LARGE") return "XL";
  if (upper === "XXLARGE" || upper === "XX-LARGE" || upper === "2XL") return "XXL";
  return t;
}

export function isValidSizeLabel(s) {
  const raw = decodeEntities(s).trim();
  if (!raw || raw.length > 14) return false;
  const lower = raw.toLowerCase();
  if (SIZE_SKIP.has(lower)) return false;
  if (COLOR_WORDS.test(raw)) return false;
  if (/^\$|₹|€|£/.test(raw)) return false;

  const upper = raw.toUpperCase().replace(/\s+/g, "");
  if (LETTER_SIZES.has(upper) || LETTER_SIZES.has(raw.toUpperCase())) return true;
  if (/^(UK|EU|US)\s?\d{1,2}(\.\d)?$/i.test(raw)) return true;
  if (/^W\d{2}(\s*L\d{2})?$/i.test(raw)) return true;
  if (/^\d{1,2}$/.test(raw)) return true;
  if (/^\d{2}$/.test(raw) && Number(raw) >= 24 && Number(raw) <= 44) return true;
  if (/^\d{2}\.\d$/.test(raw)) return true;
  return false;
}

export function collectSizes(candidates) {
  const out = new Set();
  for (const c of candidates) {
    const parts = String(c).split(/[,|/]/);
    for (const part of parts) {
      const label = normalizeSizeLabel(part);
      if (isValidSizeLabel(label)) out.add(label);
    }
  }
  return [...out];
}

async function fetchHtml(url) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-IN,en;q=0.9",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(18000),
  });
  if (!res.ok) throw new Error(`Could not open page (${res.status})`);
  const html = await res.text();
  if (!html || html.length < 200) throw new Error("Empty page response");
  return html;
}

function metaContent(html, prop) {
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${prop}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${prop}["']`, "i"),
    new RegExp(`<meta[^>]+name=["']${prop}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${prop}["']`, "i"),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeEntities(m[1]);
  }
  return null;
}

function extractJsonLdProducts(html) {
  const products = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1]);
      const walk = (node) => {
        if (!node) return;
        if (Array.isArray(node)) {
          node.forEach(walk);
          return;
        }
        if (node["@graph"]) walk(node["@graph"]);
        const type = node["@type"];
        const types = Array.isArray(type) ? type : [type];
        if (types.some((t) => String(t).toLowerCase() === "product")) {
          products.push(node);
        }
      };
      walk(data);
    } catch {
      /* ignore invalid JSON-LD */
    }
  }
  return products;
}

function imageFromLd(img) {
  if (!img) return null;
  if (typeof img === "string") return img;
  if (Array.isArray(img)) return imageFromLd(img[0]);
  if (img.url) return img.url;
  if (img.contentUrl) return img.contentUrl;
  return null;
}

function sizesFromLdProduct(p) {
  const sizes = [];
  const variants = p.hasVariant || p.variants;
  if (Array.isArray(variants)) {
    for (const v of variants) {
      if (v.size) sizes.push(v.size);
      if (v.name && /size/i.test(v.name)) sizes.push(v.name);
      const props = v.additionalProperty || v.additionalProperties;
      if (Array.isArray(props)) {
        for (const pr of props) {
          if (/size/i.test(pr.name || "")) sizes.push(pr.value);
        }
      }
    }
  }
  const offers = p.offers;
  const offerList = Array.isArray(offers) ? offers : offers ? [offers] : [];
  for (const o of offerList) {
    if (o.name && /^(XXS|XS|S|M|L|XL)/i.test(o.name)) sizes.push(o.name);
    if (o.sku && isValidSizeLabel(o.sku)) sizes.push(o.sku);
  }
  if (p.size) sizes.push(p.size);
  return sizes;
}

function extractSizesFromHtml(html) {
  const candidates = [];

  // Shopify variant JSON fragments
  for (const m of html.matchAll(/"option1"\s*:\s*"([^"\\]+)"/g)) candidates.push(m[1]);
  for (const m of html.matchAll(/"public_title"\s*:\s*"([^"\\]+)"/g)) candidates.push(m[1]);
  for (const m of html.matchAll(/"title"\s*:\s*"([^"\\]{1,12})"/g)) {
    if (isValidSizeLabel(m[1])) candidates.push(m[1]);
  }

  // Size <select> blocks
  const selects = html.match(/<select[^>]*(size|Size|SIZE)[^>]*>[\s\S]*?<\/select>/gi) || [];
  for (const block of selects) {
    for (const m of block.matchAll(/<option[^>]*value=["']([^"']*)["'][^>]*>([^<]*)</gi)) {
      if (m[1]) candidates.push(m[1]);
      if (m[2]) candidates.push(m[2]);
    }
  }

  // Radio / button swatches
  for (const m of html.matchAll(/data-(?:size|size-value|variation-value)=["']([^"']+)["']/gi)) {
    candidates.push(m[1]);
  }
  for (const m of html.matchAll(/aria-label=["']([^"']*size[^"']*)["']/gi)) {
    const part = m[1].replace(/size\s*:?\s*/i, "").trim();
    if (part) candidates.push(part);
  }

  // WooCommerce variations JSON (escaped)
  const wc = html.match(/data-product_variations=["']([^"']+)["']/i);
  if (wc) {
    try {
      const decoded = wc[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
      const vars = JSON.parse(decoded);
      if (Array.isArray(vars)) {
        for (const v of vars) {
          if (v.attributes) {
            for (const val of Object.values(v.attributes)) {
              if (val) candidates.push(String(val));
            }
          }
          if (v.display_price) candidates.push(v.attributes?.attribute_pa_size);
        }
      }
    } catch {
      /* ignore */
    }
  }

  // Visible size list patterns (e.g. "S M L XL" in data attributes)
  for (const m of html.matchAll(/class=["'][^"']*size[^"']*["'][^>]*>([^<]{1,10})</gi)) {
    candidates.push(m[1]);
  }

  return collectSizes(candidates);
}

function parseHtmlProduct(html, norm) {
  const ldProducts = extractJsonLdProducts(html);
  const ld = ldProducts[0];

  const title =
    ld?.name ||
    metaContent(html, "og:title") ||
    metaContent(html, "twitter:title") ||
    decodeEntities(html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || "").split("|")[0].trim();

  const imageUrl =
    imageFromLd(ld?.image) ||
    metaContent(html, "og:image") ||
    metaContent(html, "twitter:image");

  const description =
    ld?.description ||
    metaContent(html, "og:description") ||
    metaContent(html, "description") ||
    "";

  const brand =
    (typeof ld?.brand === "object" ? ld.brand?.name : ld?.brand) ||
    metaContent(html, "og:site_name") ||
    norm.hostname;

  let sizes = collectSizes(sizesFromLdProduct(ld || {}));
  sizes = [...new Set([...sizes, ...extractSizesFromHtml(html)])];

  const garmentCategory = mapGarment("", title, [description]);

  return {
    externalId: ld?.sku || ld?.productID || null,
    handle: null,
    name: title || "Product",
    vendor: brand,
    productType: ld?.category || "Apparel",
    garmentCategory,
    imageUrl,
    sizes,
    sourceUrl: norm.url,
    tags: [],
    description: description.slice(0, 2000),
  };
}

export async function fetchShopifyProduct(origin, handle, normalizedUrl) {
  const jsonUrl = `${origin}/products/${handle}.json`;
  const res = await fetch(jsonUrl, {
    headers: {
      "User-Agent": UA,
      Accept: "application/json",
      Referer: origin,
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Shopify API ${res.status}`);
  const data = await res.json();
  const p = data.product;
  if (!p) throw new Error("Invalid Shopify response");

  const tags = Array.isArray(p.tags)
    ? p.tags
    : String(p.tags || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

  const sizes = collectSizes(
    (p.variants || []).map((v) => v.option1 || v.public_title || v.title)
  );

  return {
    externalId: String(p.id),
    handle: p.handle,
    name: p.title,
    vendor: p.vendor || origin,
    productType: p.product_type || "Apparel",
    garmentCategory: mapGarment(p.product_type, p.title, tags),
    imageUrl: p.images?.[0]?.src || p.image?.src || null,
    sizes,
    sourceUrl: normalizedUrl,
    tags,
    description: "",
  };
}

/** Legacy helper */
export function parseProductUrl(raw) {
  const norm = normalizeUrl(raw);
  if (!norm) return null;
  const shop = parseShopifyPath(norm.pathname);
  if (!shop) return null;
  return {
    origin: norm.origin,
    handle: shop.handle,
    normalizedUrl: `${norm.origin}/products/${shop.handle}`,
    hostname: norm.hostname,
  };
}

export async function resolveAnyProduct(rawUrl) {
  const norm = normalizeUrl(rawUrl);
  if (!norm) throw new Error("Paste a valid product page link");
  if (isBlockedHost(norm.hostname)) throw new Error("That URL cannot be checked");

  const shopPath = parseShopifyPath(norm.pathname);
  if (shopPath) {
    const normalizedUrl = `${norm.origin}/products/${shopPath.handle}`;
    try {
      const meta = await fetchShopifyProduct(norm.origin, shopPath.handle, normalizedUrl);
      return { meta, method: "shopify", norm: { ...norm, url: normalizedUrl } };
    } catch {
      /* fall through to HTML on same URL */
    }
  }

  const html = await fetchHtml(norm.url);
  const meta = parseHtmlProduct(html, norm);

  if (!meta.name || meta.name.length < 2) {
    throw new Error("Could not read product info from this page");
  }

  return { meta, method: "html", norm };
}

/** @deprecated use resolveAnyProduct */
export async function resolveExternalProduct(url) {
  const { meta, norm, method } = await resolveAnyProduct(url);
  const parsed = parseProductUrl(url) || {
    origin: norm.origin,
    handle: meta.handle,
    normalizedUrl: meta.sourceUrl,
    hostname: norm.hostname,
  };
  return { parsed, meta, method };
}
