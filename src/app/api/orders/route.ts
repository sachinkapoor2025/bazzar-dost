import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { errorResponse } from "@/lib/http";
import { readPayableOrder, saveRazorpayOrderId } from "@/lib/order-payment";
import { placeOrder } from "@/lib/place-order";
import { createRazorpayOrder, razorpayConfigured, razorpayKeyId } from "@/lib/razorpay";
import { checkoutSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    if (!razorpayConfigured()) {
      return NextResponse.json({ error: "Razorpay is not configured yet. Add the test key id and key secret on the server." }, { status: 503 });
    }
    const user = await getCurrentUser();
    const body = checkoutSchema.parse(await request.json());
    const order = await placeOrder({
      idempotencyKey: body.idempotencyKey,
      userId: user?.id || null,
      name: body.name,
      email: body.email,
      phone: body.phone,
      notes: body.notes,
      couponCode: body.couponCode,
      address: { line1: body.line1, line2: body.line2, city: body.city, state: body.state, pincode: body.pincode },
      items: body.items.map((item) => ({ productId: item.productId, variantId: item.variantId, qty: item.qty })),
    });
    const payable = await readPayableOrder(order.orderNumber);
    if (!payable || payable.accessToken !== order.accessToken) {
      return NextResponse.json({ error: "The order could not be prepared for payment." }, { status: 500 });
    }
    if (payable.paymentStatus === "paid") {
      return NextResponse.json({ orderNumber: payable.orderNumber, accessToken: payable.accessToken, paid: true });
    }
    let razorpayOrderId = payable.razorpayOrderId;
    if (!razorpayOrderId) {
      razorpayOrderId = await createRazorpayOrder({
        amountPaise: payable.total * 100,
        receipt: payable.orderNumber,
        orderNumber: payable.orderNumber,
      });
      await saveRazorpayOrderId(payable.orderNumber, razorpayOrderId);
    }
    return NextResponse.json({
      orderNumber: payable.orderNumber,
      accessToken: payable.accessToken,
      paid: false,
      keyId: razorpayKeyId(),
      razorpayOrderId,
      amount: payable.total * 100,
      currency: "INR",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
