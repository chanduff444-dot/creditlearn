const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      minlength: 6,
      select: false, // never returned by default
    },
    googleId: { type: String, default: null },
    avatar: { type: String, default: null },

    role: {
      type: String,
      enum: ["student", "jobgiver", "admin"],
      default: "student",
    },

    // ── Credit wallet ──────────────────────────────────────────────────────────
    credits: { type: Number, default: 0, min: 0 },
    // Escrow: credits locked while task is active
    escrowCredits: { type: Number, default: 0, min: 0 },

    // ── Stats ──────────────────────────────────────────────────────────────────
    totalEarned: { type: Number, default: 0 },
    totalSpent:  { type: Number, default: 0 },
    completedTasks: { type: Number, default: 0 },
    postedTasks:    { type: Number, default: 0 },

    // ── Ratings ────────────────────────────────────────────────────────────────
    rating:      { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },

    // ── Status ─────────────────────────────────────────────────────────────────
    isVerified: { type: Boolean, default: false },
    isBanned:   { type: Boolean, default: false },

    // ── Notifications ──────────────────────────────────────────────────────────
    notificationPrefs: {
      taskUpdates:    { type: Boolean, default: true },
      creditUpdates:  { type: Boolean, default: true },
      systemAlerts:   { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

// ── Hash password before save ─────────────────────────────────────────────────
userSchema.pre("save", async function (next) {
  if (!this.isModified("password") || !this.password) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// ── Compare password ──────────────────────────────────────────────────────────
userSchema.methods.matchPassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// ── Virtual: average rating ───────────────────────────────────────────────────
userSchema.virtual("avgRating").get(function () {
  return this.ratingCount > 0
    ? (this.rating / this.ratingCount).toFixed(1)
    : "0.0";
});

module.exports = mongoose.model("User", userSchema);