const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const healthRoutes = require("./routes/health.routes");
const authRoutes = require("./routes/auth.routes");
const eventRoutes = require("./routes/event.routes");
const registrationRoutes = require("./routes/registration.routes");
const dashboardRoutes = require("./routes/dashboard.routes");
const adminRoutes = require("./routes/admin.routes");
const requestLogger = require("./middleware/requestLogger");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");
const uploadDirectory = require("./utils/uploadDirectory");

const app = express();
const configuredOrigins = process.env.FRONTEND_ORIGINS || process.env.FRONTEND_ORIGIN
  || (process.env.NODE_ENV === "production" ? "" : "http://localhost:5173");
const allowedOrigins = new Set(configuredOrigins.split(",").map((origin) => origin.trim()).filter(Boolean));

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.has(origin));
  },
}));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(requestLogger);
app.use("/uploads", express.static(uploadDirectory, { maxAge: "7d", immutable: true }));

app.get("/", (_req, res) => {
  res.status(200).json({ success: true, message: "Welcome to CampusSphere API", version: "1.0.0" });
});

app.use("/api/v1", healthRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/registrations", registrationRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);
app.use("/api/v1/admin", adminRoutes);
// Preserve the original health URL for existing local consumers.
app.get("/api/health", (_req, res) => {
  res.status(200).json({ success: true, message: "CampusSphere server is running!" });
});

app.use(notFound);
app.use(errorHandler);

module.exports = app;
