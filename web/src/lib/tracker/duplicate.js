/**
 * URL cleaning and duplicate application detection.
 * Pure module: no React, no storage imports.
 */

const TRACKING_PARAMS = new Set(["ref", "trk"]);

/**
 * Keep only http/https URLs; return "" for javascript:, data:, or malformed strings.
 */
export function sanitizeHttpUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    return parsed.toString();
  } catch {
    return "";
  }
}

/**
 * Normalize a job URL for duplicate matching:
 * - removes utm_* query params, ref, trk
 * - removes URL fragment (#...)
 * - preserves all other query parameters (job IDs often live there)
 * - strips trailing slash on non-root paths
 */
export function cleanJobUrl(raw) {
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return "";
  try {
    const url = new URL(safe);
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();
    const keep = [];
    for (const [k, v] of url.searchParams.entries()) {
      const low = k.toLowerCase();
      if (low.startsWith("utm_") || TRACKING_PARAMS.has(low)) continue;
      keep.push([k, v]);
    }
    keep.sort(([a, av], [b, bv]) => (a === b ? av.localeCompare(bv) : a.localeCompare(b)));
    url.search = "";
    for (const [k, v] of keep) url.searchParams.append(k, v);
    if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.slice(0, -1);
    }
    return url.toString();
  } catch {
    return "";
  }
}

export function normalizeText(raw) {
  return String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Find likely duplicates among existing applications.
 * Primary match: cleaned job URL. Fallback: normalized company + role.
 */
export function findDuplicates(candidate, existing = [], { excludeId = null } = {}) {
  const targetUrl = cleanJobUrl(candidate?.url);
  const targetCompany = normalizeText(candidate?.company);
  const targetRole = normalizeText(candidate?.role);

  const matches = [];
  for (const app of existing || []) {
    if (!app || (excludeId && app.id === excludeId)) continue;
    const appUrl = cleanJobUrl(app.url);
    if (targetUrl && appUrl && targetUrl === appUrl) {
      matches.push({ application: app, reason: "url" });
      continue;
    }
    if (
      targetCompany &&
      targetRole &&
      normalizeText(app.company) === targetCompany &&
      normalizeText(app.role) === targetRole
    ) {
      matches.push({ application: app, reason: "company_role" });
    }
  }
  return matches;
}
