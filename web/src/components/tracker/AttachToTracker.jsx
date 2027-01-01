import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BriefcaseBusiness, Check } from "lucide-react";
import * as repo from "../../lib/tracker/repo";
import { Button } from "../ui/Button";

/**
 * Compact reusable "Attach to application" picker for Tailor and Cover Letter pages.
 * Loads tracked applications lazily when opened; never reads IndexedDB otherwise.
 */
export function AttachToTracker({ buildDocument, buttonLabel = "Attach to application" }) {
  const [open, setOpen] = useState(false);
  const [apps, setApps] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedAppId, setSavedAppId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    repo.listApplications()
      .then((list) => {
        if (!active) return;
        setApps(list);
        if (list.length > 0) setSelectedId((prev) => prev || list[0].id);
      })
      .catch((err) => {
        if (active) setError(err?.message || "Could not load tracked applications.");
      });
    return () => { active = false; };
  }, [open]);

  const attach = async () => {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      const payload = buildDocument();
      await repo.addDocument({ ...payload, applicationId: selectedId });
      setSavedAppId(selectedId);
      setOpen(false);
    } catch (err) {
      setError(err?.message || "Could not attach document.");
    } finally {
      setBusy(false);
    }
  };

  if (savedAppId && !open) {
    return (
      <div className="inline-flex flex-wrap items-center gap-2 text-xs text-espresso">
        <span className="inline-flex items-center gap-1 font-medium text-sage">
          <Check className="size-3.5" aria-hidden />
          Attached to tracker
        </span>
        <Link to={`/app/tracker/all?a=${encodeURIComponent(savedAppId)}`} className="font-semibold underline">
          View
        </Link>
        <button type="button" onClick={() => setOpen(true)} className="text-mocha hover:text-espresso">
          Attach to another
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {!open ? (
        <Button size="sm" variant="glass" icon={BriefcaseBusiness} onClick={() => setOpen(true)}>
          {buttonLabel}
        </Button>
      ) : (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/80 bg-white/75 p-2.5">
          {apps.length === 0 ? (
            <span className="text-xs text-mocha">
              No tracked applications yet.{" "}
              <Link to="/app/tracker/all" className="font-semibold text-espresso underline">
                Add one in Job tracker
              </Link>
            </span>
          ) : (
            <>
              <select
                aria-label="Choose application"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="field min-w-[200px] flex-1 rounded-xl px-3 py-1.5 text-xs text-espresso outline-none"
              >
                {apps.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.company} — {a.role}
                  </option>
                ))}
              </select>
              <Button size="sm" loading={busy} onClick={attach}>
                Attach snapshot
              </Button>
            </>
          )}
          <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-clay">{error}</p>}
    </div>
  );
}
