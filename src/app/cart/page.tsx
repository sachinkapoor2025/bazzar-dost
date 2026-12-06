import type { Metadata } from "next";
import { CartView } from "@/components/cart-view";
import { Container } from "@/components/ui";

export const metadata: Metadata = {
  title: "Cart",
  description: "Review the BazaarDost products in your cart before cash-on-delivery checkout.",
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return (
    <Container className="py-6">
      <h1 className="font-display text-4xl text-forest-900">Cart</h1>
      <p className="mb-4 mt-2 max-w-3xl text-base leading-7 text-muted">Items you can order now. Prices are checked again at checkout. XpressBees Surface shipping is included in the product price, packing is added once, and the courier is chosen at checkout. Razorpay is the payment method, and the order stays unpaid until the payment is verified. Changing a quantity updates that line before you continue. A line that is out of stock stays visible and cannot be ordered.</p>
      <CartView />
    </Container>
  );
}
