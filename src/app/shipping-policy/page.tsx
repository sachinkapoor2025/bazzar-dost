import type { Metadata } from "next";
import Link from "next/link";
import { Info } from "@/components/info";
import { FREE_SHIPPING_ABOVE, PACKING_RUPEES } from "@/lib/commerce";
import { formatINR } from "@/lib/format";

export const metadata: Metadata = {
  title: "Shipping policy",
  description: `XpressBees Surface shipping is included in BazaarDost prices. Base shipping is free from ${formatINR(FREE_SHIPPING_ABOVE)}. Packing is ${formatINR(PACKING_RUPEES)} per order.`,
  alternates: { canonical: "/shipping-policy" },
};

export default function ShippingPage() {
  return (
    <Info title="Shipping policy" lede="This page matches the shipping rule used at checkout.">
      <h2 className="font-display text-2xl text-forest-900">The shipping charge</h2>
      <p>The same shipping rule applies to every product in the catalogue, including home and kitchen, beauty, electronics accessories, toys, bags, and the other departments.</p>
      <p>XpressBees Surface shipping is included in the product price, so checkout does not add that cost again. When the product total after discounts reaches {formatINR(FREE_SHIPPING_ABOVE)}, base shipping is free. Below that amount the included XpressBees Surface cost stays in the product price. Delhivery Surface, XpressBees Air, and Delhivery Air add only the difference from XpressBees Surface, and that difference is calculated per product. Packing is {formatINR(PACKING_RUPEES)} once per order and is shown on its own line.</p>
      <p>Prices shown on products exclude the packing charge. Checkout does not add a separate tax line.</p>
      <h2 className="font-display text-2xl text-forest-900">Delivery timing</h2>
      <p>Checkout offers XpressBees Surface as the default courier, with Delhivery Surface, XpressBees Air, and Delhivery Air as upgrades. The website does not promise a delivery date. After an order is placed, the store can add a tracking note on the order. Until that note exists, tracking shows that no courier note has been added. Open <Link href="/track" className="font-semibold underline">Track an order</Link> with the checkout email, or read <Link href="/returns" className="font-semibold underline">returns</Link> if something needs to be changed.</p>
      <p>An address is checked for a complete street, city, state, and 6-digit PIN code. It is not verified against a postal database.</p>
      <p>The cart shows packing and whether base shipping is included or free before you place the order. Changing the product total can move the order across the free-shipping line, and checkout recalculates the courier upgrade on the server. A PIN check on a product page confirms the code format. It does not book a courier or promise a day.</p>
    </Info>
  );
}
