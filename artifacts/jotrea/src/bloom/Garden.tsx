import { portrait, scenery } from "./Studio";
import { DAYS, IMG, POSES, Plant } from "./Art";
import type { dayRecord } from "./records";
export function Garden({
  week,
  look,
  onPick,
}: {
  look: { shirt: number; garden: number };
  week: ReturnType<typeof dayRecord>[];
  onPick: (i: number) => void;
}) {
  const total = week.reduce((n, d) => n + d.done, 0),
    bloomed = week.filter((d) => d.stage === 4).length;
  return (
    <section data-sky={look.garden === 0 ? "meadow" : "custom"} className="jb-garden" aria-labelledby="jb-garden-title">
      <div
        className="jb-garden-sky"
        style={look.garden ? scenery(look.garden) : undefined}
      >
        <div className="jb-garden-copy">
          <h2 id="jb-garden-title">Your week in flower</h2>
          <p>
            <strong>{total}</strong> {total === 1 ? "check-in" : "check-ins"}, <strong>{bloomed}</strong> in
            bloom
          </p>
        </div>
        <img
          src={portrait(look.shirt, "garden")}
          alt={POSES.garden}
          width={460}
          height={460}
        />
        {Array.from({ length: bloomed }, (_, i) => (
          <svg
            key={i}
            className="jb-butterfly"
            viewBox="0 0 24 20"
            aria-hidden
            style={{
              left: `${7 + ((i * 13) % 45)}%`,
              top: `${132 + ((i * 29) % 52)}px`,
              animationDelay: `${i * 0.06}s`,
            }}
          >
            <path
              d="M12 10C7-2 0 1 2 8c1 3 5 3 10 2-6 1-8 4-6 7 2 2 5-1 6-7Z"
              fill={DAYS[(i + 5) % 7].color}
            />
            <path
              d="M12 10c5-12 12-9 10-2-1 3-5 3-10 2 6 1 8 4 6 7-2 2-5-1-6-7Z"
              fill={DAYS[(i + 5) % 7].deep}
            />
          </svg>
        ))}
      </div>
      <div className="jb-bed">
        {DAYS.map((d, i) => {
          const n = week[i].done;
          return (
            <button
              key={d.short}
              type="button"
              aria-label={`Open ${d.name}, ${n} of ${week[i].all.length} ${week[i].all.length === 1 ? "check-in" : "check-ins"}`}
              onClick={() => onPick(i)}
            >
              <Plant day={i} stage={week[i].stage} />
              <span>{d.short}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
