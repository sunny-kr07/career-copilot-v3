/** Data-driven resume templates, fonts, accent presets and derived preview helper. */

export const FONT_OPTIONS = [
  {
    value: "carlito",
    label: "Carlito (Calibri-like)",
    css: '"Carlito", Calibri, "Segoe UI", ui-sans-serif, system-ui, sans-serif',
  },
  {
    value: "liberation_sans",
    label: "Liberation Sans (Arial-like)",
    css: '"Liberation Sans", Arial, "Helvetica Neue", ui-sans-serif, system-ui, sans-serif',
  },
  {
    value: "liberation_serif",
    label: "Liberation Serif (Times-like)",
    css: '"Liberation Serif", "Times New Roman", Georgia, ui-serif, serif',
  },
  {
    value: "georgia",
    label: "Georgia (Serif)",
    css: 'Georgia, "Liberation Serif", Cambria, ui-serif, serif',
  },
  {
    value: "helvetica",
    label: "Helvetica (Clean Sans)",
    css: '"Helvetica Neue", Helvetica, "Liberation Sans", Arial, sans-serif',
  },
  {
    value: "garamond",
    label: "Garamond (Editorial Serif)",
    css: '"EB Garamond", Garamond, "Baskerville", "Liberation Serif", serif',
  },
  {
    value: "verdana",
    label: "Verdana (Wide Sans)",
    css: 'Verdana, "Liberation Sans", Geneva, sans-serif',
  },
  {
    value: "trebuchet",
    label: "Trebuchet MS (Humanist Sans)",
    css: '"Trebuchet MS", "Carlito", "Liberation Sans", sans-serif',
  },
];

export const BULLET_OPTIONS = [
  { value: "disc", label: "Dot (•)" },
  { value: "circle", label: "Circle (◦)" },
  { value: "square", label: "Square (▪)" },
  { value: "dash", label: "Dash (–)" },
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
  ledger: {
    id: "ledger",
    label: "Ledger",
    description: "Single column with uppercase name, rules, and 2-col skills",
    font: "carlito",
    sizePt: 10.5,
    lineHeight: 1.32,
    marginMm: 16,
    sectionGapPt: 12,
    accent: "#2b241d",
    divider: "line",
    dateAlign: "right",
    paper: "a4",
  },
  classic: {
    id: "classic",
    label: "Classic",
    description: "Centered serif header with traditional academic dividers",
    font: "liberation_serif",
    sizePt: 10.5,
    lineHeight: 1.34,
    marginMm: 17,
    sectionGapPt: 12,
    accent: "#222222",
    divider: "line",
    dateAlign: "right",
    paper: "a4",
  },
  exec: {
    id: "exec",
    label: "Executive",
    description: "Top accent bar with balanced single-column hierarchy",
    font: "carlito",
    sizePt: 10.5,
    lineHeight: 1.34,
    marginMm: 16,
    sectionGapPt: 13,
    accent: "#1f3a5f",
    divider: "line",
    dateAlign: "right",
    paper: "a4",
  },
  minimal: {
    id: "minimal",
    label: "Minimal",
    description: "Clean single column with airy spacing and subtle titles",
    font: "liberation_sans",
    sizePt: 10,
    lineHeight: 1.38,
    marginMm: 18,
    sectionGapPt: 14,
    accent: "#4a4e69",
    divider: "none",
    dateAlign: "right",
    paper: "a4",
  },
  bold: {
    id: "bold",
    label: "Bold Tech",
    description: "Sharp left-bar section markers and crisp inline skills",
    font: "carlito",
    sizePt: 10,
    lineHeight: 1.3,
    marginMm: 15,
    sectionGapPt: 12,
    accent: "#2f5d50",
    divider: "accent",
    dateAlign: "right",
    paper: "a4",
  },
  slate: {
    id: "slate",
    label: "Slate",
    description: "Dark left sidebar with contact icons + clean main column",
    font: "carlito",
    sizePt: 10,
    lineHeight: 1.32,
    marginMm: 15,
    sectionGapPt: 12,
    accent: "#243b4e",
    divider: "line",
    dateAlign: "right",
    paper: "a4",
  },
  tight: {
    id: "tight",
    label: "Tight",
    description: "Contact ribbon, pill-badge skills, and balanced 2-column grid",
    font: "carlito",
    sizePt: 10,
    lineHeight: 1.24,
    marginMm: 13,
    sectionGapPt: 10,
    accent: "#2f4f5e",
    divider: "none",
    dateAlign: "inline",
    paper: "a4",
  },
  margin: {
    id: "margin",
    label: "Margin",
    description: "Left contact/skills rail with timeline dots on experience",
    font: "liberation_sans",
    sizePt: 10,
    lineHeight: 1.32,
    marginMm: 14,
    sectionGapPt: 12,
    accent: "#2c2c34",
    divider: "line",
    dateAlign: "right",
    paper: "a4",
  },
  split: {
    id: "split",
    label: "Split",
    description: "Editorial header badge with hairline-divided 2 columns",
    font: "liberation_sans",
    sizePt: 10,
    lineHeight: 1.3,
    marginMm: 15,
    sectionGapPt: 12,
    accent: "#2b241d",
    divider: "line",
    dateAlign: "right",
    paper: "a4",
  },
};

const LEGACY_TEMPLATE_IDS = new Set(["modern", "compact"]);

export function normalizeTemplateId(id) {
  if (!id || LEGACY_TEMPLATE_IDS.has(id) || !TEMPLATE_PRESETS[id]) return "ledger";
  return id;
}

export const SIDEBAR_KINDS = new Set(["skills", "education", "certifications", "achievements"]);

export const TEMPLATE_REGIONS = {
  ledger: ["main"],
  classic: ["main"],
  exec: ["main"],
  minimal: ["main"],
  bold: ["main"],
  slate: ["main", "sidebar"],
  tight: ["main", "sidebar"],
  margin: ["main", "sidebar"],
  split: ["main", "sidebar"],
};

export function templateHasSidebar(templateId) {
  return (TEMPLATE_REGIONS[normalizeTemplateId(templateId)] || ["main"]).includes("sidebar");
}

/**
 * Resolve { main: Section[], sidebar: Section[] } for a doc + design without ever losing a section.
 * Hidden sections are filtered only when includeHidden is false.
 */
export function resolveLayout(doc, design, { includeHidden = false } = {}) {
  const all = (doc?.sections || []).filter((s) => includeHidden || !s.hidden);
  const byId = new Map(all.map((s) => [s.id, s]));
  const hasSidebar = templateHasSidebar(design?.id);
  const raw = design?.layout || null;

  const mainIds = [];
  const sideIds = [];
  const seen = new Set();

  if (raw) {
    for (const id of raw.main || []) {
      if (byId.has(id) && !seen.has(id)) {
        mainIds.push(id);
        seen.add(id);
      }
    }
    for (const id of raw.sidebar || []) {
      if (byId.has(id) && !seen.has(id)) {
        if (hasSidebar) sideIds.push(id);
        else mainIds.push(id);
        seen.add(id);
      }
    }
  }

  for (const s of all) {
    if (seen.has(s.id)) continue;
    if (hasSidebar && SIDEBAR_KINDS.has(s.kind)) sideIds.push(s.id);
    else mainIds.push(s.id);
    seen.add(s.id);
  }

  return {
    main: mainIds.map((id) => byId.get(id)),
    sidebar: sideIds.map((id) => byId.get(id)),
  };
}

/** Move a section to targetRegion ("main" | "sidebar"), returning a new design.layout object. */
export function moveSectionToRegion(doc, design, sectionId, targetRegion) {
  const current = resolveLayout(doc, { ...design, id: "split" }, { includeHidden: true });
  const main = current.main.map((s) => s.id).filter((id) => id !== sectionId);
  const sidebar = current.sidebar.map((s) => s.id).filter((id) => id !== sectionId);
  if (targetRegion === "sidebar") sidebar.push(sectionId);
  else main.push(sectionId);
  return { main, sidebar };
}

/** Return the region ("main" | "sidebar") currently assigned to sectionId. */
export function getSectionRegion(doc, design, sectionId) {
  const current = resolveLayout(doc, { ...design, id: "split" }, { includeHidden: true });
  return current.sidebar.some((s) => s.id === sectionId) ? "sidebar" : "main";
}

export function getTemplatePreset(id = "ledger") {
  const safeId = normalizeTemplateId(id);
  const { label, description, atsWarning, ...settings } = TEMPLATE_PRESETS[safeId];
  return { ...settings, bulletStyle: "disc", fitOnePage: true };
}

export const DEFAULT_DESIGN = getTemplatePreset("ledger");

/** Fresh empty suggestion state used when replacing the structured document. */
export function emptyTailorSuggestions() {
  return {
    edits: [],
    decisions: {},
    answers: [],
    gaps: [],
    jdTerms: [],
    editsKey: null,
  };
}

function lineTextMap(doc) {
  const map = new Map();
  for (const sec of doc?.sections || []) {
    for (const ent of sec.entries || []) {
      for (const ln of ent.lines || []) {
        map.set(ln.id, ln.text ?? "");
      }
    }
  }
  return map;
}

/**
 * When a user manually edits a line (inline or in the Content tab), any accepted
 * suggestion targeting that line is cleared so the user's manual edit always wins.
 */
export function clearDecisionsForChangedLines(prevDoc, nextDoc, edits = [], decisions = {}) {
  if (!edits?.length || !decisions || Object.keys(decisions).length === 0) return decisions;
  const before = lineTextMap(prevDoc);
  const after = lineTextMap(nextDoc);
  const changed = new Set();
  for (const [id, nextText] of after.entries()) {
    if (before.has(id) && before.get(id) !== nextText) {
      changed.add(id);
    }
  }
  if (changed.size === 0) return decisions;

  let mutated = false;
  const nextDecisions = { ...decisions };
  for (const edit of edits) {
    if (changed.has(edit.target_id) && nextDecisions[edit.id]?.status === "accepted") {
      delete nextDecisions[edit.id];
      mutated = true;
    }
  }
  return mutated ? nextDecisions : decisions;
}

/**
 * Compute live keyword coverage from jdTerms against the current preview ResumeDoc.
 * Case-insensitive, whole-term matching that handles +, #, . and /. Each term counts once.
 */
export function computeCoverage(doc, jdTerms = []) {
  const unique = [];
  const seen = new Set();
  for (const raw of jdTerms || []) {
    const t = String(raw || "").trim();
    const k = t.toLowerCase();
    if (!t || seen.has(k)) continue;
    seen.add(k);
    unique.push(t);
  }
  if (unique.length === 0) {
    return { covered: [], missing: [], total: 0, pct: 0 };
  }
  const parts = [];
  if (doc?.name) parts.push(doc.name);
  for (const sec of doc?.sections || []) {
    if (sec.hidden) continue;
    parts.push(sec.title || "");
    for (const ent of sec.entries || []) {
      if (ent.heading) parts.push(ent.heading);
      if (ent.meta) parts.push(ent.meta);
      for (const ln of ent.lines || []) {
        if (ln.text) parts.push(ln.text);
      }
    }
  }
  const corpus = parts.join("\n");
  const covered = [];
  const missing = [];
  for (const term of unique) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, "i");
    if (re.test(corpus)) covered.push(term);
    else missing.push(term);
  }
  return {
    covered,
    missing,
    total: unique.length,
    pct: Math.round((covered.length / unique.length) * 100),
  };
}

/**
 * Derive the preview document from the base ResumeDoc and any accepted AI edits
 * (rewrite, add, remove, reorder).
 */
export function applyEdits(doc, edits = [], decisions = {}) {
  if (!doc || !edits?.length) return doc;
  const rewrites = new Map();
  const adds = new Map(); // entryId -> [{ id, text }]
  const removes = new Set();
  const reorders = new Map(); // entryId -> string[]

  for (const edit of edits) {
    const decision = decisions?.[edit.id];
    if (decision?.status !== "accepted") continue;
    if (edit.op === "rewrite") {
      rewrites.set(edit.target_id, decision.text ?? edit.new_text);
    } else if (edit.op === "add") {
      const list = adds.get(edit.target_id) || [];
      list.push({ id: `added-${edit.id}`, text: decision.text ?? edit.new_text });
      adds.set(edit.target_id, list);
    } else if (edit.op === "remove") {
      removes.add(edit.target_id);
    } else if (edit.op === "reorder" && Array.isArray(edit.order)) {
      reorders.set(edit.target_id, edit.order);
    }
  }

  if (rewrites.size === 0 && adds.size === 0 && removes.size === 0 && reorders.size === 0) {
    return doc;
  }

  return {
    ...doc,
    sections: doc.sections.map((section) => ({
      ...section,
      entries: section.entries.map((entry) => {
        let lines = (entry.lines || [])
          .filter((line) => !removes.has(line.id))
          .map((line) => (rewrites.has(line.id) ? { ...line, text: rewrites.get(line.id) } : line));

        if (reorders.has(entry.id)) {
          const order = reorders.get(entry.id);
          const byId = new Map(lines.map((l) => [l.id, l]));
          const ordered = [];
          const used = new Set();
          for (const id of order) {
            if (byId.has(id)) {
              ordered.push(byId.get(id));
              used.add(id);
            }
          }
          for (const l of lines) {
            if (!used.has(l.id)) ordered.push(l);
          }
          lines = ordered;
        }

        if (adds.has(entry.id)) {
          lines = [...lines, ...adds.get(entry.id)];
        }

        return { ...entry, lines };
      }),
    })),
  };
}
