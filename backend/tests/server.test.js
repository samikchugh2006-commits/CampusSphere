const { startServer } = require("../server");

describe("server startup", () => {
  beforeEach(() => { process.env.JWT_SECRET = "test-only-jwt-signing-secret"; });
  afterEach(() => { delete process.env.JWT_SECRET; });

  test("opens the listener only after the database connection succeeds", async () => {
    const order = [];
    const application = {
      listen: jest.fn(() => {
        order.push("listen");
        return { close: jest.fn() };
      }),
    };
    const connect = jest.fn(async () => { order.push("database"); });

    await startServer({ application, connect, port: 0, signalHandlers: false });

    expect(order).toEqual(["database", "listen"]);
  });

  test("does not open a listener when database connection fails", async () => {
    const application = { listen: jest.fn() };
    const connect = jest.fn(async () => { throw new Error("Connection unavailable"); });
    const log = jest.spyOn(console, "error").mockImplementation(() => {});

    const result = await startServer({ application, connect, signalHandlers: false });

    expect(result).toBeNull();
    expect(application.listen).not.toHaveBeenCalled();
    log.mockRestore();
  });
});
