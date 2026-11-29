require("dotenv").config();

const bcrypt = require("bcryptjs");
const connectDatabase = require("../config/database");
const User = require("../models/User");
const mongoose = require("mongoose");
const { safeLogMessage } = require("../utils/safeLog");

async function createAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = "CampusSphere Admin" } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD before running this command");
  if (ADMIN_PASSWORD.length < 12) throw new Error("ADMIN_PASSWORD must contain at least 12 characters");
  await connectDatabase();
  const email = ADMIN_EMAIL.trim().toLowerCase();
  if (await User.exists({ email })) throw new Error("An account with ADMIN_EMAIL already exists; use account management instead");
  await User.create({ name: ADMIN_NAME, email, password: await bcrypt.hash(ADMIN_PASSWORD, 12), role: "admin" });
  console.log(`Administrator account created for ${email}`);
}

createAdmin()
  .catch((error) => { console.error(`Admin setup failed: ${safeLogMessage(error.message)}`); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
