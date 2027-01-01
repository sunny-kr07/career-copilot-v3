import { useCallback, useEffect, useState } from "react";
import { Bookmark, Download, FileText, Palette, Redo2, RefreshCw, Sparkles, Undo2, Wand2 } from "lucide-react";
import { DesignPanel } from "../../components/tailor/DesignPanel";
import { ResumePreview } from "../../components/tailor/ResumePreview";
import { SavedVersions } from "../../components/tailor/SavedVersions";
import { StructureEditor } from "../../components/tailor/StructureEditor";
import { SuggestionsPanel } from "../../components/tailor/SuggestionsPanel";
import { AttachToTracker } from "../../components/tracker/AttachToTracker";
import { PageHeader } from "../../components/workspace/PageHeader";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { GlassCard } from "../../components/ui/GlassCard";
import { Tabs, tabPanelProps } from "../../components/ui/Tabs";
import { api } from "../../lib/api";
import { printResume } from "../../lib/printResume";
import { cn } from "../../lib/cn";
import { commitTailor, getState, redoTailor, setState, setTailor, undoTailor, useSession } from "../../lib/store";
import { DEFAULT_DESIGN, applyEdits, clearDecisionsForChangedLines, emptyTailorSuggestions } from "../../lib/tailor";
import { docToPlainText } from "../../lib/versions";
import { useHealth } from "../../lib/useHealth";
import { usePageTitle } from "../../lib/usePageTitle";
import { hashInputs } from "../../lib/utils";

const EDITOR_TABS = [
  { id: "content", label: "Content", icon: FileText },
  { id: "suggestions", label: "Suggestions", icon: Wand2 },
  { id: "design", label: "Design", icon: Palette },
];

export default function Tailor() {
  usePageTitle("Tailor resume");
  const resume = useSession((s) => s.resume);
  const jd = useSession((s) => s.jd);
  const jobTitle = useSession((s) => s.jobTitle);
  const tailor = useSession((s) => s.tailor);
  const { health } = useHealth();

  const [tab, setTab] = useState("content");
  const [mobileView, setMobileView] = useState("edit"); // "edit" | "preview"
  const [focusTarget, setFocusTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [tailorBusy, setTailorBusy] = useState(false);
  const [tailorError, setTailorError] = useState(null);
  const [scoreBusy, setScoreBusy] = useState(false);
  const [scoreError, setScoreError] = useState(null);
  const [scoreCompare, setScoreCompare] = useState(null);
  const [showExport, setShowExport] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [confirmedTrue, setConfirmedTrue] = useState(false);
  const [printOverflowPages, setPrintOverflowPages] = useState(null);
  const [error, setError] = useState(null);

  const design = tailor.design || DEFAULT_DESIGN;
  const canUndo = (tailor.history?.past?.length || 0) > 0;
  const canRedo = (tailor.history?.future?.length || 0) > 0;
  const currentKey = resume ? hashInputs(resume.text, "") : null;
  const stale = tailor.doc && currentKey && tailor.sourceKey !== currentKey;
  const editsKey = tailor.doc ? hashInputs(JSON.stringify(tailor.doc), jd || "") : null;
  const editsStale = (tailor.edits?.length || 0) > 0 && tailor.editsKey && tailor.editsKey !== editsKey;
  const previewDoc = applyEdits(tailor.doc, tailor.edits, tailor.decisions);
  const pendingEdits = (tailor.edits || []).filter((e) => !tailor.decisions?.[e.id]?.status).length;

  const unresolvedPlaceholders = (previewDoc?.sections || [])
    .filter((s) => !s.hidden)
    .flatMap((s) => s.entries || [])
    .flatMap((e) => e.lines || [])
    .flatMap((l) => (l.text || "").match(/\[add\b[^\]]*\]/gi) || []);
  const unplacedCount = (tailor.unplaced || []).length;

  const printPdf = () => {
    if (!previewDoc || unresolvedPlaceholders.length > 0 || !confirmedTrue) return;
    setPrintOverflowPages(null);
    printResume({
      design,
      title: previewDoc.name ? `${previewDoc.name} - Resume` : "Resume",
      onOverflow: (n) => setPrintOverflowPages(n),
    });
  };

  // Keyboard undo/redo when focus is outside native text inputs.
  useEffect(() => {
    const onKeyDown = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod || e.key.toLowerCase() !== "z") return;
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;
      e.preventDefault();
      if (e.shiftKey) redoTailor();
      else undoTailor();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const runStructure = async () => {
    if (!resume) return;
    if (health && !health.api_key) {
      setError("No API key found. Add GOOGLE_API_KEY to your .env file and restart the API.");
      return;
    }
    const reqResumeText = resume.text;
    const reqSourceKey = currentKey;
    const reqDocId = tailor.docId;
    const reqStructureId = crypto.randomUUID();
    setTailor({ structureReqId: reqStructureId });
    const isCurrent = () => {
      const s = getState();
      return (
        !!s.resume &&
        s.resume.text === reqResumeText &&
        s.tailor.docId === reqDocId &&
        s.tailor.structureReqId === reqStructureId
      );
    };
    setBusy(true);
    setError(null);
    try {
      const result = await api.structureResume(reqResumeText);
      if (!isCurrent()) return;
      setTailor({
        docId: crypto.randomUUID(),
        doc: result.doc,
        unplaced: result.unplaced || [],
        sourceKey: reqSourceKey,
        history: { past: [], future: [] },
        ...emptyTailorSuggestions(),
      });
      setScoreCompare(null);
      setTailorError(null);
      setScoreError(null);
      setTailorBusy(false);
      setScoreBusy(false);
      setTab("content");
      setMobileView("edit");
    } catch (e) {
      if (isCurrent()) {
        setError(e.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const runTailor = async () => {
    if (!tailor.doc) return;
    if (health && !health.api_key) {
      setTailorError("No API key found. Add GOOGLE_API_KEY to your .env file and restart the API.");
      return;
    }
    const reqDocId = tailor.docId;
    const reqDoc = tailor.doc;
    const reqJd = jd;
    const reqAnswers = tailor.answers || [];
    setTailorBusy(true);
    setTailorError(null);
    try {
      const result = await api.tailorResume(reqDoc, reqJd, reqAnswers);
      const latest = getState().tailor;
      if (!latest.doc || latest.docId !== reqDocId) return;
      // Preserve earlier decided edits (including clicks made during regeneration); append only new ones.
      const prevDecisions = latest.decisions || {};
      const keptEdits = (latest.edits || []).filter((e) => prevDecisions[e.id]?.status);
      const keptKeys = new Set(keptEdits.map((e) => `${e.op}:${e.target_id}`));
      const incoming = (result.edits || [])
        .filter((e) => !keptKeys.has(`${e.op}:${e.target_id}`))
        .map((e, idx) => ({ ...e, id: `ed-${Date.now().toString(36)}-${idx}` }));
      setTailor({
        edits: [...keptEdits, ...incoming],
        jdTerms: result.jd_terms || [],
        gaps: result.gaps || [],
        decisions: prevDecisions,
        editsKey: hashInputs(JSON.stringify(reqDoc), reqJd || ""),
      });
    } catch (e) {
      const latest = getState().tailor;
      if (latest.doc && latest.docId === reqDocId) {
        setTailorError(e.message);
      }
    } finally {
      const latest = getState().tailor;
      if (latest.doc && latest.docId === reqDocId) {
        setTailorBusy(false);
      }
    }
  };

  const handleAnswer = (skill, has_it, detail = "") => {
    const existing = tailor.answers || [];
    const idx = existing.findIndex((a) => a.skill.toLowerCase() === skill.toLowerCase());
    const next = [...existing];
    if (idx >= 0) {
      next[idx] = { ...next[idx], has_it, detail };
    } else {
      next.push({ id: `ans-${Date.now().toString(36)}-${existing.length}`, skill, has_it, detail });
    }
    setTailor({ answers: next });
  };

  const handleDecision = (editId, decision) => {
    const nextDecisions = { ...(tailor.decisions || {}) };
    if (!decision) delete nextDecisions[editId];
    else nextDecisions[editId] = decision;
    setTailor({ decisions: nextDecisions });
    setScoreCompare(null);
  };

  const runScoreCompare = async () => {
    if (!tailor.doc || (jd || "").trim().length < 100) {
      setScoreError("Add a full job description (at least 100 characters) to compare scores.");
      return;
    }
    if (health && !health.api_key) {
      setScoreError("No API key found. Add GOOGLE_API_KEY to your .env file and restart the API.");
      return;
    }
    const reqDocId = tailor.docId;
    const baseText = docToPlainText(tailor.doc);
    const tailoredText = docToPlainText(previewDoc);
    const reqJd = jd;
    setScoreBusy(true);
    setScoreError(null);
    try {
      if (baseText === tailoredText) {
        const single = await api.analyze(baseText, reqJd);
        const latest = getState().tailor;
        if (!latest.doc || latest.docId !== reqDocId) return;
        const s = Math.round(single?.overall_score ?? 0);
        setScoreCompare({ before: s, after: s, delta: 0 });
        return;
      }
      const [before, after] = await Promise.all([
        api.analyze(baseText, reqJd),
        api.analyze(tailoredText, reqJd),
      ]);
      const latest = getState().tailor;
      if (!latest.doc || latest.docId !== reqDocId) return;
      const beforeScore = Math.round(before?.overall_score ?? 0);
      const afterScore = Math.round(after?.overall_score ?? 0);
      setScoreCompare({ before: beforeScore, after: afterScore, delta: afterScore - beforeScore });
    } catch (e) {
      const latest = getState().tailor;
      if (latest.doc && latest.docId === reqDocId) {
        setScoreError(e.message);
      }
    } finally {
      const latest = getState().tailor;
      if (latest.doc && latest.docId === reqDocId) {
        setScoreBusy(false);
      }
    }
  };

  const loadSavedVersion = (data) => {
    if (!data?.doc) return;
    setTailor({
      docId: crypto.randomUUID(),
      doc: data.doc,
      unplaced: data.unplaced || [],
      design: data.design || DEFAULT_DESIGN,
      edits: data.edits || [],
      decisions: data.decisions || {},
      jdTerms: data.jdTerms || [],
      gaps: data.gaps || [],
      answers: data.answers || [],
      history: { past: [], future: [] },
    });
    if (typeof data.jd === "string") {
      setState({ jd: data.jd });
    }
    setScoreCompare(null);
    setTailorError(null);
    setScoreError(null);
    setTailorBusy(false);
    setScoreBusy(false);
  };

  const applyManualDocChange = useCallback(
    (nextDoc, nextUnplaced = tailor.unplaced) => {
      const nextDecisions = clearDecisionsForChangedLines(
        tailor.doc,
        nextDoc,
        tailor.edits,
        tailor.decisions,
      );
      commitTailor(nextDoc, nextUnplaced);
      if (nextDecisions !== tailor.decisions) {
        setTailor({ decisions: nextDecisions });
      }
    },
    [tailor.doc, tailor.unplaced, tailor.edits, tailor.decisions],
  );

  const handleInlineEdit = useCallback((target, value) => {
    const doc = tailor.doc;
    if (!doc || !target) return;
    if (target.type === "name") {
      if (value === doc.name) return;
      commitTailor({ ...doc, name: value }, tailor.unplaced);
      return;
    }
    if (target.type === "contact") {
      const nextContact = value
        .split("|")
        .map((part) => part.trim())
        .filter(Boolean);
      commitTailor({ ...doc, contact: nextContact }, tailor.unplaced);
      return;
    }
    if (target.type === "section") {
      const next = {
        ...doc,
        sections: doc.sections.map((s) => (s.id === target.sectionId ? { ...s, title: value } : s)),
      };
      commitTailor(next, tailor.unplaced);
      return;
    }
    if (target.type === "entry-heading" || target.type === "entry-meta") {
      const field = target.type === "entry-heading" ? "heading" : "meta";
      const next = {
        ...doc,
        sections: doc.sections.map((s) =>
          s.id !== target.sectionId
            ? s
            : {
                ...s,
                entries: s.entries.map((e) => (e.id === target.entryId ? { ...e, [field]: value } : e)),
              },
        ),
      };
      commitTailor(next, tailor.unplaced);
      return;
    }
    if (target.type === "skills") {
      const items = value
        .split(/[,|•·;\n]+/)
        .map((part) => part.trim())
        .filter(Boolean);
      const next = {
        ...doc,
        sections: doc.sections.map((s) =>
          s.id !== target.sectionId
            ? s
            : {
                ...s,
                entries: s.entries.map((e) =>
                  e.id !== target.entryId
                    ? e
                    : {
                        ...e,
                        lines: items.map((text, idx) => ({
                          id: e.lines[idx]?.id || `l-${Date.now().toString(36)}-${idx}`,
                          text,
                        })),
                      },
                ),
              },
        ),
      };
      commitTailor(next, tailor.unplaced);
      return;
    }
    if (target.type === "line") {
      const next = {
        ...doc,
        sections: doc.sections.map((s) =>
          s.id !== target.sectionId
            ? s
            : {
                ...s,
                entries: s.entries.map((e) =>
                  e.id !== target.entryId
                    ? e
                    : {
                        ...e,
                        lines: e.lines.map((l) => (l.id === target.lineId ? { ...l, text: value } : l)),
                      },
                ),
              },
        ),
      };
      // Clear any accepted suggestion targeting this line so the user's inline edit always wins.
      const nextDecisions = clearDecisionsForChangedLines(doc, next, tailor.edits, tailor.decisions);
      commitTailor(next, tailor.unplaced);
      if (nextDecisions !== tailor.decisions) {
        setTailor({ decisions: nextDecisions });
      }
    }
  }, [tailor.doc, tailor.unplaced, tailor.edits, tailor.decisions]);

  const handleFocusTarget = useCallback((target) => {
    setFocusTarget(target);
  }, []);

  const clearFocusTarget = useCallback(() => setFocusTarget(null), []);

  if (!resume) {
    return (
      <>
        <PageHeader eyebrow="Resume analysis" title="Tailor your resume">
          Organize your resume, customize its design, and preview changes side by side.
        </PageHeader>
        <GlassCard strong padded="lg" className="max-w-3xl text-center">
          <h2 className="text-2xl font-semibold">Add your resume first</h2>
          <p className="mt-2 text-mocha">Upload a PDF or DOCX, or load the sample resume, using the bar above.</p>
        </GlassCard>
      </>
    );
  }

  if (!tailor.doc) {
    return (
      <>
        <PageHeader eyebrow="Resume analysis" title="Tailor your resume">
          Group your resume into editable sections first — nothing is rewritten or invented.
        </PageHeader>
        <GlassCard padded="lg" className="max-w-3xl">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-semibold">Structure your resume</h2>
              <p className="mt-1 text-sm text-mocha">
                Creates an editable document you can tweak, style, and preview before tailoring to a job. Usually 15 to 25 seconds.
              </p>
            </div>
            <Button size="lg" icon={Sparkles} loading={busy} onClick={runStructure}>
              Structure my resume
            </Button>
          </div>
          {error && <Alert tone="error" className="mt-5" onDismiss={() => setError(null)}>{error}</Alert>}
        </GlassCard>
      </>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-3xl px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold text-espresso sm:text-xl">
            {tailor.doc.name || resume.name || "Untitled resume"}
          </h1>
          <p className="text-xs text-mocha">Saved in this tab</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="glass"
            icon={Undo2}
            disabled={!canUndo}
            onClick={undoTailor}
            aria-label="Undo"
            title="Undo (Ctrl/Cmd+Z)"
          >
            <span className="max-sm:sr-only">Undo</span>
          </Button>
          <Button
            size="sm"
            variant="glass"
            icon={Redo2}
            disabled={!canRedo}
            onClick={redoTailor}
            aria-label="Redo"
            title="Redo (Shift+Ctrl/Cmd+Z)"
          >
            <span className="max-sm:sr-only">Redo</span>
          </Button>
          <Button
            size="sm"
            variant="glass"
            icon={RefreshCw}
            loading={busy}
            onClick={runStructure}
            title="Re-structure from uploaded resume"
          >
            <span className="max-sm:sr-only">Re-structure</span>
          </Button>
          <Button
            size="sm"
            variant="glass"
            icon={Bookmark}
            onClick={() => setShowVersions((v) => !v)}
            aria-expanded={showVersions}
            title="Saved browser versions"
          >
            <span className="max-sm:sr-only">Versions</span>
          </Button>
          <Button
            size="sm"
            icon={Download}
            onClick={() => { setShowExport((v) => !v); setConfirmedTrue(false); }}
            aria-expanded={showExport}
          >
            Download
          </Button>
        </div>
      </div>

      {showVersions && (
        <SavedVersions
          defaultName={[tailor.doc.name || resume.name, jobTitle].filter(Boolean).join(" — ") || "Tailored resume"}
          snapshot={{
            doc: tailor.doc,
            unplaced: tailor.unplaced || [],
            design,
            jd: jd || "",
            edits: tailor.edits || [],
            decisions: tailor.decisions || {},
            jdTerms: tailor.jdTerms || [],
            gaps: tailor.gaps || [],
            answers: tailor.answers || [],
          }}
          onLoad={loadSavedVersion}
          onClose={() => setShowVersions(false)}
        />
      )}

      {showExport && (
        <GlassCard strong padded="md" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Download your resume</h2>
              <p className="mt-0.5 text-xs text-mocha">
                Hidden sections are excluded. Opens your browser&apos;s print dialog on the exact preview layout (turn off browser headers/footers and enable background graphics for best results).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowExport(false)}
              className="text-xs font-medium text-mocha hover:text-espresso"
            >
              Close
            </button>
          </div>

          {unresolvedPlaceholders.length > 0 && (
            <Alert tone="error">
              Resolve {unresolvedPlaceholders.length} placeholder(s) before exporting: {unresolvedPlaceholders.slice(0, 3).join(", ")}
            </Alert>
          )}

          {unplacedCount > 0 && (
            <Alert tone="warn">
              {unplacedCount} unplaced {unplacedCount === 1 ? "line is" : "lines are"} not in any section and will NOT be exported. Assign them in Content first if you want to keep them.
            </Alert>
          )}

          {printOverflowPages && (
            <Alert tone="warn">
              Your resume did not fit on 1 page at the 9pt minimum, so it was sent to print on {printOverflowPages} pages to avoid clipping text.
            </Alert>
          )}

          <label className="flex cursor-pointer items-start gap-2.5 text-sm text-espresso">
            <input
              type="checkbox"
              checked={confirmedTrue}
              onChange={(e) => setConfirmedTrue(e.target.checked)}
              className="mt-1 size-4 accent-espresso"
            />
            <span>I reviewed every line and confirm all claims, tools, and numbers are true.</span>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              size="sm"
              icon={Download}
              disabled={!confirmedTrue || unresolvedPlaceholders.length > 0}
              onClick={printPdf}
            >
              Download PDF
            </Button>
            <AttachToTracker
              buttonLabel="Attach to tracked job"
              buildDocument={() => ({
                kind: "resume",
                label: [tailor.doc?.name || resume?.name || "Tailored resume", jobTitle].filter(Boolean).join(" — "),
                text: docToPlainText(previewDoc),
                data: { doc: previewDoc, design },
              })}
            />
          </div>
        </GlassCard>
      )}

      {error && <Alert tone="error" onDismiss={() => setError(null)}>{error}</Alert>}
      {stale && (
        <Alert
          tone="warn"
          action={<Button size="sm" variant="glass" onClick={runStructure}>Re-structure</Button>}
        >
          Your uploaded resume changed after this structure was created. Re-structure when you are ready.
        </Alert>
      )}

      {/* Below xl (<1280px): Edit / Preview switch */}
      <div className="xl:hidden">
        <div role="group" aria-label="Editor view" className="glass inline-flex w-full rounded-full p-1 sm:w-auto">
          {[
            { id: "edit", label: "Edit" },
            { id: "preview", label: "Preview" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={mobileView === item.id}
              onClick={() => setMobileView(item.id)}
              className={cn(
                "flex-1 rounded-full px-5 py-2 text-sm font-medium transition-colors sm:flex-none",
                mobileView === item.id ? "bg-espresso text-ivory" : "text-mocha hover:text-espresso",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main split pane (side-by-side at xl 1280px+) */}
      <div className="grid gap-5 xl:grid-cols-[minmax(380px,460px)_1fr] xl:items-start">
        {/* Left panel: Content / Suggestions / Design */}
        <div className={cn("min-w-0 space-y-4", mobileView === "preview" && "hidden xl:block")}>
          <Tabs
            idPrefix="tailor-panel"
            label="Editor panels"
            value={tab}
            onChange={setTab}
            items={EDITOR_TABS.map((t) =>
              t.id === "suggestions" && pendingEdits > 0
                ? { ...t, label: `Suggestions (${pendingEdits})` }
                : t,
            )}
          />

          <div {...tabPanelProps("tailor-panel", tab)} className="outline-none">
            {tab === "content" && (
              <StructureEditor
                doc={tailor.doc}
                unplaced={tailor.unplaced || []}
                design={design}
                onDesignChange={(nextDesign) => setTailor({ design: nextDesign })}
                onChange={({ doc, unplaced }) => applyManualDocChange(doc, unplaced)}
                focusTarget={focusTarget}
                onFocusHandled={clearFocusTarget}
              />
            )}

            {tab === "suggestions" && (
              <SuggestionsPanel
                doc={tailor.doc}
                previewDoc={previewDoc}
                jd={jd}
                onJdChange={(val) => setState({ jd: val })}
                edits={tailor.edits || []}
                jdTerms={tailor.jdTerms || []}
                gaps={tailor.gaps || []}
                answers={tailor.answers || []}
                onAnswer={handleAnswer}
                decisions={tailor.decisions || {}}
                onGenerate={runTailor}
                onDecision={handleDecision}
                busy={tailorBusy}
                error={tailorError}
                onDismissError={() => setTailorError(null)}
                stale={editsStale}
                scoreCompare={scoreCompare}
                scoreBusy={scoreBusy}
                scoreError={scoreError}
                onCompareScore={runScoreCompare}
              />
            )}

            {tab === "design" && (
              <DesignPanel
                design={design}
                onChange={(nextDesign) => setTailor({ design: nextDesign })}
              />
            )}
          </div>
        </div>

        {/* Right panel: Live white page preview */}
        <div className={cn("min-w-0 xl:sticky xl:top-6", mobileView === "edit" && "hidden xl:block")}>
          <ResumePreview
            doc={previewDoc}
            design={design}
            onFocusTarget={handleFocusTarget}
            onInlineEdit={handleInlineEdit}
          />
        </div>
      </div>
    </div>
  );
}
