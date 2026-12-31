/**
 * Five resume templates for ResumeDoc (core/tailor_schemas.py):
 *   - ledger: Classic single-column, ATS-friendly, 2-col bulleted skills
 *   - slate:  Dark accent left sidebar with stacked contact icons + clean right column
 *   - tight:  Full-width header + soft contact ribbon + pill-badge skills + 2-col body
 *   - margin: Minimal left rail (contact/edu/skills) + timeline dots on experience
 *   - split:  Editorial header with vertical contact icon badge + hairline-divided 2 columns
 *
 * Inline styles only so preview and browser print-to-PDF match cleanly.
 */
import { useEffect, useRef, useState } from "react";
import { fontCss, resolveLayout } from "../../lib/tailor";

export const TEMPLATE_IDS = ["ledger", "classic", "exec", "minimal", "bold", "slate", "tight", "margin", "split"];

const INK = "#18181b";
const SOFT = "#52525b";
const RULE = "#d4d4d8";

function sameTarget(a, b) {
  if (!a || !b || a.type !== b.type) return false;
  return a.sectionId === b.sectionId && a.entryId === b.entryId && a.lineId === b.lineId;
}

function InlineEditor({ value, multiline, onCommit, onCancel, style }) {
  const [draft, setDraft] = useState(value || "");
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.select?.();
  }, []);

  const shared = {
    ref,
    value: draft,
    onChange: (e) => setDraft(e.target.value),
    onClick: (e) => e.stopPropagation(),
    onBlur: () => onCommit(draft),
    onKeyDown: (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      } else if (e.key === "Enter" && (!multiline || e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onCommit(draft);
      }
    },
    className: "resume-inline-editor",
    style: {
      font: "inherit",
      color: "#18181b",
      letterSpacing: "inherit",
      textTransform: "inherit",
      lineHeight: "inherit",
      textAlign: "inherit",
      width: "100%",
      margin: 0,
      padding: "1px 4px",
      background: "#fffdf5",
      border: "1px solid #b98f55",
      borderRadius: 3,
      outline: "none",
      ...style,
    },
  };

  if (multiline) {
    return <textarea rows={Math.max(2, Math.ceil((draft.length || 1) / 58))} {...shared} />;
  }
  return <input type="text" {...shared} />;
}

function Text({ as: Tag = "span", onPick, target, editing, onStartEdit, onCommitEdit, onCancelEdit, multiline = false, style, children, ...rest }) {
  const isEditing = onCommitEdit && sameTarget(editing, target);
  if (isEditing) {
    return (
      <Tag {...rest} style={{ margin: 0, ...style }}>
        <InlineEditor
          value={typeof children === "string" ? children : ""}
          multiline={multiline}
          onCommit={(val) => onCommitEdit(target, val)}
          onCancel={onCancelEdit}
        />
      </Tag>
    );
  }
  const handleClick = (e) => {
    if (!onPick && !onStartEdit) return;
    e.stopPropagation();
    onPick?.(target);
    if (onStartEdit) onStartEdit(target);
  };
  const handleKeyDown = (e) => {
    if ((e.key === "Enter" || e.key === " ") && onStartEdit) {
      e.preventDefault();
      e.stopPropagation();
      onPick?.(target);
      onStartEdit(target);
    }
  };
  return (
    <Tag
      {...rest}
      tabIndex={onStartEdit ? 0 : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      title={onStartEdit ? "Click to edit inline" : undefined}
      style={{ margin: 0, cursor: onPick || onStartEdit ? "pointer" : "auto", ...style }}
    >
      {children}
    </Tag>
  );
}

/* ---------------------------------------------------------------- contact */

function ContactIcon({ kind, size = 11 }) {
  const shared = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    "aria-hidden": true,
    style: { display: "inline-block", verticalAlign: "-0.14em", marginRight: 4, flexShrink: 0 },
  };
  if (kind === "linkedin") {
    return (
      <svg {...shared} fill="currentColor">
        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
      </svg>
    );
  }
  if (kind === "github") {
    return (
      <svg {...shared} fill="currentColor">
        <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2Z" />
      </svg>
    );
  }
  if (kind === "email") {
    return (
      <svg {...shared} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="20" height="16" x="2" y="4" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
    );
  }
  if (kind === "phone") {
    return (
      <svg {...shared} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
      </svg>
    );
  }
  return (
    <svg {...shared} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_RE = /^\+?\d[\d\s().\-]{8,16}\d$/;

function parseProfileItem(text) {
  const clean = (text || "").trim();
  const stripped = clean.replace(/^(?:phone|mobile|mob|email|e-mail|mail|tel)\s*[:\-]\s*/i, "").trim();
  const low = clean.toLowerCase();
  if (low.includes("linkedin.com")) {
    const href = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
    return { text: clean.replace(/^https?:\/\/(?:www\.)?/i, ""), kind: "linkedin", href };
  }
  if (low.includes("github.com")) {
    const href = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
    return { text: clean.replace(/^https?:\/\/(?:www\.)?/i, ""), kind: "github", href };
  }
  if (EMAIL_RE.test(stripped)) {
    return { text: stripped, kind: "email", href: `mailto:${stripped}` };
  }
  const digits = stripped.replace(/\D/g, "");
  if (PHONE_RE.test(stripped) && digits.length >= 10 && digits.length <= (stripped.startsWith("+") ? 15 : 12)) {
    return { text: stripped, kind: "phone", href: `tel:${stripped.replace(/[^\d+]/g, "")}` };
  }
  return { text: clean, kind: "location", href: null };
}

function renderContactItem(item, key, { showIcon = true, iconSize = 11 } = {}) {
  const { text, kind, href } = parseProfileItem(item);
  const inner = (
    <>
      {showIcon && <ContactIcon kind={kind} size={iconSize} />}
      <span>{text}</span>
    </>
  );
  if (!href) {
    return (
      <span key={key} style={{ display: "inline-flex", alignItems: "center" }}>
        {inner}
      </span>
    );
  }
  return (
    <a
      key={key}
      href={href}
      target={kind === "email" || kind === "phone" ? undefined : "_blank"}
      rel={kind === "email" || kind === "phone" ? undefined : "noopener noreferrer"}
      onClick={(e) => e.stopPropagation()}
      style={{ color: "inherit", textDecoration: "none", display: "inline-flex", alignItems: "center" }}
    >
      {inner}
    </a>
  );
}

function Contact({ doc, onPick, editCtx, stack = false, separator = "  |  ", showIcons = true, iconSize = 11, style }) {
  const items = (doc.contact || [])
    .map((c) => (c || "").replace(/^[\s·•|,;]+|[\s·•|,;]+$/g, "").trim())
    .filter(Boolean);
  const joined = items.join(" | ");
  const target = { type: "contact" };
  const isEditing = editCtx?.onCommitEdit && sameTarget(editCtx.editing, target);
  if (isEditing) {
    return (
      <div style={{ fontSize: "0.86em", ...style }}>
        <InlineEditor
          value={joined}
          multiline={false}
          onCommit={(val) => editCtx.onCommitEdit(target, val)}
          onCancel={editCtx.onCancelEdit}
        />
      </div>
    );
  }
  const handleClick = (e) => {
    if (!onPick && !editCtx?.onStartEdit) return;
    e.stopPropagation();
    onPick?.(target);
    editCtx?.onStartEdit?.(target);
  };
  const handleKeyDown = (e) => {
    if ((e.key === "Enter" || e.key === " ") && editCtx?.onStartEdit) {
      e.preventDefault();
      e.stopPropagation();
      onPick?.(target);
      editCtx.onStartEdit(target);
    }
  };
  return (
    <div
      tabIndex={editCtx?.onStartEdit ? 0 : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      title={editCtx?.onStartEdit ? "Click to edit contact (separate items with |)" : undefined}
      style={{
        fontSize: "0.86em",
        overflowWrap: "anywhere",
        cursor: onPick || editCtx?.onStartEdit ? "pointer" : "auto",
        ...style,
      }}
    >
      {items.length === 0 ? (
        <span style={{ opacity: 0.65 }}>Click to add contact (separate with |)</span>
      ) : stack ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "4pt" }}>
          {items.map((c, i) => (
            <div key={i}>{renderContactItem(c, i, { showIcon: showIcons, iconSize })}</div>
          ))}
        </div>
      ) : (
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", rowGap: "3pt" }}>
          {items.map((c, i) => (
            <span key={i} style={{ display: "inline-flex", alignItems: "center" }}>
              {i > 0 && separator && <span style={{ opacity: 0.45, whiteSpace: "pre" }}>{separator}</span>}
              {renderContactItem(c, i, { showIcon: showIcons, iconSize })}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------- shared parts */

const Name = ({ doc, role, roleTarget, onPick, editCtx, style, roleStyle }) => (
  <div>
    <Text as="h1" onPick={onPick} {...editCtx} target={{ type: "name" }} style={{ fontSize: "2.1em", lineHeight: 1.08, fontWeight: 700, letterSpacing: "-0.02em", ...style }}>
      {doc.name || "Your Name"}
    </Text>
    {role && (
      <Text
        as="p"
        onPick={onPick}
        {...editCtx}
        target={roleTarget}
        style={{
          fontSize: "1.02em",
          fontWeight: 500,
          marginTop: "2pt",
          color: SOFT,
          letterSpacing: "0.02em",
          ...roleStyle,
        }}
      >
        {role}
      </Text>
    )}
  </div>
);

function getRoleFromDoc(doc) {
  const summary = (doc?.sections || []).find((s) => !s.hidden && s.kind === "summary");
  const firstEntry = summary?.entries?.[0];
  if (firstEntry?.heading?.trim()) {
    return {
      role: firstEntry.heading.trim(),
      roleTarget: { type: "entry-heading", sectionId: summary.id, entryId: firstEntry.id },
      roleEntryId: firstEntry.id,
    };
  }
  return { role: "", roleTarget: null, roleEntryId: null };
}

const Title = ({ section, onPick, editCtx, style }) => {
  const st = section.style || {};
  return (
    <Text
      as="h2"
      onPick={onPick}
      {...editCtx}
      target={{ type: "section", sectionId: section.id }}
      style={{
        fontSize: "0.9em",
        fontWeight: 700,
        textTransform: st.uppercase === false ? "none" : "uppercase",
        letterSpacing: "0.08em",
        textDecoration: st.underline ? "underline" : undefined,
        textAlign: st.align || undefined,
        breakAfter: "avoid",
        pageBreakAfter: "avoid",
        ...style,
        ...(st.color ? { color: st.color } : {}),
        ...(st.font ? { fontFamily: fontCss(st.font) } : {}),
      }}
    >
      {section.title}
    </Text>
  );
};

function bulletListStyle(design) {
  const kind = design?.bulletStyle || "disc";
  if (kind === "dash") return { listStyleType: '"–  "', paddingLeft: "1.1em" };
  return { listStyleType: kind, paddingLeft: "1.15em" };
}

function sectionBodyStyle(section) {
  const st = section?.style;
  if (!st) return {};
  return {
    ...(st.font ? { fontFamily: fontCss(st.font) } : {}),
    ...(st.sizeScale && st.sizeScale !== 1 ? { fontSize: `${st.sizeScale}em` } : {}),
    ...(st.bold ? { fontWeight: 700 } : {}),
    ...(st.italic ? { fontStyle: "italic" } : {}),
    ...(st.align && st.align !== "left" ? { textAlign: st.align } : {}),
  };
}

function SkillsContent({ section, design, editCtx, styleMode = "dots", darkBg = false, narrow = false }) {
  const allEntries = section.entries || [];
  const allLines = allEntries.flatMap((e) => (e.lines || []).filter((l) => l.text));
  if (!allLines.length && !allEntries.length) return null;

  const renderEntryEditor = (entry, items) => {
    const target = { type: "skills", sectionId: section.id, entryId: entry.id };
    const isEditing = editCtx?.onCommitEdit && sameTarget(editCtx.editing, target);
    if (!isEditing) return null;
    return (
      <InlineEditor
        value={items.map((l) => l.text).join(", ")}
        multiline
        onCommit={(val) => editCtx.onCommitEdit(target, val)}
        onCancel={editCtx.onCancelEdit}
      />
    );
  };

  const entryEditProps = (entry) => {
    const target = { type: "skills", sectionId: section.id, entryId: entry.id };
    if (!editCtx?.onStartEdit) return {};
    return {
      tabIndex: 0,
      title: "Click to edit skills (separate with commas or |)",
      onClick: (e) => { e.stopPropagation(); editCtx.onStartEdit(target); },
      onKeyDown: (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          editCtx.onStartEdit(target);
        }
      },
      style: { cursor: "pointer" },
    };
  };

  if (styleMode === "pills") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "5pt" }}>
        {allEntries.map((entry) => {
          const items = (entry.lines || []).filter((l) => l.text);
          if (!items.length) return null;
          const editor = renderEntryEditor(entry, items);
          return (
            <div key={entry.id} {...(editor ? {} : entryEditProps(entry))}>
              {entry.heading && <div style={{ fontSize: "0.82em", fontWeight: 700, color: SOFT, marginBottom: "3pt" }}>{entry.heading}</div>}
              {editor || (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.3em" }}>
                  {items.map((l) => (
                    <span
                      key={l.id}
                      style={{
                        display: "inline-block",
                        background: `${design.accent}18`,
                        color: INK,
                        borderRadius: 4,
                        padding: "0.18em 0.55em",
                        fontSize: "0.84em",
                        fontWeight: 500,
                        lineHeight: 1.25,
                      }}
                    >
                      {l.text}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (styleMode === "bullets" || styleMode === "grid") {
    const useGrid = styleMode === "grid" && !narrow && allEntries.length === 1 && !allEntries[0].heading;
    if (useGrid) {
      const entry = allEntries[0];
      const editor = renderEntryEditor(entry, allLines);
      if (editor) return <div>{editor}</div>;
      // For long skill lists (> 10 items), use a crisp 3-col grid or compact dot list to keep 1 page.
      if (allLines.length > 10) {
        return (
          <p
            {...entryEditProps(entry)}
            style={{ margin: "2pt 0 0", fontSize: "0.91em", lineHeight: 1.32, cursor: editCtx?.onStartEdit ? "pointer" : "auto" }}
          >
            {allLines.map((l) => l.text).join(" · ")}
          </p>
        );
      }
      return (
        <ul
          {...entryEditProps(entry)}
          style={{ margin: "2pt 0 0", paddingLeft: "1.1em", listStyle: "disc", display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: "12pt", rowGap: "1.5pt", cursor: editCtx?.onStartEdit ? "pointer" : "auto" }}
        >
          {allLines.map((l) => (
            <li key={l.id} style={{ fontSize: "0.94em" }}>{l.text}</li>
          ))}
        </ul>
      );
    }
    return (
      <div style={{ display: "block" }}>
        {allEntries.map((entry, idx) => {
          const items = (entry.lines || []).filter((l) => l.text);
          if (!items.length) return null;
          const editor = renderEntryEditor(entry, items);
          return (
            <div key={entry.id} style={{ marginTop: idx > 0 ? "4pt" : 0 }} {...(editor ? {} : entryEditProps(entry))}>
              {entry.heading && <div style={{ fontSize: "0.85em", fontWeight: 700, color: darkBg ? "rgba(255,255,255,0.9)" : INK, marginBottom: "1.5pt" }}>{entry.heading}</div>}
              {editor || (
                <ul style={{ margin: 0, ...bulletListStyle(design) }}>
                  {items.map((l) => (
                    <li key={l.id} style={{ fontSize: "0.9em", marginBottom: "1pt" }}>{l.text}</li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "3pt" }}>
      {allEntries.map((entry) => {
        const items = (entry.lines || []).filter((l) => l.text);
        if (!items.length) return null;
        const editor = renderEntryEditor(entry, items);
        if (editor) return <div key={entry.id}>{editor}</div>;
        return (
          <p key={entry.id} {...entryEditProps(entry)} style={{ margin: 0, fontSize: "0.94em", cursor: editCtx?.onStartEdit ? "pointer" : "auto" }}>
            {entry.heading && <strong>{entry.heading}: </strong>}
            {items.map((l) => l.text).join(narrow ? ", " : " · ")}
          </p>
        );
      })}
    </div>
  );
}

function Entry({ section, entry, design, onPick, editCtx, narrow = false, darkBg = false, timeline = false, hideHeading = false }) {
  const ids = { sectionId: section.id, entryId: entry.id };
  const stacked = narrow || design.dateAlign !== "right";
  const lines = (entry.lines || []).filter((l) => l.text);
  const metaColor = darkBg ? "rgba(255,255,255,0.78)" : SOFT;
  const showHeading = !hideHeading && entry.heading;

  const content = (
    <>
      {(showHeading || entry.meta) && (
        <div
          style={{
            display: "flex",
            flexDirection: stacked ? "column" : "row",
            justifyContent: "space-between",
            alignItems: "baseline",
            columnGap: 14,
            rowGap: 1,
          }}
        >
          {showHeading && (
            <Text
              as="h3"
              onPick={onPick}
              {...editCtx}
              target={{ type: "entry-heading", ...ids }}
              style={{ fontSize: "0.98em", fontWeight: 700, color: darkBg ? "#fff" : INK }}
            >
              {entry.heading}
            </Text>
          )}
          {entry.meta && (
            <Text
              as="p"
              onPick={onPick}
              {...editCtx}
              target={{ type: "entry-meta", ...ids }}
              style={{
                fontSize: "0.84em",
                color: metaColor,
                fontStyle: darkBg ? "normal" : undefined,
                textAlign: stacked ? "left" : "right",
                flexShrink: stacked ? 1 : 0,
                maxWidth: stacked ? "100%" : "45%",
              }}
            >
              {entry.meta}
            </Text>
          )}
        </div>
      )}
      {lines.length > 0 && section.kind === "summary" && lines.map((l) => (
        <Text key={l.id} as="p" data-preview-line={l.id} onPick={onPick} {...editCtx} multiline target={{ type: "line", ...ids, lineId: l.id }} style={{ fontSize: "0.94em", marginTop: "2pt" }}>
          {l.text}
        </Text>
      ))}
      {lines.length > 0 && !["skills", "summary"].includes(section.kind) && (
        <ul style={{ margin: "2pt 0 0", ...bulletListStyle(design) }}>
          {lines.map((l) => (
            <Text key={l.id} as="li" data-preview-line={l.id} onPick={onPick} {...editCtx} multiline target={{ type: "line", ...ids, lineId: l.id }} style={{ fontSize: "0.93em", marginBottom: "1.2pt" }}>
              {l.text}
            </Text>
          ))}
        </ul>
      )}
    </>
  );

  if (timeline) {
    return (
      <div className="resume-entry" style={{ position: "relative", paddingLeft: "12pt", borderLeft: `1.5px solid ${RULE}` }}>
        <span
          aria-hidden
          style={{
            position: "absolute",
            left: "-3.5pt",
            top: "4pt",
            width: "5.5pt",
            height: "5.5pt",
            borderRadius: "999px",
            background: design.accent,
          }}
        />
        {content}
      </div>
    );
  }

  return (
    <div className="resume-entry">
      {content}
    </div>
  );
}

function Entries({ section, gap, skillsMode = "dots", roleEntryId = null, ...p }) {
  const sStyle = sectionBodyStyle(section);
  if (section.kind === "skills") {
    return (
      <div style={sStyle}>
        <SkillsContent section={section} design={p.design} editCtx={p.editCtx} styleMode={skillsMode} darkBg={p.darkBg} narrow={p.narrow} />
      </div>
    );
  }
  const scaledGap = gap ?? `${Math.max(2.5, Math.round((p.design?.sectionGapPt ?? 12) * 0.48))}pt`;
  // Use plain block flow (NOT flex-direction: column), because Safari WebKit treats flex-column
  // containers as unbreakable during print-to-PDF and pushes entire sections to page 2.
  return (
    <div style={{ display: "block", ...sStyle }}>
      {section.entries.map((e, i) => (
        <div key={e.id} style={{ marginTop: i > 0 ? scaledGap : 0 }}>
          <Entry section={section} entry={e} hideHeading={section.kind === "summary" && e.id === roleEntryId} {...p} />
        </div>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------- 5 templates */

/**
 * 1. LEDGER — Crisp, ATS-safe single column with full-width rules and 2-col skills.
 */
function Ledger({ doc, sections, design, onPick, editCtx, roleInfo }) {
  return (
    <div style={{ padding: `${design.marginMm}mm` }}>
      <header style={{ borderBottom: `1.5px solid ${design.accent}`, paddingBottom: "7pt", marginBottom: "4pt" }}>
        <Name doc={doc} role={roleInfo.role} roleTarget={roleInfo.roleTarget} onPick={onPick} editCtx={editCtx} style={{ textTransform: "uppercase", letterSpacing: "0.04em", color: INK }} />
        <Contact doc={doc} onPick={onPick} editCtx={editCtx} separator="  |  " style={{ marginTop: "5pt", color: SOFT }} />
      </header>
      {sections.map((s) => (
        <section key={s.id} style={{ marginTop: `${design.sectionGapPt}pt` }}>
          <Title
            section={s}
            onPick={onPick}
            editCtx={editCtx}
            style={{ color: design.accent, borderBottom: `1px solid ${INK}`, paddingBottom: "2pt", marginBottom: "5pt" }}
          />
          <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} skillsMode="grid" />
        </section>
      ))}
    </div>
  );
}

/**
 * 2. SLATE — Dark accent left sidebar (contact w/ icons + skills/edu) + crisp right main.
 */
function Slate({ doc, regions, design, onPick, editCtx, roleInfo }) {
  const { main, sidebar } = regions;
  const pad = `${Math.max(8, design.marginMm - 2)}mm`;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "64mm 1fr", minHeight: "100%", height: "100%" }}>
      <aside data-print-pad="true" style={{ background: design.accent, color: "#fff", padding: `${pad} 6mm` }}>
        <div style={{ marginBottom: "12pt" }}>
          <div style={{ fontSize: "0.78em", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", opacity: 0.85, borderBottom: "1px solid rgba(255,255,255,0.28)", paddingBottom: "3pt", marginBottom: "6pt" }}>
            Contact
          </div>
          <Contact doc={doc} onPick={onPick} editCtx={editCtx} stack iconSize={11} style={{ color: "rgba(255,255,255,0.92)" }} />
        </div>
        {sidebar.map((s) => (
          <section key={s.id} style={{ marginTop: `${design.sectionGapPt}pt` }}>
            <Title
              section={s}
              onPick={onPick}
              editCtx={editCtx}
              style={{ color: "#fff", fontSize: "0.8em", borderBottom: "1px solid rgba(255,255,255,0.28)", paddingBottom: "3pt", marginBottom: "6pt" }}
            />
            <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} narrow darkBg skillsMode="bullets" gap="6pt" />
          </section>
        ))}
      </aside>
      <div data-print-pad="true" style={{ padding: `${pad} ${pad} ${pad} 8mm` }}>
        <header style={{ borderBottom: `1.5px solid ${design.accent}`, paddingBottom: "8pt", marginBottom: "4pt" }}>
          <Name doc={doc} role={roleInfo.role} roleTarget={roleInfo.roleTarget} onPick={onPick} editCtx={editCtx} style={{ textTransform: "uppercase", letterSpacing: "0.04em", color: INK }} />
        </header>
        {main.map((s) => (
          <section key={s.id} style={{ marginTop: `${design.sectionGapPt}pt` }}>
            <Title
              section={s}
              onPick={onPick}
              editCtx={editCtx}
              style={{ color: design.accent, borderBottom: `1px solid ${RULE}`, paddingBottom: "2.5pt", marginBottom: "6pt" }}
            />
            <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} gap="8pt" />
          </section>
        ))}
      </div>
    </div>
  );
}

/**
 * 3. TIGHT — Full-width header + soft-tinted contact bar + 2-column body with pill skills.
 */
function Tight({ doc, regions, design, onPick, editCtx, roleInfo }) {
  const { main, sidebar } = regions;
  const summarySec = main.find((s) => s.kind === "summary");
  const restMain = main.filter((s) => s.kind !== "summary");
  const padX = `${Math.min(design.marginMm, 14)}mm`;

  return (
    <div>
      <header data-print-pad="true" style={{ padding: `10mm ${padX} 6pt` }}>
        <Name doc={doc} role={roleInfo.role} roleTarget={roleInfo.roleTarget} onPick={onPick} editCtx={editCtx} style={{ fontSize: "2em", color: INK }} roleStyle={{ color: design.accent }} />
        {summarySec && (
          <div style={{ marginTop: "5pt", color: SOFT }}>
            <Entries section={summarySec} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} gap="2pt" />
          </div>
        )}
      </header>

      <div style={{ background: "#f1f3f5", borderTop: `1px solid ${RULE}`, borderBottom: `1px solid ${RULE}`, padding: `5pt ${padX}` }}>
        <Contact doc={doc} onPick={onPick} editCtx={editCtx} separator="   " style={{ color: INK, justifyContent: "space-between" }} />
      </div>

      <div
        data-print-pad="true"
        style={{
          display: "grid",
          gridTemplateColumns: sidebar.length > 0 ? "1.12fr 0.88fr" : "1fr",
          columnGap: sidebar.length > 0 ? "7mm" : 0,
          padding: `6mm ${padX} ${padX}`,
          alignItems: "start",
        }}
      >
        <div>
          {restMain.map((s, i) => (
            <section key={s.id} style={{ marginTop: i ? `${Math.min(design.sectionGapPt, 11)}pt` : 0 }}>
              <Title section={s} onPick={onPick} editCtx={editCtx} style={{ color: design.accent, marginBottom: "5pt" }} />
              <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} gap="6pt" skillsMode="pills" />
            </section>
          ))}
        </div>
        {sidebar.length > 0 && (
          <div>
            {sidebar.map((s, i) => (
              <section key={s.id} style={{ marginTop: i ? `${Math.min(design.sectionGapPt, 11)}pt` : 0 }}>
                <Title section={s} onPick={onPick} editCtx={editCtx} style={{ color: design.accent, marginBottom: "5pt" }} />
                <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} narrow gap="6pt" skillsMode="pills" />
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * 4. MARGIN — Minimal left rail (Contact + Edu + Skills) & right column with timeline dots.
 */
function Margin({ doc, regions, design, onPick, editCtx, roleInfo }) {
  const { main, sidebar } = regions;
  const pad = `${design.marginMm}mm`;

  return (
    <div style={{ padding: pad }}>
      <header style={{ marginBottom: "10pt" }}>
        <Name doc={doc} role={roleInfo.role} roleTarget={roleInfo.roleTarget} onPick={onPick} editCtx={editCtx} style={{ textTransform: "uppercase", letterSpacing: "0.08em", color: INK }} roleStyle={{ textTransform: "uppercase", letterSpacing: "0.1em", fontSize: "0.9em" }} />
      </header>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: sidebar.length > 0 ? "58mm 1fr" : "1fr",
          columnGap: sidebar.length > 0 ? "8mm" : 0,
          alignItems: "start",
        }}
      >
        <aside>
          <div style={{ marginBottom: `${design.sectionGapPt}pt` }}>
            <div style={{ fontSize: "0.86em", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: design.accent, marginBottom: "5pt" }}>
              Contact
            </div>
            <Contact doc={doc} onPick={onPick} editCtx={editCtx} stack style={{ color: SOFT }} />
          </div>
          {sidebar.map((s) => (
            <section key={s.id} style={{ marginTop: `${design.sectionGapPt}pt` }}>
              <Title section={s} onPick={onPick} editCtx={editCtx} style={{ color: design.accent, marginBottom: "5pt" }} />
              <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} narrow skillsMode="bullets" gap="6pt" />
            </section>
          ))}
        </aside>
        <div>
          {main.map((s, i) => (
            <section key={s.id} style={{ marginTop: i ? `${design.sectionGapPt}pt` : 0 }}>
              <Title
                section={s}
                onPick={onPick}
                editCtx={editCtx}
                style={{ color: design.accent, borderBottom: `1px solid ${INK}`, paddingBottom: "2.5pt", marginBottom: "6pt" }}
              />
              <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} timeline={s.kind === "experience"} gap="8pt" />
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * 5. SPLIT — Editorial header w/ dark vertical contact badge + hairline-divided 2 columns.
 */
function Split({ doc, regions, design, onPick, editCtx, roleInfo }) {
  const { main, sidebar } = regions;
  const pad = `${design.marginMm}mm`;

  return (
    <div style={{ padding: pad }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "10mm", paddingBottom: "10pt", marginBottom: "8pt" }}>
        <Name doc={doc} role={roleInfo.role} roleTarget={roleInfo.roleTarget} onPick={onPick} editCtx={editCtx} style={{ fontSize: "2.3em", lineHeight: 1.05, color: INK }} />
        <div style={{ display: "flex", alignItems: "stretch", gap: "4mm", maxWidth: "68mm" }}>
          <div style={{ width: "3pt", borderRadius: 2, background: design.accent, flexShrink: 0 }} aria-hidden />
          <Contact doc={doc} onPick={onPick} editCtx={editCtx} stack style={{ color: SOFT }} />
        </div>
      </header>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: sidebar.length > 0 ? "1.35fr 0.85fr" : "1fr",
          columnGap: sidebar.length > 0 ? "7mm" : 0,
          alignItems: "start",
        }}
      >
        <div>
          {main.map((s, i) => (
            <section key={s.id} style={{ marginTop: i ? `${design.sectionGapPt}pt` : 0 }}>
              <Title
                section={s}
                onPick={onPick}
                editCtx={editCtx}
                style={{ color: design.accent, borderBottom: `1px solid ${RULE}`, paddingBottom: "2.5pt", marginBottom: "5pt" }}
              />
              <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} gap="8pt" />
            </section>
          ))}
        </div>
        {sidebar.length > 0 && (
          <aside style={{ borderLeft: `1px solid ${RULE}`, paddingLeft: "6mm" }}>
            {sidebar.map((s, i) => (
              <section key={s.id} style={{ marginTop: i ? `${design.sectionGapPt}pt` : 0 }}>
                <Title
                  section={s}
                  onPick={onPick}
                  editCtx={editCtx}
                  style={{ color: design.accent, borderBottom: `1px solid ${RULE}`, paddingBottom: "2.5pt", marginBottom: "5pt" }}
                />
                <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} narrow skillsMode="bullets" gap="6pt" />
              </section>
            ))}
          </aside>
        )}
      </div>
    </div>
  );
}

/**
 * 6. CLASSIC — Centered serif academic/traditional ATS single column.
 */
function Classic({ doc, sections, design, onPick, editCtx, roleInfo }) {
  return (
    <div style={{ padding: `${design.marginMm}mm` }}>
      <header style={{ textAlign: "center", borderBottom: `3px double ${design.accent}`, paddingBottom: "7pt", marginBottom: "4pt" }}>
        <Name doc={doc} role={roleInfo.role} roleTarget={roleInfo.roleTarget} onPick={onPick} editCtx={editCtx} style={{ color: design.accent }} />
        <div style={{ display: "flex", justifyContent: "center", marginTop: "5pt" }}>
          <Contact doc={doc} onPick={onPick} editCtx={editCtx} separator="  |  " style={{ color: SOFT }} />
        </div>
      </header>
      {sections.map((s) => (
        <section key={s.id} style={{ marginTop: `${design.sectionGapPt}pt` }}>
          <Title
            section={s}
            onPick={onPick}
            editCtx={editCtx}
            style={{ color: design.accent, borderBottom: `1px solid ${RULE}`, paddingBottom: "2pt", marginBottom: "5pt" }}
          />
          <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} skillsMode="dots" />
        </section>
      ))}
    </div>
  );
}

/**
 * 7. EXECUTIVE — Top accent bar with clean single-column corporate hierarchy.
 */
function Exec({ doc, sections, design, onPick, editCtx, roleInfo }) {
  return (
    <div>
      <div style={{ height: "5pt", background: design.accent }} aria-hidden />
      <div data-print-pad="true" style={{ padding: `${design.marginMm}mm` }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "8mm", borderBottom: `1px solid ${RULE}`, paddingBottom: "8pt", marginBottom: "4pt" }}>
          <Name doc={doc} role={roleInfo.role} roleTarget={roleInfo.roleTarget} onPick={onPick} editCtx={editCtx} style={{ color: INK }} roleStyle={{ color: design.accent }} />
          <Contact doc={doc} onPick={onPick} editCtx={editCtx} stack style={{ color: SOFT, textAlign: "right" }} />
        </header>
        {sections.map((s) => (
          <section key={s.id} style={{ marginTop: `${design.sectionGapPt}pt` }}>
            <Title
              section={s}
              onPick={onPick}
              editCtx={editCtx}
              style={{ color: design.accent, borderBottom: `1.5px solid ${design.accent}40`, paddingBottom: "2pt", marginBottom: "5pt" }}
            />
            <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} skillsMode="dots" />
          </section>
        ))}
      </div>
    </div>
  );
}

/**
 * 8. MINIMAL — Airy single column with subtle accent titles and zero heavy rules.
 */
function Minimal({ doc, sections, design, onPick, editCtx, roleInfo }) {
  return (
    <div style={{ padding: `${design.marginMm}mm` }}>
      <header style={{ marginBottom: "8pt" }}>
        <Name doc={doc} role={roleInfo.role} roleTarget={roleInfo.roleTarget} onPick={onPick} editCtx={editCtx} style={{ fontSize: "2.2em", color: INK }} />
        <Contact doc={doc} onPick={onPick} editCtx={editCtx} separator="  ·  " style={{ marginTop: "5pt", color: SOFT }} />
      </header>
      {sections.map((s) => (
        <section key={s.id} style={{ marginTop: `${design.sectionGapPt}pt` }}>
          <Title section={s} onPick={onPick} editCtx={editCtx} style={{ color: design.accent, fontSize: "0.84em", letterSpacing: "0.14em", marginBottom: "5pt" }} />
          <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} skillsMode="dots" gap="8pt" />
        </section>
      ))}
    </div>
  );
}

/**
 * 9. BOLD TECH — Single column with sharp left accent markers on section headings.
 */
function BoldTech({ doc, sections, design, onPick, editCtx, roleInfo }) {
  return (
    <div style={{ padding: `${design.marginMm}mm` }}>
      <header style={{ borderLeft: `4pt solid ${design.accent}`, paddingLeft: "8pt", marginBottom: "10pt" }}>
        <Name doc={doc} role={roleInfo.role} roleTarget={roleInfo.roleTarget} onPick={onPick} editCtx={editCtx} style={{ color: INK }} roleStyle={{ color: design.accent }} />
        <Contact doc={doc} onPick={onPick} editCtx={editCtx} separator="  |  " style={{ marginTop: "4pt", color: SOFT }} />
      </header>
      {sections.map((s) => (
        <section key={s.id} style={{ marginTop: `${design.sectionGapPt}pt` }}>
          <Title
            section={s}
            onPick={onPick}
            editCtx={editCtx}
            style={{ color: INK, borderLeft: `3pt solid ${design.accent}`, paddingLeft: "6pt", marginBottom: "5pt" }}
          />
          <Entries section={s} design={design} onPick={onPick} editCtx={editCtx} roleEntryId={roleInfo.roleEntryId} skillsMode="pills" />
        </section>
      ))}
    </div>
  );
}

const LAYOUTS = {
  ledger: Ledger,
  classic: Classic,
  exec: Exec,
  minimal: Minimal,
  bold: BoldTech,
  slate: Slate,
  tight: Tight,
  margin: Margin,
  split: Split,
};

export function ResumeTemplate({ id, doc, design, onPick, onInlineEdit }) {
  const [editing, setEditing] = useState(null);
  const Layout = LAYOUTS[id] || Ledger;
  const regions = resolveLayout(doc, { ...design, id: id || design.id });
  const sections = regions.main.concat(regions.sidebar);
  const roleInfo = getRoleFromDoc(doc);
  const editCtx = onInlineEdit
    ? {
        editing,
        onStartEdit: (target) => setEditing(target),
        onCommitEdit: (target, val) => {
          setEditing(null);
          onInlineEdit(target, val);
        },
        onCancelEdit: () => setEditing(null),
      }
    : {};
  return (
    <div
      className="resume-print-inner"
      style={{
        color: INK,
        fontFamily: fontCss(design.font),
        fontSize: `${design.sizePt}pt`,
        lineHeight: design.lineHeight,
        minHeight: "100%",
        height: "100%",
      }}
    >
      <Layout doc={{ ...doc, contact: doc?.contact || [] }} sections={sections} regions={regions} design={design} onPick={onPick} editCtx={editCtx} roleInfo={roleInfo} />
    </div>
  );
}
