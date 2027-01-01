import { ACTIVE_STAGES, CLOSED_STAGES, stageColor, stageLabel } from "../../lib/tracker/status";

/**
 * Accessible native-select stage menu (keyboard + pointer, any stage to any stage).
 */
export function StageMenu({ value, onChange, disabled = false, label = "Change stage", className = "" }) {
  return (
    <label className={`inline-flex items-center gap-1.5 ${className}`}>
      <span className="sr-only">{label}</span>
      <span
        className="size-[7px] shrink-0 rounded-full"
        style={{ backgroundColor: stageColor(value) }}
        aria-hidden="true"
      />
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[34px] cursor-pointer rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-[#F3EEE6] px-2.5 py-1 text-[13px] font-medium text-[#2B241D] outline-none transition-colors hover:bg-[#ebe4d9] focus-visible:ring-2 focus-visible:ring-[#2B241D] disabled:opacity-50"
      >
        <optgroup label="Active">
          {ACTIVE_STAGES.map((id) => (
            <option key={id} value={id}>
              {stageLabel(id)}
            </option>
          ))}
        </optgroup>
        <optgroup label="Closed">
          {CLOSED_STAGES.map((id) => (
            <option key={id} value={id}>
              {stageLabel(id)}
            </option>
          ))}
        </optgroup>
      </select>
    </label>
  );
}
