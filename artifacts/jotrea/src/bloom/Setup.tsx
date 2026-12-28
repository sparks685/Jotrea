import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Minus, Plus, Check } from "lucide-react";
import { Link } from "wouter";
import { DAYS, IMG, SLOTS } from "./Art";
import { asNeeded, canonical, validate, type Routine } from "./records";
import type { CompanionMedication } from "@/types";

function Days({
  value,
  onChange,
}: {
  value: number[];
  onChange: (days: number[]) => void;
}) {
  return (
    <div className="jb-days">
      <button
        type="button"
        onClick={() =>
          onChange(value.length === 7 ? [] : DAYS.map((_, i) => i))
        }
      >
        {value.length === 7 ? "Clear" : "Every day"}
      </button>
      <div>
        {DAYS.map((d, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={value.includes(i)}
            onClick={() =>
              onChange(
                value.includes(i)
                  ? value.filter((x) => x !== i)
                  : [...value, i],
              )
            }
          >
            {d.short}
          </button>
        ))}
      </div>
    </div>
  );
}

type Props = {
  initial: Routine;
  plus: boolean;
  companions: CompanionMedication[];
  blocked: string[];
  tomorrow: boolean;
  close: () => void;
  apply: (r: Routine) => void;
  error: string;
};
export function Setup({
  initial,
  plus,
  companions,
  blocked,
  tomorrow,
  close,
  apply,
  error,
}: Props) {
  const [plan, set] = useState(initial);
  const [review, setReview] = useState(false);
  const [warning, warn] = useState("");
  const { groups, names } = plan;
  function change(i: number, patch: Partial<Routine["names"][number]>) {
    set({
      ...plan,
      names: names.map((n, j) => (i === j ? { ...n, ...patch } : n)),
    });
  }
  function group(i: number, patch: Partial<Routine["groups"][number]>) {
    set({
      ...plan,
      groups: groups.map((g, j) => (i === j ? { ...g, ...patch } : g)),
    });
  }
  function add(c?: CompanionMedication) {
    set({
      ...plan,
      names: [
        ...names,
        { source: c?.id, name: c?.name ?? "", days: [], slot: -1 },
      ],
    });
  }
  const available = companions.filter(
    (c) =>
      !asNeeded(c) && !blocked.some((b) => canonical(b) === canonical(c.name)),
  );
  const rows = [
    ...groups.flatMap((g, i) =>
      g.count
        ? [{ label: `${g.count} unnamed check-in${g.count === 1 ? "" : "s"}`, days: g.days, slot: i }]
        : [],
    ),
    ...names.map((n) => ({ ...n, label: n.name })),
  ];
  const proceed = () => {
    const reason = validate(plan, plus ? blocked : []);
    if (
      reason ||
      (!rows.length &&
        !initial.names.length &&
        !initial.groups.some((g) => g.count))
    ) {
      warn(reason || "Add a count or a named item first.");
      return;
    }
    warn("");
    if (!review) {
      setReview(true);
      return;
    }
    apply({
      ...plan,
      names: names.map((n) => ({ ...n, name: n.name.trim() })),
    });
  };
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-[100]" />
        <Dialog.Content className="jb-setup">
          <div className="jb-line">
            <Dialog.Title className="text-xl font-bold">
              {review ? "Review your pillbox" : "Set up Bloom"}
            </Dialog.Title>
            <Dialog.Close aria-label="Close setup">
              <X />
            </Dialog.Close>
          </div>
          <Dialog.Description>
            Changes start{" "}
            {tomorrow ? "tomorrow to keep today’s records intact" : "today"}.
            Previous days stay as recorded.
          </Dialog.Description>
          <div key={String(review)} className="jb-edit">
            {review ? (
              <>
                <div className="jb-line">
                  <img alt="Joti" src={IMG + "pillbox.webp"} width={92} />
                  <strong className="text-lg">
                    Did we get everything you’d like to track?
                  </strong>
                </div>
                {rows.map((r, i) => (
                  <div key={i} className="jb-item">
                    <b>
                      {SLOTS[r.slot].name} · {r.label}
                    </b>
                    <p>
                      {DAYS.filter((_, i) => r.days.includes(i))
                        .map((d) => d.short)
                        .join(", ")}
                    </p>
                  </div>
                ))}
                {!rows.length && (
                  <p>
                    Your routine will pause. Your history will still be
                    available.
                  </p>
                )}
                <button type="button" onClick={() => setReview(false)}>
                  No, reselect or add items
                </button>
              </>
            ) : (
              <>
                <h3>Unnamed check-ins</h3>
                <p>
                  Track check-ins without entering medication names. Count check-ins,
                  not pills or doses. Leave out as-needed items and anything you
                  already track by name or in your dose log.
                </p>
                {groups.map((g, i) => {
                  const { name, icon: Icon } = SLOTS[i];
                  return (
                    <section key={i} aria-label={name} className="jb-item">
                      <div className="jb-line">
                        <b className="flex items-center gap-2">
                          <Icon size={17} />
                          {name}
                        </b>
                        <div className="flex items-center gap-2">
                          <button
                            aria-label={`Decrease ${name}`}
                            disabled={!g.count}
                            onClick={() => group(i, { count: g.count - 1 })}
                          >
                            <Minus size={16} />
                          </button>
                          <strong>{g.count}</strong>
                          <button
                            aria-label={`Increase ${name}`}
                            disabled={g.count >= 99}
                            onClick={() => group(i, { count: g.count + 1 })}
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                      </div>
                      {!!g.count && (
                        <Days
                          value={g.days}
                          onChange={(days) => group(i, { days })}
                        />
                      )}
                    </section>
                  );
                })}
                <h3>Named check-ins · Jotrea Plus</h3>
                {plus ? (
                  <>
                    <p>
                      Choose a companion from Medication Cabinet or type a name.
                      Select the period and days yourself. This copies the name
                      only; review Bloom after Cabinet changes.
                    </p>
                    {available.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => add(c)}
                        className="jb-item w-full text-left"
                      >
                        <b>+ {c.name}</b>
                        <p>
                          {c.dose} · {c.frequency} · {c.timeOfDay}
                        </p>
                      </button>
                    ))}
                    <p>GLP-1 trackers and as-needed entries stay separate.</p>
                  </>
                ) : (
                  <p>
                    <Link className="underline" href="/plus">
                      Explore Jotrea Plus
                    </Link>{" "}
                    to use Medication Cabinet or enter names. Saved history
                    stays available. Named check-ins are paused.
                  </p>
                )}
                {names.map((n, i) => (
                  <section
                    key={i}
                    aria-label={`Item ${i + 1}`}
                    className="jb-item"
                  >
                    <div className="jb-line">
                      <input
                        disabled={!plus || !!n.source}
                        placeholder="Medication name"
                        autoComplete="off"
                        spellCheck={false}
                        aria-label={`Name ${i + 1}`}
                        maxLength={80}
                        value={n.name}
                        onChange={(e) => change(i, { name: e.target.value })}
                      />
                      <button
                        onClick={() =>
                          set({
                            ...plan,
                            names: names.filter((_, j) => i !== j),
                          })
                        }
                      >
                        Remove
                      </button>
                    </div>
                    {n.source && !available.some((c) => c.id === n.source) && (
                      <p role="alert">
                        No longer available in Cabinet. Remove this item to
                        continue.
                      </p>
                    )}
                    {plus && (
                      <>
                        <select
                          aria-label={`Period ${i + 1}`}
                          value={n.slot}
                          onChange={(e) =>
                            change(i, { slot: Number(e.target.value) })
                          }
                        >
                          <option value={-1}>Choose period</option>
                          {SLOTS.map((s, i) => (
                            <option key={i} value={i}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <Days
                          value={n.days}
                          onChange={(days) => change(i, { days })}
                        />
                      </>
                    )}
                  </section>
                ))}
                {plus && <button onClick={() => add()}>+ Add manually</button>}
              </>
            )}
          </div>
          {(warning || error) && <p role="alert">{warning || error}</p>}
          <button
            className="jb-save"
            disabled={
              plus &&
              names.some(
                (n) => n.source && !available.some((c) => c.id === n.source),
              )
            }
            onClick={proceed}
          >
            {review ? (
              <>
                <Check size={18} />
                Yes, save routine
              </>
            ) : (
              "Review routine"
            )}
          </button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
