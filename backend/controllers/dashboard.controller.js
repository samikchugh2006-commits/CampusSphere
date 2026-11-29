const User = require("../models/User");
const Event = require("../models/Event");
const Registration = require("../models/Registration");
const { sendSuccess } = require("../utils/apiResponse");

async function summary(req, res, next) {
  try {
    if (req.user.role === "student") {
      const [registrations, upcomingEvents, registeredCount] = await Promise.all([
        Registration.find({ student: req.user._id }).populate("event", "title category venue startsAt endsAt imageUrl status organizer").sort({ createdAt: -1 }).limit(6),
        Event.countDocuments({ status: "published", startsAt: { $gt: new Date() } }),
        Registration.countDocuments({ student: req.user._id }),
      ]);
      return sendSuccess(res, { stats: { registeredEvents: registeredCount, upcomingEvents }, registrations });
    }
    if (req.user.role === "organizer") {
      const events = await Event.find({ organizer: req.user._id }).sort({ createdAt: -1 });
      const eventIds = events.map((event) => event._id);
      const registrations = await Registration.countDocuments({ event: { $in: eventIds } });
      return sendSuccess(res, { stats: { totalEvents: events.length, totalRegistrations: registrations, publishedEvents: events.filter((e) => e.status === "published").length, pendingEvents: events.filter((e) => e.status === "pending").length }, events: events.slice(0, 8) });
    }
    const [students, organizers, events, pendingEvents, registrations] = await Promise.all([
      User.countDocuments({ role: "student" }), User.countDocuments({ role: "organizer" }),
      Event.countDocuments(), Event.countDocuments({ status: "pending" }), Registration.countDocuments(),
    ]);
    return sendSuccess(res, { stats: { students, organizers, events, pendingEvents, registrations } });
  } catch (error) { return next(error); }
}

module.exports = { summary };
