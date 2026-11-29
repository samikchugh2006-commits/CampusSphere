const express = require("express");
const { body } = require("express-validator");
const { register, login, me } = require("../controllers/auth.controller");
const { authenticate } = require("../middleware/auth");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();
router.post("/register", [
  body("name").trim().isLength({ min: 2, max: 100 }).withMessage("Name must be 2 to 100 characters"),
  body("email").trim().isEmail().withMessage("Enter a valid email address"),
  body("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters"),
  body("role").optional().isIn(["student", "organizer"]).withMessage("Choose student or organizer"),
], validateRequest, register);
router.post("/login", [body("email").trim().isEmail(), body("password").notEmpty()], validateRequest, login);
router.get("/me", authenticate, me);
module.exports = router;
