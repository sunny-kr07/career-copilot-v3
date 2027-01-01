import { isClosedStage, stageColor, stageLabel, stageReachedIndex, TRAIL_STAGES } from "../../lib/tracker/status";

/**
 * Audited StageTrail + status pill:
 * - Shows a scannable tinted stage pill with dot (matches reference clarity).
 * - Renders 6 crisp segmented bars below/beside it:
 *   - For active stages: fills each reached segment up to current/highest reached.
 *   - For closed stages (Rejected/Withdrawn/Ghosted): keeps reached segments in soft grey
 *     so history is visible without confusing them with active progress.
 *   - Accessible label always states both current stage and highest active stage reached.
 */
export function StageTrail({ status = "saved", events = [], showLabel = true, compact = false }) {
  const reachedIdx = stageReachedIndex(events, status);
  const closed = isClosedStage(status);
  const color = stageColor(status);
  const fillColor = closed ? "#9A9186" : color;
  const label = stageLabel(status);
  const reachedLabel = stageLabel(TRAIL_STAGES[reachedIdx]);
  const ariaLabel = closed
    ? `Stage: ${label}. Previously reached ${reachedLabel} (${reachedIdx + 1} of ${TRAIL_STAGES.length}).`
    : `Stage: ${label}. Reached ${reachedLabel}, ${reachedIdx + 1} of ${TRAIL_STAGES.length}.`;

  return (
    <span className="inline-flex flex-col items-start gap-1" aria-label={ariaLabel} title={ariaLabel}>
      {showLabel && (
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold leading-none"
          style={{
            backgroundColor: `${color}18`,
            color,
          }}
        >
          <span
            className="size-[6px] shrink-0 rounded-full"
            style={{ backgroundColor: color }}
            aria-hidden="true"
          />
          {label}
        </span>
      )}
      <span className="inline-flex items-center gap-[3px]" aria-hidden="true">
        {TRAIL_STAGES.map((stageId, i) => {
          const filled = i <= reachedIdx;
          return (
            <span
              key={stageId}
              className={`${compact ? "h-[4px] w-[10px]" : "h-[4px] w-[12px]"} rounded-full transition-colors duration-200`}
              style={{
                backgroundColor: filled ? fillColor : "rgb(43 36 29 / 0.12)",
              }}
            />
          );
        })}
      </span>
    </span>
  );
}
