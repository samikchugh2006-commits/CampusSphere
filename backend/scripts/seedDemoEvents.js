require("dotenv").config();

const mongoose = require("mongoose");
const connectDatabase = require("../config/database");
const Event = require("../models/Event");
const User = require("../models/User");
const { safeLogMessage } = require("../utils/safeLog");

const samples = [
  { title: "Ideas in Motion: Campus Innovation Forum", category: "Talks & workshops", venue: "Innovation Hall", days: 7, hour: 17, capacity: 120, description: "A lively evening of student ideas, lightning talks, and conversations with people building what comes next." },
  { title: "After Hours Film on the Quad", category: "Arts & culture", venue: "North Quad Lawn", days: 12, hour: 19, capacity: 180, description: "Bring a blanket and friends for an outdoor film night, snacks, and a little campus magic after sunset." },
  { title: "Community Garden Volunteer Morning", category: "Community", venue: "Campus Greenhouse", days: 18, hour: 10, capacity: 45, description: "Spend a relaxed morning planting, learning, and helping make the campus garden a place everyone can enjoy." },
];

async function seedDemoEvents() {
  const organizerEmail = process.env.DEMO_ORGANIZER_EMAIL?.trim().toLowerCase();
  if (!organizerEmail) throw new Error("Set DEMO_ORGANIZER_EMAIL to an existing organizer account");
  await connectDatabase();
  const organizer = await User.findOne({ email: organizerEmail, role: "organizer", active: true });
  if (!organizer) throw new Error("No active organizer account matches DEMO_ORGANIZER_EMAIL");
  let created = 0;
  for (const sample of samples) {
    if (await Event.exists({ organizer: organizer._id, title: sample.title })) continue;
    const startsAt = new Date();
    startsAt.setDate(startsAt.getDate() + sample.days);
    startsAt.setHours(sample.hour, 0, 0, 0);
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);
    const registrationDeadline = new Date(startsAt.getTime() - 24 * 60 * 60 * 1000);
    await Event.create({
      title: sample.title,
      category: sample.category,
      venue: sample.venue,
      description: sample.description,
      startsAt,
      endsAt,
      registrationDeadline,
      capacity: sample.capacity,
      status: "published",
      organizer: organizer._id,
    });
    created += 1;
  }
  console.log(`Demo event seed complete (${created} new event${created === 1 ? "" : "s"}).`);
}

seedDemoEvents()
  .catch((error) => { console.error(`Demo event seed failed: ${safeLogMessage(error.message)}`); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
