import rateCard from "@/data/shipping-rate-card.json";
import { COURIER_OPTIONS, type CourierId } from "@/lib/commerce";

export type ShippingRateCard = {
  slabGrams: number;
  packingAllowanceGrams: number;
  packingRupees: number;
  freeShippingAbove: number;
  ratesPerSlab: Record<CourierId, number>;
};

export const shippingRateCard = rateCard as ShippingRateCard;

export function startedSlabs(productWeightG: number, card = shippingRateCard): number {
  if (!Number.isFinite(productWeightG) || productWeightG <= 0) return 0;
  const packed = productWeightG + card.packingAllowanceGrams;
  return Math.ceil(packed / card.slabGrams);
}

export function slabShipping(productWeightG: number, courier: CourierId, card = shippingRateCard): number {
  const slabs = startedSlabs(productWeightG, card);
  if (slabs < 1) return 0;
  return slabs * card.ratesPerSlab[courier];
}

export function upgradesForWeight(productWeightG: number, card = shippingRateCard): Record<CourierId, number> {
  const base = slabShipping(productWeightG, "xb-surface", card);
  const upgrades = {} as Record<CourierId, number>;
  for (const courier of COURIER_OPTIONS) {
    if (courier.id === "xb-surface" || base <= 0) {
      upgrades[courier.id] = 0;
      continue;
    }
    upgrades[courier.id] = Math.max(0, Math.round(slabShipping(productWeightG, courier.id, card) - base));
  }
  return upgrades;
}
