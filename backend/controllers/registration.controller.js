const { randomUUID } = require("crypto");
const QRCode = require("qrcode");
const Event = require("../models/Event");
const Registration = require("../models/Registration");
const { sendSuccess } = require("../utils/apiResponse");

async function register(req, res, next) {
  let reservedEventId;
  try {
    const now = new Date();
    if (await Registration.exists({ student: req.user._id, event: req.params.eventId })) {
      return res.status(409).json({ success: false, message: "You are already registered for this event" });
    }
    const event = await Event.findOneAndUpdate({
      _id: req.params.eventId,
      status: "published",
      startsAt: { $gt: now },
      $and: [
        { $expr: { $lt: ["$registrationCount", "$capacity"] } },
        { $or: [{ registrationDeadline: null }, { registrationDeadline: { $exists: false } }, { registrationDeadline: { $gt: now } }] },
      ],
    }, { $inc: { registrationCount: 1 } }, { new: true });
    if (!event) {
      const existing = await Event.findById(req.params.eventId);
      if (!existing || existing.status !== "published") return res.status(404).json({ success: false, message: "Event is unavailable" });
      if (existing.startsAt <= now) return res.status(400).json({ success: false, message: "Registration has closed because the event has started" });
      if (existing.registrationDeadline && existing.registrationDeadline <= now) return res.status(400).json({ success: false, message: "Registration deadline has passed" });
      return res.status(409).json({ success: false, message: "This event is full" });
    }
    reservedEventId = event._id;
    const ticketCode = randomUUID();
    const qrDataUrl = await QRCode.toDataURL(ticketCode, { width: 320, margin: 1, color: { dark: "#111827", light: "#ffffff" } });
    const registration = await Registration.create({ student: req.user._id, event: event._id, ticketCode, qrDataUrl });
    return sendSuccess(res, { registration }, "You're registered. Your ticket is ready.", 201);
  } catch (error) {
    if (reservedEventId) await Event.updateOne({ _id: reservedEventId }, { $inc: { registrationCount: -1 } });
    if (error.code === 11000) return res.status(409).json({ success: false, message: "You are already registered for this event" });
    return next(error);
  }
}

async function cancel(req, res, next) {
  try {
    const registration = await Registration.findOne({ student: req.user._id, event: req.params.eventId }).populate("event", "startsAt");
    if (!registration) return res.status(404).json({ success: false, message: "Registration not found" });
    if (registration.checkedInAt) return res.status(400).json({ success: false, message: "A checked-in ticket cannot be cancelled" });
    if (registration.event.startsAt <= new Date()) return res.status(400).json({ success: false, message: "Registration can no longer be cancelled" });
    await registration.deleteOne();
    await Event.updateOne({ _id: req.params.eventId, registrationCount: { $gt: 0 } }, { $inc: { registrationCount: -1 } });
    return sendSuccess(res, null, "Registration cancelled");
  } catch (error) { return next(error); }
}

async function mine(req, res, next) {
  try {
    const registrations = await Registration.find({ student: req.user._id }).populate({ path: "event", populate: { path: "organizer", select: "name" } }).sort({ createdAt: -1 });
    return sendSuccess(res, { registrations });
  } catch (error) { return next(error); }
}

async function checkIn(req, res, next) {
  try {
    const { ticketCode } = req.body;
    if (!ticketCode) return res.status(400).json({ success: false, message: "Ticket code is required" });
    const registration = await Registration.findOne({ ticketCode }).populate("event", "title startsAt organizer").populate("student", "name email");
    if (!registration) return res.status(404).json({ success: false, message: "Ticket not found" });
    if (req.user.role !== "admin" && registration.event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "This ticket belongs to another organizer" });
    }
    const checkedInAt = new Date();
    const updated = await Registration.findOneAndUpdate(
      { _id: registration._id, checkedInAt: null },
      { checkedInAt },
      { new: true },
    );
    if (!updated) return res.status(409).json({ success: false, message: "Ticket has already been checked in" });
    return sendSuccess(res, { attendee: registration.student, event: registration.event, checkedInAt }, "Ticket verified. Check-in complete.");
  } catch (error) { return next(error); }
}

module.exports = { register, cancel, mine, checkIn };
