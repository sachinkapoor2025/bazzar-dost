export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees <= 0) return 0;
  return Math.round(rupees * 100);
}

function isRazorpayKeyId(value: string): boolean {
  return value.startsWith("rzp_test_") || value.startsWith("rzp_live_");
}

export function razorpayConfigError(keyId: string, secret: string): string | null {
  const id = keyId.trim();
  const keySecret = secret.trim();
  if (id.startsWith("acc_")) {
    return "The server has a Razorpay account id. Checkout needs a Key ID that starts with rzp_test_ or rzp_live_, plus the Key Secret. Set RAZORPAY_KEY_ID or RAZOR_KEY_ID, and RAZORPAY_KEY_SECRET or RAZOR_KEY_SECRET.";
  }
  if (isRazorpayKeyId(keySecret)) {
    return "The Key Secret is a Key ID. Paste the secret from the same Razorpay API key, not the Key ID.";
  }
  if (id && !isRazorpayKeyId(id)) {
    return "The saved Razorpay value is not a Key ID. It must start with rzp_test_ or rzp_live_. An account id or merchant id cannot start checkout.";
  }
  if (!isRazorpayKeyId(id) || keySecret.length < 8) {
    return "Razorpay is not configured yet. Add the Key ID and Key Secret as RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or RAZOR_KEY_ID and RAZOR_KEY_SECRET. An account id or merchant id cannot start checkout.";
  }
  return null;
}

export function publicRazorpayCheckout(input: {
  orderNumber: string;
  accessToken: string;
  keyId: string;
  razorpayOrderId: string;
  amount: number;
}) {
  return {
    orderNumber: input.orderNumber,
    accessToken: input.accessToken,
    paid: false as const,
    keyId: input.keyId,
    razorpayOrderId: input.razorpayOrderId,
    amount: input.amount,
    currency: "INR" as const,
  };
}
