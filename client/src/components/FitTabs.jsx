import { Link, useLocation } from "react-router-dom";
import { cn } from "../lib/utils";

const TABS = [
  { to: "/onboarding", label: "My fit", end: true },
  { to: "/onboarding/link", label: "Check a link", end: false },
];

export function FitTabs() {
  const location = useLocation();

  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-thin">
      {TABS.map((tab) => {
        const active = tab.end
          ? location.pathname === tab.to
          : location.pathname.startsWith(tab.to);
        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={cn(
              "shrink-0 rounded-full px-5 py-2.5 text-[10px] font-bold uppercase tracking-wider transition",
              active
                ? "bg-deep text-paper"
                : "bg-white text-muted ring-1 ring-line hover:text-ink"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
