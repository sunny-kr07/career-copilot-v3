import { Link, useOutletContext } from "react-router-dom";
import { EmptyState } from "../../../components/tracker/EmptyState";
import { computeOverviewMetrics } from "../../../lib/tracker/metrics";
import { isClosedStage, stageLabel } from "../../../lib/tracker/status";
import { computeToday } from "../../../lib/tracker/today";

export default function Today() {
  const { tracker, openApplication, openAdd, onChangeStatus, notify } = useOutletContext();

  if (tracker.loading) {
    return <p className="py-12 text-center text-[14px] text-[#6B5A49]">Loading today’s tasks…</p>;
  }

  if (tracker.applications.length === 0) {
    return (
      <EmptyState
        title="Keep every application in one place."
        description="Add an application to see daily follow-ups, upcoming interviews, and your weekly goal here."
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

  const m = computeOverviewMetrics(tracker.applications, tracker.settings);
  const t = computeToday(tracker.applications, tracker.settings);
  const needsCount = t.overdueTasks.length + t.dueTodayTasks.length;
  const activeCount = tracker.applications.filter((a) => !isClosedStage(a.status)).length;

  const recentActivity = tracker.applications
    .flatMap((app) =>
      (app._events || []).map((ev) => ({ ev, application: app })),
    )
    .sort((a, b) => (b.ev.at || "").localeCompare(a.ev.at || ""))
    .slice(0, 6);

  const markDone = async (task) => {
    await tracker.completeTask(task.id, true);
    notify?.(`Completed "${task.title}".`, {
      duration: 6000,
      onUndo: () => tracker.completeTask(task.id, false),
    });
  };

  const describeEvent = (ev) => {
    if (ev.type === "status") {
      return ev.from
        ? `${stageLabel(ev.from)} → ${stageLabel(ev.to)}`
        : `Moved to ${stageLabel(ev.to)}`;
    }
    if (ev.type === "note") return ev.text || "Added a note";
    if (ev.type === "interview") return ev.text || "Interview update";
    if (ev.type === "contact") return ev.text || "Contact update";
    return ev.text || "Activity";
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Progress summary & weekly goal bar */}
      <section className="space-y-3 rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white p-4">
        <p className="text-[15.5px] leading-relaxed text-[#2B241D]">
          <strong className="tabular-nums">{m.thisWeek} of {m.weeklyGoal}</strong> applications this week.{" "}
          {needsCount > 0 ? (
            <span>
              <strong className="tabular-nums">{needsCount}</strong>{" "}
              {needsCount === 1 ? "task needs" : "tasks need"} you today.
            </span>
          ) : (
            <span className="text-[#6B5A49]">Nothing overdue right now.</span>
          )}
        </p>
        <div className="space-y-1">
          <div className="flex justify-between text-[12px] text-[#6B5A49]">
            <span>Weekly goal ({m.week.start} – {m.week.end})</span>
            <span className="tabular-nums">{m.weeklyPct}%</span>
          </div>
          <div className="h-[6px] w-full overflow-hidden rounded-full bg-[rgb(43_36_29/0.08)]" aria-hidden="true">
            <div
              className={`h-full rounded-full ${m.thisWeek >= m.weeklyGoal ? "bg-[#3D6E48]" : "bg-[#2F5F9E]"}`}
              style={{ width: `${m.weeklyPct}%` }}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-[rgb(43_36_29/0.08)] pt-3 text-[13px] sm:grid-cols-4">
          <Link to="/app/tracker/all" className="hover:underline">
            <span className="block text-[11.5px] text-[#6B5A49]">Total</span>
            <strong className="text-[16px] tabular-nums text-[#2B241D]">{m.total}</strong>
          </Link>
          <Link to="/app/tracker/board" className="hover:underline">
            <span className="block text-[11.5px] text-[#6B5A49]">Active</span>
            <strong className="text-[16px] tabular-nums text-[#2B241D]">{activeCount}</strong>
          </Link>
          <Link to="/app/tracker/all" className="hover:underline">
            <span className="block text-[11.5px] text-[#6B5A49]">Interviews</span>
            <strong className="text-[16px] tabular-nums text-[#2B241D]">{m.interviews}</strong>
          </Link>
          <Link to="/app/tracker/all" className="hover:underline">
            <span className="block text-[11.5px] text-[#6B5A49]">Offers</span>
            <strong className="text-[16px] tabular-nums text-[#2B241D]">{m.offers}</strong>
          </Link>
        </div>
      </section>

      {/* Needs attention */}
      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold text-[#2B241D]">Needs attention</h2>
        {needsCount === 0 ? (
          <div className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white px-4 py-5 text-[14px] text-[#6B5A49]">
            Nothing needs you today.{" "}
            <Link to="/app/tracker/all" className="font-medium text-[#2B241D] underline">
              See all applications
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-[rgb(43_36_29/0.10)] overflow-hidden rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white">
            {[...t.overdueTasks.map((x) => ({ ...x, overdue: true })), ...t.dueTodayTasks.map((x) => ({ ...x, overdue: false }))].map(
              ({ task, application, dueDate, overdue }) => (
                <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => openApplication(application.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-[14.5px] font-semibold text-[#2B241D]">{task.title}</p>
                    <p className="truncate text-[13px] tabular-nums text-[#6B5A49]">
                      {application.company} · {application.role} ·{" "}
                      <span className={overdue ? "font-medium text-[#A14A3D]" : ""}>
                        {overdue ? `Overdue (${dueDate})` : "Due today"}
                      </span>
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => markDone(task)}
                    className="min-h-[36px] shrink-0 rounded-[10px] bg-[#F3EEE6] px-3 text-[13px] font-medium text-[#2B241D] hover:bg-[#e8e0d3]"
                  >
                    Done
                  </button>
                </li>
              ),
            )}
          </ul>
        )}
      </section>

      {/* Coming up (next 7 days) */}
      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold text-[#2B241D]">Coming up</h2>
        {t.upcomingInterviews.length === 0 && t.upcomingDeadlines.length === 0 ? (
          <p className="rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white px-4 py-5 text-[14px] text-[#6B5A49]">
            No interviews, assessments, or deadlines in the next 7 days.
          </p>
        ) : (
          <ul className="divide-y divide-[rgb(43_36_29/0.10)] overflow-hidden rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white">
            {t.upcomingInterviews.map(({ task, application, dueDate }) => (
              <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold text-[#2B241D]">{task.title}</p>
                  <p className="truncate text-[13px] tabular-nums text-[#6B5A49]">
                    {application.company} · {application.role} · {dueDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openApplication(application.id)}
                  className="min-h-[36px] rounded-[10px] bg-[#F3EEE6] px-3 text-[13px] font-medium text-[#2B241D] hover:bg-[#e8e0d3]"
                >
                  Open
                </button>
              </li>
            ))}
            {t.upcomingDeadlines.map(({ application, dueDate }) => (
              <li key={`dl-${application.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-semibold text-[#2B241D]">Application deadline</p>
                  <p className="truncate text-[13px] tabular-nums text-[#6B5A49]">
                    {application.company} · {application.role} · {dueDate}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openApplication(application.id)}
                  className="min-h-[36px] rounded-[10px] bg-[#F3EEE6] px-3 text-[13px] font-medium text-[#2B241D] hover:bg-[#e8e0d3]"
                >
                  Open
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Quiet applications */}
      {t.quietApps.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-[17px] font-semibold text-[#2B241D]">
            Quiet for {t.quietDays}+ days
          </h2>
          <ul className="divide-y divide-[rgb(43_36_29/0.10)] overflow-hidden rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white">
            {t.quietApps.map(({ application, daysQuiet }) => (
              <li key={application.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <button
                  type="button"
                  onClick={() => openApplication(application.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-[14.5px] font-semibold text-[#2B241D]">
                    {application.company} <span className="font-normal text-[#6B5A49]">· {application.role}</span>
                  </p>
                  <p className="text-[13px] tabular-nums text-[#6B5A49]">
                    No activity for {daysQuiet} days
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeStatus(application.id, "ghosted")}
                  className="min-h-[36px] shrink-0 rounded-[10px] border border-[rgb(43_36_29/0.14)] bg-white px-3 text-[13px] font-medium text-[#2B241D] hover:bg-[#F3EEE6]"
                >
                  Mark ghosted
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {/* Recent activity */}
      {recentActivity.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-[17px] font-semibold text-[#2B241D]">Recent activity</h2>
          <ul className="divide-y divide-[rgb(43_36_29/0.10)] overflow-hidden rounded-[14px] border border-[rgb(43_36_29/0.10)] bg-white">
            {recentActivity.map(({ ev, application }) => (
              <li key={ev.id}>
                <button
                  type="button"
                  onClick={() => openApplication(application.id)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#FBF8F3]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-medium text-[#2B241D]">
                      {application.company} <span className="font-normal text-[#6B5A49]">· {application.role}</span>
                    </p>
                    <p className="truncate text-[13px] text-[#6B5A49]">{describeEvent(ev)}</p>
                  </div>
                  <span className="shrink-0 text-[12px] tabular-nums text-[#6B5A49]">
                    {ev.at ? new Date(ev.at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
