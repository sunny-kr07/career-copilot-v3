import { SOURCE_LABELS } from "../../lib/tracker/status";
import { StageMenu } from "./StageMenu";
import { StageTrail } from "./StageTrail";

const PRIORITY_META = {
  high: { label: "High", color: "#A14A3D" },
  medium: { label: "Med", color: "#8A5F1C" },
  low: { label: "Low", color: "#3D6E48" },
};

export function ApplicationRow({ application, selected, onSelect, onChangeStatus, onKeyDown }) {
  const app = application;
  const p = app.priority ? PRIORITY_META[app.priority] : null;
  const nextTask = app._openTasks?.[0];

  return (
    <div
      role="option"
      aria-selected={selected}
      tabIndex={0}
      data-app-row={app.id}
      onClick={() => onSelect(app.id)}
      onKeyDown={onKeyDown}
      className={`group grid min-h-[64px] cursor-pointer grid-cols-1 gap-2 px-4 py-3 outline-none transition-colors md:grid-cols-[minmax(180px,1.5fr)_104px_104px_150px_76px_minmax(120px,1fr)_136px] md:items-center md:gap-3 ${
        selected ? "bg-[#F3EEE6]" : "bg-white hover:bg-[#FBF8F3]"
      } focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2B241D]`}
    >
      {/* Company / Role */}
      <div className="min-w-0">
        <p className="truncate text-[14.5px] font-semibold text-[#2B241D]">{app.company}</p>
        <p className="truncate text-[13px] text-[#6B5A49]">{app.role}</p>
      </div>

      {/* Applied Date */}
      <div className="hidden text-[13px] tabular-nums text-[#6B5A49] md:block">
        {app.appliedOn || "—"}
      </div>

      {/* Source */}
      <div className="hidden truncate text-[13px] text-[#6B5A49] md:block">
        {SOURCE_LABELS[app.source] || "Other"}
      </div>

      {/* Stage pill + audited 6-segment bar */}
      <div className="flex items-center justify-between gap-2 md:justify-start">
        <StageTrail status={app.status} events={app._events} compact />
        <span className="text-[12px] tabular-nums text-[#6B5A49] md:hidden">
          {app.appliedOn || "Not applied"}
        </span>
      </div>

      {/* Priority */}
      <div className="hidden text-[13px] md:block">
        {p ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-[#2B241D]">
            <span className="size-[6px] rounded-full" style={{ backgroundColor: p.color }} aria-hidden="true" />
            {p.label}
          </span>
        ) : (
          <span className="text-[#6B5A49]/60">—</span>
        )}
      </div>

      {/* Notes / Next task */}
      <div className="hidden truncate text-[13px] text-[#6B5A49] md:block">
        {nextTask ? nextTask.title : app.notes ? app.notes.slice(0, 60) : "—"}
      </div>

      {/* Quick Stage Menu */}
      <div className="flex justify-end">
        <StageMenu
          value={app.status}
          label={`Change stage for ${app.company} ${app.role}`}
          onChange={(to) => onChangeStatus(app.id, to)}
        />
      </div>
    </div>
  );
}
