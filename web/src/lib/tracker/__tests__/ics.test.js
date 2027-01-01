import { describe, expect, it } from "vitest";
import { buildTaskIcs } from "../ics.js";

describe("ics calendar export", () => {
  it("builds a valid all-day VCALENDAR event with escaped text", () => {
    const ics = buildTaskIcs(
      { id: "t1", title: "Tech interview, round 1", dueAt: "2027-01-15", notes: "Bring notes; ask about team\nPrep SQL" },
      { company: "Acme, Inc.", role: "Backend" },
      new Date("2027-01-01T00:00:00.000Z"),
    );
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270115");
    expect(ics).toContain("DTEND;VALUE=DATE:20270116");
    expect(ics).toContain("SUMMARY:Tech interview\\, round 1 — Acme\\, Inc. (Backend)");
    expect(ics).toContain("DESCRIPTION:Bring notes\\; ask about team\\nPrep SQL");
    expect(ics).toContain("END:VEVENT");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("builds a timed UTC event when dueAt includes a time", () => {
    const ics = buildTaskIcs(
      { id: "t2", title: "Screen", dueAt: "2027-01-15T14:30:00.000Z" },
      { company: "Beta", role: "SWE" },
      new Date("2027-01-01T00:00:00.000Z"),
    );
    expect(ics).toContain("DTSTART:20270115T143000Z");
    expect(ics).toContain("DTEND:20270115T153000Z");
  });
});
