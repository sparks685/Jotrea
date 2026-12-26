import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { schema, todayKey, type Records } from "./records";
const KEY = "jotrea_bloom_v1";
const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return "unavailable";
  }
};
function subscribe(refresh: () => void) {
  const onChange = (e: StorageEvent) => {
    if (!e.key || e.key === KEY) refresh();
  };
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}
export function useBloom() {
  const raw = useSyncExternalStore(subscribe, read);
  const data = useMemo(() => {
    try {
      return schema.parse(
        raw === null ? { plans: {}, logs: {} } : JSON.parse(raw),
      );
    } catch {
      return null;
    }
  }, [raw]);
  const [error, setError] = useState("");
  function save(next: Records | null) {
    if (!next || !data || raw !== read()) {
      setError("Not saved. Check the latest entries and time, then try again.");
      return false;
    }
    try {
      const newValue = JSON.stringify(next);
      localStorage.setItem(KEY, newValue);
      if (read() !== newValue) throw Error("Check-in not persisted");
      window.dispatchEvent(new StorageEvent("storage", { key: KEY, newValue }));
      setError("");
      return true;
    } catch {
      setError("Not saved. Check available device storage and try again.");
      return false;
    }
  }
  return { data, error, save };
}
export function useLocalToday() {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      window.clearTimeout(timer);
      setToday(todayKey());
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 0);
      timer = window.setTimeout(
        refresh,
        Math.max(100, Math.min(60000, midnight.getTime() - Date.now() + 50)),
      );
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  return today;
}
