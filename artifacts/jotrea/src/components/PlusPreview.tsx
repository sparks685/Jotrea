import { useState } from "react";
import { CalendarDays, Check, Crown, Flower2, Shirt } from "lucide-react";
import { gardens, portrait, scenery, shirts } from "@/bloom/Studio";
import { Plant } from "@/bloom/Art";
import { Joti } from "@/bloom/Joti";

const views = [
  { title: "Outfits", icon: Shirt },
  { title: "Gardens", icon: Flower2 },
  { title: "Monthly", icon: CalendarDays },
];
const colors = [
  ["#fff2dc", "#99ddc5", "#cbb8fa"],
  ["#8ed9ba", "#ffad86", "#b9a2ef"],
];

// Deliberately isolated from saved looks, health records and store actions.
export function PlusPreview() {
  const [view, show] = useState(0);
  const [shirt, dress] = useState(0);
  const [garden, grow] = useState(0);
  const choices = view === 0 ? shirts : gardens;
  const selected = view === 0 ? shirt : garden;
  return (
    <>
      <div className="plus-scene" style={scenery(garden)}>
        <span className="plus-sun" aria-hidden />
        <div className="plus-title">
          <h1>
            <Crown size={16} aria-hidden /> Jotrea Plus
          </h1>
          <h2 key={view}>
            {
              [
                "Make Joti yours.",
                "Your garden, your way.",
                "A month at a glance.",
              ][view]
            }
          </h2>
        </div>
        <div className="plus-bear" key={`${view}-${shirt}`}>
          {view === 0 ? (
            <Joti shirt={shirt} greeting="hello" pose="hello" />
          ) : (
            <img
              src={portrait(shirt, view === 1 ? "garden" : "pillbox")}
              alt={
                view === 1
                  ? "Joti tending a seedling"
                  : "Joti with the weekly pillbox"
              }
            />
          )}
        </div>
        <div key={garden} className="plus-flowers" aria-hidden>
          {[0, 2, 5, 6, 1].map((d) => (
            <Plant stage={4} day={d} key={d} />
          ))}
        </div>
      </div>
      <div className="plus-preview-body bg-card">
        <div className="plus-modes" role="group" aria-label="Preview feature">
          {views.map(({ title, icon: Icon }, i) => (
            <button
              key={title}
              type="button"
              aria-pressed={view === i}
              onClick={() => show(i)}
            >
              <Icon size={16} aria-hidden />
              {title}
            </button>
          ))}
        </div>
        {view === 2 ? (
          <div className="plus-sample" key="sample">
            <strong>Example month · April</strong>
            <p>
              Bloom <b>12 check-ins on 8 days</b>
            </p>
            <p>
              GLP-1 dose log <b>3 records</b>
            </p>
            <small>Check-ins and doses are counted separately.</small>
          </div>
        ) : (
          <>
            <div
              className="plus-swatches"
              role="group"
              aria-label={view ? "Garden sky" : "Two-leaf tee"}
            >
              {choices.map((name, i) => (
                <button
                  type="button"
                  key={name}
                  aria-pressed={selected === i}
                  onClick={() => (view ? grow(i) : dress(i))}
                >
                  <span style={{ background: colors[view][i] }}>
                    {i === selected && (
                      <Check size={15} strokeWidth={3} aria-hidden />
                    )}
                  </span>
                  {name}
                </button>
              ))}
            </div>
            <p
              aria-live="polite"
              className="text-xs text-center text-muted-foreground"
            >
              Preview only · {shirts[shirt]} tee & {gardens[garden]} sky
            </p>
          </>
        )}
      </div>
    </>
  );
}
