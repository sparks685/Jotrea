import { useLocalStorage } from "@/hooks/useLocalStorage";
import { motionKey } from "@/bloom/Settings";
import { PlusPreview } from "@/components/PlusPreview";
import { LegalLinks } from "@/components/LegalLinks";
import { Monthly, Studio, useStyle } from "@/bloom/Studio";
import { milestone } from "@/lib/milestones";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, Crown, Loader2, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { useLocation } from "wouter";
import { annualComparison } from "@/services/subscriptionPlans";
import "./plus.css";
import { PageContainer } from "@/components/PageContainer";
import { Button } from "@/components/ui/button";
import { useUser } from "@/hooks/useMedication";
import { useSubscription } from "@/hooks/useSubscription";
import { useReviewerAccess } from "@/hooks/useReviewerAccess";
import { getCapacitorPlatform, isAndroidCapacitor, isIosCapacitor, isNativeCapacitor } from "@/utils/capacitor";

export function resolvePlusAccess({
  native,
  platform,
  revenueCatActive,
  cachedSubscription,
  reviewerGrantActive,
}: {
  native: boolean;
  platform: string;
  revenueCatActive: boolean;
  cachedSubscription: "free" | "premium";
  reviewerGrantActive: boolean;
}): boolean {
  if (!native) return cachedSubscription === "premium";
  return revenueCatActive || (platform === "android" && reviewerGrantActive);
}

const BENEFITS = [
  "Name pillbox check-ins manually or from Medication Cabinet",
  "Track multiple prescribed medications",
  "Set extra reminders for each medication",
  "Save private visit notes and follow-up checklists",
  "Review monthly check-ins and dose records separately",
  "Choose Joti’s outfits and garden skies",
  "Prepare provider visit summaries",
  "Export PDF reports and CSV data",
];

export default function Plus() {
  const { user } = useUser();
  const [animated] = useLocalStorage(motionKey, true);
  const { plus: canUseBloom, saved, save } = useStyle(user);
  const [, setLocation] = useLocation();
  const { products, status, loading, pending, error, purchase, restore, refresh } = useSubscription();
  const { isActive: hasReviewerAccess } = useReviewerAccess();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const native = isNativeCapacitor();
  const platform = getCapacitorPlatform();
  const isPlus = resolvePlusAccess({
    native,
    platform,
    revenueCatActive: status.isPlus,
    cachedSubscription: user.subscription,
    reviewerGrantActive: isAndroidCapacitor() && hasReviewerAccess,
  });
  const paidSubscriptionActive = native ? status.isPlus : user.subscription === "premium";
  const reviewerOnly = hasReviewerAccess && platform === "android" && !status.isPlus;
  const benefits = isIosCapacitor()
    ? [
        ...BENEFITS.slice(0, 2),
        "Sync weight with Apple Health",
        ...BENEFITS.slice(2),
      ]
    : BENEFITS;
  const storeName = platform === "android" ? "Google Play" : "App Store";

  const sortedProducts = useMemo(
    () => [...products].sort((a, b) => (a.interval === "year" ? -1 : b.interval === "year" ? 1 : 0)),
    [products]
  );

  const planHeading = useRef<HTMLHeadingElement>(null);
  const selectedPlan = sortedProducts.find(plan => plan.id === selectedId) ?? sortedProducts[0];
  const monthly = sortedProducts.find(plan => plan.interval === "month");
  const trialDays = selectedPlan?.trialAvailability === "eligible" ? selectedPlan.trialDays : undefined;
  const action = trialDays ? `Start my ${trialDays}-day free trial`
    : selectedPlan?.trialAvailability === "unavailable" ? "Subscribe to Jotrea Plus"
    : platform === "android" ? "Check offer in Google Play" : "Check offer in the App Store";

  useEffect(() => {
    if (!native || isPlus || loading || !selectedPlan) return;
    const viewed = () => { if (!document.hidden) milestone("offers"); };
    viewed();
    document.addEventListener("visibilitychange", viewed);
    return () => document.removeEventListener("visibilitychange", viewed);
  }, [native, isPlus, loading, selectedPlan]);

  const handlePurchase = async () => {
    if (!selectedPlan || pending || loading) return;
    try {
      const confirmed = await purchase(selectedPlan.id);
      const matchesPlan = confirmed?.productId === selectedPlan.id || (
        platform === "android" && confirmed?.productId && confirmed.productPlanIdentifier &&
        `${confirmed.productId}:${confirmed.productPlanIdentifier}` === selectedPlan.id
      );
      if (native && confirmed?.isPlus && matchesPlan) {
        if (confirmed.state === "trial") milestone("trial");
        if (confirmed.state === "active") milestone("activePurchase");
      }
    } catch {
      // The hook exposes a clear, user-visible error.
    }
  };

  const handleRestore = async () => {
    try {
      await restore();
    } catch {
      // The hook exposes a clear, user-visible error.
    }
  };

  return (
    <PageContainer className={`plus-page mx-auto w-full max-w-2xl space-y-4${animated ? "" : " plus-still"}`}>
      <div className="flex items-center justify-between">
      <button
        type="button"
        className="flex min-h-11 items-center gap-0.5 rounded-xl px-2 text-sm font-semibold text-foreground transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        onClick={() => setLocation("/settings")}
        aria-label="Back to Settings"
        data-testid="button-back-to-settings"
      >
        <ChevronLeft size={22} aria-hidden="true" />
        Settings
      </button>
        <button className="min-h-11 px-2 text-sm font-semibold" onClick={() => setLocation("/")}>Back to Home</button>
      </div>
      <p className="text-sm leading-relaxed font-medium text-foreground">Name your pillbox check-ins, track multiple medications and prepare a summary for your next visit.</p>
      {native && !isPlus && !loading && selectedPlan && trialDays && (
        <button type="button" className="plus-trial-banner" onClick={() => {
          planHeading.current?.focus({ preventScroll: true });
          planHeading.current?.scrollIntoView({ block: "start" });
        }}>
          <Sparkles size={22} aria-hidden />
          <span className="flex-1">
            <strong className="block text-lg">Try Jotrea Plus free for {trialDays} {trialDays === 1 ? "day" : "days"}</strong>
            <span className="block text-sm">Then {selectedPlan.displayPrice} per {selectedPlan.interval}. Auto-renews unless canceled.</span>
            <span className="mt-1 block text-sm font-bold underline">View plans</span>
          </span>
        </button>
      )}
      <section className="plus-hero plus-showcase border border-border bg-gradient-to-br from-primary to-primary/70" aria-label="Explore Plus">
        <PlusPreview
          saved={isPlus && canUseBloom ? saved : undefined}
          onSave={isPlus && canUseBloom ? save : undefined}
          accessUnavailable={isPlus && !canUseBloom}
        />
      </section>

      <p className="text-center text-xs text-muted-foreground">
        Thoughtfully designed by a pharmacist to support your tracking journey.
      </p>

      {isPlus && (
        <div className="rounded-2xl border border-secondary/30 bg-secondary/10 p-4" data-testid="status-plus-active">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <ShieldCheck className="text-secondary" size={19} /> Jotrea Plus is active
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {reviewerOnly
              ? "Reviewer access is active on this Android installation."
              : status.state === "trial" ? "Your free trial is active." : "Premium features are unlocked."}
            {!reviewerOnly && (status.expiresAt || user.subscriptionExpiresAt) &&
              ` Access through ${new Date(status.expiresAt ?? user.subscriptionExpiresAt!).toLocaleDateString()}.`}
          </p>
          <div className="plus-shortcuts">
            <button onClick={() => setLocation("/medication-cabinet")}>Medication Cabinet</button>
            <button onClick={() => setLocation("/visit-notes")}>Visit Notes</button>
            <button onClick={() => setLocation("/visit-summary")}>Visit Summary</button>
          </div>
          {canUseBloom && <><Studio user={user}/><Monthly /></>}
        </div>
      )}

      <section className="plus-comparison rounded-3xl border border-border bg-card p-5 shadow-sm">
        <h2 className="font-bold text-foreground">What’s included</h2>
        <div className="plus-free">
          <h3>Free</h3>
          <p>One medication and reminder, weight and symptom tracking, and your full in-app history.</p>
          <p>Bloom’s weekly pillbox, check-ins, garden and weekly recap.</p>
        </div>
        <h3 className="flex items-center gap-2"><Crown size={16} aria-hidden/>Plus adds</h3>
        <div className="mt-3 space-y-2">
          {benefits.map((benefit) => (
            <div key={benefit} className="flex gap-3 text-sm text-foreground">
              <span className="plus-check">
                <Check size={13} strokeWidth={3} aria-hidden />
              </span>
              {benefit}
            </div>
          ))}
        </div>
      </section>

      {!paidSubscriptionActive && (
        <div className="space-y-3">
          <h2 ref={planHeading} tabIndex={-1} className="scroll-mt-16 font-bold text-lg">Choose a plan</h2>
          {loading ? (
            <div className="flex justify-center py-7" data-testid="status-products-loading" role="status">
              <Loader2 className="animate-spin" /><span className="sr-only">Checking your plans…</span>
            </div>
          ) : !selectedPlan ? (
            native ? <Button variant="outline" className="w-full" disabled={pending} onClick={() => void refresh()}>Reload plans</Button>
              : <p className="text-sm text-muted-foreground">Open Jotrea on iOS or Android to see local prices and available offers.</p>
          ) : (
            <>
              {sortedProducts.map(product => {
                const comparison = annualComparison(product, monthly);
                const selected = selectedPlan.id === product.id;
                return (
                  <button key={product.id} type="button" aria-pressed={selected} disabled={pending}
                    onClick={() => setSelectedId(product.id)} className="plus-option bg-card border-border"
                    data-testid={`button-product-${product.interval}`}>
                    <span className="plus-radio">{selected && <Check size={13} strokeWidth={3} aria-hidden />}</span>
                    <span className="flex flex-1 flex-wrap items-center justify-between gap-1">
                      <span className="flex flex-wrap items-center gap-2 font-bold">
                        {product.displayName}
                        {comparison && comparison.savings > 0 && <span className="plus-save">Save {comparison.savings}%</span>}
                      </span>
                      <span className="text-lg font-bold" data-testid={`text-price-${product.interval}`}>
                        {product.displayPrice}<span className="text-xs font-medium">/{product.interval}</span>
                      </span>
                      {native && product.trialAvailability === "eligible" && product.trialDays && (
                        <span className="w-full"><span className="plus-trial-tag">{product.trialDays}-day free trial</span></span>
                      )}
                      {comparison && <span className="w-full text-xs leading-relaxed">≈ {comparison.equivalent}/month, billed annually</span>}
                    </span>
                  </button>
                );
              })}
              <div aria-live="polite" className="space-y-3">
                <Button className="plus-checkout h-auto min-h-13 w-full rounded-2xl gap-2 whitespace-normal text-base font-bold"
                  disabled={pending || !native} onClick={handlePurchase} data-testid="button-start-plus">
                  {pending ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={17} aria-hidden />}
                  {native ? action : "Available in the mobile app"}
                </Button>
                {native && <p className="px-2 text-center text-xs leading-relaxed text-muted-foreground">
                  {trialDays ? `${trialDays} ${trialDays === 1 ? "day" : "days"} free, then ` : "Regular price: "}{selectedPlan.displayPrice} per {selectedPlan.interval}.
                  {" "}Your {storeName} subscription renews automatically until canceled.
                  {platform === "ios" ? " Cancel at least 24 hours before renewal in your Apple account." : " Cancel before renewal in Google Play."}
                  {platform === "ios" && trialDays && " Check that the App Store shows the free trial before confirming."}
                  {platform === "ios" && !trialDays && selectedPlan.trialAvailability === "unavailable" && " Billing starts when you confirm in the App Store."}
                  {platform === "android" && trialDays && " Check that Google Play shows the free trial before confirming."}
                  {platform === "android" && !trialDays && selectedPlan.trialAvailability === "unavailable" && " Billing starts when you confirm in Google Play."}
                  {!trialDays && selectedPlan.trialAvailability !== "unavailable" && " Check the final offer before confirming."}
                </p>}
              </div>
            </>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs text-destructive" data-testid="status-subscription-error">
          {error}
        </p>
      )}

      <Button
        variant="outline"
        className="w-full rounded-xl gap-2"
        disabled={pending || loading || !native}
        onClick={handleRestore}
        data-testid="button-restore-purchases"
      >
        <RotateCcw size={14} /> Restore Purchases
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Your dose log, weight, symptoms, one reminder and Bloom check-ins stay free without a subscription.
      </p>
      <div className="flex flex-wrap justify-center gap-x-5 text-xs underline underline-offset-4">
        <LegalLinks className="py-4" />
      </div>
    </PageContainer>
  );
}