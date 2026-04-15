const express = require("express");
const router = express.Router();
const crypto = require("crypto");
const Razorpay = require("razorpay");

const User = require("../models/User");
const Transaction = require("../models/Transaction");
const Notification = require("../models/Notification");
const { protect, requireRole } = require("../middleware/auth");

// ── Razorpay instance ─────────────────────────────────────────────────────────
const razorpay = new Razorpay({
  key_id:     process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// Credit packages
const PACKAGES = {
  starter:    { credits: 100,  rupees: 50  },
  basic:      { credits: 250,  rupees: 120 },
  pro:        { credits: 600,  rupees: 280 },
  enterprise: { credits: 1500, rupees: 650 },
};

// ── POST /api/payments/create-order ──────────────────────────────────────────
router.post("/create-order", protect, requireRole("jobgiver"), async (req, res) => {
  const { packageId } = req.body;
  const pkg = PACKAGES[packageId];

  if (!pkg) return res.status(400).json({ message: "Invalid package" });

  try {
    const order = await razorpay.orders.create({
      amount:   pkg.rupees * 100,   // paise
      currency: "INR",
      receipt:  `rcpt_${req.user._id}_${Date.now()}`,
      notes: {
        userId:    req.user._id.toString(),
        packageId,
        credits:   pkg.credits,
      },
    });

    res.json({
      orderId:  order.id,
      amount:   order.amount,
      currency: order.currency,
      keyId:    process.env.RAZORPAY_KEY_ID,
      package:  pkg,
    });
  } catch (err) {
    console.error("Razorpay order error:", err);
    res.status(500).json({ message: "Payment gateway error" });
  }
});

// ── POST /api/payments/verify ─────────────────────────────────────────────────
router.post("/verify", protect, requireRole("jobgiver"), async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, packageId } = req.body;

  // Signature verification
  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  if (expectedSignature !== razorpay_signature) {
    return res.status(400).json({ message: "Payment signature verification failed" });
  }

  const pkg = PACKAGES[packageId];
  if (!pkg) return res.status(400).json({ message: "Invalid package" });

  try {
    // Add credits to user
    const user = await User.findById(req.user._id);
    user.credits += pkg.credits;
    await user.save();

    await Transaction.create({
      user:              user._id,
      type:              "credit_purchase",
      credits:           pkg.credits,
      rupees:            pkg.rupees,
      razorpayOrderId:   razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      note:              `Purchased ${pkg.credits} credits (${packageId} plan)`,
    });

    await Notification.create({
      user:    user._id,
      title:   "Credits Added! 🎉",
      message: `₹${pkg.rupees} payment confirmed. ${pkg.credits} credits added to your wallet.`,
      type:    "payment",
    });

    res.json({
      message: `Payment verified! ${pkg.credits} credits added.`,
      credits: user.credits,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── GET /api/payments/packages ────────────────────────────────────────────────
router.get("/packages", protect, (req, res) => {
  res.json({ packages: PACKAGES });
});

module.exports = router;