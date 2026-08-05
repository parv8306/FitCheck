import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const serverRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../");
dotenv.config({ path: path.join(serverRoot, ".env") });

export function getGoogleClientId() {
  const id = process.env.GOOGLE_CLIENT_ID?.trim().replace(/^["']|["']$/g, "");
  return id || null;
}
