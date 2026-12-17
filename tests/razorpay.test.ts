import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import { publicRazorpayCheckout, razorpayConfigError, rupeesToPaise } from "../src/lib/razorpay-config";
import { verifyRazorpaySignature } from "../src/lib/razorpay-signature";

const secret = "test-secret";

function sign(orderId: string, paymentId: string) {
  return createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
}

test("accepts a Razorpay signature for the matching order and payment", () => {
  const signature = sign("order_test", "pay_test");
  assert.equal(verifyRazorpaySignature(secret, "order_test", "pay_test", signature), true);
});

test("rounds rupees to paise so the Razorpay order and the verification use the same amount", () => {
  assert.equal(rupeesToPaise(165), 16500);
  assert.equal(rupeesToPaise(10.1), 1010);
  assert.equal(rupeesToPaise(0), 0);
  assert.equal(rupeesToPaise(Number.NaN), 0);
});

test("accepts test and live key pairs and rejects a missing, short, or account id", () => {
  assert.equal(razorpayConfigError("rzp_test_example", "test-secret"), null);
  assert.equal(razorpayConfigError("rzp_live_example", "live-secret"), null);
  assert.match(razorpayConfigError("", "") || "", /not configured yet/);
  assert.match(razorpayConfigError("acc_S2cL7D6r6YFQHc", "test-secret") || "", /account id/);
  assert.match(razorpayConfigError("S2cL7D6r6YFQHc", "test-secret") || "", /not a Key ID/);
  assert.match(razorpayConfigError("rzp_live_example", "rzp_live_example") || "", /Key Secret is a Key ID/);
  assert.match(razorpayConfigError("rzp_test_example", "short") || "", /not configured yet/);
});

test("checkout response contains the key id and not the key secret", () => {
  const secret = "test-secret-value";
  const payload = publicRazorpayCheckout({
    orderNumber: "BD1001",
    accessToken: "a".repeat(24),
    keyId: "rzp_test_example",
    razorpayOrderId: "order_test",
    amount: 16500,
  });
  const encoded = JSON.stringify(payload);
  assert.equal(payload.keyId, "rzp_test_example");
  assert.equal(payload.currency, "INR");
  assert.equal(encoded.includes(secret), false);
  assert.equal("RAZORPAY_KEY_SECRET" in payload, false);
});

test("rejects a changed payment id, a changed secret, and a short signature", () => {
  const signature = sign("order_test", "pay_test");
  assert.equal(verifyRazorpaySignature(secret, "order_test", "pay_other", signature), false);
  assert.equal(verifyRazorpaySignature("other-secret", "order_test", "pay_test", signature), false);
  assert.equal(verifyRazorpaySignature(secret, "order_test", "pay_test", "abc"), false);
});
