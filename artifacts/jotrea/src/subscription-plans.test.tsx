import { fireEvent, render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { annualComparison } from "@/services/subscriptionPlans";
import type { SubscriptionProduct } from "@/types";
import Plus from "@/pages/Plus";

const actions = vi.hoisted(() => ({ purchase: vi.fn(), restore: vi.fn(), active: false }));
const annual: SubscriptionProduct = { id: "year", displayName: "Annual", interval: "year", displayPrice: "$39.99", currencyCode: "USD", price: 39.99, trialDays: 14, trialAvailability: "eligible" };
const monthly: SubscriptionProduct = { id: "month", displayName: "Monthly", interval: "month", displayPrice: "$4.99", currencyCode: "USD", price: 4.99, trialAvailability: "unavailable" };
vi.mock("@/hooks/useSubscription", () => ({useSubscription: () => ({
  products: [monthly, annual], status: { isPlus: actions.active }, ...actions,
})}));
vi.mock("@/utils/capacitor", async orig => ({...await orig<typeof import("@/utils/capacitor")>(),
  isNativeCapacitor: () => true, getCapacitorPlatform: () => "ios", isIosCapacitor: () => true,
}));

describe("Plus plan selection", () => {
  it("uses store amounts, only comparing like currencies", () => {
    expect(annualComparison(annual, monthly)).toMatchObject({savings: 33, equivalent: "$3.33"});
    expect(annualComparison({...annual,price: 24,pricePerMonthString: "2,00 $"}, {...monthly,price:4})).toEqual({savings:50,equivalent:"2,00 $"});
    expect(annualComparison(annual, {...monthly,currencyCode:"CAD"})?.savings).toBe(0);
    expect(annualComparison(annual, {...monthly,price:2})?.savings).toBe(0);
    expect(annualComparison(annual)?.savings).toBe(0);
  });
  it("switches the action, billing text and purchase together; keeps restore accessible", () => {
    render(<Plus />);
    expect(screen.getByText("Start 14-Day Free Trial")).toBeTruthy();
    expect(screen.getByText(/14 days free, then \$39.99 per year/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("button-product-month"));
    expect(screen.queryByText(/free trial/i)).toBeNull();
    expect(screen.getByText(/Regular price: \$4.99 per month/)).toBeTruthy();
    fireEvent.click(screen.getByText("Subscribe Now"));
    expect(actions.purchase).toHaveBeenCalledWith("month");
    fireEvent.click(screen.getByText("Restore Purchases"));
    expect(actions.restore).toHaveBeenCalledOnce();
  });
  it("uses Continue when eligibility is unknown, then hides checkout for paid users", () => {
    const view = render(<Plus />);
    monthly.trialAvailability = "unknown";
    fireEvent.click(screen.getByTestId("button-product-month"));
    expect(screen.getByText("Continue")).toBeTruthy();
    expect(screen.queryByText(/free trial/i)).toBeNull();
    actions.active = true;
    view.rerender(<Plus />);
    expect(screen.queryByTestId("button-start-plus")).toBeNull();
    expect(screen.getByText("Jotrea Plus is active")).toBeTruthy();
    monthly.trialAvailability = "unavailable";
    actions.active = false;
  });
});
