import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { DB_NAME, resetTrackerDbConnection } from "../db.js";
import * as repo from "../repo.js";

function deleteDb() {
  return new Promise((resolve) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

beforeEach(async () => {
  await resetTrackerDbConnection();
  await deleteDb();
});

describe("tracker repository (IndexedDB)", () => {
  it("creates an application with only company and role and persists it", async () => {
    const { application, duplicates } = await repo.createApplication({ company: "Acme", role: "Backend Engineer" });
    expect(duplicates).toEqual([]);
    expect(application.status).toBe("saved");
    expect(application.appliedOn).toBeNull();

    const list = await repo.listApplications();
    expect(list).toHaveLength(1);
    expect(list[0].company).toBe("Acme");

    const detail = await repo.getApplication(application.id);
    expect(detail.events).toHaveLength(1);
    expect(detail.events[0].to).toBe("saved");
  });

  it("updates status and records event atomically with exact undo", async () => {
    const { application } = await repo.createApplication({ company: "Beta", role: "SWE" });
    const { application: moved, undo } = await repo.changeStatus(application.id, "applied", "2027-01-01T10:00:00.000Z");

    expect(moved.status).toBe("applied");
    expect(moved.appliedOn).toBe("2027-01-01");
    let detail = await repo.getApplication(application.id);
    expect(detail.events).toHaveLength(2);

    await undo();
    detail = await repo.getApplication(application.id);
    expect(detail.status).toBe("saved");
    expect(detail.appliedOn).toBeNull();
    expect(detail.events).toHaveLength(1);
  });

  it("clears appliedOn when moved back to saved and restores it on undo", async () => {
    const { application } = await repo.createApplication({ company: "Kappa", role: "Dev" });
    const { application: applied } = await repo.changeStatus(application.id, "applied", "2027-01-01T10:00:00.000Z");
    expect(applied.appliedOn).toBe("2027-01-01");

    const { application: backToSaved, undo } = await repo.changeStatus(application.id, "saved", "2027-01-01T10:05:00.000Z");
    expect(backToSaved.status).toBe("saved");
    expect(backToSaved.appliedOn).toBeNull();

    await undo();
    const restored = await repo.getApplication(application.id);
    expect(restored.status).toBe("applied");
    expect(restored.appliedOn).toBe("2027-01-01");
  });

  it("deletes application and related records with undo restoring everything", async () => {
    const { application } = await repo.createApplication({ company: "Gamma", role: "Analyst" });
    await repo.addEvent({ applicationId: application.id, type: "note", text: "Spoke with recruiter" });
    await repo.addDocument({ applicationId: application.id, kind: "jd", label: "JD", text: "Role details" });
    await repo.saveTask({ applicationId: application.id, kind: "followup", title: "Follow up", dueAt: "2027-01-05" });

    const { undo } = await repo.deleteApplication(application.id);
    expect(await repo.listApplications()).toHaveLength(0);
    expect(await repo.getApplication(application.id)).toBeNull();

    await undo();
    const restored = await repo.getApplication(application.id);
    expect(restored.company).toBe("Gamma");
    expect(restored.events).toHaveLength(2);
    expect(restored.documents).toHaveLength(1);
    expect(restored.tasks).toHaveLength(1);
  });

  it("exports JSON and restores into an empty database; rejects invalid import without partial write", async () => {
    const { application } = await repo.createApplication({ company: "Delta", role: "ML Engineer", url: "https://delta.io/job?id=7" });
    await repo.changeStatus(application.id, "interview", "2027-01-02T09:00:00.000Z");
    await repo.addDocument({ applicationId: application.id, kind: "jd", label: "JD", text: "ML role" });

    const backup = await repo.exportAll();

    await resetTrackerDbConnection();
    await deleteDb();

    await expect(repo.importAll("{bad json")).rejects.toThrow(/Invalid JSON/i);
    expect(await repo.listApplications()).toHaveLength(0);

    const summary = await repo.importAll(backup);
    expect(summary.added).toBe(1);
    const restored = await repo.getApplication(application.id);
    expect(restored.status).toBe("interview");
    expect(restored.documents).toHaveLength(1);
    expect(restored.events.length).toBeGreaterThanOrEqual(2);
  });

  it("flags duplicates unless allowDuplicate is true", async () => {
    await repo.createApplication({ company: "Echo", role: "Dev", url: "https://echo.dev/jobs/1?utm_source=x" });
    const blocked = await repo.createApplication({ company: "Echo", role: "Dev", url: "https://echo.dev/jobs/1?ref=y" });
    expect(blocked.application).toBeNull();
    expect(blocked.duplicates).toHaveLength(1);

    const forced = await repo.createApplication(
      { company: "Echo", role: "Dev", url: "https://echo.dev/jobs/1" },
      { allowDuplicate: true },
    );
    expect(forced.application).not.toBeNull();
    expect(await repo.listApplications()).toHaveLength(2);
  });

  it("supports adding and deleting other documents cleanly", async () => {
    const { application } = await repo.createApplication({ company: "Zeta", role: "SWE" });
    const doc = await repo.addDocument({
      applicationId: application.id,
      kind: "other",
      label: "Take-home prompt",
      text: "Build a rate limiter",
    });
    expect((await repo.getApplication(application.id)).documents).toHaveLength(1);
    await repo.deleteDocument(doc.id);
    expect((await repo.getApplication(application.id)).documents).toHaveLength(0);
  });
});
