const express = require("express");
const { listUsers, updateUser } = require("../controllers/admin.controller");
const { authenticate, authorize } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, authorize("admin"));
router.get("/users", listUsers);
router.patch("/users/:id", updateUser);
module.exports = router;
