const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 140 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  category: { type: String, required: true, trim: true, maxlength: 60 },
  venue: { type: String, required: true, trim: true, maxlength: 200 },
  startsAt: { type: Date, required: true, index: true },
  endsAt: { type: Date, required: true },
  registrationDeadline: { type: Date },
  capacity: { type: Number, required: true, min: 1 },
  registrationCount: { type: Number, default: 0, min: 0 },
  imageUrl: { type: String, default: "" },
  status: { type: String, enum: ["pending", "published", "rejected", "cancelled"], default: "pending", index: true },
  organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  rejectionReason: { type: String, default: "" },
}, { timestamps: true });

eventSchema.index({ title: "text", description: "text", category: "text", venue: "text" });
module.exports = mongoose.model("Event", eventSchema);
