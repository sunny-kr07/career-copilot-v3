/**
 * Print ONLY the rendered ResumeTemplate inside a clean, isolated hidden iframe.
 * Reads the preview's effective tightened design from `.resume-print-portal` dataset
 * and enforces a strict 1-page ceiling (with generous browser safety cushion) when
 * fitOnePage is enabled — preventing Safari/Chrome from ever spawning page 2.
 */

const FULL_BLEED_TEMPLATES = new Set(["slate", "tight", "exec"]);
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

function tightenToOnePage(doc, inner, baseSizePt, baseLineHeight, targetHpx, isBleed, printableHmm) {
  if (inner.scrollHeight <= targetHpx) {
    if (isBleed) {
      inner.style.height = `${Math.floor(printableHmm - 1)}mm`;
      inner.style.minHeight = `${Math.floor(printableHmm - 1)}mm`;
    }
    return;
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

  let factor = 0.96;
  while (factor >= 0.5) {
    const nextSize = Math.max(5.8, Number((baseSizePt * factor).toFixed(2)));
    const nextLh = Math.max(1.05, Number((baseLineHeight - (1 - factor) * 0.5).toFixed(2)));
    inner.style.fontSize = `${nextSize}pt`;
    inner.style.lineHeight = String(nextLh);

    sections.forEach((s, idx) => {
      if (baseMargins[idx] > 0) {
        s.style.marginTop = `${Math.max(2.5, Number((baseMargins[idx] * factor).toFixed(1)))}pt`;
      }
    });
    flexGaps.forEach((el, idx) => {
      if (baseGaps[idx] > 0) {
        el.style.rowGap = `${Math.max(1.5, Number((baseGaps[idx] * factor).toFixed(1)))}px`;
      }
    });
    if (isBleed) {
      padEls.forEach((el, idx) => {
        el.style.paddingTop = `${Math.max(6, Math.round(basePads[idx].top * factor))}px`;
        el.style.paddingBottom = `${Math.max(6, Math.round(basePads[idx].bottom * factor))}px`;
      });
    }

    if (inner.scrollHeight <= targetHpx) {
      break;
    }
    factor = Number((factor - 0.03).toFixed(2));
  }

  if (isBleed) {
    inner.style.height = `${Math.floor(printableHmm - 1)}mm`;
    inner.style.minHeight = `${Math.floor(printableHmm - 1)}mm`;
  }
}

export function printResume({ design, title = "Resume" }) {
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
  // Use the EXACT effective design values computed by ResumePreview (not stale un-tightened ones).
  const effMarginMm = Number(portal.dataset.marginMm) || design?.marginMm || 16;
  const effSizePt = Number(portal.dataset.sizePt) || design?.sizePt || 10.5;
  const effLineHeight = Number(portal.dataset.lineHeight) || design?.lineHeight || 1.32;

  const pageSize = isLetter ? "letter" : "A4";
  const pageMargin = isBleed ? "0" : `${effMarginMm}mm`;
  const printableWmm = isBleed ? pageWmm : Math.max(100, pageWmm - 2 * effMarginMm);
  const printableHmm = isBleed ? pageHmm : Math.max(100, pageHmm - 2 * effMarginMm);
  const printableHpx = Math.floor(printableHmm * PX_PER_MM);
  const fitOnePage = design?.fitOnePage !== false;
  // Leave a 7% bottom cushion on strict 1-page print to absorb Safari/Chrome printer rounding.
  const strictTargetHpx = Math.floor(printableHpx * 0.93);
  const strictBoxHmm = Math.floor(printableHmm - 1);
  const origin = window.location.origin;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    ${fontFacesCss(origin)}
    @page {
      size: ${pageSize};
      margin: ${pageMargin};
    }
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
      ${fitOnePage ? `height: ${strictBoxHmm}mm; max-height: ${strictBoxHmm}mm; overflow: hidden;` : ""}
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
  ${source.outerHTML}
</body>
</html>`;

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
        tightenToOnePage(doc, inner, effSizePt, effLineHeight, strictTargetHpx, isBleed, printableHmm);
      } else if (inner && isBleed) {
        inner.style.minHeight = `${strictBoxHmm}mm`;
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
