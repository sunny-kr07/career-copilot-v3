/**
 * JSON export/import validation + merge and CSV export with formula-injection protection.
 * Pure module: no React, no storage imports.
 */

import { sanitizeHttpUrl } from "./duplicate.js";
import { isDateString, isValidStage, SOURCE_IDS, stageLabel } from "./status.js";

export const SCHEMA_VERSION = 1;
const EVENT_TYPES = new Set(["status", "interview", "note", "contact"]);
const TASK_KINDS = new Set(["followup", "call", "interview", "assessment", "offer", "other"]);
const DOC_KINDS = new Set(["resume", "letter", "jd", "other"]);
const PRIORITIES = new Set(["high", "medium", "low"]);
const WORK_MODES = new Set(["remote", "hybrid", "onsite"]);

/** Build a JSON backup payload with schemaVersion. */
export function buildJsonBackup({ applications = [], events = [], tasks = [], documents = [], settings = null }) {
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    applications,
    events,
    tasks,
    documents,
    settings: settings ?? { key: "settings", weeklyGoal: 5, quietDays: 21, lastExportAt: null },
  };
}

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim().length > 0;
}

function validateUrlField(value) {
  if (!value) return "";
  return sanitizeHttpUrl(value);
}

function normalizeContact(c) {
  if (!c || typeof c !== "object") return null;
  return {
    id: isNonEmptyString(c.id) ? c.id : `c-${Math.random().toString(36).slice(2, 10)}`,
    name: String(c.name || "").trim(),
    role: String(c.role || "").trim(),
    email: String(c.email || "").trim(),
    phone: String(c.phone || "").trim(),
    linkedin: validateUrlField(c.linkedin),
  };
}

/**
 * Validate an entire backup object BEFORE writing anything to IndexedDB.
 * Returns { ok: true, data } or { ok: false, error }.
 */
export function validateBackup(raw) {
  let obj = raw;
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw);
    } catch {
      return { ok: false, error: "Invalid JSON file. Nothing was imported." };
    }
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return { ok: false, error: "Backup file must be a JSON object." };
  }
  if (obj.schemaVersion !== SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported backup schemaVersion (${String(obj.schemaVersion)}). Expected ${SCHEMA_VERSION}.`,
    };
  }
  for (const key of ["applications", "events", "tasks", "documents"]) {
    if (!Array.isArray(obj[key])) {
      return { ok: false, error: `Backup is missing a valid "${key}" list.` };
    }
  }

  const applications = [];
  for (let i = 0; i < obj.applications.length; i += 1) {
    const a = obj.applications[i];
    if (!a || typeof a !== "object" || !isNonEmptyString(a.id) || !isNonEmptyString(a.company) || !isNonEmptyString(a.role)) {
      return { ok: false, error: `Invalid application record at index ${i} (requires id, company, role).` };
    }
    if (!isValidStage(a.status)) {
      return { ok: false, error: `Application "${a.company}" has unknown stage "${String(a.status)}".` };
    }
    if (a.appliedOn != null && a.appliedOn !== "" && !isDateString(a.appliedOn)) {
      return { ok: false, error: `Application "${a.company}" has invalid appliedOn date "${String(a.appliedOn)}".` };
    }
    if (a.deadline != null && a.deadline !== "" && !isDateString(a.deadline)) {
      return { ok: false, error: `Application "${a.company}" has invalid deadline date "${String(a.deadline)}".` };
    }
    applications.push({
      id: a.id,
      company: a.company.trim(),
      role: a.role.trim(),
      status: a.status,
      priority: PRIORITIES.has(a.priority) ? a.priority : null,
      source: SOURCE_IDS.includes(a.source) ? a.source : "other",
      url: validateUrlField(a.url),
      location: String(a.location || "").trim(),
      workMode: WORK_MODES.has(a.workMode) ? a.workMode : null,
      employmentType: String(a.employmentType || "").trim(),
      experience: String(a.experience || "").trim(),
      salary: String(a.salary || "").trim(),
      savedAt: isNonEmptyString(a.savedAt) ? a.savedAt : new Date().toISOString(),
      appliedOn: isDateString(a.appliedOn) ? a.appliedOn : null,
      deadline: isDateString(a.deadline) ? a.deadline : null,
      contacts: Array.isArray(a.contacts) ? a.contacts.map(normalizeContact).filter(Boolean) : [],
      notes: String(a.notes || ""),
      match: a.match && typeof a.match === "object" ? a.match : null,
      updatedAt: isNonEmptyString(a.updatedAt) ? a.updatedAt : new Date().toISOString(),
    });
  }

  const events = [];
  for (let i = 0; i < obj.events.length; i += 1) {
    const e = obj.events[i];
    if (!e || typeof e !== "object" || !isNonEmptyString(e.id) || !isNonEmptyString(e.applicationId) || !EVENT_TYPES.has(e.type)) {
      return { ok: false, error: `Invalid event record at index ${i}.` };
    }
    const interview =
      e.interview && typeof e.interview === "object"
        ? { ...e.interview, link: validateUrlField(e.interview.link) }
        : null;
    events.push({
      id: e.id,
      applicationId: e.applicationId,
      type: e.type,
      from: String(e.from || ""),
      to: String(e.to || ""),
      at: isNonEmptyString(e.at) ? e.at : new Date().toISOString(),
      interview,
      text: String(e.text || ""),
    });
  }

  const tasks = [];
  for (let i = 0; i < obj.tasks.length; i += 1) {
    const t = obj.tasks[i];
    if (!t || typeof t !== "object" || !isNonEmptyString(t.id) || !isNonEmptyString(t.applicationId) || !TASK_KINDS.has(t.kind)) {
      return { ok: false, error: `Invalid task record at index ${i}.` };
    }
    tasks.push({
      id: t.id,
      applicationId: t.applicationId,
      kind: t.kind,
      title: String(t.title || "").trim(),
      dueAt: String(t.dueAt || ""),
      doneAt: t.doneAt || null,
      notes: String(t.notes || ""),
    });
  }

  const documents = [];
  for (let i = 0; i < obj.documents.length; i += 1) {
    const d = obj.documents[i];
    if (!d || typeof d !== "object" || !isNonEmptyString(d.id) || !isNonEmptyString(d.applicationId) || !DOC_KINDS.has(d.kind)) {
      return { ok: false, error: `Invalid document record at index ${i}.` };
    }
    documents.push({
      id: d.id,
      applicationId: d.applicationId,
      kind: d.kind,
      label: String(d.label || "").trim(),
      text: String(d.text || ""),
      data: d.data ?? null,
      contentHash: String(d.contentHash || ""),
      createdAt: isNonEmptyString(d.createdAt) ? d.createdAt : new Date().toISOString(),
    });
  }

  const settings =
    obj.settings && typeof obj.settings === "object"
      ? {
          key: "settings",
          weeklyGoal: Math.max(1, Number(obj.settings.weeklyGoal) || 5),
          quietDays: Math.max(1, Number(obj.settings.quietDays) || 21),
          lastExportAt: obj.settings.lastExportAt || null,
        }
      : null;

  return { ok: true, data: { applications, events, tasks, documents, settings } };
}

/**
 * Pure merge helper for a collection of records keyed by `id`.
 * When `useUpdatedAt` is true, an incoming record replaces an existing one only if
 * its `updatedAt` timestamp is strictly newer.
 */
export function mergeRecordsById(existing = [], incoming = [], { useUpdatedAt = false } = {}) {
  const map = new Map(existing.map((r) => [r.id, r]));
  const toWrite = [];
  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const item of incoming) {
    const prev = map.get(item.id);
    if (!prev) {
      toWrite.push(item);
      added += 1;
      continue;
    }
    if (!useUpdatedAt) {
      skipped += 1;
      continue;
    }
    const prevTime = Date.parse(prev.updatedAt || "") || 0;
    const nextTime = Date.parse(item.updatedAt || "") || 0;
    if (nextTime > prevTime) {
      toWrite.push(item);
      updated += 1;
    } else {
      skipped += 1;
    }
  }
  return { toWrite, counts: { added, updated, skipped } };
}

/**
 * Escape a single CSV cell and prevent spreadsheet formula injection by prefixing
 * values starting with =, +, -, or @ with a leading apostrophe.
 */
export function csvCell(value) {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function applicationsToCsv(applications = []) {
  const headers = [
    "Company",
    "Role",
    "Stage",
    "Priority",
    "Source",
    "Location",
    "Work mode",
    "Applied on",
    "Deadline",
    "Salary",
    "URL",
    "Notes",
    "Saved at",
    "Updated at",
  ];
  const rows = [headers.map(csvCell).join(",")];
  for (const a of applications) {
    rows.push(
      [
        a.company,
        a.role,
        stageLabel(a.status),
        a.priority || "",
        a.source || "",
        a.location || "",
        a.workMode || "",
        a.appliedOn || "",
        a.deadline || "",
        a.salary || "",
        sanitizeHttpUrl(a.url),
        a.notes || "",
        a.savedAt || "",
        a.updatedAt || "",
      ]
        .map(csvCell)
        .join(","),
    );
  }
  return rows.join("\r\n");
}
