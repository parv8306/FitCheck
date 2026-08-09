import { cn } from "../lib/utils";
import { UNIT_MODES, useUnitMode } from "../context/UnitContext";

const OPTIONS = [
  { value: UNIT_MODES.INCHES, label: "In" },
  { value: UNIT_MODES.CM, label: "Cm" },
  { value: UNIT_MODES.BOTH, label: "Both" },
];

/** In | Cm for height / body measurement inputs (separate from display toggle). */
export function BodyInputUnitToggle({ value, onChange, className }) {
  return (
    <div className={cn("flex rounded-full bg-stone p-0.5 ring-1 ring-line", className)}>
      {[
        { value: "in", label: "In" },
        { value: "cm", label: "Cm" },
      ].map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider transition",
            value === opt.value ? "bg-deep text-paper shadow-sm" : "text-muted hover:text-ink"
          )}
          aria-pressed={value === opt.value}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function UnitToggle({ className, compact }) {
  const { unitMode, setUnitMode } = useUnitMode();

  return (
    <div
      className={cn(
        "flex items-center gap-2",
        compact ? "gap-1.5" : "gap-2",
        className
      )}
    >
      {!compact && (
        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
          Units
        </span>
      )}
      <div className="flex rounded-full bg-stone p-0.5 ring-1 ring-line">
        {OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setUnitMode(opt.value)}
            className={cn(
              "rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition",
              compact && "px-2 py-0.5",
              unitMode === opt.value
                ? "bg-deep text-paper shadow-sm"
                : "text-muted hover:text-ink"
            )}
            aria-pressed={unitMode === opt.value}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
