const express = require("express");
const router = express.Router();
const { body, validationResult } = require("express-validator");

const Task = require("../models/Task");
const User = require("../models/User");
const Transaction = require("../models/Transaction");
const Notification = require("../models/Notification");
const { protect, requireRole } = require("../middleware/auth");

// ── Helper: create notification ───────────────────────────────────────────────
const notify = (userId, title, message, type = "task", link = "") =>
  Notification.create({ user: userId, title, message, type, link });

// ── GET /api/tasks/list ───────────────────────────────────────────────────────
router.get("/list", protect, async (req, res) => {
  try {
    const { category, status = "open", page = 1, limit = 12 } = req.query;
    const filter = { status };
    if (category && category !== "all") filter.category = category;

    const tasks = await Task.find(filter)
      .populate("postedBy", "name avatar rating ratingCount")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    const total = await Task.countDocuments(filter);
    res.json({ tasks, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── GET /api/tasks/my-tasks ───────────────────────────────────────────────────
router.get("/my-tasks", protect, async (req, res) => {
  try {
    let tasks;
    if (req.user.role === "jobgiver") {
      tasks = await Task.find({ postedBy: req.user._id })
        .populate("submissions.student", "name avatar email")
        .sort({ createdAt: -1 });
    } else {
      tasks = await Task.find({
        $or: [
          { acceptedBy: req.user._id },
          { "submissions.student": req.user._id },
        ],
      })
        .populate("postedBy", "name avatar")
        .sort({ createdAt: -1 });
    }
    res.json({ tasks });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/tasks/create ────────────────────────────────────────────────────
router.post(
  "/create",
  protect,
  requireRole("jobgiver"),
  [
    body("title").trim().notEmpty().withMessage("Title required"),
    body("description").notEmpty().withMessage("Description required"),
    body("category").notEmpty().withMessage("Category required"),
    body("creditReward").isInt({ min: 1 }).withMessage("Credit reward must be ≥1"),
    body("deadline").isISO8601().withMessage("Valid deadline required"),
    body("maxAcceptors").optional().isInt({ min: 1 }),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { title, description, category, creditReward, deadline, maxAcceptors, tags, requirements } = req.body;

    try {
      const totalCost = creditReward * (maxAcceptors || 1);
      const user = await User.findById(req.user._id);

      if (user.credits < totalCost) {
        return res.status(400).json({
          message: `Insufficient credits. Need ${totalCost}, have ${user.credits}.`,
        });
      }

      // Lock credits in escrow
      user.credits -= totalCost;
      user.escrowCredits += totalCost;
      user.totalSpent += totalCost;
      user.postedTasks += 1;
      await user.save();

      const task = await Task.create({
        title, description, category, creditReward,
        deadline, maxAcceptors: maxAcceptors || 1,
        postedBy: user._id, tags, requirements,
      });

      await Transaction.create({
        user: user._id,
        type: "task_payment",
        credits: -totalCost,
        task: task._id,
        note: `Escrow lock for task: ${title}`,
      });

      res.status(201).json({ task });
    } catch (err) {
      res.status(500).json({ message: err.message });
    }
  }
);

// ── POST /api/tasks/accept ────────────────────────────────────────────────────
router.post("/accept", protect, requireRole("student"), async (req, res) => {
  const { taskId } = req.body;
  try {
    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.status !== "open") return res.status(400).json({ message: "Task is no longer open" });
    if (task.acceptedBy.includes(req.user._id)) {
      return res.status(400).json({ message: "Already accepted this task" });
    }
    if (task.currentAcceptors >= task.maxAcceptors) {
      return res.status(400).json({ message: "Task slots are full" });
    }
    if (new Date(task.deadline) < new Date()) {
      return res.status(400).json({ message: "Task deadline has passed" });
    }

    task.acceptedBy.push(req.user._id);
    task.currentAcceptors += 1;
    if (task.currentAcceptors >= task.maxAcceptors) task.status = "in_progress";
    await task.save();

    // Notify job giver
    await notify(
      task.postedBy,
      "Task Accepted",
      `${req.user.name} accepted your task: "${task.title}"`,
      "task",
      `/dashboard/tasks/${task._id}`
    );

    res.json({ message: "Task accepted!", task });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/tasks/submit ────────────────────────────────────────────────────
router.post("/submit", protect, requireRole("student"), async (req, res) => {
  const { taskId, content, attachmentUrl } = req.body;
  if (!content) return res.status(400).json({ message: "Submission content required" });

  try {
    const task = await Task.findById(taskId);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (!task.acceptedBy.includes(req.user._id)) {
      return res.status(403).json({ message: "You have not accepted this task" });
    }

    const alreadySubmitted = task.submissions.find(
      (s) => s.student.toString() === req.user._id.toString()
    );
    if (alreadySubmitted) return res.status(400).json({ message: "Already submitted" });

    task.submissions.push({ student: req.user._id, content, attachmentUrl });
    await task.save();

    await notify(
      task.postedBy,
      "New Submission",
      `${req.user.name} submitted work for: "${task.title}"`,
      "task"
    );

    res.json({ message: "Submitted successfully!" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/tasks/approve ───────────────────────────────────────────────────
router.post("/approve", protect, requireRole("jobgiver"), async (req, res) => {
  const { taskId, submissionId, approved, feedback, rating } = req.body;

  try {
    const task = await Task.findById(taskId).populate("postedBy");
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.postedBy._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not your task" });
    }

    const submission = task.submissions.id(submissionId);
    if (!submission) return res.status(404).json({ message: "Submission not found" });
    if (submission.status !== "pending") {
      return res.status(400).json({ message: "Submission already reviewed" });
    }

    submission.status = approved ? "approved" : "rejected";
    submission.feedback = feedback || "";
    if (rating) submission.rating = rating;

    if (approved) {
      // Release escrow: transfer credits to student
      const student = await User.findById(submission.student);
      student.credits += task.creditReward;
      student.totalEarned += task.creditReward;
      student.completedTasks += 1;

      // Update student rating
      if (rating) {
        student.rating += rating;
        student.ratingCount += 1;
      }

      await student.save();

      // Reduce job giver escrow
      const jobgiver = await User.findById(req.user._id);
      jobgiver.escrowCredits = Math.max(0, jobgiver.escrowCredits - task.creditReward);
      await jobgiver.save();

      await Transaction.create({
        user: submission.student,
        type: "task_reward",
        credits: task.creditReward,
        rupees: task.creditReward * 0.5,
        task: task._id,
        relatedUser: req.user._id,
        note: `Earned from task: ${task.title}`,
      });

      await Transaction.create({
        user: req.user._id,
        type: "escrow_release",
        credits: -task.creditReward,
        task: task._id,
        note: `Escrow released for task: ${task.title}`,
      });

      await notify(
        submission.student,
        "🎉 Task Approved!",
        `Your submission for "${task.title}" was approved! +${task.creditReward} credits earned.`,
        "credit"
      );
    } else {
      await notify(
        submission.student,
        "Task Rejected",
        `Your submission for "${task.title}" was rejected. Feedback: ${feedback || "No feedback"}`,
        "task"
      );
    }

    // Check if all slots filled or all approved
    const allDone = task.submissions.every((s) => s.status !== "pending");
    if (allDone && task.submissions.length >= task.currentAcceptors) {
      task.status = "completed";
    }

    await task.save();
    res.json({ message: `Submission ${approved ? "approved" : "rejected"}!`, task });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── GET /api/tasks/:id ────────────────────────────────────────────────────────
router.get("/:id", protect, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate("postedBy", "name avatar email rating ratingCount credits")
      .populate("submissions.student", "name avatar email");
    if (!task) return res.status(404).json({ message: "Task not found" });
    res.json({ task });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── DELETE /api/tasks/:id (cancel) ────────────────────────────────────────────
router.delete("/:id", protect, requireRole("jobgiver"), async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not your task" });
    }
    if (task.status !== "open") {
      return res.status(400).json({ message: "Cannot cancel a task in progress" });
    }

    // Refund escrow
    const refund = task.creditReward * task.maxAcceptors;
    const user = await User.findById(req.user._id);
    user.credits += refund;
    user.escrowCredits = Math.max(0, user.escrowCredits - refund);
    await user.save();

    task.status = "cancelled";
    await task.save();

    await Transaction.create({
      user: req.user._id,
      type: "escrow_refund",
      credits: refund,
      task: task._id,
      note: `Refund for cancelled task: ${task.title}`,
    });

    res.json({ message: "Task cancelled. Credits refunded." });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;