const express = require("express");
const router = express.Router();

const Transaction = require("../models/Transaction");
const User = require("../models/User");
const Notification = require("../models/Notification");
const { protect, requireRole } = require("../middleware/auth");

// Minimum credits to redeem
const MIN_REDEEM = 100;
const CREDIT_TO_INR = 0.5;

// ── GET /api/wallet/transactions ──────────────────────────────────────────────
router.get("/transactions", protect, async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const transactions = await Transaction.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .populate("task", "title")
      .populate("relatedUser", "name");

    const total = await Transaction.countDocuments({ user: req.user._id });
    res.json({ transactions, total });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/wallet/redeem ────────────────────────────────────────────────────
router.post("/redeem", protect, requireRole("student"), async (req, res) => {
  const { credits, upiId } = req.body;

  if (!credits || credits < MIN_REDEEM) {
    return res.status(400).json({ message: `Minimum redemption is ${MIN_REDEEM} credits` });
  }
  if (!upiId) return res.status(400).json({ message: "UPI ID required" });

  try {
    const user = await User.findById(req.user._id);
    if (user.credits < credits) {
      return res.status(400).json({ message: "Insufficient credits" });
    }

    const rupees = credits * CREDIT_TO_INR;
    user.credits -= credits;
    await user.save();

    await Transaction.create({
      user: user._id,
      type: "redemption",
      credits: -credits,
      rupees: -rupees,
      note: `Redemption of ${credits} credits to UPI: ${upiId}`,
      status: "pending",
    });

    await Notification.create({
      user: user._id,
      title: "Redemption Request Submitted",
      message: `₹${rupees} redemption to ${upiId} is under review. Will be processed within 24–48 hours.`,
      type: "credit",
    });

    res.json({
      message: `Redemption request submitted for ₹${rupees}. Processing in 24–48 hrs.`,
      rupees,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── GET /api/wallet/balance ───────────────────────────────────────────────────
router.get("/balance", protect, async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({
    credits:       user.credits,
    escrowCredits: user.escrowCredits,
    rupees:        (user.credits * CREDIT_TO_INR).toFixed(2),
    totalEarned:   user.totalEarned,
    totalSpent:    user.totalSpent,
  });
});

module.exports = router;