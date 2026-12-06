import { ShippingSettingsForm } from "@/components/shipping-settings-form";
import { CourierRatesForm } from "@/components/courier-rates-form";
import { loadShippingSettings } from "@/lib/shipping-settings";
import { shippingRateCard } from "@/lib/shipping-rates";
import christmasReview from "@/data/christmas-review.json";
import { COURIER_OPTIONS } from "@/lib/commerce";

export default async function ShippingPage() {
  const settings = await loadShippingSettings();
  return (
    <div>
      <h1 className="font-display text-4xl">Shipping</h1>
      <p className="mb-4 mt-2 max-w-3xl text-sm leading-6 text-muted">XpressBees Surface shipping is already included in the product price, so the extra base shipping amount stays at 0. Orders of ₹999 or more qualify for free base shipping. Faster couriers still add their own upgrade. Packing is a separate charge, once per order.</p>
      <ShippingSettingsForm initial={settings} />
      <section className="mt-8">
        <h2 className="font-display text-2xl">Christmas courier rate card</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">Christmas products use these started {shippingRateCard.slabGrams} g slab rates. The product weight plus {shippingRateCard.packingAllowanceGrams} g packing allowance decides the slab count. XpressBees Surface is already in the selling price. Choosing another courier adds only the difference. This does not change the saved rates on the existing catalogue.</p>
        <ul className="mt-3 grid gap-1 text-sm">
          {COURIER_OPTIONS.map((courier) => (
            <li key={courier.id}>{courier.name}: ₹{shippingRateCard.ratesPerSlab[courier.id].toFixed(2)} per started {shippingRateCard.slabGrams} g slab{courier.id === "xb-surface" ? " (included in the product price)" : ""}</li>
          ))}
        </ul>
      </section>
      <section className="mt-8">
        <h2 className="font-display text-2xl">Christmas products pending review</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{christmasReview.note} {christmasReview.items.length} rows are unpublished.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead>
              <tr className="border-b border-cream-300">
                <th className="py-2 pr-3">Product</th>
                <th className="py-2 pr-3">Option</th>
                <th className="py-2 pr-3">SKU</th>
                <th className="py-2">Reason</th>
              </tr>
            </thead>
            <tbody>
              {christmasReview.items.map((item, index) => (
                <tr key={`${item.handle}-${item.sourceRow}-${index}`} className="border-b border-cream-200">
                  <td className="py-2 pr-3">{item.title}</td>
                  <td className="py-2 pr-3">{item.option || "—"}</td>
                  <td className="py-2 pr-3">{item.sku || "—"}</td>
                  <td className="py-2">{item.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <CourierRatesForm />
    </div>
  );
}
