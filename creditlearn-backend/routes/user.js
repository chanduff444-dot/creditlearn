const express = require("express");
const router = express.Router();

const User = require("../models/User");
const { protect } = require("../middleware/auth");

// ── GET /api/user/profile ─────────────────────────────────────────────────────
router.get("/profile", protect, async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({ user });
});

// ── PUT /api/user/profile ─────────────────────────────────────────────────────
router.put("/profile", protect, async (req, res) => {
  const { name, avatar, notificationPrefs } = req.body;
  try {
    const user = await User.findById(req.user._id);
    if (name) user.name = name;
    if (avatar) user.avatar = avatar;
    if (notificationPrefs) user.notificationPrefs = { ...user.notificationPrefs, ...notificationPrefs };
    await user.save();
    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── PUT /api/user/password ────────────────────────────────────────────────────
router.put("/password", protect, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ message: "New password must be ≥6 chars" });
  }
  try {
    const user = await User.findById(req.user._id).select("+password");
    if (user.password) {
      const match = await user.matchPassword(currentPassword);
      if (!match) return res.status(401).json({ message: "Current password incorrect" });
    }
    user.password = newPassword;
    await user.save();
    res.json({ message: "Password updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── GET /api/user/:id (public profile) ───────────────────────────────────────
router.get("/:id", protect, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select(
      "name avatar role rating ratingCount completedTasks postedTasks createdAt"
    );
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;