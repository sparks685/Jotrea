import { INTRO_ELIGIBILITY_STATUS as Eligibility, type PurchasesPackage } from "@revenuecat/purchases-capacitor";
import type { SubscriptionProduct } from "@/types";

type Offer = Pick<SubscriptionProduct, "trialAvailability" | "trialDays">;
const unknown: Offer = { trialAvailability: "unknown" };
const unavailable: Offer = { trialAvailability: "unavailable" };

function freePeriod(unit: string, count: number, cycles: number | null): Offer {
  const multiplier = unit === "WEEK" ? 7 : unit === "DAY" ? 1 : 0;
  if (!multiplier || !Number.isSafeInteger(count) || count < 1 || !cycles || !Number.isSafeInteger(cycles) || cycles < 1) return unknown;
  return { trialAvailability: "eligible", trialDays: count * multiplier * cycles };
}

function offerFor({ product }: PurchasesPackage, platform: string, status?: Eligibility): Offer {
  if (platform === "ios") {
    if (status === Eligibility.INTRO_ELIGIBILITY_STATUS_INELIGIBLE ||
        status === Eligibility.INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS) return unavailable;
    const intro = product.introPrice;
    if (status !== Eligibility.INTRO_ELIGIBILITY_STATUS_ELIGIBLE || !intro || intro.price !== 0) return unknown;
    return freePeriod(intro.periodUnit, intro.periodNumberOfUnits, intro.cycles);
  }
  // purchasePackage uses the default option, not every offer in subscriptionOptions.
  const option = product.defaultOption;
  if (platform !== "android" || !option || option.introPhase) return unknown;
  if (option.isBasePlan) return unavailable;
  const phase = option.freePhase;
  if (!phase || phase.price.amountMicros !== 0 || !phase.billingPeriod) return unknown;
  return freePeriod(phase.billingPeriod.unit, phase.billingPeriod.value, phase.billingCycleCount);
}

export function mapPlan(pkg: PurchasesPackage, platform: string, status?: Eligibility): SubscriptionProduct {
  const { product } = pkg;
  const annual = pkg.packageType === "ANNUAL" || product.subscriptionPeriod === "P1Y";
  return {
    id: product.identifier,
    interval: annual ? "year" : "month",
    displayName: annual ? "Annual" : "Monthly",
    displayPrice: product.priceString,
    price: product.price,
    currencyCode: product.currencyCode,
    pricePerMonthString: product.pricePerMonthString ?? undefined,
    ...offerFor(pkg, platform, status),
  };
}

export function annualComparison(year: SubscriptionProduct, month?: SubscriptionProduct) {
  const { price, currencyCode } = year;
  if (year.interval !== "year" || !currencyCode || !price || !Number.isFinite(price) || price <= 0) return;
  let equivalent = year.pricePerMonthString;
  if (!equivalent) {
    try {
      equivalent = new Intl.NumberFormat(undefined, { style: "currency", currency: currencyCode }).format(price / 12);
    } catch { return; }
  }
  const monthlyPrice = month?.interval === "month" && month.currencyCode === currencyCode ? month.price : undefined;
  const savings = monthlyPrice && Number.isFinite(monthlyPrice) && monthlyPrice > 0
    ? Math.floor(100 * (1 - price / (monthlyPrice * 12)) + 1e-9) : 0;
  return { equivalent, savings: Math.max(0, savings) };
}
