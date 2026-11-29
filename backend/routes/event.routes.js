const express = require("express");
const controller = require("../controllers/event.controller");
const { authenticate, authorize } = require("../middleware/auth");
const upload = require("../middleware/upload");

const router = express.Router();
router.get("/", controller.listEvents);
router.get("/mine", authenticate, authorize("organizer", "admin"), controller.listMine);
router.get("/admin/all", authenticate, authorize("admin"), controller.adminListEvents);
router.get("/:id/attendees", authenticate, authorize("organizer", "admin"), controller.listAttendees);
router.get("/:id", controller.getEvent);
router.post("/", authenticate, authorize("organizer"), upload.single("image"), controller.createEvent);
router.patch("/:id", authenticate, authorize("organizer", "admin"), upload.single("image"), controller.updateEvent);
router.delete("/:id", authenticate, authorize("organizer", "admin"), controller.deleteEvent);
router.patch("/:id/review", authenticate, authorize("admin"), controller.reviewEvent);
module.exports = router;
