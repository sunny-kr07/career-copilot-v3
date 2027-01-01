import { useState } from "react";
import { CalendarPlus, Check, Plus, Trash2 } from "lucide-react";
import { saveBlob } from "../../lib/api";
import { buildTaskIcs } from "../../lib/tracker/ics";

const TASK_KINDS = [
  { id: "followup", label: "Follow-up" },
  { id: "call", label: "Call" },
  { id: "interview", label: "Interview" },
  { id: "assessment", label: "Assessment" },
  { id: "offer", label: "Offer decision" },
  { id: "other", label: "Other" },
];

const inputCls =
  "min-h-[38px] w-full rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-[#FBF8F3]/60 px-2.5 text-[13px] text-[#2B241D] outline-none hover:bg-white focus:border-[#2B241D] focus:bg-white";

export function TaskList({ application, tasks = [], onSaveTask, onCompleteTask, onDeleteTask }) {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState("followup");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;
    setSaving(true);
    try {
      const dueAt = dueTime ? new Date(`${dueDate}T${dueTime}`).toISOString() : dueDate;
      await onSaveTask({
        applicationId: application.id,
        kind,
        title: title.trim(),
        dueAt,
        doneAt: null,
        notes: "",
      });
      setTitle("");
      setDueDate("");
      setDueTime("");
    } finally {
      setSaving(false);
    }
  };

  const downloadIcs = (task) => {
    const ics = buildTaskIcs(task, application);
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const safe = (task.title || "task").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
    saveBlob(blob, `${safe}.ics`);
  };

  return (
    <div className="space-y-3">
      <form onSubmit={handleAdd} className="space-y-2">
        <div className="grid gap-2 sm:grid-cols-[130px_1fr]">
          <select aria-label="Task type" value={kind} onChange={(e) => setKind(e.target.value)} className={inputCls}>
            {TASK_KINDS.map((k) => (
              <option key={k.id} value={k.id}>{k.label}</option>
            ))}
          </select>
          <input
            aria-label="Task title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Technical screen, Follow up with recruiter"
            className={inputCls}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            aria-label="Task due date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="min-h-[38px] flex-1 rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-[#FBF8F3]/60 px-2.5 text-[13px] tabular-nums text-[#2B241D] outline-none focus:border-[#2B241D] focus:bg-white"
          />
          <input
            aria-label="Task time (optional)"
            type="time"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
            className="min-h-[38px] w-[124px] rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-[#FBF8F3]/60 px-2.5 text-[13px] tabular-nums text-[#2B241D] outline-none focus:border-[#2B241D] focus:bg-white"
          />
          <button
            type="submit"
            disabled={saving || !title.trim() || !dueDate}
            className="inline-flex min-h-[38px] items-center gap-1 rounded-[10px] bg-[#2B241D] px-3 text-[13px] font-medium text-[#FBF8F3] hover:bg-[#3d332a] disabled:opacity-50"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Add
          </button>
        </div>
      </form>

      {tasks.length === 0 ? (
        <p className="text-[13px] text-[#6B5A49]">No tasks or interviews scheduled yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {tasks.map((t) => {
            const done = Boolean(t.doneAt);
            const dueLabel = t.dueAt?.includes("T")
              ? new Date(t.dueAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
              : t.dueAt;
            return (
              <li
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-[10px] border border-[rgb(43_36_29/0.08)] bg-[#FBF8F3] px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    aria-pressed={done}
                    aria-label={done ? `Mark ${t.title} not done` : `Mark ${t.title} done`}
                    onClick={() => onCompleteTask(t.id, !done)}
                    className={`flex size-5 shrink-0 items-center justify-center rounded-[6px] border transition-colors ${
                      done
                        ? "border-[#3D6E48] bg-[#3D6E48] text-white"
                        : "border-[rgb(43_36_29/0.25)] bg-white hover:border-[#2B241D]"
                    }`}
                  >
                    {done && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}
                  </button>
                  <div className="min-w-0">
                    <p className={`truncate text-[13.5px] font-medium ${done ? "text-[#6B5A49] line-through" : "text-[#2B241D]"}`}>
                      {t.title}
                    </p>
                    <p className="text-[11.5px] tabular-nums text-[#6B5A49]">
                      {dueLabel} · {TASK_KINDS.find((k) => k.id === t.kind)?.label || t.kind}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {t.dueAt && (
                    <button
                      type="button"
                      title="Download calendar file (.ics)"
                      aria-label={`Download .ics for ${t.title}`}
                      onClick={() => downloadIcs(t)}
                      className="rounded-[6px] p-1.5 text-[#6B5A49] hover:bg-white hover:text-[#2B241D]"
                    >
                      <CalendarPlus className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Delete task"
                    aria-label={`Delete task ${t.title}`}
                    onClick={() => onDeleteTask(t.id)}
                    className="rounded-[6px] p-1.5 text-[#6B5A49] hover:bg-[#A14A3D]/10 hover:text-[#A14A3D]"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
