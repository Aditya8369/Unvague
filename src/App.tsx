import { useEffect, useState } from 'react';
import { BriefPane } from './components/BriefPane';
import { ConfirmDialog } from './components/ConfirmDialog';
import { SourcePane } from './components/SourcePane';
import { analyzeClientMessage } from './engine/analyzer';
import {
  clearAppState,
  DEFAULT_APP_STATE,
  loadAppState,
  saveAppState,
} from './state/storage';
import type { AppState, BriefStatus } from './types/brief';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [truncatedWarning, setTruncatedWarning] = useState(false);
  const [pendingAction, setPendingAction] = useState<'reanalyze' | 'clear' | null>(null);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const runAnalysis = (textToAnalyze: string) => {
    const result = analyzeClientMessage(textToAnalyze);
    setTruncatedWarning(result.truncated);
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 print:border-none print:px-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Unvague</h1>
            <p className="text-xs text-slate-500">
              Grounded project briefs — every source claim links to an exact quote; gaps stay “To be confirmed”.
            </p>
          </div>
          {state.hasUserEdits && (
            <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 print:hidden">
              Unsaved edits protected from overwrite
            </span>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <SourcePane
            sourceText={state.sourceText}
            analyzedText={state.analyzedText}
            items={state.items}
            selectedItemId={state.selectedItemId}
            isAnalyzing={false}
            truncatedWarning={truncatedWarning}
            onSourceChange={(text) => setState((prev) => ({ ...prev, sourceText: text }))}
            onSelectSample={handleSelectSample}
            onAnalyze={handleAnalyzeClick}
            onClearAll={handleClearAllClick}
            onSelectItem={(id) => setState((prev) => ({ ...prev, selectedItemId: id }))}
          />

          <BriefPane
            items={state.items}
            deliverables={state.deliverables}
            selectedItemId={state.selectedItemId}
            hasAnalyzed={state.analyzedText.length > 0 || state.items.length > 0}
            onSelectItem={(id) => setState((prev) => ({ ...prev, selectedItemId: id }))}
            onUpdateItemValue={handleUpdateItemValue}
            onUpdateItemStatus={handleUpdateItemStatus}
            onAddDeliverable={handleAddDeliverable}
            onToggleDeliverable={handleToggleDeliverable}
            onEditDeliverable={handleEditDeliverable}
            onRemoveDeliverable={handleRemoveDeliverable}
          />
        </div>
      </main>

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
