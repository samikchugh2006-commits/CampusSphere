const connectDatabase = require("./config/database");
const { safeLogMessage } = require("./utils/safeLog");

async function startServer({ application = require("./app"), connect = connectDatabase, port = Number(process.env.PORT) || 5000, signalHandlers = true } = {}) {
  try {
    if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not configured");
    await connect();
    const server = application.listen(port, () => {
      console.log(`CampusSphere API listening on port ${port}`);
    });

    if (signalHandlers) {
      const shutdown = (signal) => {
        console.log(`${signal} received; shutting down CampusSphere API`);
        server.close(async () => {
          const mongoose = require("mongoose");
          await mongoose.connection.close();
          process.exit(0);
        });
      };
      process.once("SIGINT", () => shutdown("SIGINT"));
      process.once("SIGTERM", () => shutdown("SIGTERM"));
    }
    return server;
  } catch (error) {
    console.error("CampusSphere API startup failed:", safeLogMessage(error.message));
    if (process.env.NODE_ENV !== "test") process.exitCode = 1;
    return null;
  }
}

if (require.main === module) {
  require("dotenv").config();
  startServer();
}

module.exports = { startServer };
