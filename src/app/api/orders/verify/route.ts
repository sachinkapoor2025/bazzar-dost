import { NextResponse } from "next/server";
import { z } from "zod";
import { markCartsOrdered } from "@/lib/admin-records";
import { errorResponse } from "@/lib/http";
import { markRazorpayPaid, readPayableOrder } from "@/lib/order-payment";
import { OrderError } from "@/lib/place-order";
import { rupeesToPaise } from "@/lib/razorpay-config";
import { fetchRazorpayPayment, signatureMatches } from "@/lib/razorpay";

const verifySchema = z.object({
  orderNumber: z.string().trim().min(4).max(40),
  accessToken: z.string().trim().min(16).max(80),
  razorpayOrderId: z.string().trim().startsWith("order_"),
  razorpayPaymentId: z.string().trim().startsWith("pay_"),
  razorpaySignature: z.string().trim().min(16).max(256),
});

export async function POST(request: Request) {
  try {
    const body = verifySchema.parse(await request.json());
    const order = await readPayableOrder(body.orderNumber);
    if (!order || order.accessToken !== body.accessToken) throw new OrderError("Order not found.", 404);
    if (order.paymentStatus === "paid" && order.razorpayPaymentId === body.razorpayPaymentId) {
      return NextResponse.json({ ok: true, orderNumber: order.orderNumber, accessToken: order.accessToken });
    }
    if (order.razorpayOrderId !== body.razorpayOrderId) throw new OrderError("This payment does not match the order.", 400);
    if (!signatureMatches(body.razorpayOrderId, body.razorpayPaymentId, body.razorpaySignature)) {
      throw new OrderError("The payment could not be verified.", 400);
    }
    const payment = await fetchRazorpayPayment(body.razorpayPaymentId);
    const accepted = payment.status === "captured" || payment.status === "authorized";
    if (!accepted || payment.orderId !== body.razorpayOrderId || payment.currency !== "INR" || payment.amount !== rupeesToPaise(order.total)) {
      throw new OrderError("The payment does not match the order total.", 400);
    }
    await markRazorpayPaid(order.orderNumber, body.razorpayPaymentId);
    try {
      await markCartsOrdered(order.email);
    } catch (error) {
      console.error(error);
    }
    return NextResponse.json({ ok: true, orderNumber: order.orderNumber, accessToken: order.accessToken });
  } catch (error) {
    return errorResponse(error);
  }
}
