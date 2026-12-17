import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { checkoutFailureCode, describeCheckoutError } from "../src/lib/checkout-error";
import { databaseConfigured } from "../src/lib/db";
import { writeJsonFile } from "../src/lib/local-json";
import { readPayableOrder } from "../src/lib/order-payment";
import { placeOrder } from "../src/lib/place-order";

test("checkout error logs redact database URLs and Razorpay key ids", () => {
  const error = new Error("Can't reach database server at postgresql://user:secret@db.example:5432/app with rzp_live_abc123");
  error.name = "PrismaClientInitializationError";
  const info = describeCheckoutError(error);
  assert.equal(info.message.includes("secret"), false);
  assert.equal(info.message.includes("rzp_live_"), false);
  assert.equal(info.message.includes("[redacted]"), true);
  assert.equal(checkoutFailureCode(error), "DB_UNREACHABLE");
  const filesystem = Object.assign(new Error("EACCES: permission denied, open '/data/stock.json.tmp'"), { code: "EACCES" });
  assert.equal(checkoutFailureCode(filesystem), "EACCES");
});

test("writing a stock file on a read-only directory returns false instead of throwing", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bd-stock-"));
  fs.chmodSync(dir, 0o555);
  try {
    assert.equal(writeJsonFile(path.join(dir, "nested", "stock.json"), "{}"), false);
  } finally {
    fs.chmodSync(dir, 0o755);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("an unpaid catalogue order is saved before Razorpay is contacted", async () => {
  if (databaseConfigured()) return;
  const order = await placeOrder({
    idempotencyKey: "33333333-3333-4333-8333-333333333333",
    userId: null,
    name: "Checkout Check",
    email: "checkout-check@example.com",
    phone: "9876543210",
    notes: "",
    couponCode: "",
    courier: "xb-surface",
    address: { line1: "12 Test Street", line2: "", city: "Delhi", state: "Delhi", pincode: "110001" },
    items: [{ productId: "prod_jewellery-makeup-storage-box-with-led-mirror-case", qty: 1 }],
  });
  assert.equal(order.paymentStatus, "unpaid");
  assert.equal(order.razorpayOrderId || "", "");
  assert.ok(order.total >= 100);
  const saved = await readPayableOrder(order.orderNumber);
  assert.equal(saved?.accessToken, order.accessToken);
  assert.equal(saved?.paymentStatus, "unpaid");
  assert.equal(saved?.total, order.total);
  const again = await placeOrder({
    idempotencyKey: "33333333-3333-4333-8333-333333333333",
    userId: null,
    name: "Checkout Check",
    email: "checkout-check@example.com",
    phone: "9876543210",
    notes: "",
    couponCode: "",
    courier: "xb-surface",
    address: { line1: "12 Test Street", line2: "", city: "Delhi", state: "Delhi", pincode: "110001" },
    items: [{ productId: "prod_jewellery-makeup-storage-box-with-led-mirror-case", qty: 1 }],
  });
  assert.equal(again.orderNumber, order.orderNumber);
});
