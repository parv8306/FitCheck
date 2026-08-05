/**
 * Fill remaining Bonkers products via collection feeds + missing handles.
 * Resumes from data/bonkers-products.json
 *
 * Usage: node scripts/scrape-bonkers-fill.js
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "data");
const OUT = path.join(DATA, "bonkers-products.json");
const HANDLES = path.join(DATA, "bc-handles.txt");
const PROGRESS = path.join(DATA, "bc-scrape-progress.json");
const BASE = "https://www.bonkerscorner.com";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
const PAGE_DELAY = Number(process.env.BC_PAGE_DELAY || 3500);
const HANDLE_DELAY = Number(process.env.BC_HANDLE_DELAY || 900);

// Common Bonkers collection handles (streetwear store)
const COLLECTIONS = [
  "all",
  "men",
  "women",
  "new-arrivals",
  "bestsellers",
  "t-shirts",
  "oversized-tshirts",
  "hoodies",
  "cargos",
  "pants",
  "shorts",
  "jackets",
  "shirts",
  "co-ords",
  "accessories",
  "sale",
  "winterwear",
  "bottomwear",
  "topwear",
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchText(url, attempt = 1) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "application/json",
      Referer: `${BASE}/`,
    },
  });
  const text = await res.text();
  if (res.status === 429 || text.includes("local_rate_limited")) {
    const wait = Math.min(180000, 8000 * attempt);
    console.warn(`rate limited — wait ${wait}ms (#${attempt})`);
    await sleep(wait);
    if (attempt < 15) return fetchText(url, attempt + 1);
    throw new Error("rate limited out");
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return text;
}

function stripHtml(html) {
  return (html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function mapGarment(productType, title, tags) {
  const blob = `${productType} ${title} ${(tags || []).join(" ")}`.toLowerCase();
  if (/shoe|sneaker|slipper|footwear/.test(blob)) return "FOOTWEAR";
  if (/dress/.test(blob)) return "DRESS";
  if (/hoodie|jacket|bomber|parka|outerwear|sweatshirt/.test(blob)) return "OUTERWEAR";
  if (/pant|cargo|jogger|short|bottom|trouser|jean|sweatpant|skirt/.test(blob)) return "BOTTOM";
  return "TOP";
}

function mapGender(tags, title, productType) {
  const blob = `${(tags || []).join(" ")} ${title} ${productType}`.toLowerCase();
  if (/\bwomen\b|\bwomens\b|\bladies\b|\bgirls\b/.test(blob)) return "women";
  if (/\bmen\b|\bmens\b|\bboys\b/.test(blob)) return "men";
  return "men";
}

function normalizeProduct(raw) {
  const p = raw.product || raw;
  const variants = p.variants || [];
  const sizes = [
    ...new Set(
      variants
        .map((v) => v.option1 || v.title)
        .filter((s) => s && String(s).toLowerCase() !== "default title")
    ),
  ];
  const prices = variants.map((v) => Number(v.price)).filter((n) => !Number.isNaN(n));
  const compareAts = variants
    .map((v) => (v.compare_at_price ? Number(v.compare_at_price) : null))
    .filter(Boolean);
  const img =
    p.images?.[0]?.src ||
    p.image?.src ||
    "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800";
  const body = stripHtml(p.body_html || "");
  const tags = Array.isArray(p.tags)
    ? p.tags
    : String(p.tags || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
  const overview =
    body
      .split(/\n+/)
      .map((l) => l.trim())
      .find((l) => l.length > 40 && !/^product details/i.test(l)) ||
    body.slice(0, 280) ||
    `${p.title} from Bonkers Corner.`;

  return {
    externalId: String(p.id),
    handle: p.handle,
    name: p.title,
    slug: `bc-${p.handle}`.slice(0, 180),
    description: body || null,
    overview,
    price: prices.length ? Math.min(...prices) : 0,
    compareAt: compareAts.length ? Math.max(...compareAts) : null,
    imageUrl: img,
    images: (p.images || []).map((i) => i.src).filter(Boolean).slice(0, 8),
    gender: mapGender(tags, p.title, p.product_type),
    garmentCategory: mapGarment(p.product_type, p.title, tags),
    productType: p.product_type || "Apparel",
    vendor: p.vendor || "Bonkers Corner",
    tags,
    sizes,
    fabric: (() => {
      const m = body.match(/Composition:\s*([^\n]+)/i);
      return m ? m[1].trim() : null;
    })(),
    sourceUrl: `${BASE}/products/${p.handle}`,
    available: variants.some((v) => v.available !== false),
  };
}

function loadDone() {
  const done = new Map();
  if (fs.existsSync(OUT)) {
    for (const p of JSON.parse(fs.readFileSync(OUT, "utf8"))) {
      if (p?.handle) done.set(p.handle, p);
    }
  }
  return done;
}

function save(done) {
  fs.writeFileSync(OUT, JSON.stringify([...done.values()], null, 2));
}

async function scrapeCollection(done, handle) {
  let page = 1;
  let added = 0;
  while (page <= 20) {
    const url = `${BASE}/collections/${handle}/products.json?limit=250&page=${page}`;
    const text = await fetchText(url);
    if (text == null) {
      console.log(`collection ${handle}: 404`);
      return added;
    }
    let products = [];
    try {
      products = JSON.parse(text).products || [];
    } catch {
      break;
    }
    if (!products.length) break;
    for (const raw of products) {
      const norm = normalizeProduct(raw);
      if (!done.has(norm.handle)) {
        done.set(norm.handle, norm);
        added++;
      } else {
        done.set(norm.handle, norm); // refresh
      }
    }
    console.log(`collection ${handle} p${page}: batch=${products.length} total=${done.size}`);
    page++;
    await sleep(PAGE_DELAY);
  }
  return added;
}

async function scrapeMissingHandles(done) {
  if (!fs.existsSync(HANDLES)) return;
  const handles = fs
    .readFileSync(HANDLES, "utf8")
    .split(/\n/)
    .map((h) => h.trim())
    .filter(Boolean);
  const missing = handles.filter((h) => !done.has(h));
  console.log(`per-handle fill: ${missing.length} missing`);
  let fail = 0;
  for (let i = 0; i < missing.length; i++) {
    const handle = missing[i];
    try {
      const text = await fetchText(`${BASE}/products/${handle}.json`);
      if (!text) {
        fail++;
        continue;
      }
      done.set(handle, normalizeProduct(JSON.parse(text)));
      if ((i + 1) % 25 === 0) {
        save(done);
        console.log(`handles ${i + 1}/${missing.length} total=${done.size}`);
      }
    } catch (e) {
      fail++;
      console.warn(`fail ${handle}: ${e.message}`);
    }
    try {
      fs.writeFileSync(
        PROGRESS,
        JSON.stringify({
          mode: "fill-handle",
          i,
          missing: missing.length,
          total: done.size,
          fail,
          at: new Date().toISOString(),
        })
      );
    } catch {
      /* ignore */
    }
    await sleep(HANDLE_DELAY);
  }
}

async function main() {
  fs.mkdirSync(DATA, { recursive: true });
  const done = loadDone();
  console.log(`resume ${done.size}`);

  for (const col of COLLECTIONS) {
    try {
      await scrapeCollection(done, col);
      save(done);
    } catch (e) {
      console.warn(`collection ${col} error: ${e.message}`);
    }
  }

  console.log(`after collections: ${done.size}`);
  save(done);

  if (process.env.BC_SKIP_HANDLES !== "1") {
    await scrapeMissingHandles(done);
    save(done);
  }

  console.log(`DONE written=${done.size} → ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
