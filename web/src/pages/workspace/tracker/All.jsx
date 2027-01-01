import { useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Search, X } from "lucide-react";
import { ApplicationList } from "../../../components/tracker/ApplicationList";
import { EmptyState } from "../../../components/tracker/EmptyState";
import { OverviewPanel } from "../../../components/tracker/OverviewPanel";
import { PRIORITIES, SOURCES, STAGES } from "../../../lib/tracker/status";

const SORTS = [
  { id: "updated", label: "Recently updated" },
  { id: "applied_desc", label: "Applied date (newest)" },
  { id: "company_asc", label: "Company (A–Z)" },
  { id: "priority", label: "Priority (high first)" },
];

const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

export default function All() {
  const { tracker, selectedId, openApplication, openAdd, onChangeStatus } = useOutletContext();
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [sortBy, setSortBy] = useState("updated");
  const searchRef = useRef(null);

  // `/` shortcut focuses search (when not already typing)
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (tracker.applications || []).filter((app) => {
      if (stageFilter === "__applied__") {
        if (app.status === "saved" || !app.appliedOn) return false;
      } else if (stageFilter === "__interviews__") {
        const interviewSet = new Set(["interview", "offer", "accepted"]);
        const hasReached =
          app.status !== "saved" &&
          Boolean(app.appliedOn) &&
          (interviewSet.has(app.status) ||
            (app.status === "rejected" &&
              (app._events || []).some((e) => e?.type === "status" && (interviewSet.has(e.from) || interviewSet.has(e.to)))));
        if (!hasReached) return false;
      } else if (stageFilter === "__offers__") {
        const offerSet = new Set(["offer", "accepted"]);
        const hasOffer =
          app.status !== "saved" &&
          Boolean(app.appliedOn) &&
          (offerSet.has(app.status) ||
            (app.status === "rejected" &&
              (app._events || []).some((e) => e?.type === "status" && (offerSet.has(e.from) || offerSet.has(e.to)))));
        if (!hasOffer) return false;
      } else if (stageFilter && app.status !== stageFilter) {
        return false;
      }
      if (sourceFilter && app.source !== sourceFilter) return false;
      if (priorityFilter && app.priority !== priorityFilter) return false;
      if (q) {
        const hay = `${app.company} ${app.role} ${app.notes || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "applied_desc") {
      sorted.sort((a, b) => (b.appliedOn || "").localeCompare(a.appliedOn || ""));
    } else if (sortBy === "company_asc") {
      sorted.sort((a, b) => (a.company || "").localeCompare(b.company || ""));
    } else if (sortBy === "priority") {
      sorted.sort((a, b) => (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3));
    } else {
      sorted.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
    }
    return sorted;
  }, [tracker.applications, query, stageFilter, sourceFilter, priorityFilter, sortBy]);

  const hasFilters = Boolean(query.trim() || stageFilter || sourceFilter || priorityFilter);

  const clearFilters = () => {
    setQuery("");
    setStageFilter("");
    setSourceFilter("");
    setPriorityFilter("");
  };

  if (tracker.loading) {
    return <p className="py-12 text-center text-[14px] text-[#6B5A49]">Loading applications…</p>;
  }

  if (tracker.applications.length === 0) {
    return (
      <EmptyState
        title="Keep every application in one place."
        description="Track where each role stands, log notes, and export a backup anytime. Everything stays in this browser."
      >
        <button
          type="button"
          onClick={openAdd}
          className="min-h-[42px] rounded-[10px] bg-[#2B241D] px-4 text-[14px] font-medium text-[#FBF8F3] hover:bg-[#3d332a]"
        >
          Add application
        </button>
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      <OverviewPanel
        applications={tracker.applications}
        settings={tracker.settings}
        activeFilter={stageFilter}
        onFilterStage={(stage) => setStageFilter(stage)}
      />

      {/* Search, filters, sort */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6B5A49]" aria-hidden="true" />
          <input
            ref={searchRef}
            type="search"
            aria-label="Search applications"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company, role, or notes… (/)"
            className="min-h-[40px] w-full rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-white pl-9 pr-8 text-[14px] text-[#2B241D] outline-none placeholder:text-[#6B5A49]/65 focus:border-[#2B241D]"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#6B5A49] hover:text-[#2B241D]"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by stage"
          value={stageFilter.startsWith("__") ? "" : stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="min-h-[40px] rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-white px-2.5 text-[13px] text-[#2B241D] outline-none focus:border-[#2B241D]"
        >
          <option value="">All stages</option>
          {STAGES.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>

        <select
          aria-label="Filter by source"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="min-h-[40px] rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-white px-2.5 text-[13px] text-[#2B241D] outline-none focus:border-[#2B241D]"
        >
          <option value="">All sources</option>
          {SOURCES.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="min-h-[40px] rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-white px-2.5 text-[13px] text-[#2B241D] outline-none focus:border-[#2B241D]"
        >
          <option value="">All priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>

        <select
          aria-label="Sort applications"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="min-h-[40px] rounded-[10px] border border-[rgb(43_36_29/0.12)] bg-white px-2.5 text-[13px] text-[#2B241D] outline-none focus:border-[#2B241D]"
        >
          {SORTS.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between text-[13px] text-[#6B5A49]">
        <span className="tabular-nums">
          {filtered.length} {filtered.length === 1 ? "application" : "applications"}
          {hasFilters ? ` of ${tracker.applications.length}` : ""}
        </span>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="font-medium text-[#2B241D] hover:underline">
            Clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={query.trim() ? `No applications match “${query.trim()}”.` : "No applications match these filters."}
        >
          <button
            type="button"
            onClick={clearFilters}
            className="min-h-[40px] rounded-[10px] bg-[#F3EEE6] px-4 text-[13px] font-medium text-[#2B241D] hover:bg-[#e8e0d3]"
          >
            Clear filters
          </button>
        </EmptyState>
      ) : (
        <ApplicationList
          applications={filtered}
          selectedId={selectedId}
          onSelect={openApplication}
          onChangeStatus={onChangeStatus}
        />
      )}
    </div>
  );
}
