const request = require("supertest");
const app = require("../app");

describe("health endpoints", () => {
  test("GET /api/v1/health returns a healthy API response", async () => {
    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: "CampusSphere API is running",
      data: { status: "ok" },
    });
  });

  test("keeps the original health endpoint available", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  test("allows the configured local frontend origin and omits CORS access for other origins", async () => {
    const allowed = await request(app).get("/api/v1/health").set("Origin", "http://localhost:5173");
    const blocked = await request(app).get("/api/v1/health").set("Origin", "https://untrusted.example");

    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
  });

  test("GET /api/v1/health/db reports a disconnected database without failing the API", async () => {
    const response = await request(app).get("/api/v1/health/db");

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      success: false,
      data: { status: "disconnected" },
    });
  });

  test("unknown routes use the standard error response", async () => {
    const response = await request(app).get("/api/v1/not-a-route");

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ success: false });
  });

  test("registration validates required fields without touching the database", async () => {
    const response = await request(app).post("/api/v1/auth/register").send({});

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ success: false, message: "Request validation failed" });
    expect(response.body.errors.length).toBeGreaterThan(0);
  });

  test("protected profile route rejects an anonymous request", async () => {
    const response = await request(app).get("/api/v1/auth/me");

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({ success: false });
  });
});
