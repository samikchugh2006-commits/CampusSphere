function errorHandler(error, _req, res, _next) {
  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode
    : error.code === "LIMIT_FILE_SIZE" ? 413
      : error.name === "CastError" || error.name === "ValidationError" ? 400
        : error.code === 11000 ? 409
          : (Number.isInteger(error.status) ? error.status : 500);
  if (statusCode >= 500) {
    console.error(error.stack || error.message);
  }

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? "Internal server error" : (statusCode === 409 ? "A record with this value already exists" : error.message || "Request failed"),
    ...(error.errors ? { errors: error.errors } : {}),
  });
}

module.exports = errorHandler;
