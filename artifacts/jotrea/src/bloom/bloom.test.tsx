import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import { Bloom } from "./Bloom";
import { BloomSettings } from "./Settings";
import {
  blank,
  dayRecord,
  effectiveDate,
  record,
  validate,
  weekOf,
  type Records,
} from "./records";
import type { MedicationData, UserData } from "@/types";
const medication: MedicationData = {
  id: "wegovy",
  brandName: "Wegovy",
  genericName: "semaglutide",
  dose: 0.25,
  frequency: "weekly",
  startDate: "2026-12-01",
  active: true,
};
const user: UserData = { subscription: "free", name: "", units: "lbs" };
const renderHome = (plus = false) => (
  <Bloom
    user={plus ? { ...user, subscription: "premium" } : user}
    medication={medication}
  />
);
const click = (text: string) => fireEvent.click(screen.getByText(text));
const save = () => {
  click("Review routine");
  click("Yes, save routine");
};
const key = "jotrea_bloom_v1";
const today = "2026-12-27";
function routine() {
  const r = blank();
  r.groups[0] = { days: [0, 1, 2, 3, 4, 5, 6], count: 2 };
  return r;
}
const base: Records = { plans: { [today]: routine() }, logs: {} };
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 27, 12, 30));
});
afterEach(() => vi.useRealTimers());
describe("Bloom dates and integrity", () => {
  it("uses Monday to Sunday, even across a year boundary", () => {
    expect(weekOf(today)[6]).toBe(today);
    expect(weekOf("2027-01-01")[0]).toBe("2026-12-28");
  });
  it("blocks invalid times, future entries, duplicates, and unscheduled check-ins", () => {
    for (const t of ["13:00", "99:99", ""])
      expect(record(base, today, ["c0-0"], t, false)).toBeNull();
    expect(record(base, "2026-12-28", ["c0-0"], "01:00", false)).toBeNull();
    expect(record(base, today, ["c0-0", "c0-0"], "01:00", false)).toBeNull();
    expect(record(base, today, ["c1-0"], "01:00", false)).toBeNull();
    const next = record(base, today, ["c0-0"], "01:00", false)!;
    expect(record(next, today, ["c0-0"], "02:00", false)).toBeNull();
    expect(effectiveDate(next, today)).toBe("2026-12-28");
    next.plans = { ...next.plans, "2026-12-28": blank() };
    expect(dayRecord(next, today).done).toBe(1);
    expect(dayRecord(next, "2026-12-28").all).toHaveLength(0);
  });
  it("prevents naming a tracked dose or overlapping the same item", () => {
    const r = blank();
    r.names = [{ name: "Wegovy", slot: 1, days: [2] }];
    expect(validate(r, ["wegovy"])).toMatch(/separate/);
    r.names.push({ name: " wegovy ", slot: 1, days: [2] });
    expect(validate(r, [])).toMatch(/overlapping/);
    expect(
      record(
        {
          plans: {
            [today]: { ...blank(), names: [{ name: "A", slot: 1, days: [6] }] },
          },
          logs: {},
        },
        today,
        ["n0"],
        "08:59",
        false,
      ),
    ).toBeNull();
  });
});
describe("Bloom Home", () => {
  it("sets up free counts, confirms a batch, undoes and saves through hide and reopen", () => {
    const v = render(
      <>
        {renderHome()}
        <BloomSettings />
      </>,
    );
    click("Set up Bloom");
    expect(screen.queryByText("+ Add manually")).toBeNull();
    for (let i = 0; i < 2; i++)
      fireEvent.click(screen.getByLabelText("Increase Morning"));
    click("Every day");
    save();
    click("Log all 2 remaining");
    click("Cancel");
    expect(screen.getByText("0 of 2 logged")).toBeTruthy();
    click("Log all 2 remaining");
    click("Yes, log all");
    expect(screen.getByText("Sunday is in full bloom!")).toBeTruthy();
    click("Undo");
    expect(screen.getByText("0 of 2 logged")).toBeTruthy();
    vi.setSystemTime(new Date(2026, 11, 27, 12, 31));
    fireEvent.click(screen.getAllByText("Log")[0]);
    expect(screen.getByText("Logged at 12:31")).toBeTruthy();
    click("Correct");
    fireEvent.change(screen.getByLabelText("Correct time"), {
      target: { value: "09:30" },
    });
    click("Save");
    click("Hide Bloom");
    expect(screen.queryByText("My pillbox")).toBeNull();
    fireEvent.click(screen.getByLabelText("Show Bloom on Home"));
    expect(screen.getByText("Logged at 09:30")).toBeTruthy();
    v.unmount();
    render(renderHome());
    expect(screen.getByText("Logged at 09:30")).toBeTruthy();
    expect(localStorage.getItem("jotrea_doses")).toBeNull();
  });
  it("reviews Cabinet names without inferring days, reselects, and keeps access to history after expiry", () => {
    const c = {
      id: "a",
      name: "Alpha",
      dose: "1",
      frequency: "Daily",
      timeOfDay: "Morning",
      createdAt: today,
    };
    localStorage.setItem(
      "jotrea_companion_medications",
      JSON.stringify([
        c,
        { ...c, id: "b", name: "Beta", timeOfDay: "As needed" },
      ]),
    );
    const v = render(renderHome(true));
    click("Set up Bloom");
    expect(screen.queryByText("+ Beta")).toBeNull();
    click("+ Alpha");
    click("Review routine");
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Period 1"), {
      target: { value: "0" },
    });
    click("Every day");
    click("Review routine");
    click("No, reselect or add items");
    click("+ Add manually");
    fireEvent.change(screen.getByLabelText("Name 2"), {
      target: { value: "Other" },
    });
    fireEvent.change(screen.getByLabelText("Period 2"), {
      target: { value: "0" },
    });
    click("Every day");
    save();
    fireEvent.click(screen.getAllByText("Log")[0]);
    v.rerender(renderHome());
    expect(screen.getByText("Logged at 12:30")).toBeTruthy();
    expect(screen.getByText("Plus paused")).toBeTruthy();
    expect(screen.queryByText("Log")).toBeNull();
  });
  it("rolls to a fresh Monday on resume and preserves Sunday", () => {
    localStorage.setItem(key, JSON.stringify(base));
    render(renderHome());
    fireEvent.click(screen.getAllByText("Log")[0]);
    vi.setSystemTime(new Date(2026, 11, 28, 0, 1));
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(screen.getByText("0 of 2 logged")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Previous week"));
    fireEvent.click(screen.getByLabelText(/^Sunday, 1 of 2/));
    expect(screen.getByText("Logged at 12:30")).toBeTruthy();
  });
  it("never carries a backdated time from one date into another", () => {
    localStorage.setItem(key, JSON.stringify({plans:{"2026-12-21":routine()},logs:{}}));
    render(renderHome());
    fireEvent.click(screen.getByLabelText(/^Tuesday, 0 of 2/));
    fireEvent.change(screen.getByLabelText("Check-in time"), {target:{value:"08:45"}});
    fireEvent.click(screen.getByLabelText(/^Thursday, 0 of 2/));
    expect((screen.getByLabelText("Check-in time") as HTMLInputElement).value).toBe("");
    expect((screen.getAllByText("Log")[0] as HTMLButtonElement).disabled).toBe(true);
  });
  it("does not overwrite invalid storage", () => {
    localStorage.setItem(key, "{");
    render(renderHome());
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(localStorage.getItem(key)).toBe("{");
  });
});
