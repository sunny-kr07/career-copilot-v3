/**
 * Pure Job Tracker metrics calculation (follows PRD section 7 rules strictly).
 * No React, no storage imports.
 */

import { isClosedStage, STAGE_MAP, STAGES, todayDateString } from "./status.js";

const REPLY_STAGES = new Set([
  "screening",
  "assessment",
  "interview",
  "offer",
  "accepted",
  "rejected",
]);
const INTERVIEW_STAGES = new Set(["interview", "offer", "accepted"]);
const OFFER_STAGES = new Set(["offer", "accepted"]);

/** Return local Monday..Sunday YYYY-MM-DD bounds for the week containing `now`. */
export function currentWeekBounds(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = d.getDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(d);
  mon.setDate(d.getDate() + diffToMon);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  return {
    start: todayDateString(mon),
    end: todayDateString(sun),
  };
}

function stagesVisited(app) {
  const set = new Set();
  if (app?.status && STAGE_MAP[app.status]) {
    set.add(app.status);
    // For active applications, trust the current stage so correcting a misclick
    // (e.g. Applied -> Offer -> Applied) does not leave phantom Offers/Interviews.
    if (!isClosedStage(app.status)) {
      return set;
    }
  }
  for (const ev of app?._events || app?.events || []) {
    if (ev?.type === "status") {
      if (ev.from && STAGE_MAP[ev.from]) set.add(ev.from);
      if (ev.to && STAGE_MAP[ev.to]) set.add(ev.to);
    }
  }
  return set;
}

/**
 * Compute overview KPIs from applications list.
 * Rates report `pct: null` when applied < 5 (PRD: show counts only under 5 applied).
 */
export function computeOverviewMetrics(applications = [], settings = {}, now = new Date()) {
  const apps = Array.isArray(applications) ? applications : [];
  const weeklyGoal = Math.max(1, Number(settings?.weeklyGoal) || 5);
  const week = currentWeekBounds(now);

  let applied = 0;
  let replied = 0;
  let interviews = 0;
  let offers = 0;
  let rejected = 0;
  let ghosted = 0;
  let thisWeek = 0;

  for (const app of apps) {
    const visited = stagesVisited(app);
    // Saved jobs are NEVER counted as applied, even if an old appliedOn date was present.
    const hasApplied = app.status !== "saved" && Boolean(app.appliedOn);
    if (hasApplied) {
      applied += 1;
      if (app.appliedOn >= week.start && app.appliedOn <= week.end) {
        thisWeek += 1;
      }
      if ([...visited].some((s) => REPLY_STAGES.has(s))) replied += 1;
      if ([...visited].some((s) => INTERVIEW_STAGES.has(s))) interviews += 1;
      if ([...visited].some((s) => OFFER_STAGES.has(s))) offers += 1;
    }
    if (app.status === "rejected") rejected += 1;
    if (app.status === "ghosted") ghosted += 1;
  }

  const enoughSample = applied >= 5;
  const responsePct = enoughSample ? Math.round((replied / applied) * 100) : null;
  const interviewPct = enoughSample ? Math.round((interviews / applied) * 100) : null;
  const offerPct = enoughSample ? Math.round((offers / applied) * 100) : null;
  const weeklyPct = Math.min(100, Math.round((thisWeek / weeklyGoal) * 100));

  return {
    total: apps.length,
    applied,
    replied,
    interviews,
    offers,
    rejected,
    ghosted,
    weeklyGoal,
    thisWeek,
    weeklyPct,
    week,
    enoughSample,
    responseRate: { count: replied, total: applied, pct: responsePct },
    interviewRate: { count: interviews, total: applied, pct: interviewPct },
    offerRate: { count: offers, total: applied, pct: offerPct },
  };
}

/**
 * Compute Insights breakdowns:
 * - byStage: [{ stage, count }] across all stages in pipeline order
 * - weeklyActivity: last 6 weeks (Monday..Sunday) [{ start, end, label, count }]
 * - bySource: [{ source, applied, replied, interviews, pct }]
 * - byResume: [{ label, applied, replied, interviews, pct }] (most recent attached resume per app)
 * - skillGaps: [{ skill, count, totalAnalyzed }] sorted descending
 */
export function computeInsights(applications = [], documents = [], now = new Date()) {
  const apps = Array.isArray(applications) ? applications : [];
  const stageCounts = new Map(STAGES.map((s) => [s.id, 0]));
  const sourceMap = new Map();

  // Keep the most recent attached resume snapshot per application
  const resumeByApp = new Map();
  const sortedDocs = [...(documents || [])]
    .filter((d) => d?.kind === "resume")
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  for (const d of sortedDocs) {
    if (!resumeByApp.has(d.applicationId)) {
      resumeByApp.set(d.applicationId, d.label || "Attached resume");
    }
  }

  // Build last 6 weeks (oldest -> newest) Monday..Sunday buckets
  const thisWeek = currentWeekBounds(now);
  const [wy, wm, wd] = thisWeek.start.split("-").map(Number);
  const weeklyActivity = [];
  for (let i = 5; i >= 0; i -= 1) {
    const mon = new Date(wy, wm - 1, wd - i * 7);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    const start = todayDateString(mon);
    const end = todayDateString(sun);
    const label = mon.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    weeklyActivity.push({ start, end, label, count: 0 });
  }

  const resumeMap = new Map();
  const gapCounts = new Map();
  let totalAnalyzed = 0;

  for (const app of apps) {
    if (app?.status && stageCounts.has(app.status)) {
      stageCounts.set(app.status, stageCounts.get(app.status) + 1);
    }
    const visited = stagesVisited(app);
    const hasApplied = app.status !== "saved" && Boolean(app.appliedOn);
    const gotReply = hasApplied && [...visited].some((s) => REPLY_STAGES.has(s));
    const gotInterview = hasApplied && [...visited].some((s) => INTERVIEW_STAGES.has(s));

    if (hasApplied) {
      for (const bucket of weeklyActivity) {
        if (app.appliedOn >= bucket.start && app.appliedOn <= bucket.end) {
          bucket.count += 1;
          break;
        }
      }

      const src = app.source || "other";
      const sEntry = sourceMap.get(src) || { source: src, applied: 0, replied: 0, interviews: 0 };
      sEntry.applied += 1;
      if (gotReply) sEntry.replied += 1;
      if (gotInterview) sEntry.interviews += 1;
      sourceMap.set(src, sEntry);

      const rLabel = resumeByApp.get(app.id);
      if (rLabel) {
        const rEntry = resumeMap.get(rLabel) || { label: rLabel, applied: 0, replied: 0, interviews: 0 };
        rEntry.applied += 1;
        if (gotReply) rEntry.replied += 1;
        if (gotInterview) rEntry.interviews += 1;
        resumeMap.set(rLabel, rEntry);
      }
    }

    if (Array.isArray(app.match?.missing)) {
      totalAnalyzed += 1;
      const seen = new Set();
      for (const raw of app.match.missing) {
        const skill = String(raw || "").trim();
        const key = skill.toLowerCase();
        if (!skill || seen.has(key)) continue;
        seen.add(key);
        const prev = gapCounts.get(key) || { skill, count: 0 };
        prev.count += 1;
        gapCounts.set(key, prev);
      }
    }
  }

  const byStage = STAGES.map((s) => ({
    stage: s.id,
    label: s.label,
    color: s.color,
    count: stageCounts.get(s.id) || 0,
  }));

  const bySource = [...sourceMap.values()]
    .map((e) => ({ ...e, pct: e.applied >= 5 ? Math.round((e.replied / e.applied) * 100) : null }))
    .sort((a, b) => b.applied - a.applied);

  const byResume = [...resumeMap.values()]
    .map((e) => ({ ...e, pct: e.applied >= 5 ? Math.round((e.replied / e.applied) * 100) : null }))
    .sort((a, b) => b.applied - a.applied);

  const skillGaps = [...gapCounts.values()]
    .map((g) => ({ ...g, totalAnalyzed }))
    .sort((a, b) => b.count - a.count || a.skill.localeCompare(b.skill))
    .slice(0, 12);

  return { byStage, weeklyActivity, bySource, byResume, skillGaps, totalAnalyzed };
}
