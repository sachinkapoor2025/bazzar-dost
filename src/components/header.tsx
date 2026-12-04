"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCart } from "@/components/cart-provider";
import { useCompare } from "@/components/compare-provider";
import { Logo } from "@/components/logo";
import { SearchBox } from "@/components/search-box";
import { StoreControls } from "@/components/store-controls";
import { useWishlist } from "@/components/wishlist-provider";
import { buttonClass, Container } from "@/components/ui";
import type { CategoryLink } from "@/lib/types";

const mainTabs = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "All products" },
  { href: "/new-arrivals", label: "New Arrivals" },
  { href: "/best-sellers", label: "Best Sellers" },
  { href: "/deals", label: "Deals & Offers" },
  { href: "/categories", label: "Categories" },
];

const shoppingLinks = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "All products" },
  { href: "/new-arrivals", label: "New Arrivals" },
  { href: "/best-sellers", label: "Best Sellers" },
  { href: "/deals", label: "Deals & Offers" },
  { href: "/catalogue", label: "Catalogue" },
  { href: "/wholesale", label: "Wholesale" },
  { href: "/track", label: "Order Tracking" },
];

const budgetLinks = [
  { href: "/shop?max=199", label: "₹199 and under" },
  { href: "/shop?min=200&max=499", label: "₹200 to ₹499" },
  { href: "/shop?min=500&max=999", label: "₹500 to ₹999" },
  { href: "/shop?max=999", label: "Everything up to ₹999" },
];

export function Header({ categories }: { categories: CategoryLink[] }) {
  const cart = useCart();
  const wishlist = useWishlist();
  const compare = useCompare();
  const searchId = useId();
  const mobileSearchId = useId();
  const menuTitleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    function openFromDock() {
      setOpen(true);
    }
    window.addEventListener("bazaardost-open-menu", openFromDock);
    return () => window.removeEventListener("bazaardost-open-menu", openFromDock);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function closeMenu() {
    setOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-cream-300 bg-cream-50/95 backdrop-blur">
      <Container className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 py-2 lg:min-h-[5.5rem] lg:flex-nowrap lg:py-0">
        <Logo />
        <SearchBox id={searchId} className="hidden min-w-0 flex-1 md:block" />
        <div className="order-last flex w-full min-w-0 items-center gap-1 border-t border-cream-200 pt-1 md:order-none md:w-auto md:border-0 md:pt-0">
          <StoreControls />
        </div>
        <nav aria-label="Account and cart" className="ml-auto flex shrink-0 items-center">
          <button type="button" className="min-h-11 rounded-full px-2 text-sm font-semibold md:hidden" aria-expanded={searchOpen} onClick={() => setSearchOpen((value) => !value)}>
            Search
          </button>
          <Link href="/account" aria-label="Account" className="relative inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream-200">
            <IconUser />
          </Link>
          <Link href="/wishlist" aria-label={wishlist.ids.length ? `Wishlist, ${wishlist.ids.length} saved` : "Wishlist"} className="relative inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream-200">
            <IconHeart />
            <Count value={wishlist.ids.length} />
          </Link>
          <Link href="/compare" aria-label={compare.ids.length ? `Compare, ${compare.ids.length} products` : "Compare"} className="relative hidden h-11 w-11 items-center justify-center rounded-full hover:bg-cream-200 sm:inline-flex">
            <IconCompare />
            <Count value={compare.ids.length} />
          </Link>
          <button type="button" aria-label={cart.count ? `Cart, ${cart.count} items` : "Cart"} className="relative inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream-200" onClick={() => cart.setDrawerOpen(true)}>
            <IconCart />
            <Count value={cart.count} />
          </button>
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-cream-200 lg:hidden"
            aria-label="Open menu"
            aria-expanded={open}
            aria-controls="site-menu"
            onClick={() => setOpen((value) => !value)}
          >
            <span className="flex w-5 flex-col gap-1.5" aria-hidden="true">
              <span className="block h-0.5 w-full rounded-full bg-forest-900" />
              <span className="block h-0.5 w-full rounded-full bg-forest-900" />
              <span className="block h-0.5 w-full rounded-full bg-forest-900" />
            </span>
          </button>
        </nav>
      </Container>
      {searchOpen ? (
        <Container className="pb-3 md:hidden">
          <SearchBox id={mobileSearchId} />
        </Container>
      ) : null}
      <nav aria-label="Main" className="hidden border-t border-cream-200 lg:block">
        <Container className="flex flex-wrap gap-1 py-2">
          {mainTabs.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={active
                  ? "inline-flex min-h-11 items-center rounded-full bg-forest-900 px-4 text-sm font-semibold text-cream-50"
                  : "inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-forest-900 hover:bg-cream-200"}
              >
                {link.label}
              </Link>
            );
          })}
        </Container>
      </nav>
      {open && mounted ? createPortal(
        <div className="fixed inset-0 z-50 flex justify-start bg-forest-950/40" role="presentation" onClick={closeMenu}>
          <aside
            id="site-menu"
            role="dialog"
            aria-modal="true"
            aria-labelledby={menuTitleId}
            className="flex h-full w-[min(100vw-2.5rem,26rem)] flex-col bg-cream-50 text-ink shadow-card"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-cream-300 px-4 py-3">
              <h2 id={menuTitleId} className="font-display text-3xl text-forest-900">Menu</h2>
              <button ref={closeRef} type="button" className={buttonClass("ghost")} onClick={closeMenu}>Close</button>
            </div>
            <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
              <section>
                <h3 className="font-display text-2xl text-forest-900">Shop by category</h3>
                {categories.length === 0 ? (
                  <p className="mt-3 text-sm text-muted">Departments appear here when the catalogue has products.</p>
                ) : (
                  <ul className="mt-3 grid gap-3">
                    {categories.map((category) => (
                      <li key={category.slug}>
                        <Link href={`/categories/${category.slug}`} className="block rounded-2xl border border-cream-300 bg-white p-4 hover:border-forest-800" onClick={closeMenu}>
                          <span className="block font-display text-2xl text-forest-900">{category.name}</span>
                          {category.description ? <span className="mt-2 block text-sm leading-6 text-muted line-clamp-2">{category.description}</span> : null}
                          <span className="mt-3 block text-sm font-semibold text-forest-800">{category.productCount} {category.productCount === 1 ? "product" : "products"}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-700">Shop by budget</h3>
                <ul className="mt-2 grid gap-1">
                  {budgetLinks.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="block rounded-xl px-3 py-3 text-sm font-semibold text-forest-900 hover:bg-cream-200" onClick={closeMenu}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>

              <section>
                <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-gold-700">Shopping</h3>
                <ul className="mt-2 grid gap-1">
                  {shoppingLinks.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="block rounded-xl px-3 py-3 text-sm font-semibold text-forest-900 hover:bg-cream-200" onClick={closeMenu}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                  <li className="md:hidden">
                    <button
                      type="button"
                      className="block w-full rounded-xl px-3 py-3 text-left text-sm font-semibold text-forest-900 hover:bg-cream-200"
                      onClick={() => {
                        closeMenu();
                        window.dispatchEvent(new Event("bazaardost-open-chat"));
                      }}
                    >
                      Chat
                    </button>
                  </li>
                </ul>
              </section>
            </div>
          </aside>
        </div>,
        document.body,
      ) : null}
      {compare.notice ? <p role="status" className="bg-gold-400 px-4 py-1 text-center text-sm text-forest-950">{compare.notice}</p> : null}
      <div className="h-0.5 bg-gold-400" />
    </header>
  );
}

function Count({ value }: { value: number }) {
  if (!value) return null;
  return <span className="absolute right-1 top-1 rounded-full bg-gold-400 px-1.5 text-[0.65rem] leading-4 text-forest-900">{value}</span>;
}

function IconUser() {
  return <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><circle cx="12" cy="8" r="3.2" fill="none" stroke="#1B4332" strokeWidth="1.8" /><path d="M5 19.2c1.4-3 3.8-4.4 7-4.4s5.6 1.4 7 4.4" fill="none" stroke="#1B4332" strokeWidth="1.8" strokeLinecap="round" /></svg>;
}

function IconHeart() {
  return <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path d="M12 19s-6.2-3.8-6.2-8A3.5 3.5 0 0 1 12 8.2 3.5 3.5 0 0 1 18.2 11c0 4.2-6.2 8-6.2 8z" fill="none" stroke="#1B4332" strokeWidth="1.8" /></svg>;
}

function IconCart() {
  return <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path d="M6 7h15l-1.6 8.2H8L6 7z" fill="none" stroke="#1B4332" strokeWidth="1.8" /><path d="M6 7 5 4H2" fill="none" stroke="#1B4332" strokeWidth="1.8" strokeLinecap="round" /><circle cx="9" cy="19" r="1.3" fill="#1B4332" /><circle cx="17" cy="19" r="1.3" fill="#1B4332" /></svg>;
}

function IconCompare() {
  return <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true"><path d="M7 4v16M17 4v16M4 9h6M14 15h6" fill="none" stroke="#1B4332" strokeWidth="1.8" strokeLinecap="round" /></svg>;
}

export function MobileDock() {
  const cart = useCart();
  const wishlist = useWishlist();
  const item = "flex min-h-16 flex-col items-center justify-center px-1 text-center text-[0.68rem] font-semibold leading-tight";
  return (
    <nav aria-label="Quick" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-cream-300 bg-cream-50 pb-[env(safe-area-inset-bottom)] md:hidden">
      <Link href="/" className={item}>Home</Link>
      <button type="button" className={item} onClick={() => window.dispatchEvent(new Event("bazaardost-open-menu"))}>Menu</button>
      <Link href="/account" className={item}>Account</Link>
      <Link href="/wishlist" className={item}>Wishlist{wishlist.ids.length ? ` ${wishlist.ids.length}` : ""}</Link>
      <button type="button" className={item} onClick={() => cart.setDrawerOpen(true)}>Cart{cart.count ? ` ${cart.count}` : ""}</button>
    </nav>
  );
}
