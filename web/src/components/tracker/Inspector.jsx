import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, Eye, FileText, Maximize2, MessageCircle, Trash2, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { setState, useSession } from "../../lib/store";
import { DEFAULT_DESIGN, PAPER_MM } from "../../lib/tailor";
import { sanitizeHttpUrl } from "../../lib/tracker/duplicate";
import { isDateString, PRIORITIES, SOURCES, WORK_MODES } from "../../lib/tracker/status";
import { docToPlainText, listVersions } from "../../lib/versions";
import { ResumeTemplate } from "../tailor/ResumeTemplates";
import { ContactList } from "./ContactList";
import { StageMenu } from "./StageMenu";
import { StageTrail } from "./StageTrail";
import { TaskList } from "./TaskList";
import { Timeline } from "./Timeline";

function Field({ id, label, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-[12px] font-medium text-[#6B5A49]">
        {label}
      </label>
      {children}
    </div>
  );
}

const inputCls =
  "min-h-[38px] w-full rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-[#FBF8F3]/60 px-2.5 text-[14px] text-[#2B241D] outline-none transition-colors hover:bg-white focus:border-[#2B241D] focus:bg-white";

export function Inspector({
  detail,
  loading,
  error,
  onClose,
  onUpdate,
  onChangeStatus,
  onDelete,
  onAddNote,
  onAddDocument,
  onDeleteDocument,
  onSaveTask,
  onCompleteTask,
  onDeleteTask,
}) {
  const navigate = useNavigate();
  const sessionResume = useSession((s) => s.resume);
  const sessionLetter = useSession((s) => s.letter);
  const sessionAnalysis = useSession((s) => s.analysis);
  const [savedFlag, setSavedFlag] = useState(false);
  const [draft, setDraft] = useState(null);
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [selectedResumeOpt, setSelectedResumeOpt] = useState("");
  const [showOtherDoc, setShowOtherDoc] = useState(false);
  const [otherDocKind, setOtherDocKind] = useState("letter");
  const [otherDocLabel, setOtherDocLabel] = useState("");
  const [otherDocText, setOtherDocText] = useState("");
  const [savingDoc, setSavingDoc] = useState(false);
  const [expandedDocId, setExpandedDocId] = useState(null);
  const [previewDocModal, setPreviewDocModal] = useState(null);
  const [fieldError, setFieldError] = useState(null);
  const savedVersions = listVersions();

  // Reset transient UI state when switching to a different application.
  useEffect(() => {
    setPreviewDocModal(null);
    setExpandedDocId(null);
    setShowOtherDoc(false);
    setFieldError(null);
  }, [detail?.id]);

  useEffect(() => {
    if (!detail) {
      setDraft(null);
      return;
    }
    setDraft({
      company: detail.company || "",
      role: detail.role || "",
      url: detail.url || "",
      location: detail.location || "",
      workMode: detail.workMode || "",
      source: detail.source || "other",
      priority: detail.priority || "",
      employmentType: detail.employmentType || "",
      experience: detail.experience || "",
      salary: detail.salary || "",
      appliedOn: detail.appliedOn || "",
      deadline: detail.deadline || "",
      notes: detail.notes || "",
    });
  }, [detail]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (previewDocModal) setPreviewDocModal(null);
      else onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, previewDocModal]);

  const flashSaved = () => {
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1800);
  };

  const commitField = async (key, value) => {
    if (!detail) return;
    setFieldError(null);
    if ((key === "company" || key === "role") && !String(value || "").trim()) {
      setFieldError(`${key === "company" ? "Company" : "Role"} cannot be empty.`);
      setDraft((d) => (d ? { ...d, [key]: detail[key] || "" } : d));
      return;
    }
    if ((key === "appliedOn" || key === "deadline") && value && !isDateString(value)) {
      return;
    }
    const prevVal = detail[key] ?? "";
    if (String(prevVal) === String(value ?? "")) return;
    try {
      await onUpdate(detail.id, { [key]: value === "" ? null : value });
      flashSaved();
    } catch (err) {
      setFieldError(err?.message || "Could not save change.");
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    const clean = noteText.trim();
    if (!clean || !detail) return;
    setSavingNote(true);
    try {
      await onAddNote(detail.id, clean);
      setNoteText("");
      flashSaved();
    } finally {
      setSavingNote(false);
    }
  };

  const safeLink = sanitizeHttpUrl(detail?.url);
  const firstResumeDoc = (detail?.documents || []).find((d) => d.kind === "resume") || null;

  const openResumePreview = (docItem) => {
    if (!docItem) return;
    if (docItem.data?.doc) {
      setPreviewDocModal(docItem);
    } else {
      setExpandedDocId(docItem.id);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#2B241D]/35 backdrop-blur-[3px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Application details"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-[680px] flex-col overflow-hidden rounded-t-[20px] border border-[rgb(43_36_29/0.12)] bg-white sm:max-h-[88dvh] sm:rounded-[20px]"
        style={{ boxShadow: "0 24px 64px -20px rgb(43 36 29 / 0.42)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top popup header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[rgb(43_36_29/0.10)] bg-white px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[10px] px-2 text-[14px] font-medium text-[#2B241D] hover:bg-[#F3EEE6] sm:hidden"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back
            </button>
            <span className="text-[13px] font-medium text-[#6B5A49]">
              {savedFlag ? "Saved" : "Application details"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {firstResumeDoc && (
              <button
                type="button"
                onClick={() => openResumePreview(firstResumeDoc)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-[10px] bg-[#F3EEE6] px-3 text-[12.5px] font-semibold text-[#2B241D] transition-colors hover:bg-[#e8e0d3]"
              >
                <Eye className="size-3.5" aria-hidden="true" />
                Preview resume
              </button>
            )}
            <button
              type="button"
              aria-label="Close details popup"
              onClick={onClose}
              className="inline-flex rounded-[10px] p-1.5 text-[#6B5A49] hover:bg-[#F3EEE6] hover:text-[#2B241D]"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">

      {loading && (
        <div className="p-6 text-[14px] text-[#6B5A49]">Loading application…</div>
      )}

      {!loading && error && (
        <div className="p-6 text-[14px] text-[#A14A3D]">{error}</div>
      )}

      {!loading && !error && !detail && (
        <div className="p-6">
          <h2 className="text-[17px] font-semibold text-[#2B241D]">Application not found</h2>
          <p className="mt-1 text-[14px] text-[#6B5A49]">
            It may have been deleted or this link is invalid.
          </p>
        </div>
      )}

      {!loading && !error && detail && draft && (
        <div className="flex-1 space-y-6 p-4 sm:p-5">
          {/* Identity & stage */}
          <div className="space-y-3">
            {fieldError && (
              <p role="alert" className="rounded-[8px] bg-[#A14A3D]/10 px-3 py-1.5 text-[12.5px] text-[#A14A3D]">
                {fieldError}
              </p>
            )}
            <div>
              <input
                aria-label="Company"
                value={draft.company}
                onChange={(e) => setDraft({ ...draft, company: e.target.value })}
                onBlur={(e) => commitField("company", e.target.value.trim())}
                className="w-full rounded-[8px] px-1 py-0.5 text-[20px] font-bold tracking-[-0.015em] text-[#2B241D] outline-none hover:bg-[#FBF8F3] focus:bg-[#FBF8F3]"
              />
              <input
                aria-label="Role"
                value={draft.role}
                onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                onBlur={(e) => commitField("role", e.target.value.trim())}
                className="w-full rounded-[8px] px-1 py-0.5 text-[15px] text-[#6B5A49] outline-none hover:bg-[#FBF8F3] focus:bg-[#FBF8F3]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <StageTrail status={detail.status} events={detail.events} showLabel={false} />
              <StageMenu
                value={detail.status}
                label="Application stage"
                onChange={(to) => onChangeStatus(detail.id, to)}
              />
            </div>

            {safeLink && (
              <a
                href={safeLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2F5F9E] hover:underline"
              >
                Open job posting
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          {/* Dates & details */}
          <section className="space-y-3 border-t border-[rgb(43_36_29/0.10)] pt-5">
            <h3 className="text-[15px] font-semibold text-[#2B241D]">Details</h3>
            <div className="grid grid-cols-2 gap-3">
              <Field id="ins-applied" label="Applied on">
                <input
                  id="ins-applied"
                  type="date"
                  value={draft.appliedOn}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft({ ...draft, appliedOn: val });
                    commitField("appliedOn", val || null);
                  }}
                  className={`${inputCls} tabular-nums`}
                />
              </Field>
              <Field id="ins-deadline" label="Deadline">
                <input
                  id="ins-deadline"
                  type="date"
                  value={draft.deadline}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft({ ...draft, deadline: val });
                    commitField("deadline", val || null);
                  }}
                  className={`${inputCls} tabular-nums`}
                />
              </Field>
              <Field id="ins-source" label="Source">
                <select
                  id="ins-source"
                  value={draft.source}
                  onChange={(e) => {
                    setDraft({ ...draft, source: e.target.value });
                    commitField("source", e.target.value);
                  }}
                  className={inputCls}
                >
                  {SOURCES.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </Field>
              <Field id="ins-priority" label="Priority">
                <select
                  id="ins-priority"
                  value={draft.priority}
                  onChange={(e) => {
                    setDraft({ ...draft, priority: e.target.value });
                    commitField("priority", e.target.value || null);
                  }}
                  className={inputCls}
                >
                  <option value="">None</option>
                  {PRIORITIES.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </Field>
              <Field id="ins-location" label="Location">
                <input
                  id="ins-location"
                  value={draft.location}
                  onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                  onBlur={(e) => commitField("location", e.target.value)}
                  className={inputCls}
                />
              </Field>
              <Field id="ins-workmode" label="Work mode">
                <select
                  id="ins-workmode"
                  value={draft.workMode}
                  onChange={(e) => {
                    setDraft({ ...draft, workMode: e.target.value });
                    commitField("workMode", e.target.value || null);
                  }}
                  className={inputCls}
                >
                  <option value="">Unspecified</option>
                  {WORK_MODES.map((w) => (
                    <option key={w.id} value={w.id}>{w.label}</option>
                  ))}
                </select>
              </Field>
            </div>
            <Field id="ins-salary" label="Salary range">
              <input
                id="ins-salary"
                value={draft.salary}
                onChange={(e) => setDraft({ ...draft, salary: e.target.value })}
                onBlur={(e) => commitField("salary", e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field id="ins-url" label="Job URL">
              <input
                id="ins-url"
                type="url"
                value={draft.url}
                onChange={(e) => setDraft({ ...draft, url: e.target.value })}
                onBlur={(e) => commitField("url", e.target.value)}
                placeholder="https://..."
                className={inputCls}
              />
            </Field>
          </section>

          {/* Tasks & interviews (.ics download) */}
          {onSaveTask && (
            <section className="space-y-2.5 border-t border-[rgb(43_36_29/0.10)] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-[#2B241D]">Tasks & interviews</h3>
                <button
                  type="button"
                  onClick={() => {
                    const jdDoc = (detail.documents || []).find((d) => d.kind === "jd");
                    setState({
                      jobTitle: detail.role,
                      ...(jdDoc?.text ? { jd: jdDoc.text } : {}),
                      flash: !sessionAnalysis
                        ? "Loaded role details. Run an analysis first to use Career Copilot for interview prep."
                        : undefined,
                    });
                    onClose?.();
                    navigate(sessionAnalysis ? "/app/coach" : "/app/analyze");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#F3EEE6] px-2.5 py-1 text-[12px] font-medium text-[#2B241D] hover:bg-[#e8e0d3]"
                >
                  <MessageCircle className="size-3.5" aria-hidden="true" />
                  Prepare for interview
                </button>
              </div>
              <TaskList
                application={detail}
                tasks={detail.tasks || []}
                onSaveTask={onSaveTask}
                onCompleteTask={onCompleteTask}
                onDeleteTask={onDeleteTask}
              />
            </section>
          )}

          {/* Contacts */}
          <section className="space-y-2.5 border-t border-[rgb(43_36_29/0.10)] pt-5">
            <h3 className="text-[15px] font-semibold text-[#2B241D]">Contacts</h3>
            <ContactList
              contacts={detail.contacts || []}
              onSaveContacts={async (next) => {
                await onUpdate(detail.id, { contacts: next });
                flashSaved();
              }}
            />
          </section>

          {/* Notes */}
          <section className="space-y-2.5 border-t border-[rgb(43_36_29/0.10)] pt-5">
            <h3 className="text-[15px] font-semibold text-[#2B241D]">Private notes</h3>
            <textarea
              aria-label="Private notes"
              rows={3}
              value={draft.notes}
              onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
              onBlur={(e) => commitField("notes", e.target.value)}
              placeholder="Research, recruiter conversations, questions to ask…"
              className="w-full rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-[#FBF8F3]/60 px-3 py-2 text-[14px] leading-relaxed text-[#2B241D] outline-none hover:bg-white focus:border-[#2B241D] focus:bg-white"
            />
          </section>

          {/* Timeline */}
          <section className="space-y-3 border-t border-[rgb(43_36_29/0.10)] pt-5">
            <h3 className="text-[15px] font-semibold text-[#2B241D]">Timeline</h3>
            <form onSubmit={handleAddNote} className="flex gap-2">
              <input
                aria-label="Add activity note"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Log a note or update…"
                className={inputCls}
              />
              <button
                type="submit"
                disabled={savingNote || !noteText.trim()}
                className="min-h-[38px] shrink-0 rounded-[10px] bg-[#F3EEE6] px-3 text-[13px] font-medium text-[#2B241D] hover:bg-[#e8e0d3] disabled:opacity-50"
              >
                Add
              </button>
            </form>
            <Timeline events={detail.events} />
          </section>

          {/* Documents & Resume Version snapshots */}
          <section className="space-y-3 border-t border-[rgb(43_36_29/0.10)] pt-5">
            <h3 className="text-[15px] font-semibold text-[#2B241D]">Resume & documents</h3>

            {onAddDocument && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <select
                    aria-label="Choose resume version to attach"
                    value={selectedResumeOpt}
                    onChange={(e) => setSelectedResumeOpt(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">Select resume version…</option>
                    {sessionResume && (
                      <option value="__current__">
                        Current uploaded: {sessionResume.name || "Resume"}
                      </option>
                    )}
                    {savedVersions.map((v) => (
                      <option key={v.id} value={v.id}>
                        Saved: {v.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedResumeOpt}
                    onClick={async () => {
                      if (selectedResumeOpt === "__current__" && sessionResume) {
                        await onAddDocument({
                          applicationId: detail.id,
                          kind: "resume",
                          label: sessionResume.name || "Uploaded resume",
                          text: sessionResume.text || "",
                          data: null,
                        });
                      } else {
                        const ver = savedVersions.find((v) => v.id === selectedResumeOpt);
                        if (ver) {
                          await onAddDocument({
                            applicationId: detail.id,
                            kind: "resume",
                            label: ver.name,
                            text: docToPlainText(ver.data?.doc),
                            data: { doc: ver.data?.doc, design: ver.data?.design },
                          });
                        }
                      }
                      setSelectedResumeOpt("");
                      flashSaved();
                    }}
                    className="min-h-[38px] shrink-0 rounded-[10px] bg-[#F3EEE6] px-3 text-[13px] font-medium text-[#2B241D] hover:bg-[#e8e0d3] disabled:opacity-50"
                  >
                    Attach
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {sessionLetter?.text && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onAddDocument({
                          applicationId: detail.id,
                          kind: "letter",
                          label: `Cover letter — ${detail.company}`,
                          text: sessionLetter.text,
                          data: null,
                        });
                        flashSaved();
                      }}
                      className="rounded-[8px] bg-[#FBF8F3] px-2.5 py-1.5 text-[12px] font-medium text-[#2B241D] ring-1 ring-inset ring-[rgb(43_36_29/0.12)] hover:bg-[#F3EEE6]"
                    >
                      + Attach current cover letter
                    </button>
                  )}
                  <button
                    type="button"
                    aria-expanded={showOtherDoc}
                    onClick={() => setShowOtherDoc((v) => !v)}
                    className="rounded-[8px] bg-[#FBF8F3] px-2.5 py-1.5 text-[12px] font-medium text-[#6B5A49] ring-1 ring-inset ring-[rgb(43_36_29/0.12)] hover:bg-[#F3EEE6] hover:text-[#2B241D]"
                  >
                    {showOtherDoc ? "Cancel" : "+ Add other document"}
                  </button>
                </div>

                {showOtherDoc && (
                  <form
                    className="space-y-2 rounded-[10px] border border-[rgb(43_36_29/0.10)] bg-[#FBF8F3]/70 p-3"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const label = otherDocLabel.trim();
                      const text = otherDocText.trim();
                      if (!label || !text) return;
                      setSavingDoc(true);
                      try {
                        await onAddDocument({
                          applicationId: detail.id,
                          kind: otherDocKind,
                          label,
                          text,
                          data: null,
                        });
                        setOtherDocLabel("");
                        setOtherDocText("");
                        setShowOtherDoc(false);
                        flashSaved();
                      } finally {
                        setSavingDoc(false);
                      }
                    }}
                  >
                    <div className="grid gap-2 sm:grid-cols-[140px_1fr]">
                      <select
                        aria-label="Document type"
                        value={otherDocKind}
                        onChange={(e) => setOtherDocKind(e.target.value)}
                        className={inputCls}
                      >
                        <option value="letter">Cover letter</option>
                        <option value="jd">Job description</option>
                        <option value="other">Other</option>
                      </select>
                      <input
                        aria-label="Document title"
                        required
                        value={otherDocLabel}
                        onChange={(e) => setOtherDocLabel(e.target.value)}
                        placeholder="Title (e.g. Take-home prompt)"
                        className={inputCls}
                      />
                    </div>
                    <textarea
                      aria-label="Document text"
                      required
                      rows={3}
                      value={otherDocText}
                      onChange={(e) => setOtherDocText(e.target.value)}
                      placeholder="Paste text content…"
                      className="w-full rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-white px-3 py-2 text-[13px] text-[#2B241D] outline-none focus:border-[#2B241D]"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingDoc || !otherDocLabel.trim() || !otherDocText.trim()}
                        className="min-h-[36px] rounded-[10px] bg-[#2B241D] px-3.5 text-[13px] font-medium text-[#FBF8F3] hover:bg-[#3d332a] disabled:opacity-50"
                      >
                        {savingDoc ? "Saving…" : "Save document"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {detail.documents?.length > 0 ? (
              <ul className="space-y-2 text-[13px] text-[#2B241D]">
                {detail.documents.map((d) => {
                  const open = expandedDocId === d.id;
                  return (
                    <li key={d.id} className="rounded-[10px] border border-[rgb(43_36_29/0.08)] bg-[#FBF8F3] px-3 py-2">
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => setExpandedDocId(open ? null : d.id)}
                        className="flex w-full items-center justify-between gap-2 text-left"
                      >
                        <span className="inline-flex min-w-0 items-center gap-1.5 font-medium">
                          <FileText className="size-3.5 shrink-0 text-[#6B5A49]" aria-hidden="true" />
                          <span className="truncate">{d.label || d.kind}</span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1.5">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6B5A49]">
                            {d.kind}
                          </span>
                          {onDeleteDocument && (
                            <span
                              role="button"
                              tabIndex={0}
                              aria-label={`Remove document ${d.label || d.kind}`}
                              title="Remove document"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (previewDocModal?.id === d.id) setPreviewDocModal(null);
                                onDeleteDocument(d.id, d.label);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  if (previewDocModal?.id === d.id) setPreviewDocModal(null);
                                  onDeleteDocument(d.id, d.label);
                                }
                              }}
                              className="rounded p-1 text-[#6B5A49] hover:bg-[#A14A3D]/10 hover:text-[#A14A3D]"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </span>
                          )}
                        </span>
                      </button>
                      {open && d.kind === "resume" && d.data?.doc ? (
                        <div className="mt-2.5 space-y-2">
                          <div className="overflow-hidden rounded-[8px] border border-[rgb(43_36_29/0.10)] bg-white">
                            <div
                              className="relative mx-auto overflow-hidden"
                              style={{ width: "294px", height: "416px" }}
                            >
                              <div
                                className="origin-top-left bg-white text-[#1d1d1f]"
                                style={{
                                  width: "794px",
                                  transform: "scale(0.37)",
                                }}
                              >
                                <ResumeTemplate
                                  id={d.data.design?.id || DEFAULT_DESIGN.id}
                                  doc={d.data.doc}
                                  design={d.data.design || DEFAULT_DESIGN}
                                />
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPreviewDocModal(d)}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-[8px] bg-white px-3 py-1.5 text-[12px] font-medium text-[#2B241D] ring-1 ring-inset ring-[rgb(43_36_29/0.12)] hover:bg-[#F3EEE6]"
                          >
                            <Maximize2 className="size-3.5" aria-hidden="true" />
                            Open full PDF preview
                          </button>
                        </div>
                      ) : open && d.text ? (
                        <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-[8px] bg-white p-2.5 font-sans text-[12px] leading-relaxed text-[#2B241D]">
                          {d.text}
                        </pre>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-[13px] text-[#6B5A49]">
                No documents attached yet. Save a version in Resume Tailor or attach your uploaded resume above.
              </p>
            )}
          </section>

          {/* Delete */}
          <div className="border-t border-[rgb(43_36_29/0.10)] pt-5">
            <button
              type="button"
              onClick={() => onDelete(detail.id)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-[10px] px-3 text-[13px] font-medium text-[#A14A3D] hover:bg-[#A14A3D]/10"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete application
            </button>
          </div>
        </div>
      )}
        </div>
      </div>

      {/* Full-size formatted resume snapshot preview modal */}
      {previewDocModal?.data?.doc && (() => {
        const d = previewDocModal;
        const design = d.data.design || DEFAULT_DESIGN;
        const paper = PAPER_MM[design.paper] || PAPER_MM.a4;
        const pageW = Math.round(paper.width * 3.7795275591);
        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Resume preview: ${d.label}`}
            className="fixed inset-0 z-[80] flex flex-col bg-[#2B241D]/50 p-3 backdrop-blur-xs sm:p-6"
            onClick={() => setPreviewDocModal(null)}
          >
            <div
              className="mx-auto flex max-h-full w-full max-w-[900px] flex-col overflow-hidden rounded-[16px] bg-[#FBF8F3] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-[rgb(43_36_29/0.10)] bg-white px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-[#2B241D]">{d.label}</p>
                  <p className="text-[11px] text-[#6B5A49]">Saved snapshot — unaffected by later resume edits</p>
                </div>
                <button
                  type="button"
                  aria-label="Close resume preview"
                  onClick={() => setPreviewDocModal(null)}
                  className="rounded-[8px] p-1.5 text-[#6B5A49] hover:bg-[#F3EEE6] hover:text-[#2B241D]"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
              <div className="overflow-auto p-4 sm:p-6">
                <div
                  className="mx-auto bg-white shadow-[0_12px_36px_-18px_rgba(43,36,29,0.35)]"
                  style={{ width: `${pageW}px`, maxWidth: "100%" }}
                >
                  <ResumeTemplate
                    id={design.id || DEFAULT_DESIGN.id}
                    doc={d.data.doc}
                    design={design}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
