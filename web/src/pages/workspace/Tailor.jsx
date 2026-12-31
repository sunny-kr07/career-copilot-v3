import { useCallback, useEffect, useState } from "react";
import { Download, FileText, Palette, Redo2, RefreshCw, Sparkles, Undo2, Wand2 } from "lucide-react";
import { DesignPanel } from "../../components/tailor/DesignPanel";
import { ResumePreview } from "../../components/tailor/ResumePreview";
import { StructureEditor } from "../../components/tailor/StructureEditor";
import { PageHeader } from "../../components/workspace/PageHeader";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { GlassCard } from "../../components/ui/GlassCard";
import { Tabs, tabPanelProps } from "../../components/ui/Tabs";
import { api } from "../../lib/api";
import { cn } from "../../lib/cn";
import { commitTailor, redoTailor, setTailor, undoTailor, useSession } from "../../lib/store";
import { DEFAULT_DESIGN, applyEdits } from "../../lib/tailor";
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
  const tailor = useSession((s) => s.tailor);
  const { health } = useHealth();

  const [tab, setTab] = useState("content");
  const [mobileView, setMobileView] = useState("edit"); // "edit" | "preview"
  const [focusTarget, setFocusTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const design = tailor.design || DEFAULT_DESIGN;
  const canUndo = (tailor.history?.past?.length || 0) > 0;
  const canRedo = (tailor.history?.future?.length || 0) > 0;
  const currentKey = resume ? hashInputs(resume.text, "") : null;
  const stale = tailor.doc && currentKey && tailor.sourceKey !== currentKey;
  const previewDoc = applyEdits(tailor.doc, tailor.edits, tailor.decisions);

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
    setBusy(true);
    setError(null);
    try {
      const result = await api.structureResume(resume.text);
      setTailor({
        doc: result.doc,
        unplaced: result.unplaced || [],
        sourceKey: currentKey,
        history: { past: [], future: [] },
      });
      setTab("content");
      setMobileView("edit");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleFocusTarget = useCallback((target) => {
    setFocusTarget(target);
    setTab("content");
    setMobileView("edit");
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
            icon={Download}
            disabled
            title="DOCX export arrives in Phase 5"
          >
            Download
          </Button>
        </div>
      </div>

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
            items={EDITOR_TABS}
          />

          <div {...tabPanelProps("tailor-panel", tab)} className="outline-none">
            {tab === "content" && (
              <StructureEditor
                doc={tailor.doc}
                unplaced={tailor.unplaced || []}
                onChange={({ doc, unplaced }) => commitTailor(doc, unplaced)}
                focusTarget={focusTarget}
                onFocusHandled={clearFocusTarget}
              />
            )}

            {tab === "suggestions" && (
              <GlassCard padded="lg">
                <h2 className="text-lg font-semibold">Suggestions</h2>
                <p className="mt-2 text-sm text-mocha">
                  JD-based rewrite suggestions and verification cards will appear here in Phase 4. You can edit your content and design right now.
                </p>
              </GlassCard>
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
          />
        </div>
      </div>
    </div>
  );
}
