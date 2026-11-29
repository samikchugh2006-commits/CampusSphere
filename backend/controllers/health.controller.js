const mongoose = require("mongoose");

function getHealth(_req, res) {
  res.status(200).json({
    success: true,
    message: "CampusSphere API is running",
    data: { status: "ok" },
  });
}

function getDatabaseHealth(_req, res) {
  const readyState = mongoose.connection.readyState;
  const connected = readyState === 1;
  res.status(connected ? 200 : 503).json({
    success: connected,
    message: connected ? "Database connection is healthy" : "Database connection is unavailable",
    data: { status: connected ? "connected" : "disconnected" },
  });
}

module.exports = { getHealth, getDatabaseHealth };
