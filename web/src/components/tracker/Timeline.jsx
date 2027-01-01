import { stageColor, stageLabel } from "../../lib/tracker/status";

function formatTimestamp(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso || "";
  }
}

export function Timeline({ events = [] }) {
  if (!events.length) {
    return <p className="text-[13px] text-[#6B5A49]">No activity recorded yet.</p>;
  }

  return (
    <ol className="space-y-3">
      {events.map((ev) => {
        const isStatus = ev.type === "status";
        const dotColor = isStatus ? stageColor(ev.to) : "#6B5A49";
        let title = ev.text || "Activity";
        if (isStatus) {
          title = ev.from
            ? `Moved from ${stageLabel(ev.from)} to ${stageLabel(ev.to)}`
            : ev.text || `Added as ${stageLabel(ev.to)}`;
        }
        return (
          <li key={ev.id} className="flex items-start gap-3">
            <span
              className="mt-[7px] size-[7px] shrink-0 rounded-full"
              style={{ backgroundColor: dotColor }}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] leading-snug text-[#2B241D]">{title}</p>
              <p className="mt-0.5 text-[12px] tabular-nums text-[#6B5A49]">{formatTimestamp(ev.at)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
