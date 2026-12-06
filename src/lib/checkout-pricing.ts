import "server-only";
import fs from "node:fs";
import path from "node:path";
import seed from "@/data/checkout-pricing.json";
import { COURIER_OPTIONS, type CourierId } from "@/lib/commerce";

export type CheckoutProductRate = {
  sku: string;
  name: string;
  weightG: number;
  sellingPrice: number;
  upgrades: Record<CourierId, number>;
};

type CheckoutConfig = {
  packingRupees: number;
  freeShippingAbove: number;
  defaultCourier: string;
  couriers: Array<{ id: string; name: string; detail: string }>;
  removedSlugs: string[];
  products: Record<string, CheckoutProductRate>;
};

const seedConfig = seed as CheckoutConfig;
const runtimePath = path.join(process.cwd(), "data", "checkout-pricing.json");

function emptyUpgrades(): Record<CourierId, number> {
  return {
    "xb-surface": 0,
    "delhivery-surface": 0,
    "xb-air": 0,
    "delhivery-air": 0,
  };
}

function writeConfig(config: CheckoutConfig) {
  fs.mkdirSync(path.dirname(runtimePath), { recursive: true });
  const tmp = `${runtimePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(config));
  fs.copyFileSync(tmp, runtimePath);
  fs.unlinkSync(tmp);
}

export function loadCheckoutConfig(): CheckoutConfig {
  try {
    const parsed = JSON.parse(fs.readFileSync(runtimePath, "utf8")) as CheckoutConfig;
    if (!parsed?.products || !Array.isArray(parsed.removedSlugs)) return seedConfig;
    return parsed;
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? (error as { code?: string }).code : "";
    if (code !== "ENOENT") console.error(error);
    return seedConfig;
  }
}

export function sellingPriceForSlug(slug: string): number | null {
  const price = seedConfig.products[slug]?.sellingPrice;
  return Number.isInteger(price) && price > 0 ? price : null;
}

export function removedSlugSet(): Set<string> {
  return new Set(seedConfig.removedSlugs);
}

export function rateForSlug(slug: string): CheckoutProductRate | null {
  return loadCheckoutConfig().products[slug] ?? null;
}

export function packingRupees(): number {
  const value = loadCheckoutConfig().packingRupees;
  return Number.isInteger(value) && value >= 0 && value <= 500 ? value : 15;
}

export function upgradesForSlug(slug: string): Record<CourierId, number> {
  const rate = rateForSlug(slug);
  const upgrades = emptyUpgrades();
  if (!rate) return upgrades;
  for (const courier of COURIER_OPTIONS) {
    const value = rate.upgrades?.[courier.id];
    upgrades[courier.id] = courier.id === "xb-surface" || !Number.isFinite(value) ? 0 : Math.max(0, Math.round(value));
  }
  return upgrades;
}

export function searchCourierRates(query: string) {
  const needle = query.trim().toLowerCase();
  return Object.entries(loadCheckoutConfig().products)
    .map(([slug, product]) => ({ slug, ...product }))
    .filter((product) => !needle || product.sku.toLowerCase().includes(needle) || product.name.toLowerCase().includes(needle) || product.slug.toLowerCase().includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 40);
}

export function savePackingRupees(packingRupees: number): number {
  const config = structuredClone(loadCheckoutConfig());
  config.packingRupees = packingRupees;
  writeConfig(config);
  return packingRupees;
}

export function saveCourierRate(slug: string, input: { weightG: number; upgrades: Record<CourierId, number> }): CheckoutProductRate {
  const config = structuredClone(loadCheckoutConfig());
  const current = config.products[slug];
  if (!current) {
    const error = new Error("That product is not in the courier configuration.");
    (error as Error & { status?: number }).status = 404;
    throw error;
  }
  current.weightG = input.weightG;
  current.upgrades = { ...emptyUpgrades(), ...input.upgrades, "xb-surface": 0 };
  writeConfig(config);
  return current;
}
