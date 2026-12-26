import { BloomSettings } from "@/bloom/Settings";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import {
  Bell,
  Syringe,
  Info,
  RefreshCw,
  Download,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ShieldCheck,
  User,
  Sun,
  Moon,
  Monitor,
  BookOpen,
  Crown,
  ChevronRight,
  Pill,
  FileHeart,
  FileText,
  FileUp,
  HeartPulse,
  Table2,
  Upload,
} from "lucide-react";
import { PageContainer } from "@/components/PageContainer";
import { birthdayAge } from "@/utils/measurementValidation";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useUser, useMedication, useDoses, useWeights } from "@/hooks/useMedication";
// doses is needed for notification scheduling
import { useTheme } from "@/hooks/useTheme";
import { useReviewerAccess } from "@/hooks/useReviewerAccess";
import { medications } from "@/data/medications";
import { motion } from "framer-motion";
import { format, parseISO } from "date-fns";
import { getFrequencyLabel, getNextDoseDate } from "@/utils/dates";
import {
  buildDoseCSV,
  buildSymptomCSV,
  buildWeightCSV,
  getCsvExportFilenames,
  exportCSVFiles,
  isPremium,
} from "@/utils/featureGates";
import { exportHealthReportPdfs } from "@/utils/healthReportPdf";
import { buildDailyTargetsCSV, readDailyTargetsForExport } from "@/utils/dailyTargetsExport";
import { subscriptionService } from "@/services/subscriptionService";
import {
  getSubscriptionManagementUrl,
  isAndroidCapacitor,
  isIosCapacitor,
  isNativeCapacitor,
} from "@/utils/capacitor";
import { applySubscriptionStatus } from "@/utils/subscriptionState";
import { dosesForMedication, getMedicationTrackingId } from "@/utils/medicationDoses";
import {
  scheduleAllNotifications,
  cancelAllNotifications,
  rescheduleAllNotifications,
  getNextScheduledTime,
  isNotificationSupported,
} from "@/utils/notifications";
import { useNotifications } from "@/hooks/useNotifications";
import { trackEvent } from "@/lib/analytics";
import { ChangeMedicationSheet } from "@/components/ChangeMedicationSheet";
import type { MedicationData } from "@/types";
import { getInstalledAppVersion, WEB_APP_VERSION } from "@/utils/appVersion";
import {
  getHealthKitAuthorizationStatus,
  exportHealthKitWeights,
  getFailedHealthKitWeightExports,
  isHealthKitAvailable,
  mergeHealthKitWeights,
  readHealthKitWeights,
  requestHealthKitAuthorization,
  retryFailedHealthKitWeights,
  type HealthKitAuthorization,
  type HealthKitAvailability,
} from "@/utils/healthKit";

const LBS_PER_KG = 2.20462;
const CM_PER_INCH = 2.54;

const STEPS_BY_ACTIVITY: Record<string, number> = {
  sedentary: 5000,
  lightly_active: 7000,
  active: 9000,
  very_active: 10000,
};

const ADVANCE_OPTIONS = [
  { value: "1", label: "1 hour before" },
  { value: "2", label: "2 hours before" },
  { value: "24", label: "Day before" },
];

const ALL_MOTIVATIONS = [
  { text: "Feel more confident", emoji: "✨" },
  { text: "Fresh start", emoji: "🌱" },
  { text: "Boost my energy", emoji: "⚡" },
  { text: "Improve my health", emoji: "❤️" },
  { text: "Show up for loved ones", emoji: "👨‍👩‍👧" },
  { text: "Special event coming up", emoji: "🎉" },
  { text: "Feel good in my clothes", emoji: "👗" },
  { text: "Other", emoji: "💬" },
];

const ALL_SIDE_EFFECTS = [
  { label: "Nausea", emoji: "🤢" },
  { label: "Fatigue", emoji: "😴" },
  { label: "Hair Loss", emoji: "💇" },
  { label: "Constipation", emoji: "😣" },
  { label: "Bloating", emoji: "😮‍💨" },
  { label: "Sulfur Burps", emoji: "💨" },
  { label: "Heartburn", emoji: "🔥" },
  { label: "Food Noise", emoji: "🍕" },
];

function calcAge(birthday: string): string {
  const age = birthdayAge(birthday);
  return age === null ? "Update birthday" : String(age);
}

function fmtActivity(level: string): string {
  const map: Record<string, string> = {
    sedentary: "Sedentary", lightly_active: "Lightly Active",
    active: "Active", very_active: "Very Active",
  };
  return map[level] ?? level;
}

function fmtPace(pace: number): string {
  const map: Record<number, string> = { 0.5: "Gentle", 1.0: "Moderate", 1.5: "Steady", 2.0: "Aggressive" };
  return map[pace] ?? `${pace} lbs/wk`;
}

export default function Settings() {
  const { user, setUser } = useUser();
  const { medication, setMedication } = useMedication();
  const { doses } = useDoses();
  const { weights, setWeights } = useWeights();
  const [, setLocation] = useLocation();
  const { permission, requestPermission } = useNotifications();
  const notificationsSupported = isNotificationSupported();
  const [changeMedOpen, setChangeMedOpen] = useState(false);
  const [editingBirthday, setEditingBirthday] = useState(false);
  const [birthdayDraft, setBirthdayDraft] = useState(user.birthday ?? "");
  const [birthdayError, setBirthdayError] = useState("");
  const [editingField, setEditingField] = useState<"motivations" | "side-effects" | "daily-targets" | null>(null);
  const [healthAvailability, setHealthAvailability] = useState<HealthKitAvailability>("checking");
  const [healthAuthorization, setHealthAuthorization] = useState<HealthKitAuthorization>("notDetermined");
  const [healthAction, setHealthAction] = useState<"authorize" | "import" | "export" | "retry" | null>(null);
  const [healthMessage, setHealthMessage] = useState<string | null>(null);
  const [failedHealthExports, setFailedHealthExports] = useState(() => getFailedHealthKitWeightExports(weights));
  const [dataExportAction, setDataExportAction] = useState<"pdf" | "csv" | null>(null);
  const [csvExportError, setCsvExportError] = useState<string | null>(null);
  const [exportPaywallOpen, setExportPaywallOpen] = useState(false);
  const [appVersion, setAppVersion] = useState(WEB_APP_VERSION);
  const [subscriptionCheck, setSubscriptionCheck] = useState<"checking" | "ready" | "error">(
    () => isNativeCapacitor() ? "checking" : "ready"
  );
  const setUserRef = useRef(setUser);
  setUserRef.current = setUser;
  const { theme, setTheme } = useTheme();
  const { grant: reviewerAccessGrant, isActive: hasReviewerAccess } = useReviewerAccess();
  const currentMedicationDoses = medication
    ? dosesForMedication(doses, medication, user.legacyDoseMedicationId)
    : [];
  const hasPlus = isPremium(user.subscription, reviewerAccessGrant);
  const isAndroidNative = isAndroidCapacitor();
  const reviewerOnly = hasReviewerAccess && user.subscription !== "premium";
  const canUseAppleHealth = isIosCapacitor() && hasPlus;

  useEffect(() => {
    let active = true;
    void getInstalledAppVersion().then((version) => {
      if (active) setAppVersion(version);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!isNativeCapacitor()) return;
    let active = true;
    setSubscriptionCheck("checking");
    void subscriptionService.getStatus()
      .then((status) => {
        if (!active) return;
        setUserRef.current((current) => applySubscriptionStatus(current, status));
        setSubscriptionCheck("ready");
      })
      .catch((error) => {
        if (!active) return;
        setSubscriptionCheck("error");
        console.warn("Unable to verify Jotrea Plus status in Settings", error);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!canUseAppleHealth) return;
    void (async () => {
      const available = await isHealthKitAvailable();
      if (!active) return;
      setHealthAvailability(available ? "available" : "unavailable");
      if (available) {
        try {
          const status = await getHealthKitAuthorizationStatus();
          if (active) setHealthAuthorization(status);
        } catch {
          if (active) setHealthMessage("Apple Health status could not be checked. Please try again.");
        }
      }
    })();
    return () => { active = false; };
  }, [canUseAppleHealth]);

  const toggleMotivation = useCallback((text: string) => {
    const current = user.motivations ?? [];
    const updated = current.includes(text) ? current.filter((m) => m !== text) : [...current, text];
    setUser({ ...user, motivations: updated });
  }, [user, setUser]);

  const toggleSideEffect = useCallback((label: string) => {
    const current = user.troublesomeSideEffects ?? [];
    const updated = current.includes(label) ? current.filter((s) => s !== label) : [...current, label];
    setUser({ ...user, troublesomeSideEffects: updated });
  }, [user, setUser]);

  const notifTime = user.notificationTime ?? "09:00";
  const pushEnabled = user.notificationsEnabled ?? false;

  const medInfo = medications.find((m) => m.id === medication?.id);

  const nextDoseDateObj = (() => {
    try {
      return medication ? getNextDoseDate(medication.startDate, medication.frequency, currentMedicationDoses) : null;
    } catch { return null; }
  })();
  const nextDoseDate = (() => {
    try {
      return nextDoseDateObj && !isNaN(nextDoseDateObj.getTime())
        ? format(nextDoseDateObj, "yyyy-MM-dd") : null;
    } catch { return null; }
  })();

  const nextReminderTime = useMemo(() => {
    if (!medication || !pushEnabled || permission !== "granted") return null;
    try { return getNextScheduledTime(medication, currentMedicationDoses, user); } catch { return null; }
  }, [medication, pushEnabled, permission, user.notificationTime]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reschedule whenever reminder time changes or notifications are toggled on
  useEffect(() => {
    if (!pushEnabled || !medication || permission !== "granted") return;
      rescheduleAllNotifications(medication, currentMedicationDoses, user, { allDoses: doses });
  }, [user.notificationTime, pushEnabled, permission]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePushToggle = async () => {
    if (pushEnabled) {
      setUser({ ...user, notificationsEnabled: false });
      await cancelAllNotifications();
      return;
    }
    if (permission === "denied") return; // denied-state banner already explains what to do
    const result = await requestPermission();
    if (result === "granted") {
      setUser({ ...user, notificationsEnabled: true });
      if (medication) await scheduleAllNotifications(medication, currentMedicationDoses, user, { allDoses: doses });
      trackEvent("notifications_enabled");
    }
  };

  const handleCsvExport = async () => {
    if (!hasPlus) {
      setExportPaywallOpen(true);
      return;
    }
    setCsvExportError(null);
    setDataExportAction("csv");
    try {
      const exportedAt = new Date();
      const filenames = getCsvExportFilenames(exportedAt);
      await exportCSVFiles([
        { filename: filenames.doses, content: buildDoseCSV(doses) },
        { filename: filenames.weights, content: buildWeightCSV(weights, user.units) },
        { filename: filenames.symptoms, content: buildSymptomCSV(doses) },
        { filename: filenames.doses.replace("jotrea-doses-", "jotrea-daily-targets-"), content: buildDailyTargetsCSV(readDailyTargetsForExport()) },
      ]);
      trackEvent("data_exported", { format: "csv" });
    } catch (error) {
      setCsvExportError(error instanceof Error ? error.message : "CSV export failed. Please try again.");
    } finally {
      setDataExportAction(null);
    }
  };

  const handlePdfExport = async () => {
    if (!hasPlus) {
      setExportPaywallOpen(true);
      return;
    }
    setDataExportAction("pdf");
    try {
      await exportHealthReportPdfs({
        patientName: user.name,
        doses,
        weights,
        units: user.units,
      });
      trackEvent("data_exported", { format: "pdf" });
    } finally {
      setDataExportAction(null);
    }
  };

  const handleHealthAuthorization = async () => {
    setHealthAction("authorize");
    setHealthMessage(null);
    try {
      const status = await requestHealthKitAuthorization();
      setHealthAuthorization(status);
      setHealthMessage(
        status === "authorized"
          ? "Apple Health is connected."
          : status === "denied"
            ? "Apple Health access is off. Enable it in the Health app or iPhone Settings."
            : "Apple Health permission was not granted."
      );
    } catch {
      setHealthMessage("Apple Health could not be connected. Please try again.");
    } finally {
      setHealthAction(null);
    }
  };

  const handleHealthImport = async () => {
    setHealthAction("import");
    setHealthMessage(null);
    try {
      const samples = await readHealthKitWeights(new Date("2000-01-01T00:00:00"));
      const merged = mergeHealthKitWeights(weights, samples, user.units);
      const imported = merged.length - weights.length;
      if (imported) setWeights(merged);
      setHealthMessage(imported ? `Imported ${imported} weight ${imported === 1 ? "entry" : "entries"} from Apple Health.` : "Your tracked weights are already up to date.");
    } catch {
      setHealthMessage("Apple Health weights could not be imported. Please try again.");
    } finally {
      setHealthAction(null);
    }
  };

  const handleHealthExport = async () => {
    setHealthAction("export");
    setHealthMessage(null);
    try {
      const { exported, skipped, failed, failedEntries } = await exportHealthKitWeights(weights, user.units);
      setFailedHealthExports(failedEntries);
      const summary = [
        `${exported} exported`,
        `${skipped} skipped`,
        `${failed} failed`,
      ].join(", ");
      setHealthMessage(`Apple Health weight export complete: ${summary}.`);
    } finally {
      setHealthAction(null);
    }
  };

  const handleFailedHealthExportRetry = async () => {
    setHealthAction("retry");
    setHealthMessage(null);
    try {
      const { exported, failed, failedEntries } = await retryFailedHealthKitWeights(weights, user.units);
      setFailedHealthExports(failedEntries);
      setHealthMessage(
        failed === 0
          ? `Retry complete: ${exported} ${exported === 1 ? "entry" : "entries"} exported.`
          : `Retry complete: ${exported} exported, ${failed} still failed.`
      );
    } finally {
      setHealthAction(null);
    }
  };

  const handleToggleUnits = (newUnits: "lbs" | "kg") => {
    const currentUnits = user.units;
    if (newUnits === currentUnits) return;
    const toLbs = newUnits === "lbs";
    const factor = toLbs ? LBS_PER_KG : 1 / LBS_PER_KG;

    // Convert all weight entries
    const convertedWeights = weights.map((w) => ({
      ...w,
      weight: Number.isFinite(w.weight) ? parseFloat((w.weight * factor).toFixed(1)) : w.weight,
    }));
    setWeights(convertedWeights);

    // Convert goal weight (source from stored canonical fields)
    let newGoal: number | null = null;
    if (toLbs) {
      const lbsGoal = user.goalWeightLbs ?? (user.goalWeightKg ? parseFloat((user.goalWeightKg * LBS_PER_KG).toFixed(1)) : null);
      newGoal = lbsGoal;
    } else {
      const kgGoal = user.goalWeightKg ?? (user.goalWeightLbs ? parseFloat((user.goalWeightLbs / LBS_PER_KG).toFixed(1)) : null);
      newGoal = kgGoal;
    }

    // Convert stored height
    let newHeight: number | null = null;
    const currentHeightInches = (user.heightFt ?? 0) * 12 + (user.heightIn ?? 0) || user.height || null;
    const currentHeightCm = user.heightCm ?? (currentHeightInches ? currentHeightInches * CM_PER_INCH : null);
    if (toLbs && currentHeightCm) {
      newHeight = currentHeightCm / CM_PER_INCH;
    } else if (!toLbs && currentHeightInches) {
      newHeight = currentHeightInches * CM_PER_INCH;
    }

    // Persist conversion into user
    const updatedUser = { ...user, units: newUnits };
    if (newGoal != null) {
      if (toLbs) {
        updatedUser.goalWeightLbs = newGoal;
        updatedUser.goalWeightKg = parseFloat((newGoal / LBS_PER_KG).toFixed(1));
      } else {
        updatedUser.goalWeightKg = newGoal;
        updatedUser.goalWeightLbs = parseFloat((newGoal * LBS_PER_KG).toFixed(1));
      }
      updatedUser.goalWeight = newGoal;
    }
    if (newHeight != null) {
      if (toLbs) {
        updatedUser.height = newHeight;
        updatedUser.heightFt = Math.floor(newHeight / 12);
        updatedUser.heightIn = newHeight % 12;
      } else {
        updatedUser.heightCm = newHeight;
        updatedUser.height = newHeight;
      }
    }
    setUser(updatedUser);
  };

  const handleChangeMed = () => {
    setChangeMedOpen(true);
  };

  const handleMedConfirmed = (newMed: MedicationData) => {
    if (medication && !user.legacyDoseMedicationId) {
      setUser({ ...user, legacyDoseMedicationId: getMedicationTrackingId(medication) });
    }
    setMedication(newMed);
  };

  const permissionIcon =
    permission === "granted" ? (
      <CheckCircle2 size={14} className="text-secondary" />
    ) : permission === "denied" ? (
      <XCircle size={14} className="text-destructive" />
    ) : (
      <AlertCircle size={14} className="text-muted-foreground" />
    );

  const permissionLabel =
    permission === "granted" ? "Allowed" : permission === "denied" ? "Blocked in browser" : "Not set";

  return (
    <>
    <ChangeMedicationSheet
      open={changeMedOpen}
      onOpenChange={setChangeMedOpen}
      onConfirm={handleMedConfirmed}
      injectionSiteHistory={user.injectionSiteHistory}
      currentMedication={medication}
      pastDoseCount={doses.length}
    />
    <AlertDialog open={exportPaywallOpen} onOpenChange={setExportPaywallOpen}>
      <AlertDialogContent data-testid="export-plus-paywall">
        <AlertDialogHeader>
          <AlertDialogTitle>Share with Your Provider</AlertDialogTitle>
          <AlertDialogDescription>
            Export your dose, weight, and symptom history to share with your healthcare provider.
            Upgrade to Jotrea Plus to unlock PDF reports and CSV data export.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid="button-export-maybe-later">
            Maybe Later
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              setExportPaywallOpen(false);
              setLocation("/plus");
            }}
            data-testid="button-export-upgrade"
          >
            Upgrade to Plus
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <PageContainer className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
      </div>

      <div className="med-notice rounded-2xl border px-4 py-3" data-testid="settings-medical-disclaimer">
        <p className="med-notice-body text-xs leading-relaxed">
          <strong>Jotrea is a tracking and reminder tool only.</strong> It does not provide medical
          advice, calculate dosages, or replace your healthcare provider. Always follow your
          doctor's prescribed instructions.
        </p>
      </div>

      {/* Profile */}
      <SettingsSection title="Profile" icon={<User size={14} className="text-muted-foreground" />}>
        <SettingsRow label="Name">
          <input
            type="text"
            value={user.name && user.name !== "User" ? user.name : ""}
            onChange={(e) => setUser({ ...user, name: e.target.value })}
            onFocus={(e) => {
              const el = e.currentTarget;
              setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
            }}
            placeholder="Enter your name"
            className="text-sm font-medium text-foreground bg-muted px-2 py-1 rounded-lg border-0 outline-none text-right max-w-[150px]"
          />
        </SettingsRow>
        <SettingsRow label="Gender">
          <span className="text-sm text-muted-foreground capitalize">{user.gender?.replace(/_/g, " ") || "Not set"}</span>
        </SettingsRow>
        <SettingsRow label="Age">
          <button type="button" onClick={() => { setBirthdayDraft(user.birthday ?? ""); setBirthdayError(""); setEditingBirthday(true); }}
            className="text-sm text-primary" data-testid="edit-birthday">
            {user.birthday ? calcAge(user.birthday) : "Update birthday"}
          </button>
        </SettingsRow>
        {editingBirthday && <div className="space-y-2 p-3 rounded-xl bg-muted">
          <label htmlFor="birthday-editor" className="text-sm font-semibold">Birthday</label>
          <input id="birthday-editor" type="date" value={birthdayDraft} onChange={e => { setBirthdayDraft(e.target.value); setBirthdayError(""); }}
            className="w-full rounded-lg p-2 bg-card" data-testid="birthday-editor" />
          {birthdayError && <p role="alert" className="text-xs text-destructive">{birthdayError}</p>}
          <div className="flex gap-2">
            <Button size="sm" onClick={() => {
              if (birthdayAge(birthdayDraft) === null) { setBirthdayError("Enter a valid birthday that is not in the future."); return; }
              setUser({ ...user, birthday: birthdayDraft }); setEditingBirthday(false);
            }}>Save birthday</Button>
            <Button size="sm" variant="outline" onClick={() => setEditingBirthday(false)}>Cancel</Button>
          </div>
        </div>}
        {user.activityLevel && (
          <SettingsRow label="Activity">
            <span className="text-sm text-muted-foreground">{fmtActivity(user.activityLevel)}</span>
          </SettingsRow>
        )}
        {user.goalPaceLbs && (
          <SettingsRow label="Goal Pace">
            <span className="text-sm text-muted-foreground">{fmtPace(user.goalPaceLbs)} · {user.goalPaceLbs} lbs/wk</span>
          </SettingsRow>
        )}
        {/* Motivations */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-sm text-foreground">Motivations</span>
            <button
              className="text-xs font-semibold text-primary px-2 py-0.5 rounded-lg hover:bg-primary/10 transition-colors"
              onClick={() => setEditingField(editingField === "motivations" ? null : "motivations")}
              data-testid="edit-motivations-btn"
            >
              {editingField === "motivations" ? "Done" : "Edit"}
            </button>
          </div>
          {editingField === "motivations" ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {ALL_MOTIVATIONS.map((opt) => {
                const selected = (user.motivations ?? []).includes(opt.text);
                return (
                  <button
                    key={opt.text}
                    onClick={() => toggleMotivation(opt.text)}
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-full border transition-all ${
                      selected
                        ? "bg-primary/15 border-primary/30 text-primary"
                        : "bg-muted border-border text-muted-foreground"
                    }`}
                  >
                    <span>{opt.emoji}</span>
                    {opt.text}
                  </button>
                );
              })}
            </div>
          ) : (user.motivations ?? []).length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {(user.motivations ?? []).map((m) => (
                <span
                  key={m}
                  className="inline-flex items-center text-xs font-medium px-2.5 py-1 rounded-full bg-primary/10 text-primary"
                >
                  {m}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">None set — tap Edit to add</p>
          )}
        </div>

        {/* Side Effects */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-sm text-foreground">Side Effects</span>
            <button
              className="text-xs font-semibold text-primary px-2 py-0.5 rounded-lg hover:bg-primary/10 transition-colors"
              onClick={() => setEditingField(editingField === "side-effects" ? null : "side-effects")}
              data-testid="edit-side-effects-btn"
            >
              {editingField === "side-effects" ? "Done" : "Edit"}
            </button>
          </div>
          {editingField === "side-effects" ? (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {ALL_SIDE_EFFECTS.map((opt) => {
                const selected = (user.troublesomeSideEffects ?? []).includes(opt.label);
                return (
                  <button
                    key={opt.label}
                    onClick={() => toggleSideEffect(opt.label)}
                    className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-full border transition-all ${
                      selected
                        ? "bg-amber-100 border-amber-300 text-amber-800"
                        : "bg-muted border-border text-muted-foreground"
                    }`}
                  >
                    <span>{opt.emoji}</span>
                    {opt.label}
                  </button>
                );
              })}
            </div>
          ) : (user.troublesomeSideEffects ?? []).length > 0 ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {(user.troublesomeSideEffects ?? []).map((se) => (
                <span
                  key={se}
                  className="inline-flex items-center text-xs font-medium px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200"
                >
                  {se}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">None reported — tap Edit to add</p>
          )}
        </div>

        <div className="pt-2 pb-1 border-t border-border mt-2">
          <SettingsRow label="Weight Units">
            <div className="flex gap-1 bg-muted rounded-lg p-0.5">
              <button
                className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-all ${
                  user.units === "lbs" ? "bg-card shadow text-foreground" : "text-muted-foreground"
                }`}
                onClick={() => handleToggleUnits("lbs")}
                data-testid="setting-units-lbs"
              >
                lbs
              </button>
              <button
                className={`text-xs font-semibold px-2.5 py-1 rounded-md transition-all ${
                  user.units === "kg" ? "bg-card shadow text-foreground" : "text-muted-foreground"
                }`}
                onClick={() => handleToggleUnits("kg")}
                data-testid="setting-units-kg"
              >
                kg
              </button>
            </div>
          </SettingsRow>
        </div>

        {/* Only show injection history when the user has injection doses — hidden for oral-only users */}
        {currentMedicationDoses.some(d => d.site && d.site !== "oral") && (
          <div className="pt-2 pb-1 border-t border-border mt-2 space-y-2">
            <p className="text-sm font-semibold text-foreground">Injection History</p>
            <div className="space-y-1.5">
              {[...currentMedicationDoses]
                .filter(d => d.site && d.site !== "oral")
                .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))
                .slice(0, 5)
                .map((d) => (
                  <div key={d.id} className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      {d.site} · {format(parseISO(d.date), "MMM d")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {d.doseAmount} · {d.time}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        )}
      </SettingsSection>

      {/* Medication */}
      <SettingsSection title="Medication" icon={<Syringe size={14} className="text-muted-foreground" />}>
        {medication ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Syringe size={18} className="text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">{medication.brandName}</p>
                <p className="text-xs text-muted-foreground">
                  {medication.dose} {medInfo?.unit} · {getFrequencyLabel(medication.frequency)}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full rounded-xl gap-2"
              onClick={handleChangeMed}
              data-testid="change-med-btn"
            >
              <RefreshCw size={14} />
              Change Medication
            </Button>
          </div>
        ) : (
          <Button
            size="sm"
            className="rounded-xl gap-2"
            onClick={handleChangeMed}
            data-testid="setup-med-btn"
          >
            <Syringe size={14} />
            Set up Medication
          </Button>
        )}
      </SettingsSection>

      {/* Jotrea Plus */}
      <SettingsSection title="Jotrea Plus" icon={<Crown size={14} className="text-primary" />}>
        <div className="rounded-2xl bg-gradient-to-br from-primary/10 to-secondary/10 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-foreground" data-testid="status-subscription">
                {reviewerOnly
                  ? "Reviewer access"
                  : subscriptionCheck === "checking"
                  ? "Checking Plus status…"
                  : subscriptionCheck === "error"
                    ? "Status unavailable"
                    : user.subscription === "premium" ? "Plus active" : "Free"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {reviewerOnly
                  ? "Reviewer access is active on this Android installation."
                  : subscriptionCheck === "checking"
                  ? "Confirming your App Store access."
                  : subscriptionCheck === "error"
                    ? "Open Plus to check your App Store access again."
                    : user.subscription === "premium"
                      ? "Expanded organization and reporting are unlocked."
                      : "Your essential tracking features stay free."}
              </p>
            </div>
            {subscriptionCheck === "ready" && user.subscription === "premium" ? (
              <Button asChild size="sm" className="rounded-xl">
                <a
                  href={getSubscriptionManagementUrl()}
                  target="_blank"
                  rel="noreferrer"
                  data-testid="button-manage-subscription"
                >
                  Manage
                </a>
              </Button>
            ) : subscriptionCheck !== "checking" ? (
              <Button
                size="sm"
                className="rounded-xl"
                onClick={() => setLocation("/plus")}
                data-testid="button-manage-subscription"
              >
                Explore
              </Button>
            ) : null}
          </div>
        </div>
        <div className="divide-y divide-border">
          <PlusFeatureRow
            icon={<Pill size={15} />}
            label="Medication Cabinet"
            onClick={() => setLocation("/medication-cabinet")}
            testId="button-medication-cabinet"
          />
          <PlusFeatureRow
            icon={<FileHeart size={15} />}
            label="Provider Visit Summary"
            onClick={() => setLocation("/visit-summary")}
            testId="button-visit-summary"
          />
          <PlusFeatureRow
            icon={<FileText size={15} />}
            label="Visit Notes"
            onClick={() => setLocation("/visit-notes")}
            testId="button-visit-notes"
          />
          {isAndroidNative && (
            <PlusFeatureRow
              icon={<ShieldCheck size={15} />}
              label="Reviewer Access"
              onClick={() => setLocation("/reviewer-access")}
              testId="button-reviewer-access"
            />
          )}
        </div>
      </SettingsSection>

      {canUseAppleHealth && (
        <SettingsSection title="Apple Health" icon={<HeartPulse size={14} className="text-primary" />}>
          {healthAvailability === "checking" ? (
            <p className="text-xs text-muted-foreground" data-testid="healthkit-checking">
              Checking Apple Health availability…
            </p>
          ) : healthAvailability === "unavailable" ? (
            <p className="text-xs leading-relaxed text-muted-foreground" data-testid="healthkit-unavailable">
              Apple Health weight sync is available in the Jotrea Plus iPhone app.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-primary/15 bg-primary/5 p-3">
                <p className="text-sm font-semibold text-foreground" data-testid="healthkit-status">
                  {healthAuthorization === "authorized"
                    ? "Apple Health connected"
                    : healthAuthorization === "denied"
                      ? "Apple Health access is off"
                      : "Connect Apple Health"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {healthAuthorization === "authorized"
                    ? "Import or export weight entries only when you choose an action below."
                    : "Allow Jotrea to read and write weight data in Apple Health."}
                </p>
              </div>

              {healthAuthorization !== "authorized" ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full rounded-xl gap-2"
                  onClick={handleHealthAuthorization}
                  disabled={healthAction !== null}
                  data-testid="healthkit-authorize"
                >
                  <HeartPulse size={14} />
                  {healthAction === "authorize" ? "Connecting…" : "Allow Apple Health Access"}
                </Button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl gap-1.5"
                    onClick={handleHealthImport}
                    disabled={healthAction !== null}
                    data-testid="healthkit-import"
                  >
                    <Download size={14} />
                    {healthAction === "import" ? "Importing…" : "Import weights"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl gap-1.5"
                    onClick={handleHealthExport}
                    disabled={healthAction !== null || weights.length === 0}
                    data-testid="healthkit-export"
                  >
                    <Upload size={14} />
                    {healthAction === "export" ? "Exporting…" : "Export weights"}
                  </Button>
                </div>
              )}
              {healthMessage && (
                <p className="text-xs leading-relaxed text-muted-foreground" role="status" data-testid="healthkit-message">
                  {healthMessage}
                </p>
              )}
              {failedHealthExports.length > 0 && (
                <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 space-y-2" data-testid="healthkit-failed-exports">
                  <div>
                    <p className="text-xs font-semibold text-foreground">
                      {failedHealthExports.length} weight {failedHealthExports.length === 1 ? "entry needs" : "entries need"} another attempt
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Failed: {failedHealthExports.map((entry) => format(parseISO(entry.date), "MMM d, yyyy")).join(", ")}. Successful and skipped entries will not be rewritten.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full rounded-xl gap-1.5"
                    onClick={handleFailedHealthExportRetry}
                    disabled={healthAction !== null}
                    data-testid="healthkit-retry-failed"
                  >
                    <RefreshCw size={14} />
                    {healthAction === "retry" ? "Retrying…" : "Retry failed entries"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </SettingsSection>
      )}

      {/* Appearance */}
      <SettingsSection title="Appearance" icon={<Sun size={14} className="text-muted-foreground" />}>
        <BloomSettings />
        <SettingsRow label="Theme">
          <div className="flex items-center gap-1 bg-muted rounded-xl p-0.5">
            {(
              [
                { value: "light", icon: <Sun size={13} />, label: "Light" },
                { value: "system", icon: <Monitor size={13} />, label: "Auto" },
                { value: "dark", icon: <Moon size={13} />, label: "Dark" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                onClick={() => setTheme(opt.value)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  theme === opt.value
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground"
                }`}
              >
                {opt.icon}
                {opt.label}
              </button>
            ))}
          </div>
        </SettingsRow>
      </SettingsSection>

      {/* Daily Targets */}
      <SettingsSection title="Daily Targets" icon={<span className="text-sm">🎯</span>}>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">Your health goals for each day</p>
            <button
              className="text-xs font-semibold text-primary px-2 py-0.5 rounded-lg hover:bg-primary/10 transition-colors"
              onClick={() => setEditingField(editingField === "daily-targets" ? null : "daily-targets")}
              data-testid="edit-daily-targets-btn"
            >
              {editingField === "daily-targets" ? "Done" : "Edit"}
            </button>
          </div>

          {editingField === "daily-targets" ? (
            <div className="space-y-3 pt-1">
              <SettingsRow label="💧 Water (cups)">
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={user.waterGoalCups ?? 8}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    setUser({ ...user, waterGoalCups: isNaN(v) || v <= 0 ? undefined : v });
                  }}
                  onFocus={(e) => {
                    const el = e.currentTarget;
                    setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
                  }}
                  className="text-sm font-medium text-foreground bg-muted px-2 py-1 rounded-lg border-0 outline-none text-right w-20"
                  data-testid="water-goal-input"
                />
              </SettingsRow>
              <SettingsRow label="🥩 Protein (g)">
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={user.proteinGoalG ?? ""}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    setUser({ ...user, proteinGoalG: isNaN(v) || v <= 0 ? undefined : v });
                  }}
                  onFocus={(e) => {
                    const el = e.currentTarget;
                    setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
                  }}
                  placeholder={
                    user.currentWeightLbs
                      ? String(Math.round((user.currentWeightLbs / 2.20462) * 0.8))
                      : "Auto"
                  }
                  className="text-sm font-medium text-foreground bg-muted px-2 py-1 rounded-lg border-0 outline-none text-right w-20 placeholder:text-muted-foreground"
                  data-testid="protein-goal-input"
                />
              </SettingsRow>
              <SettingsRow label="👟 Steps / day">
                <input
                  type="number"
                  min={100}
                  max={100000}
                  step={500}
                  value={user.stepsGoal ?? ""}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    setUser({ ...user, stepsGoal: isNaN(v) || v <= 0 ? undefined : v });
                  }}
                  onFocus={(e) => {
                    const el = e.currentTarget;
                    setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
                  }}
                  placeholder={
                    user.activityLevel
                      ? String(STEPS_BY_ACTIVITY[user.activityLevel] ?? 7000)
                      : "7000"
                  }
                  className="text-sm font-medium text-foreground bg-muted px-2 py-1 rounded-lg border-0 outline-none text-right w-20 placeholder:text-muted-foreground"
                  data-testid="steps-goal-input"
                />
              </SettingsRow>
              <p className="text-[11px] text-muted-foreground px-0.5">
                Leave blank to use the general tracking default based on your profile.
              </p>
            </div>
          ) : (
            <div className="space-y-2 pt-0.5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">💧 Water</span>
                <span className="text-sm font-medium text-foreground">{user.waterGoalCups ?? 8} cups</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">🥩 Protein</span>
                <span className="text-sm font-medium text-foreground">
                  {user.proteinGoalG
                    ? `${user.proteinGoalG}g`
                    : user.currentWeightLbs
                    ? `${Math.round((user.currentWeightLbs / 2.20462) * 0.8)}g`
                    : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">👟 Steps</span>
                <span className="text-sm font-medium text-foreground">
                  {(
                    user.stepsGoal ??
                    (user.activityLevel ? STEPS_BY_ACTIVITY[user.activityLevel] : 7000) ??
                    7000
                  ).toLocaleString()}{" "}
                  / day
                </span>
              </div>
            </div>
          )}
        </div>
      </SettingsSection>

      {/* Notifications */}
      <SettingsSection title="Notifications" icon={<Bell size={14} className="text-muted-foreground" />}>
        {!notificationsSupported ? (
          <p className="text-xs text-muted-foreground leading-relaxed" data-testid="notifications-unsupported">
            Reminders aren't available in this version of the app. You can still log doses and
            weigh-ins anytime from the Home and Weight tabs.
          </p>
        ) : (
        <div className="space-y-3">
          {/* Denied-state banner */}
          {permission === "denied" && (
            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl p-3 space-y-1">
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">Notifications disabled</p>
              <p className="text-xs text-amber-700 dark:text-amber-400 leading-relaxed">
                Go to {isAndroidNative ? "Android" : "iPhone"} Settings → Notifications → Jotrea, then turn on Allow Notifications.
              </p>
            </div>
          )}

          <SettingsRow label="Dose Reminders">
            <button
              data-testid="push-toggle"
              className="relative w-12 h-6 rounded-full flex-shrink-0 overflow-hidden"
              style={{ backgroundColor: (pushEnabled && permission === "granted") ? '#D4A574' : 'var(--color-muted)' }}
              onClick={handlePushToggle}
            >
              <motion.span
                layout
                transition={{ type: "spring", stiffness: 700, damping: 30 }}
                className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow-md"
                style={{ left: (pushEnabled && permission === "granted") ? 'calc(100% - 22px)' : '2px' }}
              />
            </button>
          </SettingsRow>

          <p className="text-xs text-muted-foreground px-1">
            {permission === "granted" && pushEnabled
              ? "Notifications enabled — dose reminders and weekly weigh-in"
              : permission === "denied"
              ? `Notifications disabled — enable in ${isAndroidNative ? "Android" : "iOS"} Settings`
              : "We'll remind you on dose days and weigh-in days"}
          </p>
          {isAndroidNative && (
            <p className="text-xs leading-relaxed text-muted-foreground px-1" data-testid="android-reminder-caveat">
              Android battery settings may delay reminders. Do not rely on Jotrea as your only reminder.
            </p>
          )}

          {pushEnabled && permission === "granted" && (
            <>
              <SettingsRow label="Reminder Time">
                <input
                  type="time"
                  value={notifTime}
                  onChange={(e) => setUser({ ...user, notificationTime: e.target.value })}
                  onFocus={(e) => {
                    const el = e.currentTarget;
                    setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
                  }}
                  className="text-sm font-medium text-foreground bg-muted px-2 py-1 rounded-lg border-0 outline-none"
                  data-testid="notif-time"
                />
              </SettingsRow>

              {nextReminderTime && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted rounded-xl px-3 py-2">
                  <Bell size={11} className="flex-shrink-0" />
                  <span data-testid="next-reminder-display">
                    Next reminder: {format(nextReminderTime, "EEEE, MMM d 'at' h:mm a")}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
        )}
      </SettingsSection>

      {/* Data Export */}
      <SettingsSection title="Export & Share" icon={<FileText size={14} className="text-muted-foreground" />}>
        <div className="space-y-3">
          <p className="text-base text-muted-foreground">
            Share formatted medication and weight reports with your healthcare provider, or export all tracked data for spreadsheets.
          </p>
          <Button
            className="h-auto w-full justify-start gap-3 rounded-xl px-4 py-3 text-left"
            onClick={handlePdfExport}
            disabled={dataExportAction !== null}
            aria-label="Share readable dose, weight, and symptom reports as PDF files"
            data-testid="share-report-pdf-btn"
          >
            {dataExportAction === "pdf"
              ? <RefreshCw size={18} className="shrink-0 animate-spin" />
              : <FileUp size={18} className="shrink-0" />}
            <span className="min-w-0">
              <span className="block font-semibold">
                {dataExportAction === "pdf" ? "Preparing Reports…" : "Share 3 Reports (PDF)"}
              </span>
              <span className="mt-0.5 block whitespace-normal text-xs font-normal leading-relaxed text-primary-foreground/85">
                Medication, weight, and symptom summaries. Best for emailing or printing.
              </span>
            </span>
          </Button>
          <Button
            variant="outline"
            className="h-auto w-full justify-start gap-3 rounded-xl px-4 py-3 text-left"
            onClick={handleCsvExport}
            disabled={dataExportAction !== null}
            aria-label="Export dose, weight, symptom, and daily target data as CSV files for spreadsheets"
            data-testid="export-data-btn"
          >
            {dataExportAction === "csv"
              ? <RefreshCw size={18} className="shrink-0 animate-spin" />
              : <Table2 size={18} className="shrink-0" />}
            <span className="min-w-0">
              <span className="block font-semibold">
                {dataExportAction === "csv" ? "Preparing Data…" : "Export Data (CSV)"}
              </span>
              <span className="mt-0.5 block whitespace-normal text-xs font-normal leading-relaxed text-muted-foreground">
                Dose, weight, symptom, and daily target records. Best for Excel or Google Sheets.
              </span>
            </span>
          </Button>
          {csvExportError && <p role="alert" className="text-xs text-destructive">{csvExportError}</p>}
        </div>
      </SettingsSection>

      {/* About */}
      <SettingsSection title="About" icon={<Info size={14} className="text-muted-foreground" />}>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground leading-relaxed">
            Backed by pharmacy expertise for your GLP-1 journey.
          </p>
          <p className="text-xs text-muted-foreground leading-relaxed">
            This app is for educational and tracking purposes only. It does not provide medical
            advice, diagnosis, treatment, or dosage recommendations. All medication information is
            sourced from publicly available FDA prescribing information. Always consult a qualified
            healthcare provider before making any medical decisions.
          </p>
          <button
            className="w-full flex items-center justify-between py-2 px-3 rounded-xl bg-muted/50 hover:bg-muted transition-colors"
            onClick={() => setLocation("/sources")}
            data-testid="sources-references-row"
          >
            <span className="flex items-center gap-2 text-sm font-medium text-foreground">
              <BookOpen size={14} className="text-muted-foreground" />
              Sources &amp; References
            </span>
            <span className="text-xs text-muted-foreground">›</span>
          </button>
          <div className="space-y-1">
            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-muted-foreground">App Name</span>
              <span className="text-sm font-semibold text-foreground">Jotrea</span>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-sm text-muted-foreground">Version</span>
               <span className="text-sm font-semibold text-foreground" data-testid="app-version">{appVersion}</span>
            </div>
          </div>
          <div className="pt-2 border-t border-border flex gap-4 text-xs font-medium text-muted-foreground">
            <button
              className="hover:text-foreground transition-colors"
              onClick={() => window.open("https://jotrea.carrd.co", "_blank", "noreferrer")}
            >Privacy Policy</button>
            <span>·</span>
            <button
              className="hover:text-foreground transition-colors"
              onClick={() => window.open("https://jotrea.carrd.co", "_blank", "noreferrer")}
            >Terms of Service</button>
            <span>·</span>
            <button
              className="hover:text-foreground transition-colors"
              onClick={() => window.open("https://jotrea.carrd.co", "_blank", "noreferrer")}
            >Support</button>
          </div>
        </div>
      </SettingsSection>

      {/* Account Deletion */}
      <div className="pt-14 pb-4">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" className="w-full rounded-2xl h-14 font-semibold shadow-lg">
              Delete All Data
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="rounded-3xl max-w-[calc(100%-40px)] w-full mx-auto p-6">
            <AlertDialogHeader className="space-y-3">
              <AlertDialogTitle className="text-xl">Delete All Data?</AlertDialogTitle>
              <AlertDialogDescription className="text-base text-muted-foreground">
                This will permanently delete all your data. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-6 flex-col-reverse sm:flex-col-reverse gap-3 sm:gap-0">
              <AlertDialogCancel className="mt-0 w-full h-12 rounded-xl text-base font-semibold border-0 bg-muted hover:bg-muted/80">Cancel</AlertDialogCancel>
              <AlertDialogAction 
                className="w-full h-12 rounded-xl text-base font-semibold bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-lg" 
                onClick={() => {
                  // Wipe ALL persisted state (doses, weights, user, daily
                  // check-ins, dismissed cards, theme, onboarding flag, and
                  // any future keys) and hard-reload so every in-memory hook
                  // resets — a true fresh-install state.
                  localStorage.clear();
                  window.location.replace(import.meta.env.BASE_URL);
                }}
              >
                Delete All Data
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </PageContainer>
    </>
  );
}

function SettingsSection({
  title,
  icon,
  children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-card rounded-3xl p-5 shadow-sm border border-border space-y-4">
      <div className="flex items-center gap-2">
        {icon}
        <h3 className="text-sm font-semibold text-foreground uppercase tracking-wide">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function SettingsRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-foreground">{label}</span>
      {children}
    </div>
  );
}

function PlusFeatureRow({
  icon,
  label,
  onClick,
  testId,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  testId: string;
}) {
  return (
    <button
      className="flex w-full items-center justify-between py-3 text-left"
      onClick={onClick}
      data-testid={testId}
    >
      <span className="flex items-center gap-2.5 text-sm font-medium text-foreground">
        <span className="text-primary">{icon}</span>
        {label}
      </span>
      <ChevronRight size={15} className="text-muted-foreground" />
    </button>
  );
}
