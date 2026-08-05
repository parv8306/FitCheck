import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../lib/utils";

export function ProductImageGallery({ images, alt, className }) {
  const mainRef = useRef(null);
  const thumbsRef = useRef(null);
  const [active, setActive] = useState(0);
  const count = images.length;

  useEffect(() => {
    setActive(0);
    if (mainRef.current) mainRef.current.scrollLeft = 0;
  }, [images]);

  const scrollMainTo = useCallback(
    (index) => {
      const el = mainRef.current;
      if (!el || count === 0) return;
      const i = Math.max(0, Math.min(index, count - 1));
      el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
      setActive(i);
    },
    [count]
  );

  function onMainScroll() {
    const el = mainRef.current;
    if (!el || count === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== active && idx >= 0 && idx < count) setActive(idx);
  }

  function scrollThumbs(dir) {
    const el = thumbsRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.min(200, el.clientWidth * 0.65), behavior: "smooth" });
  }

  if (!count) {
    return (
      <div className={cn("aspect-[3/4] bg-stone", className)} aria-hidden />
    );
  }

  const showControls = count > 1;

  return (
    <div className={cn("space-y-3", className)}>
      <div className="relative">
        <div
          ref={mainRef}
          onScroll={onMainScroll}
          className="scrollbar-thin flex aspect-[3/4] snap-x snap-mandatory overflow-x-auto overflow-y-hidden rounded-2xl bg-stone ring-1 ring-line/60"
          style={{ WebkitOverflowScrolling: "touch" }}
          aria-label="Product images"
        >
          {images.map((src, i) => (
            <div
              key={`${src}-${i}`}
              className="relative h-full w-full shrink-0 snap-center snap-always"
              aria-hidden={i !== active}
            >
              <img
                src={src}
                alt={i === 0 ? alt : `${alt} — view ${i + 1}`}
                className="h-full w-full object-cover"
                draggable={false}
              />
            </div>
          ))}
        </div>

        {showControls && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={() => scrollMainTo(active - 1)}
              disabled={active === 0}
              className={cn(
                "absolute left-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-paper/90 text-ink shadow-md ring-1 ring-line backdrop-blur-sm transition hover:bg-paper disabled:pointer-events-none disabled:opacity-30 sm:left-3 sm:h-10 sm:w-10",
                active === 0 && "opacity-0"
              )}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={() => scrollMainTo(active + 1)}
              disabled={active === count - 1}
              className={cn(
                "absolute right-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-paper/90 text-ink shadow-md ring-1 ring-line backdrop-blur-sm transition hover:bg-paper disabled:pointer-events-none disabled:opacity-30 sm:right-3 sm:h-10 sm:w-10",
                active === count - 1 && "opacity-0"
              )}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span
              className="absolute bottom-3 right-3 rounded-full bg-deep/75 px-2.5 py-1 text-[10px] font-bold tabular-nums text-paper backdrop-blur-sm"
              aria-live="polite"
            >
              {active + 1} / {count}
            </span>
          </>
        )}
      </div>

      {showControls && (
        <div className="relative">
          <button
            type="button"
            aria-label="Scroll thumbnails left"
            onClick={() => scrollThumbs(-1)}
            className="absolute -left-1 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-paper text-ink shadow ring-1 ring-line transition hover:bg-accent hover:text-paper sm:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Scroll thumbnails right"
            onClick={() => scrollThumbs(1)}
            className="absolute -right-1 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-paper text-ink shadow ring-1 ring-line transition hover:bg-accent hover:text-paper sm:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          <div
            ref={thumbsRef}
            className="scrollbar-thin flex gap-2 overflow-x-auto px-0.5 pb-1 pt-0.5 snap-x snap-mandatory"
            style={{ WebkitOverflowScrolling: "touch" }}
          >
            {images.map((src, i) => (
              <button
                key={`thumb-${src}-${i}`}
                type="button"
                aria-label={`View image ${i + 1}`}
                aria-current={active === i}
                onClick={() => scrollMainTo(i)}
                className={cn(
                  "h-20 w-16 shrink-0 snap-start overflow-hidden rounded-xl ring-2 transition",
                  active === i
                    ? "ring-accent opacity-100 shadow-md shadow-accent/20"
                    : "ring-transparent opacity-65 hover:opacity-100"
                )}
              >
                <img src={src} alt="" className="h-full w-full object-cover" draggable={false} />
              </button>
            ))}
          </div>

          <p className="mt-1 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-muted sm:hidden">
            swipe to browse →
          </p>
        </div>
      )}
    </div>
  );
}
