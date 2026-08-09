/**
 * Scrape Bonkers catalog and import into PostgreSQL.
 * Usage: npm run catalog:sync (from server/)
 *
 * Set SKIP_SCRAPE=1 to import existing data/bonkers-products.json only.
 */
import { execFileSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const serverRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function run(script) {
  execFileSync("node", [path.join(serverRoot, script)], {
    cwd: serverRoot,
    stdio: "inherit",
    env: process.env,
  });
}

if (!process.env.SKIP_SCRAPE) {
  console.log("Scraping Bonkers Corner…");
  run("scripts/scrape-bonkers.js");
}

console.log("Importing products…");
run("scripts/import-bonkers.js");

console.log("Catalog sync complete.");
