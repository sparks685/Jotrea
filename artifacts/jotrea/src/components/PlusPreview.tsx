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

type Look = { shirt: number; garden: number };

export function PlusPreview({ saved, onSave, accessUnavailable }: {
  saved?: Look;
  onSave?: (look: Look) => boolean;
  accessUnavailable: boolean;
}) {
  const [view, show] = useState(0);
  const [draft, setDraft] = useState<Look | null>(null);
  const [note, setNote] = useState("");
  const { shirt, garden } = draft ?? saved ?? { shirt: 0, garden: 0 };
  const hasChanges = saved && (shirt !== saved.shirt || garden !== saved.garden);
  function savePreview() {
    if (!onSave) return;
    if (navigator.onLine === false) {
      setNote("You’re offline. Reconnect to save this look.");
    } else if (!onSave({ shirt, garden })) {
      setNote("Look not saved. Check your Plus access and device storage.");
    } else {
      setDraft(null);
      setNote("Look saved on this device.");
    }
  }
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
                "Make Jotrea yours.",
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
        <p className="text-center text-sm font-semibold text-foreground mb-3">More organization, deeper insights, and a little more Joti.</p>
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
                  onClick={() => {
                    setNote("");
                    setDraft(view ? { shirt, garden: i } : { shirt: i, garden });
                  }}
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
              {onSave ? "Preview" : "Preview only"} · {shirts[shirt]} tee & {gardens[garden]} sky
            </p>
            {onSave && (
              <button
                type="button"
                className="mt-3 w-full min-h-11 rounded-xl bg-[#224d44] text-white text-sm font-semibold"
                onClick={savePreview}
              >
                Save this look
              </button>
            )}
            {hasChanges && (
              <button
                type="button"
                className="w-full min-h-11 text-sm font-semibold text-foreground"
                onClick={() => {
                  setDraft(null);
                  setNote("");
                }}
              >
                Discard preview
              </button>
            )}
            <p role="status" className="mt-2 empty:hidden text-center text-xs text-foreground">
              {accessUnavailable ? "Active Plus access is required to save a look." : onSave && note}
            </p>
          </>
        )}
      </div>
    </>
  );
}
