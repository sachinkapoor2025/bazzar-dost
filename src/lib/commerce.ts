export const SHIPPING_FLAT_RUPEES = 0;
export const FREE_SHIPPING_ABOVE = 999;
export const PACKING_RUPEES = 15;
export const CATALOGUE_PRICE_ADD_RUPEES = 99;

export const COURIER_OPTIONS = [
  { id: "xb-surface", name: "XpressBees Surface", detail: "Default delivery, 3 business days" },
  { id: "delhivery-surface", name: "Delhivery Surface", detail: "Surface upgrade" },
  { id: "xb-air", name: "XpressBees Air", detail: "Air upgrade" },
  { id: "delhivery-air", name: "Delhivery Air", detail: "Air upgrade" },
] as const;

export type CourierId = (typeof COURIER_OPTIONS)[number]["id"];

export function isCourierId(value: string): value is CourierId {
  return COURIER_OPTIONS.some((courier) => courier.id === value);
}
export const MAX_LINE_QTY = 10;
export const NEW_ARRIVAL_DAYS = 90;
export const PAGE_SIZE = 12;

export type CouponRule = {
  type: string;
  value: number;
  minSubtotal: number;
};

export function discountPercent(price: number, compareAt: number | null | undefined): number | null {
  if (compareAt == null || compareAt <= price || price < 0) return null;
  return Math.round(((compareAt - price) / compareAt) * 100);
}

export function shippingFromRules(subtotalAfterDiscount: number, rules?: { flat?: number; freeAbove?: number }): number {
  const flat = rules?.flat ?? SHIPPING_FLAT_RUPEES;
  const freeAbove = rules?.freeAbove ?? FREE_SHIPPING_ABOVE;
  if (subtotalAfterDiscount <= 0) return 0;
  if (freeAbove > 0 && subtotalAfterDiscount >= freeAbove) return 0;
  return Math.max(0, flat);
}

export function shippingCharge(subtotalAfterDiscount: number): number {
  return shippingFromRules(subtotalAfterDiscount);
}

export function packingCharge(subtotal: number, packing = PACKING_RUPEES): number {
  if (subtotal <= 0) return 0;
  return Math.max(0, Math.round(packing));
}

export function courierUpgradeAmount(
  lines: Array<{ qty: number; upgrades?: Partial<Record<CourierId, number>> }>,
  courier: CourierId,
): number {
  if (courier === "xb-surface") return 0;
  return lines.reduce((sum, line) => {
    const upgrade = line.upgrades?.[courier] ?? 0;
    if (!Number.isFinite(upgrade) || upgrade <= 0 || !Number.isInteger(line.qty) || line.qty < 1) return sum;
    return sum + Math.round(upgrade) * line.qty;
  }, 0);
}

export function couponDiscount(subtotal: number, coupon: CouponRule | null): number {
  if (!coupon || subtotal <= 0) return 0;
  if (subtotal < coupon.minSubtotal) return 0;
  if (coupon.type === "PERCENT") {
    const percent = Math.min(90, Math.max(0, coupon.value));
    return Math.min(subtotal, Math.round((subtotal * percent) / 100));
  }
  if (coupon.type === "FIXED") {
    return Math.min(subtotal, Math.max(0, coupon.value));
  }
  return 0;
}

export function orderTotal(subtotal: number, discount: number, shipping: number, packing = 0): number {
  return Math.max(0, subtotal - discount) + Math.max(0, shipping) + Math.max(0, packing);
}

export function sellingPrice(basePrice: number, variantPrice: number | null | undefined): number {
  return variantPrice == null ? basePrice : variantPrice;
}

export function priceBounds(basePrice: number, variantPrices: Array<number | null | undefined>): { price: number; from: boolean } {
  if (variantPrices.length === 0) return { price: basePrice, from: false };
  const prices = variantPrices.map((price) => sellingPrice(basePrice, price));
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return { price: min, from: min !== max };
}

export function showCompareAt(unitPrice: number, basePrice: number, compareAt: number | null | undefined): number | null {
  if (unitPrice !== basePrice) return null;
  if (discountPercent(unitPrice, compareAt) == null) return null;
  return compareAt ?? null;
}

export function normalizePriceRange(
  min: number | undefined,
  max: number | undefined,
): { min?: number; max?: number; error?: string } {
  if (min != null && max != null && min > max) {
    return { error: "Minimum price must be less than or equal to maximum price." };
  }
  return { min, max };
}

export function parseRupee(value: string | undefined): number | undefined {
  if (!value || !/^\d{1,7}$/.test(value)) return undefined;
  return Number(value);
}

export function parseRating(value: string | undefined): number | undefined {
  if (!value || !/^[1-5]$/.test(value)) return undefined;
  return Number(value);
}

export function safeNextPath(value: string | undefined, fallback = "/account"): string {
  if (!value) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (value.includes("://") || value.includes("\\")) return fallback;
  return value;
}
