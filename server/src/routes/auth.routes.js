const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Router } = require("express");
const env = require("../config/env");
const { query } = require("../config/db");
const ApiError = require("../utils/ApiError");
const asyncHandler = require("../utils/asyncHandler");
const { authenticate } = require("../middleware/auth");

const router = Router();

function createToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn
  });
}

function publicUser(user) {
  return {
    id: user.id,
    firstName: user.first_name,
    lastName: user.last_name,
    email: user.email,
    role: user.role,
    status: user.status
  };
}

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { firstName, lastName, email, password } = req.body;

    if (!firstName || !lastName || !email || !password) {
      throw new ApiError(400, "firstName, lastName, email and password are required");
    }

    const existing = await query("SELECT id FROM users WHERE email = ?", [email]);
    if (existing.length) {
      throw new ApiError(409, "User with this email already exists");
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await query(
      "INSERT INTO users (first_name, last_name, email, password_hash, role) VALUES (?, ?, ?, ?, 'user')",
      [firstName, lastName, email, passwordHash]
    );

    const users = await query(
      "SELECT id, first_name, last_name, email, role, status FROM users WHERE id = ?",
      [result.insertId]
    );

    res.status(201).json({
      user: publicUser(users[0]),
      token: createToken(users[0])
    });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new ApiError(400, "email and password are required");
    }

    const users = await query("SELECT * FROM users WHERE email = ?", [email]);
    if (!users.length) {
      throw new ApiError(401, "Invalid email or password");
    }

    const user = users[0];
    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      throw new ApiError(401, "Invalid email or password");
    }

    if (user.status === "blocked") {
      throw new ApiError(403, "User is blocked");
    }

    res.json({
      user: publicUser(user),
      token: createToken(user)
    });
  })
);

router.get(
  "/me",
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({ user: publicUser(req.user) });
  })
);

module.exports = router;
