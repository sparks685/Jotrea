import { milestone } from "@/lib/milestones";
import { visibilityKey } from "@/bloom/Settings";
import { Bloom } from "@/bloom/Bloom";
import { useState, useEffect } from "react";
import "./dashboard-layout.css";
import { PlusGuide } from "@/components/PlusGuide";
import { createPortal } from "react-dom";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { format, parseISO, differenceInWeeks } from "date-fns";
import { Syringe, Flame, Calendar, Plus, X, Scale, BookOpen, FlaskConical, CheckCircle2, AlertCircle } from "lucide-react";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { PageContainer } from "@/components/PageContainer";
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DailyTargetsCard } from "@/components/DailyTargetsCard";
import { CountdownRing } from "@/components/CountdownRing";
import { useMedication, useDoses, useWeights, useUser } from "@/hooks/useMedication";
import {
  getNextDoseDate,
  getDaysUntilDose,
  getFrequencyLabel,
  getNextThreeDoses,
} from "@/utils/dates";
import {
  calculateStreak,
  getLastDose,
  getLast7WeightEntries,
} from "@/utils/calculations";
import { trackEvent } from "@/lib/analytics";
import { cancelNotificationTag, rescheduleAllNotifications } from "@/utils/notifications";
import { medications } from "@/data/medications";
import { isOralMedication } from "@/utils/medicationUtils";
import { dosesForMedication, getMedicationTrackingId } from "@/utils/medicationDoses";
import { orderWeightEntries } from "@/utils/weightEntries";
import { needsWeightConfirmation, previousWeightEntry, validWeightEntries, weightError as validateWeight } from "@/utils/measurementValidation";
import { WeightChangeConfirmation } from "@/components/WeightChangeConfirmation";
import type { DoseEntry, WeightEntry } from "@/types";

const INJECTION_SITES = ["Abdomen", "Thigh", "Upper Arm", "Buttocks"];


const SIDE_EFFECTS_LIST = [
  { id: "none", label: "Feeling great", emoji: "✅" },
  { id: "nausea", label: "Nausea", emoji: "🤢" },
  { id: "fatigue", label: "Fatigue", emoji: "😴" },
  { id: "headache", label: "Headache", emoji: "🤕" },
  { id: "constipation", label: "Constipation", emoji: "😣" },
  { id: "diarrhea", label: "Diarrhea", emoji: "🏃" },
  { id: "dizziness", label: "Dizziness", emoji: "😵" },
  { id: "site_reaction", label: "Site reaction", emoji: "💉" },
  { id: "low_appetite", label: "Low appetite", emoji: "🍽️" },
];

export default function Dashboard({ freeConfirmed = false }: { freeConfirmed?: boolean } = {}) {
  const { medication } = useMedication();
  const { doses, setDoses } = useDoses();
  const { weights, setWeights } = useWeights();
  const { user, setUser } = useUser();
  const [location, navigate] = useLocation();

  const [showLogForm, setShowLogForm] = useState(false);
  const [showDoseConfirm, setShowDoseConfirm] = useState(false);
  const [logDate, setLogDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [logTime, setLogTime] = useState(format(new Date(), "HH:mm"));
  const [logSite, setLogSite] = useState(INJECTION_SITES[0]);
  const [logNotes, setLogNotes] = useState("");
  const [logDoseAmount, setLogDoseAmount] = useState<number>(0);

  const [showWeightForm, setShowWeightForm] = useState(false);
  const [weightValue, setWeightValue] = useState("");
  const [weightDate, setWeightDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [weightNotes, setWeightNotes] = useState("");
  const [weightError, setWeightError] = useState("");
  const [pendingWeight, setPendingWeight] = useState<{ value: string; date: string; notes: string; units: "lbs" | "kg" } | null>(null);

  const [pendingDoseId, setPendingDoseId] = useState<string | null>(null);
  const [selectedSideEffects, setSelectedSideEffects] = useState<string[]>([]);

  const [showBloom] = useLocalStorage(visibilityKey, true);
  const [whyDismissed, setWhyDismissed] = useLocalStorage<boolean>("jotrea_why_dismissed", false);
  const currentDoses = medication
    ? dosesForMedication(doses, medication, user.legacyDoseMedicationId)
    : [];

  // Close all bottom sheets immediately when navigating away — prevents the
  // fixed backdrop from blocking the incoming page during the exit animation.
  useEffect(() => {
    setShowLogForm(false);
    setShowDoseConfirm(false);
    setShowWeightForm(false);
    setPendingWeight(null);
  }, [location]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reschedule all notifications on every Dashboard mount (i.e. each app open)
  useEffect(() => {
    if (medication && user.notificationsEnabled) {
      rescheduleAllNotifications(medication, currentDoses, user, { allDoses: doses });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!medication) return null;

  // Show the 'Why you started' banner only within the first 12 weeks of treatment
  const weeksOnTreatment = user.glpStartDate
    ? differenceInWeeks(new Date(), parseISO(user.glpStartDate))
    : 0;
  const withinFirstTwelveWeeks = user.glpStartDate ? weeksOnTreatment < 12 : true;
  const showWhyBanner =
    !whyDismissed &&
    withinFirstTwelveWeeks &&
    Array.isArray(user.motivations) &&
    user.motivations.length > 0;

  const medInfo = medications.find((m) => m.id === medication.id);
  const nextDoseDate = getNextDoseDate(medication.startDate, medication.frequency, currentDoses);
  const daysUntil = getDaysUntilDose(nextDoseDate);
  const hasSchedule = ["daily", "weekly", "twice-daily"].includes(medication.frequency);
  const streak = calculateStreak(currentDoses, medication.startDate, medication.frequency);
  const lastDose = getLastDose(currentDoses);
  const safeWeights = validWeightEntries(weights, user.units);
  const invalidWeightCount = weights.length - safeWeights.length;
  const weightEntries = getLast7WeightEntries(safeWeights);
  const nextThree = getNextThreeDoses(medication.startDate, medication.frequency, currentDoses);
  const orderedWeights = orderWeightEntries(safeWeights);
  const latestWeight = orderedWeights.at(-1) ?? null;
  const prevWeight = orderedWeights.at(-2) ?? null;
  const weightDelta =
    latestWeight && prevWeight ? latestWeight.weight - prevWeight.weight : null;

  const intervalDays =
    medication.frequency === "weekly" ? 7 : medication.frequency === "twice-daily" ? 0.5 : 1;

  const chartData = weightEntries.map((w) => ({
    date: format(parseISO(w.date), "MMM d"),
    weight: w.weight,
  }));

  const SIDE_EFFECT_TIPS: Record<string, string> = {
    nausea: "Track when nausea occurs and share the pattern with your healthcare provider.",
    fatigue: "Note when fatigue occurs so you can discuss the pattern with your healthcare provider.",
    constipation: "Record constipation and related habits so you can discuss changes with your healthcare provider.",
    bloating: "Track when bloating occurs and any patterns you notice.",
    "sulfur burps": "Record when sulfur burps occur and share persistent symptoms with your healthcare provider.",
    heartburn: "Track when heartburn occurs and share persistent symptoms with your healthcare provider.",
    "hair loss": "Record changes in hair loss and discuss them with your healthcare provider.",
    "food noise": "Track changes in food-related thoughts so you can discuss patterns with your healthcare provider.",
  };

  // Build a pool of neutral tracking reminders. Medication-use directions
  // belong to the user's prescription/provider, not to Jotrea.
  const buildMedTipPool = (): string[] => {
    const extra: string[] = [
      "Log only the medication and dose prescribed by your healthcare provider.",
      "Record any symptoms you notice so you can discuss patterns with your healthcare provider.",
      "Use your history to remember when and where you took each tracked dose.",
      "Jotrea never calculates or recommends medication doses.",
      "Log your dose close to the time you took it for accurate tracking.",
    ];
    if (!medInfo) return extra;
    if (medInfo.formulation === "pill") {
      extra.push("Use your history to track the date and time of each pill you record.");
    }
    if (medInfo.formulation === "injection") {
      extra.push("Use the injection-site history to track where you took each dose.");
    }
    if (medInfo.frequency === "weekly") {
      extra.push("The countdown reflects the prescribed frequency you entered.");
    }
    if (medInfo.frequency === "daily" || medInfo.frequency === "twice-daily") {
      extra.push("The daily schedule reflects the prescribed frequency you entered.");
    }
    return extra;
  };

  const medTipPool = buildMedTipPool();
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
  const firstSideEffect = user.troublesomeSideEffects?.[0]?.toLowerCase();
  const primaryTip =
    (firstSideEffect && SIDE_EFFECT_TIPS[firstSideEffect]) ??
    medTipPool[dayOfYear % medTipPool.length];

  // When the primary tip is short (< 60 chars), append a second complementary sentence
  // from the medication-specific pool so the card never feels sparse.
  let tip = primaryTip;
  if (primaryTip.length < 60 && medTipPool.length > 1) {
    const primaryIndex = medTipPool.indexOf(primaryTip);
    // Pick the next pool entry by day offset; skip if it lands on the same sentence
    let secondIndex = (dayOfYear + 1) % medTipPool.length;
    if (secondIndex === primaryIndex) {
      secondIndex = (secondIndex + 1) % medTipPool.length;
    }
    // Only append if we found a genuinely different sentence
    if (secondIndex !== primaryIndex) {
      tip = `${primaryTip} ${medTipPool[secondIndex]}`;
    }
  }

  const openDose = () => {
    // Only compute injection-site rotation for actual injection formulations
    if (!isOralMedication(medication, medInfo)) {
      const history = user?.injectionSiteHistory;
      const lastSite = history && history.length > 0 ? history[history.length - 1].site : null;
      const lastIdx = lastSite ? INJECTION_SITES.indexOf(lastSite) : -1;
      const nextSite = lastIdx >= 0
        ? INJECTION_SITES[(lastIdx + 1) % INJECTION_SITES.length]
        : INJECTION_SITES[0];
      setLogSite(nextSite);
    }
    setLogDoseAmount(medication.dose);
    setShowLogForm(true);
  };

  const handleLogDose = () => {
    // Guard: only use injection site for actual injection formulations (including custom injection)
    const finalSite = isOralMedication(medication, medInfo) ? "oral" : logSite;
    const doseId = Date.now().toString();
    const newDose: DoseEntry = {
      id: doseId,
      date: logDate,
      time: logTime,
      doseAmount: logDoseAmount,
      site: finalSite,
      notes: logNotes,
      taken: true,
      medicationId: getMedicationTrackingId(medication),
    };
    const nextDoses = [...doses, newDose];
    if (setDoses(nextDoses)) milestone("firstSave");
    setPendingDoseId(doseId);
    // Cancel the missed-dose notification for this specific dose day
    cancelNotificationTag(`jotrea-missed-dose-${logDate}`);
    if (user.notificationsEnabled) {
      rescheduleAllNotifications(
        medication,
        dosesForMedication(nextDoses, medication, user.legacyDoseMedicationId),
        user,
        { allDoses: nextDoses }
      );
    }

    if (finalSite !== "oral") {
      const newHistoryEntry = { site: finalSite, date: format(parseISO(logDate), "MMM d") };
      setUser({
        ...user,
        injectionSiteHistory: [...(user.injectionSiteHistory || []), newHistoryEntry]
      });
    }

    trackEvent("dose_logged");
    setLogNotes("");
    setShowDoseConfirm(true);
  };

  const handleDoneDoseConfirm = () => {
    if (selectedSideEffects.length > 0 && pendingDoseId) {
      setDoses((prev) =>
        prev.map((d) => d.id === pendingDoseId ? { ...d, sideEffects: selectedSideEffects } : d)
      );
    }
    setSelectedSideEffects([]);
    setPendingDoseId(null);
    setShowLogForm(false);
    setShowDoseConfirm(false);
  };

  const toggleSideEffect = (id: string) => {
    if (id === "none") {
      setSelectedSideEffects((prev) => prev.includes("none") ? [] : ["none"]);
    } else {
      setSelectedSideEffects((prev) => {
        const without = prev.filter((e) => e !== "none");
        return without.includes(id) ? without.filter((e) => e !== id) : [...without, id];
      });
    }
  };

  const handleCloseLogForm = () => {
    setSelectedSideEffects([]);
    setPendingDoseId(null);
    setShowLogForm(false);
    setShowDoseConfirm(false);
    setLogDoseAmount(medication?.dose ?? 0);
  };

  const closeWeightForm = () => {
    setPendingWeight(null);
    setWeightError("");
    setShowWeightForm(false);
  };

  const persistWeight = (snapshot: { value: string; date: string; notes: string; units: "lbs" | "kg" }) => {
    const entry: WeightEntry = {
      id: Date.now().toString(),
      date: snapshot.date,
      weight: Number(snapshot.value),
      notes: snapshot.notes || undefined,
    };
    if (setWeights((previous) => [...(Array.isArray(previous) ? previous : []), entry])) milestone("firstSave");
    trackEvent("weight_logged");
    closeWeightForm();
    setWeightValue("");
    setWeightNotes("");
  };

  const handleAddWeight = () => {
    const error = validateWeight(weightValue, user.units);
    if (error) {
      setWeightError(error);
      setPendingWeight(null);
      return;
    }
    const snapshot = { value: weightValue, date: weightDate, notes: weightNotes, units: user.units };
    if (needsWeightConfirmation(weights, snapshot.date, Number(snapshot.value), snapshot.units)) {
      setPendingWeight(snapshot);
      return;
    }
    persistWeight(snapshot);
  };

  const confirmWeight = () => {
    if (!pendingWeight || !showWeightForm) return;
    const snapshot = pendingWeight;
    if (snapshot.value !== weightValue || snapshot.date !== weightDate ||
        snapshot.notes !== weightNotes || snapshot.units !== user.units) {
      setPendingWeight(null);
      return;
    }
    const error = validateWeight(snapshot.value, snapshot.units);
    if (error) {
      setWeightError(error);
      setPendingWeight(null);
      return;
    }
    persistWeight(snapshot);
  };

  return (
    <PageContainer className="dashboard-layout">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-foreground [overflow-wrap:anywhere]">
          Good {getGreeting()}{user.name && user.name !== "User" ? `, ${user.name}` : ""}
        </h1>
        {user.activityLevel && <span className="bg-amber-100 rounded-full px-3 py-1 text-xs font-semibold text-amber-900">
          {formatActivityLevel(user.activityLevel)}
        </span>}
      </header>
      <section id="dose-countdown" aria-label="Medication tracker" className="home-tracker">
        <div className="flex flex-wrap gap-2 justify-between items-center">
          <h2 className="text-base sm:text-lg font-bold">{medication.brandName} · {medication.dose} {medInfo?.unit ?? medication.doseUnit}</h2>
          <span className="home-frequency">{getFrequencyLabel(medication.frequency)}</span>
        </div>
        <dl className="grid grid-cols-2 gap-2 my-3">
          <div><dt>Last logged</dt><dd>{lastDose ? format(parseISO(lastDose.date), "MMM d, yyyy") : "No entries yet"}</dd></div>
          <div className="border-l border-border pl-2"><dt>Next tracked date</dt>
            <dd>{hasSchedule ? format(nextDoseDate, "MMM d, yyyy") : "Custom schedule"}</dd>
          </div>
        </dl>
        {!showBloom && hasSchedule && <div className="flex justify-center pb-3">
          <CountdownRing daysUntil={daysUntil} intervalDays={intervalDays} size={160} />
        </div>}
        <Button className="home-log" onClick={openDose} data-testid="log-dose-btn">
          <BookOpen size={18} aria-hidden /> Log GLP-1 dose
        </Button>
      </section>
      <Bloom hasTrackerCard user={user} medication={medication} />

      {/* Quick action row */}
      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => {
            setWeightError("");
            setPendingWeight(null);
            setShowWeightForm(true);
          }}
          data-testid="add-weight-quick-btn"
          className="flex items-center gap-2.5 bg-card border border-border rounded-2xl px-4 py-3.5 shadow-sm hover:bg-muted/40 transition-colors"
        >
          <div className="w-8 h-8 rounded-xl bg-secondary/10 flex items-center justify-center">
            <Scale size={16} className="text-secondary" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-foreground">Add Weight</p>
            {latestWeight ? (
              <p className="text-[11px] text-muted-foreground">
                {latestWeight.weight} {user.units}
                {weightDelta !== null && (
                  <span className={weightDelta < 0 ? "text-secondary ml-1" : "text-destructive ml-1"}>
                    {weightDelta > 0 ? "+" : ""}{weightDelta.toFixed(1)}
                  </span>
                )}
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">No entries yet</p>
            )}
          </div>
        </button>

        <button
          onClick={() => navigate("/med-info")}
          data-testid="med-info-quick-btn"
          className="flex items-center gap-2.5 bg-card border border-border rounded-2xl px-4 py-3.5 shadow-sm hover:bg-muted/40 transition-colors"
        >
          <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center">
            <BookOpen size={16} className="text-primary" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-foreground">Med Info</p>
            <p className="text-[11px] text-muted-foreground">{medication.brandName}</p>
          </div>
        </button>
      </div>
      {invalidWeightCount > 0 && (
        <p role="status" className="text-xs text-amber-700 dark:text-[#ffda92]">
          {invalidWeightCount} invalid weight {invalidWeightCount === 1 ? "entry is" : "entries are"} hidden from your trend.{" "}
          <button type="button" className="underline font-semibold" onClick={() => navigate("/weight")}>
            Review weight history
          </button> to repair.
        </p>
      )}

      <PlusGuide
        freeConfirmed={freeConfirmed}
        subscription={user.subscription}
        hasDose={doses.length > 0}
        busy={showLogForm || showWeightForm}
      />

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard
          label="Last Dose"
          value={lastDose ? format(parseISO(lastDose.date), "MMM d") : "—"}
          sub={lastDose ? (lastDose.site && lastDose.site !== "oral" && INJECTION_SITES.includes(lastDose.site) && !isOralMedication(medication, medInfo) ? lastDose.site : lastDose.time) : "No doses yet"}
          data-testid="last-dose-stat"
        />
        <StatCard
          label="Current Dose"
          value={`${medication.dose}`}
          sub={medInfo?.unit ?? medication.doseUnit ?? "Recorded"}
        />
        <StatCard
          label="Streak"
          value={streak.toString()}
          sub="in a row"
          icon={<Flame size={14} className="text-amber-500" />}
        />
      </div>

      {/* Today's Targets */}
      <DailyTargetsCard user={user} />

      {/* Medication reminder */}
      <div className="med-notice border rounded-3xl p-4 shadow-[0_4px_12px_rgba(0,0,0,0.05)] space-y-2" data-testid="medication-reminder-notice">
        <div className="flex items-center gap-2">
          <div className="med-notice-icon w-8 h-8 rounded-xl flex items-center justify-center">
            <FlaskConical size={16} />
          </div>
          <p className="med-notice-heading text-xs font-semibold uppercase tracking-wider">Medication Reminder</p>
        </div>
        <p className="med-notice-body text-sm leading-relaxed">{tip}</p>
        <button
          className="med-notice-link text-[10px] underline underline-offset-2"
          onClick={() => navigate("/sources")}
          data-testid="tip-source-link"
        >
          View Sources
        </button>
      </div>

      {/* Mini weight chart */}
      <div className="bg-card rounded-3xl p-5 shadow-sm border border-border space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-foreground">Weight Trend</p>
          {chartData.length > 0 && (
            <p className="text-xs text-muted-foreground">Last 7 entries</p>
          )}
        </div>
        {chartData.length >= 2 ? (
          <ResponsiveContainer width="100%" height={80}>
            <LineChart data={chartData}>
              <XAxis dataKey="date" hide />
              <YAxis domain={["dataMin - 3", "dataMax + 3"]} hide />
              <Tooltip
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
                formatter={(val) => [`${val} ${user.units}`, "Weight"]}
              />
              <Line
                type="monotone"
                dataKey="weight"
                stroke="hsl(var(--secondary))"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "hsl(var(--secondary))", strokeWidth: 0 }}
                activeDot={{ r: 5, fill: "hsl(var(--secondary))" }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex flex-col items-center justify-center py-5 gap-2">
            <Scale size={28} className="text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground text-center">
              Start logging weight to see your trend
            </p>
            <button
              onClick={() => setShowWeightForm(true)}
              className="mt-1 text-xs font-semibold px-4 py-1.5 rounded-full border border-border hover:bg-muted/40 transition-colors"
            >
              Add first entry
            </button>
          </div>
        )}
      </div>

      {/* Upcoming doses */}
      {nextThree.length > 0 && (
        <div className="bg-card rounded-3xl p-5 shadow-sm border border-border space-y-3">
          <p className="text-sm font-semibold text-foreground">Upcoming Doses</p>
          <div className="space-y-2">
            {nextThree.map((dateStr, i) => (
              <div
                key={dateStr}
                className="flex items-center justify-between py-2 border-b border-border last:border-0"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                      i === 0 ? "bg-primary/10" : "bg-muted"
                    }`}
                  >
                    <Calendar size={14} className={i === 0 ? "text-primary" : "text-muted-foreground"} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {format(parseISO(dateStr), "EEEE, MMM d")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {medication.dose} {medInfo?.unit ?? medication.doseUnit} · {medication.brandName}
                    </p>
                  </div>
                </div>
                {i === 0 && (
                  <span className="text-[10px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                    Next
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Why you started banner */}
      <AnimatePresence>
        {showWhyBanner && (
          <motion.div
            key="why-banner"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8, height: 0, marginTop: 0, marginBottom: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="bg-primary/5 border border-primary/20 rounded-3xl p-4 shadow-sm"
            data-testid="why-banner"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center text-base flex-shrink-0 mt-0.5">
                  💫
                </div>
                <div className="space-y-1 min-w-0">
                  <p className="text-[10px] font-black text-primary/70 uppercase tracking-widest">
                    Why you started
                  </p>
                  <p className="text-sm text-foreground leading-snug">
                    {user.motivations![0]}
                  </p>
                  {user.motivations!.length > 1 && (
                    <p className="text-sm text-foreground/80 leading-snug">
                      {user.motivations![1]}
                    </p>
                  )}
                </div>
              </div>
              <button
                aria-label="Dismiss"
                data-testid="dismiss-why-banner"
                onClick={() => setWhyDismissed(true)}
                className="p-1.5 rounded-xl bg-muted/60 hover:bg-muted transition-colors flex-shrink-0 mt-0.5"
              >
                <X size={14} className="text-muted-foreground" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Log Dose bottom sheet — portaled to body to escape page-enter stacking context */}
      {createPortal(<AnimatePresence>
        {showLogForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: "none" }}
            className="fixed inset-0 bg-foreground/40 backdrop-blur-sm z-[60] flex items-end"
            onClick={(e) => e.target === e.currentTarget && handleCloseLogForm()}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25 }}
              className="w-full max-w-md mx-auto bg-card rounded-t-3xl flex flex-col"
              style={{ maxHeight: "88dvh" }}
            >
              {/* Fixed header */}
              <div className="flex items-center justify-between px-6 pt-6 pb-4 flex-shrink-0">
                <h3 className="text-lg font-bold text-foreground">
                  {showDoseConfirm ? "Dose Logged" : "Log My Dose"}
                </h3>
                <button
                  className="p-1.5 rounded-xl bg-muted"
                  onClick={handleCloseLogForm}
                  data-testid="close-log-form"
                >
                  <X size={16} className="text-muted-foreground" />
                </button>
              </div>

              {showDoseConfirm ? (
                <>
                  {/* Scrollable confirm body */}
                  <div className="flex-1 overflow-y-auto px-6 space-y-4 pb-2" data-testid="dose-confirm-screen">
                    <div className="flex flex-col items-center gap-3 py-2">
                      <div className="w-14 h-14 rounded-2xl bg-secondary/10 flex items-center justify-center">
                        <CheckCircle2 size={28} className="text-secondary" />
                      </div>
                      <div className="text-center">
                        <p className="font-semibold text-foreground">
                          {logDoseAmount} {medInfo?.unit ?? medication.doseUnit} logged
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">{medication.brandName}</p>
                      </div>
                    </div>

                    <div className="med-notice border rounded-2xl p-4 space-y-1.5" data-testid="prescription-check-notice">
                      <div className="flex items-center gap-2">
                        <FlaskConical size={14} className="med-notice-icon-color flex-shrink-0" />
                        <p className="med-notice-heading text-xs font-semibold uppercase tracking-wider">Check Your Prescription</p>
                      </div>
                      <p className="med-notice-body text-sm leading-relaxed" data-testid="pharmacist-note-text">
                        Confirm that this medication and dose match your prescription. Jotrea records
                        your entry; it does not recommend or change dosages.
                      </p>
                      <button
                        data-testid="view-med-guide-link"
                        className="med-notice-link text-xs font-semibold underline underline-offset-2 mt-0.5 transition-colors"
                        onClick={() => { handleCloseLogForm(); navigate("/med-info"); }}
                      >
                        View medication information →
                      </button>
                    </div>

                    {/* Side effect picker */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Side Effects (optional)</p>
                      <div className="flex flex-wrap gap-2">
                        {SIDE_EFFECTS_LIST.map((effect) => {
                          const active = selectedSideEffects.includes(effect.id);
                          return (
                            <button
                              key={effect.id}
                              onClick={() => toggleSideEffect(effect.id)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border-2 transition-all ${
                                active
                                  ? "border-secondary bg-secondary/10 text-secondary"
                                  : "border-border bg-background text-muted-foreground"
                              }`}
                            >
                              {effect.emoji} {effect.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Sticky confirm footer */}
                  <div className="px-6 pt-3 pb-6 flex-shrink-0 border-t border-border/50" style={{ paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}>
                    <Button
                      className="w-full h-12 rounded-2xl font-semibold"
                      onClick={handleDoneDoseConfirm}
                      data-testid="done-dose-confirm"
                    >
                      Done
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  {/* Scrollable form body */}
                  <div className="flex-1 overflow-y-auto px-6 space-y-3 pb-2">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-muted-foreground">Date</label>
                        <Input
                          type="date"
                          value={logDate}
                          onChange={(e) => setLogDate(e.target.value)}
                          className="rounded-xl"
                          data-testid="log-date"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-muted-foreground">Time</label>
                        <Input
                          type="time"
                          value={logTime}
                          onChange={(e) => setLogTime(e.target.value)}
                          className="rounded-xl"
                          data-testid="log-time"
                        />
                      </div>
                    </div>

                    {medInfo && medInfo.doses.length > 1 && (() => {
                      const currentIdx = medInfo.doses.indexOf(medication.dose);
                      const selectedIdx = medInfo.doses.indexOf(logDoseAmount);
                      const isAheadOfSchedule = selectedIdx > currentIdx && currentIdx !== -1;
                      return (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-xs font-semibold text-muted-foreground">Dose Amount</label>
                            <span className="text-[10px] font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                              Current step: {medication.dose} {medInfo.unit}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2" data-testid="dose-amount-picker">
                            {medInfo.doses.map((d) => {
                              const isCurrent = d === medication.dose;
                              const isSelected = d === logDoseAmount;
                              return (
                                <button
                                  key={d}
                                  data-testid={`dose-amount-${d}`}
                                  className={`relative rounded-2xl py-3 text-sm font-bold border-2 transition-all ${
                                    isSelected
                                      ? "border-secondary bg-secondary/10 text-secondary"
                                      : "border-border bg-background text-foreground"
                                  }`}
                                  onClick={() => setLogDoseAmount(d)}
                                >
                                  {d} {medInfo.unit}
                                  {isCurrent && (
                                    <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[9px] font-black bg-primary text-primary-foreground px-1.5 py-0.5 rounded-full uppercase tracking-wide whitespace-nowrap">
                                      My step
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                          <AnimatePresence>
                            {isAheadOfSchedule && (
                              <motion.div
                                initial={{ opacity: 0, y: -4 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -4 }}
                                transition={{ duration: 0.2 }}
                                className="flex items-start gap-2 rounded-2xl p-3 bg-amber-50 border border-amber-200 dark:bg-[#382b22] dark:border-[#84613b]"
                                data-testid="escalation-skip-warning"
                              >
                                <AlertCircle size={14} className="text-amber-600 dark:text-[#ffda92] flex-shrink-0 mt-0.5" />
                                <p className="text-xs text-amber-800 dark:text-[#ffe3ae] leading-relaxed">
                                  This differs from the {medication.dose} {medInfo.unit} dose you currently track.
                                  Jotrea cannot recommend a dosage change. Only log a different dose if your
                                  healthcare provider prescribed it.
                                </p>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })()}

                    {!isOralMedication(medication, medInfo) && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-muted-foreground">Injection Site</label>
                          {user.injectionSiteHistory && user.injectionSiteHistory.length > 0 && (
                            <span className="text-[10px] text-secondary font-semibold">↺ Next site in your tracking rotation</span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {INJECTION_SITES.map((site) => (
                            <button
                              key={site}
                              data-testid={`log-site-${site.toLowerCase().replace(" ", "-")}`}
                              className={`py-2.5 rounded-xl text-sm font-medium border-2 transition-all ${
                                logSite === site
                                  ? "border-secondary bg-secondary/10 text-secondary"
                                  : "border-border bg-background text-foreground"
                              }`}
                              onClick={() => setLogSite(site)}
                            >
                              {site}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted-foreground">Notes (optional)</label>
                      <Input
                        placeholder="Side effects, feelings..."
                        value={logNotes}
                        onChange={(e) => setLogNotes(e.target.value)}
                        className="rounded-xl"
                        data-testid="log-notes"
                      />
                    </div>
                  </div>

                  {/* Sticky action footer — always visible above home indicator */}
                  <div className="px-6 pt-3 flex-shrink-0 border-t border-border/50"
                    style={{ paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}>
                    <Button
                      className="w-full h-12 rounded-2xl font-semibold"
                      onClick={handleLogDose}
                      data-testid="submit-log-dose"
                    >
                      <Plus size={16} className="mr-2" />
                      Log This Dose
                    </Button>
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}

      {/* Add Weight bottom sheet — portaled to body to escape page-enter stacking context */}
      {createPortal(<AnimatePresence>
        {showWeightForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, pointerEvents: "none" }}
            className="fixed inset-0 bg-foreground/40 backdrop-blur-sm z-[60] flex items-end"
            onClick={(e) => e.target === e.currentTarget && closeWeightForm()}
          >
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25 }}
              className="w-full max-w-md mx-auto bg-card rounded-t-3xl flex flex-col"
              style={{ maxHeight: "88dvh" }}
            >
              {/* Fixed header */}
              <div className="flex items-center justify-between px-6 pt-6 pb-4 flex-shrink-0">
                <h3 className="text-lg font-bold text-foreground">Add Weight</h3>
                <button
                  className="p-1.5 rounded-xl bg-muted"
                  onClick={closeWeightForm}
                  data-testid="close-weight-form"
                >
                  <X size={16} className="text-muted-foreground" />
                </button>
              </div>

              {/* Scrollable form body */}
              <div className="flex-1 overflow-y-auto px-6 space-y-4 pb-2">
                {pendingWeight ? (
                  <>
                    <p className="text-sm text-muted-foreground">
                      {pendingWeight.value} {pendingWeight.units} on {pendingWeight.date}
                      {previousWeightEntry(weights, pendingWeight.date, pendingWeight.units) && (
                        <> · Previous: {previousWeightEntry(weights, pendingWeight.date, pendingWeight.units)!.weight} {pendingWeight.units}</>
                      )}
                    </p>
                    <WeightChangeConfirmation onEdit={() => setPendingWeight(null)} onConfirm={confirmWeight} />
                  </>
                ) : (
                  <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted-foreground">
                      Weight ({user.units})
                    </label>
                    <Input
                      type="number"
                      placeholder={user.units === "lbs" ? "e.g. 195" : "e.g. 88"}
                      value={weightValue}
                      onChange={(e) => {
                        setWeightValue(e.target.value);
                        setPendingWeight(null);
                        if (weightError) setWeightError("");
                      }}
                      className="rounded-xl"
                      data-testid="quick-weight-value"
                      aria-invalid={weightError ? "true" : undefined}
                      aria-describedby={weightError ? "quick-weight-error" : undefined}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted-foreground">Date</label>
                    <Input
                      type="date"
                      value={weightDate}
                      onChange={(e) => {
                        setWeightDate(e.target.value);
                        setPendingWeight(null);
                      }}
                      className="rounded-xl"
                      data-testid="quick-weight-date"
                    />
                  </div>
                </div>

                {weightError && (
                  <p
                    id="quick-weight-error"
                    role="alert"
                    className="text-xs font-medium text-destructive"
                  >
                    {weightError}
                  </p>
                )}

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-muted-foreground">Notes (optional)</label>
                  <Input
                    placeholder="Morning weight, post-workout..."
                    value={weightNotes}
                    onChange={(e) => setWeightNotes(e.target.value)}
                    className="rounded-xl"
                    data-testid="quick-weight-notes"
                  />
                </div>
                  </>
                )}
              </div>

              {/* Sticky footer — always visible above home indicator */}
              {!pendingWeight && (
                <div
                  className="px-6 pt-3 flex-shrink-0 border-t border-border/50"
                  style={{ paddingBottom: "max(24px, env(safe-area-inset-bottom))" }}
                >
                  <Button
                    className="w-full h-12 rounded-2xl font-semibold"
                    onClick={handleAddWeight}
                    data-testid="submit-weight-btn"
                  >
                    <Scale size={16} className="mr-2" />
                    Save Entry
                  </Button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </PageContainer>
  );
}

function StatCard({
  label,
  value,
  sub,
  icon,
  "data-testid": dataTestId,
}: {
  label: string;
  value: string;
  sub: string;
  icon?: React.ReactNode;
  "data-testid"?: string;
}) {
  return (
    <div
      className="bg-card rounded-2xl p-3.5 shadow-sm border border-border text-center space-y-0.5"
      data-testid={dataTestId}
    >
      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wide">{label}</p>
      <div className="flex items-center justify-center gap-1">
        {icon}
        <p className="text-xl font-bold text-foreground">{value}</p>
      </div>
      <p className="text-[10px] text-muted-foreground">{sub}</p>
    </div>
  );
}

function formatActivityLevel(level: string) {
  const map: Record<string, string> = {
    sedentary: "Sedentary",
    lightly_active: "Lightly Active",
    active: "Active",
    very_active: "Very Active",
  };
  return map[level] ?? level;
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}
