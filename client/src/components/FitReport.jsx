import { CheckCircle2, AlertTriangle, HelpCircle, Ruler } from "lucide-react";
import { cn, displayBrandName } from "../lib/utils";
import { formatLength, formatLengthRange } from "../lib/units";
import { useUnitMode } from "../context/UnitContext";
import { UnitToggle } from "./UnitToggle";

const LABEL_META = {
  PERFECT: {
    text: "text-emerald-800",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    bar: "bg-emerald-600",
    hint: "This size matches your measurements closely.",
    icon: CheckCircle2,
  },
  GOOD: {
    text: "text-sky-800",
    bg: "bg-sky-50",
    border: "border-sky-200",
    bar: "bg-sky-600",
    hint: "A comfortable match — slight room either way.",
    icon: CheckCircle2,
  },
  TIGHT: {
    text: "text-orange-800",
    bg: "bg-orange-50",
    border: "border-orange-200",
    bar: "bg-orange-500",
    hint: "This size runs small on you — consider sizing up.",
    icon: AlertTriangle,
  },
  LOOSE: {
    text: "text-violet-800",
    bg: "bg-violet-50",
    border: "border-violet-200",
    bar: "bg-violet-500",
    hint: "This size runs big on you — consider sizing down.",
    icon: AlertTriangle,
  },
  UNKNOWN: {
    text: "text-stone-500",
    bg: "bg-stone-50",
    border: "border-stone-200",
    bar: "bg-stone-300",
    hint: "Not enough measurement data for this size.",
    icon: HelpCircle,
  },
};

function DimensionBar({ dim, unitMode }) {
  const style = LABEL_META[dim.label] || LABEL_META.UNKNOWN;
  const Icon = style.icon;
  const clamped = Math.max(-100, Math.min(100, dim.deviationPct));
  const pointerPct = 50 + clamped / 2;
  const isFoot = dim.dimension === "foot";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold capitalize text-ink">
          {isFoot ? "Shoe size (UK)" : dim.dimension}
        </span>
        <span className={cn("flex items-center gap-1 text-xs font-semibold uppercase tracking-wide", style.text)}>
          <Icon className="h-3.5 w-3.5" />
          {dim.label.charAt(0) + dim.label.slice(1).toLowerCase()}
        </span>
      </div>
      <div className="relative h-2.5 overflow-hidden rounded-full bg-stone">
        <div className="absolute inset-y-0 left-[30%] right-[30%] bg-accent/25" title="Ideal range" />
        <div
          className={cn(
            "absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-white shadow-sm",
            style.bar
          )}
          style={{ left: `calc(${pointerPct}% - 7px)` }}
        />
      </div>
      <div className="flex flex-col gap-0.5 text-[11px] text-muted sm:flex-row sm:justify-between">
        <span>
          You:{" "}
          <strong className="text-ink">
            {isFoot ? `UK ${dim.userValue}` : formatLength(dim.userValue, unitMode)}
          </strong>
        </span>
        <span>
          Size chart:{" "}
          <strong className="text-ink">
            {isFoot ? `UK ${dim.min}` : formatLengthRange(dim.min, dim.max, unitMode)}
          </strong>
        </span>
      </div>
    </div>
  );
}

const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL", "4XL"];

function sortSizes(sizes) {
  return [...sizes].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(String(a.sizeLabel).toUpperCase());
    const ib = SIZE_ORDER.indexOf(String(b.sizeLabel).toUpperCase());
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    const na = Number(a.sizeLabel);
    const nb = Number(b.sizeLabel);
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return String(a.sizeLabel).localeCompare(String(b.sizeLabel));
  });
}

export function FitReport({
  productName,
  brandName,
  recommended,
  allSizes,
  selectedSize,
  onSelectSize,
}) {
  const { unitMode } = useUnitMode();

  if (!recommended) {
    return (
      <div className="border border-line bg-stone p-6 text-center text-sm text-muted">
        Not enough data to compute a fit score for this item.
      </div>
    );
  }

  const ordered = sortSizes(allSizes);
  const active = ordered.find((s) => s.sizeLabel === selectedSize) ?? recommended;
  const style = LABEL_META[active.overallLabel] || LABEL_META.UNKNOWN;
  const Icon = style.icon;

  return (
    <div className="overflow-hidden border border-line bg-paper">
      <div className={cn("border-b p-5", style.bg, style.border)}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
            <Ruler className="h-3.5 w-3.5" />
            Size advice
            {brandName ? <span>· {displayBrandName(brandName)}</span> : null}
          </div>
          <UnitToggle compact />
        </div>
        <p className="mt-1 text-sm text-muted">{productName}</p>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted">Best for you</p>
            <p className="font-display text-5xl tracking-wide text-ink">{recommended.sizeLabel}</p>
            <p className={cn("mt-1 flex items-center gap-1.5 text-sm font-semibold", LABEL_META[recommended.overallLabel]?.text)}>
              <CheckCircle2 className="h-4 w-4" />
              Recommended · {recommended.overallLabel.charAt(0) + recommended.overallLabel.slice(1).toLowerCase()} fit
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wider text-muted">Selected · {active.sizeLabel}</p>
            <p className={cn("mt-1 flex items-center justify-end gap-1.5 text-lg font-bold", style.text)}>
              <Icon className="h-5 w-5" />
              {active.overallLabel.charAt(0) + active.overallLabel.slice(1).toLowerCase()}
            </p>
            <p className="text-xs text-muted">Fit score {active.overallScore}/100</p>
          </div>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">{style.hint}</p>
      </div>

      <div className="space-y-5 p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
          How {active.sizeLabel} fits your body
        </p>
        {active.dimensions.length === 0 ? (
          <p className="text-sm text-muted">No chart measurements for this size.</p>
        ) : (
          active.dimensions.map((dim) => (
            <DimensionBar key={dim.dimension} dim={dim} unitMode={unitMode} />
          ))
        )}
      </div>

      {ordered.length > 1 && (
        <div className="border-t border-line p-5">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
            Compare sizes
          </p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {ordered.map((s) => {
              const sStyle = LABEL_META[s.overallLabel] || LABEL_META.UNKNOWN;
              const isActive = s.sizeLabel === (selectedSize ?? recommended.sizeLabel);
              const isBest = s.sizeLabel === recommended.sizeLabel;
              return (
                <button
                  key={s.sizeLabel}
                  type="button"
                  onClick={() => onSelectSize?.(s.sizeLabel)}
                  className={cn(
                    "border px-3 py-2.5 text-left transition",
                    isActive ? "border-deep bg-deep text-paper" : cn("border-line hover:border-accent", sStyle.bg)
                  )}
                >
                  <div className={cn("text-sm font-bold", isActive ? "text-paper" : "text-ink")}>
                    {s.sizeLabel}
                    {isBest && !isActive ? (
                      <span className="ml-1 text-[9px] font-semibold uppercase text-accent">best</span>
                    ) : null}
                  </div>
                  <div className={cn("text-[10px] font-semibold uppercase", isActive ? "text-paper/70" : sStyle.text)}>
                    {s.overallLabel.charAt(0) + s.overallLabel.slice(1).toLowerCase()}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
