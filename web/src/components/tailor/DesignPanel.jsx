import { RotateCcw } from "lucide-react";
import { cn } from "../../lib/cn";
import {
  ACCENT_PRESETS,
  DATE_ALIGN_OPTIONS,
  DIVIDER_OPTIONS,
  FONT_OPTIONS,
  PAPER_MM,
  TEMPLATE_PRESETS,
  getTemplatePreset,
} from "../../lib/tailor";
import { Button } from "../ui/Button";
import { GlassCard } from "../ui/GlassCard";
import { Select } from "../ui/Select";
import { Slider } from "../ui/Slider";

const PAPER_OPTIONS = Object.entries(PAPER_MM).map(([value, info]) => ({
  value,
  label: info.label,
}));

export function DesignPanel({ design, onChange }) {
  const patch = (next) => onChange({ ...design, ...next });
  const selectTemplate = (id) => onChange(getTemplatePreset(id));
  const resetTemplate = () => onChange(getTemplatePreset(design.id));

  return (
    <div className="space-y-5">
      <GlassCard padded="md">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Template</h2>
          <Button size="sm" variant="ghost" icon={RotateCcw} onClick={resetTemplate}>
            Reset to template default
          </Button>
        </div>
        <p className="mt-1 text-xs text-mocha">
          Switching templates changes layout only — your resume text is never modified.
        </p>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-3 xl:grid-cols-1">
          {Object.values(TEMPLATE_PRESETS).map((tpl) => {
            const active = design.id === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                aria-pressed={active}
                onClick={() => selectTemplate(tpl.id)}
                className={cn(
                  "rounded-2xl p-3.5 text-left transition-all duration-200 ring-1 ring-inset",
                  active
                    ? "bg-white text-espresso ring-gold shadow-sm"
                    : "bg-white/45 text-mocha ring-white/70 hover:bg-white/75 hover:text-espresso",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-espresso">{tpl.label}</span>
                  <span
                    className="size-3 rounded-full"
                    style={{ backgroundColor: tpl.accent }}
                    aria-hidden
                  />
                </div>
                <p className="mt-1 text-xs text-mocha">{tpl.description}</p>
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
          options={FONT_OPTIONS.map((f) => ({ value: f.value, label: `${f.label} (DOCX: ${f.docxName})` }))}
          hint="Indian scripts (e.g. Devanagari, Tamil) are not covered by these fonts."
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
      </GlassCard>
    </div>
  );
}
