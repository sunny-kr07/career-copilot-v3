import { useOutletContext } from "react-router-dom";
import { Board } from "../../../components/tracker/Board";
import { EmptyState } from "../../../components/tracker/EmptyState";

export default function BoardView() {
  const { tracker, openApplication, openAdd, onChangeStatus } = useOutletContext();

  if (tracker.loading) {
    return <p className="py-12 text-center text-[14px] text-[#6B5A49]">Loading board…</p>;
  }

  if (tracker.applications.length === 0) {
    return (
      <EmptyState
        title="No applications on your board yet."
        description="Add an application to organize stages by dragging cards, using keyboard shortcuts, or the stage menu."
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
    <Board
      applications={tracker.applications}
      onOpen={openApplication}
      onChangeStatus={onChangeStatus}
    />
  );
}
