import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Sparkles, X } from "lucide-react";
import { api } from "../../lib/api";
import { PRIORITIES, SOURCES, WORK_MODES } from "../../lib/tracker/status";

const MAX_PASTE_CHARS = 20000;

/**
 * Quick-add sheet (bottom sheet on mobile, centered modal on desktop).
 * Only Company and Role are required; Enter saves.
 * If a duplicate is found, shows "Open existing" and "Save anyway".
 */
export function AddSheet({ open, onClose, onCreate, onOpenExisting }) {
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [showMore, setShowMore] = useState(false);
  const [url, setUrl] = useState("");
  const [location, setLocation] = useState("");
  const [source, setSource] = useState("other");
  const [priority, setPriority] = useState("");
  const [workMode, setWorkMode] = useState("");
  const [salary, setSalary] = useState("");
  const [deadline, setDeadline] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [duplicates, setDuplicates] = useState([]);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [extractBusy, setExtractBusy] = useState(false);
  const [extractError, setExtractError] = useState(null);
  const [extractNote, setExtractNote] = useState(null);

  const companyRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement;
    requestAnimationFrame(() => companyRef.current?.focus());
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previousFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  const reset = () => {
    setCompany("");
    setRole("");
    setShowMore(false);
    setUrl("");
    setLocation("");
    setSource("other");
    setPriority("");
    setWorkMode("");
    setSalary("");
    setDeadline("");
    setNotes("");
    setError(null);
    setDuplicates([]);
    setShowPaste(false);
    setPasteText("");
    setExtractError(null);
    setExtractNote(null);
  };

  if (!open) return null;

  const extractFromPaste = async () => {
    const trimmed = pasteText.trim();
    if (!trimmed) {
      setExtractError("Paste a job post or recruiter message first.");
      return;
    }
    if (trimmed.length > MAX_PASTE_CHARS) {
      setExtractError(`Please keep pasted text under ${MAX_PASTE_CHARS.toLocaleString()} characters.`);
      return;
    }
    setExtractBusy(true);
    setExtractError(null);
    setExtractNote(null);
    try {
      const data = await api.extractTrackerJob(trimmed);
      const filled = [];
      if (data.company) { setCompany(data.company); filled.push("company"); }
      if (data.role) { setRole(data.role); filled.push("role"); }
      if (data.url) { setUrl(data.url); filled.push("URL"); }
      if (data.location) { setLocation(data.location); filled.push("location"); }
      if (data.workMode) { setWorkMode(data.workMode); filled.push("work mode"); }
      if (data.salary) { setSalary(data.salary); filled.push("salary"); }
      if (data.deadline) { setDeadline(data.deadline); filled.push("deadline"); }
      if (data.url || data.location || data.workMode || data.salary || data.deadline) {
        setShowMore(true);
      }
      setDuplicates([]);
      setExtractNote(
        filled.length > 0
          ? `Filled ${filled.join(", ")}. Review everything before saving.`
          : "No verifiable fields were found. Fill in company and role manually.",
      );
      setShowPaste(false);
    } catch (err) {
      setExtractError(err?.message || "Could not extract job details. Fill the form manually.");
    } finally {
      setExtractBusy(false);
    }
  };

  const submit = async (allowDuplicate = false) => {
    if (!company.trim() || !role.trim()) {
      setError("Company and role are required.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await onCreate(
        {
          company: company.trim(),
          role: role.trim(),
          url: url.trim(),
          location: location.trim(),
          source,
          priority: priority || null,
          workMode: workMode || null,
          salary: salary.trim(),
          deadline: deadline || null,
          notes,
        },
        { allowDuplicate },
      );
      if (!res?.application && res?.duplicates?.length) {
        setDuplicates(res.duplicates);
        return;
      }
      reset();
      onClose?.();
    } catch (err) {
      setError(err?.message || "Could not save application.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#2B241D]/25 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-app-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-[520px] overflow-y-auto rounded-t-[20px] border border-[rgb(43_36_29/0.10)] bg-white p-5 sm:rounded-[20px] sm:p-6"
        style={{ boxShadow: "0 18px 50px -20px rgb(43 36 29 / 0.35)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="add-app-title" className="text-[19px] font-semibold text-[#2B241D]">
            Add application
          </h2>
          <button
            type="button"
            aria-label="Close add application dialog"
            onClick={onClose}
            className="rounded-[10px] p-2 text-[#6B5A49] outline-none hover:bg-[#F3EEE6] hover:text-[#2B241D] focus-visible:ring-2 focus-visible:ring-[#2B241D]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Optional AI quick-fill from pasted job post */}
        <div className="mt-3">
          <button
            type="button"
            aria-expanded={showPaste}
            onClick={() => {
              setShowPaste((v) => !v);
              setExtractError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#F3EEE6] px-3 py-1.5 text-[12.5px] font-medium text-[#2B241D] outline-none hover:bg-[#e8e0d3] focus-visible:ring-2 focus-visible:ring-[#2B241D]"
          >
            <Sparkles className="size-3.5" aria-hidden="true" />
            {showPaste ? "Hide quick add" : "Paste job post (AI)"}
          </button>

          {showPaste && (
            <div className="mt-2.5 space-y-2 rounded-[12px] border border-[rgb(43_36_29/0.10)] bg-[#FBF8F3] p-3">
              <p className="text-[12px] leading-snug text-[#6B5A49]">
                Pasted text is sent to Google’s Gemini API to fill the form. Nothing is saved until you confirm.
              </p>
              <textarea
                aria-label="Paste job description or recruiter message"
                rows={4}
                maxLength={MAX_PASTE_CHARS}
                value={pasteText}
                onChange={(e) => {
                  setPasteText(e.target.value);
                  setExtractError(null);
                }}
                placeholder="Paste a job posting, LinkedIn message, or email…"
                className="w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-3 py-2 text-[13px] text-[#2B241D] outline-none placeholder:text-[#6B5A49]/60 focus:border-[#2B241D]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11.5px] tabular-nums text-[#6B5A49]">
                  {pasteText.length.toLocaleString()} / {MAX_PASTE_CHARS.toLocaleString()} chars
                </span>
                <button
                  type="button"
                  disabled={extractBusy || !pasteText.trim()}
                  onClick={extractFromPaste}
                  className="min-h-[34px] rounded-[10px] bg-[#2B241D] px-3 text-[12.5px] font-medium text-[#FBF8F3] hover:bg-[#3d332a] disabled:opacity-50"
                >
                  {extractBusy ? "Extracting…" : "Extract details"}
                </button>
              </div>
              {extractError && (
                <p role="alert" className="text-[12px] text-[#A14A3D]">
                  {extractError}
                </p>
              )}
            </div>
          )}

          {extractNote && !showPaste && (
            <p className="mt-2 rounded-[10px] bg-[#3D6E48]/10 px-3 py-1.5 text-[12.5px] text-[#2B241D]">
              {extractNote}
            </p>
          )}
        </div>

        <form
          className="mt-4 space-y-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            submit(false);
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tracker-add-company" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
                Company
              </label>
              <input
                id="tracker-add-company"
                ref={companyRef}
                required
                value={company}
                onChange={(e) => {
                  setCompany(e.target.value);
                  setDuplicates([]);
                }}
                placeholder="e.g. Acme Labs"
                className="min-h-[42px] w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-3 text-[14px] text-[#2B241D] outline-none placeholder:text-[#6B5A49]/60 focus:border-[#2B241D]"
              />
            </div>
            <div>
              <label htmlFor="tracker-add-role" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
                Role
              </label>
              <input
                id="tracker-add-role"
                required
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  setDuplicates([]);
                }}
                placeholder="e.g. Backend Engineer"
                className="min-h-[42px] w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-3 text-[14px] text-[#2B241D] outline-none placeholder:text-[#6B5A49]/60 focus:border-[#2B241D]"
              />
            </div>
          </div>

          <button
            type="button"
            aria-expanded={showMore}
            onClick={() => setShowMore((v) => !v)}
            className="inline-flex items-center gap-1 rounded-[8px] px-1 py-1 text-[13px] font-medium text-[#6B5A49] outline-none hover:text-[#2B241D] focus-visible:ring-2 focus-visible:ring-[#2B241D]"
          >
            {showMore ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
            More details
          </button>

          {showMore && (
            <div className="space-y-3 border-t border-[rgb(43_36_29/0.08)] pt-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="tracker-add-url" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
                    Job URL
                  </label>
                  <input
                    id="tracker-add-url"
                    type="url"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                      setDuplicates([]);
                    }}
                    placeholder="https://..."
                    className="min-h-[40px] w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-3 text-[14px] text-[#2B241D] outline-none focus:border-[#2B241D]"
                  />
                </div>
                <div>
                  <label htmlFor="tracker-add-location" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
                    Location
                  </label>
                  <input
                    id="tracker-add-location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Bengaluru"
                    className="min-h-[40px] w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-3 text-[14px] text-[#2B241D] outline-none focus:border-[#2B241D]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="tracker-add-source" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
                    Source
                  </label>
                  <select
                    id="tracker-add-source"
                    value={source}
                    onChange={(e) => setSource(e.target.value)}
                    className="min-h-[40px] w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-2.5 text-[14px] text-[#2B241D] outline-none focus:border-[#2B241D]"
                  >
                    {SOURCES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tracker-add-priority" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
                    Priority
                  </label>
                  <select
                    id="tracker-add-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                    className="min-h-[40px] w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-2.5 text-[14px] text-[#2B241D] outline-none focus:border-[#2B241D]"
                  >
                    <option value="">None</option>
                    {PRIORITIES.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tracker-add-workmode" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
                    Work mode
                  </label>
                  <select
                    id="tracker-add-workmode"
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value)}
                    className="min-h-[40px] w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-2.5 text-[14px] text-[#2B241D] outline-none focus:border-[#2B241D]"
                  >
                    <option value="">Unspecified</option>
                    {WORK_MODES.map((w) => (
                      <option key={w.id} value={w.id}>{w.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="tracker-add-salary" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
                    Salary range
                  </label>
                  <input
                    id="tracker-add-salary"
                    value={salary}
                    onChange={(e) => setSalary(e.target.value)}
                    placeholder="e.g. ₹12–18 LPA"
                    className="min-h-[40px] w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-3 text-[14px] text-[#2B241D] outline-none focus:border-[#2B241D]"
                  />
                </div>
                <div>
                  <label htmlFor="tracker-add-deadline" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
                    Deadline
                  </label>
                  <input
                    id="tracker-add-deadline"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="min-h-[40px] w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-3 text-[14px] tabular-nums text-[#2B241D] outline-none focus:border-[#2B241D]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tracker-add-notes" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
                  Notes
                </label>
                <textarea
                  id="tracker-add-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Referral context, recruiter note, or reminders"
                  className="w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-3 py-2 text-[14px] text-[#2B241D] outline-none focus:border-[#2B241D]"
                />
              </div>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-[10px] bg-[#A14A3D]/10 px-3 py-2 text-[13px] text-[#A14A3D]">
              {error}
            </p>
          )}

          {duplicates.length > 0 && (
            <div className="rounded-[12px] border border-[#8A5F1C]/25 bg-[#8A5F1C]/[0.07] p-3 text-[13px] text-[#2B241D]">
              <p className="font-medium">
                You already saved “{duplicates[0].application.company} — {duplicates[0].application.role}”.
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenExisting?.(duplicates[0].application.id);
                    reset();
                    onClose?.();
                  }}
                  className="min-h-[36px] rounded-[10px] bg-white px-3 text-[13px] font-medium text-[#2B241D] ring-1 ring-inset ring-[rgb(43_36_29/0.14)] hover:bg-[#F3EEE6]"
                >
                  Open existing
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => submit(true)}
                  className="min-h-[36px] rounded-[10px] bg-[#2B241D] px-3 text-[13px] font-medium text-[#FBF8F3] hover:bg-[#3d332a] disabled:opacity-60"
                >
                  Save anyway
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-[10px] px-4 text-[14px] font-medium text-[#6B5A49] hover:bg-[#F3EEE6] hover:text-[#2B241D]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[42px] rounded-[10px] bg-[#2B241D] px-4 text-[14px] font-medium text-[#FBF8F3] outline-none hover:bg-[#3d332a] focus-visible:ring-2 focus-visible:ring-[#2B241D] focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {busy ? "Saving…" : "Add application"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
