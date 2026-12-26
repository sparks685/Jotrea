import { useEffect, useRef, useState, Component } from "react";
import type { ReactNode, ErrorInfo } from "react";
import { Switch, Route, Router as WouterRouter, useLocation, Redirect } from "wouter";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BottomNav } from "@/components/BottomNav";
import { useMedication, useOralDoseMigration, useUser } from "@/hooks/useMedication";
import { tabVisit } from "@/lib/nativeReview";
import { initGA, pageView } from "@/lib/analytics";
import { subscriptionService } from "@/services/subscriptionService";
import { isAndroidCapacitor, isIosCapacitor, isNativeCapacitor } from "@/utils/capacitor";
import { registerNotificationSW } from "@/utils/notifications";
import {
  applySubscriptionStatus,
  removeExpiredCachedPlus,
} from "@/utils/subscriptionState";
import Onboarding from "@/pages/Onboarding";
import Dashboard from "@/pages/Dashboard";
import DoseLog from "@/pages/DoseLog";
import WeightTracker from "@/pages/WeightTracker";
import MedInfo from "@/pages/MedInfo";
import Settings from "@/pages/Settings";
import Sources from "@/pages/Sources";
import Plus from "@/pages/Plus";
import ReviewerAccess from "@/pages/ReviewerAccess";
import MedicationCabinet from "@/pages/MedicationCabinet";
import CabinetDetail from "@/pages/CabinetDetail";
import VisitSummary from "@/pages/VisitSummary";
import VisitNotes from "@/pages/VisitNotes";
import VisitNoteDetail from "@/pages/VisitNoteDetail";
import NotFound from "@/pages/not-found";

export class PageErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null; confirmingWipe: boolean }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null, confirmingWipe: false };
  }
  static getDerivedStateFromError(error: Error) { return { error, confirmingWipe: false }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("[PageErrorBoundary]", error, info); }
  render() {
    if (this.state.error) {
      if (this.state.confirmingWipe) {
        return (
          <div className="flex flex-col items-center justify-center min-h-[300px] px-6 py-16 text-center gap-4">
            <p className="text-sm font-semibold text-destructive">Wipe all data?</p>
            <p className="text-xs text-muted-foreground">
              This will permanently delete all your medication, dose, and weight records. This cannot be undone.
            </p>
            <button
              className="text-xs font-semibold px-4 py-2 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { localStorage.clear(); location.replace("/"); }}
            >
              Yes, wipe everything
            </button>
            <button
              className="text-xs text-muted-foreground underline"
              onClick={() => this.setState({ confirmingWipe: false })}
            >
              Cancel
            </button>
          </div>
        );
      }

      return (
        <div className="flex flex-col items-center justify-center min-h-[300px] px-6 py-16 text-center gap-4">
          <p className="text-sm font-semibold text-destructive">Something went wrong on this page.</p>
          <p className="text-xs text-muted-foreground">
            This is likely a temporary glitch. Try reloading — your data should still be safe.
          </p>
          <p className="text-xs text-muted-foreground font-mono break-all opacity-60">{this.state.error.message}</p>
          <button
            className="text-xs font-semibold px-4 py-2 rounded-full border border-border hover:bg-muted/40"
            onClick={() => location.reload()}
          >
            Reload page
          </button>
          <button
            className="text-xs text-muted-foreground underline"
            onClick={() => this.setState({ confirmingWipe: true })}
          >
            My data may be corrupted — wipe &amp; restart
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}




// A new visit must not restart setup over an existing tracker. Once started,
// let onboarding finish even though it saves the medication before the last step.
function SetupEntry({ returning }: { returning: boolean }) {
  const [alreadySetUp] = useState(returning);
  return alreadySetUp ? <Redirect to="/" replace /> : <Onboarding />;
}

function RouteTracker() {
  const [location] = useLocation();
  useEffect(() => {
    pageView(location);
  }, [location]);
  return null;
}

export function NativeSubscriptionSync({ onFreeConfirmed }: { onFreeConfirmed?: (free: boolean) => void } = {}) {
  const { setUser } = useUser();
  const setUserRef = useRef(setUser);
  setUserRef.current = setUser;

  useEffect(() => {
    if (!isNativeCapacitor()) return;
    let active = true;
    let syncInFlight: Promise<void> | null = null;

    const syncSubscription = () => {
      if (syncInFlight) return syncInFlight;
      onFreeConfirmed?.(false);
      // Never leave an already-expired cached entitlement unlocked while a
      // network or StoreKit refresh is pending or unavailable.
      setUserRef.current((current) => removeExpiredCachedPlus(current));
      syncInFlight = subscriptionService.getStatus()
        .then((status) => {
          if (!active) return;
          setUserRef.current((current) => applySubscriptionStatus(current, status));
          onFreeConfirmed?.(!status.isPlus);
        })
        .catch((error) => {
          if (!active) return;
          setUserRef.current((current) => removeExpiredCachedPlus(current));
          console.warn("Unable to refresh Jotrea Plus status", error);
        })
        .finally(() => {
          syncInFlight = null;
        });
      return syncInFlight;
    };

    void syncSubscription();
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void syncSubscription();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [onFreeConfirmed]);

  return null;
}

function AppRoutes() {
  const [freeConfirmed, setFreeConfirmed] = useState(() => !isNativeCapacitor());
  const { medication } = useMedication();
  const [location] = useLocation();
  useOralDoseMigration();
  const previous = useRef(location);
  const established = !!medication;
  useEffect(() => {
    const from = previous.current;
    previous.current = location;
    const tabs = ["/", "/weight", "/calendar", "/med-info", "/settings"];
    if (!established || from === location || !tabs.includes(from) || !tabs.includes(location)) return;
    return tabVisit(location === "/");
  }, [location, established]);

  const isOnboarding = location === "/onboarding";

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Don't let the browser restore the previous scroll position on refresh.
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    // Browser/iOS retain the existing document-scroll behavior. Android uses
    // a viewport-bound root and this element as its sole page scroller.
    window.scrollTo(0, 0);
  }, [location]);

  return (
    <>
      <RouteTracker />
      <NativeSubscriptionSync onFreeConfirmed={setFreeConfirmed} />
      {/* Keep the status bar opaque outside the animated page and its scroller. */}
      {isIosCapacitor() && (
        <div
          aria-hidden="true"
          data-ios-status-bar
          className="pointer-events-none fixed inset-x-0 top-0 z-[49] h-[env(safe-area-inset-top,0px)] bg-background"
        />
      )}
      <div
        ref={scrollRef}
        data-jotrea-page-scroll
        className={`flex-1 overflow-y-auto${isAndroidCapacitor() ? " min-h-0 bg-background" : ""}`}
        style={!isOnboarding ? { paddingBottom: "calc(5rem + env(safe-area-inset-bottom))" } : {}}
      >
        {/* Avoid a composited, opacity-animated scrollable page on Android
            WebView; it can retain stale painted tiles after tab changes. */}
        <div
          key={location}
          className={`${isAndroidCapacitor() ? "" : "page-enter "}min-h-full w-full`}
          style={!isOnboarding ? { paddingTop: "env(safe-area-inset-top)" } : {}}
        >
          <PageErrorBoundary key={location}>
              <Switch>
                <Route path="/onboarding"><SetupEntry returning={!!medication} /></Route>
                <Route path="/">
                  {!medication ? <Redirect to="/onboarding" /> : <Dashboard freeConfirmed={freeConfirmed} />}
                </Route>
                <Route path="/calendar">
                  {!medication ? <Redirect to="/onboarding" /> : <DoseLog />}
                </Route>
                <Route path="/weight">
                  {!medication ? <Redirect to="/onboarding" /> : <WeightTracker />}
                </Route>
                <Route path="/med-info">
                  {!medication ? <Redirect to="/onboarding" /> : <MedInfo />}
                </Route>
                <Route path="/settings">
                  {!medication ? <Redirect to="/onboarding" /> : <Settings />}
                </Route>
                <Route path="/plus">
                  {!medication ? <Redirect to="/onboarding" /> : <Plus />}
                </Route>
                <Route path="/reviewer-access">
                  {!isAndroidCapacitor()
                    ? <Redirect to="/settings" />
                    : !medication ? <Redirect to="/onboarding" /> : <ReviewerAccess />}
                </Route>
                <Route path="/medication-cabinet">
                  {!medication ? <Redirect to="/onboarding" /> : <MedicationCabinet />}
                </Route>
                <Route path="/medication-cabinet/:cabinetId">
                  {!medication ? <Redirect to="/onboarding" /> : <CabinetDetail />}
                </Route>
                <Route path="/visit-summary">
                  {!medication ? <Redirect to="/onboarding" /> : <VisitSummary />}
                </Route>
                <Route path="/visit-notes">
                  {!medication ? <Redirect to="/onboarding" /> : <VisitNotes />}
                </Route>
                <Route path="/visit-notes/:id">
                  {!medication ? <Redirect to="/onboarding" /> : <VisitNoteDetail />}
                </Route>
                <Route path="/sources"><Sources /></Route>
                <Route path="/reset"><Redirect to="/" replace /></Route>
                <Route component={NotFound} />
              </Switch>
            </PageErrorBoundary>
          </div>
      </div>
      {!isOnboarding && medication && <BottomNav />}
    </>
  );
}

function App() {
  useEffect(() => {
    initGA();
    registerNotificationSW();
  }, []);

  return (
    <TooltipProvider>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <div className={`max-w-md mx-auto ${isAndroidCapacitor() ? "h-[100dvh]" : "min-h-[100dvh]"} bg-background shadow-2xl relative flex flex-col overflow-hidden`}>
          <AppRoutes />
        </div>
      </WouterRouter>
      <Toaster />
      <SpeedInsights />
    </TooltipProvider>
  );
}

export default App;
