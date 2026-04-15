import { useState, useEffect, useCallback } from "react";
import API from "../api/axios";
import {
  Briefcase, Wallet, Zap, ClipboardList, Loader2, Plus, RefreshCw,
  CheckCircle2, XCircle, AlertCircle, ChevronDown, ChevronUp, Users, FileText,
} from "lucide-react";

const STATUS_META = {
  open:        { label: "Open",        color: "text-emerald-400", bg: "bg-emerald-400/10 border-emerald-400/20" },
  in_progress: { label: "In Progress", color: "text-amber-400",   bg: "bg-amber-400/10   border-amber-400/20"  },
  closed:      { label: "Closed",      color: "text-slate-400",   bg: "bg-slate-400/10   border-slate-400/20"  },
  completed:   { label: "Completed",   color: "text-blue-400",    bg: "bg-blue-400/10    border-blue-400/20"   },
};

const CATEGORIES = [
  "writing","design","data-entry","research",
  "social-media","testing","development","marketing","other",
];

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
        <span className="rounded-xl bg-slate-800/60 p-2.5"><Icon size={20} /></span>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || { label: status, color: "text-slate-400", bg: "bg-slate-400/10 border-slate-400/20" };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.color} ${meta.bg}`}>
      {meta.label}
    </span>
  );
}

function SectionHeader({ title, onRefresh, loading }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-base font-semibold text-white">{title}</h2>
      <button onClick={onRefresh} disabled={loading}
        className="flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-slate-400 transition hover:bg-slate-700 hover:text-white disabled:opacity-50">
        <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Refresh
      </button>
    </div>
  );
}

// ── Create Task Form ──────────────────────────────────────────────────────────
// FIXES: Added category + deadline fields; renamed maxWorkers → maxAcceptors

function CreateTaskForm({ onCreated }) {
  const INIT = { title: "", description: "", category: "", creditReward: "", maxAcceptors: "", deadline: "" };
  const [form, setForm]       = useState(INIT);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  const [success, setSuccess] = useState(false);

  const handleChange = (e) => setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title || !form.description || !form.category || !form.creditReward || !form.maxAcceptors || !form.deadline) {
      setError("All fields are required."); return;
    }
    setLoading(true); setError(null); setSuccess(false);
    try {
      await API.post("/tasks/create", {
        title: form.title, description: form.description, category: form.category,
        creditReward: Number(form.creditReward), maxAcceptors: Number(form.maxAcceptors),
        deadline: form.deadline,
      });
      setForm(INIT); setSuccess(true); onCreated?.();
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err?.response?.data?.message || err?.response?.data?.errors?.[0]?.msg || "Failed to create task.");
    } finally { setLoading(false); }
  };

  return (
    <div>
      <h2 className="mb-4 text-base font-semibold text-white">Create New Task</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Task Title</label>
            <input name="title" value={form.title} onChange={handleChange} placeholder="e.g. Write a product review"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500 transition" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Description</label>
            <textarea name="description" value={form.description} onChange={handleChange} rows={3} placeholder="Describe what needs to be done…"
              className="w-full resize-none rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500 transition" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Category</label>
            <select name="category" value={form.category} onChange={handleChange}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-3 text-sm text-white outline-none focus:border-emerald-500 transition">
              <option value="" disabled>Select a category…</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1).replace("-", " ")}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Credit Reward</label>
            <input name="creditReward" type="number" min="1" value={form.creditReward} onChange={handleChange} placeholder="50"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500 transition" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Max Acceptors</label>
            <input name="maxAcceptors" type="number" min="1" value={form.maxAcceptors} onChange={handleChange} placeholder="10"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500 transition" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-400">Deadline</label>
            <input name="deadline" type="datetime-local" value={form.deadline} onChange={handleChange}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/60 px-4 py-3 text-sm text-white outline-none focus:border-emerald-500 transition" />
          </div>
        </div>
        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
            <AlertCircle size={15} /> {error}
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-sm text-emerald-400">
            <CheckCircle2 size={15} /> Task created successfully!
          </div>
        )}
        <button type="submit" disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-60">
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
          {loading ? "Creating…" : "Create Task"}
        </button>
      </form>
    </div>
  );
}

// ── My Tasks + Submissions ────────────────────────────────────────────────────
// FIX: Changed /tasks/list → /tasks/my-tasks

function MyTasksPanel({ refreshTrigger }) {
  const [tasks, setTasks]         = useState([]);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState(null);
  const [expanded, setExpanded]   = useState({});
  const [approving, setApproving] = useState(null);

  const fetchTasks = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const { data } = await API.get("/tasks/my-tasks"); // FIXED
      setTasks(Array.isArray(data) ? data : data.tasks ?? []);
    } catch { setError("Failed to load your tasks."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchTasks(); }, [fetchTasks, refreshTrigger]);

  const toggleExpand = (id) => setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleApprove = async (taskId, submissionId, approved) => {
    const key = `${taskId}_${submissionId}`;
    setApproving(key);
    try {
      await API.post("/tasks/approve", { taskId, submissionId, approved, feedback: approved ? "" : "Rejected by jobgiver." });
      setTasks((prev) => prev.map((t) =>
        t._id !== taskId ? t : {
          ...t, submissions: (t.submissions || []).map((s) =>
            s._id === submissionId ? { ...s, status: approved ? "approved" : "rejected" } : s
          ),
        }
      ));
    } catch (err) { alert(err?.response?.data?.message || "Action failed."); }
    finally { setApproving(null); }
  };

  return (
    <div>
      <SectionHeader title="My Tasks" onRefresh={fetchTasks} loading={loading} />
      {loading && <div className="flex items-center justify-center py-12"><Loader2 className="animate-spin text-emerald-400" size={28} /></div>}
      {error && !loading && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          <AlertCircle size={16} /> {error}
        </div>
      )}
      {!loading && !error && tasks.length === 0 && (
        <div className="rounded-xl border border-slate-700 bg-slate-800/40 py-12 text-center text-sm text-slate-500">
          No tasks created yet. Use the form to post your first task.
        </div>
      )}
      <div className="space-y-4">
        {tasks.map((task) => {
          const subs      = task.submissions || [];
          const pending   = subs.filter((s) => s.status === "pending");
          const isExpanded = expanded[task._id];
          return (
            <div key={task._id} className="rounded-2xl border border-slate-700/60 bg-slate-800/50 transition hover:border-slate-600">
              <div className="flex items-start justify-between gap-3 p-5">
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-white">{task.title}</p>
                    <StatusBadge status={task.status || "open"} />
                    {pending.length > 0 && (
                      <span className="rounded-full bg-amber-400/10 border border-amber-400/20 px-2 py-0.5 text-xs font-bold text-amber-400">
                        {pending.length} pending
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-400">{task.description}</p>
                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><Users size={12} />{task.currentAcceptors || 0} / {task.maxAcceptors} acceptors</span>
                    <span className="flex items-center gap-1 text-emerald-400 font-semibold"><Wallet size={12} />{task.creditReward} credits / worker</span>
                    <span className="flex items-center gap-1"><FileText size={12} />{subs.length} submission{subs.length !== 1 ? "s" : ""}</span>
                  </div>
                </div>
                {subs.length > 0 && (
                  <button onClick={() => toggleExpand(task._id)}
                    className="mt-1 flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-700 px-3 py-2 text-xs text-slate-300 transition hover:bg-slate-600">
                    {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />} Submissions
                  </button>
                )}
              </div>
              {isExpanded && subs.length > 0 && (
                <div className="border-t border-slate-700 px-5 pb-5 pt-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-400">Student Submissions</p>
                  <div className="space-y-3">
                    {subs.map((sub) => {
                      const key = `${task._id}_${sub._id}`;
                      const isApproved = sub.status === "approved";
                      const isRejected = sub.status === "rejected";
                      return (
                        <div key={sub._id} className="rounded-xl border border-slate-700 bg-slate-900/60 p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-700 text-xs font-bold text-white">
                                  {sub.student?.name?.[0]?.toUpperCase() || "S"}
                                </div>
                                <p className="text-sm font-medium text-white">{sub.student?.name || "Student"}</p>
                              </div>
                              <p className="mt-1 break-all text-sm text-slate-400 leading-relaxed">{sub.content || "—"}</p>
                            </div>
                            <div className="shrink-0 flex flex-col items-end gap-2">
                              {isApproved && (
                                <span className="flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-400">
                                  <CheckCircle2 size={11} /> Approved
                                </span>
                              )}
                              {isRejected && (
                                <span className="flex items-center gap-1 rounded-full border border-red-500/20 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-400">
                                  <XCircle size={11} /> Rejected
                                </span>
                              )}
                              {!isApproved && !isRejected && (
                                <div className="flex gap-2">
                                  <button onClick={() => handleApprove(task._id, sub._id, true)} disabled={approving === key}
                                    className="flex items-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-400 transition hover:bg-emerald-500 hover:text-white disabled:opacity-50">
                                    {approving === key ? <Loader2 size={11} className="animate-spin" /> : <CheckCircle2 size={11} />} Approve
                                  </button>
                                  <button onClick={() => handleApprove(task._id, sub._id, false)} disabled={approving === key}
                                    className="flex items-center gap-1.5 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-400 transition hover:bg-red-500 hover:text-white disabled:opacity-50">
                                    <XCircle size={11} /> Reject
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────────────────────

export default function JobgiverDashboard() {
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const [tasks, setTasks]                   = useState([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  useEffect(() => {
    API.get("/tasks/my-tasks") // FIXED
      .then(({ data }) => setTasks(Array.isArray(data) ? data : data.tasks ?? []))
      .catch(() => {});
  }, [refreshTrigger]);

  const triggerRefresh = () => setRefreshTrigger((n) => n + 1);

  const allSubs    = tasks.flatMap((t) => t.submissions || []);
  const pending    = allSubs.filter((s) => s.status === "pending");
  const active     = tasks.filter((t) => t.status === "open" || t.status === "in_progress");
  const totalSpent = tasks.reduce((acc, t) => {
    const approved = (t.submissions || []).filter((s) => s.status === "approved").length;
    return acc + approved * (t.creditReward || 0);
  }, 0);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500 text-white font-bold text-sm shadow-lg shadow-purple-500/20">
              {user.name?.[0]?.toUpperCase() || "J"}
            </div>
            <div>
              <p className="text-xs text-slate-400">Jobgiver Portal</p>
              <p className="text-sm font-semibold text-white">{user.name || "Jobgiver"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-purple-500/20 bg-purple-500/10 px-4 py-2">
            <Wallet size={15} className="text-purple-400" />
            <span className="text-sm font-bold text-purple-400">{user.credits ?? 0}</span>
            <span className="text-xs text-slate-400">credits</span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white">Jobgiver Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">Post tasks, review submissions, and approve work.</p>
        </div>
        <div className="mb-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard icon={Briefcase}     label="Tasks Posted"      value={tasks.length}   accent="purple"  />
          <StatCard icon={Wallet}        label="Credits Spent"     value={totalSpent}     accent="amber"   />
          <StatCard icon={Zap}           label="Active Tasks"      value={active.length}  accent="emerald" />
          <StatCard icon={ClipboardList} label="Pending Approvals" value={pending.length} accent="blue"    />
        </div>
        <div className="grid gap-8 lg:grid-cols-[400px_1fr]">
          <section className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm self-start">
            <CreateTaskForm onCreated={triggerRefresh} />
          </section>
          <section className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur-sm">
            <MyTasksPanel refreshTrigger={refreshTrigger} />
          </section>
        </div>
      </main>
    </div>
  );
}