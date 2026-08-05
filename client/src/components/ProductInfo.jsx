import { useState } from "react";
import { ChevronDown, Sparkles, Tag } from "lucide-react";
import { formatINR, cn, displayBrandName, sanitizeProductCopy } from "../lib/utils";

function parseDescriptionBlocks(description) {
  if (!description) return { details: [], freeform: [] };

  const lines = description.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const details = [];
  const freeform = [];

  for (const line of lines) {
    if (/^product details$/i.test(line)) continue;
    const match = line.match(/^([^:]{2,40}):\s*(.+)$/);
    if (match) {
      details.push({ label: match[1].trim(), value: match[2].trim() });
    } else if (line.length > 2) {
      freeform.push(line);
    }
  }

  return { details, freeform };
}

function discountPct(price, compareAt) {
  if (!compareAt || compareAt <= price) return null;
  return Math.round((1 - price / compareAt) * 100);
}

export function ProductInfoHeader({ product }) {
  const pct = discountPct(product.price, product.compareAt);
  const categoryLabel = product.category?.name;
  const genderLabel = product.gender === "women" ? "Women" : "Men";

  return (
    <header className="rounded-[1.5rem] border border-line bg-gradient-to-br from-paper via-stone/50 to-accent-soft/40 p-5 shadow-sm shadow-black/[0.03] ring-1 ring-black/[0.04] sm:rounded-[1.75rem] sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        {product.brand?.name && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-deep px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-paper">
            <Sparkles className="h-3 w-3 text-accent" />
            {displayBrandName(product.brand.name)}
          </span>
        )}
        {categoryLabel && (
          <span className="rounded-full bg-paper px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted ring-1 ring-line">
            {categoryLabel}
          </span>
        )}
        <span className="rounded-full bg-paper px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted ring-1 ring-line">
          {genderLabel}
        </span>
        {product.badge && (
          <span className="rounded-full bg-accent px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-paper shadow-sm shadow-accent/30">
            {product.badge}
          </span>
        )}
        {pct != null && (
          <span className="rounded-full bg-vibrant/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-vibrant ring-1 ring-vibrant/20">
            {pct}% off
          </span>
        )}
      </div>

      <h1 className="mt-4 font-display text-[clamp(1.75rem,5vw,2.75rem)] font-extrabold leading-[1.08] tracking-tight text-ink">
        {product.name}
      </h1>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-line/80 pt-5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="font-display text-3xl font-extrabold tabular-nums tracking-tight text-ink sm:text-4xl">
            {formatINR(product.price)}
          </p>
          {product.compareAt != null && product.compareAt > product.price && (
            <p className="text-lg font-medium tabular-nums text-muted line-through sm:text-xl">
              {formatINR(product.compareAt)}
            </p>
          )}
        </div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
          MRP incl. taxes
        </p>
      </div>
    </header>
  );
}

export function ProductDetailsPanel({ product }) {
  const [open, setOpen] = useState(false);
  const overview = sanitizeProductCopy(product.overview?.trim());
  const rawDescription = sanitizeProductCopy(product.description?.trim());
  const showRaw =
    rawDescription &&
    rawDescription !== overview &&
    !overview?.includes(rawDescription.slice(0, 40));

  const { details, freeform } = parseDescriptionBlocks(rawDescription);
  const fabricDetail = product.fabric
    ? { label: "Composition", value: product.fabric }
    : null;
  const mergedDetails = fabricDetail
    ? [fabricDetail, ...details.filter((d) => !/^composition$/i.test(d.label))]
    : details;

  const hasContent = overview || mergedDetails.length || freeform.length || showRaw;
  if (!hasContent) return null;

  const previewDetails = mergedDetails.slice(0, 4);
  const moreDetails = mergedDetails.slice(4);

  return (
    <section className="mt-5 rounded-[1.5rem] border border-line bg-paper p-5 shadow-sm shadow-black/[0.02] sm:rounded-[1.75rem] sm:p-6">
      <div className="flex items-center gap-2">
        <Tag className="h-4 w-4 text-accent" />
        <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted">Product details</h2>
      </div>

      {overview && (
        <blockquote className="mt-4 rounded-2xl border border-accent/15 bg-gradient-to-br from-accent-soft/80 to-stone/60 px-4 py-4 text-sm leading-relaxed text-ink sm:px-5 sm:py-5 sm:text-[15px]">
          <p className="font-medium">{overview}</p>
        </blockquote>
      )}

      {previewDetails.length > 0 && (
        <dl className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {previewDetails.map((item) => (
            <div
              key={item.label}
              className="rounded-xl bg-stone/80 px-3.5 py-3 ring-1 ring-line/60 transition hover:bg-stone"
            >
              <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">{item.label}</dt>
              <dd className="mt-1 text-sm font-semibold leading-snug text-ink">{item.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {(moreDetails.length > 0 || showRaw || freeform.length > 0) && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-xl bg-stone/60 px-4 py-3 text-left text-[11px] font-bold uppercase tracking-[0.14em] text-ink ring-1 ring-line/80 transition hover:bg-stone"
            aria-expanded={open}
          >
            {open ? "Hide full details" : "View full details"}
            <ChevronDown className={cn("h-4 w-4 text-muted transition", open && "rotate-180")} />
          </button>

          {open && (
            <div className="mt-3 space-y-3 animate-fade-up">
              {moreDetails.length > 0 && (
                <dl className="grid gap-2.5 sm:grid-cols-2">
                  {moreDetails.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl bg-stone/50 px-3.5 py-3 ring-1 ring-line/50"
                    >
                      <dt className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                        {item.label}
                      </dt>
                      <dd className="mt-1 text-sm font-medium leading-relaxed text-ink">{item.value}</dd>
                    </div>
                  ))}
                </dl>
              )}

              {freeform.length > 0 && (
                <ul className="space-y-2 rounded-xl bg-stone/40 px-4 py-3 text-sm leading-relaxed text-muted ring-1 ring-line/50">
                  {freeform.map((line, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              )}

              {showRaw && (
                <div className="rounded-xl bg-stone/40 px-4 py-4 text-sm leading-relaxed text-muted ring-1 ring-line/50 whitespace-pre-line">
                  {rawDescription}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
