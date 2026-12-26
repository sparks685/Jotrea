import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { z } from "zod";

// No event stream, identifiers, health data, remote sink or retry queue.
const key = "jotrea_milestones_v1";
const event = z.enum([
  "setup",
  "firstSave",
  "routine",
  "offers",
  "trial",
  "activePurchase",
]);
const record = z
  .object({
    opened: z
      .string()
      .regex(/^\d{4}-\d\d-\d\d$/)
      .refine((s) => Number.isFinite(+parseISO(s))),
    existing: z.boolean(),
    flags: z.array(z.union([event, z.enum(["d1", "d7", "d30"])])).max(9),
  })
  .strict();
type Local = z.infer<typeof record>;
function eligible() {
  return (
    !localStorage.getItem("jotrea_reviewer_access") &&
    !localStorage.getItem("jotrea_demo") &&
    !("CapacitorCustomPlatform" in window && window.CapacitorCustomPlatform)
  );
}
function read(): Local | null {
  const raw = localStorage.getItem(key);
  return raw === null ? null : record.parse(JSON.parse(raw));
}
function once(state: Local, flag: Local["flags"][number]) {
  if (!state.flags.includes(flag))
    localStorage.setItem(
      key,
      JSON.stringify({ ...state, flags: [...state.flags, flag] }),
    );
}
export function milestone(value: z.infer<typeof event>) {
  try {
    if (!eligible() || !event.safeParse(value).success) return;
    const state = read();
    if (state) once(state, value);
  } catch {
    /* Optional local counters must never interrupt a save. */
  }
}
// Only the native entry point starts observation. A reset removes this key;
// late callbacks cannot recreate it. A fresh launch starts a new baseline.
export function observeLaunch() {
  const foreground = () => {
    try {
      if (document.hidden || !eligible()) return;
      const now = new Date(),
        state = read();
      if (!state) {
        localStorage.setItem(
          key,
          JSON.stringify({
            opened: format(now, "yyyy-MM-dd"),
            existing: !!localStorage.getItem("jotrea_medication"),
            flags: [],
          }),
        );
        return;
      }
      const days = differenceInCalendarDays(now, parseISO(state.opened));
      if (days === 1 || days === 7 || days === 30)
        once(state, `d${days}` as "d1" | "d7" | "d30");
    } catch {
      /* No collection when storage is unavailable. */
    }
  };
  foreground();
  document.addEventListener("visibilitychange", foreground);
  return () => document.removeEventListener("visibilitychange", foreground);
}
