const fs = require("fs/promises");
const path = require("path");
const Event = require("../models/Event");
const Registration = require("../models/Registration");
const { sendSuccess } = require("../utils/apiResponse");
const uploadDirectory = require("../utils/uploadDirectory");

function eventPayload(body, file) {
  const payload = {};
  for (const key of ["title", "description", "category", "venue"]) {
    if (body[key] !== undefined) payload[key] = String(body[key]).trim();
  }
  for (const key of ["startsAt", "endsAt", "registrationDeadline"]) {
    if (body[key] !== undefined) payload[key] = body[key] ? new Date(body[key]) : undefined;
  }
  if (body.capacity !== undefined) payload.capacity = Number(body.capacity);
  if (file) payload.imageUrl = `/uploads/${file.filename}`;
  return payload;
}

function validateEvent(data) {
  for (const field of ["title", "description", "category", "venue", "startsAt", "endsAt", "capacity"]) {
    if (data[field] === undefined || data[field] === "" || (data[field] instanceof Date && Number.isNaN(data[field].getTime()))) {
      return `${field} is required and must be valid`;
    }
  }
  if (!Number.isInteger(data.capacity) || data.capacity < 1) return "Capacity must be a whole number greater than zero";
  if (data.endsAt <= data.startsAt) return "End date must be after the start date";
  if (data.registrationDeadline && data.registrationDeadline >= data.startsAt) return "Registration deadline must be before the event starts";
  if (data.startsAt <= new Date()) return "Event must start in the future";
  return null;
}

async function listEvents(req, res, next) {
  try {
    const filter = { status: "published", startsAt: { $gt: new Date() } };
    if (req.query.category) filter.category = req.query.category;
    if (req.query.search) filter.$text = { $search: String(req.query.search).slice(0, 100) };
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(40, Math.max(1, Number(req.query.limit) || 20));
    const [events, total] = await Promise.all([
      Event.find(filter).populate("organizer", "name").sort({ startsAt: 1 }).skip((page - 1) * limit).limit(limit),
      Event.countDocuments(filter),
    ]);
    return sendSuccess(res, { events, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { return next(error); }
}

async function getEvent(req, res, next) {
  try {
    const event = await Event.findOne({ _id: req.params.id, status: "published" }).populate("organizer", "name");
    if (!event) return res.status(404).json({ success: false, message: "Event not found" });
    return sendSuccess(res, { event });
  } catch (error) { return next(error); }
}

async function listMine(req, res, next) {
  try {
    const filter = req.user.role === "admin" ? {} : { organizer: req.user._id };
    const events = await Event.find(filter).populate("organizer", "name").sort({ createdAt: -1 });
    return sendSuccess(res, { events });
  } catch (error) { return next(error); }
}

async function createEvent(req, res, next) {
  try {
    const payload = eventPayload(req.body, req.file);
    const issue = validateEvent(payload);
    if (issue) return res.status(400).json({ success: false, message: issue });
    const event = await Event.create({ ...payload, organizer: req.user._id, status: "pending" });
    return sendSuccess(res, { event }, "Event submitted for admin approval", 201);
  } catch (error) { return next(error); }
}

async function updateEvent(req, res, next) {
  try {
    const filter = req.user.role === "admin" ? { _id: req.params.id } : { _id: req.params.id, organizer: req.user._id };
    const event = await Event.findOne(filter);
    if (!event) return res.status(404).json({ success: false, message: "Event not found" });
    const payload = eventPayload(req.body, req.file);
    const candidate = { ...event.toObject(), ...payload };
    const issue = validateEvent(candidate);
    if (issue) return res.status(400).json({ success: false, message: issue });
    if (payload.capacity < event.registrationCount) return res.status(400).json({ success: false, message: "Capacity cannot be lower than current registrations" });
    Object.assign(event, payload, { status: "pending", rejectionReason: "" });
    await event.save();
    return sendSuccess(res, { event }, "Event updated and submitted for review");
  } catch (error) { return next(error); }
}

async function deleteEvent(req, res, next) {
  try {
    const filter = req.user.role === "admin" ? { _id: req.params.id } : { _id: req.params.id, organizer: req.user._id };
    const event = await Event.findOneAndDelete(filter);
    if (!event) return res.status(404).json({ success: false, message: "Event not found" });
    await Registration.deleteMany({ event: event._id });
    if (event.imageUrl) fs.unlink(path.join(uploadDirectory, path.basename(event.imageUrl))).catch(() => {});
    return sendSuccess(res, null, "Event and its registrations deleted");
  } catch (error) { return next(error); }
}

async function listAttendees(req, res, next) {
  try {
    const filter = req.user.role === "admin" ? { _id: req.params.id } : { _id: req.params.id, organizer: req.user._id };
    const event = await Event.findOne(filter);
    if (!event) return res.status(404).json({ success: false, message: "Event not found" });
    const registrations = await Registration.find({ event: event._id }).populate("student", "name email").sort({ createdAt: 1 });
    return sendSuccess(res, { event, attendees: registrations.map((r) => ({ id: r._id, student: r.student, registeredAt: r.createdAt, checkedInAt: r.checkedInAt })) });
  } catch (error) { return next(error); }
}

async function adminListEvents(req, res, next) {
  try {
    const filter = req.query.status ? { status: req.query.status } : {};
    const events = await Event.find(filter).populate("organizer", "name email").sort({ createdAt: -1 });
    return sendSuccess(res, { events });
  } catch (error) { return next(error); }
}

async function reviewEvent(req, res, next) {
  try {
    const { decision, reason = "" } = req.body;
    if (!["approve", "reject"].includes(decision)) return res.status(400).json({ success: false, message: "Decision must be approve or reject" });
    const event = await Event.findByIdAndUpdate(req.params.id, {
      status: decision === "approve" ? "published" : "rejected",
      rejectionReason: decision === "reject" ? String(reason).slice(0, 500) : "",
    }, { new: true }).populate("organizer", "name");
    if (!event) return res.status(404).json({ success: false, message: "Event not found" });
    return sendSuccess(res, { event }, `Event ${decision === "approve" ? "approved" : "rejected"}`);
  } catch (error) { return next(error); }
}

module.exports = { listEvents, getEvent, listMine, createEvent, updateEvent, deleteEvent, listAttendees, adminListEvents, reviewEvent };
