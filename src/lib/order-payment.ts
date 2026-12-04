import "server-only";
import { databaseConfigured, prisma } from "@/lib/db";
import { listLocalOrders, saveLocalOrders, type StoredOrder } from "@/lib/local-orders";
import { OrderError } from "@/lib/place-order";

export type PayableOrder = {
  orderNumber: string;
  accessToken: string;
  email: string;
  total: number;
  paymentStatus: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
};

function fromStored(order: StoredOrder): PayableOrder {
  return {
    orderNumber: order.orderNumber,
    accessToken: order.accessToken,
    email: order.email,
    total: order.total,
    paymentStatus: order.paymentStatus,
    razorpayOrderId: order.razorpayOrderId || "",
    razorpayPaymentId: order.razorpayPaymentId || "",
  };
}

export async function readPayableOrder(orderNumber: string): Promise<PayableOrder | null> {
  if (!databaseConfigured()) {
    const order = listLocalOrders().find((item) => item.orderNumber === orderNumber);
    return order ? fromStored(order) : null;
  }
  const order = await prisma.order.findUnique({ where: { orderNumber } });
  if (!order) return null;
  return {
    orderNumber: order.orderNumber,
    accessToken: order.accessToken,
    email: order.email,
    total: order.total,
    paymentStatus: order.paymentStatus,
    razorpayOrderId: order.razorpayOrderId,
    razorpayPaymentId: order.razorpayPaymentId,
  };
}

export async function saveRazorpayOrderId(orderNumber: string, razorpayOrderId: string): Promise<void> {
  if (!databaseConfigured()) {
    const orders = listLocalOrders();
    const order = orders.find((item) => item.orderNumber === orderNumber);
    if (!order) throw new OrderError("Order not found.", 404);
    if (order.paymentStatus === "paid") return;
    order.razorpayOrderId = razorpayOrderId;
    order.paymentMethod = "razorpay";
    order.updatedAt = new Date().toISOString();
    if (!saveLocalOrders(orders)) throw new OrderError("The order cannot be saved right now.", 503);
    return;
  }
  await prisma.order.update({
    where: { orderNumber },
    data: { razorpayOrderId, paymentMethod: "razorpay" },
  });
}

export async function markRazorpayPaid(orderNumber: string, paymentId: string): Promise<void> {
  if (!databaseConfigured()) {
    const orders = listLocalOrders();
    const duplicate = orders.find((item) => item.razorpayPaymentId === paymentId && item.orderNumber !== orderNumber);
    if (duplicate) throw new OrderError("That payment is already recorded.", 409);
    const order = orders.find((item) => item.orderNumber === orderNumber);
    if (!order) throw new OrderError("Order not found.", 404);
    if (order.paymentStatus === "paid" && order.razorpayPaymentId === paymentId) return;
    if (order.paymentStatus === "paid") throw new OrderError("This order is already paid.", 409);
    order.paymentStatus = "paid";
    order.paymentMethod = "razorpay";
    order.razorpayPaymentId = paymentId;
    order.updatedAt = new Date().toISOString();
    if (!saveLocalOrders(orders)) throw new OrderError("The order cannot be saved right now.", 503);
    return;
  }
  const duplicate = await prisma.order.findFirst({ where: { razorpayPaymentId: paymentId, NOT: { orderNumber } } });
  if (duplicate) throw new OrderError("That payment is already recorded.", 409);
  const existing = await prisma.order.findUnique({ where: { orderNumber } });
  if (!existing) throw new OrderError("Order not found.", 404);
  if (existing.paymentStatus === "paid" && existing.razorpayPaymentId === paymentId) return;
  if (existing.paymentStatus === "paid") throw new OrderError("This order is already paid.", 409);
  await prisma.order.update({
    where: { orderNumber },
    data: { paymentStatus: "paid", paymentMethod: "razorpay", razorpayPaymentId: paymentId },
  });
}
