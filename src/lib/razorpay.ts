import "server-only";
import { builtRazorpayKeyId, builtRazorpayKeySecret } from "@/generated/razorpay-keys";
import { OrderError } from "@/lib/place-order";
import { razorpayConfigError } from "@/lib/razorpay-config";
import { verifyRazorpaySignature } from "@/lib/razorpay-signature";

export { verifyRazorpaySignature };

function clean(value: string): string {
  let next = value.trim();
  if ((next.startsWith('"') && next.endsWith('"')) || (next.startsWith("'") && next.endsWith("'"))) {
    next = next.slice(1, -1).trim();
  }
  return next;
}

function readServerEnv(value: string | undefined): string {
  return typeof value === "string" ? clean(value) : "";
}

export function razorpayKeyId(): string {
  // Static names so the Amplify build can capture the value. The generated fallback is used when the runtime process does not receive the variable.
  return readServerEnv(process.env.RAZORPAY_KEY_ID) || readServerEnv(process.env.RAZOR_KEY_ID) || clean(builtRazorpayKeyId);
}

function razorpayKeySecret(): string {
  return readServerEnv(process.env.RAZORPAY_KEY_SECRET) || readServerEnv(process.env.RAZOR_KEY_SECRET) || clean(builtRazorpayKeySecret);
}

export function razorpayConfigurationError(): string | null {
  return razorpayConfigError(razorpayKeyId(), razorpayKeySecret());
}

export function razorpayConfigured(): boolean {
  return razorpayConfigurationError() === null;
}

async function razorpayRequest(path: string, body?: unknown): Promise<Record<string, unknown>> {
  const keyId = razorpayKeyId();
  const secret = razorpayKeySecret();
  if (!razorpayConfigured()) throw new OrderError("Razorpay is not configured.", 503);
  let response: Response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString("base64")}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    console.error(error instanceof Error ? error.name : "RazorpayNetworkError");
    throw new OrderError("Razorpay could not be reached. The order stays unpaid.", 502);
  }
  const payload = (await response.json().catch(() => ({}))) as { error?: { description?: string } };
  if (!response.ok) {
    const description = payload.error?.description || "Razorpay could not start the payment.";
    throw new OrderError(description, response.status >= 500 ? 502 : 400);
  }
  return payload as Record<string, unknown>;
}

export async function createRazorpayOrder(input: { amountPaise: number; receipt: string; orderNumber: string }): Promise<string> {
  if (!Number.isInteger(input.amountPaise) || input.amountPaise < 100) {
    throw new OrderError("Razorpay can collect this order only when the total is at least ₹1.");
  }
  const created = await razorpayRequest("/orders", {
    amount: input.amountPaise,
    currency: "INR",
    receipt: input.receipt.slice(0, 40),
    payment_capture: 1,
    notes: { orderNumber: input.orderNumber },
  });
  const id = typeof created.id === "string" ? created.id : "";
  if (!id.startsWith("order_")) throw new OrderError("Razorpay did not return an order.", 502);
  return id;
}

export async function fetchRazorpayPayment(paymentId: string): Promise<{ orderId: string; amount: number; currency: string; status: string }> {
  const payment = await razorpayRequest(`/payments/${encodeURIComponent(paymentId)}`);
  return {
    orderId: typeof payment.order_id === "string" ? payment.order_id : "",
    amount: typeof payment.amount === "number" ? payment.amount : Number(payment.amount || 0),
    currency: typeof payment.currency === "string" ? payment.currency : "",
    status: typeof payment.status === "string" ? payment.status : "",
  };
}

export function signatureMatches(orderId: string, paymentId: string, signature: string): boolean {
  return verifyRazorpaySignature(razorpayKeySecret(), orderId, paymentId, signature);
}
