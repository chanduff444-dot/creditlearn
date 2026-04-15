const mongoose = require("mongoose");

const submissionSchema = new mongoose.Schema({
  student:     { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  submittedAt: { type: Date, default: Date.now },
  content:     { type: String, required: true },     // text / link
  attachmentUrl: { type: String },
  status: {
    type: String,
    enum: ["pending", "approved", "rejected"],
    default: "pending",
  },
  feedback: { type: String },
  rating:   { type: Number, min: 1, max: 5 },
});

const taskSchema = new mongoose.Schema(
  {
    title:       { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, maxlength: 5000 },
    category: {
      type: String,
      enum: [
        "writing", "design", "data-entry", "research",
        "social-media", "testing", "development", "marketing", "other",
      ],
      required: true,
    },

    // ── Credits ────────────────────────────────────────────────────────────────
    creditReward: { type: Number, required: true, min: 1 },

    // ── Poster ────────────────────────────────────────────────────────────────
    postedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // ── Slots ─────────────────────────────────────────────────────────────────
    maxAcceptors:     { type: Number, default: 1, min: 1 },
    currentAcceptors: { type: Number, default: 0 },

    // ── Acceptors list ────────────────────────────────────────────────────────
    acceptedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    // ── Deadline ──────────────────────────────────────────────────────────────
    deadline: { type: Date, required: true },

    // ── Status ────────────────────────────────────────────────────────────────
    status: {
      type: String,
      enum: ["open", "in_progress", "completed", "cancelled", "expired"],
      default: "open",
    },

    // ── Submissions ───────────────────────────────────────────────────────────
    submissions: [submissionSchema],

    // ── Tags ──────────────────────────────────────────────────────────────────
    tags: [{ type: String }],

    // ── Requirements ──────────────────────────────────────────────────────────
    requirements: { type: String },
  },
  { timestamps: true }
);

// Index for fast queries
taskSchema.index({ status: 1, category: 1 });
taskSchema.index({ postedBy: 1 });
taskSchema.index({ deadline: 1 });

module.exports = mongoose.model("Task", taskSchema);