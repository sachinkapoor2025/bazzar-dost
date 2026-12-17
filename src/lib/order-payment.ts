import "server-only";
import { databaseConfigured, prisma } from "@/lib/db";
import { listLocalOrders, saveLocalOrders, type StoredOrder } from "@/lib/local-orders";
import { ensureOrderColumns } from "@/lib/order-columns";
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
  try {
    await ensureOrderColumns();
    const order = await prisma.order.findUnique({ where: { orderNumber } });
    if (order) {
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
  } catch (error) {
    console.error(error);
  }
  const stored = listLocalOrders().find((item) => item.orderNumber === orderNumber);
  return stored ? fromStored(stored) : null;
}

function saveLocalRazorpayOrderId(orderNumber: string, razorpayOrderId: string): void {
  const orders = listLocalOrders();
  const order = orders.find((item) => item.orderNumber === orderNumber);
  if (!order) throw new OrderError("Order not found.", 404);
  if (order.paymentStatus === "paid") return;
  order.razorpayOrderId = razorpayOrderId;
  order.paymentMethod = "razorpay";
  order.updatedAt = new Date().toISOString();
  if (!saveLocalOrders(orders)) throw new OrderError("The order cannot be saved right now.", 503);
}

function markLocalRazorpayPaid(orderNumber: string, paymentId: string): void {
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
}

export async function saveRazorpayOrderId(orderNumber: string, razorpayOrderId: string): Promise<void> {
  if (!databaseConfigured()) {
    saveLocalRazorpayOrderId(orderNumber, razorpayOrderId);
    return;
  }
  try {
    await ensureOrderColumns();
    const existing = await prisma.order.findUnique({ where: { orderNumber } });
    if (!existing) {
      saveLocalRazorpayOrderId(orderNumber, razorpayOrderId);
      return;
    }
    if (existing.paymentStatus === "paid") return;
    await prisma.order.update({
      where: { orderNumber },
      data: { razorpayOrderId, paymentMethod: "razorpay" },
    });
  } catch (error) {
    if (error instanceof OrderError) throw error;
    console.error(error);
    saveLocalRazorpayOrderId(orderNumber, razorpayOrderId);
  }
}

export async function markRazorpayPaid(orderNumber: string, paymentId: string): Promise<void> {
  if (!databaseConfigured()) {
    markLocalRazorpayPaid(orderNumber, paymentId);
    return;
  }
  try {
    await ensureOrderColumns();
    const existing = await prisma.order.findUnique({ where: { orderNumber } });
    if (!existing) {
      markLocalRazorpayPaid(orderNumber, paymentId);
      return;
    }
    const duplicate = await prisma.order.findFirst({ where: { razorpayPaymentId: paymentId, NOT: { orderNumber } } });
    if (duplicate) throw new OrderError("That payment is already recorded.", 409);
    if (existing.paymentStatus === "paid" && existing.razorpayPaymentId === paymentId) return;
    if (existing.paymentStatus === "paid") throw new OrderError("This order is already paid.", 409);
    await prisma.order.update({
      where: { orderNumber },
      data: { paymentStatus: "paid", paymentMethod: "razorpay", razorpayPaymentId: paymentId },
    });
  } catch (error) {
    if (error instanceof OrderError) throw error;
    console.error(error);
    markLocalRazorpayPaid(orderNumber, paymentId);
  }
}
