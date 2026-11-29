const express = require("express");
const { summary } = require("../controllers/dashboard.controller");
const { authenticate } = require("../middleware/auth");

const router = express.Router();
router.get("/summary", authenticate, summary);
module.exports = router;
