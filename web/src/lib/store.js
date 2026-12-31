import { useSyncExternalStore } from "react";
import { DEFAULT_DESIGN, normalizeTemplateId } from "./tailor";

/**
 * Tiny session store. State lives in memory and is mirrored to sessionStorage so a refresh
 * keeps your work, while closing the tab clears it (matches the privacy promise in the UI).
 * Selectors must return stable references (a slice of state, never a freshly built object).
 */
const KEY = "career-copilot:session:v2";
const HISTORY_LIMIT = 50;
export const EXP_MAX = 15;

const initial = () => ({
  resume: null, // { text, name, source: "upload" | "sample", words }
  jobTitle: "",
  jd: "",
  analysis: null,
  analysisKey: null,
  analysisSecs: null,
  letter: { text: "", tone: "Confident", flagged: [] },
  chat: [],
  flash: null,
  jobs: {
    mode: "jobsites", query: "", where: "", sites: ["Naukri", "Indeed"], fetchDescription: true,
    days: 7, exp: [0, EXP_MAX], expStrict: false, useAi: true, roles: [], results: null, notes: [],
  },
  tailor: {
    doc: null,
    unplaced: [],
    sourceKey: null,
    design: { ...DEFAULT_DESIGN },
    history: { past: [], future: [] },
    edits: [],
    decisions: {},
    answers: [],
    gaps: [],
    jdTerms: [],
  },
});

function load() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const base = initial();
      return {
        ...base,
        ...saved,
        jobs: { ...base.jobs, ...saved.jobs },
        letter: { ...base.letter, ...saved.letter },
        tailor: {
          ...base.tailor,
          ...saved.tailor,
          design: {
            ...base.tailor.design,
            ...(saved.tailor?.design || {}),
            id: normalizeTemplateId(saved.tailor?.design?.id),
          },
          history: {
            past: Array.isArray(saved.tailor?.history?.past) ? saved.tailor.history.past : [],
            future: Array.isArray(saved.tailor?.history?.future) ? saved.tailor.history.future : [],
          },
        },
      };
    }
  } catch { /* storage unavailable or corrupt: start fresh */ }
  return initial();
}

let state = load();
const listeners = new Set();
const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));
const emit = () => listeners.forEach((fn) => fn());

function persist() {
  try { sessionStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore quota / private mode */ }
}

export const getState = () => state;

export function setState(patch) {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  persist();
  emit();
}

export function setJobs(patch) {
  setState((s) => ({ jobs: { ...s.jobs, ...patch } }));
}

export function setTailor(patch) {
  setState((s) => ({ tailor: { ...s.tailor, ...patch } }));
}

function snapshotTailor(t) {
  return { doc: t.doc, unplaced: t.unplaced };
}

/** Update tailor doc/unplaced while pushing the previous state onto the 50-step undo history. */
export function commitTailor(nextDoc, nextUnplaced) {
  setState((s) => {
    const t = s.tailor;
    const past = [...(t.history?.past || []), snapshotTailor(t)].slice(-HISTORY_LIMIT);
    return {
      tailor: {
        ...t,
        doc: nextDoc,
        unplaced: nextUnplaced ?? t.unplaced,
        history: { past, future: [] },
      },
    };
  });
}

export function undoTailor() {
  setState((s) => {
    const t = s.tailor;
    const past = t.history?.past || [];
    if (!past.length) return {};
    const prev = past[past.length - 1];
    const future = [snapshotTailor(t), ...(t.history?.future || [])].slice(0, HISTORY_LIMIT);
    return {
      tailor: {
        ...t,
        doc: prev.doc,
        unplaced: prev.unplaced,
        history: { past: past.slice(0, -1), future },
      },
    };
  });
}

export function redoTailor() {
  setState((s) => {
    const t = s.tailor;
    const future = t.history?.future || [];
    if (!future.length) return {};
    const next = future[0];
    const past = [...(t.history?.past || []), snapshotTailor(t)].slice(-HISTORY_LIMIT);
    return {
      tailor: {
        ...t,
        doc: next.doc,
        unplaced: next.unplaced,
        history: { past, future: future.slice(1) },
      },
    };
  });
}

export function resetSession() {
  state = initial();
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
  emit();
}

export const useSession = (selector = (s) => s) => useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
