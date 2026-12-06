import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout-form";
import { Container } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { readDatabase } from "@/lib/db";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const addresses = user
    ? await readDatabase([], (client) => client.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { id: "asc" }] }))
    : [];
  return (
    <Container className="py-6">
      <h1 className="mb-2 font-display text-3xl leading-tight text-forest-900 sm:text-4xl">Checkout</h1>
      <p className="mb-4 max-w-3xl text-base leading-7 text-muted">{user ? `Signed in as ${user.email}. Saved addresses for this account can be used below.` : "You can check out as a guest, or sign in to use saved addresses."} The cart total is checked again here. Packing is added once, the courier choice can add an upgrade, and payment opens in Razorpay. The form needs a full name, mobile number, street, city, state, and a 6-digit PIN code. Placing the order once reserves the available stock.</p>
      <CheckoutForm mode={params.mode === "now" ? "now" : "cart"} user={user} addresses={addresses} />
    </Container>
  );
}
