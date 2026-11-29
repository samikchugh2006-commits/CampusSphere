const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { sendSuccess } = require("../utils/apiResponse");

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role };
}

function signToken(user) {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not configured");
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

async function register(req, res, next) {
  try {
    const { name, email, password, role = "student" } = req.body;
    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ success: false, message: "Name, email, and password are required" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address" });
    }
    if (password.length < 8) return res.status(400).json({ success: false, message: "Password must be at least 8 characters" });
    if (!["student", "organizer"].includes(role)) {
      return res.status(400).json({ success: false, message: "Choose student or organizer registration" });
    }
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(409).json({ success: false, message: "An account with this email already exists" });

    const user = await User.create({ name: name.trim(), email: email.toLowerCase().trim(), password: await bcrypt.hash(password, 12), role });
    return sendSuccess(res, { token: signToken(user), user: publicUser(user) }, "Account created", 201);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "An account with this email already exists" });
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, message: "Email and password are required" });
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+password");
    if (!user || !user.active || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: "Email or password is incorrect" });
    }
    return sendSuccess(res, { token: signToken(user), user: publicUser(user) }, "Welcome back");
  } catch (error) { return next(error); }
}

function me(req, res) {
  return sendSuccess(res, { user: publicUser(req.user) });
}

module.exports = { register, login, me };
