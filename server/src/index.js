import "./config/env.js";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.js";
import profileRoutes from "./routes/profile.js";
import catalogRoutes from "./routes/catalog.js";
import fitScoreRoutes from "./routes/fit-score.js";
import fitLinkRoutes from "./routes/fit-link.js";
import orderRoutes from "./routes/orders.js";
import wishlistRoutes from "./routes/wishlist.js";
import adminRoutes from "./routes/admin.js";
import ragRoutes from "./routes/rag.js";
import { initRagIndex } from "./lib/rag/index.js";

const app = express();
const PORT = Number(process.env.PORT) || 5001;

const allowedOrigins = (process.env.CLIENT_URL || "http://127.0.0.1:5173")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/$/, "");
      if (allowedOrigins.includes(normalized)) return callback(null, true);
      callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "fitcheck-2.0", db: "postgresql" });
});

app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api", catalogRoutes);
app.use("/api/fit-score", fitScoreRoutes);
app.use("/api/fit-link", fitLinkRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/rag", ragRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

app.listen(PORT, () => {
  const googleId = process.env.GOOGLE_CLIENT_ID?.trim();
  console.log(`FitCheck 2.0 API on http://127.0.0.1:${PORT}`);
  console.log(googleId ? "Google sign-in: configured" : "Google sign-in: missing GOOGLE_CLIENT_ID in server/.env");
  initRagIndex().catch((e) => console.error("[rag] init failed:", e));
});
