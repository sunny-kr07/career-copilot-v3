import { useEffect, useRef, useState } from "react";
import { Reorder } from "motion/react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Github,
  GripVertical,
  Italic,
  Linkedin,
  Mail,
  Phone,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Underline,
  Undo2,
  User,
} from "lucide-react";
import { cn } from "../../lib/cn";
import { FONT_OPTIONS, getSectionRegion, moveSectionToRegion, templateHasSidebar } from "../../lib/tailor";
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

export function StructureEditor({ doc, unplaced, design, onDesignChange, onChange, focusTarget, onFocusHandled }) {
  const [newSectionKind, setNewSectionKind] = useState("experience");
  const [newContact, setNewContact] = useState("");
  const [deletedStack, setDeletedStack] = useState([]); // [{ text, index }]
  const [assignTarget, setAssignTarget] = useState({}); // { [unplacedIdx]: sectionId | "__contact__" }
  const [collapsed, setCollapsed] = useState({}); // { [sectionId]: boolean }
  const [openStyle, setOpenStyle] = useState({}); // { [sectionId]: boolean }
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

  const CONTACT_MATCHERS = {
    email: (c) => /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test((c || "").replace(/^(?:email|e-mail|mail)\s*[:\-]\s*/i, "").trim()),
    phone: (c) => {
      const s = (c || "").replace(/^(?:phone|mobile|mob|tel)\s*[:\-]\s*/i, "").trim();
      const digits = s.replace(/\D/g, "");
      return /^\+?\d[\d\s().\-]{8,16}\d$/.test(s) && digits.length >= 10 && digits.length <= (s.startsWith("+") ? 15 : 12);
    },
    linkedin: (c) => (c || "").toLowerCase().includes("linkedin.com"),
    github: (c) => (c || "").toLowerCase().includes("github.com"),
  };

  const [profileDrafts, setProfileDrafts] = useState(() => ({
    phone: doc.contact.find(CONTACT_MATCHERS.phone) || "",
    email: doc.contact.find(CONTACT_MATCHERS.email) || "",
    linkedin: doc.contact.find(CONTACT_MATCHERS.linkedin) || "",
    github: doc.contact.find(CONTACT_MATCHERS.github) || "",
  }));
  const [editingProfile, setEditingProfile] = useState(null);

  useEffect(() => {
    setProfileDrafts((prev) => ({
      phone: editingProfile === "phone" ? prev.phone : (doc.contact.find(CONTACT_MATCHERS.phone) || ""),
      email: editingProfile === "email" ? prev.email : (doc.contact.find(CONTACT_MATCHERS.email) || ""),
      linkedin: editingProfile === "linkedin" ? prev.linkedin : (doc.contact.find(CONTACT_MATCHERS.linkedin) || ""),
      github: editingProfile === "github" ? prev.github : (doc.contact.find(CONTACT_MATCHERS.github) || ""),
    }));
  }, [doc.contact, editingProfile]);

  const commitContactField = (kind, rawValue) => {
    const value = rawValue.trim();
    const others = doc.contact.filter((c) => !CONTACT_MATCHERS[kind](c));
    if (!value) {
      update({ ...doc, contact: others });
      return;
    }
    const existingIdx = doc.contact.findIndex(CONTACT_MATCHERS[kind]);
    if (existingIdx >= 0) {
      update({ ...doc, contact: doc.contact.map((c, i) => (i === existingIdx ? value : c)) });
    } else {
      update({ ...doc, contact: [...doc.contact, value] });
    }
  };

  const isDedicatedContact = (c) =>
    CONTACT_MATCHERS.phone(c) ||
    CONTACT_MATCHERS.email(c) ||
    CONTACT_MATCHERS.linkedin(c) ||
    CONTACT_MATCHERS.github(c);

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

  const syncLayoutOrder = (nextSections) => {
    if (!design?.layout || !onDesignChange) return;
    const ids = nextSections.map((s) => s.id);
    const sideSet = new Set(design.layout.sidebar || []);
    const main = ids.filter((id) => !sideSet.has(id));
    const sidebar = ids.filter((id) => sideSet.has(id));
    onDesignChange({ ...design, layout: { main, sidebar } });
  };

  const moveSection = (sIdx, delta) => {
    const target = sIdx + delta;
    if (target < 0 || target >= doc.sections.length) return;
    const sections = [...doc.sections];
    const [item] = sections.splice(sIdx, 1);
    sections.splice(target, 0, item);
    update({ ...doc, sections });
    syncLayoutOrder(sections);
  };

  const removeSection = (sIdx) => {
    const sec = doc.sections[sIdx];
    const rescued = (sec.entries || []).flatMap(collectEntryText);
    const sections = doc.sections.filter((_, i) => i !== sIdx);
    update({ ...doc, sections }, [...unplaced, ...rescued]);
  };

  const duplicateSection = (sIdx) => {
    const src = doc.sections[sIdx];
    const clone = {
      ...src,
      id: nextId("s"),
      title: `${src.title} (Copy)`,
      entries: (src.entries || []).map((e) => ({
        ...e,
        id: nextId("e"),
        lines: (e.lines || []).map((ln) => ({ ...ln, id: nextId("l") })),
      })),
    };
    const sections = [...doc.sections];
    sections.splice(sIdx + 1, 0, clone);
    update({ ...doc, sections });
  };

  const reorderSections = (nextSections) => {
    update({ ...doc, sections: nextSections });
    syncLayoutOrder(nextSections);
  };

  // ---------------------------------------------------------------- entries
  const addEntry = (sIdx) => {
    const sec = doc.sections[sIdx];
    const entries = [...sec.entries, { id: nextId("e"), heading: "", meta: "", lines: [] }];
    patchSection(sIdx, { entries });
  };

  const duplicateEntry = (sIdx, eIdx) => {
    const sec = doc.sections[sIdx];
    const src = sec.entries[eIdx];
    const clone = {
      ...src,
      id: nextId("e"),
      lines: (src.lines || []).map((ln) => ({ ...ln, id: nextId("l") })),
    };
    const entries = [...sec.entries];
    entries.splice(eIdx + 1, 0, clone);
    patchSection(sIdx, { entries });
  };

  const moveEntry = (sIdx, eIdx, delta) => {
    const sec = doc.sections[sIdx];
    const target = eIdx + delta;
    if (target < 0 || target >= sec.entries.length) return;
    const entries = [...sec.entries];
    const [item] = entries.splice(eIdx, 1);
    entries.splice(target, 0, item);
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
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber/20 bg-amber/[0.06] px-4 py-2 backdrop-blur-sm">
          <span className="flex items-center gap-2 text-[13px] text-espresso">
            <span className="size-1.5 rounded-full bg-amber" aria-hidden />
            <span>
              <strong className="font-semibold">{unplaced.length}</strong> unplaced {unplaced.length === 1 ? "line" : "lines"}
            </span>
          </span>
          <button
            type="button"
            onClick={jumpToUnplaced}
            className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-espresso ring-1 ring-inset ring-sand/70 transition-colors hover:bg-white"
          >
            Review
          </button>
        </div>
      )}

      {/* Contact Information */}
      <GlassCard
        padded="none"
        className="overflow-hidden rounded-2xl border border-white/80 bg-white/65 shadow-[0_6px_24px_-16px_rgb(43_36_29/0.18)] backdrop-blur-md"
        aria-labelledby="contact-heading"
      >
        <button
          type="button"
          onClick={() => setContactOpen((v) => !v)}
          aria-expanded={contactOpen}
          className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-white/40"
        >
          {contactOpen ? <ChevronDown className="size-4 text-mocha/80" aria-hidden /> : <ChevronRight className="size-4 text-mocha/80" aria-hidden />}
          <span className="flex size-7 items-center justify-center rounded-lg bg-ivory text-mocha ring-1 ring-inset ring-sand/60">
            <User className="size-3.5" aria-hidden />
          </span>
          <h2 id="contact-heading" className="text-[14px] font-semibold tracking-[-0.01em] text-espresso">Contact Information</h2>
        </button>

        {contactOpen && (
          <div className="space-y-3 border-t border-sand/50 px-3.5 pb-3.5 pt-3">
            <div>
              <label htmlFor="tailor-full-name" className="mb-1 block text-[11px] font-medium uppercase tracking-[0.06em] text-mocha/80">
                Full name
              </label>
              <input
                id="tailor-full-name"
                ref={setRef("name")}
                value={doc.name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav Nair"
                className="w-full rounded-xl bg-ivory/65 px-3 py-2 text-[14px] font-medium text-espresso outline-none ring-1 ring-inset ring-transparent transition-all placeholder:text-taupe/70 hover:bg-white/80 focus:bg-white focus:ring-champagne"
              />
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {[
                { key: "phone", label: "Phone", icon: Phone, placeholder: "+91 98765 43210" },
                { key: "email", label: "Email", icon: Mail, placeholder: "you@example.com" },
                { key: "linkedin", label: "LinkedIn", icon: Linkedin, placeholder: "linkedin.com/in/your-name" },
                { key: "github", label: "GitHub", icon: Github, placeholder: "github.com/your-username" },
              ].map(({ key, label, icon: IconComp, placeholder }) => (
                <div key={key}>
                  <label htmlFor={`tailor-contact-${key}`} className="mb-1 block text-[11px] font-medium text-mocha/80">
                    {label}
                  </label>
                  <div className="flex items-center gap-2 rounded-xl bg-ivory/65 px-3 py-1.5 ring-1 ring-inset ring-transparent transition-all hover:bg-white/80 focus-within:bg-white focus-within:ring-champagne">
                    <IconComp className="size-3.5 shrink-0 text-taupe" aria-hidden />
                    <input
                      id={`tailor-contact-${key}`}
                      value={profileDrafts[key]}
                      placeholder={placeholder}
                      onFocus={() => setEditingProfile(key)}
                      onChange={(e) => setProfileDrafts((prev) => ({ ...prev, [key]: e.target.value }))}
                      onBlur={(e) => {
                        commitContactField(key, e.target.value);
                        setEditingProfile(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commitContactField(key, e.currentTarget.value);
                          e.currentTarget.blur();
                        }
                      }}
                      className="min-w-0 flex-1 bg-transparent text-[13px] text-espresso outline-none placeholder:text-taupe/70"
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-medium text-mocha/80">Other details (location, portfolio)</p>
              {doc.contact.map((line, idx) =>
                isDedicatedContact(line) ? null : (
                  <div key={idx} className="group flex items-center gap-1.5">
                    <input
                      ref={setRef(`contact-${idx}`)}
                      aria-label={`Contact line ${idx + 1}`}
                      value={line}
                      onChange={(e) => setContactLine(idx, e.target.value)}
                      className="min-w-0 flex-1 rounded-xl bg-ivory/65 px-3 py-1.5 text-[13px] text-espresso outline-none ring-1 ring-inset ring-transparent transition-all hover:bg-white/80 focus:bg-white focus:ring-champagne"
                    />
                    <button
                      type="button"
                      onClick={() => removeContactLine(idx)}
                      aria-label={`Move contact line ${idx + 1} to unplaced`}
                      title="Move to unplaced"
                      className="rounded-lg p-1.5 text-taupe/70 transition-colors hover:bg-clay/10 hover:text-clay"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                ),
              )}
              <div className="flex flex-wrap gap-2 pt-0.5">
                <input
                  aria-label="New contact line"
                  value={newContact}
                  onChange={(e) => setNewContact(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addContactLine(); } }}
                  placeholder="City, website, or portfolio link"
                  className="min-w-[180px] flex-1 rounded-xl bg-ivory/65 px-3 py-1.5 text-[13px] text-espresso outline-none ring-1 ring-inset ring-sand/60 transition-all placeholder:text-taupe/70 hover:bg-white/80 focus:bg-white focus:ring-champagne"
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
                padded="none"
                className={cn(
                  "overflow-hidden rounded-2xl border border-white/80 bg-white/65 shadow-[0_6px_24px_-16px_rgb(43_36_29/0.18)] backdrop-blur-md transition-opacity",
                  hidden && "opacity-60",
                )}
                aria-labelledby={`sec-head-${section.id}`}
              >
                <div className="flex items-center gap-1.5 px-3.5 py-2.5">
                  <span className="cursor-grab text-taupe/55 hover:text-mocha active:cursor-grabbing" title="Drag to reorder section" aria-hidden>
                    <GripVertical className="size-4" />
                  </span>
                  <button
                    type="button"
                    aria-expanded={!isCollapsed}
                    aria-label={isCollapsed ? `Expand ${section.title}` : `Collapse ${section.title}`}
                    onClick={() => setCollapsed((c) => ({ ...c, [section.id]: !c[section.id] }))}
                    className="rounded-md p-1 text-mocha/80 transition-colors hover:bg-sand/45 hover:text-espresso"
                  >
                    {isCollapsed ? <ChevronRight className="size-4" aria-hidden /> : <ChevronDown className="size-4" aria-hidden />}
                  </button>
                  <input
                    id={`sec-head-${section.id}`}
                    ref={setRef(`sec-${section.id}`)}
                    aria-label="Section title"
                    value={section.title}
                    onChange={(e) => patchSection(sIdx, { title: e.target.value })}
                    className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 text-[14px] font-semibold tracking-[-0.01em] text-espresso outline-none transition-colors hover:bg-white/60 focus:bg-white focus:ring-1 focus:ring-champagne"
                  />
                  <div className="flex items-center gap-0.5">
                    {!isCollapsed && (
                      <button
                        type="button"
                        aria-pressed={!!openStyle[section.id]}
                        onClick={() => setOpenStyle((m) => ({ ...m, [section.id]: !m[section.id] }))}
                        aria-label={`Formatting options for ${section.title}`}
                        title="Style & layout"
                        className={cn(
                          "rounded-lg p-1.5 transition-colors",
                          openStyle[section.id]
                            ? "bg-espresso text-ivory"
                            : "text-taupe/80 hover:bg-sand/45 hover:text-espresso",
                        )}
                      >
                        <SlidersHorizontal className="size-3.5" aria-hidden />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => duplicateSection(sIdx)}
                      aria-label={`Duplicate ${section.title}`}
                      title="Duplicate section"
                      className="rounded-lg p-1.5 text-taupe/80 transition-colors hover:bg-sand/45 hover:text-espresso"
                    >
                      <Copy className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-pressed={hidden}
                      onClick={() => patchSection(sIdx, { hidden: !hidden })}
                      aria-label={hidden ? `Show ${section.title}` : `Hide ${section.title}`}
                      title={hidden ? "Show in resume" : "Hide from resume"}
                      className="rounded-lg p-1.5 text-taupe/80 transition-colors hover:bg-sand/45 hover:text-espresso"
                    >
                      {hidden ? <EyeOff className="size-3.5" aria-hidden /> : <Eye className="size-3.5" aria-hidden />}
                    </button>
                    <button
                      type="button"
                      disabled={sIdx === 0}
                      onClick={() => moveSection(sIdx, -1)}
                      aria-label={`Move ${section.title} up`}
                      className="rounded-lg p-1.5 text-taupe/80 transition-colors hover:bg-sand/45 hover:text-espresso disabled:opacity-25"
                    >
                      <ArrowUp className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      disabled={sIdx === doc.sections.length - 1}
                      onClick={() => moveSection(sIdx, 1)}
                      aria-label={`Move ${section.title} down`}
                      className="rounded-lg p-1.5 text-taupe/80 transition-colors hover:bg-sand/45 hover:text-espresso disabled:opacity-25"
                    >
                      <ArrowDown className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSection(sIdx)}
                      aria-label={`Remove ${section.title} (moves its text to unplaced)`}
                      title="Remove section (moves text to unplaced)"
                      className="rounded-lg p-1.5 text-taupe/80 transition-colors hover:bg-clay/10 hover:text-clay"
                    >
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  </div>
                </div>

                {!isCollapsed && (
                  <div className="space-y-3 border-t border-sand/50 px-3.5 pb-3.5 pt-3">
                    {openStyle[section.id] && (
                      <div className="space-y-2.5 rounded-xl bg-ivory/75 p-2.5 ring-1 ring-inset ring-sand/60">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <label className="text-[11px] font-medium text-mocha" htmlFor={`sec-kind-${section.id}`}>Type</label>
                            <select
                              id={`sec-kind-${section.id}`}
                              value={section.kind}
                              onChange={(e) => patchSection(sIdx, { kind: e.target.value })}
                              className="rounded-lg bg-white px-2.5 py-1 text-[11px] text-espresso outline-none ring-1 ring-inset ring-sand/70"
                            >
                              {SECTION_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                              ))}
                            </select>
                          </div>
                          {templateHasSidebar(design?.id) && onDesignChange && (
                            <div className="flex items-center gap-2">
                              <label className="text-[11px] font-medium text-mocha" htmlFor={`sec-region-${section.id}`}>Column</label>
                              <select
                                id={`sec-region-${section.id}`}
                                value={getSectionRegion(doc, design, section.id)}
                                onChange={(e) =>
                                  onDesignChange({
                                    ...design,
                                    layout: moveSectionToRegion(doc, design, section.id, e.target.value),
                                  })
                                }
                                className="rounded-lg bg-white px-2.5 py-1 text-[11px] text-espresso outline-none ring-1 ring-inset ring-sand/70"
                              >
                                <option value="main">Main</option>
                                <option value="sidebar">Sidebar</option>
                              </select>
                            </div>
                          )}
                        </div>

                    {/* Per-section text formatting toolbar (inside Style drawer) */}
                    {(() => {
                      const st = section.style || {};
                      const patchStyle = (p) => patchSection(sIdx, { style: { ...st, ...p } });
                      const hasOverride = !!(st.font || (st.sizeScale && st.sizeScale !== 1) || st.bold || st.italic || st.underline || (st.align && st.align !== "left") || st.uppercase === false || st.color);
                      const toggleBtn = (active, onClick, label, IconComp, title) => (
                        <button
                          type="button"
                          aria-pressed={!!active}
                          aria-label={label}
                          title={title || label}
                          onClick={onClick}
                          className={cn(
                            "rounded-lg p-1.5 transition-colors ring-1 ring-inset",
                            active
                              ? "bg-espresso text-ivory ring-espresso"
                              : "bg-white text-mocha ring-sand/70 hover:text-espresso",
                          )}
                        >
                          <IconComp className="size-3.5" aria-hidden />
                        </button>
                      );
                      return (
                        <div className="flex flex-wrap items-center gap-1.5 border-t border-sand/50 pt-2">
                          <select
                            aria-label="Section font"
                            value={st.font || ""}
                            onChange={(e) => patchStyle({ font: e.target.value || undefined })}
                            className="rounded-lg bg-white px-2 py-1 text-[11px] text-espresso outline-none ring-1 ring-inset ring-sand/70"
                          >
                            <option value="">Default font</option>
                            {FONT_OPTIONS.map((f) => (
                              <option key={f.value} value={f.value}>{f.label.split(" (")[0]}</option>
                            ))}
                          </select>
                          <select
                            aria-label="Section text size"
                            value={String(st.sizeScale ?? 1)}
                            onChange={(e) => patchStyle({ sizeScale: Number(e.target.value) })}
                            className="rounded-lg bg-white px-2 py-1 text-[11px] text-espresso outline-none ring-1 ring-inset ring-sand/70"
                          >
                            {[0.85, 0.9, 0.95, 1, 1.08, 1.15, 1.25].map((scale) => (
                              <option key={scale} value={String(scale)}>{Math.round(scale * 100)}%</option>
                            ))}
                          </select>
                          {toggleBtn(st.bold, () => patchStyle({ bold: !st.bold }), "Bold section text", Bold, "Bold")}
                          {toggleBtn(st.italic, () => patchStyle({ italic: !st.italic }), "Italic section text", Italic, "Italic")}
                          {toggleBtn(st.underline, () => patchStyle({ underline: !st.underline }), "Underline section heading", Underline, "Underline heading")}
                          <button
                            type="button"
                            aria-pressed={st.uppercase !== false}
                            title="Uppercase section heading"
                            onClick={() => patchStyle({ uppercase: st.uppercase === false ? true : false })}
                            className={cn(
                              "rounded-lg px-1.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition-colors",
                              st.uppercase !== false
                                ? "bg-espresso text-ivory ring-espresso"
                                : "bg-white text-mocha ring-sand/70 hover:text-espresso",
                            )}
                          >
                            AA
                          </button>
                          {toggleBtn((st.align || "left") === "left", () => patchStyle({ align: "left" }), "Align left", AlignLeft)}
                          {toggleBtn(st.align === "center", () => patchStyle({ align: "center" }), "Align center", AlignCenter)}
                          {toggleBtn(st.align === "right", () => patchStyle({ align: "right" }), "Align right", AlignRight)}
                          <label className="ml-0.5 flex items-center gap-1 rounded-lg bg-white px-1.5 py-0.5 text-[11px] text-mocha ring-1 ring-inset ring-sand/70" title="Section heading colour">
                            <input
                              type="color"
                              aria-label="Section heading colour"
                              value={st.color || "#2b241d"}
                              onChange={(e) => patchStyle({ color: e.target.value })}
                              className="size-4 cursor-pointer border-0 bg-transparent p-0"
                            />
                          </label>
                          {hasOverride && (
                            <button
                              type="button"
                              onClick={() => patchSection(sIdx, { style: null })}
                              title="Reset section formatting"
                              className="ml-auto rounded-lg p-1 text-mocha hover:bg-white hover:text-espresso"
                            >
                              <RotateCcw className="size-3.5" aria-hidden />
                            </button>
                          )}
                        </div>
                      );
                    })()}
                      </div>
                    )}

                    <Reorder.Group
                      axis="y"
                      values={section.entries}
                      onReorder={(nextEntries) => reorderEntries(sIdx, nextEntries)}
                      className="space-y-2.5"
                    >
                      {section.entries.map((entry, eIdx) => (
                        <Reorder.Item key={entry.id} value={entry} className="list-none rounded-xl bg-white/55 p-2.5 ring-1 ring-inset ring-sand/45 transition-colors hover:bg-white/75">
                          <div className="flex items-start gap-1">
                            <span className="mt-1.5 cursor-grab text-taupe/50 hover:text-mocha active:cursor-grabbing" title="Drag to reorder entry" aria-hidden>
                              <GripVertical className="size-3.5" />
                            </span>
                            <div className="grid flex-1 gap-1.5 sm:grid-cols-2">
                              <input
                                ref={setRef(`eh-${entry.id}`)}
                                aria-label="Entry heading"
                                value={entry.heading}
                                onChange={(e) => patchEntry(sIdx, eIdx, { heading: e.target.value })}
                                placeholder="Role, project, or degree"
                                className="rounded-lg bg-transparent px-2 py-1 text-[13.5px] font-medium text-espresso outline-none transition-colors placeholder:text-taupe/65 hover:bg-ivory/70 focus:bg-white focus:ring-1 focus:ring-champagne"
                              />
                              <input
                                ref={setRef(`em-${entry.id}`)}
                                aria-label="Entry details"
                                value={entry.meta}
                                onChange={(e) => patchEntry(sIdx, eIdx, { meta: e.target.value })}
                                placeholder="Company, dates, location"
                                className="rounded-lg bg-transparent px-2 py-1 text-[13px] text-mocha outline-none transition-colors placeholder:text-taupe/65 hover:bg-ivory/70 focus:bg-white focus:ring-1 focus:ring-champagne"
                              />
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5 pt-0.5">
                              <button
                                type="button"
                                onClick={() => duplicateEntry(sIdx, eIdx)}
                                aria-label="Duplicate entry"
                                title="Duplicate entry"
                                className="rounded-md p-1 text-taupe/70 transition-colors hover:bg-sand/45 hover:text-espresso"
                              >
                                <Copy className="size-3.5" aria-hidden />
                              </button>
                              <button
                                type="button"
                                disabled={eIdx === 0}
                                onClick={() => moveEntry(sIdx, eIdx, -1)}
                                aria-label="Move entry up"
                                className="rounded-md p-1 text-taupe/70 transition-colors hover:bg-sand/45 hover:text-espresso disabled:opacity-25"
                              >
                                <ArrowUp className="size-3.5" aria-hidden />
                              </button>
                              <button
                                type="button"
                                disabled={eIdx === section.entries.length - 1}
                                onClick={() => moveEntry(sIdx, eIdx, 1)}
                                aria-label="Move entry down"
                                className="rounded-md p-1 text-taupe/70 transition-colors hover:bg-sand/45 hover:text-espresso disabled:opacity-25"
                              >
                                <ArrowDown className="size-3.5" aria-hidden />
                              </button>
                              <button
                                type="button"
                                onClick={() => removeEntry(sIdx, eIdx)}
                                aria-label="Remove entry (moves text to unplaced)"
                                title="Remove entry (moves text to unplaced)"
                                className="rounded-md p-1 text-taupe/70 transition-colors hover:bg-clay/10 hover:text-clay"
                              >
                                <Trash2 className="size-3.5" aria-hidden />
                              </button>
                            </div>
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
                            className="mt-2 space-y-1.5"
                          >
                            {entry.lines.map((line, lIdx) => (
                              <Reorder.Item key={line.id} value={line} className="group/line list-none">
                                <div className="flex items-start gap-1">
                                  <span className="mt-2 cursor-grab text-taupe/45 hover:text-mocha active:cursor-grabbing" title="Drag to reorder line" aria-hidden>
                                    <GripVertical className="size-3.5" />
                                  </span>
                                  <textarea
                                    ref={setRef(`ln-${line.id}`)}
                                    rows={Math.max(1, Math.min(4, Math.ceil((line.text?.length || 1) / 52)))}
                                    aria-label={`Line ${lIdx + 1}`}
                                    value={line.text}
                                    onChange={(e) => setLineText(sIdx, eIdx, lIdx, e.target.value)}
                                    placeholder="Resume line or bullet…"
                                    className="flex-1 resize-y rounded-lg bg-ivory/50 px-2.5 py-1.5 text-[13px] leading-relaxed text-espresso outline-none ring-1 ring-inset ring-transparent transition-all placeholder:text-taupe/65 hover:bg-ivory/90 focus:bg-white focus:ring-champagne"
                                  />
                                  <div className="flex shrink-0 flex-col items-center gap-0.5 pt-0.5 opacity-60 transition-opacity group-hover/line:opacity-100 focus-within:opacity-100">
                                    <button
                                      type="button"
                                      disabled={lIdx === 0}
                                      onClick={() => moveLine(sIdx, eIdx, lIdx, -1)}
                                      aria-label="Move line up"
                                      className="rounded p-0.5 text-taupe hover:bg-sand/45 hover:text-espresso disabled:opacity-25"
                                    >
                                      <ArrowUp className="size-3" aria-hidden />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={lIdx === entry.lines.length - 1}
                                      onClick={() => moveLine(sIdx, eIdx, lIdx, 1)}
                                      aria-label="Move line down"
                                      className="rounded p-0.5 text-taupe hover:bg-sand/45 hover:text-espresso disabled:opacity-25"
                                    >
                                      <ArrowDown className="size-3" aria-hidden />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeLine(sIdx, eIdx, lIdx)}
                                      aria-label="Move line to unplaced"
                                      title="Move line to unplaced"
                                      className="rounded p-0.5 text-taupe hover:bg-clay/10 hover:text-clay"
                                    >
                                      <Trash2 className="size-3" aria-hidden />
                                    </button>
                                  </div>
                                </div>
                                {doc.sections.length > 1 && (
                                  <div className="mt-0.5 flex justify-end pr-6 opacity-0 transition-opacity group-hover/line:opacity-100 focus-within:opacity-100">
                                    <label className="sr-only" htmlFor={`move-${line.id}`}>Move line to another section</label>
                                    <select
                                      id={`move-${line.id}`}
                                      value={section.id}
                                      onChange={(e) => moveLineToSection(sIdx, eIdx, lIdx, e.target.value)}
                                      className="rounded-md bg-transparent px-1.5 py-0.5 text-[10.5px] text-taupe outline-none transition-colors hover:bg-ivory hover:text-espresso focus:bg-white focus:text-espresso focus:ring-1 focus:ring-sand/70"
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

                          <div className="mt-1.5 pl-4">
                            <button
                              type="button"
                              onClick={() => addLine(sIdx, eIdx)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-mocha/80 transition-colors hover:bg-ivory hover:text-espresso"
                            >
                              <Plus className="size-3" aria-hidden />
                              Add line
                            </button>
                          </div>
                          </>
                          )}
                        </Reorder.Item>
                      ))}
                    </Reorder.Group>

                    <button
                      type="button"
                      onClick={() => addEntry(sIdx)}
                      className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[12.5px] font-medium text-mocha transition-colors hover:bg-white/75 hover:text-espresso"
                    >
                      <Plus className="size-3.5" aria-hidden />
                      Add entry
                    </button>
                  </div>
                )}
              </GlassCard>
            </Reorder.Item>
          );
        })}
      </Reorder.Group>

      {/* Add Section */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-dashed border-sand/80 bg-white/40 px-4 py-2.5 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="new-section-kind" className="text-[13px] font-medium text-mocha">Add section</label>
          <select
            id="new-section-kind"
            value={newSectionKind}
            onChange={(e) => setNewSectionKind(e.target.value)}
            className="rounded-lg bg-white/85 px-2.5 py-1 text-[13px] text-espresso outline-none ring-1 ring-inset ring-sand/70 transition-colors hover:bg-white"
          >
            {SECTION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
        </div>
        <Button size="sm" variant="glass" icon={Plus} onClick={addSection}>Add</Button>
      </div>

      {/* Unplaced lines at the BOTTOM of the Content tab */}
      {(unplaced.length > 0 || deletedStack.length > 0) && (
        <div ref={unplacedRef} id="unplaced-section" className="scroll-mt-24">
          <GlassCard
            padded="md"
            className="rounded-2xl border border-white/80 bg-white/65 shadow-[0_6px_24px_-16px_rgb(43_36_29/0.18)] backdrop-blur-md"
            aria-labelledby="unplaced-heading"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="unplaced-heading" className="text-[14px] font-semibold tracking-[-0.01em] text-espresso">
                  Unplaced lines {unplaced.length > 0 && <Badge tone="amber" className="ml-1.5 align-middle">{unplaced.length}</Badge>}
                </h2>
                <p className="mt-0.5 text-[12px] text-mocha/85">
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
              <ul className="mt-3 space-y-2">
                {unplaced.map((text, idx) => (
                  <li key={`${idx}-${text.slice(0, 16)}`} className="rounded-xl bg-ivory/70 p-2.5 ring-1 ring-inset ring-sand/55">
                    <p className="text-[13px] leading-relaxed text-espresso">{text}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <label className="sr-only" htmlFor={`assign-${idx}`}>Move line to</label>
                      <select
                        id={`assign-${idx}`}
                        value={assignTarget[idx] || doc.sections[0]?.id || "__contact__"}
                        onChange={(e) => setAssignTarget((m) => ({ ...m, [idx]: e.target.value }))}
                        className="rounded-lg bg-white px-2.5 py-1 text-[11.5px] text-espresso outline-none ring-1 ring-inset ring-sand/70"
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
