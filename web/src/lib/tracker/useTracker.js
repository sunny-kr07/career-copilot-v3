/**
 * React hook coordinating Job Tracker repository reads/writes and cross-tab refresh.
 */

import { useCallback, useEffect, useState } from "react";
import * as repo from "./repo.js";

export function useTracker() {
  const [applications, setApplications] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [settings, setSettings] = useState({ weeklyGoal: 5, quietDays: 21, lastExportAt: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    try {
      const [apps, docs, prefs] = await Promise.all([
        repo.listApplications(),
        repo.listAllDocuments(),
        repo.getSettings(),
      ]);
      setApplications(apps);
      setDocuments(docs);
      setSettings(prefs);
      setError(null);
    } catch (err) {
      setError(err?.message || "This browser is not saving tracker data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    return repo.subscribeTrackerChannel(() => {
      reload();
    });
  }, [reload]);

  const runWrite = useCallback(
    async (fn) => {
      setError(null);
      try {
        const result = await fn();
        await reload();
        return result;
      } catch (err) {
        setError(err?.message || "Could not save changes.");
        throw err;
      }
    },
    [reload],
  );

  return {
    applications,
    documents,
    settings,
    loading,
    error,
    clearError: () => setError(null),
    reload,
    createApplication: (input, opts) => runWrite(() => repo.createApplication(input, opts)),
    updateApplication: (id, patch) => runWrite(() => repo.updateApplication(id, patch)),
    changeStatus: (id, to, at) => runWrite(() => repo.changeStatus(id, to, at)),
    deleteApplication: (id) => runWrite(() => repo.deleteApplication(id)),
    addEvent: (event) => runWrite(() => repo.addEvent(event)),
    saveTask: (task) => runWrite(() => repo.saveTask(task)),
    completeTask: (id, done) => runWrite(() => repo.completeTask(id, done)),
    deleteTask: (id) => runWrite(() => repo.deleteTask(id)),
    addDocument: (doc) => runWrite(() => repo.addDocument(doc)),
    deleteDocument: (id) => runWrite(() => repo.deleteDocument(id)),
    saveSettings: (patch) => runWrite(() => repo.saveSettings(patch)),
    exportAll: () => repo.exportAll(),
    importAll: (raw) => runWrite(() => repo.importAll(raw)),
    clearAll: () => runWrite(() => repo.clearAll()),
  };
}

export function useTrackerDetail(id) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    if (!id) {
      setDetail(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await repo.getApplication(id);
      setDetail(data);
      setError(null);
    } catch (err) {
      setError(err?.message || "Could not load application details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    reload();
    return repo.subscribeTrackerChannel(() => {
      reload();
    });
  }, [reload]);

  return { detail, loading, error, reload };
}
