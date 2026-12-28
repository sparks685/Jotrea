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
    expect(screen.getByText("Unnamed check-ins")).toBeVisible();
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

describe('Joti daily welcome',()=>{
  it('offers a single skippable intro, not on upgrade or after dismissal',async()=>{
    const {inviteJoti}=await import('./Welcome');
    const initial=render(renderHome());expect(screen.queryByText('Maybe later')).toBeNull();initial.unmount();
    inviteJoti();const view=render(renderHome());
    expect(screen.getByText('Welcome to Bloom!')).toBeVisible();
    expect(screen.queryByText('Hi, I’m Joti!')).toBeNull();
    click('Maybe later');view.unmount();
    render(<>{renderHome()}<BloomSettings/></>);
    expect(screen.queryByText('Set up my pillbox')).toBeNull();
    fireEvent.click(screen.getByLabelText('Show Bloom on Home'));
    expect(screen.queryByText('Maybe later')).toBeNull();expect(screen.getByText('Set up Bloom')).toBeTruthy();
  });
  it('opens the standard setup, marks only a successful save and keeps dose logging separate',async()=>{
    const {inviteJoti}=await import('./Welcome');const {observeLaunch}=await import('@/lib/milestones');
    observeLaunch()();inviteJoti();const openDose=vi.fn();
    render(<Bloom user={user} medication={medication} openDose={openDose}/>);click('Set up my pillbox');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    fireEvent.click(screen.getByLabelText('Increase Morning'));click('Every day');save();
    expect(JSON.parse(localStorage.getItem('jotrea_milestones_v1')!).flags).toEqual(['routine']);
    click('Log GLP-1 dose');expect(openDose).toHaveBeenCalledOnce();expect(screen.getByText('0 of 1 logged')).toBeTruthy();
  });
  it('welcomes a return without inferring missed entries and keeps dismissal across remounts',()=>{
    localStorage.setItem('jotrea_joti_visit','2026-12-20');localStorage.setItem(key,JSON.stringify(base));
    const view=render(renderHome());expect(screen.getByText(/Welcome back/)).toBeTruthy();
    expect(screen.getByText(/No check-ins recorded/)).toBeTruthy();
    fireEvent.click(screen.getAllByText('Log')[0]);expect(screen.getByText(/1 check-in recorded across 1 day/)).toBeTruthy();
    click('Dismiss');view.unmount();render(renderHome());expect(screen.queryByText('Dismiss')).toBeNull();
    click('Open');expect(screen.getByText(/1 check-in recorded/)).toBeTruthy();
  });
  it('celebrates once after saving, never on undo, re-log or remount',()=>{
    localStorage.setItem(key,JSON.stringify(base));const v=render(renderHome());
    click('Log all 2 remaining');click('Yes, log all');expect(document.querySelector('.jb-confetti')).toBeTruthy();
    click('Undo');expect(document.querySelector('.jb-confetti')).toBeNull();expect(screen.getByText(/No check-ins recorded/)).toBeTruthy();
    click('Log all 2 remaining');click('Yes, log all');expect(document.querySelector('.jb-confetti')).toBeNull();
    v.unmount();render(renderHome());expect(document.querySelector('.jb-confetti')).toBeNull();
  });
});

describe('Joti Plus collection',()=>{
  it("returns to Cream and Meadow when Plus expires with Bloom open, preserving the saved look", () => {
    vi.useFakeTimers({ now: Date.now(), toFake: ["Date", "setTimeout", "clearTimeout"] });
    const look = JSON.stringify({ shirt: 1, garden: 1 });
    localStorage.setItem("jotrea_bloom_style", look);
    localStorage.setItem(key, JSON.stringify(base));
    const premium: UserData = {
      ...user,
      subscription: "premium",
      subscriptionExpiresAt: new Date(Date.now() + 5000).toISOString(),
    };
    const { container } = render(<Bloom medication={medication} user={premium} />);
    const sky = container.querySelector<HTMLElement>(".jb-garden-sky")!;
    const joti = sky.querySelector("img")!;

    act(() => { vi.advanceTimersByTime(4999); });
    expect(joti.getAttribute("src")).toMatch(/\/mint-garden\.webp$/);
    expect(sky.style.background).toMatch(/#ffbea6|rgb\(255, 190, 166\)/i);

    act(() => { vi.advanceTimersByTime(2); });
    expect(container.contains(joti)).toBe(true);
    expect(joti.getAttribute("src")).toMatch(/\/garden\.webp$/);
    // Meadow comes from the stylesheet once the custom sky is removed.
    expect(sky.style.background).toBe("");
    expect(localStorage.getItem("jotrea_bloom_style")).toBe(look);
  });

 it('allows free previews, saves offline, restores after expiry and resets',async()=>{
  const {Studio}=await import('./Studio');const premium={...user,subscription:'premium' as const};
  const view=render(<Studio user={user}/>);click('Joti’s wardrobe & garden · Plus');click('Mint');click('Sunset');
  expect(screen.getByText('Preview · Mint & Sunset')).toBeTruthy();expect(screen.queryByText('Save look')).toBeNull();
  view.rerender(<Studio user={premium}/>);click('Save look');view.unmount();
  const home=render(<Bloom medication={medication} user={{...premium,subscriptionExpiresAt:'2026-12-01'}}/>);
  expect(screen.getByRole('img').getAttribute('src')).not.toContain('mint');home.rerender(renderHome(true));
  expect(screen.getByRole('img').getAttribute('src')).toContain('mint-hello');home.unmount();
  render(<Studio user={premium}/>);click('Joti’s wardrobe & garden · Plus');click('Reset to original');expect(screen.getByText('Preview · Cream & Meadow')).toBeTruthy();
 });
 it('keeps the monthly journal separate from doses and free weekly history',()=>{
  localStorage.setItem(key,JSON.stringify(record(base,today,['c0-0'],'09:30',false)));
  localStorage.setItem('jotrea_doses',JSON.stringify([{date:'2026-11-03',taken:true},{date:today,taken:false}]));
  const v=render(renderHome(true));click('Monthly recap');expect(screen.getByText(/1 check-in across 1 day/)).toBeTruthy();expect(screen.getByText(/No doses recorded/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Previous month'));expect(screen.getByText(/1 recorded dose/)).toBeTruthy();expect(screen.getByText(/No check-ins recorded/)).toBeTruthy();
  v.rerender(renderHome());expect(screen.queryByText('Monthly recap')).toBeNull();expect(screen.getByText('Logged at 09:30')).toBeTruthy();
 });
});

describe('Joti interaction safety', () => {
  it('clearly distinguishes one and multiple unnamed check-ins in review', () => {
    localStorage.setItem(key, JSON.stringify(base));
    render(renderHome());
    click('Edit routine');
    fireEvent.click(screen.getByLabelText('Increase Bedtime'));
    click('Every day');
    click('Review routine');
    expect(screen.getByText('Morning · 2 unnamed check-ins')).toBeVisible();
    expect(screen.getByText('Bedtime · 1 unnamed check-in')).toBeVisible();
  });
  it('greets in the afternoon and counts zero, one and multiple check-ins', () => {
    vi.setSystemTime(new Date(2026, 11, 27, 15, 30));
    localStorage.setItem(key, JSON.stringify(base));
    const { container } = render(renderHome());
    expect(screen.getByText("Good afternoon!")).toBeVisible();
    const count = container.querySelector(".jb-garden-copy p");
    expect(count).toHaveTextContent("0 check-ins, 0 in bloom");
    fireEvent.click(screen.getAllByText("Log")[0]);
    expect(count).toHaveTextContent("1 check-in, 0 in bloom");
    vi.setSystemTime(Date.now() + 500); // A second tap outside the duplicate-tap guard.
    fireEvent.click(screen.getAllByText("Log")[0]);
    expect(count).toHaveTextContent("2 check-ins, 1 in bloom");
  });
  it('greets and reacts to a garden selection without adding records',()=>{
    localStorage.setItem(key,JSON.stringify(base));
    localStorage.setItem('jotrea_joti_visit','2026-12-21');
    render(renderHome());
    const friend = screen.getByRole('button',{name:'Say hello to Joti'});
    expect(friend.querySelector('[data-arrival="return"]')).toBeTruthy();
    fireEvent.click(friend);
    expect(screen.getByText('Hi, friend!')).toBeVisible();
    fireEvent.click(screen.getByRole('button',{name:/Open Monday,/}));
    expect(document.querySelector('[data-response="garden"]')).toBeTruthy();
    expect(document.activeElement?.getAttribute('aria-label')).toContain('Monday');
    expect(localStorage.getItem(key)).toBe(JSON.stringify(base));
    expect(localStorage.getItem('jotrea_doses')).toBeNull();
    expect(localStorage.getItem('jotrea_joti_celebration')).toBeNull();
  });
  it('suppresses motion on request while retaining saved status and undo',()=>{
    localStorage.setItem(key,JSON.stringify(base));
    render(<>{renderHome()}<BloomSettings/></>);
    fireEvent.click(screen.getByLabelText('Bloom animations'));
    expect(document.querySelector('.jb[data-still=true]')).toBeTruthy();
    click('Log all 2 remaining');click('Yes, log all');
    expect(document.querySelector('.jb-confetti')).toBeNull();
    expect(screen.getByText('2 of 2 logged')).toBeVisible();
    click('Undo');expect(screen.getByText('Check-in removed.')).toBeVisible();
  });
  it('also honors system reduce motion even with animations enabled',()=>{
    vi.stubGlobal('matchMedia',()=>({matches:true}));
    try {
      localStorage.setItem(key,JSON.stringify(base));render(renderHome());
      expect(document.querySelector('.jb[data-still=true]')).toBeTruthy();
      click('Log all 2 remaining');click('Yes, log all');
      expect(document.querySelector('.jb-confetti')).toBeNull();
    } finally {vi.unstubAllGlobals()}
  });
  it('acknowledges successful saves but not a silently dropped check-in',()=>{
    localStorage.setItem(key,JSON.stringify(base));render(renderHome());
    const spy=vi.spyOn(Storage.prototype,'setItem').mockImplementationOnce(()=>{});
    try {
      click('Log all 2 remaining');click('Yes, log all');
      expect(screen.getByRole('alert')).toHaveTextContent('Not saved');
      expect(document.querySelector('.jb-confetti,[data-ack=true]')).toBeNull();
      expect(localStorage.getItem('jotrea_joti_celebration')).toBeNull();
    } finally {spy.mockRestore()}
    click('Cancel'); fireEvent.click(screen.getAllByText('Log')[0]);
    expect(document.querySelector('[data-response=saved]')).toBeTruthy();
    expect(screen.getByText('1 of 2 logged')).toBeVisible();
  });
});
