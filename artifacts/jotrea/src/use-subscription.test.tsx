import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UserData } from "@/types";

const { getProducts, getStatus, purchase, restore, setUser } = vi.hoisted(() => ({
  getProducts: vi.fn(),
  getStatus: vi.fn(),
  purchase: vi.fn(),
  restore: vi.fn(),
  setUser: vi.fn(),
}));

vi.mock("@/services/subscriptionService", () => ({
  subscriptionService: { getProducts, getStatus, purchase, restore },
}));

vi.mock("@/hooks/useMedication", () => ({
  useUser: () => ({ setUser }),
}));

import { useSubscription } from "@/hooks/useSubscription";

describe("useSubscription", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProducts.mockResolvedValue([]);
    getStatus.mockResolvedValue({
      state: "trial",
      isPlus: true,
      productId: "com.jotrea.app.plus.monthly",
      expiresAt: "2026-09-09T00:00:00.000Z",
    });
  });

  it("persists an automatically refreshed Plus entitlement for Settings", async () => {
    renderHook(() => useSubscription());

    await waitFor(() => expect(setUser).toHaveBeenCalledTimes(1));
    const update = setUser.mock.calls[0][0] as (current: UserData) => UserData;
    const next = update({
      name: "Test",
      units: "lbs",
      subscription: "free",
    } as UserData);

    expect(next).toMatchObject({
      subscription: "premium",
      subscriptionProductId: "com.jotrea.app.plus.monthly",
      subscriptionExpiresAt: "2026-09-09T00:00:00.000Z",
      trialEndDate: "2026-09-09T00:00:00.000Z",
    });
  });
});
it('keeps free access when checkout is cancelled and lets a later restore succeed',async()=>{
  vi.clearAllMocks();
  getProducts.mockResolvedValue([]);
  getStatus.mockResolvedValue({state:'free',isPlus:false});
  purchase.mockRejectedValueOnce(new Error('Purchase cancelled'));
  restore.mockResolvedValueOnce({state:'active',isPlus:true});
  const {result}=renderHook(()=>useSubscription());
  await waitFor(()=>expect(result.current.loading).toBe(false));
  await act(async()=>{await expect(result.current.purchase('monthly')).rejects.toThrow('cancelled')});
  expect(result.current.pending).toBe(false);
  expect(result.current.status.isPlus).toBe(false);
  expect(setUser).toHaveBeenCalledTimes(1);
  await act(async()=>{await result.current.restore()});
  expect(result.current.error).toBeNull();
  expect(result.current.status.isPlus).toBe(true);
});
