import { useEffect, useState } from "react";
import { addMonths, format, parseISO, startOfMonth } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "wouter";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useDoses } from "@/hooks/useMedication";
import { isPremium } from "@/utils/featureGates";
import { removeExpiredCachedPlus } from "@/utils/subscriptionState";
import type { UserData } from "@/types";
import { IMG } from "./Art";
import { dayRecord } from "./records";
import { useBloom, useLocalToday } from "./useBloom";

export const shirts = ["Cream", "Mint", "Iris"];
export const gardens = ["Meadow", "Sunset", "Lilac"];
const skies = [
  ["#a9def0", "#ddf3e6", "#91cf87", "#72bd7c"],
  ["#ffbea6", "#fff5ce", "#e99e66", "#d27d77"],
  ["#cfc4fa", "#ffe3f1", "#a993df", "#8678bb"],
];
export function scenery(id: number) {
  const [sky, light, left, right] = skies[id] ?? skies[0];
  return {
    background: `radial-gradient(ellipse 75% 34% at 14% 100%, ${left} 98%, transparent),radial-gradient(ellipse 80% 44% at 92% 100%, ${right} 98%,transparent),linear-gradient(${sky},${light})`,
  };
}
export const portrait = (id: number, pose: string) =>
  `${IMG}${id && shirts[id] ? `styles/${shirts[id].toLowerCase()}-` : ""}${pose}.webp`;
const original = { shirt: 0, garden: 0 };
const access = (user: UserData) =>
  isPremium(removeExpiredCachedPlus(user).subscription);
export function useStyle(user: UserData) {
  const [raw, write] = useLocalStorage("jotrea_bloom_style", original);
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh((n) => n + 1);
    const remaining = Date.parse(user.subscriptionExpiresAt ?? "") - Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => {
      const delay = Date.parse(user.subscriptionExpiresAt ?? " ") - Date.now();
      if (delay > 0) timer = setTimeout(arm, Math.min(delay + 1, 2147483647));
      else update();
    };
    if (remaining > 0) arm();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [user.subscriptionExpiresAt]);
  const plus = access(user);
  const saved =
    plus &&
    raw &&
    [0, 1, 2].includes(raw.shirt) &&
    [0, 1, 2].includes(raw.garden)
      ? raw
      : original;
  return {
    plus,
    saved,
    save: (choice: typeof original) => access(user) && write(choice),
  };
}
export function Studio({ user }: { user: UserData }) {
  const { plus, saved, save } = useStyle(user);
  const [preview, set] = useState<typeof original | null>(null);
  const [note, message] = useState("");
  const choice = preview ?? saved;
  const apply = (v: typeof original) => {
    if (!save(v)) {
      message("Could not save this look. Check access and storage.");
      return;
    }
    set(null);
    message("Look saved on this device.");
  };
  return (
    <details className="py-2 text-sm">
      <summary className="font-bold py-3 cursor-pointer">
        Joti’s wardrobe & garden · Plus
      </summary>
      <div
        className="rounded-2xl relative overflow-hidden mt-2 text-[#202042]"
        style={scenery(choice.garden)}
      >
        <img
          className="block mx-auto w-40"
          src={portrait(choice.shirt, "hello")}
          alt={`Joti in a ${shirts[choice.shirt]} shirt with two leaves`}
        />
        <p className="text-center text-xs font-bold pb-3">
          Preview · {shirts[choice.shirt]} & {gardens[choice.garden]}
        </p>
      </div>
      {(["shirt", "garden"] as const).map((k) => (
        <fieldset className="mt-4" key={k}>
          <legend className="font-semibold mb-2">
            {k === "shirt" ? "Two-leaf tees" : "Garden skies"}
          </legend>
          <div className="grid grid-cols-3 gap-1">
            {(k === "shirt" ? shirts : gardens).map((v, i) => (
              <button
                key={v}
                aria-pressed={choice[k] === i}
                className="rounded-xl border min-h-11 text-xs font-semibold aria-pressed:bg-[#224d44] aria-pressed:text-white"
                onClick={() => {
                  message("");
                  set({ ...choice, [k]: i });
                }}
              >
                {v}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      {plus ? (
        <div className="flex flex-wrap gap-2 mt-4">
          <button
            className="rounded-xl px-4 bg-[#224d44] text-white min-h-11"
            onClick={() => apply(choice)}
          >
            Save look
          </button>
          <button
            className="min-h-11 px-2 underline"
            onClick={() => apply(original)}
          >
            Reset to original
          </button>
        </div>
      ) : (
        <p className="mt-3">
          Cream and Meadow are free.{" "}
          <Link className="underline font-semibold" href="/plus">
            See Plus plans
          </Link>{" "}
          for more looks and monthly recaps.
        </p>
      )}
      <p role="status">{note}</p>
    </details>
  );
}
export function Monthly() {
  const { data } = useBloom(),
    { doses } = useDoses(),
    today = useLocalToday();
  const [offset, change] = useState(0);
  const month = addMonths(startOfMonth(parseISO(today)), offset),
    prefix = format(month, "yyyy-MM-");
  const dates = data
    ? Object.keys(data.logs)
        .filter((d) => d.startsWith(prefix) && d <= today)
        .map((d) => dayRecord(data, d).done)
        .filter(Boolean)
    : [];
  const total = dates.reduce((a, b) => a + b, 0);
  const count = Array.isArray(doses)
    ? doses.filter(
        (d) =>
          d?.taken &&
          typeof d.date === "string" &&
          d.date.startsWith(prefix) &&
          d.date <= today,
      ).length
    : null;
  return (
    <details className="my-3 p-4 rounded-2xl bg-[#e4f2ed] text-[#153f37] dark:bg-[#24243e] dark:text-[#f4f4ff] dark:border dark:border-[#484867] text-sm">
      <summary className="font-bold cursor-pointer py-3">Monthly recap</summary>
      <div className="flex items-center justify-between">
        <button
          className="size-11 grid place-items-center"
          aria-label="Previous month"
          onClick={() => change(offset - 1)}
        >
          <ChevronLeft />
        </button>
        <strong>{format(month, "MMMM yyyy")}</strong>
        <button
          className="size-11 grid place-items-center disabled:opacity-40"
          aria-label="Next month"
          disabled={!offset}
          onClick={() => change(offset + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div aria-live="polite" aria-atomic="true" className="space-y-2">
          <div key={prefix} className="jb-month space-y-2">
        <span className="sr-only">{format(month, "MMMM yyyy")}</span>
        <p>
          <strong>Bloom</strong> ·{" "}
          {!data
            ? "Records unavailable"
            : total
              ? `${total} check-in${total === 1 ? "" : "s"} across ${dates.length} ${dates.length === 1 ? "day" : "days"}`
              : "No check-ins recorded"}
        </p>
        <p>
          <strong>GLP-1 dose log</strong> ·{" "}
          {count === null
            ? "Records unavailable"
            : count
              ? `${count} recorded ${count === 1 ? "dose" : "doses"}`
              : "No doses recorded"}
        </p>
        <p className="text-xs">
          All trackers on this device. Pillbox check-ins never count as dose
          records.
        </p>
        </div>
      </div>
    </details>
  );
}
