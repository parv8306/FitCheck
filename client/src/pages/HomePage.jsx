import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { api } from "../api/client";
import { Layout } from "../components/Layout";
import { ProductCard } from "../components/ProductCard";
import { DiscoverCategories, GenderHubs } from "../components/DiscoverCategories";
import { cn } from "../lib/utils";

const HERO_SLIDE_MS = 4500;

function dedupeBySlug(products) {
  const seen = new Set();
  return products.filter((p) => {
    if (!p?.slug || seen.has(p.slug)) return false;
    seen.add(p.slug);
    return true;
  });
}

function discountPct(product) {
  if (!product?.compareAt || product.compareAt <= product.price) return 0;
  return (product.compareAt - product.price) / product.compareAt;
}

function pickNewDrops(menPool, womenPool, limit = 8) {
  const men = dedupeBySlug(menPool);
  const women = dedupeBySlug(womenPool);
  const mixed = [];
  const max = Math.max(men.length, women.length);
  for (let i = 0; i < max && mixed.length < limit; i++) {
    if (i < men.length) mixed.push(men[i]);
    if (i < women.length && mixed.length < limit) mixed.push(women[i]);
  }
  return dedupeBySlug(mixed).slice(0, limit);
}

function pickBestsellers(menPool, womenPool, excludeSlugs, limit = 8) {
  const excluded = new Set(excludeSlugs);

  function topDeals(pool, take) {
    return dedupeBySlug(pool)
      .filter((p) => !excluded.has(p.slug))
      .filter((p) => p.compareAt != null && p.compareAt > p.price)
      .sort((a, b) => discountPct(b) - discountPct(a))
      .slice(0, take);
  }

  const menDeals = topDeals(menPool, 6);
  const womenDeals = topDeals(womenPool, 6);
  const mixed = [];
  const max = Math.max(menDeals.length, womenDeals.length);
  for (let i = 0; i < max && mixed.length < limit; i++) {
    if (i < menDeals.length) mixed.push(menDeals[i]);
    if (i < womenDeals.length && mixed.length < limit) mixed.push(womenDeals[i]);
  }

  if (mixed.length >= 4) return dedupeBySlug(mixed).slice(0, limit);

  const fallback = dedupeBySlug([...menPool, ...womenPool])
    .filter((p) => !excluded.has(p.slug))
    .filter((p) => p.garmentCategory === "OUTERWEAR" || p.garmentCategory === "TOP")
    .slice(4, 4 + limit);

  return dedupeBySlug([...mixed, ...fallback]).slice(0, limit);
}

function HeroFeaturePanel({ products, fallbackImage }) {
  const slides = useMemo(() => {
    const fromCatalog = products.filter((p) => p?.imageUrl);
    if (fromCatalog.length) return fromCatalog;
    if (fallbackImage) return [{ name: "Fresh styles landing weekly", slug: null, imageUrl: fallbackImage }];
    return [];
  }, [products, fallbackImage]);

  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1) return undefined;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % slides.length);
    }, HERO_SLIDE_MS);
    return () => clearInterval(id);
  }, [slides.length]);

  const current = slides[index] || slides[0];

  if (!current) {
    return (
      <div className="relative min-h-[42vh] bg-deep lg:min-h-0">
        <div className="absolute inset-0 bg-gradient-to-br from-deep via-deep/90 to-accent/20" />
      </div>
    );
  }

  return (
    <div className="relative min-h-[42vh] lg:min-h-0">
      {slides.map((item, i) => (
        <img
          key={`${item.imageUrl}-${i}`}
          src={item.imageUrl}
          alt=""
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity duration-[1.2s] ease-in-out",
            i === index ? "opacity-90" : "opacity-0"
          )}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-deep via-deep/40 to-transparent lg:from-deep/80" />
      <div className="absolute bottom-6 left-6 right-6 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md transition-all duration-500 sm:left-auto sm:right-8 sm:max-w-xs">
        <p className="text-[10px] font-bold uppercase tracking-wider text-accent">New drop</p>
        <p className="mt-1 text-sm font-semibold text-paper line-clamp-2">
          {current.name || "Fresh styles landing weekly"}
        </p>
        {current.slug && (
          <Link
            to={`/product/${current.slug}`}
            className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-paper/80 hover:text-accent"
          >
            View <ArrowRight className="h-3 w-3" />
          </Link>
        )}
        {slides.length > 1 && (
          <div className="mt-3 flex gap-1">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Show product ${i + 1}`}
                onClick={() => setIndex(i)}
                className={cn(
                  "h-1 rounded-full transition-all",
                  i === index ? "w-5 bg-accent" : "w-1.5 bg-white/40 hover:bg-white/60"
                )}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function HomePage() {
  const [newDrops, setNewDrops] = useState([]);
  const [bestsellers, setBestsellers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [menRecentRes, womenRecentRes, menPoolRes, womenPoolRes, catsRes] = await Promise.all([
          api.products({ take: 16, gender: "men" }),
          api.products({ take: 16, gender: "women" }),
          api.products({ take: 120, gender: "men" }),
          api.products({ take: 120, gender: "women" }),
          api.categories(),
        ]);
        if (cancelled) return;
        const news = pickNewDrops(
          menRecentRes.products || [],
          womenRecentRes.products || []
        );
        const bests = pickBestsellers(
          menPoolRes.products || [],
          womenPoolRes.products || [],
          news.map((p) => p.slug)
        );
        setNewDrops(news);
        setBestsellers(bests);
        setCategories(catsRes.categories || []);
        setError("");
      } catch (e) {
        if (!cancelled) setError(e.message || "Could not load products");
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const menImg =
    categories.find((c) => c.gender === "men" && (c.slug === "tops" || c.slug === "t-shirts"))?.imageUrl ||
    newDrops[0]?.imageUrl ||
    "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=1200&h=900&fit=crop&auto=format";
  const womenImg =
    categories.find((c) => c.gender === "women" && (c.slug === "tops" || c.slug === "t-shirts"))?.imageUrl ||
    bestsellers[0]?.imageUrl ||
    "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=1200&h=900&fit=crop&auto=format";

  return (
    <Layout>
      <section className="relative overflow-hidden border-b border-line bg-deep text-paper">
        <div className="mx-auto grid max-w-7xl lg:grid-cols-2">
          <div className="relative z-10 flex flex-col justify-center px-4 py-14 sm:px-6 sm:py-20 lg:py-24">
            <p className="animate-rise inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.24em] text-accent">
              <Sparkles className="h-3 w-3" />
              know the fit before the flex
            </p>
            <h1 className="animate-rise-delay mt-4 font-display text-[clamp(2.5rem,10vw,5.5rem)] font-extrabold leading-[0.92] tracking-tight">
              Streetwear,
              <br />
              sized right.
            </h1>
            <p className="animate-rise-delay mt-4 max-w-md text-sm leading-relaxed text-white/65 sm:text-base">
              Curated streetwear with sizes, overview, and FitCheck size advice on every product.
            </p>
            <div className="animate-rise-delay mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to="/shop" className="btn-accent inline-flex items-center gap-2">
                Shop now
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/onboarding"
                className="inline-flex items-center justify-center rounded-full border border-white/35 bg-white/10 px-7 py-3.5 text-[11px] font-bold uppercase tracking-[0.12em] text-paper shadow-sm backdrop-blur-sm transition hover:border-white hover:bg-white/20 active:scale-[0.98]"
              >
                Get your fit
              </Link>
            </div>
            <div className="animate-rise-delay mt-10 flex gap-8 border-t border-white/10 pt-8">
              {[
                { n: "3K+", l: "styles" },
                { n: "Fit", l: "intel built-in" },
                { n: "₹1,999", l: "free ship" },
              ].map((s) => (
                <div key={s.l}>
                  <p className="font-display text-2xl font-extrabold">{s.n}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">{s.l}</p>
                </div>
              ))}
            </div>
          </div>
          <HeroFeaturePanel products={newDrops} fallbackImage={menImg} />
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {error && (
          <p className="mt-6 rounded-xl border border-vibrant/30 bg-vibrant/10 px-4 py-3 text-sm text-vibrant">
            {error}
          </p>
        )}

        <div id="discover" className="scroll-mt-20">
          <DiscoverCategories categories={categories} />
        </div>

        <div className="pb-4 sm:pb-6">
          <GenderHubs menImage={menImg} womenImage={womenImg} />
        </div>

        <section className="my-10 grid gap-3 sm:my-14 sm:grid-cols-3">
          {[
            { title: "Size intel", body: "Tight · perfect · loose — before you buy" },
            { title: "Full catalog", body: "Sizes, overview & product details on every item" },
            { title: "Free shipping", body: "On orders over ₹1,999" },
          ].map((offer) => (
            <div
              key={offer.title}
              className="rounded-2xl border border-line bg-white p-5 transition hover:border-ink/20 hover:shadow-sm"
            >
              <p className="font-display text-lg font-extrabold tracking-tight text-ink">{offer.title}</p>
              <p className="mt-1 text-xs text-muted">{offer.body}</p>
            </div>
          ))}
        </section>

        <section className="pb-12 sm:pb-16">
          <div className="mb-6 flex items-end justify-between gap-3 sm:mb-8">
            <div>
              <p className="section-label text-accent">just landed</p>
              <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                New drops
              </h2>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-ink hover:text-accent"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          {newDrops.length === 0 && !error ? (
            <p className="text-muted">Loading catalog…</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
              {newDrops.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </section>

        <section className="pb-8 sm:pb-20">
          <div className="mb-6 sm:mb-8">
            <p className="section-label text-accent">most wanted</p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Bestsellers
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {bestsellers.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      </div>
    </Layout>
  );
}
