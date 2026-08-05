/**
 * Scrape Bonkers Corner via Shopify bulk products.json (paginated).
 * Falls back to per-handle .json if bulk fails.
 *
 * Usage:
 *   node scripts/scrape-bonkers.js
 *   BC_MAX=100 node scripts/scrape-bonkers.js   # limit for tests
 *
 * Output: data/bonkers-products.json
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "data");
const HANDLES = path.join(DATA, "bc-handles.txt");
const OUT = path.join(DATA, "bonkers-products.json");
const PROGRESS = path.join(DATA, "bc-scrape-progress.json");

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";
const BASE = "https://www.bonkerscorner.com";
const PAGE_DELAY_MS = Number(process.env.BC_PAGE_DELAY || 4000);
const HANDLE_DELAY_MS = Number(process.env.BC_HANDLE_DELAY || 1200);
const MAX = Number(process.env.BC_MAX || 0) || Infinity;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchText(url, attempt = 1) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "application/json,text/html;q=0.9,*/*;q=0.8",
      Referer: `${BASE}/`,
      "Accept-Language": "en-IN,en;q=0.9",
    },
  });
  const text = await res.text();
  if (res.status === 429 || text.includes("local_rate_limited")) {
    const wait = Math.min(120000, 5000 * attempt);
    console.warn(`rate limited — wait ${wait}ms (attempt ${attempt})`);
    await sleep(wait);
    if (attempt < 12) return fetchText(url, attempt + 1);
    throw new Error("rate limited out");
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return text;
}

function stripHtml(html) {
  return (html || "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function mapGarment(productType, title, tags) {
  const blob = `${productType} ${title} ${(tags || []).join(" ")}`.toLowerCase();
  if (/shoe|sneaker|slipper|footwear/.test(blob)) return "FOOTWEAR";
  if (/dress/.test(blob)) return "DRESS";
  if (/hoodie|jacket|bomber|parka|outerwear|sweatshirt|zip/.test(blob)) return "OUTERWEAR";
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
    try {
      for (const p of JSON.parse(fs.readFileSync(OUT, "utf8"))) {
        if (p?.handle) done.set(p.handle, p);
      }
    } catch {
      /* ignore */
    }
  }
  return done;
}

function saveDone(done) {
  fs.writeFileSync(OUT, JSON.stringify([...done.values()], null, 2));
}

async function scrapeBulk(done) {
  console.log("Trying bulk products.json pagination…");
  let page = 1;
  let emptyStreak = 0;
  while (done.size < MAX && emptyStreak < 2) {
    const url = `${BASE}/products.json?limit=250&page=${page}`;
    let text;
    try {
      text = await fetchText(url);
    } catch (e) {
      console.warn(`bulk page ${page} failed: ${e.message}`);
      return false;
    }
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      console.warn(`bulk page ${page}: bad JSON`);
      return false;
    }
    const products = json.products || [];
    if (!products.length) {
      emptyStreak++;
      page++;
      await sleep(PAGE_DELAY_MS);
      continue;
    }
    emptyStreak = 0;
    for (const raw of products) {
      const norm = normalizeProduct(raw);
      done.set(norm.handle, norm);
      if (done.size >= MAX) break;
    }
    saveDone(done);
    fs.writeFileSync(
      PROGRESS,
      JSON.stringify({
        mode: "bulk",
        page,
        count: done.size,
        at: new Date().toISOString(),
      })
    );
    console.log(`bulk page ${page}: +${products.length} → total ${done.size}`);
    page++;
    await sleep(PAGE_DELAY_MS);
  }
  return true;
}

async function scrapeHandles(done) {
  if (!fs.existsSync(HANDLES)) {
    console.warn("No bc-handles.txt — skip per-handle scrape");
    return;
  }
  const handles = fs
    .readFileSync(HANDLES, "utf8")
    .split(/\n/)
    .map((h) => h.trim())
    .filter(Boolean)
    .slice(0, MAX);

  console.log(`Per-handle scrape for missing among ${handles.length}…`);
  let ok = done.size;
  let fail = 0;
  for (let i = 0; i < handles.length; i++) {
    const handle = handles[i];
    if (done.has(handle)) continue;
    if (done.size >= MAX) break;
    try {
      const text = await fetchText(`${BASE}/products/${handle}.json`);
      const json = JSON.parse(text);
      done.set(handle, normalizeProduct(json));
      ok++;
      if (ok % 20 === 0) {
        saveDone(done);
        console.log(`saved ${done.size} products…`);
      }
    } catch (e) {
      fail++;
      console.warn(`fail ${handle}: ${e.message}`);
    }
    fs.writeFileSync(
      PROGRESS,
      JSON.stringify({
        mode: "handle",
        ok: done.size,
        fail,
        i,
        total: handles.length,
        at: new Date().toISOString(),
      })
    );
    await sleep(HANDLE_DELAY_MS);
  }
}

async function main() {
  fs.mkdirSync(DATA, { recursive: true });
  const done = loadDone();
  console.log(`resume with ${done.size} existing (max=${MAX})`);

  const bulkOk = await scrapeBulk(done);
  if (!bulkOk || done.size < Math.min(MAX, 50)) {
    console.log("Falling back / filling gaps via per-handle…");
    await scrapeHandles(done);
  } else if (fs.existsSync(HANDLES)) {
    // Fill any missing handles not in bulk feed (archived / filtered)
    const handles = fs
      .readFileSync(HANDLES, "utf8")
      .split(/\n/)
      .map((h) => h.trim())
      .filter(Boolean);
    const missing = handles.filter((h) => !done.has(h)).length;
    console.log(`bulk done; ${missing} sitemap handles not in feed (optional fill)`);
    if (missing > 0 && missing < 500 && process.env.BC_FILL_MISSING === "1") {
      await scrapeHandles(done);
    }
  }

  saveDone(done);
  console.log(`DONE written=${done.size} → ${OUT}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
