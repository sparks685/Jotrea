import { Studio, Monthly, useStyle } from "./Studio";
import { useUser } from "@/hooks/useMedication";
import { useLocalStorage } from "@/hooks/useLocalStorage";
export const visibilityKey = "jotrea_bloom_visible";
export const motionKey = "jotrea_bloom_motion";
export const hapticKey = "jotrea_bloom_haptics";
export function BloomSettings() {
  const { user } = useUser();
  const { plus } = useStyle(user);
  const [visible, show] = useLocalStorage(visibilityKey, true);
  const [motion, animate] = useLocalStorage(motionKey, true);
  const [haptics, toggle] = useLocalStorage(hapticKey, true);
  const [seasonal, setSeasonal] = useLocalStorage("jotrea_seasonal", true);
  return (
    <>
      <label className="flex justify-between items-center text-sm min-h-11">
        Show Bloom on Home
        <input
          className="size-5"
          type="checkbox"
          checked={visible}
          onChange={(e) => show(e.target.checked)}
        />
      </label>
      <label className="flex justify-between items-center text-sm min-h-11">
        Bloom animations
        <input className="size-5" type="checkbox" checked={motion}
          onChange={(e) => animate(e.target.checked)} />
      </label>
      <label className="flex justify-between items-center text-sm min-h-11">
        Bloom haptics on supported devices
        <input
          className="size-5"
          type="checkbox"
          checked={haptics}
          onChange={(e) => toggle(e.target.checked)}
        />
      </label>
      <label className="flex justify-between items-center text-sm min-h-11">
        Seasonal garden accents
        <input
          className="size-5"
          type="checkbox"
          checked={seasonal}
          onChange={(e) => setSeasonal(e.target.checked)}
        />
      </label>
      <Studio key={String(plus)} user={user} />
      {plus && <Monthly />}
    </>
  );
}
