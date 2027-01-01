import { computeOverviewMetrics } from "../../lib/tracker/metrics";

function ProgressCard({ label, headline, barPct, barColor, leftNote, rightNote }) {
  return (
    <div className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white px-4 py-3.5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B5A49]">
        {label}
      </p>
      <p className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.02em] tabular-nums text-[#2B241D]">
        {headline}
      </p>
      <div className="mt-2.5 h-[6px] w-full overflow-hidden rounded-full bg-[rgb(43_36_29/0.08)]" aria-hidden="true">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${Math.max(0, Math.min(100, barPct))}%`, backgroundColor: barColor }}
        />
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[12px] tabular-nums text-[#6B5A49]">
        <span>{leftNote}</span>
        <span>{rightNote}</span>
      </div>
    </div>
  );
}

function CountCard({ label, value, color, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-[14px] border px-4 py-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#2B241D] ${
        active
          ? "border-[#2B241D] bg-[#F3EEE6]"
          : "border-[rgb(43_36_29/0.10)] bg-white hover:bg-[#FBF8F3]"
      }`}
    >
      <p className="text-[22px] font-bold leading-tight tabular-nums" style={{ color }}>
        {value}
      </p>
      <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B5A49]">
        {label}
      </p>
    </button>
  );
}

/**
 * Quiet overview panel inspired by the tracker reference:
 * 3 progress cards (Weekly goal, Response rate, Interview rate) + 6 clickable stage counts.
 */
export function OverviewPanel({ applications = [], settings = {}, activeFilter = "", onFilterStage }) {
  const m = computeOverviewMetrics(applications, settings);

  const responseBarPct = m.applied > 0 ? Math.round((m.responseRate.count / m.applied) * 100) : 0;
  const interviewBarPct = m.applied > 0 ? Math.round((m.interviewRate.count / m.applied) * 100) : 0;

  return (
    <section aria-label="Application overview" className="space-y-3">
      {/* Top 3 progress cards */}
      <div className="grid gap-3 md:grid-cols-3">
        <ProgressCard
          label="Weekly goal"
          headline={`${m.thisWeek} / ${m.weeklyGoal} apps`}
          barPct={m.weeklyPct}
          barColor="#2F5F9E"
          leftNote={`${m.thisWeek} this week (Mon–Sun)`}
          rightNote={`${m.weeklyPct}%`}
        />
        <ProgressCard
          label="Response rate"
          headline={m.enoughSample ? `${m.responseRate.pct}%` : `${m.responseRate.count} of ${m.applied}`}
          barPct={responseBarPct}
          barColor="#3D6E48"
          leftNote={`${m.responseRate.count} ${m.responseRate.count === 1 ? "reply" : "replies"}`}
          rightNote={m.enoughSample ? `of ${m.applied} applied` : "Need 5+ for %"}
        />
        <ProgressCard
          label="Interview rate"
          headline={m.enoughSample ? `${m.interviewRate.pct}%` : `${m.interviewRate.count} of ${m.applied}`}
          barPct={interviewBarPct}
          barColor="#A0481F"
          leftNote={`${m.interviewRate.count} ${m.interviewRate.count === 1 ? "interview" : "interviews"}`}
          rightNote={m.enoughSample ? `of ${m.applied} applied` : "Need 5+ for %"}
        />
      </div>

      {/* 6 compact clickable count cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <CountCard
          label="Total"
          value={m.total}
          color="#2F5F9E"
          active={activeFilter === ""}
          onClick={() => onFilterStage?.("")}
        />
        <CountCard
          label="Applied"
          value={m.applied}
          color="#2B241D"
          active={activeFilter === "__applied__"}
          onClick={() => onFilterStage?.(activeFilter === "__applied__" ? "" : "__applied__")}
        />
        <CountCard
          label="Interviews"
          value={m.interviews}
          color="#A0481F"
          active={activeFilter === "__interviews__"}
          onClick={() => onFilterStage?.(activeFilter === "__interviews__" ? "" : "__interviews__")}
        />
        <CountCard
          label="Offers"
          value={m.offers}
          color="#3D6E48"
          active={activeFilter === "__offers__"}
          onClick={() => onFilterStage?.(activeFilter === "__offers__" ? "" : "__offers__")}
        />
        <CountCard
          label="Rejected"
          value={m.rejected}
          color="#A14A3D"
          active={activeFilter === "rejected"}
          onClick={() => onFilterStage?.(activeFilter === "rejected" ? "" : "rejected")}
        />
        <CountCard
          label="Ghosted"
          value={m.ghosted}
          color="#736759"
          active={activeFilter === "ghosted"}
          onClick={() => onFilterStage?.(activeFilter === "ghosted" ? "" : "ghosted")}
        />
      </div>
    </section>
  );
}
