import { useOutletContext } from "react-router-dom";
import { computeInsights, computeOverviewMetrics } from "../../../lib/tracker/metrics";
import { SOURCE_LABELS } from "../../../lib/tracker/status";

function BarRow({ label, count, max, note }) {
  const pct = max > 0 ? Math.round((count / max) * 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[13.5px]">
        <span className="truncate font-medium text-[#2B241D]">{label}</span>
        <span className="shrink-0 tabular-nums text-[#6B5A49]">{note}</span>
      </div>
      <div className="h-[6px] w-full overflow-hidden rounded-full bg-[rgb(43_36_29/0.08)]" aria-hidden="true">
        <div className="h-full rounded-full bg-[#2F5F9E]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function Insights() {
  const { tracker } = useOutletContext();
  const m = computeOverviewMetrics(tracker.applications, tracker.settings);
  const ins = computeInsights(tracker.applications, tracker.documents);

  const maxStage = Math.max(1, ...ins.byStage.map((s) => s.count));
  const maxWeek = Math.max(1, ...ins.weeklyActivity.map((w) => w.count));
  const maxSource = Math.max(1, ...ins.bySource.map((s) => s.applied));
  const maxResume = Math.max(1, ...ins.byResume.map((r) => r.applied));
  const maxGap = Math.max(1, ...ins.skillGaps.map((g) => g.count));

  const formatRate = (rate) =>
    m.enoughSample
      ? `${rate.pct}%, ${rate.count} of ${rate.total} applied`
      : `${rate.count} of ${rate.total} applied (need ${Math.max(1, 5 - m.applied)} more for %)`;

  return (
    <div className="max-w-3xl space-y-6">
      {/* Conversion rates */}
      <section className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#2B241D]">Conversion rates</h2>
        <p className="mt-1 text-[13px] text-[#6B5A49]">
          Saved jobs are excluded. Rejection after an interview still counts as reaching Interview.
        </p>
        <dl className="mt-4 divide-y divide-[rgb(43_36_29/0.08)] text-[14px]">
          <div className="flex flex-wrap justify-between gap-2 py-2.5">
            <dt className="font-medium text-[#2B241D]">Response rate</dt>
            <dd className="tabular-nums text-[#6B5A49]">{formatRate(m.responseRate)}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 py-2.5">
            <dt className="font-medium text-[#2B241D]">Interview rate</dt>
            <dd className="tabular-nums text-[#6B5A49]">{formatRate(m.interviewRate)}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 py-2.5">
            <dt className="font-medium text-[#2B241D]">Offer rate</dt>
            <dd className="tabular-nums text-[#6B5A49]">{formatRate(m.offerRate)}</dd>
          </div>
        </dl>
      </section>

      {/* Stage distribution */}
      <section className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#2B241D]">Stage distribution</h2>
        <div className="mt-4 space-y-2.5">
          {ins.byStage.map((s) => {
            const pct = maxStage > 0 ? Math.round((s.count / maxStage) * 100) : 0;
            return (
              <div key={s.stage} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[13.5px]">
                  <span className="inline-flex items-center gap-2 font-medium text-[#2B241D]">
                    <span className="size-[7px] rounded-full" style={{ backgroundColor: s.color }} aria-hidden="true" />
                    {s.label}
                  </span>
                  <span className="tabular-nums text-[#6B5A49]">{s.count}</span>
                </div>
                <div className="h-[6px] w-full overflow-hidden rounded-full bg-[rgb(43_36_29/0.08)]" aria-hidden="true">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: s.color }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Weekly application activity */}
      <section className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#2B241D]">Weekly application activity</h2>
        <p className="mt-1 text-[13px] text-[#6B5A49]">
          Monday through Sunday, last 6 weeks (goal: {m.weeklyGoal}/week).
        </p>
        <div className="mt-4 grid grid-cols-6 items-end gap-2 pt-2">
          {ins.weeklyActivity.map((w) => {
            const heightPct = w.count > 0 ? Math.max(10, Math.round((w.count / maxWeek) * 100)) : 4;
            return (
              <div key={w.start} className="flex flex-col items-center gap-1.5">
                <span className="text-[12px] font-medium tabular-nums text-[#2B241D]">{w.count}</span>
                <div className="flex h-[76px] w-full items-end justify-center rounded-[6px] bg-[#FBF8F3] p-1">
                  <div
                    className={`w-full rounded-[4px] ${w.count >= m.weeklyGoal ? "bg-[#3D6E48]" : "bg-[#2F5F9E]"}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-[11px] tabular-nums text-[#6B5A49]">{w.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* By source */}
      <section className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#2B241D]">By source</h2>
        {ins.bySource.length === 0 ? (
          <p className="mt-2 text-[14px] text-[#6B5A49]">No applied jobs yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {ins.bySource.map((s) => (
              <BarRow
                key={s.source}
                label={SOURCE_LABELS[s.source] || s.source}
                count={s.applied}
                max={maxSource}
                note={`${s.applied} applied · ${s.replied} replies${s.pct != null ? ` (${s.pct}%)` : ""}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* By resume version */}
      <section className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#2B241D]">By resume version</h2>
        {ins.byResume.length === 0 ? (
          <p className="mt-2 text-[14px] text-[#6B5A49]">
            Attach a resume snapshot to your applied jobs to compare response rates by version.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {ins.byResume.map((r) => (
              <BarRow
                key={r.label}
                label={r.label}
                count={r.applied}
                max={maxResume}
                note={`${r.applied} applied · ${r.replied} replies · ${r.interviews} interviews${r.pct != null ? ` (${r.pct}%)` : ""}`}
              />
            ))}
          </div>
        )}
      </section>

      {/* Skill gaps across analyzed jobs */}
      <section className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white p-5">
        <h2 className="text-[17px] font-semibold text-[#2B241D]">Most missed skills</h2>
        {ins.skillGaps.length === 0 ? (
          <p className="mt-2 text-[14px] text-[#6B5A49]">
            Save analyzed jobs from <strong>Analyze a job</strong> to see which skills show up missing most often.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {ins.skillGaps.map((g) => (
              <BarRow
                key={g.skill}
                label={g.skill}
                count={g.count}
                max={maxGap}
                note={`missing in ${g.count} of ${g.totalAnalyzed} analyzed jobs`}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
