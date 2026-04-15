import { useState, useEffect, useCallback } from "react";
import API from "../api/axios";
import {
  Wallet,
  CheckCircle2,
  ClipboardList,
  Zap,
  Loader2,
  ChevronRight,
  Send,
  RefreshCw,
  AlertCircle,
  Trophy,
  Clock,
  XCircle,
} from "lucide-react";

// ── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_META = {
  accepted:  { label: "In Progress", icon: Clock,       color: "text-amber-400",  bg: "bg-amber-400/10  border-amber-400/20" },
  submitted: { label: "Submitted",   icon: Send,         color: "text-blue-400",   bg: "bg-blue-400/10   border-blue-400/20" },
  completed: { label: "Completed",   icon: CheckCircle2, color: "text-emerald-400",bg: "bg-emerald-400/10 border-emerald-400/20" },
  rejected:  { label: "Rejected",    icon: XCircle,      color: "text-red-400",    bg: "bg-red-400/10    border-red-400/20" },
};

// ── Sub-components ────────────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, accent = "emerald" }) {
  const accents = {
    emerald: "from-emerald-500/20 to-emerald-500/5 border-emerald-500/20 text-emerald-400",
    amber:   "from-amber-500/20   to-amber-500/5   border-amber-500/20   text-amber-400",
    blue:    "from-blue-500/20    to-blue-500/5    border-blue-500/20    text-blue-400",
    purple:  "from-purple-500/20  to-purple-500/5  border-purple-500/20  text-purple-400",
  };
  return (
    <div className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br p-5 ${accents[accent]}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-bold text-white">{value ?? "—"}</p>
        </div>
        <span className="rounded-xl p-2.5 bg-slate-800/60">
          <Icon size={20} />
        </span>
      </div>
    </div>
  );
}

function Badge({ status }) {
  const meta = STATUS_META[status] || { label: status, icon: ClipboardList, color: "text-slate-400", bg: "bg-slate-400/10 border-slate-400/20" };
  const Icon = meta.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.color} ${meta.bg}`}>
      <Icon size={11} />
      {meta.label}
    </span>
  );
}

function SectionHeader({ title, onRefresh, loading }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-base font-semibold text-white">{title}</h2>
      <button
        onClick={onRefresh}
        disabled={loading}
        className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-slate-400 transition hover:bg-slate-700 hover:text-white disabled:opacity-50"
      >
        <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
        Refresh
      </button>
    </div>
  );
}

// ── Available Tasks ───────────────────────────────────────────────────────────

function AvailableTasks({ onAccepted }) {
  const [tasks, setTasks]         = useState([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState(null);
  const [accepting, setAccepting] = useState(null);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await API.get("/tasks/list");
      setTasks(Array.isArray(data) ? data : data.tasks ?? []);
    } catch {
      setError("Failed to load tasks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTasks(); }, [fetchTasks]);

  const handleAccept = async (taskId) => {
    setAccepting(taskId);
    try {
      await API.post("/tasks/accept", { taskId });
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      onAccepted?.();
    } catch (err) {
      alert(err?.response?.data?.message || "Could not accept task.");
    } finally {
      setAccepting(null);
    }
  };

  return (
    <div>
      <SectionHeader title="Available Tasks" onRefresh={fetchTasks} loading={loading} />
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="animate-spin text-emerald-400" size={28} />
        </div>
      )}
      {error && !loading && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertCircle size={16} /> {error}
        </div>
      )}
      {!loading && !error && tasks.length === 0 && (
        <div className="rounded-xl border border-slate-700 bg-slate-800/40 py-12 text-center text-sm text-slate-500">
          No available tasks right now.
        </div>
      )}
      <div className="space-y-3">
        {tasks.map((task) => (
          <div
            key={task._id}
            className="group flex flex-col gap-3 rounded-2xl border border-slate-700/60 bg-slate-800/50 p-5 transition hover:border-emerald-500/30 hover:bg-slate-800 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-white">{task.title}</h3>
                <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-bold text-emerald-400 border border-emerald-500/20">
                  +{task.creditReward} credits
                </span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{task.description}</p>
            </div>
            <button
              onClick={() => handleAccept(task._id)}
              disabled={accepting === task._id}
              className="flex shrink-0 items-center gap-2 self-start rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-400 disabled:opacity-60 sm:mt-0"
            >
              {accepting === task._id ? <Loader2 size={14} className="animate-spin" /> : <ChevronRight size={14} />}
              Accept
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── My Tasks ─────────────────────────────────────────────────────────────────

function MyTasks({ refreshTrigger }) {
  const [tasks, setTasks]           = useState([]);
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState(null);
  const [submitting, setSubmitting] = useState(null);
  const [inputs, setInputs]         = useState({});

  const fetchMyTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await API.get("/tasks/my-tasks");
      setTasks(Array.isArray(data) ? data : data.tasks ?? []);
    } catch {
      setError("Failed to load your tasks.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchMyTasks(); }, [fetchMyTasks, refreshTrigger]);

  const handleSubmit = async (taskId) => {
    const content = inputs[taskId]?.trim();
    if (!content) return;
    setSubmitting(taskId);
    try {
      // FIX: Backend expects field name "content", not "submission"
      await API.post("/tasks/submit", { taskId, content });
      setTasks((prev) =>
        prev.map((t) => (t._id === taskId ? { ...t, status: "submitted" } : t))
      );
      setInputs((prev) => ({ ...prev, [taskId]: "" }));
    } catch (err) {
      alert(err?.response?.data?.message || "Submission failed.");
    } finally {
      setSubmitting(null);
    }
  };

  const grouped = {
    accepted:  tasks.filter((t) => t.status === "accepted"),
    submitted: tasks.filter((t) => t.status === "submitted"),
    completed: tasks.filter((t) => t.status === "completed"),
    rejected:  tasks.filter((t) => t.status === "rejected"),
  };

  return (
    <div>
      <SectionHeader title="My Tasks" onRefresh={fetchMyTasks} loading={loading} />
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="animate-spin text-emerald-400" size={28} />
        </div>
      )}
      {error && !loading && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertCircle size={16} /> {error}
        </div>
      )}
      {!loading && !error && tasks.length === 0 && (
        <div className="rounded-xl border border-slate-700 bg-slate-800/40 py-12 text-center text-sm text-slate-500">
          You haven't accepted any tasks yet.
        </div>
      )}

      {(["accepted", "submitted", "completed", "rejected"]).map((status) => {
        const group = grouped[status];
        if (!group.length) return null;
        const meta = STATUS_META[status];
        return (
          <div key={status} className="mb-6">
            <h3 className={`mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-widest ${meta.color}`}>
              <meta.icon size={13} />
              {meta.label} · {group.length}
            </h3>
            <div className="space-y-3">
              {group.map((task) => (
                <div
                  key={task._id}
                  className={`rounded-2xl border p-5 transition ${meta.bg}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-white">{task.title}</p>
                      <p className="mt-1 text-sm text-slate-400">{task.description}</p>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1.5">
                      <Badge status={task.status} />
                      <span className="text-xs font-semibold text-emerald-400">+{task.creditReward} cr</span>
                    </div>
                  </div>

                  {status === "accepted" && (
                    <div className="mt-4 flex gap-2">
                      <input
                        type="text"
                        value={inputs[task._id] || ""}
                        onChange={(e) =>
                          setInputs((prev) => ({ ...prev, [task._id]: e.target.value }))
                        }
                        placeholder="Paste submission link or text…"
                        className="flex-1 rounded-xl border border-slate-600 bg-slate-900/60 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500 transition"
                      />
                      <button
                        onClick={() => handleSubmit(task._id)}
                        disabled={submitting === task._id || !inputs[task._id]?.trim()}
                        className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-400 disabled:opacity-50"
                      >
                        {submitting === task._id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Send size={14} />
                        )}
                        Submit
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────

export default function StudentDashboard() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const [myTasks, setMyTasks]               = useState([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    API.get("/tasks/my-tasks")
      .then(({ data }) => setMyTasks(Array.isArray(data) ? data : data.tasks ?? []))
      .catch(() => {});
  }, [refreshTrigger]);

  const triggerRefresh = () => setRefreshTrigger((n) => n + 1);

  const stats = {
    credits:   user.credits ?? 0,
    completed: myTasks.filter((t) => t.status === "completed").length,
    active:    myTasks.filter((t) => t.status === "accepted").length,
    submitted: myTasks.filter((t) => t.status === "submitted").length,
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Top bar */}
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-500/20">
              {user.name?.[0]?.toUpperCase() || "S"}
            </div>
            <div>
              <p className="text-xs text-slate-400">Welcome back</p>
              <p className="text-sm font-semibold text-white">{user.name || "Student"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2">
            <Wallet size={15} className="text-emerald-400" />
            <span className="text-sm font-bold text-emerald-400">{stats.credits}</span>
            <span className="text-xs text-slate-400">credits</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Page title */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white">Student Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">Accept tasks, submit work, and earn credits.</p>
        </div>

        {/* Stats */}
        <div className="mb-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={Wallet}        label="Total Credits"     value={stats.credits}   accent="emerald" />
          <StatCard icon={Trophy}        label="Tasks Completed"   value={stats.completed} accent="purple"  />
          <StatCard icon={Zap}           label="Active Tasks"      value={stats.active}    accent="amber"   />
          <StatCard icon={ClipboardList} label="Awaiting Approval" value={stats.submitted} accent="blue"    />
        </div>

        {/* Content grid */}
        <div className="grid gap-8 lg:grid-cols-2">
          <section className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm">
            <AvailableTasks onAccepted={triggerRefresh} />
          </section>
          <section className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm">
            <MyTasks refreshTrigger={refreshTrigger} />
          </section>
        </div>
      </main>
    </div>
  );
}