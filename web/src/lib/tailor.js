/** Data-driven resume templates, fonts, accent presets and derived preview helper. */

export const FONT_OPTIONS = [
  {
    value: "carlito",
    label: "Carlito",
    docxName: "Calibri",
    css: '"Carlito", Calibri, "Segoe UI", ui-sans-serif, system-ui, sans-serif',
  },
  {
    value: "liberation_sans",
    label: "Liberation Sans",
    docxName: "Arial",
    css: '"Liberation Sans", Arial, "Helvetica Neue", ui-sans-serif, system-ui, sans-serif',
  },
  {
    value: "liberation_serif",
    label: "Liberation Serif",
    docxName: "Times New Roman",
    css: '"Liberation Serif", "Times New Roman", Georgia, ui-serif, serif',
  },
];

export const fontCss = (fontKey) =>
  FONT_OPTIONS.find((f) => f.value === fontKey)?.css ?? FONT_OPTIONS[0].css;

export const ACCENT_PRESETS = [
  { value: "#2b241d", label: "Espresso" },
  { value: "#1f3a5f", label: "Navy" },
  { value: "#2f5d50", label: "Forest" },
  { value: "#5c3d2e", label: "Umber" },
  { value: "#4a4e69", label: "Slate" },
];

export const PAPER_MM = {
  a4: { width: 210, height: 297, label: "A4 (210 × 297 mm)" },
  letter: { width: 215.9, height: 279.4, label: "Letter (8.5 × 11 in)" },
};

export const DIVIDER_OPTIONS = [
  { value: "line", label: "Thin rule" },
  { value: "accent", label: "Accent bar" },
  { value: "none", label: "None" },
];

export const DATE_ALIGN_OPTIONS = [
  { value: "right", label: "Right aligned" },
  { value: "inline", label: "Inline with heading" },
];

export const TEMPLATE_PRESETS = {
  classic: {
    id: "classic",
    label: "Classic",
    description: "Serif headings, ruled dividers",
    font: "liberation_serif",
    sizePt: 10.5,
    lineHeight: 1.35,
    marginMm: 18,
    sectionGapPt: 14,
    accent: "#2b241d",
    divider: "line",
    dateAlign: "right",
    paper: "a4",
  },
  modern: {
    id: "modern",
    label: "Modern",
    description: "Sans serif, one accent colour",
    font: "carlito",
    sizePt: 10.5,
    lineHeight: 1.35,
    marginMm: 16,
    sectionGapPt: 13,
    accent: "#1f3a5f",
    divider: "accent",
    dateAlign: "right",
    paper: "a4",
  },
  compact: {
    id: "compact",
    label: "Compact",
    description: "Tighter spacing for longer histories",
    font: "liberation_sans",
    sizePt: 10,
    lineHeight: 1.22,
    marginMm: 13,
    sectionGapPt: 9,
    accent: "#2f5d50",
    divider: "line",
    dateAlign: "inline",
    paper: "a4",
  },
};

export function getTemplatePreset(id = "classic") {
  const preset = TEMPLATE_PRESETS[id] || TEMPLATE_PRESETS.classic;
  const { label, description, ...settings } = preset;
  return { ...settings };
}

export const DEFAULT_DESIGN = getTemplatePreset("classic");

/**
 * Derive the preview document from the base ResumeDoc and any accepted AI edits.
 * Full edit application arrives in Phase 4; for Phase 2 this returns doc unchanged.
 */
export function applyEdits(doc, edits = [], decisions = {}) {
  if (!doc || !edits?.length) return doc;
  const accepted = new Map();
  for (const edit of edits) {
    const decision = decisions?.[edit.id];
    if (decision?.status === "accepted" && edit.op === "rewrite") {
      accepted.set(edit.target_id, decision.text ?? edit.new_text);
    }
  }
  if (accepted.size === 0) return doc;
  return {
    ...doc,
    sections: doc.sections.map((section) => ({
      ...section,
      entries: section.entries.map((entry) => ({
        ...entry,
        lines: entry.lines.map((line) =>
          accepted.has(line.id) ? { ...line, text: accepted.get(line.id) } : line,
        ),
      })),
    })),
  };
}
