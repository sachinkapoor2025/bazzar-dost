"use client";

import { useMemo, useState } from "react";
import { useCart } from "@/components/cart-provider";
import { useWishlist } from "@/components/wishlist-provider";
import { Heart } from "@/components/product-card";
import { Price } from "@/components/price";
import { buttonClass, fieldClass, labelClass } from "@/components/ui";
import { COURIER_OPTIONS, MAX_LINE_QTY, sellingPrice, showCompareAt, type CourierId } from "@/lib/commerce";
import { formatINR } from "@/lib/format";
import { upgradesForWeight } from "@/lib/shipping-rates";
import type { VariantData } from "@/lib/types";

type PurchaseProduct = {
  id: string;
  slug: string;
  name: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  sku: string;
  image: string;
  weightG?: number;
  upgrades?: Partial<Record<CourierId, number>> | null;
  variants: VariantData[];
};

export function PurchasePanel({ product }: { product: PurchaseProduct }) {
  const cart = useCart();
  const wishlist = useWishlist();
  const options = [...product.variants].sort(
    (a, b) => sellingPrice(product.price, a.price) - sellingPrice(product.price, b.price),
  );
  const initial = options.find((variant) => variant.stock > 0)?.id || options[0]?.id || "";
  const [variantId, setVariantId] = useState(initial);
  const [qty, setQty] = useState(1);
  const variant = product.variants.find((item) => item.id === variantId) || null;
  const unit = variant ? sellingPrice(product.price, variant.price) : product.price;
  const compare = showCompareAt(unit, product.price, product.compareAtPrice);
  const stock = variant ? variant.stock : product.stock;
  const weightG = variant?.weightG || (product.variants.length === 0 ? product.weightG : 0) || 0;
  const courierUpgrades = weightG > 0 ? upgradesForWeight(weightG) : product.upgrades;
  const sku = variant?.sku || product.sku;
  const saved = wishlist.ids.includes(product.id);
  const maxQty = Math.min(stock, MAX_LINE_QTY);

  const line = useMemo(
    () => ({
      productId: product.id,
      variantId: variant?.id || null,
      slug: product.slug,
      name: product.name,
      variantName: variant?.name || null,
      unitPrice: unit,
      image: variant?.image || product.image,
      sku,
      maxQty,
    }),
    [maxQty, product, sku, unit, variant],
  );

  return (
    <div className="rounded-3xl border border-cream-300 bg-white p-4">
      <Price price={unit} compareAt={compare} basePrice={unit} />
      <p className="mt-3 text-sm text-muted">SKU {sku}</p>
      <p className="mt-1 text-sm font-semibold">{stock > 0 ? `${stock} in stock` : "Out of stock"}</p>
      {product.variants.length > 0 ? (
        <fieldset className="mt-4">
          <legend className={labelClass}>Option</legend>
          <div className="flex flex-wrap gap-2">
            {options.map((item) => (
              <label key={item.id} className={`min-h-11 cursor-pointer rounded-full border px-3 py-2 text-sm ${item.id === variantId ? "border-forest-800 bg-forest-800 text-cream-50" : "border-cream-300"}`}>
                <input className="sr-only" type="radio" name="variant" value={item.id} checked={item.id === variantId} onChange={() => { setVariantId(item.id); setQty(1); }} />
                {item.name}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <div className="mt-4">
        <label className={labelClass} htmlFor="qty">Quantity</label>
        <input id="qty" className={`${fieldClass} max-w-28`} type="number" min={1} max={Math.max(1, maxQty)} value={qty} disabled={stock < 1} onChange={(event) => setQty(Math.min(Math.max(1, Number(event.target.value) || 1), Math.max(1, maxQty)))} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <button type="button" className={buttonClass("primary", "w-full sm:w-auto")} disabled={stock < 1} onClick={() => cart.add({ ...line, qty })}>Add to cart</button>
        <button type="button" className={buttonClass("gold", "w-full sm:w-auto")} disabled={stock < 1} onClick={() => cart.buyNow({ ...line, qty })}>Buy now</button>
        <button type="button" className={buttonClass("outline", "col-span-2 w-full sm:w-auto")} aria-pressed={saved} aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`} onClick={() => wishlist.toggle(product.id)}>
          <Heart filled={saved} />
          {saved ? "Saved" : "Wishlist"}
        </button>
      </div>
      <ul className="mt-4 grid gap-1 text-sm leading-6 text-muted">
        {COURIER_OPTIONS.map((option) => {
          const extra = option.id === "xb-surface" ? 0 : courierUpgrades?.[option.id] ?? 0;
          return <li key={option.id}>{option.name}: {option.id === "xb-surface" ? "Included" : `Additional ${formatINR(extra)}`} — {option.detail}</li>;
        })}
      </ul>
      {weightG > 0 ? <p className="mt-2 text-sm leading-6 text-muted">This option weighs {weightG} g. Courier upgrades use that weight plus a 50 g packing allowance, in started 500 g slabs.</p> : null}
    </div>
  );
}
