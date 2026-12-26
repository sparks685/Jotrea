import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { milestone, observeLaunch } from "./lib/milestones";
const key = "jotrea_milestones_v1";
const read = () => JSON.parse(localStorage.getItem(key) ?? "null");
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 31, 23, 59));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});
it("deduplicates offline reopens and records exact local calendar days, not elapsed hours", () => {
  const stop = observeLaunch();
  milestone("setup");
  milestone("setup");
  stop();
  for (const day of [1, 1, 2, 7, 30, 31]) {
    vi.setSystemTime(new Date(2027, 0, day, 0, 1));
    observeLaunch()();
  }
  expect(read()).toEqual({
    opened: "2026-12-31",
    existing: false,
    flags: ["setup", "d1", "d7", "d30"],
  });
});
it("counts foreground only, not the passage of time or missed days", () => {
  localStorage.setItem("jotrea_medication", "{}");
  const stop = observeLaunch();
  vi.setSystemTime(new Date(2027, 0, 7));
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  expect(read().flags).toEqual([]);
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
  stop();
  expect(read()).toMatchObject({ existing: true, flags: ["d7"] });
});
it("ignores free text and extra parameters, never transmits or revives deleted records", () => {
  const net = vi.fn();
  vi.stubGlobal("fetch", net);
  vi.stubGlobal("gtag", net);
  observeLaunch()();
  const untyped = milestone as (...args: unknown[]) => void;
  untyped("private notes");
  untyped("d7");
  untyped("firstSave", { notes: "private notes" });
  milestone("firstSave");
  expect(read().flags).toEqual(["firstSave"]);
  expect(localStorage.getItem(key)).not.toContain("private");
  localStorage.clear();
  milestone("offers");
  expect(read()).toBeNull();
  expect(net).not.toHaveBeenCalled();
});
it.each(["jotrea_demo", "jotrea_reviewer_access"])(
  "excludes %s and uninitialized screen renders",
  (k) => {
    milestone("setup");
    expect(read()).toBeNull();
    localStorage.setItem(k, "1");
    observeLaunch()();
    milestone("trial");
    expect(read()).toBeNull();
  },
);
it("excludes browser capture shims and tolerates corrupt storage", () => {
  vi.stubGlobal("CapacitorCustomPlatform", { name: "android" });
  observeLaunch()();
  expect(read()).toBeNull();
  vi.unstubAllGlobals();
  localStorage.setItem(key, "{");
  observeLaunch()();
  milestone("routine");
  expect(localStorage.getItem(key)).toBe("{");
});
