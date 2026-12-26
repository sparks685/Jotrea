export interface UserData {
  name: string;
  gender?: "female" | "male" | "other" | "prefer_not_to_say";
  birthday?: string; // ISO date string "YYYY-MM-DD"
  heightFt?: number;
  heightIn?: number;
  heightCm?: number;
  heightUnit?: "imperial" | "metric";
  currentWeightLbs?: number;
  currentWeightKg?: number;
  startingWeightLbs?: number;
  startingWeightKg?: number;
  glpStartDate?: string; // ISO date
  goalWeightLbs?: number;
  goalWeightKg?: number;
  goalPaceLbs?: number; // lbs per week
  activityLevel?: "sedentary" | "lightly_active" | "active" | "very_active";
  motivations?: string[];
  troublesomeSideEffects?: string[];
  height?: number; // keep for backward compat
  units: "lbs" | "kg";
  subscription: "free" | "premium";
  subscriptionProductId?: string;
  subscriptionExpiresAt?: string;
  /** Owner for pre-Cabinet entries that did not yet carry medicationId. */
  legacyDoseMedicationId?: string;
  trialEndDate?: string;
  goalWeight?: number;
  notificationsEnabled?: boolean;
  notificationTime?: string;
  notificationAdvance?: string;
  injectionSiteHistory?: { site: string; date: string }[];
  waterGoalCups?: number;
  proteinGoalG?: number;
  stepsGoal?: number;
}

export type SubscriptionState = "free" | "trial" | "active" | "expired";

export interface SubscriptionProduct {
  id: string;
  interval: "month" | "year";
  displayName: string;
  displayPrice: string;
  price?: number;
  currencyCode?: string;
  pricePerMonthString?: string;
  trialDays?: number;
  trialAvailability?: "eligible" | "unavailable" | "unknown";
}

export interface SubscriptionStatus {
  state: SubscriptionState;
  isPlus: boolean;
  productId?: string;
  productPlanIdentifier?: string;
  expiresAt?: string;
  willRenew?: boolean;
}

/**
 * A permanent reviewer entitlement for this Android installation.
 *
 * This is deliberately separate from UserData.subscription and RevenueCat:
 * reviewer access must not look like a paid subscription or be changed by
 * subscription refreshes.
 */
export interface ReviewerAccessGrant {
  platform: "android";
  access: "jotrea_plus";
  activatedAt: string;
}

export interface CabinetMedication extends MedicationData {
  cabinetId: string;
  nickname?: string;
  reminderTimes: string[];
  refillReminderDate?: string;
  createdAt: string;
}

export interface CabinetActivityEvent {
  id: string;
  date: string;
  type: "started" | "switched" | "removed" | "added";
  medicationName: string;
  details?: string;
}

export interface CompanionMedication {
  id: string;
  name: string;
  dose: string;
  frequency: string;
  timeOfDay: "Morning" | "Noon" | "Evening" | "Night" | "As needed";
  purpose?: string;
  createdAt: string;
}

export interface MedicationData {
  doseUnit?: string;
  formulation?: "injection" | "pill" | "other";
  id: string;
  genericName: string;
  brandName: string;
  dose: number;
  frequency: "weekly" | "daily" | "twice-daily";
  startDate: string;
  injectionSite?: string;
  active: boolean;
  /** Stable Cabinet identity. Absent for the original single-medication tracker. */
  cabinetId?: string;
}

export interface DoseEntry {
  id: string;
  date: string;
  time: string;
  doseAmount: number;
  site: string;
  notes: string;
  taken: boolean;
  sideEffects?: string[];
  /** The active medication tracker when this entry was recorded. */
  medicationId?: string;
}

export interface WeightEntry {
  id: string;
  date: string;
  weight: number;
  notes?: string;
  photoUrl?: string;
}

export interface VisitNoteQuestion {
  id: string;
  text: string;
  discussed: boolean;
}

export interface VisitNoteFollowUp {
  id: string;
  text: string;
  completed: boolean;
  date?: string;
}

export interface VisitNote {
  id: string;
  visitDate: string; // ISO date YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  providerName?: string;
  specialty?: string;
  visitType?: string;
  reason?: string;
  medicationTrackingId?: string;
  beforeVisit?: string;
  duringVisit?: string;
  afterVisit?: string;
  tags?: string[];
  questions?: VisitNoteQuestion[];
  followUps?: VisitNoteFollowUp[];
  includeInProviderSummary: boolean;
}
