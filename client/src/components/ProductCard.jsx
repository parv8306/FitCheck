import { Link } from "react-router-dom";
import { formatINR, splitSearchHighlight } from "../lib/utils";

function parseSizes(product) {
  if (Array.isArray(product.sizes) && product.sizes.length) return product.sizes;
  if (product.sizesJson) {
    try {
      const parsed = JSON.parse(product.sizesJson);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch {
      /* ignore */
    }
  }
  return [];
}

export function ProductCard({ product, searchQuery }) {
  const sizes = parseSizes(product).slice(0, 6);
  const extra = parseSizes(product).length - sizes.length;
  const isSearchResult = Boolean(searchQuery?.trim());
  const nameParts = splitSearchHighlight(product.name, searchQuery);

  return (
    <Link to={`/product/${product.slug}`} className="group block">
      <article className="card-product overflow-hidden">
        <div className="relative aspect-[3/4] overflow-hidden bg-stone">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="block h-full w-full max-w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            loading="lazy"
            decoding="async"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-deep/50 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
          {product.badge && (
            <span className="absolute left-2.5 top-2.5 rounded-md bg-paper/95 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-ink shadow-sm backdrop-blur-sm">
              {product.badge}
            </span>
          )}
          {sizes.length > 0 && (
            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex flex-wrap gap-1 opacity-0 transition-all duration-300 group-hover:opacity-100">
              {sizes.map((s) => (
                <span
                  key={s}
                  className="rounded-md bg-paper/95 px-1.5 py-0.5 text-[9px] font-bold text-ink backdrop-blur-sm"
                >
                  {s}
                </span>
              ))}
              {extra > 0 && (
                <span className="rounded-md bg-paper/95 px-1.5 py-0.5 text-[9px] font-bold text-muted backdrop-blur-sm">
                  +{extra}
                </span>
              )}
            </div>
          )}
          {product.compareAt != null && product.compareAt > product.price && product.badge !== "SALE" && (
            <span className="absolute right-2.5 top-2.5 rounded-md bg-accent px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-paper">
              Sale
            </span>
          )}
        </div>
        <div className={isSearchResult ? "p-3.5 sm:p-4" : "p-3 sm:p-3.5"}>
          <div className="flex items-center justify-between gap-2">
            {product.category?.name && (
              <p
                className={
                  isSearchResult
                    ? "truncate text-[10px] font-bold uppercase tracking-[0.16em] text-accent"
                    : "truncate text-[9px] font-bold uppercase tracking-[0.14em] text-muted"
                }
              >
                {product.category.name}
              </p>
            )}
            <span
              className={
                isSearchResult
                  ? "shrink-0 text-[10px] font-semibold capitalize tracking-wide text-muted"
                  : "shrink-0 text-[9px] font-bold uppercase tracking-wider text-muted/80"
              }
            >
              {product.gender}
            </span>
          </div>
          <h3
            className={
              isSearchResult
                ? "mt-2 line-clamp-2 font-display text-[15px] font-extrabold leading-[1.35] tracking-tight text-ink transition group-hover:text-accent sm:text-[17px]"
                : "mt-1 line-clamp-2 text-[13px] font-semibold leading-snug text-ink transition group-hover:text-accent sm:text-sm"
            }
          >
            {isSearchResult
              ? nameParts.map((part, i) =>
                  part.highlight ? (
                    <mark
                      key={i}
                      className="rounded-sm bg-accent/15 px-0.5 font-extrabold text-accent decoration-clone"
                    >
                      {part.text}
                    </mark>
                  ) : (
                    <span key={i}>{part.text}</span>
                  )
                )
              : product.name}
          </h3>
          <div className={isSearchResult ? "mt-2.5 flex flex-wrap items-baseline gap-2" : "mt-2 flex flex-wrap items-baseline gap-2"}>
            <p
              className={
                isSearchResult
                  ? "font-display text-base font-extrabold tabular-nums tracking-tight text-ink sm:text-lg"
                  : "text-sm font-bold tabular-nums text-ink"
              }
            >
              {formatINR(product.price)}
            </p>
            {product.compareAt != null && product.compareAt > product.price && (
              <p className="text-[11px] tabular-nums text-muted line-through sm:text-xs">
                {formatINR(product.compareAt)}
              </p>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
