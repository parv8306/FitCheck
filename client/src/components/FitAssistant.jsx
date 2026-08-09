import { useState } from "react";
import { Sparkles } from "lucide-react";
import { api } from "../api/client";
import { cn } from "../lib/utils";

export function FitAssistant({ productId, productName }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onAsk(e) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;

    setLoading(true);
    setError("");
    try {
      const data = await api.ragAsk({ question: q, productId });
      setAnswer(data.answer || "No answer available.");
    } catch (err) {
      setError(err.message || "Could not get an answer.");
      setAnswer("");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-stone/40 p-4">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
        <Sparkles className="h-3.5 w-3.5 text-accent" />
        Fit assistant
      </div>
      <p className="mt-1 text-xs text-muted">
        Ask about fit, sizing up/down, or how {productName} might feel.
      </p>

      <form onSubmit={onAsk} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="e.g. Should I size up if I like a relaxed fit?"
          className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 py-2.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className={cn(
            "shrink-0 rounded-xl px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider transition",
            loading || !question.trim()
              ? "cursor-not-allowed bg-line text-muted"
              : "bg-deep text-paper hover:bg-ink"
          )}
        >
          {loading ? "Thinking…" : "Ask"}
        </button>
      </form>

      {error && <p className="mt-3 text-sm text-vibrant">{error}</p>}
      {answer && (
        <p className="mt-3 text-sm leading-relaxed text-ink">{answer}</p>
      )}
    </div>
  );
}
