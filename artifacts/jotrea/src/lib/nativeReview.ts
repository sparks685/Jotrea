import { Capacitor, registerPlugin } from "@capacitor/core";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { z } from "zod";

const reviewBridge = () =>
  registerPlugin<{ prepare(): Promise<void>; request(): Promise<void> }>(
    "JotreaReview",
  );
const key = "jotrea_review_window";
const date = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/)
  .refine((s) => Number.isFinite(+parseISO(s)));
const schema = z
  .object({
    first: date,
    last: date,
    days: z.number().int().min(1).max(4),
    attempt: z.number().nonnegative().optional(),
  })
  .strict();
const cooldown = 180 * 86400000;
// Counts only deliberate tab navigation after setup, not launches, outcomes,
// transactions or individual screen history. A request is not a rating.
export function tabVisit(home: boolean) {
  const platform = Capacitor.getPlatform();
  if (
    !["ios", "android"].includes(platform) ||
    !Capacitor.isNativePlatform() ||
    !Capacitor.isPluginAvailable("JotreaReview") ||
    document.hidden
  )
    return;
  let snapshot: string;
  try {
    if (
      localStorage.getItem("jotrea_reviewer_access") ||
      localStorage.getItem("jotrea_demo")
    )
      return;
    const today = format(new Date(), "yyyy-MM-dd"),
      raw = localStorage.getItem(key);
    const state =
      raw === null
        ? schema.parse({ first: today, last: today, days: 1 })
        : schema.parse(JSON.parse(raw));
    if (today < state.last) return;
    if (state.last !== today) {
      state.days = Math.min(4, state.days + 1);
      state.last = today;
    }
    snapshot = JSON.stringify(state);
    localStorage.setItem(key, snapshot);
    if (
      !home ||
      state.days < 4 ||
      differenceInCalendarDays(new Date(), parseISO(state.first)) < 7 ||
      (state.attempt !== undefined && Date.now() - state.attempt < cooldown)
    )
      return;
  } catch {
    return;
  }
  let stopped = false;
  const events = [
    "pointerdown",
    "keydown",
    "touchstart",
    "click",
    "scroll",
    "visibilitychange",
    "pagehide",
    "blur",
    "popstate",
  ];
  const stop = () => {
    stopped = true;
    clearTimeout(timer);
    clearTimeout(timeout);
    events.forEach((e) => window.removeEventListener(e, stop, true));
    observer.disconnect();
  };
  const blocked = () =>
    document.hidden ||
    !document.hasFocus() ||
    !document.querySelector("#dose-countdown") ||
    !!document.querySelector(
      '[role="dialog"],[role="alertdialog"],[aria-modal=true],dialog[open],.jb-recap [aria-expanded=true],.jb-confetti,input:focus,textarea:focus,[role="alert"],.fixed.inset-0',
    );
  const observer = new MutationObserver(() => {
    if (blocked()) stop();
  });
  const timeout = setTimeout(stop, 10000);
  const timer = setTimeout(async () => {
    try {
      if (stopped || blocked()) return;
      const bridge = reviewBridge();
      if (platform === "android") await bridge.prepare();
      if (stopped || blocked() || localStorage.getItem(key) !== snapshot)
        return;
      // Reserve before handing control to the OS, even if it silently suppresses UI.
      localStorage.setItem(
        key,
        JSON.stringify({ ...JSON.parse(snapshot), attempt: Date.now() }),
      );
      await bridge.request();
    } catch {
      /* Not available: never redirect or ask again here. */
    } finally {
      stop();
    }
  }, 4500);
  events.forEach((e) => window.addEventListener(e, stop, true));
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["aria-expanded", "open"],
  });
  return stop;
}
