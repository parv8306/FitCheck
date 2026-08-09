import "./config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { validateEnv } from "./config/validateEnv.js";
import { prisma } from "./config/db.js";
import { logger } from "./lib/logger.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { generalLimiter, authLimiter, fitLinkLimiter } from "./middleware/rateLimit.js";
import authRoutes from "./routes/auth.js";
import profileRoutes from "./routes/profile.js";
import catalogRoutes from "./routes/catalog.js";
import fitScoreRoutes from "./routes/fit-score.js";
import fitLinkRoutes from "./routes/fit-link.js";
import orderRoutes from "./routes/orders.js";
import wishlistRoutes from "./routes/wishlist.js";
import adminRoutes from "./routes/admin.js";

validateEnv();

const app = express();
const PORT = Number(process.env.PORT) || 5001;
const startTime = Date.now();

const allowedOrigins = (process.env.CLIENT_URL || "http://127.0.0.1:5173")
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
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
app.use(express.json({ limit: "1mb" }));
app.use(requestLogger);
app.use("/api", generalLimiter);

app.get("/api/health", async (_req, res) => {
  let db = "ok";
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (e) {
    db = "error";
    logger.error("health_db_check_failed", { err: String(e) });
  }

  res.json({
    ok: db === "ok",
    service: "fitcheck-2.0",
    db,
    uptimeSec: Math.floor((Date.now() - startTime) / 1000),
    env: process.env.NODE_ENV || "development",
    ts: new Date().toISOString(),
  });
});

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/fit-link", fitLinkLimiter, fitLinkRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api", catalogRoutes);
app.use("/api/fit-score", fitScoreRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/admin", adminRoutes);

app.use((err, _req, res, _next) => {
  logger.error("unhandled_error", { err: String(err) });
  res.status(500).json({ error: "Server error" });
});

export { app };

if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    const googleId = process.env.GOOGLE_CLIENT_ID?.trim();
    logger.info("server_started", { port: PORT });
    if (!googleId) {
      logger.warn("google_signin_missing", { hint: "Set GOOGLE_CLIENT_ID in server/.env" });
    }
  });
}
