/**
 * Scrape Kwabey.com catalog via their products_listing_2 AJAX + PDP pages.
 *
 * Usage: node scripts/scrape-kwabey.js
 * Output: data/kwabey-products.json
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "data");
const OUT = path.join(DATA, "kwabey-products.json");
const PROGRESS = path.join(DATA, "kwabey-scrape-progress.json");
const BASE = "https://kwabey.com";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

const PAGE_DELAY = Number(process.env.KW_PAGE_DELAY || 800);
const PDP_DELAY = Number(process.env.KW_PDP_DELAY || 450);
const MAX_PRODUCTS = Number(process.env.KW_MAX || 0) || Infinity;

const CATEGORIES = [
  { gender: "men", slug: "t-shirts", name: "T-Shirts", garment: "TOP" },
  { gender: "men", slug: "oversized-t-shirts", name: "Oversized T-Shirts", garment: "TOP" },
  { gender: "men", slug: "boxy-fit-oversized-t-shirts", name: "Boxy Oversized Tees", garment: "TOP" },
  { gender: "men", slug: "boxy-fit-full-sleeve-t-shirts", name: "Boxy Full Sleeve", garment: "TOP" },
  { gender: "men", slug: "designer-t-shirts", name: "Designer T-Shirts", garment: "TOP" },
  { gender: "men", slug: "shirts", name: "Shirts", garment: "TOP" },
  { gender: "men", slug: "joggers", name: "Joggers", garment: "BOTTOM" },
  { gender: "men", slug: "cargo-joggers", name: "Cargo Joggers", garment: "BOTTOM" },
  { gender: "men", slug: "printed-joggers", name: "Printed Joggers", garment: "BOTTOM" },
  { gender: "men", slug: "jeans", name: "Jeans", garment: "BOTTOM" },
  { gender: "men", slug: "jackets", name: "Jackets", garment: "OUTERWEAR" },
  { gender: "men", slug: "sweatshirts", name: "Sweatshirts", garment: "OUTERWEAR" },
  { gender: "women", slug: "t-shirts", name: "T-Shirts", garment: "TOP" },
  { gender: "women", slug: "oversized-t-shirts", name: "Oversized T-Shirts", garment: "TOP" },
  { gender: "women", slug: "designer-t-shirts", name: "Designer T-Shirts", garment: "TOP" },
  { gender: "women", slug: "tops", name: "Tops", garment: "TOP" },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function stripHtml(html) {
  return (html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/₹/g, "₹")
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/\.html$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 160);
}

async function fetchText(url, opts = {}, attempt = 1) {
  const res = await fetch(url, {
    ...opts,
    headers: {
      "User-Agent": UA,
      Accept: opts.accept || "text/html,*/*",
      Referer: opts.referer || `${BASE}/`,
      "X-Requested-With": opts.ajax ? "XMLHttpRequest" : undefined,
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  if (res.status === 429 || /rate.?limit/i.test(text)) {
    const wait = Math.min(60000, 2000 * attempt);
    console.warn(`rate limit — wait ${wait}ms`);
    await sleep(wait);
    if (attempt < 8) return fetchText(url, opts, attempt + 1);
    throw new Error("rate limited out");
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return text;
}

async function warmCategory(gender, slug) {
  const url = `${BASE}/shop/category/${gender}/${slug}/`;
  await fetchText(url, { referer: `${BASE}/` });
  return url;
}

async function fetchListingPage(gender, slug, limitStart, referer) {
  const qs = new URLSearchParams({
    url_v1: "category",
    url_v2: gender,
    url_v3: slug,
    limit_start: String(limitStart),
  });
  return fetchText(`${BASE}/via_gt_ajax/products_listing_2/?${qs}`, {
    referer,
    ajax: true,
    accept: "*/*",
  });
}

function parseListing(html) {
  const urls = [...new Set(html.match(/https:\/\/kwabey\.com\/buy\/[^"'\\\s]+\.html/g) || [])];
  return urls;
}

function parseMoney(text) {
  const nums = [...String(text).matchAll(/₹\s*([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, "")));
  if (!nums.length) return { price: 0, compareAt: null };
  const price = Math.min(...nums);
  const compareAt = Math.max(...nums);
  return { price, compareAt: compareAt > price ? compareAt : null };
}

function parsePdp(html, url, meta) {
  const nameMatch = html.match(/product_detailing_name_heading[^>]*>([\s\S]*?)<\//i);
  const name = nameMatch
    ? stripHtml(nameMatch[1])
    : stripHtml((html.match(/<title>([^<]+)/i) || [, ""])[1].replace(/\s*-\s*kwabey\.com.*/i, ""));

  const priceBlock = html.match(/detailing_price_container[^>]*>([\s\S]*?)<div class="clearfix"/i);
  const { price, compareAt } = parseMoney(priceBlock ? stripHtml(priceBlock[1]) : html);

  const sizes = [
    ...new Set(
      (html.match(/product_detailing_size_selector_div[^>]*>\s*([A-Z0-9]{1,4})\s*</gi) || [])
        .map((m) => m.replace(/.*>([^<]+)<.*/, "$1").trim().toUpperCase())
        .filter((s) => /^(XXS|XS|S|M|L|XL|XXL|2XL|3XL|28|30|32|34|36|38)$/i.test(s))
    ),
  ];
  if (!sizes.length) {
    const fallback = [...html.matchAll(/>\s*(XS|S|M|L|XL|XXL|2XL|3XL)\s*</g)].map((m) => m[1]);
    sizes.push(...new Set(fallback));
  }

  const images = [
    ...new Set(
      (html.match(/https:\/\/kwabey\.com\/images\/[^"'\\\s]+/g) || []).filter(
        (u) => !/icon|cart|heart|payment|logo/i.test(u) && /\/\d+\.(jpg|jpeg|png|webp)/i.test(u)
      )
    ),
  ].slice(0, 8);

  // Prefer product-folder images matching slug
  const handle = url.split("/buy/")[1]?.replace(/\.html.*/, "") || "";
  images.sort((a, b) => {
    const as = a.includes(handle) ? 0 : 1;
    const bs = b.includes(handle) ? 0 : 1;
    return as - bs;
  });

  const charts = [...html.matchAll(/view_sizechart\([^,]+,\s*'([^']+)'\)/g)].map((m) => m[1]);
  const sizeChartImage = charts.length
    ? `${BASE}/shared/img/kwabey/sizecharts/${charts.find((c) => /cms/i.test(c)) || charts[0]}`
    : null;

  const extMatch = html.match(/try_to_add_to_cart\(\s*this\s*,\s*'(\d+)'\s*\)/);
  const externalId = extMatch?.[1] || null;

  const country = (html.match(/Country Of Origin\s*:\s*([^<\n]+)/i) || [])[1]?.trim();
  const commodity = (html.match(/Commodity\s*:\s*([^<\n]+)/i) || [])[1]?.trim();

  const overview =
    `${name} from Kwabey.` +
    (meta?.name ? ` Category: ${meta.name}.` : "") +
    (commodity ? ` ${commodity}.` : "");

  const descriptionParts = [
    overview,
    country ? `Country of origin: ${country}` : null,
    sizes.length ? `Available sizes: ${sizes.join(", ")}` : null,
    sizeChartImage ? `Size chart: ${sizeChartImage}` : null,
  ].filter(Boolean);

  return {
    externalId,
    handle,
    name: name || handle,
    slug: `kw-${slugify(handle)}`.slice(0, 180),
    description: descriptionParts.join("\n"),
    overview,
    price: price || 0,
    compareAt,
    imageUrl:
      images[0] ||
      "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800",
    images,
    gender: meta.gender,
    garmentCategory: meta.garment,
    productType: meta.name,
    categorySlug: meta.slug,
    categoryName: meta.name,
    vendor: "Kwabey",
    tags: [meta.gender, meta.slug, meta.name],
    sizes: sizes.length ? sizes : ["S", "M", "L", "XL"],
    sizeChartImage,
    fabric: null,
    sourceUrl: url,
    available: true,
  };
}

function loadDone() {
  const done = new Map();
  if (fs.existsSync(OUT)) {
    try {
      for (const p of JSON.parse(fs.readFileSync(OUT, "utf8"))) {
        if (p?.sourceUrl) done.set(p.sourceUrl, p);
        else if (p?.handle) done.set(`${BASE}/buy/${p.handle}.html`, p);
      }
    } catch {
      /* ignore */
    }
  }
  return done;
}

function save(done) {
  fs.writeFileSync(OUT, JSON.stringify([...done.values()], null, 2));
}

async function collectUrls() {
  const byUrl = new Map(); // url -> meta
  for (const cat of CATEGORIES) {
    console.log(`listing ${cat.gender}/${cat.slug}…`);
    let referer;
    try {
      referer = await warmCategory(cat.gender, cat.slug);
    } catch (e) {
      console.warn(`warm fail ${cat.slug}: ${e.message}`);
      continue;
    }
    await sleep(PAGE_DELAY);
    let start = 0;
    let empty = 0;
    while (empty < 2 && byUrl.size < MAX_PRODUCTS) {
      let html;
      try {
        html = await fetchListingPage(cat.gender, cat.slug, start, referer);
      } catch (e) {
        console.warn(`list fail ${cat.slug}@${start}: ${e.message}`);
        break;
      }
      const urls = parseListing(html);
      let added = 0;
      for (const url of urls) {
        if (!byUrl.has(url)) {
          byUrl.set(url, cat);
          added++;
        }
      }
      console.log(`  start=${start} got=${urls.length} new=${added} totalUrls=${byUrl.size}`);
      if (!urls.length || added === 0) empty++;
      else empty = 0;
      start += 25;
      await sleep(PAGE_DELAY);
      if (start > 2000) break;
    }
  }
  return byUrl;
}

async function main() {
  fs.mkdirSync(DATA, { recursive: true });
  const done = loadDone();
  console.log(`resume with ${done.size} products`);

  const urlMap = await collectUrls();
  console.log(`unique product URLs: ${urlMap.size}`);

  const entries = [...urlMap.entries()];
  let i = 0;
  for (const [url, meta] of entries) {
    if (done.size >= MAX_PRODUCTS) break;
    if (done.has(url)) {
      i++;
      continue;
    }
    try {
      const html = await fetchText(url, { referer: `${BASE}/shop/category/${meta.gender}/${meta.slug}/` });
      const product = parsePdp(html, url, meta);
      if (product.price > 0 && product.name) {
        done.set(url, product);
      }
    } catch (e) {
      console.warn(`pdp fail ${url}: ${e.message}`);
    }
    i++;
    if (i % 20 === 0) {
      save(done);
      fs.writeFileSync(
        PROGRESS,
        JSON.stringify({ i, total: entries.length, saved: done.size, at: new Date().toISOString() })
      );
      console.log(`saved ${done.size} / scanned ${i}/${entries.length}`);
    }
    await sleep(PDP_DELAY);
  }

  save(done);
  console.log(`DONE written=${done.size} → ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
