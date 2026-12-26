import './_group.css';
import { Home, Calendar, Scale, Pill, Settings, Syringe, Flame, BookOpen, Crown, ChevronRight } from 'lucide-react';
import {Button} from '@/components/ui/button';
import { motion } from "framer-motion";

interface CountdownRingProps {
  daysUntil: number;
  intervalDays: number;
  size?: number;
}

function CountdownRing({ daysUntil, intervalDays, size = 160 }: CountdownRingProps) {
  const radius = (size - 20) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = intervalDays > 0 ? Math.max(0, 1 - daysUntil / intervalDays) : 1;
  const strokeDashoffset = circumference * (1 - progress);
  const isDueToday = daysUntil === 0;

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--muted))"
          strokeWidth={10}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={isDueToday ? "hsl(var(--primary))" : "hsl(var(--secondary))"}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        {isDueToday ? (
          <>
            <span className="text-xs font-medium text-primary uppercase tracking-wide">Due</span>
            <span className="text-3xl font-bold text-primary">Today</span>
          </>
        ) : (
          <>
            <span className="text-4xl font-bold text-foreground">{daysUntil}</span>
            <span className="text-xs font-medium text-muted-foreground mt-0.5">
              {daysUntil === 1 ? "day" : "days"}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
import { cn } from "@/lib/utils";

/**
 * Shared top-level page wrapper that owns the status-bar safe-area top padding
 * and horizontal padding (px-5). Uses CSS env(safe-area-inset-top) so the
 * content stays clear of the status bar on devices with tall notches or
 * Dynamic Island, with a 1rem base offset below it.
 */
function PageContainer({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn("px-5 pb-4", className)}
      style={{ paddingTop: "1rem" }}
    >
      {children}
    </div>
  );
}
const tabs = [
  { href: "/", icon: Home, label: "Home" },
  { href: "/calendar", icon: Calendar, label: "Calendar" },
  { href: "/weight", icon: Scale, label: "Weight" },
  { href: "/med-info", icon: Pill, label: "Med Info" },
  { href: "/settings", icon: Settings, label: "Settings" },
];

function BottomNav() {
  const location: string = "/";

  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-card/95 backdrop-blur-lg border-t border-border z-50"
      data-testid="bottom-nav"
    >
      <div className="flex items-center justify-around px-2 py-2" style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 8px)" }}>
        {tabs.map(({ href, icon: Icon, label }) => {
          const isActive =
            href === "/"
              ? location === "/" || location === ""
              : location.startsWith(href);
          return (
            <div key={href}>
              <button
                data-testid={`nav-${label.toLowerCase().replace(" ", "-")}`}
                className="flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl min-w-[44px] min-h-[44px] justify-center transition-all duration-200"
              >
                <motion.div
                  animate={{ scale: isActive ? 1.1 : 1 }}
                  transition={{ duration: 0.15 }}
                >
                  <Icon
                    size={22}
                    strokeWidth={isActive ? 2.5 : 1.8}
                    className={isActive ? "text-primary" : "text-muted-foreground"}
                  />
                </motion.div>
                <span
                  className={`text-[10px] font-medium transition-colors ${
                    isActive ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  {label}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </nav>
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


export function Current(){
const medication={brandName:'Wegovy',dose:0.25}, medInfo={unit:'mg'},user={name:'',units:'lbs',activityLevel:'Lightly Active'},isDueToday=true,daysUntil=0,intervalDays=7,latestWeight={weight:190},streak=0;
return <div className="min-h-screen mx-auto max-w-md pb-24 pointer-events-none" inert>
    <PageContainer className="dashboard-layout">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Good {"morning"}{user.name && user.name !== "User" ? `, ${user.name}` : ""}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {medication.brandName} · {medication.dose} {medInfo?.unit}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {user.activityLevel && (
            <div className="bg-amber-100/80 rounded-full px-2.5 py-1">
              <p className="text-[11px] font-medium text-amber-800">⚡ {user.activityLevel}</p>
            </div>
          )}
          <div className="bg-primary/10 rounded-2xl px-3 py-1.5">
            <p className="text-xs font-semibold text-primary">{"Once weekly"}</p>
          </div>
        </div>
      </div>

      {/* Countdown ring + primary CTA */}
      <div className="bg-card rounded-3xl p-5 shadow-md border border-border flex flex-col items-center gap-4">
        <p className="text-sm font-medium text-muted-foreground">
          {isDueToday ? "Your tracked dose is due today" : "Next tracked dose in"}
        </p>
        <CountdownRing daysUntil={daysUntil} intervalDays={intervalDays} size={160} />

          <Button
            className={`w-full h-14 rounded-2xl text-base font-semibold shadow-lg${isDueToday ? " dose-pulse" : ""}`}
            data-testid="log-dose-btn"
          >
            <Syringe size={18} className="mr-2" />
            Log My Dose
          </Button>
      </div>

      {/* Quick action row */}
      <div className="grid grid-cols-2 gap-3">
        <button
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
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">No entries yet</p>
            )}
          </div>
        </button>

        <button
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
<div className="plus-discover">        <span className="plus-medallion"><Crown size={21} aria-hidden /></span>
        <span className="flex-1"><strong className="block text-sm">Explore Jotrea Plus</strong>
          <span className="text-xs">Visit notes, reports & extra reminders</span></span>
        <ChevronRight size={20} aria-hidden />
</div>      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard
          label="Last Dose"
value="—" sub="No doses yet" />        <StatCard
          label="Current Dose"
          value={`${medication.dose}`}
          sub={medInfo?.unit ?? "mg"}
        />
        <StatCard
          label="Streak"
          value={streak.toString()}
          sub="in a row"
          icon={<Flame size={14} className="text-amber-500" />}
        />
      </div>

</PageContainer><BottomNav/></div>}
