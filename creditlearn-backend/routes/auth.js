const express = require("express");
const router = express.Router();
const { body, validationResult } = require("express-validator");
const { OAuth2Client } = require("google-auth-library");

const User = require("../models/User");
const { generateToken, protect } = require("../middleware/auth");

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// ── Helper: send user response ────────────────────────────────────────────────
const sendUserResponse = (res, user, statusCode = 200) => {
  const token = generateToken(user._id);
  res.status(statusCode).json({
    token,
    user: {
      _id:      user._id,
      name:     user.name,
      email:    user.email,
      role:     user.role,
      credits:  user.credits,
      avatar:   user.avatar,
      rating:   user.rating,
      ratingCount: user.ratingCount,
      createdAt: user.createdAt,
    },
  });
};

// ── POST /api/auth/signup ─────────────────────────────────────────────────────
router.post(
  "/signup",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").isEmail().withMessage("Valid email is required"),
    body("password").isLength({ min: 6 }).withMessage("Password must be ≥6 chars"),
    body("role").isIn(["student", "jobgiver"]).withMessage("Invalid role"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, role } = req.body;

    try {
      const exists = await User.findOne({ email });
      if (exists) return res.status(409).json({ message: "Email already registered" });

      const user = await User.create({ name, email, password, role });
      sendUserResponse(res, user, 201);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// ── POST /api/auth/login ──────────────────────────────────────────────────────
router.post(
  "/login",
  [
    body("email").isEmail().withMessage("Valid email required"),
    body("password").notEmpty().withMessage("Password required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
      const user = await User.findOne({ email }).select("+password");
      if (!user || !(await user.matchPassword(password))) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      if (user.isBanned) return res.status(403).json({ message: "Account suspended" });

      sendUserResponse(res, user);
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// ── POST /api/auth/google ─────────────────────────────────────────────────────
router.post("/google", async (req, res) => {
  const { credential, role } = req.body;

  if (!credential) return res.status(400).json({ message: "Google credential required" });

  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const { name, email, picture, sub: googleId } = ticket.getPayload();

    let user = await User.findOne({ $or: [{ googleId }, { email }] });

    if (!user) {
      // New user — role must be provided
      if (!role || !["student", "jobgiver"].includes(role)) {
        return res.status(400).json({ message: "Role required for new Google users", needsRole: true });
      }
      user = await User.create({
        name,
        email,
        googleId,
        avatar: picture,
        role,
        isVerified: true,
      });
    } else {
      // Link Google if not linked
      if (!user.googleId) {
        user.googleId = googleId;
        user.avatar = user.avatar || picture;
        await user.save();
      }
    }

    if (user.isBanned) return res.status(403).json({ message: "Account suspended" });

    sendUserResponse(res, user);
  } catch (err) {
    console.error("Google auth error:", err);
    res.status(401).json({ message: "Google authentication failed" });
  }
});

// ── GET /api/auth/me ──────────────────────────────────────────────────────────
router.get("/me", protect, async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({ user });
});

module.exports = router;