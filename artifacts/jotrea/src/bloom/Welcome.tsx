import { Joti } from "./Joti";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { useEffect, useState } from "react";
import { Leaf, Snowflake, Sun, Flower2 } from "lucide-react";
import { useLocalStorage } from "@/hooks/useLocalStorage";


const invitation = "jotrea_joti_intro";
export function inviteJoti() {
  try {
    if (
      !localStorage.getItem(invitation) &&
      !localStorage.getItem("jotrea_bloom_v1")
    )
      localStorage.setItem(invitation, "new");
  } catch {
    /* Setup remains available manually. */
  }
}
export function Welcome({
  reduced,
  shirt,
  start,
  hide,
}: {
  reduced?: boolean;
  shirt: number;
  start: () => void;
  hide: () => void;
}) {
  const [intro, setIntro] = useState(() => {
    try {
      return localStorage.getItem(invitation) === "new";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (intro)
      try {
        localStorage.setItem(invitation, "seen");
      } catch {
        /* optional */
      }
  }, [intro]);
  return (
    <section data-still={reduced} className="jb jb-intro" aria-label="Bloom pillbox">
      <Joti shirt={shirt} pose="hello" greeting={intro ? "return" : "hello"} />
      <div>
        <h2>{intro ? "Welcome to Bloom!" : "Bloom pillbox"}</h2>
        <p>
          {intro
            ? "Your tracker is ready. Want a weekly pillbox and a garden that grows with your check-ins?"
            : "A colorful pillbox and a garden that grows with your check-ins."}
        </p>
        <button
          className="jb-primary"
          onClick={() => {
            setIntro(false);
            start();
          }}
        >
          {intro ? "Set up my pillbox" : "Set up Bloom"}
        </button>
        {intro && (
          <button className="jb-later" onClick={hide}>
            Maybe later
          </button>
        )}
        {intro && (
          <small className="block text-xs">
            Reopen in Settings → Appearance.
          </small>
        )}
      </div>
      <button
        className="jb-hide"
        aria-label="Hide Bloom until enabled in Settings"
        onClick={hide}
      >
        ×
      </button>
    </section>
  );
}
export function useGreeting(today: string) {
  const [hour, setHour] = useState(() => new Date().getHours());
  const [returning, setReturning] = useState(false);
  useEffect(() => {
    const refresh = () => {
      if (document.hidden || format(new Date(), "yyyy-MM-dd") !== today) return;
      setHour(new Date().getHours());
      try {
        const key = "jotrea_joti_visit",
          previous = localStorage.getItem(key);
        if (previous === today) return;
        if (
          previous &&
          differenceInCalendarDays(parseISO(today), parseISO(previous)) >= 3
        )
          setReturning(true);
        localStorage.setItem(key, today);
      } catch {
        /* No persistent greeting history. */
      }
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [today]);
  return {
    greeting:
      hour < 12
        ? "Morning sunshine!"
        : hour < 18
          ? "Hello, afternoon!"
          : "Evening, friend!",
    returning,
  };
}
export function Seasonal({ today }: { today: string }) {
  const [enabled] = useLocalStorage("jotrea_seasonal", true);
  const date = parseISO(today);
  if (!enabled || date.getDate() % 7 !== 0) return null;
  const Icon = [Snowflake, Flower2, Sun, Leaf][
    Math.floor(((date.getMonth() + 1) % 12) / 3)
  ];
  return <Icon aria-hidden className="jb-season" />;
}
export function Recap({
  dates,
  today,
  counts,
}: {
  dates: string[];
  today: string;
  counts: number[];
}) {
  const [closed, close] = useLocalStorage("jotrea_closed_week", "");
  const [manual, show] = useState<boolean | null>(null);
  const days = counts.filter(Boolean).length,
    total = counts.reduce((a, b) => a + b, 0);
  const sunday = dates[6] === today;
  const expanded = manual ?? (sunday && closed !== today);
  const title = `${format(parseISO(dates[0]), "MMM d")} – ${format(parseISO(dates[6]), "MMM d")}`;
  return (
    <section className="jb-recap" aria-label="Garden recap">
      <button
        aria-expanded={expanded}
        onClick={() => {
          if (expanded && sunday) close(today);
          show(!expanded);
        }}
      >
        <span>
          {expanded ? "Garden recap" : "View recap"} · {title}
        </span>
        <span>{expanded ? "Dismiss" : "Open"}</span>
      </button>
      {expanded && (
        <p>
          {total
            ? `${total} check-in${total === 1 ? "" : "s"} recorded across ${days} ${days === 1 ? "day" : "days"}. ${sunday ? "Thanks for tending your garden!" : ""}`
            : "No check-ins recorded for this week."}
        </p>
      )}
    </section>
  );
}
