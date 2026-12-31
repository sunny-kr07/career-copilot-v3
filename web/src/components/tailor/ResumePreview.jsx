import { useEffect, useRef, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { PAPER_MM, fontCss } from "../../lib/tailor";
import { cn } from "../../lib/cn";

const PX_PER_MM = 3.7795275591;

function sectionDividerStyle(design) {
  if (design.divider === "accent") {
    return { borderBottom: `2px solid ${design.accent}`, paddingBottom: "2pt" };
  }
  if (design.divider === "line") {
    return { borderBottom: "1px solid #cbd5e1", paddingBottom: "2pt" };
  }
  return {};
}

export function ResumePreview({ doc, design, onFocusTarget }) {
  const [zoom, setZoom] = useState(0.82);
  const [pages, setPages] = useState(1);
  const contentRef = useRef(null);

  const paper = PAPER_MM[design.paper] || PAPER_MM.a4;
  const pageWidthPx = Math.round(paper.width * PX_PER_MM);
  const pageHeightPx = Math.round(paper.height * PX_PER_MM);
  const marginPx = `${design.marginMm}mm`;

  const visibleSections = (doc?.sections || []).filter((s) => !s.hidden);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const measure = () => {
      const total = el.scrollHeight;
      setPages(Math.max(1, Math.ceil(total / pageHeightPx)));
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const obs = new ResizeObserver(measure);
      obs.observe(el);
      return () => obs.disconnect();
    }
    return undefined;
  }, [doc, design, pageHeightPx]);

  const minHeightPx = pages * pageHeightPx;
  const scaledWidth = Math.round(pageWidthPx * zoom);
  const scaledHeight = Math.round(minHeightPx * zoom);
  const isClassic = design.id === "classic";
  const isModern = design.id === "modern";
  const isCompact = design.id === "compact";

  const clickTarget = (target) => (e) => {
    e.stopPropagation();
    onFocusTarget?.(target);
  };

  return (
    <div className="space-y-3">
      {/* Preview toolbar */}
      <div className="glass flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-xs text-mocha">
        <span className="font-medium text-espresso">
          {paper.label.split(" ")[0]} · {pages} {pages === 1 ? "page" : "pages"}{" "}
          <span className="font-normal text-mocha">(approximate)</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Zoom out preview"
            onClick={() => setZoom((z) => Math.max(0.45, Math.round((z - 0.1) * 100) / 100))}
            className="rounded-lg p-1.5 hover:bg-white/70 hover:text-espresso"
          >
            <ZoomOut className="size-4" aria-hidden />
          </button>
          <span className="min-w-[3.2rem] text-center tabular-nums font-medium text-espresso">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Zoom in preview"
            onClick={() => setZoom((z) => Math.min(1.25, Math.round((z + 0.1) * 100) / 100))}
            className="rounded-lg p-1.5 hover:bg-white/70 hover:text-espresso"
          >
            <ZoomIn className="size-4" aria-hidden />
          </button>
        </div>
      </div>

      {/* Scrollable canvas containing plain white resume page */}
      <div className="overflow-auto rounded-3xl bg-sand/45 p-3 sm:p-5">
        <div
          className="mx-auto"
          style={{ width: `${scaledWidth}px`, height: `${scaledHeight}px` }}
        >
          <article
            ref={contentRef}
            aria-label="Resume preview"
            className="relative origin-top-left bg-white text-[#1a1a1a] shadow-[0_12px_36px_-18px_rgba(43,36,29,0.35)]"
            style={{
              width: `${pageWidthPx}px`,
              minHeight: `${minHeightPx}px`,
              padding: marginPx,
              transform: `scale(${zoom})`,
              fontFamily: fontCss(design.font),
              fontSize: `${design.sizePt}pt`,
              lineHeight: design.lineHeight,
            }}
          >
            {/* Approximate page break guides */}
            {Array.from({ length: Math.max(0, pages - 1) }).map((_, i) => (
              <div
                key={i}
                aria-hidden
                className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-amber/60"
                style={{ top: `${(i + 1) * pageHeightPx}px` }}
              >
                <span className="absolute right-2 -top-3 rounded bg-[#fdf6ea] px-1.5 py-0.5 text-[10px] font-medium text-amber">
                  Approximate page {i + 2}
                </span>
              </div>
            ))}

            {/* Header / Contact */}
            <header
              className={cn(
                "mb-3",
                isClassic && "text-center",
                isModern && "border-l-[3px] pl-3",
              )}
              style={isModern ? { borderColor: design.accent } : undefined}
            >
              <h1
                onClick={clickTarget({ type: "name" })}
                title="Click to edit name"
                className={cn(
                  "cursor-pointer font-bold tracking-tight hover:bg-[#fef8ec]",
                  isCompact ? "text-[16pt]" : "text-[20pt]",
                )}
                style={{ color: design.accent, lineHeight: 1.15 }}
              >
                {doc?.name || "Your Name"}
              </h1>
              {doc?.contact?.length > 0 && (
                <div
                  onClick={clickTarget({ type: "contact" })}
                  title="Click to edit contact details"
                  className="mt-1 cursor-pointer space-y-0.5 text-[0.88em] text-[#444] hover:bg-[#fef8ec]"
                >
                  {doc.contact.map((c, idx) => (
                    <p key={idx}>{c}</p>
                  ))}
                </div>
              )}
            </header>

            {/* Sections */}
            {visibleSections.length === 0 ? (
              <p className="py-6 text-center text-sm text-[#666]">
                No visible sections yet. Add or unhide a section in the Content tab.
              </p>
            ) : (
              visibleSections.map((section) => (
                <section
                  key={section.id}
                  style={{ marginTop: `${design.sectionGapPt}pt` }}
                >
                  <h2
                    onClick={clickTarget({ type: "section", sectionId: section.id })}
                    title="Click to edit section title"
                    className={cn(
                      "cursor-pointer font-bold uppercase tracking-[0.06em] hover:bg-[#fef8ec]",
                      isCompact ? "text-[0.92em]" : "text-[0.98em]",
                    )}
                    style={{
                      color: isModern || design.divider === "accent" ? design.accent : "#1a1a1a",
                      ...sectionDividerStyle(design),
                    }}
                  >
                    {section.title}
                  </h2>

                  <div className={cn(isCompact ? "mt-1 space-y-1.5" : "mt-2 space-y-2.5")}>
                    {section.entries.map((entry) => (
                      <div key={entry.id}>
                        {(entry.heading || entry.meta) && (
                          <div
                            className={cn(
                              design.dateAlign === "right"
                                ? "flex items-baseline justify-between gap-4"
                                : "flex flex-wrap items-baseline gap-x-2",
                            )}
                          >
                            {entry.heading && (
                              <h3
                                onClick={clickTarget({ type: "entry-heading", sectionId: section.id, entryId: entry.id })}
                                className="cursor-pointer font-semibold text-[#1a1a1a] hover:bg-[#fef8ec]"
                              >
                                {entry.heading}
                              </h3>
                            )}
                            {entry.meta && (
                              <p
                                onClick={clickTarget({ type: "entry-meta", sectionId: section.id, entryId: entry.id })}
                                className={cn(
                                  "cursor-pointer text-[0.9em] text-[#4a4a4a] hover:bg-[#fef8ec]",
                                  design.dateAlign === "right" && "shrink-0 text-right",
                                )}
                              >
                                {design.dateAlign === "inline" && entry.heading ? `· ${entry.meta}` : entry.meta}
                              </p>
                            )}
                          </div>
                        )}

                        {entry.lines?.length > 0 && (
                          section.kind === "skills" ? (
                            <p className="mt-1">
                              {entry.lines.map((line) => line.text).filter(Boolean).join(" · ")}
                            </p>
                          ) : section.kind === "summary" ? (
                            <div className="mt-1 space-y-0.5">
                              {entry.lines.map((line) => (
                                <p
                                  key={line.id}
                                  data-preview-line={line.id}
                                  onClick={clickTarget({ type: "line", sectionId: section.id, entryId: entry.id, lineId: line.id })}
                                  title="Click to edit in Content tab"
                                  className="cursor-pointer rounded px-0.5 hover:bg-[#fef8ec]"
                                >
                                  {line.text}
                                </p>
                              ))}
                            </div>
                          ) : (
                            <ul className="mt-1 list-disc space-y-0.5 pl-4">
                              {entry.lines.map((line) => (
                                <li
                                  key={line.id}
                                  data-preview-line={line.id}
                                  onClick={clickTarget({ type: "line", sectionId: section.id, entryId: entry.id, lineId: line.id })}
                                  title="Click to edit in Content tab"
                                  className="cursor-pointer rounded px-0.5 hover:bg-[#fef8ec]"
                                >
                                  {line.text}
                                </li>
                              ))}
                            </ul>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              ))
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
