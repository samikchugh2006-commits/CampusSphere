const request = require("supertest");

describe("production CORS allowlist", () => {
  test("allows configured Vercel origins and omits CORS headers for other sites", async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousOrigins = process.env.FRONTEND_ORIGINS;
    process.env.NODE_ENV = "production";
    process.env.FRONTEND_ORIGINS = "https://campussphere.vercel.app,https://events.example.edu";
    let app;
    jest.isolateModules(() => { app = require("../app"); });

    try {
      const allowed = await request(app).get("/api/v1/health").set("Origin", "https://campussphere.vercel.app");
      const denied = await request(app).get("/api/v1/health").set("Origin", "https://untrusted.example");
      expect(allowed.headers["access-control-allow-origin"]).toBe("https://campussphere.vercel.app");
      expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
      if (previousOrigins === undefined) delete process.env.FRONTEND_ORIGINS;
      else process.env.FRONTEND_ORIGINS = previousOrigins;
    }
  });
});
