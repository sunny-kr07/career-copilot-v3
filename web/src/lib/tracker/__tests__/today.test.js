import { describe, expect, it } from "vitest";
import { computeToday, localDateOf } from "../today.js";

describe("today dashboard logic", () => {
  it("buckets overdue, due today, upcoming interviews/deadlines, and quiet apps", () => {
    const now = new Date(2027, 0, 10); // 2027-01-10
    const apps = [
      {
        id: "a1",
        company: "Acme",
        role: "Backend",
        status: "applied",
        appliedOn: "2026-12-10",
        deadline: "2027-01-12",
        updatedAt: "2026-12-15T10:00:00Z",
        _events: [{ type: "status", to: "applied", at: "2026-12-15T10:00:00Z" }],
        _openTasks: [
          { id: "t1", kind: "followup", title: "Send bump", dueAt: "2027-01-08", doneAt: null },
          { id: "t2", kind: "call", title: "Recruiter call", dueAt: "2027-01-10", doneAt: null },
          { id: "t3", kind: "interview", title: "Tech screen", dueAt: "2027-01-14", doneAt: null },
          { id: "t4", kind: "interview", title: "Far future", dueAt: "2027-01-25", doneAt: null },
        ],
      },
      {
        id: "a2",
        company: "Beta",
        role: "SWE",
        status: "saved",
        appliedOn: null,
        deadline: null,
        updatedAt: "2026-11-01T10:00:00Z",
        _events: [],
        _openTasks: [],
      },
    ];

    const res = computeToday(apps, { quietDays: 21 }, now);
    expect(res.overdueTasks.map((x) => x.task.id)).toEqual(["t1"]);
    expect(res.dueTodayTasks.map((x) => x.task.id)).toEqual(["t2"]);
    expect(res.upcomingInterviews.map((x) => x.task.id)).toEqual(["t3"]);
    expect(res.upcomingDeadlines.map((x) => x.application.id)).toEqual(["a1"]);
    expect(res.quietApps.map((x) => x.application.id)).toEqual(["a1"]); // Saved never marked quiet
    expect(res.quietApps[0].daysQuiet).toBeGreaterThanOrEqual(21);
  });

  it("extracts local YYYY-MM-DD for both date-only strings and ISO timestamps", () => {
    expect(localDateOf("2027-01-10")).toBe("2027-01-10");
    // Construct a local time and convert to ISO; localDateOf must round-trip to the same local date
    const localDt = new Date(2027, 0, 10, 0, 30, 0);
    expect(localDateOf(localDt.toISOString())).toBe("2027-01-10");
  });
});
