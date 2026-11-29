const fs = require("fs");
const path = require("path");
const multer = require("multer");
const { randomUUID } = require("crypto");
const uploadDir = require("../utils/uploadDirectory");

fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, done) => done(null, uploadDir),
  filename: (_req, file, done) => done(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, done) => {
    if (!/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) {
      const error = new Error("Upload a JPG, PNG, WEBP, or GIF image");
      error.statusCode = 400;
      return done(error);
    }
    return done(null, true);
  },
});

module.exports = upload;
