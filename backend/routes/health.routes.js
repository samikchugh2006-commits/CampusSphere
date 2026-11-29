const express = require("express");
const { getHealth, getDatabaseHealth } = require("../controllers/health.controller");

const router = express.Router();

router.get("/health", getHealth);
router.get("/health/db", getDatabaseHealth);

module.exports = router;
