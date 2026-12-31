import { useEffect, useState } from 'react';
import { BriefPane } from './components/BriefPane';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DraftsModal } from './components/DraftsModal';
import { QuestionsSection } from './components/QuestionsSection';
import { SourcePane } from './components/SourcePane';
import { analyzeClientMessage } from './engine/analyzer';
import { formatBriefMarkdown } from './engine/export';
import { verifyAllQuotes } from './engine/quoteVerify';
import {
  clearAppState,
  DEFAULT_APP_STATE,
  loadAppState,
  loadTheme,
  saveAppState,
  saveTheme,
  type ThemeMode,
} from './state/storage';
import type { AppState, BriefItem, BriefStatus, DeliverableTask } from './types/brief';

function isLlmResponse(
  data: unknown,
): data is { items: BriefItem[]; deliverables: DeliverableTask[] } {
  if (typeof data !== 'object' || data === null) return false;
  const record = data as Record<string, unknown>;
  return Array.isArray(record.items) && Array.isArray(record.deliverables);
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [truncatedWarning, setTruncatedWarning] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisNotice, setAnalysisNotice] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<'reanalyze' | 'clear' | null>(null);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  const runRuleBasedAnalysis = (textToAnalyze: string, notice: string | null = null) => {
    const result = analyzeClientMessage(textToAnalyze);
    setTruncatedWarning(result.truncated);
    setAnalysisNotice(notice);
    setState((prev) => ({
      ...prev,
      sourceText: textToAnalyze,
      analyzedText: textToAnalyze.slice(0, 50_000),
      items: result.items,
      deliverables: result.deliverables,
      hasUserEdits: false,
      selectedItemId: null,
    }));
  };

  const runAnalysis = async (textToAnalyze: string) => {
    if (!state.llmEnabled || !textToAnalyze.trim()) {
      runRuleBasedAnalysis(textToAnalyze, null);
      return;
    }

    setIsAnalyzing(true);
    setAnalysisNotice(null);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 13_000);

    try {
      const response = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: textToAnalyze }),
        signal: controller.signal,
      });

      if (!response.ok) {
        runRuleBasedAnalysis(
          textToAnalyze,
          'Optional AI extraction was unavailable — used local rule-based analyzer instead.',
        );
        return;
      }

      const payload: unknown = await response.json();
      if (!isLlmResponse(payload)) {
        runRuleBasedAnalysis(
          textToAnalyze,
          'Optional AI output failed validation — used local rule-based analyzer instead.',
        );
        return;
      }

      const verifiedItems = verifyAllQuotes(textToAnalyze, payload.items);
      setTruncatedWarning(false);
      setState((prev) => ({
        ...prev,
        sourceText: textToAnalyze,
        analyzedText: textToAnalyze,
        items: verifiedItems,
        deliverables: payload.deliverables,
        hasUserEdits: false,
        selectedItemId: null,
      }));
    } catch {
      runRuleBasedAnalysis(
        textToAnalyze,
        'Optional AI extraction failed or timed out — used local rule-based analyzer instead.',
      );
    } finally {
      clearTimeout(timeout);
      setIsAnalyzing(false);
    }
  };

  const handleAnalyzeClick = () => {
    if (state.hasUserEdits) {
      setPendingAction('reanalyze');
      return;
    }
    runAnalysis(state.sourceText);
  };

  const handleSelectSample = (sampleText: string) => {
    setState((prev) => ({
      ...prev,
      sourceText: sampleText,
    }));
  };

  const handleClearAllClick = () => {
    if (state.sourceText || state.items.length > 0 || state.deliverables.length > 0) {
      setPendingAction('clear');
      return;
    }
    clearAppState();
    setState(DEFAULT_APP_STATE);
    setTruncatedWarning(false);
  };

  const handleConfirmPending = () => {
    if (pendingAction === 'reanalyze') {
      runAnalysis(state.sourceText);
    } else if (pendingAction === 'clear') {
      clearAppState();
      setState(DEFAULT_APP_STATE);
      setTruncatedWarning(false);
    }
    setPendingAction(null);
  };

  const handleUpdateItemValue = (id: string, value: string) => {
    setState((prev) => ({
      ...prev,
      hasUserEdits: true,
      selectedItemId: prev.selectedItemId === id ? null : prev.selectedItemId,
      items: prev.items.map((item) =>
        item.id === id
          ? {
              ...item,
              value,
              origin: 'user',
              quote: '',
              start: -1,
              end: -1,
              status: value === 'To be confirmed' ? 'missing' : 'confirmed',
            }
          : item,
      ),
    }));
  };

  const handleUpdateItemStatus = (id: string, status: BriefStatus) => {
    setState((prev) => ({
      ...prev,
      hasUserEdits: true,
      selectedItemId: prev.selectedItemId === id ? null : prev.selectedItemId,
      items: prev.items.map((item) =>
        item.id === id
          ? {
              ...item,
              status,
              origin: 'user',
              quote: '',
              start: -1,
              end: -1,
            }
          : item,
      ),
    }));
  };

  const handleAddDeliverable = (text: string) => {
    setState((prev) => ({
      ...prev,
      hasUserEdits: true,
      deliverables: [
        ...prev.deliverables,
        {
          id: `user-deliv-${Date.now()}`,
          text,
          done: false,
          origin: 'user',
        },
      ],
    }));
  };

  const handleToggleDeliverable = (id: string) => {
    setState((prev) => ({
      ...prev,
      hasUserEdits: true,
      deliverables: prev.deliverables.map((d) =>
        d.id === id ? { ...d, done: !d.done } : d,
      ),
    }));
  };

  const handleEditDeliverable = (id: string, text: string) => {
    setState((prev) => ({
      ...prev,
      hasUserEdits: true,
      deliverables: prev.deliverables.map((d) =>
        d.id === id ? { ...d, text, origin: 'user' } : d,
      ),
    }));
  };

  const handleRemoveDeliverable = (id: string) => {
    setState((prev) => ({
      ...prev,
      hasUserEdits: true,
      deliverables: prev.deliverables.filter((d) => d.id !== id),
    }));
  };

  const handleCopyMarkdown = async () => {
    try {
      const md = formatBriefMarkdown(state.items, state.deliverables);
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const hasBrief = state.analyzedText.length > 0 || state.items.length > 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 print:bg-white print:text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900 print:border-none print:bg-white print:px-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Unvague
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Grounded project briefs — every source claim links to an exact quote; gaps stay “To be confirmed”.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {state.hasUserEdits && (
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                Unsaved edits protected
              </span>
            )}
            <div
              role="group"
              aria-label="Theme"
              className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-pressed={theme === 'light'}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Light
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                  theme === 'dark'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Dark
              </button>
            </div>
            {hasBrief && (
              <>
                <button
                  type="button"
                  onClick={() => setDraftsOpen(true)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  Email / WhatsApp Drafts
                </button>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  {copiedMd ? 'Copied Markdown!' : 'Copy Markdown'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                >
                  Save as PDF
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 print:px-0 print:py-2">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2 print:block">
          <SourcePane
            sourceText={state.sourceText}
            analyzedText={state.analyzedText}
            items={state.items}
            selectedItemId={state.selectedItemId}
            isAnalyzing={isAnalyzing}
            llmEnabled={state.llmEnabled}
            analysisNotice={analysisNotice}
            truncatedWarning={truncatedWarning}
            onSourceChange={(text) => setState((prev) => ({ ...prev, sourceText: text }))}
            onSelectSample={handleSelectSample}
            onAnalyze={handleAnalyzeClick}
            onToggleLlm={(enabled) =>
              setState((prev) => ({ ...prev, llmEnabled: enabled }))
            }
            onClearAll={handleClearAllClick}
            onSelectItem={(id) => setState((prev) => ({ ...prev, selectedItemId: id }))}
          />

          <div className="flex flex-col gap-6">
            <BriefPane
              items={state.items}
              deliverables={state.deliverables}
              selectedItemId={state.selectedItemId}
              hasAnalyzed={hasBrief}
              onSelectItem={(id) => setState((prev) => ({ ...prev, selectedItemId: id }))}
              onUpdateItemValue={handleUpdateItemValue}
              onUpdateItemStatus={handleUpdateItemStatus}
              onAddDeliverable={handleAddDeliverable}
              onToggleDeliverable={handleToggleDeliverable}
              onEditDeliverable={handleEditDeliverable}
              onRemoveDeliverable={handleRemoveDeliverable}
            />

            <QuestionsSection items={state.items} />
          </div>
        </div>
      </main>

      <DraftsModal
        open={draftsOpen}
        items={state.items}
        onClose={() => setDraftsOpen(false)}
      />

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingAction === 'reanalyze' ? 'Overwrite your edits?' : 'Clear all data?'}
        description={
          pendingAction === 'reanalyze'
            ? 'You have edited this brief. Re-analyzing will replace your custom edits and deliverables with a fresh extraction.'
            : 'This will remove the pasted client message, brief items, deliverables, and local browser storage.'
        }
        confirmLabel={pendingAction === 'reanalyze' ? 'Re-analyze & overwrite' : 'Clear all data'}
        onConfirm={handleConfirmPending}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
}
