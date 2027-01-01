/**
 * Pure Today dashboard calculations (time-zone-safe local calendar dates).
 * No React, no storage imports.
 */

import { todayDateString } from "./status.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function parseLocalDate(str) {
  if (!str) return null;
  const raw = String(str);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) return null;
  return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

/** Extract local YYYY-MM-DD from either a date-only string or an ISO timestamp. */
export function localDateOf(dueAt) {
  const dt = parseLocalDate(dueAt);
  return dt ? todayDateString(dt) : "";
}

function addDays(dateStr, days) {
  const dt = parseLocalDate(dateStr);
  if (!dt) return null;
  dt.setDate(dt.getDate() + days);
  return todayDateString(dt);
}

function daysBetween(olderIsoOrDate, nowDate) {
  if (!olderIsoOrDate) return 0;
  const older = String(olderIsoOrDate).length <= 10
    ? parseLocalDate(olderIsoOrDate)
    : new Date(olderIsoOrDate);
  if (!older || Number.isNaN(older.getTime())) return 0;
  const startToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  const startOlder = new Date(older.getFullYear(), older.getMonth(), older.getDate());
  return Math.floor((startToday.getTime() - startOlder.getTime()) / DAY_MS);
}

/**
 * Compute Today view buckets:
 * - overdueTasks: open tasks whose due date is before today
 * - dueTodayTasks: open tasks due today
 * - upcomingInterviews: open interview/assessment tasks due in the next 7 days (tomorrow..+7d)
 * - upcomingDeadlines: active applications with deadline in today..+7d
 * - quietApps: Applied/Screening apps with no activity for >= quietDays (never auto-changed!)
 */
export function computeToday(applications = [], settings = {}, now = new Date()) {
  const today = todayDateString(now);
  const in7Days = addDays(today, 7);
  const quietDays = Math.max(1, Number(settings?.quietDays) || 21);

  const overdueTasks = [];
  const dueTodayTasks = [];
  const upcomingInterviews = [];
  const upcomingDeadlines = [];
  const quietApps = [];

  for (const app of applications || []) {
    const tasks = app._openTasks || [];
    for (const task of tasks) {
      if (task.doneAt || !task.dueAt) continue;
      const dueDate = localDateOf(task.dueAt);
      if (!dueDate) continue;
      const item = { task, application: app, dueDate };
      if (dueDate < today) {
        overdueTasks.push(item);
      } else if (dueDate === today) {
        dueTodayTasks.push(item);
      } else if (
        dueDate <= in7Days &&
        (task.kind === "interview" || task.kind === "assessment" || task.kind === "call")
      ) {
        upcomingInterviews.push(item);
      }
    }

    if (
      app.deadline &&
      app.status !== "accepted" &&
      app.status !== "rejected" &&
      app.status !== "withdrawn" &&
      app.status !== "ghosted" &&
      app.deadline >= today &&
      app.deadline <= in7Days
    ) {
      upcomingDeadlines.push({ application: app, dueDate: app.deadline });
    }

    if (app.status === "applied" || app.status === "screening") {
      const latestEventAt = (app._events || []).reduce(
        (max, ev) => (ev?.at && ev.at > max ? ev.at : max),
        "",
      );
      const lastActivity = latestEventAt || app.updatedAt || app.appliedOn || app.savedAt;
      const age = daysBetween(lastActivity, now);
      if (age >= quietDays) {
        quietApps.push({ application: app, daysQuiet: age });
      }
    }
  }

  const byDue = (a, b) => (a.dueDate || "").localeCompare(b.dueDate || "") || (a.task?.dueAt || "").localeCompare(b.task?.dueAt || "");
  overdueTasks.sort(byDue);
  dueTodayTasks.sort(byDue);
  upcomingInterviews.sort(byDue);
  upcomingDeadlines.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  quietApps.sort((a, b) => b.daysQuiet - a.daysQuiet);

  return {
    today,
    in7Days,
    quietDays,
    overdueTasks,
    dueTodayTasks,
    upcomingInterviews,
    upcomingDeadlines,
    quietApps,
  };
}
