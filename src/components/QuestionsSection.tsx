import { useState } from 'react';
import {
  extractPrioritizedQuestions,
  formatQuestionsText,
} from '../engine/export';
import type { BriefItem, BriefPriority } from '../types/brief';

interface QuestionsSectionProps {
  items: BriefItem[];
}

const PRIORITY_STYLE: Record<BriefPriority, { label: string; classes: string }> = {
  high: {
    label: 'High',
    classes:
      'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
  medium: {
    label: 'Medium',
    classes:
      'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
  low: {
    label: 'Low',
    classes:
      'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
};

export function QuestionsSection({ items }: QuestionsSectionProps) {
  const [copied, setCopied] = useState(false);
  const questions = extractPrioritizedQuestions(items);

  if (items.length === 0) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatQuestionsText(questions));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <section
      aria-label="Prioritized client questions"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900 print:border-none print:bg-white print:p-0 print:shadow-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            3. Prioritized Client Questions ({questions.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ordered by risk impact so you can clarify scope before quoting.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          disabled={questions.length === 0}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 print:hidden"
        >
          {copied ? 'Copied!' : 'Copy questions'}
        </button>
      </div>

      {questions.length === 0 ? (
        <p className="mt-3 text-sm text-emerald-700 dark:text-emerald-400">
          All fields are confirmed — no follow-up questions needed.
        </p>
      ) : (
        <ol className="mt-3 space-y-2.5">
          {questions.map((q) => {
            const badge = PRIORITY_STYLE[q.priority];
            return (
              <li
                key={q.id}
                className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <span
                  className={`mt-0.5 shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.classes}`}
                >
                  {badge.label}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{q.label}</p>
                  <p className="mt-0.5 text-sm text-slate-900 dark:text-slate-100">{q.question}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
