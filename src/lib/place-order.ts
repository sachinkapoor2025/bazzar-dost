import "server-only";
import crypto from "node:crypto";
import { couponDiscount, orderTotal, packingCharge, shippingFromRules, MAX_LINE_QTY, type CourierId } from "@/lib/commerce";
import { packingRupees, upgradesForSlug } from "@/lib/checkout-pricing";
import { upgradesForWeight } from "@/lib/shipping-rates";
import { loadShippingPricing } from "@/lib/shipping-settings";
import { prisma, databaseConfigured } from "@/lib/db";
import { ensureOrderColumns } from "@/lib/order-columns";
import { findLocalCoupon } from "@/lib/local-coupons";
import { changeLocalStock, findLocalProduct } from "@/lib/local-catalogue";
import { checkoutErrorLog } from "@/lib/checkout-error";
import { listLocalOrders, newOrderId, saveLocalOrders, type StoredOrder } from "@/lib/local-orders";

export class OrderError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "OrderError";
    this.status = status;
  }
}

type ItemInput = { productId: string; variantId?: string | null; qty: number };

type PlaceInput = {
  idempotencyKey: string;
  userId: string | null;
  name: string;
  email: string;
  phone: string;
  notes: string;
  couponCode: string;
  courier: CourierId;
  address: { line1: string; line2: string; city: string; state: string; pincode: string };
  items: ItemInput[];
};

function orderNumber(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(8);
  let value = "BD-";
  for (const byte of bytes) value += alphabet[byte % alphabet.length];
  return value;
}

function lineUpgrade(weightG: number | undefined, slug: string, courier: CourierId): number {
  if (courier === "xb-surface") return 0;
  if (weightG && weightG > 0) return upgradesForWeight(weightG)[courier];
  return upgradesForSlug(slug)[courier];
}

function checkoutCharges(
  upgrade: number,
  subtotal: number,
  discount: number,
  pricing: { flat: number; freeAbove: number },
) {
  const packing = packingCharge(subtotal, packingRupees());
  const base = shippingFromRules(Math.max(0, subtotal - discount), pricing);
  const shipping = base + Math.max(0, upgrade);
  return { packing, shipping, total: orderTotal(subtotal, discount, shipping, packing) };
}

function asOrderError(error: unknown): OrderError | null {
  let current: unknown = error;
  for (let depth = 0; depth < 6 && current; depth += 1) {
    if (current instanceof OrderError) return current;
    if (typeof current === "object" && current && "cause" in current) {
      current = (current as { cause?: unknown }).cause;
      continue;
    }
    break;
  }
  return null;
}

function placeLocalOrder(input: PlaceInput, pricing: { flat: number; freeAbove: number }): StoredOrder {
  const orders = listLocalOrders();
  const existing = orders.find((order) => order.idempotencyKey === input.idempotencyKey);
  if (existing) {
    if (existing.email !== input.email.toLowerCase()) throw new OrderError("This checkout was already used.", 409);
    return existing;
  }

  const code = input.couponCode.trim().toUpperCase();
  const coupon = code ? findLocalCoupon(code) : null;
  if (code && !coupon) throw new OrderError("That coupon is not valid.");

  const reserved: Array<{ productId: string; variantId: string | null; qty: number }> = [];
  const lines: StoredOrder["items"] = [];
  let subtotal = 0;
  let upgrade = 0;
  try {
    for (const item of input.items) {
      if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > MAX_LINE_QTY) {
        throw new OrderError("Check the quantities in your cart.");
      }
      const product = findLocalProduct(item.productId);
      if (!product || !product.isActive) throw new OrderError("A product in your cart is no longer available.");
      let unitPrice = product.price;
      let sku = product.sku;
      let name = product.name;
      let variantId: string | null = null;
      if (product.variants.length > 0) {
        const variant = product.variants.find((entry) => entry.id === item.variantId);
        if (!variant) throw new OrderError(`Choose an option for ${product.name}.`);
        if (!changeLocalStock(product.id, variant.id, -item.qty)) {
          throw new OrderError(`${product.name} (${variant.name}) does not have enough stock.`);
        }
        reserved.push({ productId: product.id, variantId: variant.id, qty: item.qty });
        unitPrice = variant.price ?? product.price;
        sku = variant.sku;
        name = `${product.name} — ${variant.name}`;
        variantId = variant.id;
        upgrade += lineUpgrade(variant.weightG, product.slug, input.courier) * item.qty;
      } else {
        if (item.variantId) throw new OrderError(`That option is not available for ${product.name}.`);
        if (!changeLocalStock(product.id, null, -item.qty)) throw new OrderError(`${product.name} does not have enough stock.`);
        reserved.push({ productId: product.id, variantId: null, qty: item.qty });
        upgrade += lineUpgrade(product.weightG, product.slug, input.courier) * item.qty;
      }
      subtotal += unitPrice * item.qty;
      lines.push({
        id: newOrderId(),
        productId: product.id,
        variantId,
        name,
        sku,
        unitPrice,
        qty: item.qty,
        image: product.images[0]?.url || "",
      });
    }

    const discount = coupon ? couponDiscount(subtotal, coupon) : 0;
    if (coupon && discount <= 0) throw new OrderError(`That coupon needs a subtotal of at least ₹${coupon.minSubtotal}.`);
    const charges = checkoutCharges(upgrade, subtotal, discount, pricing);
    const now = new Date().toISOString();
    const order: StoredOrder = {
      id: newOrderId(),
      orderNumber: orderNumber(),
      accessToken: crypto.randomBytes(24).toString("hex"),
      idempotencyKey: input.idempotencyKey,
      userId: input.userId,
      email: input.email.toLowerCase(),
      name: input.name,
      phone: input.phone,
      status: "placed",
      paymentMethod: "razorpay",
      paymentStatus: "unpaid",
      razorpayOrderId: "",
      razorpayPaymentId: "",
      subtotal,
      discount,
      shipping: charges.shipping,
      packing: charges.packing,
      courier: input.courier,
      total: charges.total,
      couponCode: coupon ? coupon.code : "",
      addressLine1: input.address.line1,
      addressLine2: input.address.line2,
      city: input.address.city,
      state: input.address.state,
      pincode: input.address.pincode,
      notes: input.notes,
      trackingNote: "",
      createdAt: now,
      updatedAt: now,
      items: lines,
    };
    if (!saveLocalOrders([order, ...orders])) throw new OrderError("The order cannot be saved right now.", 503);
    return order;
  } catch (error) {
    for (const line of reserved) changeLocalStock(line.productId, line.variantId, line.qty);
    throw error;
  }
}

export async function placeOrder(input: PlaceInput) {
  const pricing = await loadShippingPricing();
  if (!databaseConfigured()) return placeLocalOrder(input, pricing);
  let existing: Awaited<ReturnType<typeof prisma.order.findUnique<{ where: { idempotencyKey: string }; include: { items: true } }>>> = null;
  try {
    await ensureOrderColumns();
    existing = await prisma.order.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
      include: { items: true },
    });
  } catch (error) {
    console.error(checkoutErrorLog("placeOrder.database", error));
    return placeLocalOrder(input, pricing);
  }
  if (existing) {
    if (existing.email.toLowerCase() !== input.email.toLowerCase()) {
      throw new OrderError("This checkout was already used.", 409);
    }
    return existing;
  }

  const code = input.couponCode.trim().toUpperCase();
  let coupon: { code: string; type: string; value: number; minSubtotal: number } | null = null;
  if (code) {
    try {
      coupon = await prisma.coupon.findFirst({
        where: { code, active: true, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      });
    } catch (error) {
      console.error(checkoutErrorLog("placeOrder.coupon", error));
      const local = findLocalCoupon(code);
      coupon = local ? { code: local.code, type: local.type, value: local.value, minSubtotal: local.minSubtotal } : null;
    }
  }
  if (code && !coupon) throw new OrderError("That coupon is not valid.");

  const lines: Array<{
    productId: string | null;
    variantId: string | null;
    name: string;
    sku: string;
    unitPrice: number;
    qty: number;
    image: string;
  }> = [];
  const stockCuts: Array<{ kind: "product" | "variant"; id: string; label: string; qty: number }> = [];
  const localCuts: Array<{ productId: string; variantId: string | null; qty: number }> = [];
  let subtotal = 0;
  let upgrade = 0;

  for (const item of input.items) {
    if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > MAX_LINE_QTY) {
      throw new OrderError("Check the quantities in your cart.");
    }
    const product = await prisma.product.findUnique({
      where: { id: item.productId },
      include: { images: { orderBy: { sortOrder: "asc" }, take: 1 }, variants: true },
    }).catch((error: unknown) => {
      console.error(error);
      return null;
    });
    if (!product || !product.isActive) {
      const local = findLocalProduct(item.productId);
      if (!local || !local.isActive) throw new OrderError("A product in your cart is no longer available.");
      let unitPrice = local.price;
      let sku = local.sku;
      let name = local.name;
      let lineUpgradeRupees = lineUpgrade(local.weightG, local.slug, input.courier);
      if (local.variants.length > 0) {
        const variant = local.variants.find((entry) => entry.id === item.variantId);
        if (!variant) throw new OrderError(`Choose an option for ${local.name}.`);
        const available = variant.stock >= item.qty;
        if (!available) throw new OrderError(`${local.name} (${variant.name}) does not have enough stock.`);
        localCuts.push({ productId: local.id, variantId: variant.id, qty: item.qty });
        unitPrice = variant.price ?? local.price;
        sku = variant.sku;
        name = `${local.name} — ${variant.name}`;
        lineUpgradeRupees = lineUpgrade(variant.weightG, local.slug, input.courier);
      } else {
        if (item.variantId) throw new OrderError(`That option is not available for ${local.name}.`);
        if (local.stock < item.qty) throw new OrderError(`${local.name} does not have enough stock.`);
        localCuts.push({ productId: local.id, variantId: null, qty: item.qty });
      }
      subtotal += unitPrice * item.qty;
      upgrade += lineUpgradeRupees * item.qty;
      lines.push({
        productId: null,
        variantId: null,
        name,
        sku,
        unitPrice,
        qty: item.qty,
        image: local.images[0]?.url || "",
      });
      continue;
    }

    let unitPrice = product.price;
    let sku = product.sku;
    let name = product.name;
    let variantId: string | null = null;
    if (product.variants.length > 0) {
      const variant = product.variants.find((entry) => entry.id === item.variantId);
      if (!variant) throw new OrderError(`Choose an option for ${product.name}.`);
      stockCuts.push({ kind: "variant", id: variant.id, label: `${product.name} (${variant.name})`, qty: item.qty });
      unitPrice = variant.price ?? product.price;
      sku = variant.sku;
      name = `${product.name} — ${variant.name}`;
      variantId = variant.id;
    } else {
      if (item.variantId) throw new OrderError(`That option is not available for ${product.name}.`);
      stockCuts.push({ kind: "product", id: product.id, label: product.name, qty: item.qty });
    }
    subtotal += unitPrice * item.qty;
    upgrade += lineUpgrade(undefined, product.slug, input.courier) * item.qty;
    lines.push({
      productId: product.id,
      variantId,
      name,
      sku,
      unitPrice,
      qty: item.qty,
      image: product.images[0]?.url || "",
    });
  }

  const discount = coupon ? couponDiscount(subtotal, coupon) : 0;
  if (coupon && discount <= 0) {
    throw new OrderError(`That coupon needs a subtotal of at least ₹${coupon.minSubtotal}.`);
  }
  const charges = checkoutCharges(upgrade, subtotal, discount, pricing);

  try {
    const order = await prisma.$transaction(async (tx) => {
      const duplicate = await tx.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { items: true },
      });
      if (duplicate) return duplicate;
      for (const cut of stockCuts) {
        const updated = cut.kind === "variant"
          ? await tx.variant.updateMany({ where: { id: cut.id, stock: { gte: cut.qty } }, data: { stock: { decrement: cut.qty } } })
          : await tx.product.updateMany({ where: { id: cut.id, stock: { gte: cut.qty } }, data: { stock: { decrement: cut.qty } } });
        if (updated.count !== 1) throw new OrderError(`${cut.label} does not have enough stock.`);
      }
      return tx.order.create({
        data: {
          orderNumber: orderNumber(),
          accessToken: crypto.randomBytes(24).toString("hex"),
          idempotencyKey: input.idempotencyKey,
          userId: input.userId,
          email: input.email.toLowerCase(),
          name: input.name,
          phone: input.phone,
          subtotal,
          discount,
          shipping: charges.shipping,
          packing: charges.packing,
          courier: input.courier,
          total: charges.total,
          couponCode: coupon ? coupon.code : "",
          paymentMethod: "razorpay",
          paymentStatus: "unpaid",
          razorpayOrderId: "",
          razorpayPaymentId: "",
          status: "placed",
          addressLine1: input.address.line1,
          addressLine2: input.address.line2,
          city: input.address.city,
          state: input.address.state,
          pincode: input.address.pincode,
          notes: input.notes,
          items: { create: lines },
        },
        include: { items: true },
      });
    });
    for (const cut of localCuts) changeLocalStock(cut.productId, cut.variantId, -cut.qty);
    return order;
  } catch (error) {
    const orderError = asOrderError(error);
    if (orderError) throw orderError;
    try {
      const again = await prisma.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        include: { items: true },
      });
      if (again) return again;
    } catch (lookupError) {
      console.error(checkoutErrorLog("placeOrder.lookup", lookupError));
    }
    console.error(checkoutErrorLog("placeOrder.create", error));
    return placeLocalOrder(input, pricing);
  }
}
