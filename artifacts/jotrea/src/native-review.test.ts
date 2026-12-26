import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { tabVisit } from "./lib/nativeReview";
const store = vi.hoisted(() => ({
  platform: "ios",
  available: true,
  prepare: vi.fn(),
  request: vi.fn(),
}));
vi.mock("@capacitor/core", () => ({
  Capacitor: {
    isPluginAvailable: () => store.available,
    isNativePlatform: () => store.platform !== "web",
    getPlatform: () => store.platform,
  },
  registerPlugin: () => store,
}));
function visit(day: number, home = false) {
  vi.setSystemTime(new Date(2026, 0, day, 12));
  return tabVisit(home);
}
function mature() {
  visit(1);
  visit(2);
  visit(5);
  return visit(8, true);
}
beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  vi.spyOn(document, "hasFocus").mockReturnValue(true);
  document.body.innerHTML = '<div id="dose-countdown"></div>';
  store.platform = "ios";
  store.available = true;
  vi.clearAllMocks();
});
afterEach(() => {
  window.dispatchEvent(new Event("pagehide"));
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});
it("needs four distinct days, one week, and a quiet return home", async () => {
  visit(1);
  visit(1);
  visit(1);
  visit(8, true);
  await vi.advanceTimersByTimeAsync(5000);
  expect(store.request).not.toHaveBeenCalled();
  visit(9);
  visit(10, true);
  await vi.advanceTimersByTimeAsync(4499);
  expect(store.request).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(store.request).toHaveBeenCalledOnce();
  visit(11, true);
  await vi.advanceTimersByTimeAsync(5000);
  expect(store.request).toHaveBeenCalledOnce();
  visit(191, true);
  await vi.advanceTimersByTimeAsync(5000);
  expect(store.request).toHaveBeenCalledTimes(2);
});
it("never interrupts the first week or navigation away", async () => {
  visit(1);
  visit(2);
  visit(3);
  visit(7, true);
  await vi.advanceTimersByTimeAsync(5500);
  visit(8, true)?.();
  await vi.advanceTimersByTimeAsync(5000);
  expect(store.request).not.toHaveBeenCalled();
});
it.each(["pointerdown", "visibilitychange", "keydown", "scroll", "blur"])(
  "defers on %s",
  async (type) => {
    mature();
    window.dispatchEvent(new Event(type));
    await vi.advanceTimersByTimeAsync(5000);
    expect(store.request).not.toHaveBeenCalled();
  },
);
it.each([
  '<div role="dialog"></div>',
  '<div class="jb-recap"><button aria-expanded="true"></button></div>',
  '<div class="fixed inset-0"></div>',
])("defers for %s", async (html) => {
  mature();
  document.body.insertAdjacentHTML("beforeend", html);
  await vi.advanceTimersByTimeAsync(5000);
  expect(store.request).not.toHaveBeenCalled();
});
it("cancels if the user starts interacting during Play preparation", async () => {
  store.platform = "android";
  store.prepare.mockImplementationOnce(async () =>
    window.dispatchEvent(new Event("pointerdown")),
  );
  mature();
  await vi.advanceTimersByTimeAsync(5000);
  expect(store.request).not.toHaveBeenCalled();
  visit(9, true);
  store.request.mockRejectedValueOnce(Error("unsupported"));
  await vi.advanceTimersByTimeAsync(5000);
  expect(store.request).toHaveBeenCalledOnce();
  expect(visit(10, true)).toBeUndefined();
});
it("does nothing on the web or without a plugin", () => {
  store.platform = "web";
  mature();
  store.platform = "ios";
  store.available = false;
  mature();
  expect(localStorage.length).toBe(0);
});
