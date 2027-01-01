import { useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { ACTIVE_STAGES, CLOSED_STAGES, isClosedStage, stageColor, stageLabel } from "../../lib/tracker/status";
import { StageMenu } from "./StageMenu";

function BoardCard({ app, onOpen, onChangeStatus }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: app.id,
    data: { status: app.status },
  });
  const nextTask = app._openTasks?.[0];

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.65 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="rounded-[12px] border border-[rgb(43_36_29/0.10)] bg-white p-3 transition-shadow hover:shadow-sm"
    >
      <div
        {...listeners}
        {...attributes}
        role="button"
        tabIndex={0}
        onClick={() => onOpen(app.id)}
        onKeyDown={(e) => {
          listeners?.onKeyDown?.(e);
          if (!e.defaultPrevented && e.key === "Enter" && !isDragging) {
            onOpen(app.id);
          }
        }}
        className="cursor-grab outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-[#2B241D]"
      >
        <p className="truncate text-[14px] font-semibold text-[#2B241D]">{app.company}</p>
        <p className="truncate text-[12.5px] text-[#6B5A49]">{app.role}</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] tabular-nums text-[#6B5A49]">
          {app.location && <span className="truncate">{app.location}</span>}
          {app.appliedOn && <span>{app.appliedOn}</span>}
          {app.priority === "high" && <span className="font-semibold text-[#A14A3D]">High</span>}
        </div>
        {nextTask && (
          <p className="mt-1.5 truncate rounded-[6px] bg-[#FBF8F3] px-2 py-1 text-[11.5px] text-[#2B241D]">
            Next: {nextTask.title}
          </p>
        )}
      </div>
      <div className="mt-2.5 flex justify-end border-t border-[rgb(43_36_29/0.06)] pt-2">
        <StageMenu
          value={app.status}
          label={`Move ${app.company} ${app.role}`}
          onChange={(to) => onChangeStatus(app.id, to)}
        />
      </div>
    </div>
  );
}

function BoardColumn({ id, label, color, items, onOpen, onChangeStatus }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[260px] w-full flex-col rounded-[14px] border p-2.5 transition-colors md:w-[250px] md:shrink-0 ${
        isOver
          ? "border-[#2B241D] bg-[#F3EEE6]"
          : "border-[rgb(43_36_29/0.10)] bg-[#FBF8F3]"
      }`}
    >
      <div className="mb-2.5 flex items-center justify-between px-1">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#2B241D]">
          <span className="size-[7px] rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
          {label}
        </span>
        <span className="text-[12px] tabular-nums text-[#6B5A49]">{items.length}</span>
      </div>
      <div className="space-y-2">
        {items.map((app) => (
          <BoardCard key={app.id} app={app} onOpen={onOpen} onChangeStatus={onChangeStatus} />
        ))}
        {items.length === 0 && (
          <p className="py-6 text-center text-[12px] text-[#6B5A49]/70">No applications</p>
        )}
      </div>
    </div>
  );
}

export function Board({ applications = [], onOpen, onChangeStatus }) {
  const [showClosed, setShowClosed] = useState(false);
  const [mobileStage, setMobileStage] = useState("saved");

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const byStage = {};
  for (const s of ACTIVE_STAGES) byStage[s] = [];
  const closedApps = [];
  for (const app of applications) {
    if (isClosedStage(app.status)) closedApps.push(app);
    else if (byStage[app.status]) byStage[app.status].push(app);
    else byStage.saved.push(app);
  }

  const handleDragEnd = (event) => {
    const { active, over } = event;
    if (!over) return;
    const targetStage = String(over.id);
    const app = applications.find((a) => a.id === active.id);
    if (!app || targetStage === "__closed__" || app.status === targetStage) return;
    onChangeStatus(app.id, targetStage);
  };

  return (
    <div className="space-y-4">
      {/* Mobile single-column stage switcher */}
      <div className="flex flex-wrap gap-1.5 md:hidden" role="group" aria-label="Board stage">
        {[...ACTIVE_STAGES, ...CLOSED_STAGES].map((id) => {
          const count = isClosedStage(id)
            ? closedApps.filter((a) => a.status === id).length
            : byStage[id].length;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={mobileStage === id}
              onClick={() => setMobileStage(id)}
              className={`rounded-full px-3 py-1 text-[12px] font-medium ring-1 ring-inset ${
                mobileStage === id
                  ? "bg-[#2B241D] text-[#FBF8F3] ring-[#2B241D]"
                  : "bg-white text-[#6B5A49] ring-[rgb(43_36_29/0.12)]"
              }`}
            >
              {stageLabel(id)} ({count})
            </button>
          );
        })}
      </div>

      {/* Mobile column */}
      <div className="md:hidden">
        <BoardColumn
          id={mobileStage}
          label={stageLabel(mobileStage)}
          color={stageColor(mobileStage)}
          items={
            isClosedStage(mobileStage)
              ? closedApps.filter((a) => a.status === mobileStage)
              : byStage[mobileStage] || []
          }
          onOpen={onOpen}
          onChangeStatus={onChangeStatus}
        />
      </div>

      {/* Desktop horizontal board */}
      <div className="hidden md:block">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <div className="flex gap-3 overflow-x-auto pb-3">
            {ACTIVE_STAGES.map((stageId) => (
              <BoardColumn
                key={stageId}
                id={stageId}
                label={stageLabel(stageId)}
                color={stageColor(stageId)}
                items={byStage[stageId]}
                onOpen={onOpen}
                onChangeStatus={onChangeStatus}
              />
            ))}

            {/* Collapsed Closed column */}
            <div className="flex w-[250px] shrink-0 flex-col rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-[#FBF8F3] p-2.5">
              <button
                type="button"
                aria-expanded={showClosed}
                onClick={() => setShowClosed((v) => !v)}
                className="flex w-full items-center justify-between px-1 py-0.5 text-[13px] font-semibold text-[#2B241D]"
              >
                <span>Closed</span>
                <span className="text-[12px] tabular-nums text-[#6B5A49]">
                  {closedApps.length} · {showClosed ? "Hide" : "Show"}
                </span>
              </button>
              {showClosed && (
                <div className="mt-2.5 space-y-2">
                  {closedApps.map((app) => (
                    <BoardCard key={app.id} app={app} onOpen={onOpen} onChangeStatus={onChangeStatus} />
                  ))}
                  {closedApps.length === 0 && (
                    <p className="py-6 text-center text-[12px] text-[#6B5A49]/70">No closed applications</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </DndContext>
      </div>
    </div>
  );
}
