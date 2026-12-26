import { useMemo } from "react";
import type { CSSProperties } from "react";
import { motion } from "framer-motion";
import { Moon, Sun, Sunrise, Sunset } from "lucide-react";
export const DAYS = [
  {
    short: "Mon",
    name: "Monday",
    color: "#f27a9b",
    deep: "#c94470",
    petals: 6,
  },
  {
    short: "Tue",
    name: "Tuesday",
    color: "#f99a5e",
    deep: "#d5662a",
    petals: 8,
  },
  {
    short: "Wed",
    name: "Wednesday",
    color: "#f7c948",
    deep: "#cf9512",
    petals: 7,
  },
  {
    short: "Thu",
    name: "Thursday",
    color: "#84cb7c",
    deep: "#4c9a4b",
    petals: 5,
  },
  {
    short: "Fri",
    name: "Friday",
    color: "#54c4bf",
    deep: "#22908d",
    petals: 8,
  },
  {
    short: "Sat",
    name: "Saturday",
    color: "#79a5f2",
    deep: "#4672c9",
    petals: 6,
  },
  {
    short: "Sun",
    name: "Sunday",
    color: "#b18fe8",
    deep: "#7f59c0",
    petals: 7,
  },
];
export const SLOTS = [
  { name: "Morning", icon: Sunrise },
  { name: "Lunch", icon: Sun },
  { name: "Evening", icon: Sunset },
  { name: "Bedtime", icon: Moon },
];
export const IMG = `${import.meta.env.BASE_URL.replace(/\/?$/, "/")}images/bloom/`;
export const POSES = {
  hello: "Joti, a plush honey bear, waving hello",
  pillbox: "Joti holding a rainbow pillbox",
  celebration: "Joti clapping with delight",
  garden: "Joti watering a seedling",
};
export const tint = (day: number) =>
  ({ "--day": DAYS[day].color, "--deep": DAYS[day].deep }) as CSSProperties;

export function BloomHalo({ count, day }: { count: number; day: number }) {
  return (
    <svg
      className="jb-halo"
      viewBox="-110 -110 220 220"
      aria-hidden
      style={tint(day)}
    >
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 30})`}>
          <ellipse
            className="jb-halo-petal"
            cx="0"
            cy="-66"
            rx="22"
            ry="42"
            style={{
              transform: `scale(${i % 4 < count ? 1 : 0.42})`,
              opacity: i % 4 < count ? 0.82 : 0.3,
              transitionDelay: `${i * 22}ms`,
            }}
          />
        </g>
      ))}
      <circle r="58" fill="#fff6d9" />
    </svg>
  );
}

export function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 54 }, (_, i) => {
        const angle = ((i * 137.5) % 360) * (Math.PI / 180);
        const reach = 80 + ((i * 47) % 130);
        return {
          x: Math.cos(angle) * reach,
          up: Math.sin(angle) * reach - 110,
          fall: 330 + ((i * 61) % 260),
          spin: ((i * 83) % 720) - 360,
          color: DAYS[i % 7].color,
          shape: i % 3,
          delay: (i % 9) * 0.025,
        };
      }),
    [],
  );
  return (
    <div className="jb-confetti" aria-hidden>
      {pieces.map((p, i) => (
        <motion.i
          key={i}
          className={`jb-piece jb-piece-${p.shape}`}
          style={{ background: p.color }}
          initial={{ x: 0, y: 0, scale: 0, rotate: 0, opacity: 1 }}
          animate={{
            x: [0, p.x, p.x * 1.2],
            y: [0, p.up, p.fall],
            scale: [0, 1, 0.9],
            rotate: [0, p.spin / 2, p.spin],
            opacity: [1, 1, 0],
          }}
          transition={{
            duration: 2.5,
            delay: p.delay,
            times: [0, 0.28, 1],
            ease: ["easeOut", "easeIn"],
          }}
        />
      ))}
    </div>
  );
}

export function Plant({ day, stage }: { day: number; stage: number }) {
  const { color, deep, petals } = DAYS[day];
  const lift = [0, 20, 36, 50, 62 - (day % 3) * 5][stage];
  return (
    <svg viewBox="0 0 50 100" className="jb-plant" aria-hidden>
      <ellipse cx="25" cy="95" rx="15" ry="5" fill="#6d4638" />
      {stage === 0 && <ellipse cx="25" cy="91" rx="4" ry="3" fill="#f3d9a6" />}
      <rect
        className="jb-grow"
        x="23.4"
        y="28"
        width="3.2"
        height="66"
        rx="1.6"
        fill="#3f8a55"
        style={{ transform: `scaleY(${lift / 66})` }}
      />
      <g
        className="jb-grow"
        style={{
          transform: `translateY(${stage > 1 ? 0 : 8}px) scale(${stage > 1 ? 1 : 0})`,
        }}
      >
        <path d="M25 82C12 82 8 73 7 67c11 0 17 6 18 15Z" fill="#5aaa67" />
        <path d="M25 76c12 0 17-8 18-14-11 0-17 6-18 14Z" fill="#79c274" />
      </g>
      <g
        className="jb-head"
        style={{ transform: `translateY(${94 - lift}px)` }}
      >
        {stage > 0 && stage < 3 && (
          <>
            <path d="M25 2C15 2 12-5 11-10c9 0 14 5 14 12Z" fill="#79c274" />
            <path d="M25 2C35 2 38-5 39-10c-9 0-14 5-14 12Z" fill="#5aaa67" />
          </>
        )}
        {stage === 3 && (
          <>
            <path d="M25-15c9 7 9 15 0 19-9-4-9-12 0-19Z" fill={color} />
            <path
              d="M16-3c1 8 5 9 9 9s8-1 9-9c-4 5-6 5-9 2-3 3-5 3-9-2Z"
              fill="#5aaa67"
            />
          </>
        )}
        {stage === 4 && (
          <g className="jb-flower">
            {Array.from({ length: petals }, (_, i) => (
              <ellipse
                key={i}
                cx="25"
                cy="-10"
                rx={petals > 6 ? 5 : 7}
                ry="10"
                fill={i % 2 ? color : deep}
                fillOpacity={i % 2 ? 1 : 0.8}
                transform={`rotate(${(i * 360) / petals} 25 0)`}
              />
            ))}
            <circle cx="25" cy="0" r="6.5" fill="#fff0bd" />
            <circle cx="25" cy="0" r="3" fill="#dc9c36" />
          </g>
        )}
      </g>
    </svg>
  );
}
