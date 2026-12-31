import { Check, RotateCcw } from "lucide-react";
import { cn } from "../../lib/cn";
import {
  ACCENT_PRESETS,
  BULLET_OPTIONS,
  DATE_ALIGN_OPTIONS,
  DIVIDER_OPTIONS,
  FONT_OPTIONS,
  PAPER_MM,
  TEMPLATE_PRESETS,
  getTemplatePreset,
  templateHasSidebar,
} from "../../lib/tailor";
import { Button } from "../ui/Button";
import { GlassCard } from "../ui/GlassCard";
import { Select } from "../ui/Select";
import { Slider } from "../ui/Slider";
import { Switch } from "../ui/Switch";

const PAPER_OPTIONS = Object.entries(PAPER_MM).map(([value, info]) => ({
  value,
  label: info.label,
}));

const Line = ({ className, style }) => (
  <div className={cn("h-[2px] rounded-full bg-espresso/15", className)} style={style} />
);

const MiniHeading = ({ accent, bar = false, center = false, line = true }) => (
  <div className={cn("space-y-[2px]", center && "flex flex-col items-center")}>
    <div className={cn("flex items-center gap-[3px]", center && "justify-center")}>
      {bar && <span className="h-[5px] w-[2px] rounded-full" style={{ backgroundColor: accent }} />}
      <div className="h-[2.5px] w-[34%] rounded-full" style={{ backgroundColor: accent, opacity: 0.78 }} />
    </div>
    {line && <div className="h-[1px] w-full" style={{ backgroundColor: accent, opacity: 0.22 }} />}
  </div>
);

/** Miniature paper preview mirroring each template's real column & header geometry. */
function TemplateThumb({ id, accent }) {
  if (id === "slate") {
    return (
      <div className="flex h-full w-full overflow-hidden bg-white">
        <div className="flex w-[34%] flex-col gap-[5px] p-[7px]" style={{ backgroundColor: accent }}>
          <div className="h-[6px] w-[72%] rounded-[1px] bg-white/85" />
          <div className="space-y-[2px]">
            <div className="h-[1.5px] w-[90%] rounded-full bg-white/45" />
            <div className="h-[1.5px] w-[75%] rounded-full bg-white/45" />
            <div className="h-[1.5px] w-[82%] rounded-full bg-white/45" />
          </div>
          <div className="mt-[3px] h-[2px] w-[55%] rounded-full bg-white/75" />
          <div className="space-y-[2.5px]">
            <div className="h-[1.5px] w-[80%] rounded-full bg-white/40" />
            <div className="h-[1.5px] w-[65%] rounded-full bg-white/40" />
            <div className="h-[1.5px] w-[76%] rounded-full bg-white/40" />
            <div className="h-[1.5px] w-[58%] rounded-full bg-white/40" />
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-[6px] p-[7px]">
          <div>
            <div className="h-[5px] w-[65%] rounded-[1px] bg-espresso/75" />
            <div className="mt-[2px] h-[2px] w-[42%] rounded-full bg-espresso/25" />
          </div>
          <MiniHeading accent={accent} />
          <div className="space-y-[2.5px]">
            <Line className="w-full" />
            <Line className="w-[88%]" />
            <Line className="w-[74%]" />
          </div>
          <MiniHeading accent={accent} />
          <div className="space-y-[2.5px]">
            <Line className="w-[92%]" />
            <Line className="w-[80%]" />
          </div>
        </div>
      </div>
    );
  }

  if (id === "margin") {
    return (
      <div className="flex h-full w-full flex-col gap-[5px] bg-white p-[7px]">
        <div className="flex items-end justify-between border-b pb-[4px]" style={{ borderColor: `${accent}26` }}>
          <div className="space-y-[2px] w-[60%]">
            <div className="h-[5px] w-[78%] rounded-[1px]" style={{ backgroundColor: accent }} />
            <div className="h-[2px] w-[48%] rounded-full bg-espresso/25" />
          </div>
          <div className="h-[2px] w-[28%] rounded-full bg-espresso/20" />
        </div>
        <div className="flex flex-1 gap-[6px]">
          <div className="flex w-[32%] flex-col gap-[4px] border-r pr-[5px]" style={{ borderColor: `${accent}1a` }}>
            <div className="h-[2px] w-[68%] rounded-full" style={{ backgroundColor: accent, opacity: 0.7 }} />
            <Line className="w-[90%]" />
            <Line className="w-[76%]" />
            <Line className="w-[82%]" />
            <div className="mt-[3px] h-[2px] w-[60%] rounded-full" style={{ backgroundColor: accent, opacity: 0.7 }} />
            <Line className="w-[85%]" />
            <Line className="w-[65%]" />
          </div>
          <div className="flex flex-1 flex-col gap-[5px] pl-[2px]">
            <MiniHeading accent={accent} line={false} />
            <div className="relative space-y-[5px] border-l pl-[5px]" style={{ borderColor: `${accent}35` }}>
              {[0, 1].map((idx) => (
                <div key={idx} className="relative space-y-[2px]">
                  <span
                    className="absolute -left-[7.5px] top-[1px] size-[4px] rounded-full"
                    style={{ backgroundColor: accent }}
                  />
                  <Line className="w-[62%] bg-espresso/45" />
                  <Line className="w-full" />
                  <Line className="w-[84%]" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (id === "split") {
    return (
      <div className="flex h-full w-full flex-col gap-[5px] bg-white p-[7px]">
        <div className="flex items-start justify-between gap-[4px] border-b pb-[4px]" style={{ borderColor: `${accent}26` }}>
          <div className="w-[62%] space-y-[2px]">
            <div className="h-[5.5px] w-[82%] rounded-[1px]" style={{ backgroundColor: accent }} />
            <div className="h-[2px] w-[52%] rounded-full bg-espresso/25" />
          </div>
          <div className="flex w-[26%] flex-col items-end gap-[2px] rounded-[2px] p-[3px]" style={{ backgroundColor: accent }}>
            <div className="h-[1.5px] w-[85%] rounded-full bg-white/80" />
            <div className="h-[1.5px] w-[65%] rounded-full bg-white/60" />
          </div>
        </div>
        <div className="flex flex-1 gap-[6px]">
          <div className="flex flex-1 flex-col gap-[5px]">
            <MiniHeading accent={accent} />
            <div className="space-y-[2.5px]">
              <Line className="w-full" />
              <Line className="w-[86%]" />
              <Line className="w-[78%]" />
            </div>
            <MiniHeading accent={accent} />
            <div className="space-y-[2.5px]">
              <Line className="w-[92%]" />
              <Line className="w-[70%]" />
            </div>
          </div>
          <div className="flex w-[34%] flex-col gap-[4px] border-l pl-[5px]" style={{ borderColor: `${accent}1f` }}>
            <div className="h-[2px] w-[65%] rounded-full" style={{ backgroundColor: accent, opacity: 0.78 }} />
            <Line className="w-[90%]" />
            <Line className="w-[76%]" />
            <Line className="w-[82%]" />
            <div className="mt-[2px] h-[2px] w-[58%] rounded-full" style={{ backgroundColor: accent, opacity: 0.78 }} />
            <Line className="w-[88%]" />
            <Line className="w-[64%]" />
          </div>
        </div>
      </div>
    );
  }

  if (id === "tight") {
    return (
      <div className="flex h-full w-full flex-col gap-[4px] bg-white p-[6px]">
        <div className="space-y-[1.5px]">
          <div className="h-[5px] w-[50%] rounded-[1px]" style={{ backgroundColor: accent }} />
          <div className="h-[2px] w-[34%] rounded-full bg-espresso/25" />
        </div>
        <div className="flex gap-[3px] rounded-[2px] px-[4px] py-[2.5px]" style={{ backgroundColor: `${accent}14` }}>
          <Line className="w-[28%]" style={{ backgroundColor: `${accent}55` }} />
          <Line className="w-[28%]" style={{ backgroundColor: `${accent}55` }} />
          <Line className="w-[22%]" style={{ backgroundColor: `${accent}55` }} />
        </div>
        <div className="flex flex-1 gap-[5px]">
          <div className="flex flex-1 flex-col gap-[4px]">
            <MiniHeading accent={accent} line={false} />
            <div className="space-y-[2px]">
              <Line className="w-full" />
              <Line className="w-[88%]" />
              <Line className="w-[74%]" />
            </div>
            <MiniHeading accent={accent} line={false} />
            <div className="space-y-[2px]">
              <Line className="w-[92%]" />
              <Line className="w-[80%]" />
            </div>
          </div>
          <div className="flex w-[36%] flex-col gap-[3px]">
            <div className="h-[2px] w-[60%] rounded-full" style={{ backgroundColor: accent, opacity: 0.78 }} />
            <div className="flex flex-wrap gap-[2px]">
              {["42%", "36%", "46%", "30%", "40%"].map((w, i) => (
                <div key={i} className="h-[4px] rounded-[1px]" style={{ width: w, backgroundColor: `${accent}1f` }} />
              ))}
            </div>
            <div className="mt-[2px] h-[2px] w-[55%] rounded-full" style={{ backgroundColor: accent, opacity: 0.78 }} />
            <Line className="w-[86%]" />
            <Line className="w-[68%]" />
          </div>
        </div>
      </div>
    );
  }

  // Single-column templates: ledger, classic, exec, minimal, bold
  const isCentered = id === "classic";
  const hasTopBar = id === "exec";
  const isMinimal = id === "minimal";
  const isBold = id === "bold";

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-white">
      {hasTopBar && <div className="h-[5px] w-full shrink-0" style={{ backgroundColor: accent }} />}
      <div className={cn("flex flex-1 flex-col gap-[5px] p-[7px]", isMinimal && "gap-[6.5px] p-[8px]")}>
        <div className={cn("space-y-[2px]", isCentered && "flex flex-col items-center")}>
          <div className={cn("h-[5.5px] rounded-[1px]", isCentered ? "w-[56%]" : "w-[48%]")} style={{ backgroundColor: accent }} />
          <div className="h-[2px] w-[32%] rounded-full bg-espresso/25" />
          <div className={cn("flex gap-[4px] pt-[1px]", isCentered && "justify-center")}>
            <Line className="w-[24%]" />
            <Line className="w-[24%]" />
            <Line className="w-[18%]" />
          </div>
        </div>

        {!isMinimal && <div className="h-[1px] w-full" style={{ backgroundColor: accent, opacity: 0.35 }} />}

        <div className="space-y-[3px]">
          <MiniHeading accent={accent} bar={isBold} center={isCentered} line={!isMinimal && !isBold} />
          <div className="space-y-[2px]">
            <Line className="w-full" />
            <Line className="w-[88%]" />
          </div>
        </div>

        <div className="space-y-[3px]">
          <MiniHeading accent={accent} bar={isBold} center={isCentered} line={!isMinimal && !isBold} />
          <div className="space-y-[2px]">
            <div className="flex justify-between gap-[4px]">
              <Line className="w-[52%] bg-espresso/40" />
              <Line className="w-[22%]" />
            </div>
            <Line className="w-[94%]" />
            <Line className="w-[82%]" />
          </div>
        </div>

        <div className="space-y-[3px]">
          <MiniHeading accent={accent} bar={isBold} center={isCentered} line={!isMinimal && !isBold} />
          <div className="grid grid-cols-2 gap-x-[5px] gap-y-[2px]">
            <Line className="w-[88%]" />
            <Line className="w-[76%]" />
            <Line className="w-[72%]" />
            <Line className="w-[84%]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DesignPanel({ design, onChange }) {
  const patch = (next) => onChange({ ...design, ...next });
  // Preserve design.layout when switching templates so region assignments are never lost.
  const selectTemplate = (id) => onChange({ ...getTemplatePreset(id), layout: design.layout ?? null });
  const resetTemplate = () => onChange({ ...getTemplatePreset(design.id), layout: null });

  return (
    <div className="space-y-5">
      <GlassCard padded="md">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Template</h2>
          <Button size="sm" variant="ghost" icon={RotateCcw} onClick={resetTemplate}>
            Reset
          </Button>
        </div>
        <p className="mt-1 text-xs text-mocha">
          Pick a layout below — your resume text is never modified.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {Object.values(TEMPLATE_PRESETS).map((tpl) => {
            const active = design.id === tpl.id;
            const thumbAccent = active ? (design.accent || tpl.accent) : tpl.accent;
            const isTwoCol = templateHasSidebar(tpl.id);
            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={active}
                title={tpl.description}
                onClick={() => selectTemplate(tpl.id)}
                className={cn(
                  "group relative flex flex-col overflow-hidden rounded-2xl p-1.5 text-left transition-all duration-200 ring-1 ring-inset",
                  active
                    ? "bg-white ring-2 ring-gold shadow-[0_8px_24px_-12px_rgb(43_36_29/0.28)]"
                    : "bg-white/50 ring-white/80 hover:bg-white/85 hover:ring-champagne",
                )}
              >
                <div className="relative aspect-[210/297] w-full overflow-hidden rounded-xl bg-white shadow-[0_2px_8px_-4px_rgb(43_36_29/0.18)] ring-1 ring-inset ring-sand/50">
                  <TemplateThumb id={tpl.id} accent={thumbAccent} />
                  {active && (
                    <span
                      className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-espresso text-ivory shadow-sm"
                      aria-hidden
                    >
                      <Check className="size-3" strokeWidth={2.5} />
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between gap-1 px-1 pb-0.5">
                  <span className="truncate text-xs font-semibold text-espresso">{tpl.label}</span>
                  <span className="shrink-0 text-[10px] font-medium text-taupe">
                    {isTwoCol ? "2-col" : "1-col"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </GlassCard>

      <GlassCard padded="md" className="space-y-5">
        <h2 className="text-base font-semibold">Typography & spacing</h2>

        <Select
          label="Font"
          value={design.font}
          onChange={(font) => patch({ font })}
          options={FONT_OPTIONS.map((f) => ({ value: f.value, label: f.label }))}
          hint="Indian scripts (e.g. Devanagari, Tamil) are not covered by bundled fonts."
        />

        <Select
          label="Bullet style"
          value={design.bulletStyle || "disc"}
          onChange={(bulletStyle) => patch({ bulletStyle })}
          options={BULLET_OPTIONS}
        />

        <Slider
          label="Text size"
          min={10}
          max={12}
          step={0.5}
          value={design.sizePt}
          onChange={(sizePt) => patch({ sizePt })}
          format={(v) => `${v} pt`}
        />

        <Slider
          label="Line spacing"
          min={1.15}
          max={1.6}
          step={0.05}
          value={design.lineHeight}
          onChange={(lineHeight) => patch({ lineHeight })}
          format={(v) => v.toFixed(2)}
        />

        <Slider
          label="Page margins"
          min={12}
          max={24}
          step={1}
          value={design.marginMm}
          onChange={(marginMm) => patch({ marginMm })}
          format={(v) => `${v} mm`}
        />

        <Slider
          label="Section spacing"
          min={6}
          max={24}
          step={1}
          value={design.sectionGapPt}
          onChange={(sectionGapPt) => patch({ sectionGapPt })}
          format={(v) => `${v} pt`}
        />
      </GlassCard>

      <GlassCard padded="md" className="space-y-5">
        <h2 className="text-base font-semibold">Style & page</h2>

        <div>
          <p className="mb-2 text-sm font-medium text-espresso">Accent colour</p>
          <div className="flex flex-wrap gap-2">
            {ACCENT_PRESETS.map((c) => {
              const active = design.accent === c.value;
              return (
                <button
                  key={c.value}
                  type="button"
                  aria-pressed={active}
                  aria-label={c.label}
                  title={c.label}
                  onClick={() => patch({ accent: c.value })}
                  className={cn(
                    "flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset transition",
                    active ? "bg-white text-espresso ring-gold shadow-sm" : "bg-white/45 text-mocha ring-white/70 hover:bg-white/75",
                  )}
                >
                  <span className="size-3.5 rounded-full" style={{ backgroundColor: c.value }} aria-hidden />
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        <Select
          label="Divider style"
          value={design.divider}
          onChange={(divider) => patch({ divider })}
          options={DIVIDER_OPTIONS}
        />

        <Select
          label="Date alignment"
          value={design.dateAlign}
          onChange={(dateAlign) => patch({ dateAlign })}
          options={DATE_ALIGN_OPTIONS}
        />

        <Select
          label="Paper size"
          value={design.paper}
          onChange={(paper) => patch({ paper })}
          options={PAPER_OPTIONS}
        />

        <Switch
          label="Fit strictly to 1 page"
          description="Tightens spacing and text down to 9 pt minimum. If it still does not fit, prints on 2+ pages so nothing is clipped."
          checked={design.fitOnePage !== false}
          onChange={(fitOnePage) => patch({ fitOnePage })}
        />
      </GlassCard>
    </div>
  );
}
