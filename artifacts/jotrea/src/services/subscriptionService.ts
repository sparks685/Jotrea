import { Purchases, type PurchasesPackage, type IntroEligibility } from "@revenuecat/purchases-capacitor";
import { mapPlan } from "./subscriptionPlans";
import { Capacitor } from "@capacitor/core";
import type { SubscriptionProduct, SubscriptionStatus } from "@/types";
import { isNativeCapacitor } from "@/utils/capacitor";

export const PLUS_ENTITLEMENT = "jotrea_plus";

// Preview only. Native checkout always requires live store products.
const FALLBACK_PRODUCTS: SubscriptionProduct[] = [
  { id: "jotrea_plus_monthly", interval: "month", displayName: "Monthly", displayPrice: "$4.99", price: 4.99, currencyCode: "USD" },
  { id: "jotrea_plus_annual", interval: "year", displayName: "Annual", displayPrice: "$39.99", price: 39.99, currencyCode: "USD" },
];

export interface SubscriptionProvider {
  getProducts(): Promise<SubscriptionProduct[]>;
  getStatus(): Promise<SubscriptionStatus>;
  purchase(productId: string): Promise<SubscriptionStatus>;
  restore(): Promise<SubscriptionStatus>;
}

type RevenueCatPackage = PurchasesPackage;

type RevenueCatEntitlement = {
  productIdentifier?: string;
  productPlanIdentifier?: string | null;
  expirationDate?: string | null;
  willRenew?: boolean;
  periodType?: string;
};

type RevenueCatCustomerInfo = {
  entitlements: {
    active: Record<string, RevenueCatEntitlement>;
    all?: Record<string, RevenueCatEntitlement>;
  };
};

let configurePromise: Promise<void> | null = null;
let packagesByProductId = new Map<string, RevenueCatPackage>();

function unavailable(): Error {
  return new Error("Purchases are not available in this version of Jotrea.");
}

async function configurePurchases(): Promise<void> {
  if (!isNativeCapacitor()) throw unavailable();
  if (!configurePromise) {
    const platform = Capacitor.getPlatform();
    if (platform !== "ios" && platform !== "android") throw unavailable();
    const apiKey = platform === "android"
      ? import.meta.env.VITE_REVENUECAT_ANDROID_API_KEY
      : import.meta.env.VITE_REVENUECAT_IOS_API_KEY;
    if (!apiKey) {
      throw new Error(`Purchases are unavailable because the RevenueCat ${platform === "ios" ? "iOS" : "Android"} API key is not configured.`);
    }
    configurePromise = Purchases.configure({ apiKey });
  }
  return configurePromise;
}

function mapCustomerInfo(customerInfo: RevenueCatCustomerInfo): SubscriptionStatus {
  const active = customerInfo.entitlements.active[PLUS_ENTITLEMENT];
  const entitlement = active ?? customerInfo.entitlements.all?.[PLUS_ENTITLEMENT];
  if (!active) {
    return {
      state: entitlement?.expirationDate ? "expired" : "free",
      isPlus: false,
      productId: entitlement?.productIdentifier,
      expiresAt: entitlement?.expirationDate ?? undefined,
      willRenew: entitlement?.willRenew,
    };
  }
  return {
    state: active.periodType?.toLowerCase() === "trial" ? "trial" : "active",
    isPlus: true,
    productId: active.productIdentifier,
    productPlanIdentifier: active.productPlanIdentifier ?? undefined,
    expiresAt: active.expirationDate ?? undefined,
    willRenew: active.willRenew,
  };
}

async function getCurrentPackages(): Promise<RevenueCatPackage[]> {
  await configurePurchases();
  const offerings = await Purchases.getOfferings();
  const packages = offerings.current?.availablePackages ?? [];
  packagesByProductId = new Map(packages.map((aPackage) => [aPackage.product.identifier, aPackage]));
  return packages;
}

export const subscriptionService: SubscriptionProvider = {
  async getProducts() {
    if (!isNativeCapacitor()) return FALLBACK_PRODUCTS;
    const packages = await getCurrentPackages();
    if (!packages.length) throw new Error("No subscription plans are available from the store right now.");
    const platform = Capacitor.getPlatform();
    let offers: Record<string, IntroEligibility> = {};
    if (platform === "ios") {
      try {
        offers = await Purchases.checkTrialOrIntroductoryPriceEligibility({
          productIdentifiers: packages.map(({ product }) => product.identifier),
        });
      } catch {
        // Keep regular pricing accessible without promising an unverified trial.
        console.warn("Could not verify introductory offer eligibility.");
      }
    }
    return packages.map(pkg => mapPlan(pkg, platform, offers[pkg.product.identifier]?.status));
  },
  async getStatus() {
    if (!isNativeCapacitor()) return { state: "free", isPlus: false };
    await configurePurchases();
    await Purchases.invalidateCustomerInfoCache();
    const { customerInfo } = await Purchases.getCustomerInfo();
    return mapCustomerInfo(customerInfo as unknown as RevenueCatCustomerInfo);
  },
  async purchase(productId) {
    if (!isNativeCapacitor()) throw unavailable();
    let aPackage = packagesByProductId.get(productId);
    if (!aPackage) {
      await getCurrentPackages();
      aPackage = packagesByProductId.get(productId);
    }
    if (!aPackage) throw new Error("That subscription option is no longer available. Please try again.");
    const { customerInfo } = await Purchases.purchasePackage({ aPackage });
    return mapCustomerInfo(customerInfo as unknown as RevenueCatCustomerInfo);
  },
  async restore() {
    if (!isNativeCapacitor()) throw unavailable();
    await configurePurchases();
    const { customerInfo } = await Purchases.restorePurchases();
    return mapCustomerInfo(customerInfo as unknown as RevenueCatCustomerInfo);
  },
};

export { FALLBACK_PRODUCTS };

export function resetSubscriptionServiceForTests(): void {
  configurePromise = null;
  packagesByProductId = new Map();
}
