import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyRazorpaySignature(secret: string, orderId: string, paymentId: string, signature: string): boolean {
  if (!secret || !orderId || !paymentId || !signature) return false;
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  const left = Buffer.from(expected);
  const right = Buffer.from(signature);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
