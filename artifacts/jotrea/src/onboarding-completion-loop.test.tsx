/**
 * Onboarding completion-loop regression tests
 *
 * Apple rejected the app because tapping the final onboarding button sent
 * users back to the first onboarding screen: navigation to "/" happened
 * while the medication record wasn't persisted, and the root route's
 * `!medication → /onboarding` redirect looped back.
 *
 * These tests lock in the fix (idempotent handleComplete,
 * verified(), finishOnboarding() gate, finishingRef tap lock):
 *  1. Happy path — final button persists the medication and lands on the
 *     Dashboard route, never back on Onboarding.
 *  2. A failed first localStorage write triggers the silent retry and still
 *     navigates (no alert, no loop).
 *  3. A persistently failing write shows the alert and does NOT navigate,
 *     and the button stays usable for a later successful attempt.
 *  4. Rapid double-taps of the final buttons never double-fire analytics,
 *     weight seeding, or navigation.
 */

import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import React from "react";
import { Router, Switch, Route, Redirect } from "wouter";
import { memoryLocation } from "wouter/memory-location";

// ---------------------------------------------------------------------------
// Module mocks — must be declared before any import that would trigger them
// ---------------------------------------------------------------------------

vi.mock("framer-motion", () => {
  // Generic passthrough for any motion.<tag>: strips motion-only props.
  const stripMotionProps = (props: Record<string, unknown>) => {
    const {
      whileTap: _wt, initial: _i, animate: _a, exit: _e, variants: _v,
      transition: _t, custom: _c, layout: _l,
      ...rest
    } = props;
    return rest;
  };
  const motionProxy = new Proxy(
    {},
    {
      get: (_target, tag: string) => {
        const Comp = ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
          React.createElement(tag, stripMotionProps(props), children);
        Comp.displayName = `motion.${tag}`;
        return Comp;
      },
    },
  );
  return {
    motion: motionProxy,
    AnimatePresence: ({ children }: React.PropsWithChildren) => <>{children}</>,
  };
});

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
  initGA: vi.fn(),
  pageView: vi.fn(),
}));

vi.mock("@/utils/notifications", () => ({
  isNotificationSupported: () => true,
  requestNotificationPermission: vi.fn().mockResolvedValue("denied"),
  getNotificationPermission: vi.fn().mockResolvedValue("default"),
  scheduleAllNotifications: vi.fn().mockResolvedValue(undefined),
  registerNotificationSW: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Import subject AFTER mocks are registered
// ---------------------------------------------------------------------------

import Onboarding from "@/pages/Onboarding";
import { useMedication } from "@/hooks/useMedication";
import { trackEvent } from "@/lib/analytics";
import { requestNotificationPermission } from "@/utils/notifications";

// ---------------------------------------------------------------------------
// Test harness — replicates the App.tsx root redirect gate exactly:
//   <Route path="/"> {!medication ? <Redirect to="/onboarding"/> : <Dashboard/>}
// ---------------------------------------------------------------------------

function RootGate() {
  const { medication } = useMedication();
  return (
    <Switch>
      <Route path="/onboarding">
        <Onboarding />
      </Route>
      <Route path="/">
        {!medication ? <Redirect to="/onboarding" /> : <div data-testid="dashboard-page" />}
      </Route>
    </Switch>
  );
}

function renderApp() {
  const memory = memoryLocation({ path: "/onboarding", record: true });
  render(
    <Router hook={memory.hook}>
      <RootGate />
    </Router>,
  );
  return memory;
}

// ---------------------------------------------------------------------------
// Flow driver — walks the real UI from Welcome to the final (step 14) screen
// ---------------------------------------------------------------------------

function advanceToMedicationList(historical = false) {
  // Step 0 → 1
  fireEvent.click(screen.getByText("Start Your Journey"));
  // Tracker-only notice
  fireEvent.click(screen.getByText("I Understand"));
  // Step 1: gender
  fireEvent.click(screen.getByText("Female"));
  fireEvent.click(screen.getByText("Continue"));
  // Step 2: birthday
  fireEvent.change(screen.getByLabelText("Year"), {target:{value:"1990"}});
  fireEvent.click(screen.getByText("Continue"));
  // Step 3: measurements (Continue also seeds startWeight)
  fireEvent.click(screen.getByLabelText("These are my current measurements"));
  fireEvent.click(screen.getByText("Continue"));
  // Step 4: start weight & date
  if (historical) {
    fireEvent.change(screen.getByLabelText("Starting Weight"), {target:{value:"215"}});
    fireEvent.change(screen.getByLabelText("GLP-1 Start Date"), {target:{value:"2020-01-05"}});
  }
  fireEvent.click(screen.getByText("Continue"));
  // Step 5: goal weight ruler
  fireEvent.click(screen.getByText("Continue"));
  // Step 6: pace
  fireEvent.click(screen.getByText("Continue"));
  // Step 7: activity
  fireEvent.click(screen.getByText("Active"));
  fireEvent.click(screen.getByText("Continue"));
  // Step 8: motivation
  fireEvent.click(screen.getByText("Improve my health"));
  fireEvent.click(screen.getByText(/Continue \(1 selected\)/));
}

function advanceToFinalScreen(historical = false, skipReminders = false) {
  advanceToMedicationList(historical);
  // Step 10: medication list
  fireEvent.click(screen.getByText("Ozempic"));
  // Step 11: dose
  fireEvent.click(screen.getByText("0.5 mg"));
  if (skipReminders) fireEvent.click(screen.getByRole("switch", {name:"Dose Reminders"}));
  fireEvent.click(screen.getByText("Set Up My Tracker →"));
  // No simulated loading timer: the summary is available immediately.
  expect(screen.getByText("Your Tracking Summary")).toBeInTheDocument();
  // Step 13 → 14
  fireEvent.click(screen.getByText("Let's Get Started →"));
  if (skipReminders) return;
  // Final screen must be visible
  expect(screen.getByText("Maybe later")).toBeInTheDocument();
}

function readSavedMedication() {
  const raw = localStorage.getItem("jotrea_medication");
  return raw ? JSON.parse(raw) : null;
}

function currentPath(memory: { history: string[] }) {
  return memory.history[memory.history.length - 1];
}

// ---------------------------------------------------------------------------
// Controllable in-memory localStorage
//
// jsdom's Storage is a Proxy — spying on Storage.prototype.setItem recurses
// infinitely. Instead we swap in a plain in-memory implementation whose
// writes to "jotrea_medication" can be made to fail on demand, simulating
// iOS storage pressure / quota errors at the worst possible moment.
// ---------------------------------------------------------------------------

type FailMode = null | "once" | "always";
let failMedicationWrites: FailMode = null;

function makeMemoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
    setItem: (key: string, value: string) => {
      if (key === "jotrea_medication" && failMedicationWrites) {
        if (failMedicationWrites === "once") failMedicationWrites = null;
        throw new DOMException("QuotaExceededError");
      }
      data.set(key, String(value));
    },
    removeItem: (key: string) => void data.delete(key),
    clear: () => void data.clear(),
    key: (i: number) => Array.from(data.keys())[i] ?? null,
    get length() {
      return data.size;
    },
  };
}

// ---------------------------------------------------------------------------
// Shared setup
// ---------------------------------------------------------------------------

let alertSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  failMedicationWrites = null;
  vi.stubGlobal("localStorage", makeMemoryStorage());
  vi.clearAllMocks();
  vi.useFakeTimers();
  alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  alertSpy.mockRestore();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// ---------------------------------------------------------------------------
// 1. Happy path — persist + navigate to Dashboard, never back to Onboarding
// ---------------------------------------------------------------------------

describe("Onboarding completion – happy path", () => {
  it("does not backdate the current measurement to the starting date", () => {
    renderApp();
    advanceToFinalScreen(true);
    const rows=JSON.parse(localStorage.getItem("jotrea_weights")!);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({weight:215,date:"2020-01-05"});
    expect(rows[1].weight).toBe(190);
    expect(rows[1].date).not.toBe("2020-01-05");
  });
  it("preserves pre-existing measurement history during setup", () => {
    const history=[{id:"old",date:"2020-01-02",weight:155}];
    localStorage.setItem("jotrea_weights", JSON.stringify(history));
    renderApp();
    advanceToFinalScreen();
    expect(JSON.parse(localStorage.getItem("jotrea_weights")!)).toEqual(history);
  });
  it("'Maybe later' persists a valid medication and lands on the Dashboard route", () => {
    const memory = renderApp();
    advanceToFinalScreen();

    fireEvent.click(screen.getByText("Maybe later"));

    // Medication is persisted and structurally valid
    const saved = readSavedMedication();
    expect(saved).not.toBeNull();
    expect(saved.id).toBe("semaglutide-ozempic");
    expect(saved.dose).toBe(0.5);
    expect(saved.active).toBe(true);

    // Landed on "/" and the root gate rendered Dashboard, NOT the redirect
    expect(currentPath(memory)).toBe("/");
    expect(screen.getByTestId("dashboard-page")).toBeInTheDocument();
    expect(screen.queryByText("Start Your Journey")).not.toBeInTheDocument();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it("'Allow Notifications' persists the medication and lands on the Dashboard route", async () => {
    const memory = renderApp();
    advanceToFinalScreen();

    await act(async () => {
      fireEvent.click(screen.getByText("Allow Notifications"));
    });

    expect(readSavedMedication()).not.toBeNull();
    expect(currentPath(memory)).toBe("/");
    expect(screen.getByTestId("dashboard-page")).toBeInTheDocument();
    expect(screen.queryByText("Start Your Journey")).not.toBeInTheDocument();
    expect(alertSpy).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// 2. Failed first write — silent retry succeeds, no loop, no alert
// ---------------------------------------------------------------------------

describe("Onboarding completion – failed first localStorage write", () => {
  it("retries the medication write once and still navigates to Dashboard", () => {
    const memory = renderApp();

    // The FIRST jotrea_medication write fails (simulates iOS storage
    // pressure / quota error at the worst possible moment).
    failMedicationWrites = "once";

    advanceToFinalScreen();
    // The initial setup write failed silently; verify that:
    expect(readSavedMedication()).toBeNull();

    fireEvent.click(screen.getByText("Maybe later"));

    // finishOnboarding detected the missing record, retried the write, and
    // navigated — no alert, no loop back to onboarding.
    expect(readSavedMedication()).not.toBeNull();
    expect(alertSpy).not.toHaveBeenCalled();
    expect(currentPath(memory)).toBe("/");
    expect(screen.getByTestId("dashboard-page")).toBeInTheDocument();
    expect(screen.queryByText("Start Your Journey")).not.toBeInTheDocument();
  });

  it("alerts and stays on onboarding when the write keeps failing, then recovers on a later tap", () => {
    const memory = renderApp();

    // Writes fail from before initial setup onward.
    failMedicationWrites = "always";
    advanceToFinalScreen();

    fireEvent.click(screen.getByText("Maybe later"));

    // Alert shown, NO navigation, NO silent loop back to the first screen —
    // the user stays on the final screen where they can tap again.
    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(currentPath(memory)).toBe("/onboarding");
    expect(screen.queryByTestId("dashboard-page")).not.toBeInTheDocument();
    expect(screen.getByText("Maybe later")).toBeInTheDocument();
    expect(readSavedMedication()).toBeNull();

    // Storage recovers → the same button must work (finishingRef was reset).
    failMedicationWrites = null;
    fireEvent.click(screen.getByText("Maybe later"));

    expect(readSavedMedication()).not.toBeNull();
    expect(currentPath(memory)).toBe("/");
    expect(screen.getByTestId("dashboard-page")).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// 3. Rapid double-taps — no double analytics, seeding, or navigation
// ---------------------------------------------------------------------------

describe("Onboarding completion – rapid double-taps", () => {
  it("double-tapping 'Maybe later' fires analytics and navigation exactly once", () => {
    const memory = renderApp();
    advanceToFinalScreen();

    const btn = screen.getByText("Maybe later");
    fireEvent.click(btn);
    fireEvent.click(btn);

    // onboarding_complete fired exactly once across setup + double tap
    const completeCalls = (trackEvent as ReturnType<typeof vi.fn>).mock.calls.filter(
      ([name]) => name === "onboarding_complete",
    );
    expect(completeCalls).toHaveLength(1);

    // Starting weight seeded exactly once
    const weights = JSON.parse(localStorage.getItem("jotrea_weights") ?? "[]");
    expect(weights).toHaveLength(1);

    // Navigated to "/" exactly once
    const navsToRoot = memory.history.filter((p) => p === "/");
    expect(navsToRoot).toHaveLength(1);
    expect(screen.getByTestId("dashboard-page")).toBeInTheDocument();
  });

  it("double-tapping 'Allow Notifications' requests permission and navigates exactly once", async () => {
    const memory = renderApp();
    advanceToFinalScreen();

    const btn = screen.getByText("Allow Notifications");
    await act(async () => {
      fireEvent.click(btn);
      fireEvent.click(btn); // second tap lands while the first is in flight
    });

    expect(requestNotificationPermission).toHaveBeenCalledTimes(1);

    const completeCalls = (trackEvent as ReturnType<typeof vi.fn>).mock.calls.filter(
      ([name]) => name === "onboarding_complete",
    );
    expect(completeCalls).toHaveLength(1);

    const navsToRoot = memory.history.filter((p) => p === "/");
    expect(navsToRoot).toHaveLength(1);
    expect(screen.getByTestId("dashboard-page")).toBeInTheDocument();
  });
});


describe("Setup persistence as a group", () => {
  it.each(["jotrea_user", "jotrea_weights", "jotrea_setup_rollback_v1"])("stays retryable when %s cannot be stored", key => {
    const memory = renderApp();
    const write = localStorage.setItem;
    const spy = vi.spyOn(localStorage, "setItem").mockImplementation((k, v) => {
      if (k !== key) write(k, v); // silent write failure
    });
    advanceToFinalScreen(true);
    fireEvent.click(screen.getByText("Maybe later"));
    expect(screen.getByRole("alert")).toHaveTextContent("Setup not saved");
    expect(currentPath(memory)).toBe("/onboarding");
    for (const k of ["jotrea_user", "jotrea_weights", "jotrea_medication"]) expect(localStorage.getItem(k)).toBeNull();
    expect(trackEvent).not.toHaveBeenCalledWith("onboarding_complete");
    spy.mockRestore();
    fireEvent.click(screen.getByText("Maybe later"));
    expect(screen.getByTestId("dashboard-page")).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("jotrea_weights")!)).toHaveLength(2);
    expect(JSON.parse(localStorage.getItem("jotrea_user")!).startingWeightLbs).toBe(215);
  });

  it("keeps a refreshed subscription and the completed profile on notification approval after retry", async () => {
    renderApp();
    failMedicationWrites = "once";
    advanceToFinalScreen();
    vi.mocked(requestNotificationPermission).mockImplementationOnce(async () => {
      const saved = JSON.parse(localStorage.getItem("jotrea_user")!);
      localStorage.setItem("jotrea_user", JSON.stringify({...saved, subscription:"premium"}));
      return "granted";
    });
    await act(async () => { fireEvent.click(screen.getByText("Allow Notifications")); });
    expect(JSON.parse(localStorage.getItem("jotrea_user")!)).toMatchObject({subscription:"premium", notificationsEnabled:true, currentWeightLbs:190});
  });
});

it('lets Joti say hello before questions and exposes progress without vibration or animation when disabled', () => {
  const vibrate = vi.fn();
  vi.stubGlobal('navigator', {vibrate});
  localStorage.setItem('jotrea_bloom_haptics', 'false');
  localStorage.setItem('jotrea_bloom_motion', 'false');
  renderApp();
  expect(screen.getByText('Pharmacist-Founded')).toBeVisible();
  const bear = screen.getByRole('button', {name:'Say hello to Joti'});
  expect(bear.querySelector('img')).toHaveAttribute('src','/images/bloom/hello.webp');
  expect(bear.closest('[data-still=true]')).toBeTruthy();
  fireEvent.click(bear);
  expect(screen.getByText('Hi, friend!')).toBeVisible();
  expect(localStorage.getItem('jotrea_user')).toBeNull();
  expect(screen.queryByText('Female')).toBeNull();
  fireEvent.click(screen.getByText('Start Your Journey'));
  expect(screen.getByText(/not a medical advisor/)).toBeVisible();
  fireEvent.click(screen.getByText('I Understand'));
  expect(screen.getByText('Part 1 of 4')).toBeVisible();
  expect(vibrate).not.toHaveBeenCalled();
});

it('opens Home without a permission prompt when reminders are off and invites Bloom once',()=>{
  const memory=renderApp();
  advanceToFinalScreen(false,true);
  expect(currentPath(memory)).toBe('/');
  expect(requestNotificationPermission).not.toHaveBeenCalled();
  expect(JSON.parse(localStorage.getItem('jotrea_user')!).notificationsEnabled).toBe(false);
  expect(localStorage.getItem('jotrea_joti_intro')).toBe('new');
});

describe('Medication reselection during setup', () => {
  const click = (text: string) => fireEvent.click(screen.getByText(text));
  const back = () => fireEvent.click(screen.getByLabelText('Back'));
  const submit = () => screen.getByText('Set Up My Tracker →').closest('button')!;
  const enter = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it.each([['Wegovy','0.5 mg',0.5], ['Rybelsus','7 mg',7]] as const)(
    'requires a fresh selection for %s even if the original amount exists', (brand, label, dose) => {
      renderApp();
      advanceToMedicationList();
      click('Ozempic'); click('0.5 mg'); fireEvent.click(screen.getByRole('button',{name:'Thigh'}));
      enter('Start date', '2020-01-01');
      back(); click(brand);
      expect(submit()).toBeDisabled();
      expect(screen.getByText(label)).toHaveAttribute('aria-pressed','false');
      expect(screen.getByLabelText('Start date')).not.toHaveValue('2020-01-01');
      fireEvent.click(submit());
      expect(readSavedMedication()).toBeNull();
      click(label);
      expect(submit()).toBeEnabled();
      fireEvent.click(submit());
      expect(readSavedMedication()).toMatchObject({brandName:brand,dose});
      expect(readSavedMedication().injectionSite).toBeUndefined();
    });

  it('preserves answers for the same product but not after a trip through custom setup', () => {
    renderApp(); advanceToMedicationList();
    click('Ozempic'); click('1 mg'); fireEvent.click(screen.getByRole('button',{name:'Thigh'})); back(); click('Ozempic');
    expect(screen.getByText('1 mg')).toHaveAttribute('aria-pressed','true');
    expect(screen.getByRole('button',{name:'Thigh'})).toHaveAttribute('aria-pressed','true');
    expect(submit()).toBeEnabled();
    back(); click('Other medication'); back(); click('Ozempic');
    expect(submit()).toBeDisabled();
  });

  it('keeps unchanged custom entries and clears dose and schedule when details change', () => {
    renderApp(); advanceToMedicationList(); click('Other medication');
    enter('Brand name','Test A'); click('Continue →'); click('Weekly');
    for (const amount of ['0','-1']) {
      enter('Dose amount',amount);
      expect(submit()).toBeDisabled();
    }
    enter('Dose amount','1'); back(); click('Continue →');
    expect(submit()).toBeEnabled();
    for (const change of [() => enter('Brand name','Test B'), () => enter('Strength','10 mcg'), () => click('Pill')]) {
      back(); change(); click('Continue →');
      expect(screen.getByLabelText('Dose amount')).toHaveValue(null);
      expect(submit()).toBeDisabled();
      enter('Dose amount','2');
      expect(submit()).toBeDisabled();
      click('Daily');
      expect(submit()).toBeEnabled();
    }
    back(); back(); click('Ozempic'); back(); click('Other medication');
    expect(screen.getByLabelText('Brand name')).toHaveValue('');
  });
});

it.each([['Imperial', 'lb'], ['Metric', 'kg']])('shows %s units on every pace choice', (system, unit) => {
  renderApp();
  const click = (label: string) => fireEvent.click(screen.getByText(label));
  click('Start Your Journey');
  click('I Understand');
  click('Non-binary');
  expect(screen.getByRole('button', { name: 'Non-binary' })).toHaveAttribute('aria-pressed', 'true');
  click('Continue');
  fireEvent.change(screen.getByLabelText('Year'), {target:{value:'1990'}});
  click('Continue');
  click(system);
  click('These are my current measurements');
  click('Continue');
  click('Continue');
  click('Continue');
  for (const pace of ['0.5','1.0','1.5','2.0']) {
    expect(screen.getByRole('button', {name:`${pace} ${unit} per week`})).toBeVisible();
  }
  click(`1.5 ${unit} per week`);
  expect(screen.getByRole('button', {name:`1.5 ${unit} per week`})).toHaveAttribute('aria-pressed','true');
  click('Continue');
  expect(screen.getByText('Your daily activity')).toBeVisible();
});
