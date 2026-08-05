import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../lib/utils";

const HIDDEN_SLUGS = new Set(["apparel", "new-drops", "tees", "shirts"]);

function isRealImage(url) {
  if (!url) return false;
  if (url.includes("unsplash.com")) return false;
  return true;
}

/**
 * Gen-Z Discover Categories — pink accents, gender pills, snap cards.
 */
export function DiscoverCategories({ categories = [], title = "Discover Categories" }) {
  const [filter, setFilter] = useState("all");
  const scrollerRef = useRef(null);

  const items = useMemo(() => {
    return categories
      .filter((c) => (c._count?.products ?? 0) > 0)
      .filter((c) => !HIDDEN_SLUGS.has(c.slug))
      .filter((c) => filter === "all" || c.gender === filter)
      .sort((a, b) => (b._count?.products ?? 0) - (a._count?.products ?? 0));
  }, [categories, filter]);

  const hasAny = categories.some(
    (c) => (c._count?.products ?? 0) > 0 && !HIDDEN_SLUGS.has(c.slug)
  );

  if (!hasAny) return null;

  function scrollBy(dir) {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.min(340, el.clientWidth * 0.72), behavior: "smooth" });
  }

  function cardLabel(cat) {
    if (filter === "all" && cat.gender) {
      return `${cat.gender === "men" ? "Men" : "Women"} · ${cat.name}`;
    }
    return cat.name;
  }

  return (
    <section className="relative py-10 sm:py-14">
      <div className="overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-accent-soft via-stone to-stone px-4 py-9 sm:rounded-[2rem] sm:px-8 sm:py-12">
        <div className="mb-6 text-center sm:mb-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-paper px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-accent shadow-sm ring-1 ring-accent/20">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
            discover the drop
          </span>
          <h2 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-5xl">
            {title}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Tops, bottoms, outerwear & more — pick a vibe and shop.
          </p>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-center gap-2 sm:mb-8">
          {[
            { id: "all", label: "All" },
            { id: "men", label: "Men" },
            { id: "women", label: "Women" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                "rounded-full px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition",
                filter === tab.id
                  ? "bg-accent text-paper shadow-md shadow-accent/25"
                  : "bg-paper text-muted ring-1 ring-line hover:text-ink"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No categories in this filter yet.</p>
        ) : (
          <div className="relative">
            <button
              type="button"
              aria-label="Previous"
              onClick={() => scrollBy(-1)}
              className="absolute -left-1 top-[42%] z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-paper text-ink shadow-md ring-1 ring-line transition hover:bg-accent hover:text-paper md:flex"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next"
              onClick={() => scrollBy(1)}
              className="absolute -right-1 top-[42%] z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-paper text-ink shadow-md ring-1 ring-line transition hover:bg-accent hover:text-paper md:flex"
            >
              <ChevronRight className="h-5 w-5" />
            </button>

            <div
              ref={scrollerRef}
              className="scrollbar-thin flex snap-x snap-mandatory gap-3 overflow-x-auto px-1 pb-2 pt-1 sm:gap-4 sm:px-3"
              style={{ WebkitOverflowScrolling: "touch" }}
            >
              {items.map((cat, i) => (
                <Link
                  key={`${cat.gender}-${cat.slug}`}
                  to={`/shop/${cat.gender}/${cat.slug}`}
                  className="group flex w-[40vw] max-w-[11rem] shrink-0 snap-center flex-col sm:w-44 sm:max-w-none animate-rise"
                  style={{ animationDelay: `${Math.min(i, 8) * 0.04}s` }}
                >
                  <div className="relative aspect-[3/4] overflow-hidden rounded-[1.5rem] bg-paper shadow-sm ring-1 ring-black/5 transition duration-300 group-hover:-translate-y-1.5 group-hover:shadow-xl group-hover:ring-accent/40 group-active:scale-[0.98] sm:rounded-[1.75rem]">
                    {isRealImage(cat.imageUrl) ? (
                      <img
                        src={cat.imageUrl}
                        alt={cardLabel(cat)}
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-line/50 text-xs text-muted">
                        {cat.name}
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-deep/75 via-deep/15 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-3.5 text-left">
                      <p className="font-display text-xl font-extrabold leading-none tracking-tight text-paper">
                        {cardLabel(cat)}
                      </p>
                      <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/80">
                        {cat.gender} · {cat._count.products} styles
                      </p>
                    </div>
                    <span className="absolute right-2.5 top-2.5 rounded-full bg-accent px-2.5 py-0.5 text-[9px] font-bold tabular-nums text-paper shadow-sm">
                      {cat._count.products}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        <p className="mt-4 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-muted md:hidden">
          swipe for more →
        </p>
      </div>
    </section>
  );
}

export function GenderHubs({ menImage, womenImage }) {
  return (
    <section className="grid gap-3 sm:grid-cols-2 sm:gap-4">
      {[
        { to: "/shop/men", label: "Men", sub: "hard fits only", img: menImage },
        { to: "/shop/women", label: "Women", sub: "main character energy", img: womenImage },
      ].map((hub) => (
        <Link
          key={hub.to}
          to={hub.to}
          className="group relative min-h-[230px] overflow-hidden rounded-[1.5rem] bg-stone sm:min-h-[340px] sm:rounded-[2rem]"
        >
          {hub.img && !hub.img.includes("unsplash.com") ? (
            <img
              src={hub.img}
              alt=""
              className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-deep via-deep/80 to-accent/30" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-deep via-deep/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-white/70 sm:text-[11px]">
              {hub.sub}
            </p>
            <h3 className="mt-1 font-display text-4xl font-extrabold tracking-tight text-paper sm:text-6xl">
              {hub.label}
            </h3>
            <span className="mt-3 inline-flex rounded-full bg-accent px-4 py-2 text-[10px] font-bold uppercase tracking-[0.16em] text-paper transition group-hover:scale-105 sm:mt-4">
              Explore →
            </span>
          </div>
        </Link>
      ))}
    </section>
  );
}
