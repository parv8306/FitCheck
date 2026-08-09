import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { api } from "../api/client";
import { cn } from "../lib/utils";

function useAutoHeight(ref, value, maxHeight = 280) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(el.scrollHeight, maxHeight);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [value, maxHeight, ref]);
}

const QUICK_PROMPTS = [
  "Will my usual size fit?",
  "Should I size up?",
  "Is it true to size?",
  "How baggy is it?",
];

export function FitAssistant({ productId, productName }) {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const answerRef = useRef(null);

  useAutoHeight(inputRef, question, 160);
  useAutoHeight(answerRef, answer, 480);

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

  function askPrompt(prompt) {
    setQuestion(prompt);
    inputRef.current?.focus();
  }

  function onKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!loading && question.trim()) {
        e.currentTarget.form?.requestSubmit();
      }
    }
  }

  return (
    <div className="rounded-2xl border border-line bg-stone/40 p-4">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted">
        <Sparkles className="h-3.5 w-3.5 text-accent" />
        Fit assistant
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Ask anything about how {productName} will fit — in your own words.
      </p>

      <div className="mt-2 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => askPrompt(prompt)}
            className="rounded-full border border-line bg-paper px-2.5 py-1 text-[10px] font-medium text-muted transition hover:border-accent/40 hover:text-ink"
          >
            {prompt}
          </button>
        ))}
      </div>

      <form onSubmit={onAsk} className="mt-3 flex flex-col gap-2">
        <textarea
          ref={inputRef}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="e.g. I have a 32 waist — will size M work?"
          rows={1}
          className="min-h-[2.75rem] w-full resize-none overflow-hidden rounded-xl border border-line bg-paper px-3 py-2.5 text-sm leading-relaxed text-ink placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className={cn(
            "self-end rounded-xl px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider transition sm:self-auto",
            loading || !question.trim()
              ? "cursor-not-allowed bg-line text-muted"
              : "bg-deep text-paper hover:bg-ink"
          )}
        >
          {loading ? "Thinking…" : "Ask"}
        </button>
      </form>

      {error && (
        <p className="mt-3 text-sm leading-relaxed text-vibrant whitespace-pre-wrap break-words">
          {error}
        </p>
      )}
      {answer && (
        <div
          ref={answerRef}
          className="mt-3 min-h-[2.5rem] resize-none overflow-hidden rounded-xl border border-line bg-paper px-3 py-3 text-sm leading-relaxed text-ink whitespace-pre-wrap break-words"
        >
          {answer}
        </div>
      )}
    </div>
  );
}
