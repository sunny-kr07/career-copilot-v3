import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "../../lib/cn";
import { Alert } from "../ui/Alert";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";
import { GlassCard } from "../ui/GlassCard";
import { Coverage } from "./Coverage";
import { GapQuestions } from "./GapQuestions";

const FLAG_META = {
  number: { label: "Number", tone: "amber" },
  term: { label: "Tool / term", tone: "amber" },
  strength: { label: "Strength word", tone: "clay" },
  placeholder: { label: "Placeholder", tone: "clay" },
};

const OP_META = {
  rewrite: { label: "Rewrite", icon: Pencil },
  add: { label: "Add bullet", icon: Plus },
  remove: { label: "Suggest remove", icon: Trash2 },
  reorder: { label: "Reorder bullets", icon: ArrowUpDown },
};

const FILTERS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "review", label: "Needs review" },
  { id: "accepted", label: "Accepted" },
  { id: "rejected", label: "Rejected" },
];

function findTargetContext(doc, edit) {
  for (const sec of doc?.sections || []) {
    for (const ent of sec.entries || []) {
      if (ent.id === edit.target_id) {
        const lineMap = new Map((ent.lines || []).map((l) => [l.id, l.text || ""]));
        return {
          sectionTitle: sec.title,
          heading: ent.heading || "",
          originalText: "",
          orderedTexts: (edit.order || []).map((id) => lineMap.get(id)).filter(Boolean),
        };
      }
      for (const ln of ent.lines || []) {
        if (ln.id === edit.target_id) {
          return {
            sectionTitle: sec.title,
            heading: ent.heading || "",
            originalText: ln.text || "",
            orderedTexts: [],
          };
        }
      }
    }
  }
  return { sectionTitle: "Resume", heading: "", originalText: "", orderedTexts: [] };
}

export function SuggestionsPanel({
  doc,
  previewDoc,
  jd,
  onJdChange,
  edits = [],
  jdTerms = [],
  gaps = [],
  answers = [],
  onAnswer,
  decisions = {},
  onGenerate,
  onDecision,
  busy = false,
  error = null,
  onDismissError,
  stale = false,
  scoreCompare = null,
  scoreBusy = false,
  scoreError = null,
  onCompareScore,
}) {
  const [filter, setFilter] = useState("all");
  const [editingId, setEditingId] = useState(null);
  const [draftText, setDraftText] = useState("");

  const enriched = useMemo(
    () =>
      edits.map((edit) => {
        const ctx = findTargetContext(doc, edit);
        const decision = decisions?.[edit.id] || null;
        return { edit, ctx, decision, status: decision?.status || "pending" };
      }),
    [doc, edits, decisions],
  );

  const counts = useMemo(() => {
    let pending = 0;
    let accepted = 0;
    let rejected = 0;
    let review = 0;
    for (const item of enriched) {
      if (item.status === "accepted") accepted += 1;
      else if (item.status === "rejected") rejected += 1;
      else pending += 1;
      if (item.edit.status === "needs_review") review += 1;
    }
    return { total: enriched.length, pending, accepted, rejected, review };
  }, [enriched]);

  const visible = useMemo(() => {
    if (filter === "all") return enriched;
    if (filter === "review") return enriched.filter((x) => x.edit.status === "needs_review");
    return enriched.filter((x) => x.status === filter);
  }, [enriched, filter]);

  const startEdit = (edit, decision) => {
    setEditingId(edit.id);
    setDraftText(decision?.text ?? edit.new_text);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraftText("");
  };

  const saveEdit = (edit) => {
    const clean = draftText.trim();
    if (!clean) return;
    onDecision(edit.id, { status: "accepted", text: clean });
    setEditingId(null);
    setDraftText("");
  };

  const canGenerate = (jd || "").trim().length >= 20 && !busy;

  return (
    <div className="space-y-4">
      {/* Job description input */}
      <GlassCard
        padded="none"
        className="overflow-hidden rounded-2xl border border-white/80 bg-white/65 shadow-[0_6px_24px_-16px_rgb(43_36_29/0.18)] backdrop-blur-md"
      >
        <div className="space-y-3 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="tailor-jd-input" className="text-[14px] font-semibold tracking-[-0.01em] text-espresso">
              Job description
            </label>
            <span className="text-[11px] text-taupe">{(jd || "").length.toLocaleString()} / 20,000</span>
          </div>
          <textarea
            id="tailor-jd-input"
            rows={6}
            value={jd}
            onChange={(e) => onJdChange(e.target.value)}
            placeholder="Paste the target job description here. We'll suggest truthful rewrites, detect missing keywords, and ask before adding anything new."
            className="w-full resize-y rounded-xl bg-ivory/65 px-3 py-2 text-[13px] leading-relaxed text-espresso outline-none ring-1 ring-inset ring-transparent transition-all placeholder:text-taupe/70 hover:bg-white/80 focus:bg-white focus:ring-champagne"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-mocha/80">
              Every suggestion is checked for unsupported numbers, tools, and exaggeration.
            </p>
            <Button
              size="sm"
              icon={Sparkles}
              loading={busy}
              disabled={!canGenerate}
              onClick={onGenerate}
            >
              {edits.length > 0 ? "Regenerate" : "Generate suggestions"}
            </Button>
          </div>
        </div>
      </GlassCard>

      {error && (
        <Alert tone="error" onDismiss={onDismissError}>
          {error}
        </Alert>
      )}

      {stale && edits.length > 0 && (
        <Alert
          tone="warn"
          action={
            <Button size="sm" variant="glass" disabled={!canGenerate} onClick={onGenerate}>
              Regenerate
            </Button>
          }
        >
          Your resume or job description changed after these suggestions were generated.
        </Alert>
      )}

      {/* Live Keyword Coverage (pure browser computation) */}
      <Coverage doc={previewDoc || doc} jdTerms={jdTerms} />

      {/* Optional Before / After score check (runs ONLY when clicked) */}
      {(jd || "").trim().length >= 100 && onCompareScore && (
        <GlassCard
          padded="none"
          className="overflow-hidden rounded-2xl border border-white/80 bg-white/65 shadow-[0_6px_24px_-16px_rgb(43_36_29/0.18)] backdrop-blur-md"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 p-3.5">
            <div>
              <h3 className="text-[13.5px] font-semibold tracking-[-0.01em] text-espresso">
                Before / after score
              </h3>
              <p className="text-[11.5px] text-mocha/85">
                {scoreCompare ? (
                  <>
                    Base <strong className="text-espresso">{scoreCompare.before}%</strong> → Tailored{" "}
                    <strong className="text-espresso">{scoreCompare.after}%</strong>{" "}
                    <span
                      className={cn(
                        "ml-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold",
                        scoreCompare.delta > 0
                          ? "bg-sage/15 text-sage"
                          : scoreCompare.delta < 0
                            ? "bg-clay/15 text-clay"
                            : "bg-sand/60 text-mocha",
                      )}
                    >
                      {scoreCompare.delta > 0 ? `+${scoreCompare.delta}%` : `${scoreCompare.delta}%`}
                    </span>
                  </>
                ) : (
                  "On demand only — compares base resume vs. current preview."
                )}
              </p>
              {scoreError && <p className="mt-1 text-[11px] text-clay">{scoreError}</p>}
            </div>
            <Button size="sm" variant="glass" loading={scoreBusy} onClick={onCompareScore}>
              {scoreCompare ? "Re-check" : "Check score"}
            </Button>
          </div>
        </GlassCard>
      )}

      {/* Gap Questions (confirm before adding new bullets) */}
      <GapQuestions
        gaps={gaps}
        answers={answers}
        onAnswer={onAnswer}
        onApplyAnswers={onGenerate}
        busy={busy}
      />

      {/* Summary & Filters */}
      {edits.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-mocha">
            <span>
              <strong className="font-semibold text-espresso">{counts.accepted}</strong> accepted ·{" "}
              <strong className="font-semibold text-espresso">{counts.pending}</strong> pending ·{" "}
              <strong className="font-semibold text-espresso">{counts.rejected}</strong> rejected
            </span>
            {counts.review > 0 && (
              <span className="text-amber">
                {counts.review} {counts.review === 1 ? "suggestion needs" : "suggestions need"} review
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter suggestions">
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ring-1 ring-inset",
                    active
                      ? "bg-espresso text-ivory ring-espresso"
                      : "bg-white/60 text-mocha ring-white/80 hover:bg-white hover:text-espresso",
                  )}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Empty state */}
      {edits.length === 0 && !busy && (
        <div className="rounded-2xl border border-dashed border-sand/80 bg-white/40 px-4 py-8 text-center backdrop-blur-sm">
          <Sparkles className="mx-auto size-5 text-taupe" aria-hidden />
          <p className="mt-2 text-[13.5px] font-medium text-espresso">No suggestions yet</p>
          <p className="mt-1 text-[12px] text-mocha/85">
            Paste a job description above and click <strong>Generate suggestions</strong> to see rewrites, keyword coverage, and gap questions.
          </p>
        </div>
      )}

      {/* Edit cards */}
      <div className="space-y-3">
        {visible.map(({ edit, ctx, decision, status }) => {
          const isEditing = editingId === edit.id;
          const op = edit.op || "rewrite";
          const opMeta = OP_META[op] || OP_META.rewrite;
          const OpIcon = opMeta.icon;
          const displayText = decision?.text ?? edit.new_text;
          const needsReview = edit.status === "needs_review" && edit.flags?.length > 0;
          const canEditText = op === "rewrite" || op === "add";

          return (
            <GlassCard
              key={edit.id}
              padded="none"
              className={cn(
                "overflow-hidden rounded-2xl border bg-white/65 shadow-[0_6px_24px_-16px_rgb(43_36_29/0.18)] backdrop-blur-md transition-all",
                status === "accepted" && "border-sage/45 bg-sage/[0.04]",
                status === "rejected" && "border-white/70 opacity-65",
                status === "pending" && "border-white/80",
              )}
              onKeyDown={(e) => {
                if (isEditing || e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return;
                if (e.key.toLowerCase() === "a") {
                  e.preventDefault();
                  onDecision(edit.id, canEditText ? { status: "accepted", text: displayText } : { status: "accepted" });
                } else if (e.key.toLowerCase() === "r") {
                  e.preventDefault();
                  onDecision(edit.id, { status: "rejected" });
                }
              }}
            >
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand/50 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-ivory px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.04em] text-mocha ring-1 ring-inset ring-sand/60">
                      <OpIcon className="size-2.5" aria-hidden />
                      {opMeta.label}
                    </span>
                    <p className="truncate text-[12.5px] font-semibold text-espresso">
                      {ctx.sectionTitle}
                      {ctx.heading ? <span className="font-normal text-mocha"> · {ctx.heading}</span> : null}
                    </p>
                  </div>
                  {edit.jd_requirement && (
                    <p className="mt-0.5 truncate text-[11px] text-taupe">Matches: {edit.jd_requirement}</p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {needsReview ? (
                    <Badge tone="amber" className="inline-flex items-center gap-1">
                      <AlertTriangle className="size-3" aria-hidden />
                      Needs review
                    </Badge>
                  ) : (
                    <Badge tone="sage" className="inline-flex items-center gap-1" title="No unsupported numbers or tools found (still review carefully).">
                      <CheckCircle2 className="size-3" aria-hidden />
                      No flags found
                    </Badge>
                  )}
                </div>
              </div>

              {/* Body */}
              <div className="space-y-2.5 p-3.5">
                {needsReview && (
                  <div className="flex flex-wrap gap-1.5">
                    {edit.flags.map((flag, i) => {
                      const meta = FLAG_META[flag.code] || { label: flag.code, tone: "amber" };
                      return (
                        <span
                          key={`${flag.code}-${i}`}
                          className="rounded-md bg-amber/10 px-2 py-0.5 text-[11px] font-medium text-espresso ring-1 ring-inset ring-amber/25"
                        >
                          {meta.label}: <span className="font-semibold">{flag.value}</span>
                        </span>
                      );
                    })}
                  </div>
                )}

                {op === "rewrite" && (
                  <div className="rounded-xl bg-ivory/75 px-3 py-2 text-[12.5px] leading-relaxed text-mocha/90">
                    <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.06em] text-taupe">
                      Before
                    </span>
                    <span className={cn(status === "accepted" && "line-through decoration-taupe/60")}>
                      {ctx.originalText}
                    </span>
                  </div>
                )}

                {op === "remove" && (
                  <div className="rounded-xl bg-clay/[0.06] px-3 py-2 text-[12.5px] leading-relaxed text-espresso ring-1 ring-inset ring-clay/15">
                    <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.06em] text-clay">
                      Line to remove from preview
                    </span>
                    <span className={cn(status === "accepted" && "line-through decoration-clay/60")}>
                      {ctx.originalText}
                    </span>
                  </div>
                )}

                {op === "reorder" && (
                  <div className="rounded-xl bg-white/85 px-3 py-2 ring-1 ring-inset ring-sand/55">
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.06em] text-gold">
                      Proposed bullet order
                    </span>
                    <ol className="list-decimal space-y-1 pl-4 text-[12.5px] leading-relaxed text-espresso">
                      {ctx.orderedTexts.map((txt, idx) => (
                        <li key={idx}>{txt}</li>
                      ))}
                    </ol>
                  </div>
                )}

                {canEditText && (
                  <div className="rounded-xl bg-white/85 px-3 py-2 ring-1 ring-inset ring-sand/55">
                    <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.06em] text-gold">
                      {op === "add"
                        ? "New bullet (from your confirmed skill)"
                        : decision?.text && decision.text.trim() !== (edit.new_text || "").trim()
                          ? "Edited rewrite"
                          : "Suggested rewrite"}
                    </span>
                    {isEditing ? (
                      <div className="mt-1 space-y-2">
                        <textarea
                          rows={3}
                          autoFocus
                          value={draftText}
                          onChange={(e) => setDraftText(e.target.value)}
                          onKeyDown={(e) => {
                            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                              e.preventDefault();
                              saveEdit(edit);
                            } else if (e.key === "Escape") {
                              cancelEdit();
                            }
                          }}
                          aria-label="Edit suggested text"
                          className="w-full resize-y rounded-lg bg-ivory/60 px-2.5 py-1.5 text-[13px] leading-relaxed text-espresso outline-none ring-1 ring-inset ring-champagne focus:bg-white"
                        />
                        <div className="flex items-center justify-end gap-1.5">
                          <Button size="sm" variant="ghost" onClick={cancelEdit}>
                            Cancel
                          </Button>
                          <Button size="sm" icon={Check} disabled={!draftText.trim()} onClick={() => saveEdit(edit)}>
                            Save &amp; accept
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[13px] leading-relaxed text-espresso">{displayText}</p>
                    )}
                  </div>
                )}

                {edit.reason && (
                  <p className="text-[11.5px] leading-relaxed text-mocha/85">{edit.reason}</p>
                )}

                {/* Actions */}
                {!isEditing && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {status !== "accepted" && (
                        <Button
                          size="sm"
                          icon={Check}
                          onClick={() =>
                            onDecision(
                              edit.id,
                              canEditText ? { status: "accepted", text: displayText } : { status: "accepted" },
                            )
                          }
                        >
                          Accept
                        </Button>
                      )}
                      {canEditText && (
                        <Button
                          size="sm"
                          variant="glass"
                          icon={Pencil}
                          onClick={() => startEdit(edit, decision)}
                        >
                          Edit
                        </Button>
                      )}
                      {status !== "rejected" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={X}
                          onClick={() => onDecision(edit.id, { status: "rejected" })}
                        >
                          Reject
                        </Button>
                      )}
                    </div>

                    {status !== "pending" && (
                      <button
                        type="button"
                        onClick={() => onDecision(edit.id, null)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium text-mocha transition-colors hover:bg-white/80 hover:text-espresso"
                      >
                        <RotateCcw className="size-3" aria-hidden />
                        Undo
                      </button>
                    )}
                  </div>
                )}
              </div>
            </GlassCard>
          );
        })}
      </div>

      {edits.length > 0 && visible.length === 0 && (
        <p className="py-4 text-center text-[12.5px] text-mocha">
          No suggestions match this filter.
        </p>
      )}
    </div>
  );
}
