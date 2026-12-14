/**
 * Express 4 does not catch rejected promises from async route handlers —
 * an unhandled rejection kills the whole process. Wrapping every handler
 * sends the error to the central error handler instead.
 */
module.exports = function asyncHandler(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
