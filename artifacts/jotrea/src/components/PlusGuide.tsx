import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, ChevronRight, Crown, FileDown, HeartPulse, NotebookPen, Pill, Sparkles, X } from "lucide-react";
import { useLocation } from "wouter";
import { isIosCapacitor, isNativeCapacitor } from "@/utils/capacitor";
import { isPremium } from "@/utils/featureGates";
import { useReviewerAccess } from "@/hooks/useReviewerAccess";
import "./plus-guide.css";

const seenKey = "jotrea_plus_guide_seen";
const benefits = [
  { icon: NotebookPen, title: "Prepare for your next visit", detail: "Save questions in Visit Notes and bring a Provider Visit Summary.", path: "Jotrea Plus", color: "#ffdacf" },
  { icon: Pill, title: "Track more than one medication", detail: "Add prescribed medications and extra reminders in Medication Cabinet.", path: "Jotrea Plus", color: "#c8f1e2" },
  { icon: Sparkles, title: "Personalize Bloom", detail: "Preview Joti’s wardrobe and garden skies, and revisit monthly recaps.", path: "Appearance", color: "#fff0cf" },
  { icon: FileDown, title: "Take your history with you", detail: "Share PDF reports or save your data as a CSV spreadsheet.", path: "Export & Share", color: "#e1dcff" },
];
const health = { icon: HeartPulse, title: "Sync your weight", detail: "Import and export weight entries with Apple Health.", path: "Apple Health", color: "#ffd8e8" };

type GuideProps = { freeConfirmed: boolean; subscription: string; hasDose: boolean; busy: boolean };

export function PlusGuide({ freeConfirmed, subscription, hasDose, busy }: GuideProps) {
  const [, navigate] = useLocation();
  const { grant } = useReviewerAccess();
  const eligible = freeConfirmed && !isPremium(subscription, grant);
  const [open, setOpen] = useState(false);
  // Only auto-open on a return to Home, never during the first log or mid-interaction.
  const mayIntroduce = useRef(hasDose);
  useEffect(() => {
    const cancel = () => { mayIntroduce.current = false; };
    window.addEventListener("click", cancel, true);
    window.addEventListener("pointerdown", cancel, true);
    window.addEventListener("keydown", cancel, true);
    window.addEventListener("scroll", cancel, true);
    return () => {
      window.removeEventListener("click", cancel, true);
      window.removeEventListener("pointerdown", cancel, true);
      window.removeEventListener("keydown", cancel, true);
      window.removeEventListener("scroll", cancel, true);
    };
  }, []);

  useEffect(() => {
    if (!eligible || busy) {
      setOpen(false);
      return;
    }
    if (!mayIntroduce.current || !hasDose) return;
    const timer = window.setTimeout(() => {
      if (!mayIntroduce.current || document.hidden || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      try {
        if (localStorage.getItem(seenKey)) return;
        localStorage.setItem(seenKey, "1");
      } catch { return; } // No persistence: allow manual opening only.
      mayIntroduce.current = false;
      setOpen(true);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [eligible, busy, hasDose]);

  if (!eligible) return null;
  const items = isIosCapacitor() ? [...benefits, health] : benefits;
  return (
    <Dialog.Root open={open} onOpenChange={(next) => {
      mayIntroduce.current = false;
      if (next) {
        try { localStorage.setItem(seenKey, "1"); } catch { /* Manual access still works. */ }
      }
      setOpen(next);
    }}>
      <Dialog.Trigger className="plus-discover" disabled={busy}>
        <span className="plus-medallion"><Crown size={21} aria-hidden /></span>
        <span className="flex-1"><strong className="block text-sm">Explore Jotrea Plus</strong>
          <span className="text-xs">{isNativeCapacitor() ? "Check for a free trial" : "Visit notes, reports & extra reminders"}</span></span>
        <ChevronRight size={20} aria-hidden />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="plus-veil" />
        <Dialog.Content className="plus-guide bg-card text-card-foreground">
          <header>
            <Dialog.Close aria-label="Close" className="plus-close"><X size={20} /></Dialog.Close>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest"><Crown size={18} aria-hidden /> Jotrea Plus</div>
            <Dialog.Title>Ready for your<br />next visit?</Dialog.Title>
            <Sparkles className="plus-stars" size={50} strokeWidth={1.6} aria-hidden />
          </header>
          <div className="plus-guide-body">
            <Dialog.Description className="text-sm font-medium">Find these subscription features in Settings.</Dialog.Description>
            {items.map(({ icon: Icon, title, detail, path, color }) => (
              <div key={title} className="flex items-start gap-3">
                <span className="plus-medallion" style={{ background: color }}><Icon size={20} aria-hidden /></span>
                <div>
                  <h3 className="text-sm font-bold">{title}</h3>
                  <p className="mt-1 text-[13px] leading-snug text-muted-foreground">{detail}</p>
                  <p className="mt-1 text-xs font-semibold text-teal-800 dark:text-teal-300">Settings → {path}</p>
                </div>
              </div>
            ))}
            <div>
              <button className="plus-plans" onClick={() => { setOpen(false); navigate("/plus"); }}>{isNativeCapacitor() ? "Check for a free trial" : "See Plus plans"} <ArrowRight size={18} aria-hidden /></button>
              <Dialog.Close className="min-h-11 w-full text-sm font-semibold">Keep tracking for free</Dialog.Close>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
