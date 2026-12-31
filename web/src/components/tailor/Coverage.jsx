import { Check, Minus } from "lucide-react";
import { computeCoverage } from "../../lib/tailor";
import { GlassCard } from "../ui/GlassCard";

/**
 * Pure live keyword coverage card computed from jdTerms against the current preview doc.
 */
export function Coverage({ doc, jdTerms = [] }) {
  const { covered, missing, total, pct } = computeCoverage(doc, jdTerms);
  if (total === 0) return null;

  return (
    <GlassCard
      padded="none"
      className="overflow-hidden rounded-2xl border border-white/80 bg-white/65 shadow-[0_6px_24px_-16px_rgb(43_36_29/0.18)] backdrop-blur-md"
    >
      <div className="space-y-2.5 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[13.5px] font-semibold tracking-[-0.01em] text-espresso">
            Keyword coverage
          </h3>
          <span className="text-[12px] font-semibold tabular-nums text-espresso">
            {covered.length} / {total} <span className="font-normal text-mocha">({pct}%)</span>
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-sand/60" aria-hidden>
          <div
            className="h-full rounded-full bg-sage transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {covered.map((term) => (
            <span
              key={`c-${term}`}
              className="inline-flex items-center gap-1 rounded-full bg-sage/10 px-2.5 py-0.5 text-[11px] font-medium text-espresso ring-1 ring-inset ring-sage/25"
            >
              <Check className="size-3 text-sage" aria-hidden />
              {term}
            </span>
          ))}
          {missing.map((term) => (
            <span
              key={`m-${term}`}
              className="inline-flex items-center gap-1 rounded-full bg-ivory/80 px-2.5 py-0.5 text-[11px] font-medium text-mocha ring-1 ring-inset ring-sand/70"
            >
              <Minus className="size-3 text-taupe" aria-hidden />
              {term}
            </span>
          ))}
        </div>
      </div>
    </GlassCard>
  );
}
