import { describe, expect, it } from "vitest";
import { computeInsights, computeOverviewMetrics, currentWeekBounds } from "../metrics.js";

describe("tracker overview metrics", () => {
  it("computes Monday-Sunday week bounds for local date", () => {
    // 2027-01-01 is Friday
    const bounds = currentWeekBounds(new Date(2027, 0, 1));
    expect(bounds).toEqual({ start: "2026-12-28", end: "2027-01-03" });
  });

  it("shows counts only (pct = null) when fewer than 5 applied", () => {
    const apps = [
      { id: "1", status: "saved", appliedOn: null, _events: [] },
      { id: "2", status: "applied", appliedOn: "2027-01-01", _events: [{ type: "status", from: "saved", to: "applied" }] },
      {
        id: "3",
        status: "rejected",
        appliedOn: "2026-12-30",
        _events: [
          { type: "status", from: "applied", to: "interview" },
          { type: "status", from: "interview", to: "rejected" },
        ],
      },
    ];
    const m = computeOverviewMetrics(apps, { weeklyGoal: 5 }, new Date(2027, 0, 1));
    expect(m.total).toBe(3);
    expect(m.applied).toBe(2);
    expect(m.thisWeek).toBe(2);
    expect(m.replied).toBe(1);
    expect(m.interviews).toBe(1); // rejected after interview still counts as reaching interview
    expect(m.rejected).toBe(1);
    expect(m.enoughSample).toBe(false);
    expect(m.responseRate.pct).toBeNull();
    expect(m.interviewRate.pct).toBeNull();
  });

  it("computes percentages when 5 or more are applied", () => {
    const apps = [
      { id: "1", status: "applied", appliedOn: "2027-01-01", _events: [] },
      { id: "2", status: "ghosted", appliedOn: "2026-12-10", _events: [] },
      { id: "3", status: "screening", appliedOn: "2026-12-29", _events: [] },
      { id: "4", status: "interview", appliedOn: "2026-12-28", _events: [] },
      { id: "5", status: "offer", appliedOn: "2026-12-20", _events: [] },
    ];
    const m = computeOverviewMetrics(apps, { weeklyGoal: 5 }, new Date(2027, 0, 1));
    expect(m.enoughSample).toBe(true);
    expect(m.responseRate.pct).toBe(60); // 3 of 5
    expect(m.interviewRate.pct).toBe(40); // 2 of 5
    expect(m.offerRate.pct).toBe(20); // 1 of 5
    expect(m.ghosted).toBe(1);
  });

  it("does not count phantom Offer or Interview after correcting a misclick to Applied", () => {
    const apps = [
      {
        id: "1",
        status: "applied",
        appliedOn: "2027-01-01",
        _events: [
          { type: "status", from: "", to: "saved" },
          { type: "status", from: "saved", to: "offer" },
          { type: "status", from: "offer", to: "applied" },
        ],
      },
    ];
    const m = computeOverviewMetrics(apps, { weeklyGoal: 5 }, new Date(2027, 0, 1));
    expect(m.applied).toBe(1);
    expect(m.replied).toBe(0);
    expect(m.interviews).toBe(0);
    expect(m.offers).toBe(0);
  });

  it("never counts a saved application as applied even with a stale appliedOn date", () => {
    const apps = [{ id: "1", status: "saved", appliedOn: "2027-01-01", _events: [] }];
    const m = computeOverviewMetrics(apps, { weeklyGoal: 5 }, new Date(2027, 0, 1));
    expect(m.total).toBe(1);
    expect(m.applied).toBe(0);
    expect(m.thisWeek).toBe(0);
  });

  it("computes source performance, resume breakdown, and cross-job skill gaps", () => {
    const apps = [
      { id: "1", status: "interview", source: "linkedin", appliedOn: "2027-01-01", match: { missing: ["Docker", "Kubernetes"] }, _events: [] },
      { id: "2", status: "applied", source: "linkedin", appliedOn: "2027-01-01", match: { missing: ["Docker"] }, _events: [] },
      { id: "3", status: "saved", source: "referral", appliedOn: null, match: { missing: ["docker", "AWS"] }, _events: [] },
    ];
    const docs = [
      { id: "d0", applicationId: "1", kind: "resume", label: "Old v1", createdAt: "2026-12-20T00:00:00Z" },
      { id: "d1", applicationId: "1", kind: "resume", label: "Backend v2", createdAt: "2027-01-01T00:00:00Z" },
      { id: "d2", applicationId: "2", kind: "resume", label: "Backend v2", createdAt: "2027-01-01T00:00:00Z" },
    ];
    const ins = computeInsights(apps, docs, new Date(2027, 0, 1));
    expect(ins.bySource).toHaveLength(1);
    expect(ins.bySource[0]).toMatchObject({ source: "linkedin", applied: 2, replied: 1, interviews: 1, pct: null });
    // Most recent attached resume wins ("Backend v2", not "Old v1")
    expect(ins.byResume).toHaveLength(1);
    expect(ins.byResume[0]).toMatchObject({ label: "Backend v2", applied: 2, replied: 1, interviews: 1 });
    expect(ins.totalAnalyzed).toBe(3);
    expect(ins.skillGaps[0]).toMatchObject({ skill: "Docker", count: 3, totalAnalyzed: 3 });
    expect(ins.byStage.find((s) => s.stage === "interview")?.count).toBe(1);
    expect(ins.byStage.find((s) => s.stage === "saved")?.count).toBe(1);
    expect(ins.weeklyActivity).toHaveLength(6);
    expect(ins.weeklyActivity[5].count).toBe(2); // current week contains 2027-01-01
  });
});
