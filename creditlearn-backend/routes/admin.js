const express = require("express");
const router = express.Router();

const User = require("../models/User");
const Task = require("../models/Task");
const Transaction = require("../models/Transaction");
const { protect, requireRole } = require("../middleware/auth");

const adminOnly = [protect, requireRole("admin")];

// ── GET /api/admin/stats ──────────────────────────────────────────────────────
router.get("/stats", ...adminOnly, async (req, res) => {
  const [totalUsers, totalTasks, totalTransactions, students, jobgivers] = await Promise.all([
    User.countDocuments(),
    Task.countDocuments(),
    Transaction.countDocuments(),
    User.countDocuments({ role: "student" }),
    User.countDocuments({ role: "jobgiver" }),
  ]);
  const revenue = await Transaction.aggregate([
    { $match: { type: "credit_purchase" } },
    { $group: { _id: null, total: { $sum: "$rupees" } } },
  ]);
  res.json({
    totalUsers, totalTasks, totalTransactions, students, jobgivers,
    revenue: revenue[0]?.total || 0,
  });
});

// ── GET /api/admin/users ──────────────────────────────────────────────────────
router.get("/users", ...adminOnly, async (req, res) => {
  const { page = 1, limit = 20, role } = req.query;
  const filter = role ? { role } : {};
  const users = await User.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(Number(limit));
  const total = await User.countDocuments(filter);
  res.json({ users, total });
});

// ── PUT /api/admin/users/:id/ban ──────────────────────────────────────────────
router.put("/users/:id/ban", ...adminOnly, async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { isBanned: req.body.ban },
    { new: true }
  );
  res.json({ message: `User ${req.body.ban ? "banned" : "unbanned"}`, user });
});

// ── PUT /api/admin/users/:id/credits ─────────────────────────────────────────
router.put("/users/:id/credits", ...adminOnly, async (req, res) => {
  const { credits, note } = req.body;
  const user = await User.findById(req.params.id);
  user.credits += credits;
  await user.save();

  await Transaction.create({
    user: user._id,
    type: credits > 0 ? "bonus" : "penalty",
    credits,
    note: note || "Admin adjustment",
    relatedUser: req.user._id,
  });

  res.json({ message: "Credits adjusted", credits: user.credits });
});

module.exports = router;