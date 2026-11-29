const express = require("express");
const controller = require("../controllers/registration.controller");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate);
router.post("/check-in", authorize("organizer", "admin"), controller.checkIn);
router.get("/mine", authorize("student"), controller.mine);
router.post("/:eventId", authorize("student"), controller.register);
router.delete("/:eventId", authorize("student"), controller.cancel);
module.exports = router;
