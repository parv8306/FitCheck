/**
 * Production migrations for Neon + Render.
 * Prisma Migrate needs a direct DB connection (not PgBouncer pooler).
 * Pooled URLs cause P1002: timed out acquiring postgres advisory lock.
 */
import { execSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import "dotenv/config";

const serverRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function neonDirectUrl() {
  const direct = process.env.DIRECT_URL?.trim();
  if (direct) return direct;

  const pooled = process.env.DATABASE_URL?.trim();
  if (!pooled) return null;

  // ep-xxx-pooler.region.aws.neon.tech → ep-xxx.region.aws.neon.tech
  return pooled.replace(/-pooler(?=\.|$)/, "");
}

function withConnectTimeout(url) {
  if (!url || /connect_timeout=/i.test(url)) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}connect_timeout=30`;
}

const url = withConnectTimeout(neonDirectUrl());
if (!url) {
  console.error("DATABASE_URL is not set — cannot run migrations.");
  process.exit(1);
}

process.env.DATABASE_URL = url;
console.log("[migrate] Using direct Neon URL for prisma migrate deploy");

execSync("npx prisma migrate deploy", { stdio: "inherit", cwd: serverRoot });
