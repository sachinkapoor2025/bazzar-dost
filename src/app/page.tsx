import type { Metadata } from "next";
import Link from "next/link";
import { DailyDeals } from "@/components/daily-deals";
import { HomeCollections } from "@/components/home-collections";
import { NewsletterForm } from "@/components/newsletter-form";
import { SampleReviews } from "@/components/sample-reviews";
import { JsonLd } from "@/components/json-ld";
import { ProductGrid } from "@/components/product-card";
import { Container, SectionTitle, buttonClass } from "@/components/ui";
import { FREE_SHIPPING_ABOVE, PACKING_RUPEES } from "@/lib/commerce";
import { getHomeBestSelling, getHomeData } from "@/lib/catalog";
import { formatINR } from "@/lib/format";
import { absoluteUrl, site } from "@/lib/site";
import type { ProductCardData } from "@/lib/types";

export const dynamic = "force-dynamic";

function ViewAll({ href }: { href: string }) {
  return (
    <Link href={href} className={`${buttonClass("outline")} whitespace-nowrap px-3`}>
      View all
    </Link>
  );
}

export const metadata: Metadata = {
  title: `${site.name} — ${site.tagline}`,
  description: site.description,
  alternates: { canonical: "/" },
};

function unused(pools: ProductCardData[][], taken: Set<string>, limit = 5) {
  const picked: ProductCardData[] = [];
  for (const pool of pools) {
    for (const product of pool) {
      if (!product.inStock || taken.has(product.id) || picked.some((item) => item.id === product.id)) continue;
      picked.push(product);
      if (picked.length >= limit) return picked;
    }
  }
  return picked;
}

export default async function HomePage() {
  const [data, bestSelling] = await Promise.all([getHomeData(), getHomeBestSelling()]);
  const sellerRow = data.bestSellersRanked ? data.bestSellers : bestSelling;
  const sellerIds = new Set(sellerRow.map((product) => product.id));
  const trending = data.trending.filter((product) => !sellerIds.has(product.id));
  const shown = new Set([...trending, ...data.featured, ...sellerRow].map((product) => product.id));
  const deals = data.deals.filter((product) => product.inStock && !shown.has(product.id));
  for (const product of deals) shown.add(product.id);
  const recommended = unused(
    [data.arrivals, data.searched, data.budget.under199, data.budget.from200to499, data.budget.from500to999],
    shown,
  );
  const offer = data.coupons[0];

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              name: site.name,
              url: site.url,
              slogan: site.tagline,
              logo: {
                "@type": "ImageObject",
                url: absoluteUrl("/logo.png"),
                width: 850,
                height: 731,
              },
              description: site.description,
            },
            {
              "@type": "WebSite",
              name: site.name,
              url: site.url,
              description: site.description,
              potentialAction: {
                "@type": "SearchAction",
                target: `${site.url}/search?q={search_term_string}`,
                "query-input": "required name=search_term_string",
              },
            },
          ],
        }}
      />
      <section className="home-banner relative isolate overflow-hidden bg-forest-900" aria-labelledby="home-banner-title">
        <img
          src="/media/home-banner.jpg"
          alt=""
          fetchPriority="high"
          decoding="async"
          width={1024}
          height={341}
          className="h-auto w-full object-cover md:h-full md:object-contain"
        />
        <div className="absolute inset-x-0 bottom-0 bg-forest-950/75 px-4 py-4 text-cream-50 sm:px-8">
          <h1 id="home-banner-title" className="font-display text-3xl sm:text-5xl">Everything you need, all in one place.</h1>
          <p className="mt-1 max-w-xl text-sm text-cream-100">Pay with Razorpay. XpressBees Surface shipping is included. Free base shipping from {formatINR(FREE_SHIPPING_ABOVE)}. Packing {formatINR(PACKING_RUPEES)} per order.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/shop" className={buttonClass("gold")}>Shop now</Link>
            <Link href="/deals" className="inline-flex min-h-11 items-center rounded-full border border-cream-50 px-4 text-sm font-semibold text-cream-50">Today&apos;s deals</Link>
          </div>
        </div>
      </section>
      <HomeCollections categories={data.categories} />

      {trending.length > 0 ? (
        <Container className="pt-10 pb-8">
          <SectionTitle id="trending" title="Trending products" action={<ViewAll href="/trending" />} />
          <p className="mb-4 max-w-3xl text-base leading-7 text-muted">Products shoppers open most often. The order follows recorded page views, not a hand-picked list.</p>
          <ProductGrid products={trending} layout="home" imagePixels={320} />
        </Container>
      ) : null}

      {sellerRow.length > 0 ? (
        <Container className="pb-8 [content-visibility:auto] [contain-intrinsic-size:auto_32rem]">
          <SectionTitle id="best-selling" title="Best sellers" action={<ViewAll href="/best-sellers" />} />
          <p className="mb-4 max-w-3xl text-base leading-7 text-muted">
            {data.bestSellersRanked ? "Products customers have ordered. Cancelled orders are left out." : "Five lamps from the catalogue: astronaut, panda, ocean wave, crystal ball, and moon."}
          </p>
          <ProductGrid products={sellerRow} layout="home" imagePixels={320} />
        </Container>
      ) : null}

      {deals.length > 0 ? (
        <Container className="pb-8 [content-visibility:auto] [contain-intrinsic-size:auto_32rem]">
          <SectionTitle id="deals" title="Today's deals" action={<ViewAll href="/deals" />} />
          <DailyDeals endsAt={data.dealEndsAt} products={deals} />
        </Container>
      ) : null}

      {data.featured.length > 0 ? (
        <Container className="pb-8 [content-visibility:auto] [contain-intrinsic-size:auto_32rem]">
          <SectionTitle id="featured" title="Featured products" action={<ViewAll href="/featured" />} />
          <p className="mb-4 max-w-3xl text-base leading-7 text-muted">Highlights marked in the catalogue.</p>
          <ProductGrid products={data.featured} layout="home" imagePixels={320} />
        </Container>
      ) : null}

      {recommended.length > 0 ? (
        <Container className="pb-8 [content-visibility:auto] [contain-intrinsic-size:auto_32rem]">
          <SectionTitle id="recommended" title="Recommended products" action={<ViewAll href="/new-arrivals" />} />
          <p className="mb-4 max-w-3xl text-base leading-7 text-muted">More in-stock catalogue products that are not already in the rows above.</p>
          <ProductGrid products={recommended} layout="home" imagePixels={320} />
        </Container>
      ) : null}

      <Container className="pb-8">
        <section className="grid gap-4 rounded-2xl bg-forest-900 px-5 py-6 text-cream-50 sm:grid-cols-[1.4fr_1fr] sm:px-8" aria-labelledby="offer">
          <div>
            <h2 id="offer" className="font-display text-3xl">Free shipping from {formatINR(FREE_SHIPPING_ABOVE)}</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-cream-100">
              XpressBees Surface shipping is included in the product price. Base shipping is free from this total. Packing is charged once at checkout. Checkout uses Razorpay, and the order is marked paid only after the payment is verified.
              {offer ? ` Coupon ${offer.code} is active in the catalogue.` : ""}
            </p>
          </div>
          <div className="flex items-end sm:justify-end">
            <Link href="/shop" className={buttonClass("gold")}>Browse the shop</Link>
          </div>
        </section>
      </Container>

      <Container className="pb-8">
        <SampleReviews />
      </Container>

      <Container className="pb-8">
        <section aria-labelledby="why-shop">
          <h2 id="why-shop" className="font-display text-3xl text-forest-900">Why shop with us</h2>
          <ul className="mt-4 grid gap-3 md:grid-cols-3">
            <li className="rounded-2xl border border-cream-300 bg-white p-4">
              <h3 className="font-semibold text-forest-900">Razorpay checkout</h3>
              <p className="mt-1 text-sm leading-6 text-muted">Card and UPI details stay with Razorpay. This shop marks an order paid only after the payment signature is verified.</p>
            </li>
            <li className="rounded-2xl border border-cream-300 bg-white p-4">
              <h3 className="font-semibold text-forest-900">Visible prices</h3>
              <p className="mt-1 text-sm leading-6 text-muted">The selling price and stock come from the catalogue. A crossed-out price appears only when compare-at is higher.</p>
            </li>
            <li className="rounded-2xl border border-cream-300 bg-white p-4">
              <h3 className="font-semibold text-forest-900">The same rules at checkout</h3>
              <p className="mt-1 text-sm leading-6 text-muted"><Link href="/shipping-policy" className="font-semibold underline">Shipping</Link> and <Link href="/returns" className="font-semibold underline">returns</Link> match the pages linked here. No delivery date is promised.</p>
            </li>
          </ul>
        </section>
      </Container>

      <Container className="pb-10">
        <section className="rounded-2xl border border-cream-300 bg-white p-5 sm:p-6" aria-labelledby="newsletter">
          <h2 id="newsletter" className="font-display text-3xl text-forest-900">Newsletter</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted">Leave an email to hear about catalogue updates. This does not create an order.</p>
          <NewsletterForm />
        </section>
      </Container>

    </>
  );
}
