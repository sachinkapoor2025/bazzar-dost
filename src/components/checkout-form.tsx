"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/cart-provider";
import { trackStoreEvent } from "@/components/site-analytics";
import { usePreferences } from "@/components/preferences-provider";
import { buttonClass, fieldClass, labelClass } from "@/components/ui";
import { COURIER_OPTIONS, couponDiscount, courierUpgradeAmount, FREE_SHIPPING_ABOVE, orderTotal, PACKING_RUPEES, packingCharge, SHIPPING_FLAT_RUPEES, shippingFromRules, type CourierId } from "@/lib/commerce";
import { formatINR } from "@/lib/format";
import { INDIAN_STATES } from "@/lib/states";
import type { CartLine, PublicUser } from "@/lib/types";

type Address = {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  pincode: string;
};

type QuoteLine = CartLine & { available: boolean; message?: string; upgrades?: Partial<Record<CourierId, number>> };

export function CheckoutForm({
  mode,
  user,
  addresses,
}: {
  mode: "cart" | "now";
  user: PublicUser | null;
  addresses: Address[];
}) {
  const cart = useCart();
  const { ready: preferencesReady, location } = usePreferences();
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<{ type: string; value: number; minSubtotal: number } | null>(null);
  const [couponMessage, setCouponMessage] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [priced, setPriced] = useState(false);
  const [courier, setCourier] = useState<CourierId>("xb-surface");
  const [shipRules, setShipRules] = useState({ flat: SHIPPING_FLAT_RUPEES, freeAbove: FREE_SHIPPING_ABOVE, packing: PACKING_RUPEES });
  const [nudge, setNudge] = useState<{ title: string; message: string; href: string } | null>(null);
  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    line1: "",
    line2: "",
    city: "",
    state: "Delhi",
    pincode: "",
    notes: "",
  });

  useEffect(() => {
    if (!preferencesReady || !location) return;
    setForm((current) => ({
      ...current,
      city: current.city || location.city,
      pincode: current.pincode || location.pincode,
    }));
  }, [preferencesReady, location]);

  useEffect(() => {
    const source = mode === "now" ? readBuyNow() : cart.ready ? cart.lines : null;
    if (!source) return;
    if (source.length === 0) {
      setLines([]);
      setPriced(true);
      return;
    }
    fetch("/api/cart/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: source.map((line) => ({ productId: line.productId, variantId: line.variantId, qty: line.qty })) }),
    })
      .then((response) => response.json())
      .then((data: { lines?: QuoteLine[] }) => setLines(data.lines || []))
      .catch(() => setError("The cart could not be priced. Try again."))
      .finally(() => setPriced(true));
  }, [cart.lines, cart.ready, mode]);

  useEffect(() => {
    fetch("/api/shipping").then((response) => response.json()).then((data: { flat?: number; freeAbove?: number; packing?: number }) => {
      if (typeof data.flat === "number" && typeof data.freeAbove === "number") {
        setShipRules({ flat: data.flat, freeAbove: data.freeAbove, packing: typeof data.packing === "number" ? data.packing : PACKING_RUPEES });
      }
    }).catch(() => undefined);
    fetch("/api/nudges").then((response) => response.json()).then((data: { nudges?: Array<{ title: string; message: string; href: string }> }) => {
      setNudge(data.nudges?.[0] || null);
    }).catch(() => undefined);
  }, []);

  const payable = lines.filter((line) => line.available);
  const subtotal = payable.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
  const discount = couponDiscount(subtotal, coupon);
  const productPayable = Math.max(0, subtotal - discount);
  const baseShipping = shippingFromRules(productPayable, shipRules);
  const upgrade = courierUpgradeAmount(payable, courier);
  const packing = packingCharge(subtotal, shipRules.packing);
  const total = orderTotal(subtotal, discount, baseShipping + upgrade, packing);
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (checkoutTracked.current || payable.length === 0) return;
    checkoutTracked.current = true;
    trackStoreEvent("begin_checkout", { currency: "INR", value: total });
  }, [payable.length, total]);

  const cartKey = payable.map((line) => `${line.productId}:${line.qty}:${line.name}`).join("|");
  useEffect(() => {
    if (!form.email.includes("@") || payable.length === 0) return;
    const items = payable.map((line) => ({ productId: line.productId, name: line.name, qty: line.qty }));
    const handle = window.setTimeout(() => {
      void fetch("/api/cart/hold", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email, name: form.name, phone: form.phone, items }),
      }).catch(() => undefined);
    }, 1200);
    return () => window.clearTimeout(handle);
    // cartKey already describes the priced lines, so the timer is not reset on every render.
  }, [form.email, form.name, form.phone, cartKey]);

  function applyAddress(address: Address) {
    setForm((current) => ({
      ...current,
      name: address.fullName,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
    }));
  }

  async function applyCoupon() {
    setCoupon(null);
    setCouponMessage("");
    if (!couponCode.trim()) return;
    const response = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: couponCode, subtotal }),
    });
    const data = (await response.json()) as { error?: string; type?: string; value?: number; minSubtotal?: number };
    if (!response.ok || !data.type || data.value == null || data.minSubtotal == null) {
      setCouponMessage(data.error || "That coupon is not valid.");
      return;
    }
    setCoupon({ type: data.type, value: data.value, minSubtotal: data.minSubtotal });
    setCouponMessage("Coupon applied. The final amount is confirmed when the order is created.");
  }

  function finishPaid(orderNumber: string, accessToken: string) {
    if (mode === "now") {
      sessionStorage.removeItem("bazaardost.buynow");
      for (const line of payable) cart.remove(line.key);
    } else {
      cart.clear();
    }
    window.location.href = `/orders/${orderNumber}?token=${accessToken}`;
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || payable.length === 0) return;
    setPending(true);
    setError("");
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idempotencyKey: checkoutAttemptId(cartKey),
        ...form,
        couponCode,
        courier,
        items: payable.map((line) => ({ productId: line.productId, variantId: line.variantId, qty: line.qty })),
      }),
    });
    const data = (await response.json()) as {
      error?: string;
      orderNumber?: string;
      accessToken?: string;
      paid?: boolean;
      keyId?: string;
      razorpayOrderId?: string;
      amount?: number;
      currency?: string;
    };
    if (!response.ok || !data.orderNumber || !data.accessToken) {
      setError(data.error || "The order was not created.");
      setPending(false);
      return;
    }
    if (data.paid) {
      finishPaid(data.orderNumber, data.accessToken);
      return;
    }
    if (!data.keyId || !data.razorpayOrderId || !data.amount || !data.currency) {
      setError("Razorpay did not return a payment session. You can try again.");
      setPending(false);
      return;
    }
    const loaded = await loadRazorpay();
    if (!loaded || !window.Razorpay) {
      setError("Razorpay could not be opened. Check your connection and try again.");
      setPending(false);
      return;
    }
    const checkout = new window.Razorpay({
      key: data.keyId,
      amount: data.amount,
      currency: data.currency,
      name: "BazaarDost",
      description: `Order ${data.orderNumber}`,
      order_id: data.razorpayOrderId,
      prefill: { name: form.name, email: form.email, contact: form.phone },
      theme: { color: "#1B4332" },
      modal: {
        ondismiss: () => {
          setError("Payment was cancelled. You can try Razorpay again. This checkout will reuse the same order.");
          setPending(false);
        },
      },
      handler: async (payment: RazorpayPayment) => {
        const verified = await fetch("/api/orders/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            orderNumber: data.orderNumber,
            accessToken: data.accessToken,
            razorpayOrderId: payment.razorpay_order_id,
            razorpayPaymentId: payment.razorpay_payment_id,
            razorpaySignature: payment.razorpay_signature,
          }),
        });
        const result = (await verified.json()) as { error?: string };
        if (!verified.ok) {
          setError(result.error || "The payment could not be verified. You can try again.");
          setPending(false);
          return;
        }
        finishPaid(data.orderNumber || "", data.accessToken || "");
      },
    });
    checkout.on("payment.failed", () => {
      setError("Payment failed. You can try Razorpay again. The order stays unpaid until a payment is verified.");
      setPending(false);
    });
    checkout.open();
  }

  if (!priced && lines.length === 0) return <p>Checking prices…</p>;
  if (priced && payable.length === 0 && lines.length === 0) {
    return <p>There is nothing to check out. <Link href="/cart" className="underline">Return to the cart</Link></p>;
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="order-2 grid gap-3 lg:order-none">
        {nudge ? <p className="rounded-xl bg-forest-800 px-3 py-2 text-sm text-cream-50">{nudge.title}. {nudge.message} {nudge.href ? <a className="underline" href={nudge.href}>Details</a> : null}</p> : null}
        {addresses.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {addresses.map((address) => (
              <button type="button" key={address.id} className={buttonClass("outline")} onClick={() => applyAddress(address)}>{address.label}</button>
            ))}
          </div>
        ) : null}
        <label className={labelClass}>Full name<input className={fieldClass} required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label className={labelClass}>Email<input type="email" className={fieldClass} required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
        <label className={labelClass}>Mobile<input className={fieldClass} required value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
        <label className={labelClass}>Address<input className={fieldClass} required value={form.line1} onChange={(event) => setForm({ ...form, line1: event.target.value })} /></label>
        <label className={labelClass}>Address line 2, optional<input className={fieldClass} value={form.line2} onChange={(event) => setForm({ ...form, line2: event.target.value })} /></label>
        <label className={labelClass}>City<input className={fieldClass} required value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} /></label>
        <label className={labelClass}>State
          <select className={fieldClass} value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })}>
            {INDIAN_STATES.map((state) => <option key={state}>{state}</option>)}
          </select>
        </label>
        <label className={labelClass}>PIN code<input className={fieldClass} required value={form.pincode} onChange={(event) => setForm({ ...form, pincode: event.target.value })} /></label>
        <label className={labelClass}>Notes, optional<input className={fieldClass} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></label>
        <fieldset className="rounded-2xl border border-cream-300 p-3">
          <legend className="px-1 text-sm font-semibold">Courier</legend>
          <div className="grid gap-2">
            {COURIER_OPTIONS.map((option) => {
              const extra = option.id === "xb-surface" ? 0 : courierUpgradeAmount(payable, option.id);
              return (
                <label key={option.id} className="flex gap-2 text-sm leading-6">
                  <input type="radio" name="courier" value={option.id} checked={courier === option.id} onChange={() => setCourier(option.id)} />
                  <span>
                    <strong>{option.name}</strong> — {option.detail}. {option.id === "xb-surface" ? "Included in the product price." : `Additional ${formatINR(extra)}.`}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="rounded-2xl border border-cream-300 p-3">
          <legend className="px-1 text-sm font-semibold">Payment</legend>
          <label className="flex gap-2 text-sm leading-6">
            <input type="radio" name="payment" value="razorpay" checked readOnly />
            Razorpay. Cards, UPI, and netbanking open in the Razorpay window. The order is marked paid only after the server verifies the payment.
          </label>
        </fieldset>
      </div>
      <aside className="order-1 h-fit rounded-2xl border border-cream-300 bg-white p-4 lg:order-none">
        <h2 className="font-display text-2xl">Payable {formatINR(total)}</h2>
        <p className="mt-1 text-xs leading-5 text-muted">XpressBees Surface is included in the product price. Base shipping is free from {formatINR(shipRules.freeAbove)}. Packing is charged once for the order.</p>
        <ul className="mt-3 space-y-2 text-sm">
          {lines.map((line) => {
            const lineUpgrade = line.available && courier !== "xb-surface" ? (line.upgrades?.[courier] || 0) * line.qty : 0;
            return (
              <li key={line.key} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <span className="min-w-0 break-words">{line.name}{line.variantName ? ` — ${line.variantName}` : ""} × {line.qty}</span>
                <span className="shrink-0">{line.available ? formatINR(line.unitPrice * line.qty) : "Unavailable"}</span>
                {lineUpgrade > 0 ? <span className="block basis-full text-muted">Courier upgrade {formatINR(lineUpgrade)}</span> : null}
                {line.message ? <span className="block basis-full text-[#7F1D1D]">{line.message}</span> : null}
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex gap-2">
          <label className="sr-only" htmlFor="coupon">Coupon</label>
          <input id="coupon" value={couponCode} onChange={(event) => setCouponCode(event.target.value)} placeholder="Coupon code" className={`${fieldClass} min-w-0 flex-1`} />
          <button type="button" className={buttonClass("outline")} onClick={applyCoupon}>Apply</button>
        </div>
        {couponMessage ? <p className="mt-2 text-xs">{couponMessage}</p> : null}
        <dl className="mt-4 space-y-1 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatINR(subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Discount</dt><dd>{formatINR(discount)}</dd></div>
          <div className="flex justify-between"><dt>Packing</dt><dd>{formatINR(packing)}</dd></div>
          <div className="flex justify-between"><dt>Shipping</dt><dd>{baseShipping > 0 ? formatINR(baseShipping) : productPayable >= shipRules.freeAbove ? "Free" : "Included"}</dd></div>
          {upgrade > 0 ? <div className="flex justify-between"><dt>Courier upgrade</dt><dd>{formatINR(upgrade)}</dd></div> : null}
          <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{formatINR(total)}</dd></div>
        </dl>
        <p className="mt-2 text-xs leading-5 text-muted">The total is calculated on the server. Card details stay in Razorpay. If you close the window, you can pay again without creating a second order.</p>
        {error ? <p role="alert" className="mt-2 text-sm text-[#7F1D1D]">{error}</p> : null}
        <button className={`${buttonClass("primary")} mt-4 w-full`} disabled={pending || payable.length === 0}>{pending ? "Waiting for payment…" : "Pay with Razorpay"}</button>
      </aside>
    </form>
  );
}

type RazorpayPayment = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
type RazorpayCheckout = { open: () => void; on: (event: string, handler: () => void) => void };
type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; email: string; contact: string };
  theme: { color: string };
  modal: { ondismiss: () => void };
  handler: (payment: RazorpayPayment) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayCheckout;
  }
}

function checkoutAttemptId(cartKey: string): string {
  const storageKey = "bazaardost.checkout-attempt";
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) || "null") as { cartKey?: string; id?: string } | null;
    if (saved?.cartKey === cartKey && typeof saved.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(saved.id)) {
      return saved.id;
    }
  } catch {
    // A broken stored attempt is replaced below.
  }
  const id = crypto.randomUUID();
  try {
    sessionStorage.setItem(storageKey, JSON.stringify({ cartKey, id }));
  } catch {
    // The attempt still prevents a second submit in this page view.
  }
  return id;
}

function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function readBuyNow(): CartLine[] {
  try {
    const parsed = JSON.parse(sessionStorage.getItem("bazaardost.buynow") || "[]") as CartLine[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
