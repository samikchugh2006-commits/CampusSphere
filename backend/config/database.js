const mongoose = require("mongoose");
const { safeLogMessage } = require("../utils/safeLog");

async function connectDatabase() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGO_URI is not configured");
  }

  mongoose.connection.on("connected", () => {
    console.log("MongoDB connection established");
  });
  mongoose.connection.on("disconnected", () => {
    console.warn("MongoDB connection disconnected");
  });
  mongoose.connection.on("error", (error) => {
    console.error("MongoDB connection error:", safeLogMessage(error.message));
  });

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: Number(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS) || 10000,
    });
    return mongoose.connection;
  } catch (error) {
    console.error("Unable to connect to MongoDB:", safeLogMessage(error.message));
    throw error;
  }
}

module.exports = connectDatabase;
