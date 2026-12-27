import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Capacitor } from "@capacitor/core";

const { purchases } = vi.hoisted(() => ({
  purchases: {
    configure: vi.fn(),
    getOfferings: vi.fn(),
    checkTrialOrIntroductoryPriceEligibility: vi.fn(),
    getCustomerInfo: vi.fn(),
    invalidateCustomerInfoCache: vi.fn(),
    purchasePackage: vi.fn(),
    restorePurchases: vi.fn(),
  },
}));

vi.mock("@revenuecat/purchases-capacitor", async original => ({ ...await original<typeof import("@revenuecat/purchases-capacitor")>(), Purchases: purchases }));
vi.mock("@capacitor/core", async original => ({ ...await original<typeof import("@capacitor/core")>(), Capacitor: { getPlatform: vi.fn() } }));

import {
  FALLBACK_PRODUCTS,
  PLUS_ENTITLEMENT,
  resetSubscriptionServiceForTests,
  subscriptionService,
} from "@/services/subscriptionService";

const monthlyPackage = {
  identifier: "$rc_monthly",
  packageType: "MONTHLY",
  product: {
    identifier: "jotrea_plus_monthly",
    priceString: "$4.99",
    subscriptionPeriod: "P1M",
    price: 4.99, currencyCode: "USD",
    introPrice: { price: 0, periodNumberOfUnits: 2, periodUnit: "WEEK", cycles: 1 },
  },
};

const activeCustomerInfo = {
  entitlements: {
    active: {
      [PLUS_ENTITLEMENT]: {
        productIdentifier: "jotrea_plus_monthly",
        expirationDate: "2027-01-01T00:00:00Z",
        willRenew: true,
        periodType: "TRIAL",
      },
    },
    all: {},
  },
};

describe("RevenueCat subscription service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    purchases.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue({ jotrea_plus_monthly: {status: 2} });
    vi.stubEnv("VITE_REVENUECAT_IOS_API_KEY", "appl_test_key");
    vi.stubEnv("VITE_REVENUECAT_ANDROID_API_KEY", "goog_test_key");
    vi.mocked(Capacitor.getPlatform).mockReturnValue("ios");
    resetSubscriptionServiceForTests();
    (window as unknown as { Capacitor?: unknown }).Capacitor = {
      isNativePlatform: () => false,
    };
  });

  afterEach(() => vi.unstubAllEnvs());

  it("uses the Android key for Android purchases", async () => {
    (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true };
    vi.mocked(Capacitor.getPlatform).mockReturnValue("android");
    purchases.configure.mockResolvedValue(undefined);
    purchases.getOfferings.mockResolvedValue({ current: { availablePackages: [monthlyPackage] } });
    purchases.purchasePackage.mockResolvedValue({ customerInfo: activeCustomerInfo });
    await subscriptionService.getProducts();
    await subscriptionService.purchase("jotrea_plus_monthly");
    expect(purchases.configure).toHaveBeenCalledExactlyOnceWith({ apiKey: "goog_test_key" });
    expect(purchases.purchasePackage).toHaveBeenCalledWith({ aPackage: monthlyPackage });
  });

  it.each(["ios", "android"])("rejects a missing %s key without using the other platform's key", async (platform) => {
    (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true };
    vi.mocked(Capacitor.getPlatform).mockReturnValue(platform);
    vi.stubEnv(platform === "android" ? "VITE_REVENUECAT_ANDROID_API_KEY" : "VITE_REVENUECAT_IOS_API_KEY", "");
    await expect(subscriptionService.getProducts()).rejects.toThrow(`${platform === "ios" ? "iOS" : "Android"} API key is not configured`);
    expect(purchases.configure).not.toHaveBeenCalled();
  });

  it("provides safe metadata fallbacks and never simulates web purchase", async () => {
    await expect(subscriptionService.getProducts()).resolves.toEqual(FALLBACK_PRODUCTS);
    await expect(subscriptionService.purchase("jotrea_plus_monthly"))
      .rejects.toThrow("Purchases are not available");
    expect(purchases.configure).not.toHaveBeenCalled();
  });

  it("configures once, maps current offering metadata, and purchases its selected package", async () => {
    (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true };
    purchases.configure.mockResolvedValue(undefined);
    purchases.getOfferings.mockResolvedValue({ current: { availablePackages: [monthlyPackage] } });
    purchases.purchasePackage.mockResolvedValue({ customerInfo: activeCustomerInfo });

    const products = await subscriptionService.getProducts();
    expect(products).toEqual([{
      id: "jotrea_plus_monthly",
      interval: "month",
      displayName: "Monthly",
      displayPrice: "$4.99",
      trialDays: 14, price: 4.99, currencyCode: "USD", trialAvailability: "eligible",
    }]);
    await expect(subscriptionService.purchase("jotrea_plus_monthly")).resolves.toMatchObject({
      state: "trial",
      isPlus: true,
      willRenew: true,
    });
    expect(purchases.configure).toHaveBeenCalledTimes(1);
    expect(purchases.configure).toHaveBeenCalledWith({ apiKey: "appl_test_key" });
    expect(purchases.purchasePackage).toHaveBeenCalledWith({ aPackage: monthlyPackage });
  });

  it.each([[1, "unavailable"], [3, "unavailable"], [0, "unknown"]])("does not promise a trial for iOS status %s", async (status, expected) => {
    Object.assign(window, { Capacitor: { isNativePlatform: () => true } });
    purchases.getOfferings.mockResolvedValue({ current: { availablePackages: [monthlyPackage] } });
    purchases.checkTrialOrIntroductoryPriceEligibility.mockResolvedValue({ jotrea_plus_monthly: {status} });
    const [plan] = await subscriptionService.getProducts();
    expect(plan.trialAvailability).toBe(expected);
    expect(plan.trialDays).toBeUndefined();
  });

  it("keeps real prices without promising a trial when eligibility fails", async () => {
    Object.assign(window, { Capacitor: { isNativePlatform: () => true } });
    purchases.getOfferings.mockResolvedValue({ current: { availablePackages: [monthlyPackage] } });
    purchases.checkTrialOrIntroductoryPriceEligibility.mockRejectedValueOnce(new Error("offline"));
    const [plan] = await subscriptionService.getProducts();
    expect(plan).toMatchObject({trialAvailability: "unknown", displayPrice: "$4.99"});
    expect(plan.trialDays).toBeUndefined();
  });

  it("does not treat an eligible paid Apple intro as a free trial", async () => {
    Object.assign(window, { Capacitor: { isNativePlatform: () => true } });
    const product = {...monthlyPackage.product, introPrice: {...monthlyPackage.product.introPrice, price: 1}};
    purchases.getOfferings.mockResolvedValue({ current: { availablePackages: [{...monthlyPackage, product}] } });
    expect((await subscriptionService.getProducts())[0].trialDays).toBeUndefined();
  });

  it("uses only the Play default offer, and not an unrelated or unavailable trial", async () => {
    Object.assign(window, { Capacitor: { isNativePlatform: () => true } });
    vi.mocked(Capacitor.getPlatform).mockReturnValue("android");
    const trial = { isBasePlan: false, freePhase: { price: {amountMicros: 0}, billingCycleCount: 1, billingPeriod: {unit: "DAY", value: 7} } };
    for (const [option, days] of [[trial, 7],
      [{...trial, freePhase: {...trial.freePhase, billingPeriod: {unit: "WEEK", value: 2}}}, 14],
      [{...trial, freePhase: {...trial.freePhase, billingPeriod: {unit: "DAY", value: 14}}}, 14],
      [{...trial, freePhase: {...trial.freePhase, price: {amountMicros: 4990000}}}, undefined],
      [{isBasePlan: true}, undefined], [null, undefined]] as const) {
      const product = {...monthlyPackage.product, defaultOption: option, subscriptionOptions: [trial]};
      purchases.getOfferings.mockResolvedValue({ current: { availablePackages: [{...monthlyPackage, product}] } });
      expect((await subscriptionService.getProducts())[0].trialDays).toBe(days);
    }
    expect(purchases.checkTrialOrIntroductoryPriceEligibility).not.toHaveBeenCalled();
  });

  it("does not substitute demo products on native", async () => {
    Object.assign(window, { Capacitor: { isNativePlatform: () => true } });
    purchases.getOfferings.mockResolvedValue({ current: null });
    await expect(subscriptionService.getProducts()).rejects.toThrow("No subscription plans");
  });

  it("maps restored and current customer entitlement status", async () => {
    (window as unknown as { Capacitor: unknown }).Capacitor = { isNativePlatform: () => true };
    purchases.configure.mockResolvedValue(undefined);
    purchases.invalidateCustomerInfoCache.mockResolvedValue(undefined);
    purchases.getCustomerInfo.mockResolvedValue({ customerInfo: activeCustomerInfo });
    purchases.restorePurchases.mockResolvedValue({
      customerInfo: { entitlements: { active: {}, all: {
        [PLUS_ENTITLEMENT]: { productIdentifier: "jotrea_plus_annual", expirationDate: "2025-01-01T00:00:00Z", willRenew: false },
      } } },
    });

    await expect(subscriptionService.getStatus()).resolves.toMatchObject({ state: "trial", isPlus: true });
    expect(purchases.invalidateCustomerInfoCache).toHaveBeenCalledTimes(1);
    expect(purchases.invalidateCustomerInfoCache.mock.invocationCallOrder[0])
      .toBeLessThan(purchases.getCustomerInfo.mock.invocationCallOrder[0]);
    await expect(subscriptionService.restore()).resolves.toMatchObject({
      state: "expired",
      isPlus: false,
      productId: "jotrea_plus_annual",
      willRenew: false,
    });
  });
});
