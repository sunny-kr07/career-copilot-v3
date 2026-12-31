import { useEffect, useRef, useState } from "react";
import { Reorder } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Trash2,
  Undo2,
  User,
} from "lucide-react";
import { cn } from "../../lib/cn";
import { Alert } from "../ui/Alert";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { GlassCard } from "../ui/GlassCard";
import { Input } from "../ui/Field";
import { TagInput } from "../ui/TagInput";

export const SECTION_OPTIONS = [
  { value: "summary", label: "Professional Summary" },
  { value: "skills", label: "Technical Skills" },
  { value: "experience", label: "Work Experience" },
  { value: "projects", label: "Projects" },
  { value: "education", label: "Education" },
  { value: "certifications", label: "Certifications" },
  { value: "achievements", label: "Achievements" },
  { value: "other", label: "Other" },
];

const nextId = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
const sectionLabel = (kind) => SECTION_OPTIONS.find((o) => o.value === kind)?.label ?? "Other";

function collectEntryText(entry) {
  const out = [];
  if (entry.heading?.trim()) out.push(entry.heading.trim());
  if (entry.meta?.trim()) out.push(entry.meta.trim());
  for (const ln of entry.lines || []) {
    if (ln.text?.trim()) out.push(ln.text.trim());
  }
  return out;
}

export function StructureEditor({ doc, unplaced, onChange, focusTarget, onFocusHandled }) {
  const [newSectionKind, setNewSectionKind] = useState("experience");
  const [newContact, setNewContact] = useState("");
  const [deletedStack, setDeletedStack] = useState([]); // [{ text, index }]
  const [assignTarget, setAssignTarget] = useState({}); // { [unplacedIdx]: sectionId | "__contact__" }
  const [collapsed, setCollapsed] = useState({}); // { [sectionId]: boolean }
  const [contactOpen, setContactOpen] = useState(true);
  const unplacedRef = useRef(null);
  const fieldRefs = useRef(new Map());

  const setRef = (key) => (el) => {
    if (el) fieldRefs.current.set(key, el);
    else fieldRefs.current.delete(key);
  };

  useEffect(() => {
    if (!focusTarget) return;
    if (focusTarget.sectionId) {
      setCollapsed((c) => ({ ...c, [focusTarget.sectionId]: false }));
    }
    if (focusTarget.type === "name" || focusTarget.type === "contact") {
      setContactOpen(true);
    }
    const key =
      focusTarget.type === "name"
        ? "name"
        : focusTarget.type === "contact"
          ? "contact-0"
          : focusTarget.type === "section"
            ? `sec-${focusTarget.sectionId}`
            : focusTarget.type === "entry-heading"
              ? `eh-${focusTarget.entryId}`
              : focusTarget.type === "entry-meta"
                ? `em-${focusTarget.entryId}`
                : focusTarget.type === "line"
                  ? `ln-${focusTarget.lineId}`
                  : null;
    if (key) {
      requestAnimationFrame(() => {
        const el = fieldRefs.current.get(key);
        if (el) {
          el.scrollIntoView({ block: "center", behavior: "smooth" });
          el.focus({ preventScroll: true });
        }
      });
    }
    onFocusHandled?.();
  }, [focusTarget, onFocusHandled]);

  const update = (nextDoc, nextUnplaced = unplaced) => onChange({ doc: nextDoc, unplaced: nextUnplaced });

  const jumpToUnplaced = () => {
    unplacedRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ---------------------------------------------------------------- contact
  const setName = (name) => update({ ...doc, name });
  const setContactLine = (idx, value) => {
    const contact = doc.contact.map((c, i) => (i === idx ? value : c));
    update({ ...doc, contact });
  };
  const addContactLine = () => {
    const val = newContact.trim();
    if (!val) return;
    update({ ...doc, contact: [...doc.contact, val] });
    setNewContact("");
  };
  const removeContactLine = (idx) => {
    const removed = doc.contact[idx];
    const contact = doc.contact.filter((_, i) => i !== idx);
    const nextUnplaced = removed?.trim() ? [...unplaced, removed.trim()] : unplaced;
    update({ ...doc, contact }, nextUnplaced);
  };

  // --------------------------------------------------------------- sections
  const addSection = () => {
    const section = {
      id: nextId("s"),
      kind: newSectionKind,
      title: sectionLabel(newSectionKind),
      hidden: false,
      entries: [{ id: nextId("e"), heading: "", meta: "", lines: [] }],
    };
    update({ ...doc, sections: [...doc.sections, section] });
  };

  const patchSection = (sIdx, patch) => {
    const sections = doc.sections.map((s, i) => (i === sIdx ? { ...s, ...patch } : s));
    update({ ...doc, sections });
  };

  const moveSection = (sIdx, delta) => {
    const target = sIdx + delta;
    if (target < 0 || target >= doc.sections.length) return;
    const sections = [...doc.sections];
    const [item] = sections.splice(sIdx, 1);
    sections.splice(target, 0, item);
    update({ ...doc, sections });
  };

  const removeSection = (sIdx) => {
    const sec = doc.sections[sIdx];
    const rescued = (sec.entries || []).flatMap(collectEntryText);
    const sections = doc.sections.filter((_, i) => i !== sIdx);
    update({ ...doc, sections }, [...unplaced, ...rescued]);
  };

  const reorderSections = (nextSections) => update({ ...doc, sections: nextSections });

  // ---------------------------------------------------------------- entries
  const addEntry = (sIdx) => {
    const sec = doc.sections[sIdx];
    const entries = [...sec.entries, { id: nextId("e"), heading: "", meta: "", lines: [] }];
    patchSection(sIdx, { entries });
  };

  const patchEntry = (sIdx, eIdx, patch) => {
    const sec = doc.sections[sIdx];
    const entries = sec.entries.map((e, i) => (i === eIdx ? { ...e, ...patch } : e));
    patchSection(sIdx, { entries });
  };

  const removeEntry = (sIdx, eIdx) => {
    const sec = doc.sections[sIdx];
    const rescued = collectEntryText(sec.entries[eIdx]);
    const entries = sec.entries.filter((_, i) => i !== eIdx);
    const sections = doc.sections.map((s, i) => (i === sIdx ? { ...s, entries } : s));
    update({ ...doc, sections }, [...unplaced, ...rescued]);
  };

  const reorderEntries = (sIdx, nextEntries) => patchSection(sIdx, { entries: nextEntries });

  // ------------------------------------------------------------------ lines
  const addLine = (sIdx, eIdx) => {
    const entry = doc.sections[sIdx].entries[eIdx];
    patchEntry(sIdx, eIdx, { lines: [...entry.lines, { id: nextId("l"), text: "" }] });
  };

  const setLineText = (sIdx, eIdx, lIdx, text) => {
    const entry = doc.sections[sIdx].entries[eIdx];
    const lines = entry.lines.map((ln, i) => (i === lIdx ? { ...ln, text } : ln));
    patchEntry(sIdx, eIdx, { lines });
  };

  const moveLine = (sIdx, eIdx, lIdx, delta) => {
    const entry = doc.sections[sIdx].entries[eIdx];
    const target = lIdx + delta;
    if (target < 0 || target >= entry.lines.length) return;
    const lines = [...entry.lines];
    const [item] = lines.splice(lIdx, 1);
    lines.splice(target, 0, item);
    patchEntry(sIdx, eIdx, { lines });
  };

  const reorderLines = (sIdx, eIdx, nextLines) => patchEntry(sIdx, eIdx, { lines: nextLines });

  const removeLine = (sIdx, eIdx, lIdx) => {
    const entry = doc.sections[sIdx].entries[eIdx];
    const removed = entry.lines[lIdx];
    const lines = entry.lines.filter((_, i) => i !== lIdx);
    const sections = doc.sections.map((s, si) =>
      si !== sIdx ? s : { ...s, entries: s.entries.map((e, ei) => (ei !== eIdx ? e : { ...e, lines })) },
    );
    const nextUnplaced = removed?.text?.trim() ? [...unplaced, removed.text.trim()] : unplaced;
    update({ ...doc, sections }, nextUnplaced);
  };

  const moveLineToSection = (sIdx, eIdx, lIdx, targetSectionId) => {
    if (!targetSectionId || targetSectionId === doc.sections[sIdx].id) return;
    const lineObj = doc.sections[sIdx].entries[eIdx].lines[lIdx];
    const sections = doc.sections.map((s, si) => {
      if (si === sIdx) {
        return {
          ...s,
          entries: s.entries.map((e, ei) => (ei === eIdx ? { ...e, lines: e.lines.filter((_, li) => li !== lIdx) } : e)),
        };
      }
      if (s.id === targetSectionId) {
        const entries = s.entries.length ? [...s.entries] : [{ id: nextId("e"), heading: "", meta: "", lines: [] }];
        const lastIdx = entries.length - 1;
        entries[lastIdx] = { ...entries[lastIdx], lines: [...entries[lastIdx].lines, lineObj] };
        return { ...s, entries };
      }
      return s;
    });
    update({ ...doc, sections });
  };

  // --------------------------------------------------------------- unplaced
  const assignUnplaced = (uIdx) => {
    const text = unplaced[uIdx];
    const target = assignTarget[uIdx] || doc.sections[0]?.id || "__contact__";
    const nextUnplaced = unplaced.filter((_, i) => i !== uIdx);
    if (target === "__contact__") {
      update({ ...doc, contact: [...doc.contact, text] }, nextUnplaced);
      return;
    }
    const sections = doc.sections.map((s) => {
      if (s.id !== target) return s;
      const entries = s.entries.length ? [...s.entries] : [{ id: nextId("e"), heading: "", meta: "", lines: [] }];
      const lastIdx = entries.length - 1;
      entries[lastIdx] = { ...entries[lastIdx], lines: [...entries[lastIdx].lines, { id: nextId("l"), text }] };
      return { ...s, entries };
    });
    update({ ...doc, sections }, nextUnplaced);
  };

  const deleteUnplaced = (uIdx) => {
    const text = unplaced[uIdx];
    setDeletedStack((prev) => [{ text, index: uIdx }, ...prev].slice(0, 10));
    update(doc, unplaced.filter((_, i) => i !== uIdx));
  };

  const undoDeleteUnplaced = () => {
    if (!deletedStack.length) return;
    const [last, ...rest] = deletedStack;
    const next = [...unplaced];
    next.splice(Math.min(last.index, next.length), 0, last.text);
    setDeletedStack(rest);
    update(doc, next);
  };

  return (
    <div className="space-y-4">
      {/* Top jump badge when unplaced lines exist */}
      {unplaced.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-amber/10 px-4 py-2.5 ring-1 ring-inset ring-amber/25">
          <span className="text-sm text-espresso">
            <strong>{unplaced.length}</strong> unplaced {unplaced.length === 1 ? "line" : "lines"} not in any section yet
          </span>
          <button
            type="button"
            onClick={jumpToUnplaced}
            className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-amber ring-1 ring-inset ring-amber/30 hover:bg-white"
          >
            Jump to unplaced
          </button>
        </div>
      )}

      {/* Contact Information */}
      <GlassCard padded="md" aria-labelledby="contact-heading">
        <button
          type="button"
          onClick={() => setContactOpen((v) => !v)}
          aria-expanded={contactOpen}
          className="flex w-full items-center gap-2.5 text-left"
        >
          {contactOpen ? <ChevronDown className="size-4 text-mocha" aria-hidden /> : <ChevronRight className="size-4 text-mocha" aria-hidden />}
          <span className="flex size-8 items-center justify-center rounded-xl bg-white/80 text-gold shadow-inset">
            <User className="size-4" aria-hidden />
          </span>
          <h2 id="contact-heading" className="text-base font-semibold">Contact Information</h2>
        </button>

        {contactOpen && (
          <div className="mt-4 space-y-3">
            <div>
              <Input
                ref={setRef("name")}
                label="Full name"
                value={doc.name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav Nair"
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-medium text-mocha">Contact lines</p>
              {doc.contact.map((line, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <input
                    ref={setRef(`contact-${idx}`)}
                    aria-label={`Contact line ${idx + 1}`}
                    value={line}
                    onChange={(e) => setContactLine(idx, e.target.value)}
                    className="field field-focus w-full rounded-xl px-3.5 py-2 text-sm text-espresso outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeContactLine(idx)}
                    aria-label={`Move contact line ${idx + 1} to unplaced`}
                    title="Move to unplaced"
                    className="rounded-lg p-1.5 text-mocha transition-colors hover:bg-white/70 hover:text-clay"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
              <div className="flex flex-wrap gap-2 pt-1">
                <input
                  aria-label="New contact line"
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addContactLine(); } }}
                  placeholder="Email, phone, city, or profile link"
                  className="field field-focus min-w-[180px] flex-1 rounded-xl px-3.5 py-2 text-sm text-espresso outline-none"
                />
                <Button size="sm" variant="glass" icon={Plus} onClick={addContactLine}>Add</Button>
              </div>
            </div>
          </div>
        )}
      </GlassCard>

      {/* Reorderable, collapsible sections */}
      <Reorder.Group axis="y" values={doc.sections} onReorder={reorderSections} className="space-y-4">
        {doc.sections.map((section, sIdx) => {
          const isCollapsed = !!collapsed[section.id];
          const hidden = !!section.hidden;
          return (
            <Reorder.Item
              key={section.id}
              value={section}
              className="list-none"
            >
              <GlassCard
                padded="md"
                className={cn(hidden && "opacity-65")}
                aria-labelledby={`sec-head-${section.id}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="cursor-grab text-taupe active:cursor-grabbing" title="Drag to reorder section" aria-hidden>
                    <GripVertical className="size-4" />
                  </span>
                  <button
                    type="button"
                    aria-expanded={!isCollapsed}
                    aria-label={isCollapsed ? `Expand ${section.title}` : `Collapse ${section.title}`}
                    onClick={() => setCollapsed((c) => ({ ...c, [section.id]: !c[section.id] }))}
                    className="rounded-lg p-1 text-mocha hover:bg-white/70 hover:text-espresso"
                  >
                    {isCollapsed ? <ChevronRight className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
                  </button>
                  <input
                    id={`sec-head-${section.id}`}
                    ref={setRef(`sec-${section.id}`)}
                    aria-label="Section title"
                    value={section.title}
                    onChange={(e) => patchSection(sIdx, { title: e.target.value })}
                    className="field field-focus min-w-[120px] flex-1 rounded-xl px-3 py-1.5 text-sm font-semibold text-espresso outline-none"
                  />
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      aria-pressed={hidden}
                      onClick={() => patchSection(sIdx, { hidden: !hidden })}
                      aria-label={hidden ? `Show ${section.title}` : `Hide ${section.title}`}
                      title={hidden ? "Show in resume" : "Hide from resume"}
                      className="rounded-lg p-1.5 text-mocha transition-colors hover:bg-white/70 hover:text-espresso"
                    >
                      {hidden ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                    </button>
                    <button
                      type="button"
                      disabled={sIdx === 0}
                      onClick={() => moveSection(sIdx, -1)}
                      aria-label={`Move ${section.title} up`}
                      className="rounded-lg p-1.5 text-mocha transition-colors hover:bg-white/70 hover:text-espresso disabled:opacity-35"
                    >
                      <ArrowUp className="size-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      disabled={sIdx === doc.sections.length - 1}
                      onClick={() => moveSection(sIdx, 1)}
                      aria-label={`Move ${section.title} down`}
                      className="rounded-lg p-1.5 text-mocha transition-colors hover:bg-white/70 hover:text-espresso disabled:opacity-35"
                    >
                      <ArrowDown className="size-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSection(sIdx)}
                      aria-label={`Remove ${section.title} (moves its text to unplaced)`}
                      title="Remove section (moves text to unplaced)"
                      className="rounded-lg p-1.5 text-mocha transition-colors hover:bg-white/70 hover:text-clay"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                </div>

                {!isCollapsed && (
                  <div className="mt-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs text-mocha" htmlFor={`sec-kind-${section.id}`}>Section type</label>
                      <select
                        id={`sec-kind-${section.id}`}
                        value={section.kind}
                        onChange={(e) => patchSection(sIdx, { kind: e.target.value })}
                        className="field rounded-full px-3 py-1 text-xs text-espresso outline-none"
                      >
                        {SECTION_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>

                    <Reorder.Group
                      axis="y"
                      values={section.entries}
                      onReorder={(nextEntries) => reorderEntries(sIdx, nextEntries)}
                      className="space-y-3"
                    >
                      {section.entries.map((entry, eIdx) => (
                        <Reorder.Item key={entry.id} value={entry} className="list-none rounded-2xl bg-white/45 p-3 ring-1 ring-inset ring-white/70">
                          <div className="flex items-start gap-1.5">
                            <span className="mt-2 cursor-grab text-taupe active:cursor-grabbing" title="Drag to reorder entry" aria-hidden>
                              <GripVertical className="size-3.5" />
                            </span>
                            <div className="grid flex-1 gap-2 sm:grid-cols-2">
                              <input
                                ref={setRef(`eh-${entry.id}`)}
                                aria-label="Entry heading"
                                value={entry.heading}
                                onChange={(e) => patchEntry(sIdx, eIdx, { heading: e.target.value })}
                                placeholder="Role, project, or degree"
                                className="field field-focus rounded-xl px-3 py-1.5 text-sm font-medium text-espresso outline-none"
                              />
                              <input
                                ref={setRef(`em-${entry.id}`)}
                                aria-label="Entry details"
                                value={entry.meta}
                                onChange={(e) => patchEntry(sIdx, eIdx, { meta: e.target.value })}
                                placeholder="Company, dates, location"
                                className="field field-focus rounded-xl px-3 py-1.5 text-sm text-mocha outline-none"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => removeEntry(sIdx, eIdx)}
                              aria-label="Remove entry (moves text to unplaced)"
                              title="Remove entry (moves text to unplaced)"
                              className="rounded-lg p-1.5 text-mocha transition-colors hover:bg-white/70 hover:text-clay"
                            >
                              <Trash2 className="size-3.5" aria-hidden />
                            </button>
                          </div>

                          {section.kind === "skills" ? (
                            <div className="mt-2.5 space-y-2">
                              <TagInput
                                label="Skills"
                                max={Infinity}
                                tags={entry.lines.map((l) => l.text).filter(Boolean)}
                                onChange={(nextTags) => {
                                  const lines = nextTags.map((text, idx) => ({
                                    id: entry.lines[idx]?.id || nextId("l"),
                                    text,
                                  }));
                                  patchEntry(sIdx, eIdx, { lines });
                                }}
                                placeholder="Add a skill and press Enter"
                                hint="Press Enter to add, × to remove. Use Merge/Split below if two words belong together or apart."
                              />
                              <div className="flex flex-wrap gap-2">
                                {entry.lines.length >= 2 && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      const n = entry.lines.length;
                                      const merged = {
                                        id: entry.lines[n - 2].id,
                                        text: `${entry.lines[n - 2].text} ${entry.lines[n - 1].text}`.trim(),
                                      };
                                      patchEntry(sIdx, eIdx, { lines: [...entry.lines.slice(0, n - 2), merged] });
                                    }}
                                  >
                                    Merge last two
                                  </Button>
                                )}
                                {entry.lines.some((l) => l.text.trim().includes(" ")) && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      const lastSpaceIdx = [...entry.lines]
                                        .map((l, i) => (l.text.trim().includes(" ") ? i : -1))
                                        .filter((i) => i >= 0)
                                        .pop();
                                      if (lastSpaceIdx == null) return;
                                      const target = entry.lines[lastSpaceIdx];
                                      const parts = target.text.trim().split(/\s+/);
                                      if (parts.length < 2) return;
                                      const splitLines = [
                                        { id: target.id, text: parts[0] },
                                        { id: nextId("l"), text: parts.slice(1).join(" ") },
                                      ];
                                      const next = [...entry.lines];
                                      next.splice(lastSpaceIdx, 1, ...splitLines);
                                      patchEntry(sIdx, eIdx, { lines: next });
                                    }}
                                  >
                                    Split last multi-word
                                  </Button>
                                )}
                              </div>
                            </div>
                          ) : (
                          <>
                          <Reorder.Group
                            axis="y"
                            values={entry.lines}
                            onReorder={(nextLines) => reorderLines(sIdx, eIdx, nextLines)}
                            className="mt-2.5 space-y-2"
                          >
                            {entry.lines.map((line, lIdx) => (
                              <Reorder.Item key={line.id} value={line} className="list-none space-y-1">
                                <div className="flex items-start gap-1.5">
                                  <span className="mt-2 cursor-grab text-taupe/80 active:cursor-grabbing" title="Drag to reorder line" aria-hidden>
                                    <GripVertical className="size-3.5" />
                                  </span>
                                  <textarea
                                    ref={setRef(`ln-${line.id}`)}
                                    rows={Math.max(1, Math.min(4, Math.ceil((line.text?.length || 1) / 52)))}
                                    aria-label={`Line ${lIdx + 1}`}
                                    value={line.text}
                                    onChange={(e) => setLineText(sIdx, eIdx, lIdx, e.target.value)}
                                    placeholder="Resume line or bullet…"
                                    className="field field-focus flex-1 resize-y rounded-xl px-3 py-1.5 text-sm leading-relaxed text-espresso outline-none"
                                  />
                                  <div className="flex shrink-0 flex-col items-center gap-0.5 pt-0.5">
                                    <button
                                      type="button"
                                      disabled={lIdx === 0}
                                      onClick={() => moveLine(sIdx, eIdx, lIdx, -1)}
                                      aria-label="Move line up"
                                      className="rounded p-1 text-mocha hover:bg-white/70 hover:text-espresso disabled:opacity-35"
                                    >
                                      <ArrowUp className="size-3" aria-hidden />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={lIdx === entry.lines.length - 1}
                                      onClick={() => moveLine(sIdx, eIdx, lIdx, 1)}
                                      aria-label="Move line down"
                                      className="rounded p-1 text-mocha hover:bg-white/70 hover:text-espresso disabled:opacity-35"
                                    >
                                      <ArrowDown className="size-3" aria-hidden />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeLine(sIdx, eIdx, lIdx)}
                                      aria-label="Move line to unplaced"
                                      title="Move line to unplaced"
                                      className="rounded p-1 text-mocha hover:bg-white/70 hover:text-clay"
                                    >
                                      <Trash2 className="size-3" aria-hidden />
                                    </button>
                                  </div>
                                </div>
                                {doc.sections.length > 1 && (
                                  <div className="flex justify-end pr-6">
                                    <label className="sr-only" htmlFor={`move-${line.id}`}>Move line to another section</label>
                                    <select
                                      id={`move-${line.id}`}
                                      value={section.id}
                                      onChange={(e) => moveLineToSection(sIdx, eIdx, lIdx, e.target.value)}
                                      className="rounded-full bg-white/50 px-2.5 py-0.5 text-[11px] text-mocha outline-none ring-1 ring-inset ring-sand/80"
                                    >
                                      {doc.sections.map((target) => (
                                        <option key={target.id} value={target.id}>
                                          {target.id === section.id ? `In: ${target.title}` : `Move to: ${target.title}`}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                )}
                              </Reorder.Item>
                            ))}
                          </Reorder.Group>

                          <div className="mt-2">
                            <Button size="sm" variant="ghost" icon={Plus} onClick={() => addLine(sIdx, eIdx)}>
                              Add line
                            </Button>
                          </div>
                          </>
                          )}
                        </Reorder.Item>
                      ))}
                    </Reorder.Group>

                    <Button size="sm" variant="glass" icon={Plus} onClick={() => addEntry(sIdx)}>
                      Add entry
                    </Button>
                  </div>
                )}
              </GlassCard>
            </Reorder.Item>
          );
        })}
      </Reorder.Group>

      {/* Add Section */}
      <GlassCard padded="md">
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="new-section-kind" className="text-sm font-medium text-espresso">Add section</label>
          <select
            id="new-section-kind"
            value={newSectionKind}
            onChange={(e) => setNewSectionKind(e.target.value)}
            className="field rounded-full px-3.5 py-1.5 text-sm text-espresso outline-none"
          >
            {SECTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <Button size="sm" variant="glass" icon={Plus} onClick={addSection}>Add</Button>
        </div>
      </GlassCard>

      {/* Unplaced lines at the BOTTOM of the Content tab */}
      {(unplaced.length > 0 || deletedStack.length > 0) && (
        <div ref={unplacedRef} id="unplaced-section" className="scroll-mt-24">
          <GlassCard strong padded="md" aria-labelledby="unplaced-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="unplaced-heading" className="text-base font-semibold">
                  Unplaced lines {unplaced.length > 0 && <Badge tone="amber" className="ml-1.5 align-middle">{unplaced.length}</Badge>}
                </h2>
                <p className="mt-0.5 text-xs text-mocha">
                  Not included in exported resumes. Assign a line to keep it, or delete it explicitly.
                </p>
              </div>
              {deletedStack.length > 0 && (
                <Button size="sm" variant="glass" icon={Undo2} onClick={undoDeleteUnplaced}>
                  Undo delete
                </Button>
              )}
            </div>

            {unplaced.length > 0 && (
              <ul className="mt-3 space-y-2.5">
                {unplaced.map((text, idx) => (
                  <li key={`${idx}-${text.slice(0, 16)}`} className="rounded-2xl bg-white/60 p-3 ring-1 ring-inset ring-sand">
                    <p className="text-sm text-espresso">{text}</p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <label className="sr-only" htmlFor={`assign-${idx}`}>Move line to</label>
                      <select
                        id={`assign-${idx}`}
                        value={assignTarget[idx] || doc.sections[0]?.id || "__contact__"}
                        onChange={(e) => setAssignTarget((m) => ({ ...m, [idx]: e.target.value }))}
                        className="field rounded-full px-3 py-1 text-xs text-espresso outline-none"
                      >
                        <option value="__contact__">Contact Information</option>
                        {doc.sections.map((s) => (
                          <option key={s.id} value={s.id}>{s.title}</option>
                        ))}
                      </select>
                      <Button size="sm" variant="glass" onClick={() => assignUnplaced(idx)}>Move</Button>
                      <Button size="sm" variant="ghost" icon={Trash2} onClick={() => deleteUnplaced(idx)} aria-label={`Delete unplaced line: ${text}`}>
                        Delete
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </GlassCard>
        </div>
      )}
    </div>
  );
}
