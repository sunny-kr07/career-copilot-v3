/**
 * Job Tracker Repository Layer — the ONLY code that reads or writes IndexedDB.
 * Screens and hooks call these async functions; never access IndexedDB directly.
 */

import { getTrackerDb } from "./db.js";
import { findDuplicates, sanitizeHttpUrl } from "./duplicate.js";
import { isDateString, isValidStage, requiresAppliedDate, SOURCE_IDS, todayDateString } from "./status.js";
import { buildJsonBackup, mergeRecordsById, validateBackup } from "./transfer.js";

const DEFAULT_SETTINGS = { key: "settings", weeklyGoal: 5, quietDays: 21, lastExportAt: null };
const CHANNEL_NAME = "career-copilot-tracker";

let persistRequested = false;

function broadcastChange() {
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ type: "tracker:changed", at: Date.now() });
      ch.close();
    }
  } catch {
    /* BroadcastChannel optional */
  }
}

export function subscribeTrackerChannel(onChange) {
  if (typeof BroadcastChannel === "undefined") return () => {};
  try {
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = () => onChange?.();
    return () => ch.close();
  } catch {
    return () => {};
  }
}

async function requestPersistenceOnce() {
  if (persistRequested) return;
  persistRequested = true;
  try {
    if (typeof navigator !== "undefined" && navigator.storage?.persist) {
      await navigator.storage.persist();
    }
  } catch {
    /* ignore */
  }
}

function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function friendlyDbError(err) {
  if (err?.name === "QuotaExceededError") {
    return new Error("Browser storage is full. Export a backup and remove old items before saving.");
  }
  return err instanceof Error ? err : new Error("Could not save to browser storage. Try again.");
}

async function safeGetAllByIndex(tx, storeName, indexName, key) {
  return tx.objectStore(storeName).index(indexName).getAll(key);
}

export async function listApplications() {
  const db = await getTrackerDb();
  const [applications, events, tasks] = await Promise.all([
    db.getAll("applications"),
    db.getAll("events"),
    db.getAll("tasks"),
  ]);
  const eventsByApp = new Map();
  for (const ev of events) {
    const list = eventsByApp.get(ev.applicationId) || [];
    list.push(ev);
    eventsByApp.set(ev.applicationId, list);
  }
  const tasksByApp = new Map();
  for (const tk of tasks) {
    const list = tasksByApp.get(tk.applicationId) || [];
    list.push(tk);
    tasksByApp.set(tk.applicationId, list);
  }
  return applications
    .map((app) => ({
      ...app,
      _events: (eventsByApp.get(app.id) || [])
        .slice()
        .sort((a, b) => (b.at || "").localeCompare(a.at || "")),
      _openTasks: (tasksByApp.get(app.id) || [])
        .filter((t) => !t.doneAt)
        .sort((a, b) => (a.dueAt || "9999").localeCompare(b.dueAt || "9999")),
    }))
    .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
}

export async function getApplication(id) {
  if (!id) return null;
  const db = await getTrackerDb();
  const tx = db.transaction(["applications", "events", "tasks", "documents"], "readonly");
  const app = await tx.objectStore("applications").get(id);
  if (!app) {
    await tx.done;
    return null;
  }
  const [events, tasks, documents] = await Promise.all([
    safeGetAllByIndex(tx, "events", "applicationId", id),
    safeGetAllByIndex(tx, "tasks", "applicationId", id),
    safeGetAllByIndex(tx, "documents", "applicationId", id),
  ]);
  await tx.done;
  events.sort((a, b) => (b.at || "").localeCompare(a.at || ""));
  tasks.sort((a, b) => (a.dueAt || "9999").localeCompare(b.dueAt || "9999"));
  documents.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  return { ...app, events, tasks, documents };
}

export async function createApplication(input, { allowDuplicate = false } = {}) {
  const company = String(input?.company || "").trim();
  const role = String(input?.role || "").trim();
  if (!company || !role) {
    throw new Error("Company and role are required.");
  }

  const db = await getTrackerDb();
  const existing = await db.getAll("applications");
  const duplicates = findDuplicates(input, existing);
  if (duplicates.length > 0 && !allowDuplicate) {
    return { application: null, duplicates };
  }

  const now = new Date().toISOString();
  const status = isValidStage(input?.status) ? input.status : "saved";
  const appliedOn =
    input?.appliedOn && isDateString(input.appliedOn)
      ? input.appliedOn
      : requiresAppliedDate(status)
        ? todayDateString()
        : null;

  const application = {
    id: input?.id || makeId(),
    company,
    role,
    status,
    priority: ["high", "medium", "low"].includes(input?.priority) ? input.priority : null,
    source: SOURCE_IDS.includes(input?.source) ? input.source : "other",
    url: sanitizeHttpUrl(input?.url),
    location: String(input?.location || "").trim(),
    workMode: ["remote", "hybrid", "onsite"].includes(input?.workMode) ? input.workMode : null,
    employmentType: String(input?.employmentType || "").trim(),
    experience: String(input?.experience || "").trim(),
    salary: String(input?.salary || "").trim(),
    savedAt: now,
    appliedOn,
    deadline: input?.deadline && isDateString(input.deadline) ? input.deadline : null,
    contacts: Array.isArray(input?.contacts) ? input.contacts : [],
    notes: String(input?.notes || ""),
    match: input?.match || null,
    updatedAt: now,
  };

  const initEvent = {
    id: makeId(),
    applicationId: application.id,
    type: "status",
    from: "",
    to: status,
    at: now,
    interview: null,
    text: status === "saved" ? "Saved opportunity" : `Added as ${status}`,
  };

  try {
    const tx = db.transaction(["applications", "events"], "readwrite");
    await tx.objectStore("applications").put(application);
    await tx.objectStore("events").put(initEvent);
    await tx.done;
  } catch (err) {
    throw friendlyDbError(err);
  }

  requestPersistenceOnce();
  broadcastChange();
  return { application, duplicates };
}

export async function updateApplication(id, patch) {
  const db = await getTrackerDb();
  const prev = await db.get("applications", id);
  if (!prev) throw new Error("Application not found.");

  const next = { ...prev };
  if (patch.company !== undefined) {
    const c = String(patch.company).trim();
    if (!c) throw new Error("Company cannot be empty.");
    next.company = c;
  }
  if (patch.role !== undefined) {
    const r = String(patch.role).trim();
    if (!r) throw new Error("Role cannot be empty.");
    next.role = r;
  }
  if (patch.priority !== undefined) {
    next.priority = ["high", "medium", "low"].includes(patch.priority) ? patch.priority : null;
  }
  if (patch.source !== undefined) {
    next.source = SOURCE_IDS.includes(patch.source) ? patch.source : "other";
  }
  if (patch.url !== undefined) next.url = sanitizeHttpUrl(patch.url);
  if (patch.location !== undefined) next.location = String(patch.location || "").trim();
  if (patch.workMode !== undefined) {
    next.workMode = ["remote", "hybrid", "onsite"].includes(patch.workMode) ? patch.workMode : null;
  }
  if (patch.employmentType !== undefined) next.employmentType = String(patch.employmentType || "").trim();
  if (patch.experience !== undefined) next.experience = String(patch.experience || "").trim();
  if (patch.salary !== undefined) next.salary = String(patch.salary || "").trim();
  if (patch.appliedOn !== undefined) {
    next.appliedOn = patch.appliedOn && isDateString(patch.appliedOn) ? patch.appliedOn : null;
  }
  if (patch.deadline !== undefined) {
    next.deadline = patch.deadline && isDateString(patch.deadline) ? patch.deadline : null;
  }
  if (patch.contacts !== undefined) next.contacts = Array.isArray(patch.contacts) ? patch.contacts : [];
  if (patch.notes !== undefined) next.notes = String(patch.notes || "");
  if (patch.match !== undefined) next.match = patch.match;
  next.updatedAt = new Date().toISOString();

  try {
    await db.put("applications", next);
  } catch (err) {
    throw friendlyDbError(err);
  }
  broadcastChange();
  return next;
}

/**
 * Atomically update application status and record a status event in ONE transaction.
 * Returns { application, event, undo() }.
 */
export async function changeStatus(id, to, at = new Date().toISOString()) {
  if (!isValidStage(to)) throw new Error(`Unknown stage: ${to}`);
  const db = await getTrackerDb();

  let prevSnapshot;
  let updated;
  let event;

  try {
    const tx = db.transaction(["applications", "events"], "readwrite");
    const appStore = tx.objectStore("applications");
    const prev = await appStore.get(id);
    if (!prev) {
      await tx.done;
      throw new Error("Application not found.");
    }
    prevSnapshot = {
      status: prev.status,
      appliedOn: prev.appliedOn,
      updatedAt: prev.updatedAt,
    };

    const nextAppliedOn =
      to === "saved"
        ? null
        : !prev.appliedOn && requiresAppliedDate(to)
          ? todayDateString(new Date(at))
          : prev.appliedOn;

    updated = {
      ...prev,
      status: to,
      appliedOn: nextAppliedOn,
      updatedAt: new Date().toISOString(),
    };
    event = {
      id: makeId(),
      applicationId: id,
      type: "status",
      from: prev.status,
      to,
      at,
      interview: null,
      text: "",
    };

    await appStore.put(updated);
    await tx.objectStore("events").put(event);
    await tx.done;
  } catch (err) {
    throw friendlyDbError(err);
  }

  broadcastChange();

  const undo = async () => {
    const tx = db.transaction(["applications", "events"], "readwrite");
    const appStore = tx.objectStore("applications");
    const current = await appStore.get(id);
    if (current) {
      await appStore.put({
        ...current,
        status: prevSnapshot.status,
        appliedOn: prevSnapshot.appliedOn,
        updatedAt: prevSnapshot.updatedAt,
      });
    }
    await tx.objectStore("events").delete(event.id);
    await tx.done;
    broadcastChange();
  };

  return { application: updated, event, undo };
}

/**
 * Delete an application and all its related events, tasks, and documents in one transaction.
 * Returns { undo() } to restore every deleted record.
 */
export async function deleteApplication(id) {
  const db = await getTrackerDb();
  let snapshot;

  try {
    const tx = db.transaction(["applications", "events", "tasks", "documents"], "readwrite");
    const app = await tx.objectStore("applications").get(id);
    if (!app) {
      await tx.done;
      return { undo: async () => {} };
    }
    const [events, tasks, documents] = await Promise.all([
      safeGetAllByIndex(tx, "events", "applicationId", id),
      safeGetAllByIndex(tx, "tasks", "applicationId", id),
      safeGetAllByIndex(tx, "documents", "applicationId", id),
    ]);
    snapshot = { app, events, tasks, documents };

    await tx.objectStore("applications").delete(id);
    for (const ev of events) await tx.objectStore("events").delete(ev.id);
    for (const tk of tasks) await tx.objectStore("tasks").delete(tk.id);
    for (const doc of documents) await tx.objectStore("documents").delete(doc.id);
    await tx.done;
  } catch (err) {
    throw friendlyDbError(err);
  }

  broadcastChange();

  const undo = async () => {
    if (!snapshot) return;
    const tx = db.transaction(["applications", "events", "tasks", "documents"], "readwrite");
    await tx.objectStore("applications").put(snapshot.app);
    for (const ev of snapshot.events) await tx.objectStore("events").put(ev);
    for (const tk of snapshot.tasks) await tx.objectStore("tasks").put(tk);
    for (const doc of snapshot.documents) await tx.objectStore("documents").put(doc);
    await tx.done;
    broadcastChange();
  };

  return { undo };
}

export async function addEvent(event) {
  const db = await getTrackerDb();
  const record = {
    id: event.id || makeId(),
    applicationId: event.applicationId,
    type: event.type || "note",
    from: event.from || "",
    to: event.to || "",
    at: event.at || new Date().toISOString(),
    interview: event.interview || null,
    text: String(event.text || ""),
  };
  try {
    const tx = db.transaction(["events", "applications"], "readwrite");
    await tx.objectStore("events").put(record);
    const app = await tx.objectStore("applications").get(record.applicationId);
    if (app) {
      await tx.objectStore("applications").put({ ...app, updatedAt: new Date().toISOString() });
    }
    await tx.done;
  } catch (err) {
    throw friendlyDbError(err);
  }
  broadcastChange();
  return record;
}

export async function saveTask(task) {
  const db = await getTrackerDb();
  const record = {
    id: task.id || makeId(),
    applicationId: task.applicationId,
    kind: task.kind || "followup",
    title: String(task.title || "").trim(),
    dueAt: task.dueAt || "",
    doneAt: task.doneAt || null,
    notes: String(task.notes || ""),
  };
  try {
    await db.put("tasks", record);
  } catch (err) {
    throw friendlyDbError(err);
  }
  broadcastChange();
  return record;
}

export async function completeTask(id, done = true) {
  const db = await getTrackerDb();
  const task = await db.get("tasks", id);
  if (!task) return null;
  const updated = { ...task, doneAt: done ? new Date().toISOString() : null };
  try {
    await db.put("tasks", updated);
  } catch (err) {
    throw friendlyDbError(err);
  }
  broadcastChange();
  return updated;
}

export async function deleteTask(id) {
  if (!id) return;
  const db = await getTrackerDb();
  try {
    await db.delete("tasks", id);
  } catch (err) {
    throw friendlyDbError(err);
  }
  broadcastChange();
}

export async function listAllDocuments() {
  const db = await getTrackerDb();
  return db.getAll("documents");
}

export async function addDocument(doc) {
  const db = await getTrackerDb();
  const record = {
    id: doc.id || makeId(),
    applicationId: doc.applicationId,
    kind: doc.kind || "resume",
    label: String(doc.label || "").trim(),
    text: String(doc.text || ""),
    data: doc.data ?? null,
    contentHash: String(doc.contentHash || ""),
    createdAt: doc.createdAt || new Date().toISOString(),
  };
  try {
    await db.put("documents", record);
  } catch (err) {
    throw friendlyDbError(err);
  }
  broadcastChange();
  return record;
}

export async function deleteDocument(id) {
  if (!id) return;
  const db = await getTrackerDb();
  try {
    await db.delete("documents", id);
  } catch (err) {
    throw friendlyDbError(err);
  }
  broadcastChange();
}

export async function getSettings() {
  const db = await getTrackerDb();
  const saved = await db.get("settings", "settings");
  return { ...DEFAULT_SETTINGS, ...(saved || {}) };
}

export async function saveSettings(patch) {
  const db = await getTrackerDb();
  const current = await getSettings();
  const next = { ...current, ...patch, key: "settings" };
  try {
    await db.put("settings", next);
  } catch (err) {
    throw friendlyDbError(err);
  }
  broadcastChange();
  return next;
}

export async function exportAll() {
  const db = await getTrackerDb();
  const [applications, events, tasks, documents, settings] = await Promise.all([
    db.getAll("applications"),
    db.getAll("events"),
    db.getAll("tasks"),
    db.getAll("documents"),
    getSettings(),
  ]);
  const backup = buildJsonBackup({ applications, events, tasks, documents, settings });
  await saveSettings({ lastExportAt: backup.exportedAt });
  return backup;
}

/**
 * Validate the ENTIRE file before writing a single record.
 * Merges by ID (newer updatedAt wins for applications) in one transaction.
 */
export async function importAll(rawInput) {
  const validated = validateBackup(rawInput);
  if (!validated.ok) {
    throw new Error(validated.error);
  }
  const { applications, events, tasks, documents, settings } = validated.data;
  const db = await getTrackerDb();

  const tx = db.transaction(["applications", "events", "tasks", "documents", "settings"], "readwrite");
  const [exApps, exEvents, exTasks, exDocs] = await Promise.all([
    tx.objectStore("applications").getAll(),
    tx.objectStore("events").getAll(),
    tx.objectStore("tasks").getAll(),
    tx.objectStore("documents").getAll(),
  ]);

  const mApps = mergeRecordsById(exApps, applications, { useUpdatedAt: true });
  const mEvents = mergeRecordsById(exEvents, events);
  const mTasks = mergeRecordsById(exTasks, tasks);
  const mDocs = mergeRecordsById(exDocs, documents);

  for (const r of mApps.toWrite) await tx.objectStore("applications").put(r);
  for (const r of mEvents.toWrite) await tx.objectStore("events").put(r);
  for (const r of mTasks.toWrite) await tx.objectStore("tasks").put(r);
  for (const r of mDocs.toWrite) await tx.objectStore("documents").put(r);
  if (settings) {
    const cur = (await tx.objectStore("settings").get("settings")) || DEFAULT_SETTINGS;
    await tx.objectStore("settings").put({ ...cur, ...settings, key: "settings" });
  }
  await tx.done;

  requestPersistenceOnce();
  broadcastChange();

  return {
    added: mApps.counts.added,
    updated: mApps.counts.updated,
    skipped: mApps.counts.skipped,
    eventsAdded: mEvents.counts.added,
    tasksAdded: mTasks.counts.added,
    documentsAdded: mDocs.counts.added,
  };
}

export async function clearAll() {
  const db = await getTrackerDb();
  const tx = db.transaction(["applications", "events", "tasks", "documents", "settings"], "readwrite");
  await Promise.all([
    tx.objectStore("applications").clear(),
    tx.objectStore("events").clear(),
    tx.objectStore("tasks").clear(),
    tx.objectStore("documents").clear(),
    tx.objectStore("settings").clear(),
  ]);
  await tx.done;
  broadcastChange();
}
