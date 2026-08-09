import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const serverRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const INDEX_PATH = path.join(serverRoot, "data/rag-index.json");

export function productSearchText(product) {
  return [
    product.name,
    product.gender,
    product.garmentCategory,
    product.fabric,
    product.badge,
    product.brand?.name,
    product.category?.name,
    product.category?.slug,
    String(product.description || "").slice(0, 800),
    String(product.overview || "").slice(0, 400),
  ]
    .filter(Boolean)
    .join(" ");
}

export function readIndexFile() {
  if (!fs.existsSync(INDEX_PATH)) return null;
  try {
    const raw = fs.readFileSync(INDEX_PATH, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeIndexFile(index) {
  fs.mkdirSync(path.dirname(INDEX_PATH), { recursive: true });
  fs.writeFileSync(INDEX_PATH, JSON.stringify(index));
  return INDEX_PATH;
}

export function getIndexPath() {
  return INDEX_PATH;
}
