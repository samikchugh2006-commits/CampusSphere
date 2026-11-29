function safeLogMessage(value) {
  return String(value).replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/gi, "$1[credentials-redacted]@");
}

module.exports = { safeLogMessage };
