import { ApplicationRow } from "./ApplicationRow";

export function ApplicationList({ applications, selectedId, onSelect, onChangeStatus }) {
  const handleKeyDown = (e, index, id) => {
    if (e.target.tagName === "SELECT") return;
    if (e.key === "Enter") {
      e.preventDefault();
      onSelect(id);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const nextIdx = e.key === "ArrowDown" ? index + 1 : index - 1;
      const next = applications[nextIdx];
      if (!next) return;
      const el = document.querySelector(`[data-app-row="${next.id}"]`);
      el?.focus();
    }
  };

  return (
    <div
      role="listbox"
      aria-label="Job applications"
      className="divide-y divide-[rgb(43_36_29/0.10)] overflow-hidden rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white"
    >
      {/* Desktop table header */}
      <div
        aria-hidden="true"
        className="hidden grid-cols-[minmax(180px,1.5fr)_104px_104px_150px_76px_minmax(120px,1fr)_136px] items-center gap-3 bg-[#FBF8F3] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B5A49] md:grid"
      >
        <span>Company / Role</span>
        <span>Applied</span>
        <span>Source</span>
        <span>Stage</span>
        <span>Priority</span>
        <span>Notes</span>
        <span className="text-right">Update</span>
      </div>
      {applications.map((app, i) => (
        <ApplicationRow
          key={app.id}
          application={app}
          selected={selectedId === app.id}
          onSelect={onSelect}
          onChangeStatus={onChangeStatus}
          onKeyDown={(e) => handleKeyDown(e, i, app.id)}
        />
      ))}
    </div>
  );
}
