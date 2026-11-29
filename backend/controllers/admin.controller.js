const User = require("../models/User");
const { sendSuccess } = require("../utils/apiResponse");

async function listUsers(req, res, next) {
  try {
    const filter = {};
    if (["student", "organizer", "admin"].includes(req.query.role)) filter.role = req.query.role;
    if (req.query.search) filter.$or = [
      { name: { $regex: String(req.query.search).slice(0, 80), $options: "i" } },
      { email: { $regex: String(req.query.search).slice(0, 80), $options: "i" } },
    ];
    const users = await User.find(filter).select("name email role active createdAt").sort({ createdAt: -1 }).limit(250);
    return sendSuccess(res, { users });
  } catch (error) { return next(error); }
}

async function updateUser(req, res, next) {
  try {
    const updates = {};
    if (req.body.role !== undefined) {
      if (!["student", "organizer", "admin"].includes(req.body.role)) return res.status(400).json({ success: false, message: "Invalid role" });
      updates.role = req.body.role;
    }
    if (req.body.active !== undefined) {
      if (typeof req.body.active !== "boolean") return res.status(400).json({ success: false, message: "Active must be true or false" });
      updates.active = req.body.active;
    }
    if (!Object.keys(updates).length) return res.status(400).json({ success: false, message: "Provide a role or active status" });
    if (req.params.id === req.user._id.toString() && updates.active === false) return res.status(400).json({ success: false, message: "You cannot deactivate your own account" });
    if (req.params.id === req.user._id.toString() && updates.role && updates.role !== "admin") return res.status(400).json({ success: false, message: "You cannot remove your own administrator role" });
    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).select("name email role active createdAt");
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    return sendSuccess(res, { user }, "User updated");
  } catch (error) { return next(error); }
}

module.exports = { listUsers, updateUser };
