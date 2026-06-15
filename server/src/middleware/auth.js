const jwt = require("jsonwebtoken");
const env = require("../config/env");
const { query } = require("../config/db");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");

const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    throw new ApiError(401, "Authorization token is required");
  }

  const token = header.slice(7);
  let payload;

  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (error) {
    throw new ApiError(401, "Invalid or expired token");
  }

  const users = await query(
    "SELECT id, first_name, last_name, email, role, status FROM users WHERE id = ?",
    [payload.id]
  );

  if (!users.length) {
    throw new ApiError(401, "User was not found");
  }

  if (users[0].status === "blocked") {
    throw new ApiError(403, "User is blocked");
  }

  req.user = users[0];
  next();
});

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, "Not enough permissions"));
    }

    return next();
  };
}

module.exports = {
  authenticate,
  requireRole
};
