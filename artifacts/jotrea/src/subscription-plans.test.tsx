import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { annualComparison } from "@/services/subscriptionPlans";
import type { MedicationData, SubscriptionProduct, UserData } from "@/types";
import { Bloom } from "@/bloom/Bloom";
import { blank, todayKey } from "@/bloom/records";
import { portrait, scenery } from "@/bloom/Studio";
import Plus from "@/pages/Plus";

const actions = vi.hoisted(() => ({ purchase: vi.fn(), restore: vi.fn(), active: false, platform: "ios" }));
const annual: SubscriptionProduct = { id: "year", displayName: "Annual", interval: "year", displayPrice: "$39.99", currencyCode: "USD", price: 39.99, trialDays: 14, trialAvailability: "eligible" };
const monthly: SubscriptionProduct = { id: "month", displayName: "Monthly", interval: "month", displayPrice: "$4.99", currencyCode: "USD", price: 4.99, trialAvailability: "unavailable" };
vi.mock("@/hooks/useSubscription", () => ({useSubscription: () => ({
  products: [monthly, annual], status: { isPlus: actions.active }, ...actions,
})}));
vi.mock("@/utils/capacitor", async orig => ({...await orig<typeof import("@/utils/capacitor")>(),
  isNativeCapacitor: () => true, getCapacitorPlatform: () => actions.platform, isIosCapacitor: () => actions.platform === "ios",
}));

describe("Plus plan selection", () => {
  it.each(["ios", "android"])("keeps monthly selected after each legal link on %s", platform => {
    actions.platform = platform;
    actions.purchase.mockClear();
    actions.restore.mockClear();
    try {
      const view = render(<Plus />);
      fireEvent.click(screen.getByTestId("button-product-month"));
      const documents = [
        ["Privacy Policy", "https://jotrea.carrd.co/#text03"],
        ["Terms of Service", "https://jotrea.carrd.co/#text05"],
      ];
      if (platform === "ios") {
        documents.push(["Apple EULA", "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"]);
      } else {
        expect(screen.queryByRole("link", { name: "Apple EULA" })).toBeNull();
      }
      for (const [name, href] of documents) {
        const link = screen.getByRole("link", { name });
        expect(link).toHaveAttribute("href", href);
        expect(link).toHaveAttribute("target", "_blank");
        expect(fireEvent.click(link)).toBe(true);
        // Simulate leaving for the browser and resuming with refreshed products.
        vi.spyOn(document, "hidden", "get").mockReturnValueOnce(true).mockReturnValue(false);
        fireEvent(document, new Event("visibilitychange"));
        fireEvent(document, new Event("visibilitychange"));
        fireEvent.focus(window);
        view.rerender(<Plus />);
        expect(screen.getByTestId("button-product-month")).toHaveAttribute("aria-pressed", "true");
        expect(screen.getByText(/Regular price: \$4.99 per month/)).toBeVisible();
        expect(actions.purchase).not.toHaveBeenCalled();
        expect(actions.restore).not.toHaveBeenCalled();
      }
    } finally {
      vi.restoreAllMocks();
      actions.platform = "ios";
    }
  });
  it.each(["ios", "android"])("promotes only store-confirmed trials on %s", platform => {
    actions.platform = platform;
    actions.purchase.mockClear();
    const scroll = vi.fn();
    try {
      const view = render(<Plus />);
      const heading = screen.getByText("Choose a plan");
      heading.scrollIntoView = scroll;
      fireEvent.click(screen.getByText("Try Jotrea Plus free for 14 days"));
      expect(heading).toHaveFocus();
      expect(scroll).toHaveBeenCalled();
      expect(actions.purchase).not.toHaveBeenCalled();
      expect(screen.getByTestId("button-product-year")).toHaveTextContent("14-day free trial");
      annual.trialAvailability = "unavailable";
      view.rerender(<Plus />);
      expect(screen.queryByText(/free trial|Try Jotrea Plus free/i)).toBeNull();
      monthly.trialAvailability = "eligible";
      monthly.trialDays = 7;
      view.rerender(<Plus />);
      expect(screen.getByTestId("button-product-month")).toHaveTextContent("7-day free trial");
      fireEvent.click(screen.getByTestId("button-product-month"));
      expect(screen.getByText("Start my 7-day free trial")).toBeVisible();
      expect(screen.getByText(/7 days free, then \$4.99 per month/)).toBeVisible();
    } finally {
      actions.platform = "ios";
      annual.trialAvailability = "eligible";
      monthly.trialAvailability = "unavailable";
      delete monthly.trialDays;
    }
  });
  it.each(["ios", "android"])("tracks eligibility for each selected plan and removes stale offers on %s", platform => {
    actions.platform = platform;
    const store = platform === "ios" ? "the App Store" : "Google Play";
    try {
      monthly.trialAvailability = "eligible";
      monthly.trialDays = 14;
      const view = render(<Plus />);
      for (const plan of [annual, monthly]) {
        fireEvent.click(screen.getByTestId(`button-product-${plan.id}`));
        expect(screen.getByTestId("button-start-plus")).toHaveTextContent("Start my 14-day free trial");
        expect(screen.getByText(`Check that ${store} shows the free trial`, { exact: false })).toHaveTextContent(`14 days free, then ${plan.displayPrice} per ${plan.interval}`);
      }
      monthly.trialAvailability = "unavailable";
      view.rerender(<Plus />);
      expect(screen.getByTestId("button-start-plus")).toHaveTextContent("Subscribe to Jotrea Plus");
      expect(screen.getByText(`Billing starts when you confirm in ${store}`, { exact: false })).toBeVisible();
      monthly.trialAvailability = "unknown";
      view.rerender(<Plus />);
      expect(screen.getByTestId("button-start-plus")).toHaveTextContent(`Check offer in ${store}`);
      expect(screen.queryByText(/Try Jotrea Plus free/)).toBeNull();
      expect(screen.queryByText(/Billing starts when you confirm/)).toBeNull();
      expect(screen.getByText(/Check the final offer before confirming/)).toBeVisible();
      if (platform === "ios") expect(screen.queryByText(/Google Play/)).toBeNull();
    } finally {
      actions.platform = "ios";
      monthly.trialAvailability = "unavailable";
      delete monthly.trialDays;
    }
  });
  it("uses store amounts, only comparing like currencies", () => {
    expect(annualComparison(annual, monthly)).toMatchObject({savings: 33, equivalent: "$3.33"});
    expect(annualComparison({...annual,price: 24,pricePerMonthString: "2,00 $"}, {...monthly,price:4})).toEqual({savings:50,equivalent:"2,00 $"});
    expect(annualComparison(annual, {...monthly,currencyCode:"CAD"})?.savings).toBe(0);
    expect(annualComparison(annual, {...monthly,price:2})?.savings).toBe(0);
    expect(annualComparison(annual)?.savings).toBe(0);
  });
  it("switches the action, billing text and purchase together; keeps restore accessible", () => {
    render(<Plus />);
    expect(screen.getByText("Start my 14-day free trial")).toBeTruthy();
    expect(screen.getByText(/14 days free, then \$39.99 per year/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("button-product-month"));
    expect(screen.getByTestId("button-start-plus")).not.toHaveTextContent(/free trial/i);
    expect(screen.getByTestId("button-product-month")).not.toHaveTextContent(/free trial/i);
    expect(screen.queryByText(/Try Jotrea Plus free/)).toBeNull();
    expect(screen.getByText(/Regular price: \$4.99 per month/)).toBeTruthy();
    fireEvent.click(screen.getByText("Subscribe to Jotrea Plus"));
    expect(actions.purchase).toHaveBeenCalledWith("month");
    fireEvent.click(screen.getByText("Restore Purchases"));
    expect(actions.restore).toHaveBeenCalledOnce();
  });
  it("asks the store when eligibility is unknown, then hides checkout for paid users", () => {
    const view = render(<Plus />);
    monthly.trialAvailability = "unknown";
    fireEvent.click(screen.getByTestId("button-product-month"));
    expect(screen.getByText("Check offer in the App Store")).toBeTruthy();
    expect(screen.getByTestId("button-start-plus")).not.toHaveTextContent(/free trial/i);
    expect(screen.getByTestId("button-product-month")).not.toHaveTextContent(/free trial/i);
    expect(screen.queryByText(/Try Jotrea Plus free/)).toBeNull();
    actions.active = true;
    view.rerender(<Plus />);
    expect(screen.queryByTestId("button-start-plus")).toBeNull();
    expect(screen.getByText("Jotrea Plus is active")).toBeTruthy();
    monthly.trialAvailability = "unavailable";
    actions.active = false;
  });
});

it('marks a trial only for a confirmed purchase, not a restore or click', async () => {
  const {observeLaunch}=await import('./lib/milestones');
  const {act}=await import('@testing-library/react');
  localStorage.clear(); observeLaunch()();
  const flags=()=>JSON.parse(localStorage.getItem('jotrea_milestones_v1')!).flags;
  const result={state:'trial',productId:'year',isPlus:true};
  actions.restore.mockResolvedValueOnce(result);
  actions.purchase.mockResolvedValueOnce(undefined).mockResolvedValueOnce(result);
  render(<Plus/>);
  await act(async()=>{fireEvent.click(screen.getByText('Restore Purchases'));fireEvent.click(screen.getByText('Start my 14-day free trial'))});
  expect(flags()).toEqual(['offers']);
  await act(async()=>{fireEvent.click(screen.getByText('Start my 14-day free trial'))});
  expect(flags()).toEqual(['offers','trial']);
  localStorage.clear();
});

it.each(['trial','active'] as const)('matches Google Play subscription and base plan for %s',async state=>{
  const {observeLaunch}=await import('./lib/milestones');
  const {act}=await import('@testing-library/react');
  localStorage.clear();observeLaunch()();
  const flags=()=>JSON.parse(localStorage.getItem('jotrea_milestones_v1')!).flags;
  const original=annual.id;
  try {
    actions.platform='android';
    annual.id='jotrea_plus_annual:annual-plan';
    const result={state,isPlus:true,productId:'jotrea_plus_annual',productPlanIdentifier:'annual-plan'};
    actions.purchase.mockResolvedValueOnce({...result,productPlanIdentifier:'other'}).mockResolvedValueOnce(result);
    render(<Plus/>);
    const buy=()=>act(async()=>{fireEvent.click(screen.getByTestId('button-start-plus'))});
    await buy();expect(flags()).toEqual(['offers']);
    await buy();expect(flags()).toEqual(['offers',state==='trial'?'trial':'activePurchase']);
  } finally {annual.id=original;actions.platform='ios';localStorage.clear()}
});

it('previews real looks and a separate sample recap without writes or purchase',()=>{
  const saved = JSON.stringify({shirt:2,garden:1});
  localStorage.setItem('jotrea_bloom_style',saved);
  actions.purchase.mockClear();actions.restore.mockClear();
  render(<Plus/>);
  fireEvent.click(screen.getByRole('button',{name:'Mint'}));
  expect(screen.getByRole('img').getAttribute('src')).toContain('mint-hello.webp');
  fireEvent.click(screen.getByRole('button',{name:'Gardens'}));
  fireEvent.click(screen.getByRole('button',{name:'Lilac'}));
  expect(screen.getByText(/Mint tee & Lilac sky/)).toBeVisible();
  expect(screen.queryByText("Save this look")).toBeNull();
  expect(screen.queryByText("Discard preview")).toBeNull();
  expect(screen.getByRole('img').getAttribute('src')).toContain('mint-garden.webp');
  fireEvent.click(screen.getByRole('button',{name:'Monthly'}));
  expect(screen.getByText(/Example month/)).toBeVisible();
  expect(screen.getByText(/counted separately/)).toBeVisible();
  expect(localStorage.getItem('jotrea_bloom_style')).toBe(saved);
  expect(localStorage.getItem('jotrea_bloom_v1')).toBeNull();
  expect(screen.getByRole('link',{name:'Privacy Policy'})).toBeVisible();
  expect(screen.getByRole('link',{name:'Terms of Service'})).toBeVisible();
  expect(actions.purchase).not.toHaveBeenCalled();expect(actions.restore).not.toHaveBeenCalled();
  localStorage.clear();
});

describe("Plus preview saves", () => {
  const key = "jotrea_bloom_style";
  const previous = JSON.stringify({ shirt: 2, garden: 1 });
  const click = (name: string) => fireEvent.click(
    within(screen.getByRole("region", { name: "Explore Plus" })).getByRole("button", { name })
  );

  it("discards both preview colors in place without writing storage", () => {
    actions.active = true;
    try {
      localStorage.setItem(key, previous);
      localStorage.setItem("jotrea_user", JSON.stringify({ subscription: "premium", units: "lbs", name: "Test" }));
      render(<Plus />);
      expect(screen.queryByText("Discard preview")).toBeNull();
      click("Mint");
      expect(screen.getByText("Discard preview")).toBeVisible();
      click("Iris");
      expect(screen.queryByText("Discard preview")).toBeNull();
      click("Mint");
      click("Gardens");
      click("Lilac");
      vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
      click("Save this look");
      expect(screen.getByText(/offline/)).toBeVisible();
      const writes = vi.spyOn(Storage.prototype, "setItem");
      click("Discard preview");
      expect(writes).not.toHaveBeenCalled();
      expect(localStorage.getItem(key)).toBe(previous);
      expect(screen.queryByText(/offline/)).toBeNull();
      expect(screen.queryByText("Discard preview")).toBeNull();
      expect(screen.getByText(/Iris tee & Sunset sky/)).toBeVisible();
      const preview = within(screen.getByRole("region", { name: "Explore Plus" }));
      expect(preview.getByRole("button", { name: "Sunset", pressed: true })).toBeVisible();
    } finally {
      vi.restoreAllMocks();
      actions.active = false;
      localStorage.clear();
    }
  });

  it("restores the Plus look after Bloom restarts expired and access renews without another save", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    actions.active = true;
    try {
      const expiry = Date.now() + 60_000;
      const member: UserData = {
        subscription: "premium", units: "lbs", name: "Test", subscriptionExpiresAt: new Date(expiry).toISOString(),
      };
      const medication: MedicationData = {
        id: "wegovy", brandName: "Wegovy", genericName: "semaglutide",
        dose: 0.25, frequency: "weekly", startDate: todayKey(), active: true,
      };
      const routine = blank();
      routine.groups[0] = { days: [0, 1, 2, 3, 4, 5, 6], count: 1 };
      localStorage.setItem("jotrea_bloom_v1", JSON.stringify({ plans: { [todayKey()]: routine }, logs: {} }));
      localStorage.setItem("jotrea_user", JSON.stringify(member));
      const plus = render(<Plus />);
      click("Mint");
      click("Gardens");
      click("Lilac");
      click("Save this look");
      expect(screen.getByText("Look saved on this device.")).toBeVisible();
      const saved = localStorage.getItem(key);
      expect(JSON.parse(saved!)).toEqual({ shirt: 1, garden: 2 });
      const writes = vi.spyOn(Storage.prototype, "setItem");
      plus.unmount();

      const sky = () => screen.getByRole("region", { name: "Your week in flower" })
        .querySelector<HTMLElement>(".jb-garden-sky")!;
      const expectSavedLook = () => {
        expect(within(sky()).getByRole("img")).toHaveAttribute("src", portrait(1, "garden"));
        expect(sky().style.background).not.toBe("");
        expect(sky()).toHaveStyle(scenery(2));
      };
      const first = render(<Bloom user={member} medication={medication} />);
      expectSavedLook();
      first.unmount();

      actions.active = false;
      vi.setSystemTime(expiry + 1);
      const home = render(<Bloom user={member} medication={medication} />);
      expect(within(sky()).getByRole("img")).toHaveAttribute("src", portrait(0, "garden"));
      expect(sky().style.background).toBe("");
      expect(localStorage.getItem(key)).toBe(saved);

      actions.active = true;
      const renewed = { ...member, subscriptionExpiresAt: new Date(expiry + 60_000).toISOString() };
      home.rerender(<Bloom user={renewed} medication={medication} />);
      expectSavedLook();
      expect(localStorage.getItem(key)).toBe(saved);
      expect(writes.mock.calls.filter(([name]) => name === key)).toHaveLength(0);
    } finally {
      vi.restoreAllMocks();
      vi.useRealTimers();
      actions.active = false;
      localStorage.clear();
    }
  });

  it.each(["online", "offline", "expired", "storage failure"])("protects the saved combination: %s", scenario => {
    actions.active = true;
    const expiry = Date.now() + 60000;
    try {
      localStorage.setItem(key, previous);
      localStorage.setItem("jotrea_user", JSON.stringify({
        subscription: "premium", units: "lbs", name: "Test", subscriptionExpiresAt: new Date(expiry).toISOString(),
      }));
      render(<Plus />);
      expect(screen.getByText(/Iris tee & Sunset sky/)).toBeVisible();
      click("Mint");
      click("Gardens");
      click("Lilac");
      expect(localStorage.getItem(key)).toBe(previous);
      if (scenario === "offline") vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
      if (scenario === "expired") vi.spyOn(Date, "now").mockReturnValue(expiry);
      if (scenario === "storage failure") vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
        throw new DOMException("Full", "QuotaExceededError");
      });
      click("Save this look");
      if (scenario === "online") {
        expect(screen.getByText("Look saved on this device.")).toBeVisible();
        expect(JSON.parse(localStorage.getItem(key)!)).toEqual({ shirt: 1, garden: 2 });
        fireEvent.click(screen.getByText("Joti’s wardrobe & garden · Plus"));
        expect(screen.getByText("Preview · Mint & Lilac")).toBeVisible();
      } else {
        expect(screen.getByText(scenario === "offline" ? /offline/ : /Look not saved/)).toBeVisible();
        expect(localStorage.getItem(key)).toBe(previous);
      }
    } finally {
      vi.restoreAllMocks();
      actions.active = false;
      localStorage.clear();
    }
  });
});

it('gives members access to actual looks, history and visit tools without a checkout',()=>{
  actions.active=true;
  try {
    localStorage.setItem('jotrea_user',JSON.stringify({subscription:'premium',units:'lbs',name:'Test'}));
    render(<Plus/>);
    fireEvent.click(screen.getByText('Monthly recap'));
    expect(screen.getByText(/No doses recorded/)).toBeVisible();
    fireEvent.click(screen.getByText('Joti’s wardrobe & garden · Plus'));
    expect(screen.getByText('Save look')).toBeVisible();
    expect(screen.getByRole('button',{name:'Visit Notes'})).toBeVisible();
    expect(screen.queryByTestId('button-start-plus')).toBeNull();
  } finally {actions.active=false;localStorage.clear()}
});
