const { validationResult } = require("express-validator");

function validateRequest(req, _res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const error = new Error("Request validation failed");
  error.statusCode = 400;
  error.errors = result.array().map(({ type, path, msg, location }) => ({
    type,
    field: path,
    message: msg,
    location,
  }));
  return next(error);
}

module.exports = validateRequest;
