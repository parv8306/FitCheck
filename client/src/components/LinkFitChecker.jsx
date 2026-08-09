import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Link2,
  Loader2,
  ExternalLink,
  Ruler,
  Sparkles,
} from "lucide-react";
import { api } from "../api/client";
import { FitReport } from "../components/FitReport";
import { useAuth } from "../context/AuthContext";
import { cn } from "../lib/utils";

const EXAMPLE_URL = "https://store.com/products/your-item";

const INLINE_STEPS = [
  { icon: ClipboardPaste, label: "Paste URL" },
  { icon: Ruler, label: "Match your fit" },
  { icon: Sparkles, label: "See your size" },
];

export function LinkFitChecker({ embedded = false, showGuide = true }) {
  const { user, hasProfile } = useAuth();
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [selectedSize, setSelectedSize] = useState("");

  async function onCheck(e) {
    e.preventDefault();
    setError("");
    setResult(null);
    const trimmed = url.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const data = await api.fitLink(trimmed);
      setResult(data);
      setSelectedSize(data.recommended?.sizeLabel || "");
    } catch (err) {
      setError(err.message || "Could not check this link");
    } finally {
      setLoading(false);
    }
  }

  if (!user) {
    return (
      <div
        className={cn(
          "overflow-hidden rounded-[1.5rem] border border-line bg-paper shadow-sm shadow-black/[0.03]",
          !embedded && "mx-auto max-w-lg"
        )}
      >
        <div className="border-b border-line bg-gradient-to-br from-stone to-accent-soft/30 p-6 sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-paper ring-1 ring-line">
            <Link2 className="h-7 w-7 text-accent" />
          </div>
          <p className="mt-5 text-center font-display text-2xl font-extrabold tracking-tight text-ink">
            Size advice for any store
          </p>
          <p className="mt-2 text-center text-sm leading-relaxed text-muted">
            Paste a product link from supported stores and get a personalized size recommendation based on your
            body measurements.
          </p>
        </div>

        <div className="grid gap-3 p-6 sm:grid-cols-3 sm:p-8">
          {INLINE_STEPS.map((step) => (
            <div key={step.label} className="rounded-xl bg-stone/80 px-4 py-3 text-center ring-1 ring-line/60">
              <step.icon className="mx-auto h-4 w-4 text-accent" />
              <p className="mt-2 text-[10px] font-bold uppercase tracking-wider text-muted">{step.label}</p>
            </div>
          ))}
        </div>

        <div className="border-t border-line bg-stone/40 px-6 py-5 sm:px-8">
          <p className="text-center text-xs text-muted">Free to use — create an account to get started.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Link to="/login" className="btn-ghost py-3 text-center">Sign in</Link>
            <Link to="/register" className="btn-accent py-3 text-center">Create account</Link>
          </div>
        </div>
      </div>
    );
  }

  if (!hasProfile) {
    return (
      <div
        className={cn(
          "rounded-[1.5rem] border border-line bg-paper p-6 shadow-sm sm:p-8",
          !embedded && "mx-auto max-w-lg"
        )}
      >
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft ring-1 ring-accent/20">
            <Ruler className="h-6 w-6 text-accent" />
          </div>
          <div>
            <p className="font-display text-xl font-extrabold text-ink">One step before you check links</p>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Save your measurements once — height, chest, waist, hip, and shoulder — so we can score any
              product you paste.
            </p>
            <ul className="mt-4 space-y-2 text-sm text-muted">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                Takes about 2 minutes
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                Works on FitCheck products too
              </li>
            </ul>
            <Link
              to="/onboarding"
              className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-accent hover:underline"
            >
              Set up fit profile
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn(!embedded && "mx-auto max-w-2xl")}>
      {showGuide && !result && !loading && (
        <div className="mb-4 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {INLINE_STEPS.map((step, i) => (
            <div
              key={step.label}
              className="flex items-center gap-2 rounded-full bg-stone px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted ring-1 ring-line"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-deep text-[9px] text-paper">
                {i + 1}
              </span>
              <step.icon className="h-3 w-3 text-accent" />
              {step.label}
            </div>
          ))}
        </div>
      )}

      <form
        onSubmit={onCheck}
        className="overflow-hidden rounded-[1.5rem] border border-line bg-paper shadow-sm shadow-black/[0.03] ring-1 ring-black/[0.03]"
      >
        <div className="border-b border-line bg-gradient-to-br from-stone/80 to-accent-soft/20 px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex items-center gap-2">
            <Link2 className="h-4 w-4 text-accent" />
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted">Product link</p>
          </div>
          <p className="mt-2 text-sm text-muted">
            Paste the full URL from a product page — not a homepage or collection.
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <label htmlFor="product-link-url" className="sr-only">Product URL</label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <ClipboardPaste className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                id="product-link-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={EXAMPLE_URL}
                className="w-full rounded-xl border border-line bg-cream py-3.5 pl-11 pr-4 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !url.trim()}
              className="btn-primary shrink-0 disabled:opacity-50 sm:min-w-[9rem]"
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Checking…
                </span>
              ) : (
                "Get my size"
              )}
            </button>
          </div>

          <p className="mt-3 text-xs text-muted">
            Works with most Shopify fashion stores. We read the product details and score sizes against your
            fit profile.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-vibrant/20 bg-vibrant/5 px-4 py-3 text-sm font-medium text-vibrant">
              {error}
            </div>
          )}
        </div>
      </form>

      {!result && !loading && !error && (
        <p className="mt-4 text-center text-xs text-muted">
          Tip: open the product on the store, copy the address bar, and paste it here.
        </p>
      )}

      {result && (
        <div className="mt-6 space-y-4 animate-fade-up">
          <div className="flex gap-4 rounded-[1.25rem] border border-line bg-paper p-4 shadow-sm sm:p-5">
            {result.external?.imageUrl && (
              <img
                src={result.external.imageUrl}
                alt=""
                className="h-20 w-16 shrink-0 rounded-xl object-cover ring-1 ring-line sm:h-24 sm:w-20"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                {result.source === "catalog" ? "In FitCheck catalog" : "External store"}
                {result.external?.vendor ? ` · ${result.external.vendor}` : ""}
              </p>
              <p className="mt-1 font-semibold text-ink line-clamp-2">
                {result.external?.title || result.product?.name}
              </p>
              {result.external?.sizes?.length > 0 && (
                <p className="mt-2 text-xs text-muted">
                  Available sizes: {result.external.sizes.join(" · ")}
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-3">
                {result.catalogSlug && (
                  <Link
                    to={`/product/${result.catalogSlug}`}
                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-accent hover:underline"
                  >
                    View in shop
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
                {result.url && (
                  <a
                    href={result.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted hover:text-ink"
                  >
                    Open original link
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {result.note && (
            <p className="rounded-xl bg-stone/60 px-4 py-3 text-xs leading-relaxed text-muted ring-1 ring-line/60">
              {result.note}
            </p>
          )}

          {result.recommended ? (
            <FitReport
              productName={result.external?.title || result.product?.name}
              brandName={result.product?.brand}
              recommended={result.recommended}
              allSizes={result.allSizes}
              selectedSize={selectedSize}
              onSelectSize={setSelectedSize}
              garmentCategory={result.garmentCategory || result.external?.garmentCategory}
            />
          ) : (
            <div className="rounded-[1.25rem] border border-line bg-stone/50 p-5 text-sm text-muted">
              We found this product but couldn&apos;t calculate a fit score. The size chart may be missing for
              this item type.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
