/**
 * Pure RFC 5545 `.ics` calendar file generator for a single scheduled task/interview.
 * Download only — not automatic calendar synchronization.
 */

function escapeIcsText(value) {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function toIcsDate(dateStr) {
  return String(dateStr).slice(0, 10).replace(/-/g, "");
}

function toIcsUtcStamp(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function addOneDayDateStr(dateStr) {
  const [y, m, d] = String(dateStr).slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1));
  return `${dt.getUTCFullYear()}${String(dt.getUTCMonth() + 1).padStart(2, "0")}${String(dt.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Generate a valid .ics calendar file string for one task and its parent application.
 */
export function buildTaskIcs(task, application, now = new Date()) {
  const uid = `${task.id || "task"}@ai-career-copilot`;
  const stamp = toIcsUtcStamp(now);
  const due = String(task.dueAt || "");
  const isTimed = due.includes("T");

  let startLine;
  let endLine;
  if (isTimed) {
    const startDt = new Date(due);
    const endDt = new Date(startDt.getTime() + 60 * 60 * 1000);
    startLine = `DTSTART:${toIcsUtcStamp(startDt)}`;
    endLine = `DTEND:${toIcsUtcStamp(endDt)}`;
  } else {
    startLine = `DTSTART;VALUE=DATE:${toIcsDate(due)}`;
    endLine = `DTEND;VALUE=DATE:${addOneDayDateStr(due)}`;
  }

  const company = application?.company || "";
  const role = application?.role || "";
  const summary = company
    ? `${task.title || "Follow up"} — ${company}${role ? ` (${role})` : ""}`
    : task.title || "Job tracker task";

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//AI Career Copilot//Job Tracker//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(uid)}`,
    `DTSTAMP:${stamp}`,
    startLine,
    endLine,
    `SUMMARY:${escapeIcsText(summary)}`,
    task.notes ? `DESCRIPTION:${escapeIcsText(task.notes)}` : null,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter(Boolean);

  return `${lines.join("\r\n")}\r\n`;
}
