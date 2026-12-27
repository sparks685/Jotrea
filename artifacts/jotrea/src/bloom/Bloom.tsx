import { Joti } from "./Joti";
import { useStyle, Monthly } from "./Studio";
import { milestone } from "@/lib/milestones";
import { useEffect, useRef, useState } from "react";
import { addWeeks, format, getISODay, parseISO } from "date-fns";
import { motion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Flower2,
  Settings2,
  X,
} from "lucide-react";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { isNativeCapacitor } from "@/utils/capacitor";
import { isPremium } from "@/utils/featureGates";
import { removeExpiredCachedPlus } from "@/utils/subscriptionState";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { useCompanionMedications } from "@/hooks/useMedication";
import type { UserData, MedicationData, CabinetMedication } from "@/types";
import { BloomHalo, Confetti, DAYS, SLOTS, tint } from "./Art";
import { Welcome, Recap, Seasonal, useGreeting } from "./Welcome";
import { Garden } from "./Garden";
import { Setup } from "./Setup";
import { visibilityKey, hapticKey, motionKey } from "./Settings";
import { useBloom, useLocalToday } from "./useBloom";
import {
  blank,
  asNeeded,
  canonical,
  dayRecord,
  effectiveDate,
  keyOf,
  planFor,
  record,
  todayKey,
  weekOf,
  type Entry,
  type Records,
} from "./records";
import "./bloom.css";

type Props = {
  hasTrackerCard?: boolean;
  openDose?: () => void;
  user: UserData;
  medication: MedicationData;
};
export function Bloom(props: Props) {
  const [visible, show] = useLocalStorage(visibilityKey, true);
  const store = useBloom();
  const today = useLocalToday();
  if (!visible) return null;
  if (!store.data)
    return (
      <p role="alert">
        Bloom records couldn’t be read. Your saved data hasn’t been changed.
      </p>
    );
  return (
    <Week
      key={today}
      {...props}
      {...store}
      data={store.data}
      today={today}
      hide={() => show(false)}
    />
  );
}
function Week({
  hasTrackerCard,
  openDose,
  user,
  medication,
  data,
  today,
  error,
  save,
  hide,
}: Props & {
  today: string;
  data: Records;
  error: string;
  save: (n: Records | null) => boolean;
  hide: () => void;
}) {
  const [selected, select] = useState(today),
    [lidOpen, open] = useState(true),
    [setup, configure] = useState(false);
  const activePeriod = (key: string, records = data) =>
    Math.max(
      0,
      dayRecord(records, key).slots.findIndex((items) => items.length),
    );
  const [period, pick] = useState(() => activePeriod(today)),
    [confirming, confirm] = useState(false),
    [message, say] = useState("");
  const [burst, celebrate] = useState(false),
    [undo, setUndo] = useState<string[]>([]);
  const [editing, edit] = useState(""),
    [at, time] = useState("");
  const { greeting, returning } = useGreeting(today);
  const [celebrated, markCelebrated] = useLocalStorage(
    "jotrea_joti_celebration",
    "",
  );
  const [haptics] = useLocalStorage(hapticKey, true);
  const [cabinet] = useLocalStorage<CabinetMedication[]>(
    "jotrea_medication_cabinet",
    [],
  );
  const [animated] = useLocalStorage(motionKey, true);
  const [systemReduced, reduce] = useState(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const sync = () => reduce(media.matches);
    media?.addEventListener?.("change", sync);
    return () => media?.removeEventListener?.("change", sync);
  }, []);
  const reduced = !animated || systemReduced;
  const lock = useRef(0);
  const [reaction, reactTo] = useState<"garden" | "saved" | undefined>();
  useEffect(() => {
    if (!reaction) return;
    const timer = setTimeout(() => reactTo(undefined), 950);
    return () => clearTimeout(timer);
  }, [reaction]);
  const panel = useRef<HTMLDivElement>(null);
  const { plus, saved } = useStyle(user);
  const { companions } = useCompanionMedications();
  const blocked = [medication, ...(Array.isArray(cabinet) ? cabinet : [])]
    .flatMap((c) => [c?.brandName, c?.genericName])
    .filter((v): v is string => typeof v === "string" && v.length > 0)
    .concat(companions.filter(asNeeded).map((c) => c.name));
  const allowed = (e: Entry) =>
    !e.named ||
    (plus &&
      !blocked.some((b) => canonical(b) === canonical(e.label)) &&
      (!e.source || companions.some((c) => c.id === e.source && !asNeeded(c))));
  const dates = weekOf(selected),
    week = dates.map((k) => dayRecord(data, k));
  const day = getISODay(parseISO(selected)) - 1,
    current = week[day],
    dayName = DAYS[day].name;
  const effective = effectiveDate(data, today),
    first = Object.keys(data.plans).sort()[0];
  const future = selected > today,
    complete = current.stage === 4;
  const pose = complete ? "celebration" : current.done ? "pillbox" : "hello";
  const headline = complete
    ? `${dayName} is in full bloom!`
    : current.done
      ? `${dayName} is growing nicely`
      : selected === today
        ? greeting
        : `Hello, ${dayName}`;
  const aside = complete
    ? "Nicely recorded!"
    : current.done
      ? "Your garden is growing."
      : selected === today && returning
        ? "Welcome back. It’s good to see you."
        : "Hi, I’m Joti. So glad you’re here.";
  const entries = current.slots[period],
    pending = entries.filter((e) => !e.time && allowed(e));
  const total = current.all.length;
  useEffect(() => {
    if (!burst) return;
    const t = setTimeout(() => celebrate(false), 3000);
    return () => clearTimeout(t);
  }, [burst]);
  function choose(key: string) {
    reactTo(undefined);
    time("");
    select(key);
    open(true);
    pick(activePeriod(key));
    confirm(false);
    say("");
    edit("");
    setUndo([]);
    celebrate(false);
  }
  function apply(ids: string[], value: string | null, correction = false) {
    if (today !== todayKey() || future) return;
    if (
      value &&
      !correction &&
      ids.some((id) => current.all.find((e) => e.id === id)?.named) &&
      !isPremium(removeExpiredCachedPlus(user).subscription)
    ) {
      say("Plus access changed. Reopen Home to refresh.");
      return;
    }
    const next = record(
      data,
      selected,
      ids,
      value,
      plus,
      new Date(),
      correction,
    );
    if (!save(next) || !next) {
      lock.current = 0;
      say("");
      reactTo(undefined);
      celebrate(false);
      return;
    }
    edit("");
    confirm(false);
    time("");
    const fresh = value !== null && !correction;
    if (fresh) milestone("firstSave");
    setUndo(fresh ? ids : []);
    const finished = dayRecord(next, selected).stage === 4;
    const celebrateToday =
      fresh && finished && selected === today && celebrated !== today && markCelebrated(today);
    reactTo(value && !celebrateToday ? "saved" : undefined);
    celebrate(celebrateToday);
    open(!finished);
    say(
      !value
        ? "Check-in removed."
        : correction
          ? "Time updated."
          : finished
            ? "A flower opened for your check-ins."
            : `Saved · ${value}`,
    );

    if (fresh && haptics && isNativeCapacitor())
      void Haptics.impact({ style: ImpactStyle.Light }).catch(() =>
        console.warn("Bloom haptics unavailable"),
      );
  }
  function log(rows: Entry[]) {
    if (
      (rows.length === 1 && Date.now() - lock.current < 350) ||
      !rows.length ||
      rows.some((e) => !allowed(e))
    )
      return;
    lock.current = Date.now();
    apply(
      rows.map((e) => e.id),
      selected === today ? format(new Date(), "HH:mm") : at,
    );
  }
  const dialog = setup && (
    <Setup
      key={String(plus) + effective + JSON.stringify(data.plans)}
      initial={planFor(data, effective) ?? blank()}
      plus={plus}
      companions={companions}
      blocked={blocked}
      tomorrow={effective !== today}
      close={() => configure(false)}
      error={error}
      apply={(routine) => {
        const next = {
          ...data,
          plans: { ...data.plans, [effective]: routine },
        };
        if (today === todayKey() && save(next)) {
          if (!first) milestone("routine");
          choose(today);
          pick(activePeriod(today, next));
          configure(false);
          say(
            effective === today ? "Routine saved." : "Changes start tomorrow.",
          );
        }
      }}
    />
  );
  if (!first)
    return (
      <>
        <Welcome
          reduced={reduced}
          shirt={saved.shirt}
          start={() => configure(true)}
          hide={hide}
        />
        {dialog}
      </>
    );
  const canLog = !future && (selected === today || !!at);
  const selectDay = (i: number) => {
    if (i === day) open(!lidOpen);
    else choose(dates[i]);
  };
  return (
    <div className="jb" data-still={reduced} ref={panel}>
      {dialog}
      <section className="jb-top" aria-label="Bloom" style={tint(day)}>
        <div className="jb-line">
          {hasTrackerCard ? <strong className="text-sm">My weekly pillbox</strong> : <button
            className="jb-jump"
            onClick={
              openDose ??
              (() =>
                document
                  .getElementById("dose-countdown")
                  ?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" }))
            }
          >
            {openDose ? "Log GLP-1 dose" : "Dose tracker"}{" "}
            <ChevronRight size={16} />
          </button>}
          <button className="jb-control" onClick={() => configure(true)}>
            <Settings2 size={16} />
            Edit routine
          </button>
        </div>
        <div className="jb-hero">
          <div className="jb-joti">
            {selected === today && <Seasonal today={today} />}
            <BloomHalo count={current.stage} day={day} />
            <motion.div
              key={`${pose}-${complete ? day : ""}`}
              initial={reduced || !burst ? false : { scale: 0.9, y: 8 }}
              animate={
                reduced
                  ? { scale: 1, y: 0 }
                  : burst
                    ? {
                        scale: [0.9, 1.08, 1, 1.04, 1],
                        y: [8, -22, 0, -10, 0],
                        rotate: [0, -4, 3, -2, 0],
                      }
                    : { scale: 1, y: 0 }
              }
              transition={
                reduced ? {duration:0} : burst
                  ? { duration: 1.1 }
                  : { type: "spring", stiffness: 260, damping: 16 }
              }
            >
              <Joti shirt={saved.shirt} pose={pose}
                greeting={selected === today && !burst && !current.done && !message && !reaction ? returning ? "return" : "hello" : undefined}
                response={reaction} />
            </motion.div>
          </div>
          <div className="jb-words">
            <h2>{headline}</h2>
            <p>{aside}</p>
          </div>
        </div>

        <div className="jb-box" role="group" aria-label="Seven day pillbox">
          {DAYS.map((d, i) => {
            const open = i === day && lidOpen;
            const n = week[i].done;
            return (
              <button
                key={d.short}
                type="button"
                className={`jb-cell${i === day ? " is-selected" : ""}${open ? " is-open" : ""}`}
                style={tint(i)}
                aria-pressed={i === day}
                aria-label={`${d.name}${dates[i] === today ? ", today" : ""}, ${n} of ${week[i].all.length} ${week[i].all.length === 1 ? "check-in" : "check-ins"}, lid ${open ? "open" : "closed"}`}
                onClick={() => selectDay(i)}
              >
                <span className="jb-well">
                  {week[i].slots.map((slot, s) => (
                    <i
                      key={s}
                      className={
                        slot.length && slot.every((e) => e.time) ? "is-in" : ""
                      }
                    />
                  ))}
                </span>
                <span className="jb-lid">
                  <span className="jb-lid-face">
                    {week[i].stage === 4 && (
                      <Flower2 size={22} strokeWidth={2.2} aria-hidden />
                    )}
                  </span>
                </span>
                <span className="jb-lip">{d.short}</span>
              </button>
            );
          })}
        </div>

        <div className="jb-panel">
          <div className="jb-line jb-week">
            <button
              aria-label="Previous week"
              disabled={dates[0] <= first}
              onClick={() => choose(keyOf(addWeeks(parseISO(selected), -1)))}
            >
              <ChevronLeft />
            </button>
            <button onClick={() => choose(today)}>
              {format(parseISO(selected), "EEE, MMM d, yyyy")} ·{" "}
              {selected === today ? "Today" : "Go to today"}
            </button>
            <button
              aria-label="Next week"
              disabled={dates[6] >= today}
              onClick={() =>
                choose(
                  keyOf(addWeeks(parseISO(selected), 1)) > today
                    ? today
                    : keyOf(addWeeks(parseISO(selected), 1)),
                )
              }
            >
              <ChevronRight />
            </button>
          </div>
          <div className="jb-panel-head">
            <h3>My pillbox</h3>
            <p>
              {current.done} of {total} logged
            </p>
          </div>
          <div className="jb-slots">
            {SLOTS.map(({ name, icon: Icon }, s) => {
              const items = current.slots[s],
                done = items.filter((e) => e.time).length,
                filled = items.length > 0 && done === items.length;
              return (
                <button
                  key={name}
                  className={"jb-slot" + (filled ? " is-in" : "")}
                  aria-pressed={period === s}
                  onClick={() => {
                    pick(s);
                    setUndo([]);
                    confirm(false);
                    edit("");
                    say("");
                    time("");
                  }}
                >
                  <span className="jb-slot-icon">
                    <Icon size={21} />
                    {filled && (
                      <span className="jb-tick">
                        <Check size={12} />
                      </span>
                    )}
                  </span>
                  {name}
                  <small>
                    {items.length ? `${done}/${items.length}` : "—"}
                  </small>
                </button>
              );
            })}
          </div>
          <div className="jb-status">
            <p role="status" data-ack={reaction === "saved" || burst}>
              {message ||
                (future
                  ? "Preview only · future date"
                  : !entries.length
                    ? "No entries scheduled for this period."
                    : `${SLOTS[period].name} · Check-ins only, not doses.`)}
            </p>
            {!!undo.length && (
              <button onClick={() => apply(undo, null)}>Undo</button>
            )}
          </div>
          {selected < today && pending.length > 0 && !editing && (
            <label className="jb-line">
              Check-in time
              <input
                type="time"
                value={at}
                onChange={(e) => time(e.target.value)}
              />
            </label>
          )}
          {entries.map((e) => (
            <div className="jb-row" key={e.id}>
              <div className="jb-line">
                <span>
                  {e.label}
                  <small>{e.time ? `Logged at ${e.time}` : "Not logged"}</small>
                </span>
                {!future &&
                  (e.time ? (
                    <button
                      onClick={() => {
                        edit(e.id);
                        time(e.time);
                        confirm(false);
                      }}
                    >
                      Correct
                    </button>
                  ) : allowed(e) ? (
                    <button
                      disabled={!canLog || !!editing || confirming}
                      onClick={() => log([e])}
                    >
                      Log
                    </button>
                  ) : (
                    <small>{plus ? "Review routine" : "Plus paused"}</small>
                  ))}
              </div>
              {editing === e.id && (
                <div className="jb-line flex-wrap">
                  <input
                    aria-label="Correct time"
                    type="time"
                    value={at}
                    max={
                      selected === today
                        ? format(new Date(), "HH:mm")
                        : undefined
                    }
                    onChange={(ev) => time(ev.target.value)}
                  />
                  <button
                    disabled={
                      !at ||
                      (selected === today && at > format(new Date(), "HH:mm"))
                    }
                    onClick={() => apply([e.id], at, true)}
                  >
                    Save
                  </button>
                  <button onClick={() => apply([e.id], null)}>
                    Undo entry
                  </button>
                  <button
                    onClick={() => {
                      edit("");
                      time("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          ))}
          {error && <p role="alert">{error}</p>}
          {!future &&
            !editing &&
            pending.length > 1 &&
            (confirming ? (
              <>
                <p className="my-3">
                  Log all {pending.length} remaining{" "}
                  {SLOTS[period].name.toLowerCase()} check-ins for{" "}
                  {format(parseISO(selected), "MMM d")}?
                </p>
                <div className="jb-actions">
                  <button
                    className="jb-secondary"
                    onClick={() => confirm(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="jb-primary"
                    disabled={!canLog}
                    onClick={() => log(pending)}
                  >
                    Yes, log all
                  </button>
                </div>
              </>
            ) : (
              <button
                className="jb-primary w-full mt-3"
                disabled={!canLog}
                onClick={() => confirm(true)}
              >
                Log all {pending.length} remaining
              </button>
            ))}
        </div>
        {burst && !reduced && <Confetti />}
      </section>
      <Recap
        key={dates[0]}
        dates={dates}
        today={today}
        counts={week.map((d) => d.done)}
      />
      <Garden
        look={saved}
        week={week}
        onPick={(i) => {
          choose(dates[i]);
          reactTo("garden");
          panel.current?.querySelectorAll<HTMLButtonElement>(".jb-cell")[i]?.focus({preventScroll:true});
          panel.current?.scrollIntoView?.({
            behavior: reduced ? "auto" : "smooth",
          });
        }}
      />
      {plus && <Monthly />}
      <div className="jb-status">
        <p>Restore anytime in Settings → Appearance.</p>
        <button onClick={hide}>Hide Bloom</button>
      </div>
    </div>
  );
}
