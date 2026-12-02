import Link from "next/link";
import type { CategoryLink } from "@/lib/types";

export function HomeCollections({ categories }: { categories: CategoryLink[] }) {
  const cards = categories.filter((category) => category.productCount > 0).slice(0, 8);
  if (cards.length === 0) return null;

  return (
    <section aria-labelledby="shop-categories" className="border-b border-cream-300 bg-white">
      <div className="mx-auto w-full px-4 py-8 sm:px-6">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 id="shop-categories" className="font-display text-3xl text-forest-900">Shop by category</h2>
          <Link href="/categories" className="text-sm font-semibold text-forest-800 underline">All categories</Link>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {cards.map((category) => (
            <li key={category.slug}>
              <Link href={`/categories/${category.slug}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-cream-300 bg-cream-50 transition hover:border-forest-800">
                <span className="grid aspect-[4/3] place-items-center bg-cream-100">
                  {category.image ? (
                    <img src={category.image} alt="" className="h-16 w-16 object-contain motion-safe:transition motion-safe:group-hover:scale-105" />
                  ) : (
                    <span className="font-display text-2xl text-forest-800">{category.name.slice(0, 1)}</span>
                  )}
                </span>
                <span className="flex flex-1 flex-col px-3 py-3">
                  <span className="font-semibold text-forest-900">{category.name}</span>
                  <span className="mt-1 text-xs text-muted">{category.productCount} {category.productCount === 1 ? "product" : "products"}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
