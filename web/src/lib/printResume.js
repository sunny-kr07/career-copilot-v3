/**
 * Print ONLY the rendered ResumeTemplate inside a clean, isolated hidden iframe.
 * - Minimum body font size is strictly 9pt so text stays readable.
 * - If content still does not fit on 1 page at 9pt, shrinking stops, fixed height
 *   and overflow:hidden are NOT applied, and the resume prints across 2+ pages so
 *   no text is ever clipped.
 * - Full-bleed templates (slate, tight, exec) stay edge-to-edge on page 1 and
 *   keep top/bottom margins on page 2 onwards via @page / @page :first.
 */

export const FULL_BLEED_TEMPLATES = new Set(["slate", "tight", "exec"]);
export const MIN_BODY_PT = 9;
const PX_PER_MM = 3.7795275591;

function fontFacesCss(origin) {
  return `
@font-face { font-family: "Carlito"; src: url("${origin}/fonts/Carlito-Regular.ttf") format("truetype"); font-weight: 400; font-style: normal; }
@font-face { font-family: "Carlito"; src: url("${origin}/fonts/Carlito-Bold.ttf") format("truetype"); font-weight: 700; font-style: normal; }
@font-face { font-family: "Carlito"; src: url("${origin}/fonts/Carlito-Italic.ttf") format("truetype"); font-weight: 400; font-style: italic; }
@font-face { font-family: "Liberation Sans"; src: url("${origin}/fonts/LiberationSans-Regular.ttf") format("truetype"); font-weight: 400; font-style: normal; }
@font-face { font-family: "Liberation Sans"; src: url("${origin}/fonts/LiberationSans-Bold.ttf") format("truetype"); font-weight: 700; font-style: normal; }
@font-face { font-family: "Liberation Sans"; src: url("${origin}/fonts/LiberationSans-Italic.ttf") format("truetype"); font-weight: 400; font-style: italic; }
@font-face { font-family: "Liberation Serif"; src: url("${origin}/fonts/LiberationSerif-Regular.ttf") format("truetype"); font-weight: 400; font-style: normal; }
@font-face { font-family: "Liberation Serif"; src: url("${origin}/fonts/LiberationSerif-Bold.ttf") format("truetype"); font-weight: 700; font-style: normal; }
@font-face { font-family: "Liberation Serif"; src: url("${origin}/fonts/LiberationSerif-Italic.ttf") format("truetype"); font-weight: 400; font-style: italic; }
`;
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Pure helper to build the print iframe document HTML.
 * Full-bleed templates use @page :first { margin: 0 } and @page { margin: <m>mm 0 }
 * so page 2+ always has breathing room at top and bottom.
 * Never sets fixed height or overflow:hidden on html/body so text can never clip.
 */
export function buildPrintHtml({
  sourceHtml,
  title = "Resume",
  origin = "",
  isBleed = false,
  pageSize = "A4",
  marginMm = 16,
  page2MarginMm = 12,
}) {
  const pageRule = isBleed
    ? `@page { size: ${pageSize}; margin: ${page2MarginMm}mm 0; }\n    @page :first { size: ${pageSize}; margin: 0; }`
    : `@page { size: ${pageSize}; margin: ${marginMm}mm; }`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    ${fontFacesCss(origin)}
    ${pageRule}
    *, *::before, *::after {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      background: #ffffff;
      color: #18181b;
    }
    h1, h2, h3, h4, p, ul, li {
      margin: 0;
    }
    a {
      color: inherit;
      text-decoration: none;
    }
    .resume-print-inner {
      width: 100%;
      height: auto !important;
      min-height: 0 !important;
    }
    ${isBleed ? "" : ".resume-print-inner > div { padding: 0 !important; }"}
    h2, h3 {
      break-after: avoid;
      page-break-after: avoid;
    }
    .resume-entry {
      break-inside: auto;
      page-break-inside: auto;
    }
    li {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    ul {
      margin-top: 2pt;
    }
  </style>
</head>
<body>
  ${sourceHtml}
</body>
</html>`;
}

/**
 * Attempt to tighten typography and vertical spacing down to MIN_BODY_PT (9pt).
 * Returns { fits, sizePt, pages }. Never pins height or clips if content overflows.
 */
function tightenToOnePage(doc, inner, baseSizePt, baseLineHeight, targetHpx, isBleed, printableHmm) {
  const measureFits = () => inner.scrollHeight <= targetHpx;
  if (measureFits()) {
    if (isBleed) {
      inner.style.minHeight = `${Math.floor(printableHmm - 1)}mm`;
    }
    return { fits: true, sizePt: Math.max(MIN_BODY_PT, baseSizePt), pages: 1 };
  }

  const sections = Array.from(doc.querySelectorAll("section"));
  const baseMargins = sections.map((s) => parseFloat(s.style.marginTop) || 0);
  const padEls = Array.from(doc.querySelectorAll("[data-print-pad]"));
  const basePads = padEls.map((el) => {
    const cs = getComputedStyle(el);
    return { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 };
  });
  const flexGaps = Array.from(doc.querySelectorAll("div")).filter((el) => {
    const cs = getComputedStyle(el);
    return cs.display === "flex" && cs.flexDirection === "column" && parseFloat(cs.rowGap) > 0;
  });
  const baseGaps = flexGaps.map((el) => parseFloat(getComputedStyle(el).rowGap) || 0);

  let appliedSize = Math.max(MIN_BODY_PT, baseSizePt);
  let factor = 0.96;
  const minFactor = 0.72;

  while (factor >= minFactor) {
    appliedSize = Math.max(MIN_BODY_PT, Number((baseSizePt * factor).toFixed(2)));
    const nextLh = Math.max(1.12, Number((baseLineHeight - (1 - factor) * 0.45).toFixed(2)));
    inner.style.fontSize = `${appliedSize}pt`;
    inner.style.lineHeight = String(nextLh);

    sections.forEach((s, idx) => {
      if (baseMargins[idx] > 0) {
        s.style.marginTop = `${Math.max(4, Number((baseMargins[idx] * factor).toFixed(1)))}pt`;
      }
    });
    flexGaps.forEach((el, idx) => {
      if (baseGaps[idx] > 0) {
        el.style.rowGap = `${Math.max(2, Number((baseGaps[idx] * factor).toFixed(1)))}px`;
      }
    });
    if (isBleed) {
      padEls.forEach((el, idx) => {
        el.style.paddingTop = `${Math.max(10, Math.round(basePads[idx].top * factor))}px`;
        el.style.paddingBottom = `${Math.max(10, Math.round(basePads[idx].bottom * factor))}px`;
      });
    }

    if (measureFits()) {
      if (isBleed) {
        inner.style.minHeight = `${Math.floor(printableHmm - 1)}mm`;
      }
      return { fits: true, sizePt: appliedSize, pages: 1 };
    }
    factor = Number((factor - 0.03).toFixed(2));
  }

  // Did NOT fit at 9pt: clear any fixed height and allow natural multi-page flow.
  inner.style.height = "auto";
  inner.style.minHeight = "0";
  const pages = Math.max(2, Math.ceil(inner.scrollHeight / targetHpx));
  return { fits: false, sizePt: appliedSize, pages };
}

export function printResume({ design, title = "Resume", onOverflow }) {
  const portal = document.querySelector(".resume-print-portal");
  const source = portal?.querySelector(".resume-print-inner");
  if (!portal || !source) {
    window.print();
    return;
  }

  const isBleed = FULL_BLEED_TEMPLATES.has(design?.id);
  const isLetter = design?.paper === "letter";
  const pageWmm = isLetter ? 215.9 : 210;
  const pageHmm = isLetter ? 279.4 : 297;
  const effMarginMm = Number(portal.dataset.marginMm) || design?.marginMm || 16;
  const effSizePt = Math.max(MIN_BODY_PT, Number(portal.dataset.sizePt) || design?.sizePt || 10.5);
  const effLineHeight = Number(portal.dataset.lineHeight) || design?.lineHeight || 1.32;

  const pageSize = isLetter ? "letter" : "A4";
  const page2MarginMm = Math.max(10, Math.min(16, effMarginMm));
  const printableWmm = isBleed ? pageWmm : Math.max(100, pageWmm - 2 * effMarginMm);
  const printableHmm = isBleed ? pageHmm : Math.max(100, pageHmm - 2 * effMarginMm);
  const printableHpx = Math.floor(printableHmm * PX_PER_MM);
  const fitOnePage = design?.fitOnePage !== false;
  const strictTargetHpx = Math.floor(printableHpx * 0.96);
  const origin = window.location.origin;

  const html = buildPrintHtml({
    sourceHtml: source.outerHTML,
    title,
    origin,
    isBleed,
    pageSize,
    marginMm: effMarginMm,
    page2MarginMm,
  });

  const old = document.getElementById("resume-print-iframe");
  if (old) old.remove();

  const iframe = document.createElement("iframe");
  iframe.id = "resume-print-iframe";
  iframe.title = "Print resume";
  iframe.style.position = "fixed";
  iframe.style.left = "-9999px";
  iframe.style.top = "0";
  iframe.style.width = `${printableWmm}mm`;
  iframe.style.height = `${printableHmm}mm`;
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!doc) {
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const trigger = () => {
    try {
      const inner = doc.querySelector(".resume-print-inner");
      if (inner && fitOnePage) {
        const result = tightenToOnePage(doc, inner, effSizePt, effLineHeight, strictTargetHpx, isBleed, printableHmm);
        if (!result.fits && typeof onOverflow === "function") {
          onOverflow(result.pages);
        }
      } else if (inner && isBleed) {
        inner.style.minHeight = `${Math.floor(printableHmm - 1)}mm`;
      }
      win.focus();
      win.print();
    } catch {
      window.print();
    }
  };

  const fontsReady = doc.fonts?.ready;
  if (fontsReady && typeof fontsReady.then === "function") {
    fontsReady.then(() => setTimeout(trigger, 140));
  } else {
    setTimeout(trigger, 280);
  }
}
