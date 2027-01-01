import { describe, expect, it } from "vitest";
import {
  isClosedStage,
  isDateString,
  isValidStage,
  requiresAppliedDate,
  stageReached,
  stageReachedIndex,
} from "../status.js";

describe("status logic", () => {
  it("validates active and closed stages", () => {
    expect(isValidStage("saved")).toBe(true);
    expect(isValidStage("interview")).toBe(true);
    expect(isValidStage("ghosted")).toBe(true);
    expect(isValidStage("unknown")).toBe(false);
    expect(isClosedStage("accepted")).toBe(true);
    expect(isClosedStage("rejected")).toBe(true);
    expect(isClosedStage("offer")).toBe(false);
  });

  it("auto-requires applied date for Applied or later", () => {
    expect(requiresAppliedDate("saved")).toBe(false);
    expect(requiresAppliedDate("applied")).toBe(true);
    expect(requiresAppliedDate("interview")).toBe(true);
    expect(requiresAppliedDate("rejected")).toBe(true);
  });

  it("validates YYYY-MM-DD calendar date strings strictly", () => {
    expect(isDateString("2027-01-01")).toBe(true);
    expect(isDateString("2027-02-29")).toBe(false);
    expect(isDateString("2027-13-01")).toBe(false);
    expect(isDateString("2027-01-01T00:00:00Z")).toBe(false);
  });

  it("keeps highest active stage reached when rejected after interview", () => {
    const events = [
      { type: "status", from: "saved", to: "applied" },
      { type: "status", from: "applied", to: "screening" },
      { type: "status", from: "screening", to: "interview" },
      { type: "status", from: "interview", to: "rejected" },
    ];
    expect(stageReached(events, "rejected")).toBe("interview");
    expect(stageReachedIndex(events, "rejected")).toBe(4);
  });

  it("resets bar cleanly when user corrects a misclick (Offer -> Applied)", () => {
    const events = [
      { type: "status", from: "", to: "saved" },
      { type: "status", from: "saved", to: "offer" },
      { type: "status", from: "offer", to: "applied" },
    ];
    expect(stageReached(events, "applied")).toBe("applied");
    expect(stageReachedIndex(events, "applied")).toBe(1);
  });
});
