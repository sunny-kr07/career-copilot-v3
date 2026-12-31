import { useState } from "react";
import { Bookmark, Check, FolderOpen, Pencil, Trash2, X } from "lucide-react";
import { deleteVersion, listVersions, renameVersion, saveVersion } from "../../lib/versions";
import { Button } from "../ui/Button";
import { GlassCard } from "../ui/GlassCard";

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function SavedVersions({ defaultName, snapshot, onLoad, onClose }) {
  const [versions, setVersions] = useState(() => listVersions());
  const [newName, setNewName] = useState(defaultName || "");
  const [editingId, setEditingId] = useState(null);
  const [draftName, setDraftName] = useState("");
  const [notice, setNotice] = useState(null);

  const handleSave = () => {
    const label = newName.trim() || defaultName || "Tailored version";
    const res = saveVersion(label, snapshot);
    if (!res.ok) {
      setNotice("Could not save in this browser (storage may be full or blocked).");
      return;
    }
    setVersions(res.versions);
    setNewName("");
    setNotice(`Saved "${label}" in this browser.`);
  };

  const handleRename = (id) => {
    const clean = draftName.trim();
    if (!clean) return;
    setVersions(renameVersion(id, clean));
    setEditingId(null);
    setDraftName("");
  };

  const handleDelete = (id, name) => {
    setVersions(deleteVersion(id));
    setNotice(`Deleted "${name}".`);
  };

  return (
    <GlassCard strong padded="md" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-espresso">
            <Bookmark className="size-4 text-gold" aria-hidden />
            Saved versions
          </h2>
          <p className="mt-0.5 text-xs text-mocha">
            Stored only in this browser (localStorage). Zero resume data is stored on our server.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-medium text-mocha hover:text-espresso"
        >
          Close
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          aria-label="Version name"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleSave(); } }}
          placeholder={defaultName || "e.g. Acme Backend — Dec 2026"}
          className="min-w-[200px] flex-1 rounded-xl bg-ivory/70 px-3 py-1.5 text-[13px] text-espresso outline-none ring-1 ring-inset ring-sand/70 placeholder:text-taupe/70 focus:bg-white focus:ring-champagne"
        />
        <Button size="sm" icon={Bookmark} onClick={handleSave}>
          Save current
        </Button>
      </div>

      {notice && (
        <p role="status" className="text-xs text-mocha">
          {notice}
        </p>
      )}

      {versions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-sand/80 bg-white/40 px-4 py-5 text-center text-xs text-mocha">
          No saved versions yet. Save a snapshot to compare or switch between tailored resumes later.
        </p>
      ) : (
        <ul className="space-y-2">
          {versions.map((v) => {
            const isEditing = editingId === v.id;
            return (
              <li
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white/70 px-3 py-2 ring-1 ring-inset ring-sand/55"
              >
                {isEditing ? (
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    <input
                      autoFocus
                      aria-label="Rename version"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleRename(v.id);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="min-w-0 flex-1 rounded-lg bg-white px-2.5 py-1 text-[13px] text-espresso outline-none ring-1 ring-inset ring-champagne"
                    />
                    <button
                      type="button"
                      aria-label="Save name"
                      onClick={() => handleRename(v.id)}
                      className="rounded-lg p-1.5 text-sage hover:bg-sage/10"
                    >
                      <Check className="size-3.5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel rename"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg p-1.5 text-mocha hover:bg-sand/40"
                    >
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-espresso">{v.name}</p>
                      <p className="text-[11px] text-taupe">
                        {formatDate(v.updatedAt)}
                        {v.data?.design?.id ? ` · ${v.data.design.id}` : ""}
                        {v.data?.doc?.sections?.length ? ` · ${v.data.doc.sections.length} sections` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        size="sm"
                        variant="glass"
                        icon={FolderOpen}
                        onClick={() => {
                          onLoad(v.data);
                          setNotice(`Loaded "${v.name}".`);
                        }}
                      >
                        Load
                      </Button>
                      <button
                        type="button"
                        aria-label={`Rename ${v.name}`}
                        title="Rename"
                        onClick={() => {
                          setEditingId(v.id);
                          setDraftName(v.name);
                        }}
                        className="rounded-lg p-1.5 text-taupe hover:bg-sand/45 hover:text-espresso"
                      >
                        <Pencil className="size-3.5" aria-hidden />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${v.name}`}
                        title="Delete"
                        onClick={() => handleDelete(v.id, v.name)}
                        className="rounded-lg p-1.5 text-taupe hover:bg-clay/10 hover:text-clay"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </GlassCard>
  );
}
