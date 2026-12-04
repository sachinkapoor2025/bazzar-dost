import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { verifyRazorpaySignature } from "../src/lib/razorpay-signature";

const secret = "test-secret";

function sign(orderId: string, paymentId: string) {
  return createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
}

test("accepts a Razorpay signature for the matching order and payment", () => {
  const signature = sign("order_test", "pay_test");
  assert.equal(verifyRazorpaySignature(secret, "order_test", "pay_test", signature), true);
});

test("rejects a changed payment id, a changed secret, and a short signature", () => {
  const signature = sign("order_test", "pay_test");
  assert.equal(verifyRazorpaySignature(secret, "order_test", "pay_other", signature), false);
  assert.equal(verifyRazorpaySignature("other-secret", "order_test", "pay_test", signature), false);
  assert.equal(verifyRazorpaySignature(secret, "order_test", "pay_test", "abc"), false);
});
