import './_group.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Check, Flower2, Home, Moon, RotateCcw, Sprout, Sun, Sunrise, Sunset, Syringe, Undo2,
} from 'lucide-react';

/* Fictional, in-memory sample data. Nothing here is saved or sent anywhere. */
const DAYS = [
  { short: 'Mon', name: 'Monday', color: '#f27a9b', deep: '#c94470', petals: 6 },
  { short: 'Tue', name: 'Tuesday', color: '#f99a5e', deep: '#d5662a', petals: 8 },
  { short: 'Wed', name: 'Wednesday', color: '#f7c948', deep: '#cf9512', petals: 7 },
  { short: 'Thu', name: 'Thursday', color: '#84cb7c', deep: '#4c9a4b', petals: 5 },
  { short: 'Fri', name: 'Friday', color: '#54c4bf', deep: '#22908d', petals: 8 },
  { short: 'Sat', name: 'Saturday', color: '#79a5f2', deep: '#4672c9', petals: 6 },
  { short: 'Sun', name: 'Sunday', color: '#b18fe8', deep: '#7f59c0', petals: 7 },
];
const SLOTS = [
  { name: 'Morning', icon: Sunrise },
  { name: 'Lunch', icon: Sun },
  { name: 'Evening', icon: Sunset },
  { name: 'Bedtime', icon: Moon },
];
const TODAY = 2;
const initialLogs = (): boolean[][] =>
  DAYS.map((_, d) => SLOTS.map((__, s) => d < TODAY || (d === TODAY && s < 3)));

type LogAction = { day: number; slots: number[] };
type Section = 'bloom' | 'garden' | 'dose';

const IMG = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}images/bloom/`;
const POSES = {
  hello: 'Joti, a plush honey bear, waving hello',
  pillbox: 'Joti holding a rainbow pillbox',
  celebration: 'Joti clapping with delight',
  garden: 'Joti watering a seedling',
};
const tint = (day: number) =>
  ({ '--day': DAYS[day].color, '--deep': DAYS[day].deep }) as CSSProperties;

function BloomHalo({ count, day }: { count: number; day: number }) {
  return (
    <svg className="jb-halo" viewBox="-110 -110 220 220" aria-hidden style={tint(day)}>
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i} transform={`rotate(${i * 30})`}>
          <ellipse
            className="jb-halo-petal"
            cx="0" cy="-66" rx="22" ry="42"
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

function Confetti() {
  const pieces = useMemo(
    () => Array.from({ length: 54 }, (_, i) => {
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
          transition={{ duration: 2.5, delay: p.delay, times: [0, 0.28, 1], ease: ['easeOut', 'easeIn'] }}
        />
      ))}
    </div>
  );
}

function Plant({ day, stage }: { day: number; stage: number }) {
  const { color, deep, petals } = DAYS[day];
  const lift = [0, 20, 36, 50, 62 - (day % 3) * 5][stage];
  return (
    <svg viewBox="0 0 50 100" className="jb-plant" aria-hidden>
      <ellipse cx="25" cy="95" rx="15" ry="5" fill="#6d4638" />
      {stage === 0 && <ellipse cx="25" cy="91" rx="4" ry="3" fill="#f3d9a6" />}
      <rect className="jb-grow" x="23.4" y="28" width="3.2" height="66" rx="1.6" fill="#3f8a55" style={{ transform: `scaleY(${lift / 66})` }} />
      <g className="jb-grow" style={{ transform: `translateY(${stage > 1 ? 0 : 8}px) scale(${stage > 1 ? 1 : 0})` }}>
        <path d="M25 82C12 82 8 73 7 67c11 0 17 6 18 15Z" fill="#5aaa67" />
        <path d="M25 76c12 0 17-8 18-14-11 0-17 6-18 14Z" fill="#79c274" />
      </g>
      <g className="jb-head" style={{ transform: `translateY(${94 - lift}px)` }}>
        {stage > 0 && stage < 3 && (
          <>
            <path d="M25 2C15 2 12-5 11-10c9 0 14 5 14 12Z" fill="#79c274" />
            <path d="M25 2C35 2 38-5 39-10c-9 0-14 5-14 12Z" fill="#5aaa67" />
          </>
        )}
        {stage === 3 && (
          <>
            <path d="M25-15c9 7 9 15 0 19-9-4-9-12 0-19Z" fill={color} />
            <path d="M16-3c1 8 5 9 9 9s8-1 9-9c-4 5-6 5-9 2-3 3-5 3-9-2Z" fill="#5aaa67" />
          </>
        )}
        {stage === 4 && (
          <g className="jb-flower">
            {Array.from({ length: petals }, (_, i) => (
              <ellipse
                key={i} cx="25" cy="-10" rx={petals > 6 ? 5 : 7} ry="10"
                fill={i % 2 ? color : deep} fillOpacity={i % 2 ? 1 : 0.8}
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

function DoseRing({ logged }: { logged: boolean }) {
  const c = 2 * Math.PI * 42;
  return (
    <div className="jb-ring">
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="42" fill="none" stroke="#f4e5d3" strokeWidth="9" />
        <circle
          className="jb-ring-line" cx="50" cy="50" r="42" fill="none"
          stroke={logged ? '#6faa8f' : '#d6a26a'} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={logged ? c * 0.97 : 0}
        />
      </svg>
      <div>
        <strong>{logged ? '7' : 'Today'}</strong>
        <span>{logged ? 'days' : 'due'}</span>
      </div>
    </div>
  );
}

export function Bloom() {
  const reduced = useReducedMotion();
  const [logs, setLogs] = useState(initialLogs);
  const logsRef = useRef(logs);
  const [day, setDay] = useState(TODAY);
  const [lidOpen, setLidOpen] = useState(true);
  const [history, setHistory] = useState<LogAction[]>([]);
  const [duplicate, setDuplicate] = useState<LogAction | null>(null);
  const [message, setMessage] = useState('Three check-ins in. Bedtime is ready when you are.');
  const [confirming, setConfirming] = useState(false);
  const [touched, setTouched] = useState(false);
  const [burst, setBurst] = useState(0);
  const [doseLogged, setDoseLogged] = useState(false);
  const [section, setSection] = useState<Section>('bloom');
  const primaryLock = useRef(0);
  const navHold = useRef(0);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const sections = useRef<Record<Section, HTMLElement | null>>({ bloom: null, garden: null, dose: null });

  const current = logs[day];
  const count = current.filter(Boolean).length;
  const complete = count === 4;
  const remaining = 4 - count;
  const next = current.indexOf(false);
  const total = logs.flat().filter(Boolean).length;
  const bloomed = logs.filter((d) => d.every(Boolean)).length;
  const dayName = DAYS[day].name;
  const pose = complete ? 'celebration' : touched ? 'pillbox' : 'hello';
  const undoTarget = duplicate ?? history[history.length - 1];

  useEffect(() => {
    Object.keys(POSES).forEach((p) => { new Image().src = `${IMG}${p}.webp`; });
  }, []);

  useEffect(() => {
    if (!burst) return;
    const t = window.setTimeout(() => setBurst(0), 3000);
    return () => window.clearTimeout(t);
  }, [burst]);

  useEffect(() => {
    if (confirming) confirmRef.current?.focus({ preventScroll: true });
  }, [confirming]);

  useEffect(() => {
    const onScroll = () => {
      if (Date.now() < navHold.current) return;
      const line = window.innerHeight * 0.5;
      const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const { garden, dose } = sections.current;
      if (atEnd || (dose && dose.getBoundingClientRect().top < line)) setSection('dose');
      else if (garden && garden.getBoundingClientRect().top < line) setSection('garden');
      else setSection('bloom');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const goTo = (target: Section) => {
    // A tapped tab stays active while the page glides to it.
    navHold.current = Date.now() + 1000;
    setSection(target);
    const behavior = reduced ? 'auto' : 'smooth';
    if (target === 'bloom') window.scrollTo({ top: 0, behavior });
    else sections.current[target]?.scrollIntoView({ behavior, block: 'start' });
  };

  const commit = (value: boolean[][]) => {
    logsRef.current = value;
    setLogs(value);
  };

  const selectDay = (d: number) => {
    setConfirming(false);
    setDuplicate(null);
    if (d === day) {
      setLidOpen((o) => !o);
      return;
    }
    const n = logs[d].filter(Boolean).length;
    setBurst(0);
    setDay(d);
    setLidOpen(true);
    setTouched(true);
    setMessage(
      n === 4 ? `${DAYS[d].name} is already blooming.`
        : n === 0 ? `${DAYS[d].name} is open. Start wherever you like.`
          : `${DAYS[d].name} has ${n} of 4 check-ins.`,
    );
  };

  const log = (slots: number[]) => {
    const fresh = slots.filter((s) => !logsRef.current[day][s]);
    setTouched(true);
    setConfirming(false);
    if (fresh.length === 0) {
      setDuplicate({ day, slots });
      setMessage(`${SLOTS[slots[0]].name} is already in, so it counts once.`);
      return;
    }
    const updated = logsRef.current.map((row, d) =>
      d === day ? row.map((v, s) => v || fresh.includes(s)) : row);
    commit(updated);
    setDuplicate(null);
    setHistory((h) => [...h, { day, slots: fresh }]);
    if (updated[day].every(Boolean)) {
      setLidOpen(false);
      setMessage(`${dayName} is complete. A new flower just opened.`);
      setBurst((b) => b + 1);
    } else {
      setLidOpen(true);
      setMessage(`${SLOTS[fresh[0]].name} is in. Your ${dayName} plant grew.`);
    }
  };

  const undo = () => {
    if (!undoTarget) return;
    const { day: d, slots } = undoTarget;
    commit(logsRef.current.map((row, i) =>
      i === d ? row.map((v, s) => (slots.includes(s) ? false : v)) : row));
    setHistory((h) => (duplicate
      ? h.map((a) => (a.day === d ? { ...a, slots: a.slots.filter((s) => !slots.includes(s)) } : a)).filter((a) => a.slots.length)
      : h.slice(0, -1)));
    setDuplicate(null);
    setConfirming(false);
    setBurst(0);
    setDay(d);
    setLidOpen(true);
    setMessage(`${slots.length === 1 ? SLOTS[slots[0]].name : `${slots.length} check-ins`} undone for ${DAYS[d].name}.`);
    primaryRef.current?.focus({ preventScroll: true });
  };

  const primary = () => {
    // Swallow accidental double taps so they never log the following check-in.
    if (Date.now() - primaryLock.current < 500) return;
    primaryLock.current = Date.now();
    if (complete) goTo('garden');
    else log([next]);
  };

  const closeConfirm = () => {
    setMessage(`No rush. ${dayName} is still open.`);
    setConfirming(false);
    window.setTimeout(() => primaryRef.current?.focus({ preventScroll: true }), 0);
  };

  const reset = () => {
    commit(initialLogs());
    setDay(TODAY); setLidOpen(true); setHistory([]); setDuplicate(null); setConfirming(false);
    setTouched(false); setBurst(0); setDoseLogged(false);
    setMessage('Three check-ins in. Bedtime is ready when you are.');
    goTo('bloom');
  };

  const headline = complete ? `${dayName} is in full bloom!`
    : remaining === 1 ? `One more and ${dayName} blooms`
      : count === 0 ? `A fresh start for ${dayName}`
        : `${dayName} is growing nicely`;
  const aside = complete ? 'All four are in. Look at you go!'
    : touched ? 'I’ve got the box. You pick the moment.'
      : 'Hi, I’m Joti. So glad you’re here.';

  return (
    <div className="jb">
      <style>{styles}</style>
      <main>
        <section className="jb-top" ref={(el) => { sections.current.bloom = el; }} aria-label="Bloom" style={tint(day)}>
          <header className="jb-header">
            <div>
              <h1>Good evening</h1>
              <p>Wegovy · 0.25 mg</p>
            </div>
            <span className="jb-chip">Once weekly</span>
          </header>

          <div className="jb-hero">
            <div className="jb-joti">
              <BloomHalo count={count} day={day} />
              <motion.div
                key={`${pose}-${complete ? day : ''}`}
                initial={reduced ? false : { scale: 0.9, y: 8 }}
                animate={reduced ? { scale: 1, y: 0 }
                  : complete ? { scale: [0.9, 1.08, 1, 1.04, 1], y: [8, -22, 0, -10, 0], rotate: [0, -4, 3, -2, 0] }
                    : { scale: 1, y: 0 }}
                transition={complete ? { duration: 1.1 } : { type: 'spring', stiffness: 260, damping: 16 }}
              >
                <img src={`${IMG}${pose}.webp`} alt={POSES[pose]} width={460} height={460} />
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
              const n = logs[i].filter(Boolean).length;
              return (
                <button
                  key={d.short}
                  type="button"
                  className={`jb-cell${i === day ? ' is-selected' : ''}${open ? ' is-open' : ''}`}
                  style={tint(i)}
                  aria-pressed={i === day}
                  aria-label={`${d.name}${i === TODAY ? ', today' : ''}, ${n} of 4 check-ins, lid ${open ? 'open' : 'closed'}`}
                  onClick={() => selectDay(i)}
                >
                  <span className="jb-well">
                    {logs[i].map((v, s) => <i key={s} className={v ? 'is-in' : ''} />)}
                  </span>
                  <span className="jb-lid">
                    <span className="jb-lid-face">
                      {n === 4 && <Flower2 size={22} strokeWidth={2.2} aria-hidden />}
                    </span>
                  </span>
                  <span className="jb-lip">{d.short}</span>
                </button>
              );
            })}
          </div>

          <div className="jb-panel">
            <div className="jb-panel-head">
              <h3>{dayName}{day === TODAY && <span>Today</span>}</h3>
              <p>{count} of 4</p>
            </div>
            <div className="jb-slots">
              {SLOTS.map(({ name, icon: Icon }, s) => (
                <button
                  key={name}
                  type="button"
                  className={`jb-slot${current[s] ? ' is-in' : ''}`}
                  aria-label={current[s] ? `${name}, logged` : `Log ${name} for ${dayName}`}
                  onClick={() => log([s])}
                >
                  <span className="jb-slot-icon">
                    <Icon size={22} aria-hidden />
                    {current[s] && <span className="jb-tick"><Check size={12} strokeWidth={3.5} aria-hidden /></span>}
                  </span>
                  {name}
                </button>
              ))}
            </div>

            <div className="jb-status">
              <p role="status">{message}</p>
              {undoTarget && (
                <button type="button" onClick={undo} aria-label={`Undo ${undoTarget.slots.map((s) => SLOTS[s].name).join(', ')} for ${DAYS[undoTarget.day].name}`}>
                  <Undo2 size={16} aria-hidden />Undo
                </button>
              )}
            </div>

            {confirming ? (
              <div
                className="jb-actions" role="group" aria-label={`Log all ${remaining} for ${dayName}?`}
                onKeyDown={(e) => { if (e.key === 'Escape') closeConfirm(); }}
              >
                <button ref={confirmRef} type="button" className="jb-primary" onClick={() => {
                  primaryLock.current = Date.now();
                  log([0, 1, 2, 3]);
                  window.setTimeout(() => primaryRef.current?.focus({ preventScroll: true }), 0);
                }}>
                  <Check size={19} aria-hidden />Yes, log all {remaining}
                </button>
                <button type="button" className="jb-secondary" onClick={closeConfirm}>Not yet</button>
              </div>
            ) : (
              <div className="jb-actions">
                <button ref={primaryRef} type="button" className="jb-primary" onClick={primary}>
                  {complete ? <Sprout size={19} aria-hidden /> : <Check size={19} aria-hidden />}
                  {complete ? 'See it in the garden' : `Log ${SLOTS[next].name}`}
                </button>
                {remaining > 1 && (
                  <button type="button" className="jb-secondary" onClick={() => {
                    setConfirming(true);
                    setDuplicate(null);
                    setMessage(`Log all ${remaining} remaining check-ins for ${dayName}?`);
                  }}>
                    Log all {remaining}
                  </button>
                )}
              </div>
            )}
          </div>
          <AnimatePresence>{burst > 0 && !reduced && <Confetti key={burst} />}</AnimatePresence>
        </section>

        <section className="jb-garden" ref={(el) => { sections.current.garden = el; }} aria-labelledby="jb-garden-title">
          <div className="jb-garden-sky">
            <div className="jb-garden-copy">
              <h2 id="jb-garden-title">Your week in flower</h2>
              <p><strong>{total}</strong> check-ins, <strong>{bloomed}</strong> in bloom</p>
            </div>
            <img src={`${IMG}garden.webp`} alt={POSES.garden} width={460} height={460} />
            {Array.from({ length: bloomed }, (_, i) => (
              <svg
                key={i} className="jb-butterfly" viewBox="0 0 24 20" aria-hidden
                style={{ left: `${7 + ((i * 13) % 45)}%`, top: `${132 + ((i * 29) % 52)}px`, animationDelay: `${i * -0.7}s` }}
              >
                <path d="M12 10C7-2 0 1 2 8c1 3 5 3 10 2-6 1-8 4-6 7 2 2 5-1 6-7Z" fill={DAYS[(i + 5) % 7].color} />
                <path d="M12 10c5-12 12-9 10-2-1 3-5 3-10 2 6 1 8 4 6 7-2 2-5-1-6-7Z" fill={DAYS[(i + 5) % 7].deep} />
              </svg>
            ))}
          </div>
          <div className="jb-bed">
            {DAYS.map((d, i) => {
              const n = logs[i].filter(Boolean).length;
              return (
                <button
                  key={d.short} type="button" aria-label={`Open ${d.name}, ${n} of 4 check-ins`}
                  onClick={() => { if (i !== day) selectDay(i); else setLidOpen(true); goTo('bloom'); }}
                >
                  <Plant day={i} stage={n} />
                  <span>{d.short}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="jb-dose" ref={(el) => { sections.current.dose = el; }} aria-labelledby="jb-dose-title">
          <div className="jb-dose-main">
            <DoseRing logged={doseLogged} />
            <div>
              <h2 id="jb-dose-title">{doseLogged ? 'Weekly dose logged' : 'Your tracked dose is due today'}</h2>
              <p>Wegovy · 0.25 mg</p>
              <button
                type="button" className={doseLogged ? 'jb-secondary' : 'jb-primary'}
                onClick={() => setDoseLogged((v) => !v)}
              >
                {doseLogged ? <Undo2 size={17} aria-hidden /> : <Syringe size={17} aria-hidden />}
                {doseLogged ? 'Undo log' : 'Log My Dose'}
              </button>
              <span className="sr-only" role="status">{doseLogged ? 'Weekly dose logged' : ''}</span>
            </div>
          </div>
          <dl>
            <div><dt>Last dose</dt><dd>{doseLogged ? 'Today' : 'None yet'}</dd></div>
            <div><dt>Current dose</dt><dd>0.25 <small>mg</small></dd></div>
            <div><dt>Weight</dt><dd>190 <small>lbs</small></dd></div>
          </dl>
        </section>

        <footer className="jb-foot">
          <p>Sample data only. Nothing here is saved.</p>
          <button type="button" onClick={reset}><RotateCcw size={16} aria-hidden />Start over</button>
        </footer>
      </main>

      <nav className="jb-nav" aria-label="Dashboard sections">
        {([['bloom', 'Home', Home], ['garden', 'Garden', Flower2], ['dose', 'Weekly dose', Syringe]] as const).map(([id, label, Icon]) => (
          <button key={id} type="button" aria-current={section === id ? 'location' : undefined} onClick={() => goTo(id)}>
            <Icon size={22} strokeWidth={section === id ? 2.5 : 1.8} aria-hidden />
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

const styles = `
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=Figtree:wght@400;500;600;700&display=swap');
.jb{--ink:#202042;--soft:#55566f;--cream:#fffaf0;--line:#eadfce;position:relative;max-width:28rem;min-height:100dvh;margin:0 auto;padding-bottom:calc(84px + env(safe-area-inset-bottom));background:var(--cream);color:var(--ink);font-family:'Figtree',ui-rounded,sans-serif;overflow-x:clip}
.jb *{box-sizing:border-box}
.jb h1,.jb h2,.jb h3{font-family:'Bricolage Grotesque','Figtree',sans-serif;font-weight:700;letter-spacing:-.025em;margin:0}
.jb p{margin:0}
.jb button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.jb button:focus-visible{outline:3px solid var(--ink);outline-offset:3px}
.jb-top{position:relative;padding:16px 16px 20px;background:linear-gradient(180deg,#bfe9dc 0,#d9f1dc 210px,#fff1cf 370px,var(--cream) 560px)}
.jb-header{display:flex;justify-content:space-between;align-items:flex-start;padding:0 4px}
.jb-header h1{font-size:24px;line-height:1.15}
.jb-header p{font-size:14px;font-weight:500;color:#3f4a5c;margin-top:2px}
.jb-chip{background:#fffaf0;border-radius:14px;padding:7px 12px;font-size:12px;font-weight:700;color:#77502a}

.jb-hero{display:grid;grid-template-columns:47% 1fr;align-items:center;height:188px;margin-top:6px}
.jb-joti{position:relative;height:188px}
.jb-joti img{position:absolute;width:212px;max-width:none;height:212px;left:50%;top:-9px;margin-left:-106px;filter:drop-shadow(0 8px 7px rgba(65,55,40,.2))}
.jb-halo{position:absolute;width:188px;height:188px;left:50%;top:2px;margin-left:-94px;overflow:visible}
.jb-halo-petal{fill:var(--day);transform-origin:0 0;transition:transform .7s cubic-bezier(.25,1.5,.5,1),opacity .4s}
.jb-words{position:relative;padding-left:12px}
.jb-words h2{font-size:27px;line-height:1.02;text-wrap:balance}
.jb-words p{font-size:14px;line-height:1.35;font-weight:500;color:#3f4a5c;margin-top:9px}

.jb-box{position:relative;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;margin-top:22px;padding:8px 8px 11px;border-radius:20px;background:linear-gradient(180deg,#fffdf7,#f3e8d6);box-shadow:inset 0 2px 0 #fff,inset 0 -5px 0 #dccab0,0 12px 20px -8px rgba(94,70,40,.38)}
.jb-cell{position:relative;display:block;padding:0;border:0;background:none;border-radius:11px;perspective:520px;min-width:0}
.jb-cell.is-open{z-index:3}
.jb-well{display:grid;grid-template-columns:repeat(2,13px);gap:7px 6px;place-content:center;height:66px;border-radius:10px 10px 3px 3px;background:var(--deep);box-shadow:inset 0 9px 11px rgba(32,32,66,.34),inset 0 -2px 0 rgba(255,255,255,.3)}
.jb-well i{width:13px;height:13px;border-radius:50%;background:rgba(32,32,66,.24);box-shadow:inset 0 2px 3px rgba(32,32,66,.3);transition:transform .35s cubic-bezier(.3,1.8,.5,1)}
.jb-well i.is-in{background:#fff7dc;box-shadow:0 2px 2px rgba(32,32,66,.3),inset 0 -2px 2px #edcf8f;transform:scale(1.12)}
.jb-lid{position:absolute;left:0;right:0;top:0;height:67px;transform-origin:50% 1px;transition:transform .55s cubic-bezier(.3,1.35,.5,1);border-radius:10px 10px 5px 5px;background:linear-gradient(145deg,rgba(255,255,255,.62) 0,rgba(255,255,255,.08) 38%,transparent 60%),color-mix(in srgb,var(--day) 82%,transparent);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.85),inset 1.5px 0 0 rgba(255,255,255,.35),inset 0 -4px 0 color-mix(in srgb,var(--deep) 60%,transparent),0 2px 3px rgba(32,32,66,.2)}
.jb-lid::after{content:'';position:absolute;bottom:-3px;left:30%;right:30%;height:7px;border-radius:3px;background:var(--day);box-shadow:inset 0 1px 0 rgba(255,255,255,.7),0 1px 2px rgba(32,32,66,.28)}
.jb-lid-face{display:grid;place-items:center;height:100%;color:var(--ink);transition:opacity .2s}
.jb-lid-face svg{padding:4px;width:31px;height:31px;border-radius:50%;background:#fff9e7;box-shadow:0 2px 3px rgba(32,32,66,.2)}
.is-open .jb-lid{transform:rotateX(118deg)}
.is-open .jb-lid-face{opacity:0}
.jb-lip{display:grid;place-items:center;height:29px;margin-top:2px;border-radius:3px 3px 10px 10px;background:linear-gradient(180deg,rgba(255,255,255,.32),transparent 60%),var(--day);box-shadow:inset 0 -3px 0 var(--deep);font-size:13px;font-weight:700}
.jb-cell.is-selected .jb-lip{background:var(--ink);color:#fffaf0;box-shadow:inset 0 -3px 0 var(--day)}
@media(hover:hover){.jb-cell:not(.is-open):hover .jb-lid{transform:rotateX(16deg)}}

.jb-panel{margin-top:16px}
.jb-panel-head{display:flex;justify-content:space-between;align-items:center;padding:0 4px}
.jb-panel-head h3{font-size:20px;display:flex;align-items:center;gap:8px}
.jb-panel-head h3 span{font:700 12px 'Figtree',sans-serif;letter-spacing:0;padding:3px 9px;border-radius:9px;background:color-mix(in srgb,var(--day) 42%,#fffaf0)}
.jb-panel-head>p{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums}
.jb-slots{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:10px}
.jb-slot{display:flex;flex-direction:column;align-items:center;gap:5px;min-height:82px;padding:9px 2px 8px;border:1.5px solid var(--line);border-radius:18px;background:#fffefa;font-size:13px!important;font-weight:600!important;box-shadow:0 4px 0 #eadfce;transition:transform .15s}
.jb-slot:active{transform:translateY(3px)}
.jb-slot.is-in{background:color-mix(in srgb,var(--day) 32%,#fffaf0);border-color:var(--day);box-shadow:0 4px 0 var(--day)}
.jb-slot-icon{position:relative;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;background:#f7efdf}
.is-in .jb-slot-icon{background:var(--day)}
.jb-tick{position:absolute;right:-5px;bottom:-3px;display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--ink);color:#fffaf0;border:2px solid #fffaf0}
.jb-status{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px;margin:9px 4px 5px}
.jb-status p{font-size:14px;line-height:1.3;font-weight:500;color:var(--soft)}
.jb-status button,.jb-foot button{display:inline-flex;align-items:center;gap:5px;flex:none;min-height:44px;padding:0 10px;border:0;background:none;font-size:14px;font-weight:700;border-radius:12px}
.jb-actions{display:flex;gap:9px}
.jb-primary,.jb-secondary{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:54px;padding:0 17px;border-radius:18px;font-size:16px!important;font-weight:700!important;white-space:nowrap;transition:transform .15s}
.jb .jb-primary{flex:1;border:0;background:var(--ink);color:#fffaf0;box-shadow:inset 0 1px 0 rgba(255,255,255,.25),0 5px 0 #0f1029}
.jb .jb-secondary{border:1.5px solid #cfc1ac;background:#fffefa;box-shadow:0 5px 0 #e4d7c3}
.jb-primary:active,.jb-secondary:active{transform:translateY(3px)}
.jb-confetti{position:absolute;left:50%;top:260px;z-index:20;pointer-events:none}
.jb-piece{position:absolute;display:block}
.jb-piece-0{width:12px;height:17px;border-radius:100% 0 100% 0}
.jb-piece-1{width:9px;height:18px;border-radius:9px}
.jb-piece-2{width:13px;height:13px;border-radius:60% 60% 60% 10%}

.jb-garden{margin:14px 16px 0;border-radius:28px;overflow:hidden;scroll-margin-top:14px;background:#a9def0;box-shadow:0 12px 22px -12px rgba(54,80,70,.45)}
.jb-garden-sky{position:relative;height:216px;background:radial-gradient(ellipse 75% 82px at 14% 100%,#91cf87 98%,transparent),radial-gradient(ellipse 80% 112px at 92% 100%,#72bd7c 98%,transparent),linear-gradient(180deg,#a9def0,#ddf3e6)}
.jb-garden-copy{position:relative;z-index:1;width:52%;padding:20px 0 0 20px}
.jb-garden-copy h2{font-size:25px;line-height:1.03}
.jb-garden-copy p{font-size:14px;line-height:1.35;margin-top:8px;color:#2f425a}
.jb-garden-sky img{position:absolute;right:-12px;bottom:-9px;width:212px;max-width:none;height:212px}
.jb-butterfly{position:absolute;width:23px;height:19px;animation:jb-flutter 3.2s ease-in-out infinite alternate}
@keyframes jb-flutter{from{transform:translate(0,4px) rotate(-10deg)}to{transform:translate(9px,-7px) rotate(12deg)}}
.jb-bed{position:relative;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));padding:0 8px 7px;background:linear-gradient(180deg,#72bd7c 0,#91cf87 66px,#8a5c49 67px,#74493b 100%)}
.jb-bed button{display:flex;flex-direction:column;align-items:center;min-width:0;padding:4px 0;border:0;background:none;font-size:13px;font-weight:600;border-radius:12px;color:#fff4df}
.jb-plant{width:100%;max-width:54px;height:92px;overflow:visible}
.jb-grow{transform-origin:25px 94px;transition:transform .8s cubic-bezier(.3,1.35,.5,1)}
.jb-head{transition:transform .8s cubic-bezier(.3,1.35,.5,1)}
.jb-flower{transform-origin:25px 0;animation:jb-open .75s cubic-bezier(.25,1.5,.5,1)}
@keyframes jb-open{from{transform:scale(.1) rotate(-70deg)}to{transform:none}}

.jb-dose{margin:28px 16px 0;scroll-margin-top:18px}
.jb-dose-main{display:grid;grid-template-columns:122px 1fr;gap:18px;align-items:center}
.jb-dose h2{font-size:20px;line-height:1.12;text-wrap:balance}
.jb-dose-main p{font-size:14px;color:var(--soft);margin:5px 0 12px}
.jb-dose-main button{width:100%;min-height:48px}
.jb-ring{position:relative;width:122px;height:122px}
.jb-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.jb-ring-line{transition:stroke-dashoffset .8s}
.jb-ring>div{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.jb-ring strong{font:700 23px/1.1 'Bricolage Grotesque',sans-serif}
.jb-ring span{font-size:13px;font-weight:600;color:var(--soft)}
.jb-dose dl{display:grid;grid-template-columns:repeat(3,1fr);margin:24px 0 0;padding:15px 0;border-block:1.5px solid var(--line)}
.jb-dose dl div+div{border-left:1.5px solid var(--line);padding-left:14px}
.jb-dose dt{font-size:12px;font-weight:500;color:var(--soft)}
.jb-dose dd{margin:2px 0 0;font-size:18px;font-weight:700}
.jb-dose small{font-size:12px;font-weight:600}
.jb-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:12px 16px 18px;font-size:13px;color:var(--soft)}
.jb-foot button{color:var(--ink)!important}
.jb-nav{position:fixed;z-index:30;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:28rem;display:grid;grid-template-columns:repeat(3,1fr);padding:7px 14px calc(8px + env(safe-area-inset-bottom));background:#fffdf8;border-top:1px solid var(--line)}
.jb-nav button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:48px;border:0;background:none;font-size:12px;font-weight:600;border-radius:14px;color:var(--soft)}
.jb-nav button[aria-current]{color:#8b572a}
@media(max-width:360px){.jb-words h2{font-size:23px}.jb-slot,.jb-lip{font-size:12px!important}.jb-secondary{padding:0 12px}.jb-dose-main{grid-template-columns:104px 1fr;gap:12px}.jb-ring{width:104px;height:104px}}
@media(prefers-reduced-motion:reduce){.jb *,.jb *::before,.jb *::after{animation:none!important;transition:none!important}}
`;
