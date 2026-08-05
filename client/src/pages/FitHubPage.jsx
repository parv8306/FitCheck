import { Link, useLocation } from "react-router-dom";
import { Layout } from "../components/Layout";
import OnboardingPage from "./OnboardingPage";
import { LinkFitChecker } from "../components/LinkFitChecker";
import { cn } from "../lib/utils";

const TABS = [
  { to: "/onboarding", label: "My fit", end: true },
  { to: "/onboarding/link", label: "Check a link", end: false },
];

export default function FitHubPage() {
  const location = useLocation();
  const isLink = location.pathname.endsWith("/link");

  return (
    <Layout>
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        <p className="section-label text-accent">Fit tab</p>
        <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Size intel
        </h1>
        <p className="mt-2 text-sm text-muted">
          Your measurements — or paste any product URL from another site.
        </p>

        <div className="mt-6 flex gap-2 overflow-x-auto scrollbar-thin">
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

        <div className="mt-8">
          {isLink ? (
            <>
              <div className="mb-6 rounded-2xl border border-line bg-stone/50 p-4 sm:p-5">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted">Check a link</p>
                <p className="mt-1 font-display text-xl font-extrabold text-ink">Paste any product URL</p>
                <p className="mt-2 text-sm text-muted">
                  Get your size on items from supported stores — we match the product to your fit profile.
                </p>
              </div>
              <LinkFitChecker embedded />
            </>
          ) : (
            <OnboardingInner />
          )}
        </div>
      </div>
    </Layout>
  );
}

/** Onboarding without duplicate Layout wrapper */
function OnboardingInner() {
  return <OnboardingPage bare />;
}
