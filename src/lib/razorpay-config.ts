export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees <= 0) return 0;
  return Math.round(rupees * 100);
}

export function razorpayConfigError(keyId: string, secret: string): string | null {
  const id = keyId.trim();
  const keySecret = secret.trim();
  if (id.startsWith("acc_")) {
    return "The server has a Razorpay account id. Checkout needs a test Key ID that starts with rzp_test_, plus the Key Secret. Set RAZORPAY_KEY_ID or RAZOR_KEY_ID, and RAZORPAY_KEY_SECRET or RAZOR_KEY_SECRET.";
  }
  if (id.startsWith("rzp_live_") || keySecret.startsWith("rzp_live_")) {
    return "Razorpay live mode is not enabled. Use the test Key ID and Key Secret on the server.";
  }
  if (id && !id.startsWith("rzp_test_")) {
    return "The saved Razorpay value is not a test Key ID. It must start with rzp_test_. An account id or merchant id cannot start checkout.";
  }
  if (!id.startsWith("rzp_test_") || keySecret.length < 8) {
    return "Razorpay is not configured yet. Add the test Key ID and Key Secret as RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or RAZOR_KEY_ID and RAZOR_KEY_SECRET. An account id or merchant id cannot start checkout.";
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
