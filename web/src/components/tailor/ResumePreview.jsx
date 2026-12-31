import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ZoomIn, ZoomOut } from "lucide-react";
import { PAPER_MM } from "../../lib/tailor";
import { ResumeTemplate } from "./ResumeTemplates";

const PX_PER_MM = 3.7795275591;
const FULL_BLEED_TEMPLATES = new Set(["slate", "tight", "exec"]);

export function ResumePreview({ doc, design, onFocusTarget, onInlineEdit }) {
  const [zoom, setZoom] = useState(0.7);
  const [autoFit, setAutoFit] = useState(true);
  const [pages, setPages] = useState(1);
  const [fitFactor, setFitFactor] = useState(1);
  const innerRef = useRef(null);
  const frameRef = useRef(null);

  const paper = PAPER_MM[design.paper] || PAPER_MM.a4;
  const pageWidthPx = Math.round(paper.width * PX_PER_MM);
  const pageHeightPx = Math.round(paper.height * PX_PER_MM);
  const fitOnePage = design.fitOnePage !== false;

  // Build effective design with real typography + spacing tightened when Fit-to-1-page is enabled.
  const effectiveDesign =
    fitOnePage && fitFactor < 1
      ? {
          ...design,
          sizePt: Math.max(6.2, Number((design.sizePt * fitFactor).toFixed(2))),
          lineHeight: Math.max(1.06, Number((design.lineHeight - (1 - fitFactor) * 0.5).toFixed(2))),
          sectionGapPt: Math.max(3, Math.round(design.sectionGapPt * fitFactor)),
          marginMm: Math.max(8, Number((design.marginMm * Math.max(0.6, fitFactor)).toFixed(1))),
        }
      : design;

  const isBleed = FULL_BLEED_TEMPLATES.has(effectiveDesign.id);
  const pageSizeCss = effectiveDesign.paper === "letter" ? "letter" : "A4";
  const pageMarginCss = isBleed ? "0" : `${effectiveDesign.marginMm}mm`;

  // Auto-fit preview zoom to the available container width so the right edge never clips.
  useEffect(() => {
    if (!autoFit) return undefined;
    const frame = frameRef.current;
    if (!frame) return undefined;
    const fit = () => {
      const avail = frame.clientWidth - 28;
      if (avail > 100) {
        const next = Math.min(1, Math.max(0.35, Math.floor((avail / pageWidthPx) * 100) / 100));
        setZoom(next);
      }
    };
    fit();
    if (typeof ResizeObserver !== "undefined") {
      const obs = new ResizeObserver(fit);
      obs.observe(frame);
      return () => obs.disconnect();
    }
    return undefined;
  }, [autoFit, pageWidthPx]);

  // Synchronously step down real CSS typography + margins until content fits inside 1 page.
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    if (!fitOnePage) {
      setFitFactor(1);
      setPages(Math.max(1, Math.ceil(el.scrollHeight / pageHeightPx)));
      return;
    }
    const h = el.scrollHeight;
    if (h > pageHeightPx * 0.99 && fitFactor > 0.55) {
      const next = Math.max(0.55, Number((fitFactor - 0.03).toFixed(2)));
      setFitFactor(next);
    } else {
      setPages(Math.max(1, Math.ceil(h / pageHeightPx)));
    }
  }, [doc, design, fitFactor, fitOnePage, pageHeightPx]);

  // Reset factor when user changes doc/template/design sliders so it always tries the biggest readable size.
  useEffect(() => {
    setFitFactor(1);
  }, [doc, design.id, design.font, design.sizePt, design.lineHeight, design.marginMm, design.sectionGapPt, design.paper, fitOnePage]);

  const minHeightPx = fitOnePage ? pageHeightPx : pages * pageHeightPx;
  const scaledWidth = Math.round(pageWidthPx * zoom);
  const scaledHeight = Math.round(minHeightPx * zoom);

  const printPortal =
    typeof document !== "undefined"
      ? createPortal(
          <div
            className="resume-print-portal"
            data-bleed={isBleed ? "true" : "false"}
            data-margin-mm={String(effectiveDesign.marginMm)}
            data-size-pt={String(effectiveDesign.sizePt)}
            data-line-height={String(effectiveDesign.lineHeight)}
          >
            <style>{`@media print { @page { size: ${pageSizeCss}; margin: ${pageMarginCss}; } }`}</style>
            <ResumeTemplate id={effectiveDesign.id} doc={doc} design={effectiveDesign} />
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="space-y-3">
      {printPortal}

      {/* Preview toolbar */}
      <div className="glass flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-xs text-mocha">
        <span className="font-medium text-espresso">
          {paper.label.split(" ")[0]} · {pages} {pages === 1 ? "page" : "pages"}{" "}
          {fitOnePage && fitFactor < 1 ? (
            <span className="font-normal text-mocha">(auto-fit {effectiveDesign.sizePt}pt)</span>
          ) : (
            <span className="font-normal text-mocha">(approximate)</span>
          )}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Zoom out preview"
            onClick={() => {
              setAutoFit(false);
              setZoom((z) => Math.max(0.35, Math.round((z - 0.1) * 100) / 100));
            }}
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
            onClick={() => {
              setAutoFit(false);
              setZoom((z) => Math.min(1.25, Math.round((z + 0.1) * 100) / 100));
            }}
            className="rounded-lg p-1.5 hover:bg-white/70 hover:text-espresso"
          >
            <ZoomIn className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setAutoFit(true)}
            className="rounded-lg px-2 py-1 text-[11px] font-medium hover:bg-white/70 hover:text-espresso"
          >
            Fit
          </button>
        </div>
      </div>

      {/* Scrollable canvas containing plain white resume page */}
      <div ref={frameRef} className="overflow-auto rounded-3xl bg-sand/45 p-3">
        <div
          className="mx-auto"
          style={{ width: `${scaledWidth}px`, height: `${scaledHeight}px` }}
        >
          <article
            aria-label="Resume preview"
            className="relative origin-top-left bg-white text-[#1d1d1f] shadow-[0_12px_36px_-18px_rgba(43,36,29,0.35)]"
            style={{
              width: `${pageWidthPx}px`,
              minHeight: `${minHeightPx}px`,
              transform: `scale(${zoom})`,
            }}
          >
            {/* Approximate page break guides (only when multi-page is allowed) */}
            {!fitOnePage &&
              Array.from({ length: Math.max(0, pages - 1) }).map((_, i) => (
                <div
                  key={i}
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-dashed border-amber/60"
                  style={{ top: `${(i + 1) * pageHeightPx}px` }}
                >
                  <span className="absolute right-2 -top-3 rounded bg-[#fdf6ea] px-1.5 py-0.5 text-[10px] font-medium text-amber">
                    Approximate page {i + 2}
                  </span>
                </div>
              ))}

            <div
              ref={innerRef}
              style={{ width: "100%" }}
            >
              <ResumeTemplate
                id={effectiveDesign.id}
                doc={doc}
                design={effectiveDesign}
                onPick={onFocusTarget}
                onInlineEdit={onInlineEdit}
              />
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
