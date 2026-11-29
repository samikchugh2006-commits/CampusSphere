const mongoose = require("mongoose");

const registrationSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true, index: true },
  ticketCode: { type: String, required: true, unique: true, index: true },
  qrDataUrl: { type: String, required: true },
  checkedInAt: { type: Date, default: null },
}, { timestamps: true });

registrationSchema.index({ student: 1, event: 1 }, { unique: true });
module.exports = mongoose.model("Registration", registrationSchema);
