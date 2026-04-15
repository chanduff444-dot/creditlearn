const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    type: {
      type: String,
      enum: [
        "credit_purchase",   // job giver buys credits via Razorpay
        "task_reward",       // student earns credits on approval
        "task_payment",      // job giver pays credits (escrow lock)
        "escrow_release",    // credits released from escrow to student
        "escrow_refund",     // credits refunded to job giver on rejection/cancel
        "redemption",        // student redeems credits to cash
        "bonus",             // admin bonus
        "penalty",           // admin penalty
      ],
      required: true,
    },

    credits:  { type: Number, required: true },   // positive = credit in, negative = credit out
    rupees:   { type: Number, default: 0 },       // INR equivalent

    // ── Razorpay refs ─────────────────────────────────────────────────────────
    razorpayOrderId:   { type: String },
    razorpayPaymentId: { type: String },

    // ── Related entities ──────────────────────────────────────────────────────
    task: { type: mongoose.Schema.Types.ObjectId, ref: "Task" },
    relatedUser: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    status: {
      type: String,
      enum: ["pending", "completed", "failed", "reversed"],
      default: "completed",
    },

    note: { type: String },
  },
  { timestamps: true }
);

transactionSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("Transaction", transactionSchema);