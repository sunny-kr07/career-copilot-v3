import { useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Download, Trash2, Upload } from "lucide-react";
import { saveBlob } from "../../../lib/api";
import { applicationsToCsv } from "../../../lib/tracker/transfer";

export default function Settings() {
  const { tracker, notify } = useOutletContext();
  const [importStatus, setImportStatus] = useState(null);
  const [importError, setImportError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fileRef = useRef(null);

  const handleExportJson = async () => {
    const backup = await tracker.exportAll();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const day = new Date().toISOString().slice(0, 10);
    saveBlob(blob, `job-tracker-backup-${day}.json`);
    notify?.("Backup exported.");
  };

  const handleExportCsv = () => {
    const csv = applicationsToCsv(tracker.applications);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const day = new Date().toISOString().slice(0, 10);
    saveBlob(blob, `job-tracker-${day}.csv`);
    notify?.("CSV exported.");
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportError(null);
    setImportStatus(null);
    try {
      const text = await file.text();
      const summary = await tracker.importAll(text);
      setImportStatus(
        `Imported: ${summary.added} new, ${summary.updated} updated, ${summary.skipped} skipped.`,
      );
      notify?.("Backup imported.");
    } catch (err) {
      setImportError(err?.message || "Import failed. Nothing was changed.");
    }
  };

  const handleDeleteAll = async () => {
    await tracker.clearAll();
    setConfirmDelete(false);
    setImportStatus(null);
    notify?.("All tracker data deleted from this browser.");
  };

  return (
    <div className="max-w-2xl space-y-5">
      <section className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#2B241D]">Goals & preferences</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="tracker-weekly-goal" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
              Weekly application goal
            </label>
            <input
              id="tracker-weekly-goal"
              type="number"
              min={1}
              max={100}
              value={tracker.settings?.weeklyGoal ?? 5}
              onChange={(e) => {
                const n = Math.max(1, Math.min(100, Number(e.target.value) || 1));
                tracker.saveSettings({ weeklyGoal: n });
              }}
              className="min-h-[40px] w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-3 text-[14px] tabular-nums text-[#2B241D] outline-none focus:border-[#2B241D]"
            />
          </div>
          <div>
            <label htmlFor="tracker-quiet-days" className="mb-1 block text-[13px] font-medium text-[#2B241D]">
              Quiet threshold (days)
            </label>
            <input
              id="tracker-quiet-days"
              type="number"
              min={1}
              max={180}
              value={tracker.settings?.quietDays ?? 21}
              onChange={(e) => {
                const n = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                tracker.saveSettings({ quietDays: n });
              }}
              className="min-h-[40px] w-full rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-3 text-[14px] tabular-nums text-[#2B241D] outline-none focus:border-[#2B241D]"
            />
          </div>
        </div>
      </section>

      <section className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#2B241D]">Backup & export</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-[#6B5A49]">
          Your tracker lives only in this browser (IndexedDB). Clearing browser site data or Safari inactivity may erase it, so export a JSON backup regularly.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[10px] bg-[#2B241D] px-4 text-[14px] font-medium text-[#FBF8F3] hover:bg-[#3d332a]"
          >
            <Download className="size-4" aria-hidden="true" />
            Export backup (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-4 text-[14px] font-medium text-[#2B241D] hover:bg-[#F3EEE6]"
          >
            <Upload className="size-4" aria-hidden="true" />
            Import backup (JSON)
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="sr-only"
            aria-label="Import JSON backup file"
          />

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-4 text-[14px] font-medium text-[#2B241D] hover:bg-[#F3EEE6]"
          >
            <Download className="size-4" aria-hidden="true" />
            Export CSV
          </button>
        </div>

        {importStatus && (
          <p role="status" className="mt-3 rounded-[10px] bg-[#3D6E48]/10 px-3 py-2 text-[13px] text-[#2B241D]">
            {importStatus}
          </p>
        )}
        {importError && (
          <p role="alert" className="mt-3 rounded-[10px] bg-[#A14A3D]/10 px-3 py-2 text-[13px] text-[#A14A3D]">
            {importError}
          </p>
        )}

        {tracker.settings?.lastExportAt && (
          <p className="mt-3 text-[12px] tabular-nums text-[#6B5A49]">
            Last backup: {new Date(tracker.settings.lastExportAt).toLocaleString()}
          </p>
        )}
      </section>

      <section className="rounded-[14px] border border-[#A14A3D]/25 bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#2B241D]">Delete tracker data</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-[#6B5A49]">
          This permanently deletes all applications, history, notes, tasks, and saved documents from this browser. It is separate from <strong>Clear session</strong>.
        </p>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-[10px] border border-[#A14A3D]/35 px-4 text-[14px] font-medium text-[#A14A3D] hover:bg-[#A14A3D]/10"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete tracker data
          </button>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleDeleteAll}
              className="min-h-[42px] rounded-[10px] bg-[#A14A3D] px-4 text-[14px] font-medium text-white hover:bg-[#8c3f33]"
            >
              Confirm permanent delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="min-h-[42px] rounded-[10px] px-4 text-[14px] font-medium text-[#6B5A49] hover:bg-[#F3EEE6]"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
