import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useSearchParams } from "react-router-dom";
import { Plus } from "lucide-react";
import { AddSheet } from "../../../components/tracker/AddSheet";
import { Inspector } from "../../../components/tracker/Inspector";
import { Toast } from "../../../components/tracker/Toast";
import { stageLabel } from "../../../lib/tracker/status";
import { useTracker, useTrackerDetail } from "../../../lib/tracker/useTracker";

const SUB_TABS = [
  { to: "/app/tracker", label: "Today", end: true },
  { to: "/app/tracker/all", label: "All applications", end: false },
  { to: "/app/tracker/board", label: "Board", end: false },
  { to: "/app/tracker/insights", label: "Insights", end: false },
  { to: "/app/tracker/settings", label: "Settings", end: false },
];

export default function TrackerLayout() {
  const tracker = useTracker();
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname } = useLocation();
  const selectedId = searchParams.get("a") || null;
  const detailState = useTrackerDetail(selectedId);

  const [addOpen, setAddOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const openApplication = useCallback(
    (id) => {
      const next = new URLSearchParams(searchParams);
      if (id) next.set("a", id);
      else next.delete("a");
      setSearchParams(next, { replace: false });
    },
    [searchParams, setSearchParams],
  );

  const closeInspector = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete("a");
    setSearchParams(next, { replace: false });
  }, [searchParams, setSearchParams]);

  // Global keyboard shortcuts: N = add application (disabled while typing)
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        setAddOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleCreate = async (input, opts) => {
    const res = await tracker.createApplication(input, opts);
    if (res?.application) {
      setToast({ message: `Added ${res.application.company} — ${res.application.role}.` });
      openApplication(res.application.id);
    }
    return res;
  };

  const handleChangeStatus = async (id, to) => {
    const { undo } = await tracker.changeStatus(id, to);
    if (selectedId === id) detailState.reload();
    setToast({
      message: `Stage changed to ${stageLabel(to)}.`,
      duration: 8000,
      onUndo: async () => {
        await undo();
        await tracker.reload();
        if (selectedId === id) detailState.reload();
      },
    });
  };

  const handleUpdate = async (id, patch) => {
    await tracker.updateApplication(id, patch);
    if (selectedId === id) detailState.reload();
  };

  const handleDelete = async (id) => {
    const app = tracker.applications.find((a) => a.id === id);
    const { undo } = await tracker.deleteApplication(id);
    if (selectedId === id) closeInspector();
    setToast({
      message: app ? `Deleted ${app.company}.` : "Application deleted.",
      duration: 8000,
      onUndo: async () => {
        await undo();
        await tracker.reload();
      },
    });
  };

  const handleAddNote = async (id, text) => {
    await tracker.addEvent({ applicationId: id, type: "note", text });
    if (selectedId === id) detailState.reload();
  };

  const handleAddDocument = async (doc) => {
    await tracker.addDocument(doc);
    if (selectedId === doc.applicationId) detailState.reload();
    setToast({ message: `Attached "${doc.label}".` });
  };

  const handleDeleteDocument = async (docId, label) => {
    await tracker.deleteDocument(docId);
    if (selectedId) detailState.reload();
    setToast({ message: label ? `Removed "${label}".` : "Document removed." });
  };

  const handleSaveTask = async (task) => {
    await tracker.saveTask(task);
    if (selectedId === task.applicationId) detailState.reload();
    setToast({ message: `Scheduled "${task.title}".` });
  };

  const handleCompleteTask = async (taskId, done) => {
    await tracker.completeTask(taskId, done);
    if (selectedId) detailState.reload();
  };

  const handleDeleteTask = async (taskId) => {
    await tracker.deleteTask(taskId);
    if (selectedId) detailState.reload();
    setToast({ message: "Task removed." });
  };

  return (
    <div
      className="min-w-0 space-y-5 text-[#2B241D]"
      style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif' }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold leading-[34px] tracking-[-0.02em] text-[#2B241D]">
            {pathname.endsWith("/settings")
              ? "Tracker settings"
              : pathname.endsWith("/board")
                ? "Board"
                : pathname.endsWith("/insights")
                  ? "Insights"
                  : pathname.endsWith("/all")
                    ? "All applications"
                    : "Today"}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#6B5A49]">
            Stored only in this browser. Survives closing the tab.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[10px] bg-[#2B241D] px-4 text-[14px] font-medium text-[#FBF8F3] outline-none transition-colors hover:bg-[#3d332a] focus-visible:ring-2 focus-visible:ring-[#2B241D] focus-visible:ring-offset-2"
        >
          <Plus className="size-4" aria-hidden="true" />
          Add application
        </button>
      </div>

      {/* Sub-navigation */}
      <nav aria-label="Job tracker views" className="flex flex-wrap gap-1 border-b border-[rgb(43_36_29/0.10)] pb-2">
        {SUB_TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `min-h-[36px] rounded-[10px] px-3.5 py-1.5 text-[14px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#2B241D] ${
                isActive
                  ? "bg-[#F3EEE6] text-[#2B241D]"
                  : "text-[#6B5A49] hover:bg-[#F3EEE6]/60 hover:text-[#2B241D]"
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>

      {/* Storage error banner */}
      {tracker.error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#A14A3D]/25 bg-[#A14A3D]/[0.08] px-4 py-3 text-[14px] text-[#A14A3D]"
        >
          <span>{tracker.error}</span>
          <button
            type="button"
            onClick={tracker.reload}
            className="rounded-[8px] bg-white px-3 py-1 text-[13px] font-medium text-[#2B241D] ring-1 ring-inset ring-[rgb(43_36_29/0.12)]"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main content */}
      <div className="min-w-0">
        <Outlet
          context={{
            tracker,
            selectedId,
            openApplication,
            openAdd: () => setAddOpen(true),
            onChangeStatus: handleChangeStatus,
            notify: (msg, opts) => setToast({ message: msg, ...opts }),
          }}
        />
      </div>

      {/* Application detail popup */}
      {selectedId && (
        <Inspector
          detail={detailState.detail}
          loading={detailState.loading}
          error={detailState.error}
          onClose={closeInspector}
          onUpdate={handleUpdate}
          onChangeStatus={handleChangeStatus}
          onDelete={handleDelete}
          onAddNote={handleAddNote}
          onAddDocument={handleAddDocument}
          onDeleteDocument={handleDeleteDocument}
          onSaveTask={handleSaveTask}
          onCompleteTask={handleCompleteTask}
          onDeleteTask={handleDeleteTask}
        />
      )}

      <AddSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreate={handleCreate}
        onOpenExisting={openApplication}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
