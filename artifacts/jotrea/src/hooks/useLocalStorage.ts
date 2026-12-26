import { useState, useEffect } from "react";

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(error);
      return initialValue;
    }
  });

  const setValue = (value: T | ((val: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      const serialized = JSON.stringify(valueToStore);
      window.localStorage.setItem(key, serialized);
      if (window.localStorage.getItem(key) !== serialized) return false;
      setStoredValue(valueToStore);
      // Notify every other useLocalStorage instance on the same page.
      // The native `storage` event only fires cross-tab, so we dispatch a
      // synthetic one here so sibling components (e.g. App.tsx) stay in sync.
      window.dispatchEvent(new StorageEvent("storage", { key, newValue: serialized }));
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  };

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === key && e.newValue) {
        setStoredValue(JSON.parse(e.newValue));
      }
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [key]);

  return [storedValue, setValue] as const;
}
