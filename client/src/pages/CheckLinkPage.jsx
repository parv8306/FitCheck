import { Layout } from "../components/Layout";
import { LinkFitChecker } from "../components/LinkFitChecker";
import { FitTabs } from "../components/FitTabs";
import { Link } from "react-router-dom";
import { ClipboardPaste, Link2, Ruler, Sparkles, Store } from "lucide-react";

const STEPS = [
  {
    icon: ClipboardPaste,
    title: "Paste a product URL",
    body: "Copy the link from any product page on a supported store — the full URL from your browser bar.",
  },
  {
    icon: Ruler,
    title: "We match your measurements",
    body: "FitCheck reads the item details and compares them to your saved fit profile (chest, waist, hip, shoulder).",
  },
  {
    icon: Sparkles,
    title: "Get your recommended size",
    body: "See your best size, how each option fits, and whether to size up or down before you checkout elsewhere.",
  },
];

const DETAILS = [
  {
    q: "What is Check a link?",
    a: "A size advisor for products outside our shop. Paste any supported product URL and get the same fit intelligence you see on FitCheck items — without leaving your favorite stores.",
  },
  {
    q: "Which stores work?",
    a: "Most Shopify-powered fashion stores work today. Paste the full product page URL (not a homepage or collection link). If a store isn't supported yet, we'll let you know.",
  },
  {
    q: "Do I need a fit profile?",
    a: "Yes — one quick setup with your measurements unlocks personalized size advice on any link you check.",
  },
];

export default function CheckLinkPage() {
  return (
    <Layout>
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="animate-rise relative overflow-hidden rounded-[1.75rem] border border-line bg-deep text-paper shadow-lg shadow-deep/10">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-accent/12 via-accent/5 to-transparent" />
          <div className="relative z-10 p-6 sm:p-8">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
              <Link2 className="h-6 w-6 text-accent" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
                Check any product link
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-paper/80 sm:text-[15px]">
                Shopping on another site? Paste the product URL and we&apos;ll tell you which size fits your
                body — using your measurements, not guesswork.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <div
                key={step.title}
                className="rounded-2xl bg-white/8 p-4 ring-1 ring-white/10 backdrop-blur-sm"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/90 text-[10px] font-bold text-paper">
                    {i + 1}
                  </span>
                  <step.icon className="h-4 w-4 text-accent" />
                </div>
                <p className="mt-3 text-sm font-bold text-paper">{step.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-paper/65">{step.body}</p>
              </div>
            ))}
          </div>
          </div>
        </div>

        <div className="mt-6">
          <FitTabs />
        </div>

        <div className="mt-8 animate-rise-delay">
          <LinkFitChecker embedded showGuide={false} />
        </div>

        <section className="mt-10 space-y-4 animate-fade-up">
          <div className="flex items-center gap-2">
            <Store className="h-4 w-4 text-accent" />
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">Good to know</h2>
          </div>

          <div className="space-y-3">
            {DETAILS.map((item) => (
              <details
                key={item.q}
                className="group rounded-2xl border border-line bg-paper p-4 shadow-sm shadow-black/[0.02] open:bg-stone/40 sm:p-5"
              >
                <summary className="cursor-pointer list-none text-sm font-bold text-ink [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center justify-between gap-3">
                    {item.q}
                    <span className="text-muted transition group-open:rotate-180">▾</span>
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{item.a}</p>
              </details>
            ))}
          </div>

          <p className="text-center text-xs text-muted">
            Already in our shop?{" "}
            <Link
              to="/shop"
              className="font-semibold text-ink underline decoration-accent/40 underline-offset-2 hover:text-accent"
            >
              Browse FitCheck
            </Link>
            {" "}— fit scores are built in on every product page.
          </p>
        </section>
      </div>
    </Layout>
  );
}
