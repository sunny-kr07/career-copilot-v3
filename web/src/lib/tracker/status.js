/**
 * Job Tracker stage definitions, ordering, colours (from design.md), and pure helpers.
 * Pure module: no React, no storage imports.
 */

export const TRAIL_STAGES = [
  "saved",
  "applied",
  "screening",
  "assessment",
  "interview",
  "offer",
];

export const ACTIVE_STAGES = [
  "saved",
  "applied",
  "screening",
  "assessment",
  "interview",
  "offer",
];

export const CLOSED_STAGES = ["accepted", "rejected", "withdrawn", "ghosted"];

export const STAGES = [
  { id: "saved", label: "Saved", kind: "active", order: 0, trailIndex: 0, color: "#736759", meaning: "Interested, not applied" },
  { id: "applied", label: "Applied", kind: "active", order: 1, trailIndex: 1, color: "#2F5F9E", meaning: "Application sent" },
  { id: "screening", label: "Screening", kind: "active", order: 2, trailIndex: 2, color: "#6B4E9B", meaning: "Recruiter contact" },
  { id: "assessment", label: "Assessment", kind: "active", order: 3, trailIndex: 3, color: "#8A5F1C", meaning: "Test or take-home task" },
  { id: "interview", label: "Interview", kind: "active", order: 4, trailIndex: 4, color: "#A0481F", meaning: "One or more rounds" },
  { id: "offer", label: "Offer", kind: "active", order: 5, trailIndex: 5, color: "#3D6E48", meaning: "Offer received" },
  { id: "accepted", label: "Accepted", kind: "closed", order: 6, trailIndex: 5, color: "#3D6E48", meaning: "Offer taken" },
  { id: "rejected", label: "Rejected", kind: "closed", order: 7, trailIndex: null, color: "#A14A3D", meaning: "Employer said no" },
  { id: "withdrawn", label: "Withdrawn", kind: "closed", order: 8, trailIndex: null, color: "#736759", meaning: "User stopped" },
  { id: "ghosted", label: "Ghosted", kind: "closed", order: 9, trailIndex: null, color: "#736759", meaning: "No reply, stopped waiting" },
];

export const STAGE_IDS = STAGES.map((s) => s.id);
export const STAGE_MAP = Object.fromEntries(STAGES.map((s) => [s.id, s]));

export const SOURCES = [
  { id: "linkedin", label: "LinkedIn" },
  { id: "naukri", label: "Naukri" },
  { id: "indeed", label: "Indeed" },
  { id: "website", label: "Company website" },
  { id: "referral", label: "Referral" },
  { id: "recruiter", label: "Recruiter" },
  { id: "other", label: "Other" },
];

export const SOURCE_IDS = SOURCES.map((s) => s.id);
export const SOURCE_LABELS = Object.fromEntries(SOURCES.map((s) => [s.id, s.label]));

export const PRIORITIES = [
  { id: "high", label: "High" },
  { id: "medium", label: "Medium" },
  { id: "low", label: "Low" },
];

export const WORK_MODES = [
  { id: "remote", label: "Remote" },
  { id: "hybrid", label: "Hybrid" },
  { id: "onsite", label: "On-site" },
];

export function isValidStage(id) {
  return Boolean(id && STAGE_MAP[id]);
}

export function stageLabel(id) {
  return STAGE_MAP[id]?.label ?? "Saved";
}

export function stageColor(id) {
  return STAGE_MAP[id]?.color ?? "#736759";
}

export function isClosedStage(id) {
  return CLOSED_STAGES.includes(id);
}

/** True when moving to `stage` should auto-fill `appliedOn` if it is currently empty. */
export function requiresAppliedDate(stage) {
  return stage !== "saved" && isValidStage(stage);
}

/** Local calendar date formatted as YYYY-MM-DD (never shifts across time zones). */
export function todayDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Validate a YYYY-MM-DD calendar date string. */
export function isDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * Determine the highest active trail stage index (0..5) for the StageTrail bar.
 * - For ACTIVE stages (saved..offer): use the current stage directly so correcting
 *   a misclick (e.g. Applied -> Offer -> Applied) never stays stuck on Offer.
 * - For CLOSED stages (rejected/withdrawn/ghosted/accepted): walk event history to
 *   preserve the highest active stage reached before closing (e.g. Interview -> Rejected).
 */
export function stageReachedIndex(events = [], currentStatus = "saved") {
  if (!isClosedStage(currentStatus) && STAGE_MAP[currentStatus]?.trailIndex != null) {
    return STAGE_MAP[currentStatus].trailIndex;
  }
  let maxIdx = 0;
  const consider = (stage) => {
    const info = STAGE_MAP[stage];
    if (!info) return;
    if (info.trailIndex != null && info.trailIndex > maxIdx) {
      maxIdx = info.trailIndex;
    }
  };
  consider(currentStatus);
  for (const ev of events || []) {
    if (ev?.type === "status") {
      consider(ev.from);
      consider(ev.to);
    }
  }
  return maxIdx;
}

/** Return the active trail stage id (saved..offer) reached based on event history. */
export function stageReached(events = [], currentStatus = "saved") {
  return TRAIL_STAGES[stageReachedIndex(events, currentStatus)];
}
