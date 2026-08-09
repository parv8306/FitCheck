import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../src/index.js";

describe("GET /api/health", () => {
  it("returns structured health payload", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      service: "fitcheck-2.0",
      env: expect.any(String),
      uptimeSec: expect.any(Number),
      ts: expect.any(String),
    });
    expect(["ok", "error"]).toContain(res.body.db);
    expect(res.body.ok).toBe(res.body.db === "ok");
  });
});
