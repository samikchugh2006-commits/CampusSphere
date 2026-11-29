function requestLogger(req, res, next) {
  const startedAt = Date.now();
  res.once("finish", () => {
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - startedAt}ms`);
  });
  next();
}

module.exports = requestLogger;
