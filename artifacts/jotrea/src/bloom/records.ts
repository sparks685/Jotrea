import { addDays, format, getISODay, parseISO, startOfISOWeek } from "date-fns";
import { z } from "zod";
import type { CompanionMedication } from "@/types";

const days = z.array(z.number().int().min(0).max(6)).max(7);
const group = z.object({ days, count: z.number().int().min(0).max(99) });
const named = z.object({
  days,
  name: z.string().trim().min(1),
  slot: z.number().int().min(0).max(3),
  source: z.string().optional(),
});
const routine = z.object({
  groups: z.array(group).length(4),
  names: z.array(named),
});
const date = z.string().regex(/^\d{4}-\d\d-\d\d$/);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const schema = z.object({
  plans: z.record(date, routine),
  logs: z.record(date, z.record(z.string(), time)),
});
export type Routine = z.infer<typeof routine>;
export type Records = z.infer<typeof schema>;
export const blank = (): Routine => ({
  groups: Array.from({ length: 4 }, () => ({ days: [], count: 0 })),
  names: [],
});
export const keyOf = (d: Date) => format(d, "yyyy-MM-dd");
export const todayKey = () => keyOf(new Date());
export function weekOf(key: string) {
  const first = startOfISOWeek(parseISO(key));
  return Array.from({ length: 7 }, (_, i) => keyOf(addDays(first, i)));
}
export function asNeeded(item: CompanionMedication) {
  return (
    item.timeOfDay === "As needed" ||
    /\b(as[ -]needed|prn)\b/i.test(item.frequency)
  );
}
export const canonical = (name: string) =>
  name.trim().toLowerCase().replace(/\s+/g, " ");
export function validate(plan: Routine, blocked: string[]) {
  if (
    plan.groups.some((g) => g.count > 0 && !g.days.length) ||
    plan.names.some((n) => n.slot < 0 || !n.days.length)
  )
    return "Choose a period and days for each item.";
  if (!routine.safeParse(plan).success)
    return "Enter a name for each item and whole counts from 0 to 99.";
  const seen = new Set<string>();
  for (const n of plan.names) {
    const label = canonical(n.name);
    if (blocked.some((b) => canonical(b) === label))
      return `${n.name} is a tracker or as-needed item. Keep it separate from Bloom.`;
    for (const d of n.days) {
      const id = `${d}:${n.slot}:${label}`;
      if (seen.has(id)) return `Check for overlapping entries for ${n.name}.`;
      seen.add(id);
    }
  }
  return "";
}
// Do not reinterpret previous check-ins after the user changes their routine.
export function effectiveDate(data: Records, today: string) {
  return Object.keys(data.logs[today] ?? {}).length ||
    data.plans[keyOf(addDays(parseISO(today), 1))]
    ? keyOf(addDays(parseISO(today), 1))
    : today;
}
export function planFor(data: Records, key: string) {
  const start = Object.keys(data.plans)
    .filter((d) => d <= key)
    .sort()
    .at(-1);
  return start ? data.plans[start] : undefined;
}
export function dayRecord(data: Records, key: string) {
  const plan = planFor(data, key) ?? blank(),
    day = getISODay(parseISO(key)) - 1;
  const make = (
    id: string,
    label: string,
    named: boolean,
    source?: string,
  ) => ({ id, label, named, source, time: data.logs[key]?.[id] });
  const slots = plan.groups.map((g, s) => [
    ...Array.from({ length: g.days.includes(day) ? g.count : 0 }, (_, i) =>
      make(`c${s}-${i}`, `Check-in ${i + 1}`, false),
    ),
    ...plan.names.flatMap((n, i) =>
      n.slot === s && n.days.includes(day)
        ? [make(`n${i}`, n.name, true, n.source)]
        : [],
    ),
  ]);
  const all = slots.flat(),
    done = all.filter((i) => i.time).length;
  return {
    slots,
    all,
    done,
    stage: all.length
      ? Math.ceil(done === all.length ? 4 : (3 * done) / all.length)
      : 0,
  };
}
export type Entry = ReturnType<typeof dayRecord>["all"][number];
export function record(
  data: Records,
  key: string,
  ids: string[],
  value: string | null,
  plus: boolean,
  now = new Date(),
  edit = false,
) {
  if (key > keyOf(now) || !ids.length || new Set(ids).size !== ids.length)
    return null;
  if (
    value !== null &&
    (!time.safeParse(value).success ||
      (key === keyOf(now) && value > format(now, "HH:mm")))
  )
    return null;
  const { all } = dayRecord(data, key),
    entries = { ...data.logs[key] };
  for (const id of ids) {
    const row = all.find((i) => i.id === id);
    if (
      !row ||
      (row.named && !plus && !row.time) ||
      (value === null || edit ? !row.time : !!row.time)
    )
      return null;
    if (value === null) delete entries[id];
    else entries[id] = value;
  }
  return { ...data, logs: { ...data.logs, [key]: entries } };
}
