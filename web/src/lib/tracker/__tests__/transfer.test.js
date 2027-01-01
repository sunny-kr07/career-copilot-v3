import { describe, expect, it } from "vitest";
import { applicationsToCsv, buildJsonBackup, csvCell, mergeRecordsById, validateBackup } from "../transfer.js";

describe("transfer (JSON/CSV export & import)", () => {
  it("validates a complete backup and sanitizes non-http URLs", () => {
    const backup = buildJsonBackup({
      applications: [
        {
          id: "a1",
          company: "Acme",
          role: "Engineer",
          status: "applied",
          url: "javascript:alert(1)",
          appliedOn: "2027-01-01",
          deadline: null,
          updatedAt: "2027-01-01T10:00:00.000Z",
        },
      ],
      events: [{ id: "e1", applicationId: "a1", type: "status", from: "saved", to: "applied", at: "2027-01-01T10:00:00.000Z" }],
      tasks: [],
      documents: [{ id: "d1", applicationId: "a1", kind: "other", label: "Assignment", text: "Task notes" }],
    });
    const res = validateBackup(JSON.stringify(backup));
    expect(res.ok).toBe(true);
    expect(res.data.applications[0].url).toBe("");
    expect(res.data.documents[0].kind).toBe("other");
  });

  it("rejects invalid JSON or wrong schemaVersion", () => {
    expect(validateBackup("{not-json").ok).toBe(false);
    expect(validateBackup({ schemaVersion: 99, applications: [], events: [], tasks: [], documents: [] }).ok).toBe(false);
    expect(validateBackup({ schemaVersion: 1, applications: [{ id: "x" }], events: [], tasks: [], documents: [] }).ok).toBe(false);
  });

  it("merges by ID with newer updatedAt winning", () => {
    const existing = [
      { id: "1", company: "Old", updatedAt: "2027-01-01T08:00:00Z" },
      { id: "2", company: "KeepNewer", updatedAt: "2027-01-02T08:00:00Z" },
    ];
    const incoming = [
      { id: "1", company: "Newer", updatedAt: "2027-01-01T12:00:00Z" },
      { id: "2", company: "Older", updatedAt: "2027-01-01T08:00:00Z" },
      { id: "3", company: "BrandNew", updatedAt: "2027-01-01T09:00:00Z" },
    ];
    const { toWrite, counts } = mergeRecordsById(existing, incoming, { useUpdatedAt: true });
    expect(counts).toEqual({ added: 1, updated: 1, skipped: 1 });
    expect(toWrite.map((x) => x.id).sort()).toEqual(["1", "3"]);
  });

  it("prefixes formula-injection characters in CSV cells", () => {
    expect(csvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(csvCell("+123")).toBe("'+123");
    expect(csvCell("-cmd")).toBe("'-cmd");
    expect(csvCell("@calc")).toBe("'@calc");
    expect(csvCell('Acme, "Inc"')).toBe('"Acme, ""Inc"""');

    const csv = applicationsToCsv([{ company: "=HACK", role: "Dev", status: "saved", url: "https://example.com" }]);
    expect(csv).toContain("'=HACK,Dev,Saved");
  });
});
