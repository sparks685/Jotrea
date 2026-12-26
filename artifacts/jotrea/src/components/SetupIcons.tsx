import type { LucideIcon } from 'lucide-react';

// Keep identity marks independent of the device's emoji font.
const marks = {
  female: <><circle cx="12" cy="9" r="6"/><path d="M12 15v7m-3-3h6"/></>,
  male: <><circle cx="9" cy="15" r="6"/><path d="M13.25 10.75 21 3m-6 0h6v6"/></>,
  nonbinary: <><circle cx="12" cy="16" r="6"/><path d="M12 10V1M8 3l8 4M8 7l8-4"/></>,
  prefer_not_to_say: <path d="M5 12h14"/>,
};

export function IdentityMark({id}: {id: keyof typeof marks}) {
  return <svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" className="text-foreground">{marks[id]}</svg>;
}

export function ChoiceIcon({icon: Icon}: {icon: LucideIcon}) {
  return <span className="setup-icon" aria-hidden="true"><Icon size={23} strokeWidth={1.8}/></span>;
}

export function PaceMark({level}: {level: number}) {
  return <span className="setup-icon" aria-hidden="true">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
      {[1,2,3,4].map(n => <rect key={n} x={5*n-4} y={21-4.5*n} width="3.6" height={4.5*n} rx="1.8" opacity={n <= level ? 1 : 0.2}/>)}
    </svg>
  </span>;
}
