import { describe, expect, it } from "vitest";
import {
  MAX_TIMER_MS,
  formatDuration,
  parseDurationInput,
  timerRemaining,
} from "../tldraw/widgets/timer";

describe("parseDurationInput", () => {
  it("parses minutes and seconds", () => {
    expect(parseDurationInput("10:00")).toBe(10 * 60_000);
    expect(parseDurationInput("12:30")).toBe(12 * 60_000 + 30_000);
  });

  it("parses hours, minutes and seconds", () => {
    expect(parseDurationInput("1:02:03")).toBe(
      1 * 3_600_000 + 2 * 60_000 + 3_000
    );
  });

  it("treats a number without a colon as minutes", () => {
    expect(parseDurationInput("7")).toBe(7 * 60_000);
    expect(parseDurationInput("0.5")).toBe(30_000);
    expect(parseDurationInput("1,5")).toBe(90_000);
  });

  it("allows surrounding spaces", () => {
    expect(parseDurationInput("  15:00  ")).toBe(15 * 60_000);
  });

  it("rejects invalid values", () => {
    expect(parseDurationInput("")).toBeNull();
    expect(parseDurationInput("   ")).toBeNull();
    expect(parseDurationInput("abc")).toBeNull();
    expect(parseDurationInput("1:99")).toBeNull();
    expect(parseDurationInput("1:2:99")).toBeNull();
    expect(parseDurationInput("-5")).toBeNull();
    expect(parseDurationInput("0")).toBeNull();
    expect(parseDurationInput("1:2:3:4")).toBeNull();
  });

  it("caps the duration at one day", () => {
    expect(parseDurationInput("24:00:00")).toBe(MAX_TIMER_MS);
    expect(parseDurationInput("25:00:00")).toBeNull();
    expect(parseDurationInput("1441")).toBeNull();
  });
});

describe("formatDuration", () => {
  it("formats minutes and seconds", () => {
    expect(formatDuration(5 * 60_000)).toBe("05:00");
    expect(formatDuration(30_000)).toBe("00:30");
  });

  it("formats hours when present", () => {
    expect(formatDuration(3_600_000 + 2 * 60_000 + 3_000)).toBe("1:02:03");
  });
});

describe("timerRemaining", () => {
  const base = { kind: "timer" as const, durationMs: 60_000 };

  it("counts down from the end time while running", () => {
    expect(
      timerRemaining({ ...base, remainingMs: 60_000, endAt: 70_000 }, 10_000)
    ).toBe(60_000);
  });

  it("stops at zero after the end time", () => {
    expect(
      timerRemaining({ ...base, remainingMs: 60_000, endAt: 70_000 }, 90_000)
    ).toBe(0);
  });

  it("shows the stored time while paused", () => {
    expect(
      timerRemaining({ ...base, remainingMs: 30_000, endAt: null }, 10_000)
    ).toBe(30_000);
    expect(
      timerRemaining({ ...base, remainingMs: -5, endAt: null }, 10_000)
    ).toBe(0);
  });
});
