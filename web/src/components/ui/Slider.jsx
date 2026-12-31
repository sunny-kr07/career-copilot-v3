import { useId } from "react";

/** Single-value slider using a native range input and the existing .range-thumb style. */
export function Slider({ label, hint, min = 0, max = 100, step = 1, value, onChange, format }) {
  const id = useId();
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-espresso">{label}</label>
        <output htmlFor={id} className="text-xs font-medium tabular-nums text-mocha">
          {format ? format(value) : value}
        </output>
      </div>
      <div className="relative h-6">
        <div className="field absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full" />
        <div
          className="absolute top-1/2 h-2 -translate-y-1/2 rounded-full bg-gradient-to-r from-champagne to-gold"
          style={{ left: 0, width: `${Math.max(0, Math.min(100, pct))}%` }}
        />
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="range-thumb absolute inset-0 h-full w-full"
        />
      </div>
      {hint && <p className="text-xs text-mocha">{hint}</p>}
    </div>
  );
}
