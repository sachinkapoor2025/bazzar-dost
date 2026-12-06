import assert from "node:assert/strict";
import test from "node:test";
import catalogue from "../src/data/christmas-catalogue.json";
import review from "../src/data/christmas-review.json";
import { startedSlabs, upgradesForWeight } from "../src/lib/shipping-rates";

test("christmas prices come from the workbook and courier upgrades follow the rate card", () => {
  const tree = catalogue.products.find((product) => product.slug === "christmas-pine-tree");
  assert.ok(tree);
  const twoFoot = tree.variants.find((variant) => variant.name === "2 ft");
  const eightFoot = tree.variants.find((variant) => variant.name === "8 ft");
  assert.equal(twoFoot?.price, 419);
  assert.equal(twoFoot?.weightG, 500);
  assert.equal(eightFoot?.price, 1129);
  assert.equal(startedSlabs(500), 2);
  const upgrades = upgradesForWeight(500);
  assert.equal(upgrades["xb-surface"], 0);
  assert.equal(upgrades["delhivery-surface"], 28);
  assert.equal(upgrades["xb-air"], 37);
  assert.equal(upgrades["delhivery-air"], 59);
  const santa = catalogue.products.find((product) => product.slug.startsWith("6-ft-musical-santa"));
  assert.equal(santa?.price, 15639);
  assert.equal(santa?.weightG, 8000);
  assert.equal(upgradesForWeight(8000)["delhivery-air"], 504);
});

test("christmas selling prices end in 9 and the unmatched reindeer stays unpublished", () => {
  assert.equal(catalogue.products.length, 245);
  for (const product of catalogue.products) {
    const prices = product.variants.length > 0 ? product.variants.map((variant) => variant.price) : [product.price];
    for (const price of prices) assert.equal(price % 10, 9);
  }
  assert.equal(catalogue.products.some((product) => product.slug.includes("6104")), false);
  const reindeer = review.items.find((item) => item.sku === "VGC-6104");
  assert.equal(reindeer?.sellingPrice, null);
  assert.match(reindeer?.reason || "", /Unmatched/);
});
