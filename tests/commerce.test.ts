import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  couponDiscount,
  courierUpgradeAmount,
  discountPercent,
  normalizePriceRange,
  orderTotal,
  packingCharge,
  parseRupee,
  priceBounds,
  safeNextPath,
  shippingCharge,
} from "../src/lib/commerce";

test("discount badge uses a real higher compare-at price", () => {
  assert.equal(discountPercent(179, 249), 28);
  assert.equal(discountPercent(249, 249), null);
  assert.equal(discountPercent(300, 249), null);
  assert.equal(discountPercent(179, null), null);
});

test("shipping follows the published checkout rule", () => {
  assert.equal(shippingCharge(500), 0);
  assert.equal(shippingCharge(998), 0);
  assert.equal(shippingCharge(999), 0);
  assert.equal(shippingCharge(0), 0);
});

test("coupons cannot discount more than the subtotal", () => {
  assert.equal(couponDiscount(400, { type: "FIXED", value: 50, minSubtotal: 499 }), 0);
  assert.equal(couponDiscount(500, { type: "FIXED", value: 50, minSubtotal: 499 }), 50);
  assert.equal(couponDiscount(80, { type: "FIXED", value: 50, minSubtotal: 0 }), 50);
  assert.equal(couponDiscount(200, { type: "PERCENT", value: 10, minSubtotal: 0 }), 20);
  assert.equal(couponDiscount(200, { type: "PERCENT", value: 200, minSubtotal: 0 }), 180);
  assert.equal(couponDiscount(200, { type: "OTHER", value: 10, minSubtotal: 0 }), 0);
});

test("order total keeps shipping and packing outside the discount", () => {
  assert.equal(orderTotal(500, 50, 0, 15), 465);
  assert.equal(orderTotal(40, 100, 40, 15), 55);
});

test("packing is charged once and courier upgrades follow each line", () => {
  assert.equal(packingCharge(0), 0);
  assert.equal(packingCharge(120), 15);
  assert.equal(packingCharge(2000), 15);
  const lines = [
    { qty: 2, upgrades: { "xb-surface": 0, "delhivery-surface": 40, "xb-air": 60, "delhivery-air": 90 } },
    { qty: 1, upgrades: { "xb-surface": 0, "delhivery-surface": 20, "xb-air": 30, "delhivery-air": 40 } },
  ];
  assert.equal(courierUpgradeAmount(lines, "xb-surface"), 0);
  assert.equal(courierUpgradeAmount(lines, "delhivery-surface"), 100);
  assert.equal(courierUpgradeAmount(lines, "xb-air"), 150);
  assert.equal(courierUpgradeAmount(lines, "delhivery-air"), 220);
  assert.equal(orderTotal(644, 0, courierUpgradeAmount([{ qty: 1, upgrades: lines[0].upgrades }], "delhivery-surface"), 15), 699);
});

test("variant products expose the lower price as a range", () => {
  assert.deepEqual(priceBounds(549, []), { price: 549, from: false });
  assert.deepEqual(priceBounds(549, [549, 699]), { price: 549, from: true });
  assert.deepEqual(priceBounds(349, [null, 599]), { price: 349, from: true });
});

test("price filters reject an inverted range", () => {
  assert.equal(normalizePriceRange(800, 100).error?.length ? true : false, true);
  assert.deepEqual(normalizePriceRange(100, 800), { min: 100, max: 800 });
  assert.equal(parseRupee("199"), 199);
  assert.equal(parseRupee("19a"), undefined);
  assert.equal(parseRupee("-1"), undefined);
});

test("redirect targets stay on this site", () => {
  assert.equal(safeNextPath("/account/orders"), "/account/orders");
  assert.equal(safeNextPath("https://evil.example"), "/account");
  assert.equal(safeNextPath("//evil.example"), "/account");
  assert.equal(safeNextPath(undefined, "/shop"), "/shop");
});

test("workbook selling prices and courier upgrades stay tied to SKUs", () => {
  const config = JSON.parse(fs.readFileSync(new URL("../src/data/checkout-pricing.json", import.meta.url), "utf8")) as {
    packingRupees: number;
    removedSlugs: string[];
    products: Record<string, { sku: string; name: string; sellingPrice: number; upgrades: Record<string, number> }>;
  };
  const mirror = Object.values(config.products).find((product) => product.sku === "S649");
  const mug = Object.values(config.products).find((product) => product.name === "Coffee Mug 500ml");
  assert.equal(config.packingRupees, 15);
  assert.equal(config.removedSlugs.length, 217);
  assert.equal(Object.keys(config.products).length, 592);
  assert.equal(mirror?.sellingPrice, 644);
  assert.deepEqual(mirror?.upgrades, { "xb-surface": 0, "delhivery-surface": 40, "xb-air": 60, "delhivery-air": 90 });
  assert.equal(mug?.sellingPrice, 1114);
  assert.deepEqual(mug?.upgrades, { "xb-surface": 0, "delhivery-surface": 20, "xb-air": 20, "delhivery-air": 40 });
  assert.equal(config.removedSlugs.some((slug) => config.products[slug]), false);
});
