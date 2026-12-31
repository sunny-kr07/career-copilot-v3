/**
 * Browser-only saved versions for Resume Tailor (Phase 7 / F13).
 * Data stays strictly in localStorage — never uploaded to the backend.
 */

const VERSIONS_KEY = "career-copilot:tailor-versions:v1";
const MAX_VERSIONS = 20;

function getStorage(custom) {
  if (custom) return custom;
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

export function listVersions(storage) {
  const s = getStorage(storage);
  if (!s) return [];
  try {
    const raw = s.getItem(VERSIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v) => v && typeof v === "object" && typeof v.id === "string" && typeof v.name === "string" && v.data?.doc);
  } catch {
    return [];
  }
}

function writeVersions(list, storage) {
  const s = getStorage(storage);
  if (!s) return false;
  try {
    s.setItem(VERSIONS_KEY, JSON.stringify(list.slice(0, MAX_VERSIONS)));
    return true;
  } catch {
    return false;
  }
}

export function saveVersion(name, snapshot, storage) {
  const cleanName = String(name || "").trim() || "Untitled version";
  const now = new Date().toISOString();
  const entry = {
    id: `ver-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    createdAt: now,
    updatedAt: now,
    data: snapshot,
  };
  const next = [entry, ...listVersions(storage)].slice(0, MAX_VERSIONS);
  const ok = writeVersions(next, storage);
  return { ok, entry, versions: ok ? next : listVersions(storage) };
}

export function renameVersion(id, nextName, storage) {
  const cleanName = String(nextName || "").trim();
  if (!cleanName) return listVersions(storage);
  const now = new Date().toISOString();
  const next = listVersions(storage).map((v) =>
    v.id === id ? { ...v, name: cleanName, updatedAt: now } : v,
  );
  writeVersions(next, storage);
  return next;
}

export function deleteVersion(id, storage) {
  const next = listVersions(storage).filter((v) => v.id !== id);
  writeVersions(next, storage);
  return next;
}

/**
 * Flatten a ResumeDoc (skipping hidden sections) into plain text for score comparison.
 */
export function docToPlainText(doc) {
  if (!doc) return "";
  const lines = [];
  if (doc.name?.trim()) lines.push(doc.name.trim());
  if (doc.contact?.length) lines.push(doc.contact.filter(Boolean).join(" | "));
  for (const sec of doc.sections || []) {
    if (sec.hidden) continue;
    lines.push("");
    lines.push(sec.title || "");
    for (const ent of sec.entries || []) {
      const header = [ent.heading, ent.meta].filter((x) => x?.trim()).join(" — ");
      if (header) lines.push(header);
      for (const ln of ent.lines || []) {
        if (ln.text?.trim()) lines.push(`- ${ln.text.trim()}`);
      }
    }
  }
  return lines.join("\n").trim();
}
