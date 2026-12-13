import { useState } from "react";
import { MoreHorizontal, X } from "lucide-react";
import { SummarizeIcon } from "@/components/Logo";

// A long feed post with the Feedbite summary panel open on it, styled to
// match the real extension panel (extension/styles.css).

const POST = `Six months ago we moved our pricing page from three plans to two. Everyone on the team had an opinion, so we ran it as a proper test instead of a redesign.

What we changed: dropped the middle plan, moved its two most-used features into Starter, and put annual billing first.

What happened over 14 weeks:
Trial-to-paid went from 9.1% to 11.4%.
Average revenue per account dipped 6% in the first month, then recovered by week ten.
Support tickets about "which plan do I need" fell by about two thirds.

What surprised me: the people who used to pick the middle plan didn't downgrade. Most went to Pro, because the comparison finally made sense.

What I'd do differently: we should have told sales two weeks earlier. They found out from customers.

If you're stuck debating plan tiers internally, test it. The argument took longer than the experiment.`;

type Style = "tldr" | "takeaways" | "verdict";

const STYLES: { id: Style; label: string }[] = [
  { id: "tldr", label: "TL;DR" },
  { id: "takeaways", label: "Takeaways" },
  { id: "verdict", label: "Worth reading?" },
];

const SUMMARIES: Record<Style, { tldr: string; details?: string; points?: string[]; score?: number; reason?: string; hype?: string }> = {
  tldr: {
    tldr: "Cutting from three pricing plans to two raised trial-to-paid from 9.1% to 11.4% over 14 weeks.",
    details: "Revenue per account dipped 6% at first and recovered by week ten. Plan-choice tickets fell by about two thirds, and middle-plan buyers mostly moved up to Pro.",
  },
  takeaways: {
    tldr: "Two pricing plans beat three in a 14-week test.",
    points: [
      "Trial-to-paid rose from 9.1% to 11.4%",
      "Revenue per account dipped 6%, recovered by week ten",
      "Plan-choice support tickets fell by about two thirds",
      "Tell sales before customers notice the change",
    ],
  },
  verdict: {
    tldr: "A pricing test with real numbers and a clear result.",
    score: 4,
    reason: "Concrete data and one honest lesson. Worth reading if you own pricing.",
    hype: "low",
  },
};

const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

const summaryWords = (s: (typeof SUMMARIES)[Style]) =>
  wordCount([s.tldr, s.details, ...(s.points ?? []), s.reason].filter(Boolean).join(" "));

const HeroPreview = () => {
  const [style, setStyle] = useState<Style>("tldr");
  const summary = SUMMARIES[style];

  return (
    <div className="relative">
      {/* Style switch: the three real summary styles */}
      <div
        role="tablist"
        aria-label="Summary style"
        className="mb-4 inline-flex rounded-lg border border-hairline bg-sheet p-1 shadow-small"
      >
        {STYLES.map((s) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={style === s.id}
            onClick={() => setStyle(s.id)}
            className={`h-8 rounded-md px-3 text-[13px] font-medium transition-colors duration-150 ${
              style === s.id ? "bg-raised text-ink" : "text-ink-3 hover:text-ink"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* The feed post */}
      <article className="rounded-2xl border border-hairline bg-sheet p-5 shadow-float">
        <header className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-raised text-sm font-medium text-ink-2"
          >
            PN
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink">Priya Nair</p>
            <p className="truncate text-[13px] text-ink-3">Head of Growth at Ledgerline · 3h</p>
          </div>
          <div className="flex items-center gap-1">
            <span className="inline-flex h-8 items-center gap-1.5 rounded-md bg-raised px-2.5 text-[13px] font-medium text-ink">
              <SummarizeIcon className="h-4 w-4" />
              Summarize
            </span>
            <span className="flex h-8 w-8 items-center justify-center text-ink-3">
              <MoreHorizontal className="h-4 w-4" strokeWidth={1.5} />
            </span>
          </div>
        </header>

        <div className="relative mt-4">
          <p className="line-clamp-[9] whitespace-pre-line text-sm leading-[1.6] text-ink-2">{POST}</p>
          <span className="text-[13px] text-ink-3">…more</span>
        </div>
      </article>

      {/* The Feedbite panel, pinned under the Summarize button as in the extension */}
      <div
        key={style}
        role="dialog"
        aria-label="Feedbite post summary"
        className="fade-rise relative mx-4 -mt-24 rounded-xl border border-hairline bg-sheet shadow-float sm:absolute sm:right-6 sm:top-[124px] sm:mx-0 sm:mt-0 sm:w-[340px]"
      >
        <div className="flex h-11 items-center justify-between border-b border-hairline pl-4 pr-2">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-medium text-ink">Summary</span>
            <span className="font-mono text-xs text-ink-3 tabular-nums">
              {wordCount(POST)} → {summaryWords(summary)} words
            </span>
          </div>
          <span className="flex h-7 w-7 items-center justify-center rounded-md text-ink-3">
            <X className="h-4 w-4" strokeWidth={1.5} />
          </span>
        </div>

        <div className="p-4">
          <div className="margin-rule space-y-3">
            {summary.score && (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-[13px] text-ink-2">
                  Worth reading
                  <span className="flex gap-0.5" aria-label={`${summary.score} out of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span
                        key={n}
                        className={`h-3 w-1.5 rounded-sm ${n <= summary.score! ? "bg-pencil" : "bg-raised"}`}
                      />
                    ))}
                  </span>
                  <span className="font-mono text-xs text-ink-3 tabular-nums">{summary.score}/5</span>
                </div>
                <span className="text-xs text-ink-3">Hype: {summary.hype}</span>
              </div>
            )}

            <p className="text-[15px] font-medium leading-[1.45] text-ink">{summary.tldr}</p>

            {summary.details && <p className="text-sm leading-[1.55] text-ink-2">{summary.details}</p>}
            {summary.reason && <p className="text-sm leading-[1.55] text-ink-2">{summary.reason}</p>}

            {summary.points && (
              <ul className="space-y-1.5">
                {summary.points.map((point) => (
                  <li key={point} className="flex gap-2 text-sm leading-[1.5] text-ink-2">
                    <span aria-hidden="true" className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-ink-3" />
                    {point}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HeroPreview;
