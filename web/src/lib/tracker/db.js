/**
 * IndexedDB schema and connection management for Job Tracker.
 * Only repo.js should import this module.
 */

import { openDB } from "idb";

export const DB_NAME = "career-copilot-tracker";
export const DB_VERSION = 1;

let dbPromise = null;

export function getTrackerDb() {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(
      new Error("IndexedDB is unavailable in this browser. Leave private mode to save applications."),
    );
  }
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("applications")) {
          db.createObjectStore("applications", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("events")) {
          const store = db.createObjectStore("events", { keyPath: "id" });
          store.createIndex("applicationId", "applicationId", { unique: false });
          store.createIndex("at", "at", { unique: false });
        }
        if (!db.objectStoreNames.contains("tasks")) {
          const store = db.createObjectStore("tasks", { keyPath: "id" });
          store.createIndex("applicationId", "applicationId", { unique: false });
          store.createIndex("dueAt", "dueAt", { unique: false });
        }
        if (!db.objectStoreNames.contains("documents")) {
          const store = db.createObjectStore("documents", { keyPath: "id" });
          store.createIndex("applicationId", "applicationId", { unique: false });
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }
      },
    }).catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

/** Test helper: close and reset the cached connection handle. */
export async function resetTrackerDbConnection() {
  if (dbPromise) {
    try {
      const db = await dbPromise;
      db.close();
    } catch {
      /* ignore close errors */
    }
    dbPromise = null;
  }
}
