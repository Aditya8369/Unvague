import { useEffect, useMemo, useRef } from 'react';
import { SAMPLE_REQUESTS } from '../engine/samples';
import type { BriefItem } from '../types/brief';

interface SourcePaneProps {
  sourceText: string;
  analyzedText: string;
  items: BriefItem[];
  selectedItemId: string | null;
  isAnalyzing: boolean;
  llmEnabled: boolean;
  analysisNotice: string | null;
  truncatedWarning: boolean;
  onSourceChange: (text: string) => void;
  onSelectSample: (text: string) => void;
  onAnalyze: () => void;
  onToggleLlm: (enabled: boolean) => void;
  onClearAll: () => void;
  onSelectItem: (id: string | null) => void;
}

interface TextSegment {
  key: string;
  text: string;
  isSelected: boolean;
  isQuoted: boolean;
  matchingItemId: string | null;
  status: BriefItem['status'] | null;
}

/**
 * Splits `text` into non-overlapping segments so repeated and overlapping
 * quote ranges can be rendered safely as plain React text nodes (no HTML injection).
 */
export function buildHighlightSegments(
  text: string,
  items: BriefItem[],
  selectedItemId: string | null,
): TextSegment[] {
  if (!text) return [];

  const quotedItems = items.filter(
    (item) =>
      item.origin === 'source' &&
      item.status !== 'missing' &&
      item.start >= 0 &&
      item.end > item.start &&
      item.end <= text.length,
  );

  if (quotedItems.length === 0) {
    return [
      {
        key: 'plain-0',
        text,
        isSelected: false,
        isQuoted: false,
        matchingItemId: null,
        status: null,
      },
    ];
  }

  const boundaries = new Set<number>([0, text.length]);
  for (const item of quotedItems) {
    boundaries.add(item.start);
    boundaries.add(item.end);
  }

  const sorted = Array.from(boundaries).sort((a, b) => a - b);
  const segments: TextSegment[] = [];

  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i]!;
    const end = sorted[i + 1]!;
    if (start >= end) continue;

    const covering = quotedItems.filter((item) => item.start <= start && item.end >= end);
    const selectedMatch = covering.find((item) => item.id === selectedItemId) ?? null;
    const primary = selectedMatch ?? covering[0] ?? null;

    segments.push({
      key: `seg-${start}-${end}`,
      text: text.slice(start, end),
      isSelected: selectedMatch !== null,
      isQuoted: covering.length > 0,
      matchingItemId: primary ? primary.id : null,
      status: primary ? primary.status : null,
    });
  }

  return segments;
}

export function SourcePane({
  sourceText,
  analyzedText,
  items,
  selectedItemId,
  isAnalyzing,
  llmEnabled,
  analysisNotice,
  truncatedWarning,
  onSourceChange,
  onSelectSample,
  onAnalyze,
  onToggleLlm,
  onClearAll,
  onSelectItem,
}: SourcePaneProps) {
  const selectedMarkRef = useRef<HTMLElement | null>(null);

  const segments = useMemo(
    () => buildHighlightSegments(analyzedText, items, selectedItemId),
    [analyzedText, items, selectedItemId],
  );

  useEffect(() => {
    if (selectedItemId && selectedMarkRef.current) {
      selectedMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedItemId]);

  const isSourceOutOfSync = analyzedText.length > 0 && sourceText !== analyzedText;

  return (
    <section
      aria-label="Client message input and source highlights"
      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900 print:hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            1. Client Message
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Paste one raw email, Slack, or WhatsApp message from your client.
          </p>
        </div>
        <button
          type="button"
          onClick={onClearAll}
          className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          Clear all data
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Sample client requests">
        <span className="mr-1 text-xs font-medium text-slate-500 dark:text-slate-400">Samples:</span>
        {SAMPLE_REQUESTS.map((sample) => (
          <button
            key={sample.id}
            type="button"
            onClick={() => onSelectSample(sample.text)}
            title={sample.subtitle}
            className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            {sample.title}
          </button>
        ))}
      </div>

      <div>
        <label htmlFor="client-message-input" className="sr-only">
          Client message text
        </label>
        <textarea
          id="client-message-input"
          rows={7}
          value={sourceText}
          onChange={(e) => onSourceChange(e.target.value)}
          placeholder="e.g., Build a modern website quickly with a contact form. Budget is $3,500..."
          className="w-full resize-y rounded-lg border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>{sourceText.length.toLocaleString()} characters</span>
          {truncatedWarning && (
            <span className="font-medium text-amber-700 dark:text-amber-400">
              Input exceeded 50,000 characters and was truncated for analysis.
            </span>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/60">
        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={llmEnabled}
            onChange={(e) => onToggleLlm(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900"
          />
          <span className="text-xs text-slate-700 dark:text-slate-300">
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              Use optional AI extraction (OpenAI)
            </strong>{' '}
            — Off by default. Enabling sends the pasted client text to a third-party LLM via{' '}
            <code className="rounded bg-slate-200/70 px-1 py-0.5 dark:bg-slate-700">/api/extract</code>. Falls back
            to the local rule-based analyzer on any failure.
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onAnalyze}
          disabled={isAnalyzing}
          className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
        >
          {isAnalyzing ? 'Analyzing…' : 'Analyze'}
        </button>
        {isSourceOutOfSync && (
          <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
            Text edited since last analysis — click Analyze to refresh.
          </span>
        )}
      </div>

      {analysisNotice && (
        <p
          role="status"
          className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
        >
          {analysisNotice}
        </p>
      )}

      {analyzedText.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Source Evidence View
            </h3>
            {selectedItemId && (
              <button
                type="button"
                onClick={() => onSelectItem(null)}
                className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400 focus-visible:outline-2 focus-visible:outline-indigo-600"
              >
                Clear highlight
              </button>
            )}
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
            {segments.map((seg) => {
              if (!seg.isQuoted) {
                return <span key={seg.key}>{seg.text}</span>;
              }

              const baseColor =
                seg.status === 'unclear'
                  ? 'bg-amber-200/70 text-amber-950 dark:bg-amber-500/30 dark:text-amber-100'
                  : 'bg-emerald-200/70 text-emerald-950 dark:bg-emerald-500/30 dark:text-emerald-100';
              const selectedStyle = seg.isSelected
                ? 'ring-2 ring-indigo-600 bg-indigo-200 text-indigo-950 font-medium dark:ring-indigo-400 dark:bg-indigo-500/40 dark:text-white'
                : 'hover:brightness-95';

              return (
                <mark
                  key={seg.key}
                  ref={seg.isSelected ? selectedMarkRef : undefined}
                  data-selected={seg.isSelected ? 'true' : undefined}
                  onClick={() => onSelectItem(seg.matchingItemId)}
                  className={`cursor-pointer rounded px-0.5 transition ${baseColor} ${selectedStyle}`}
                  title="Click to focus this brief item"
                >
                  {seg.text}
                </mark>
              );
            })}
          </p>
        </div>
      )}
    </section>
  );
}
