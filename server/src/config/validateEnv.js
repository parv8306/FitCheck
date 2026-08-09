export function validateEnv() {
  const isProd = process.env.NODE_ENV === "production";
  if (isProd && !process.env.JWT_SECRET?.trim()) {
    throw new Error("JWT_SECRET is required in production");
  }
  if (isProd && !process.env.DATABASE_URL?.trim()) {
    throw new Error("DATABASE_URL is required in production");
  }
}
