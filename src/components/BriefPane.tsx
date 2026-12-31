import { useState } from 'react';
import type { BriefItem, BriefStatus, DeliverableTask } from '../types/brief';

interface BriefPaneProps {
  items: BriefItem[];
  deliverables: DeliverableTask[];
  selectedItemId: string | null;
  hasAnalyzed: boolean;
  onSelectItem: (id: string | null) => void;
  onUpdateItemValue: (id: string, value: string) => void;
  onUpdateItemStatus: (id: string, status: BriefStatus) => void;
  onAddDeliverable: (text: string) => void;
  onToggleDeliverable: (id: string) => void;
  onEditDeliverable: (id: string, text: string) => void;
  onRemoveDeliverable: (id: string) => void;
}

const STATUS_BADGE: Record<BriefStatus, { label: string; classes: string }> = {
  confirmed: {
    label: 'Confirmed',
    classes:
      'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  unclear: {
    label: 'Unclear',
    classes:
      'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
  missing: {
    label: 'Missing',
    classes:
      'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
};

export function BriefPane({
  items,
  deliverables,
  selectedItemId,
  hasAnalyzed,
  onSelectItem,
  onUpdateItemValue,
  onUpdateItemStatus,
  onAddDeliverable,
  onToggleDeliverable,
  onEditDeliverable,
  onRemoveDeliverable,
}: BriefPaneProps) {
  const [newDeliverable, setNewDeliverable] = useState('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [editingDelivId, setEditingDelivId] = useState<string | null>(null);
  const [draftDelivText, setDraftDelivText] = useState('');

  const handleAddDeliverableSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newDeliverable.trim();
    if (!trimmed) return;
    onAddDeliverable(trimmed);
    setNewDeliverable('');
  };

  const startEditingItem = (item: BriefItem) => {
    setEditingItemId(item.id);
    setDraftValue(item.value === 'To be confirmed' ? '' : item.value);
  };

  const commitItemEdit = (id: string) => {
    const trimmed = draftValue.trim();
    onUpdateItemValue(id, trimmed || 'To be confirmed');
    setEditingItemId(null);
  };

  const startEditingDeliverable = (task: DeliverableTask) => {
    setEditingDelivId(task.id);
    setDraftDelivText(task.text);
  };

  const commitDeliverableEdit = (id: string) => {
    const trimmed = draftDelivText.trim();
    if (trimmed) {
      onEditDeliverable(id, trimmed);
    }
    setEditingDelivId(null);
  };

  if (!hasAnalyzed && items.length === 0) {
    return (
      <section
        aria-label="Project brief output"
        className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900"
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          2. Grounded Project Brief
        </h2>
        <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
          Paste a client message or pick a sample on the left, then click <strong>Analyze</strong>.
          Every confirmed or unclear item will link back to an exact client quote, and missing
          details will stay marked <strong>To be confirmed</strong>.
        </p>
      </section>
    );
  }

  const confirmedCount = items.filter((i) => i.status === 'confirmed').length;
  const unclearCount = items.filter((i) => i.status === 'unclear').length;
  const missingCount = items.filter((i) => i.status === 'missing').length;

  return (
    <section
      aria-label="Project brief output"
      className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-800 dark:bg-slate-900 print:border-none print:bg-white print:p-0 print:shadow-none"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            2. Grounded Project Brief
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click a quoted item to highlight it in the source. Editing sets origin to “Added by you”.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs font-medium">
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            Confirmed: {confirmedCount}
          </span>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            Unclear: {unclearCount}
          </span>
          <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
            Missing: {missingCount}
          </span>
        </div>
      </div>

      {/* Deliverables Checklist */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
          Deliverables Checklist
        </h3>
        {deliverables.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            No deliverables detected yet. Add one below if you know what is being delivered.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {deliverables.map((task) => (
              <li
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <input
                    id={`deliv-${task.id}`}
                    type="checkbox"
                    checked={task.done}
                    onChange={() => onToggleDeliverable(task.id)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-800"
                  />
                  {editingDelivId === task.id ? (
                    <input
                      type="text"
                      value={draftDelivText}
                      onChange={(e) => setDraftDelivText(e.target.value)}
                      onBlur={() => commitDeliverableEdit(task.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitDeliverableEdit(task.id);
                        if (e.key === 'Escape') setEditingDelivId(null);
                      }}
                      autoFocus
                      className="w-full rounded border border-indigo-400 bg-white px-2 py-0.5 text-sm text-slate-900 focus:outline-none dark:bg-slate-950 dark:text-slate-100"
                    />
                  ) : (
                    <label
                      htmlFor={`deliv-${task.id}`}
                      className={`cursor-pointer text-sm ${
                        task.done
                          ? 'text-slate-400 line-through dark:text-slate-500'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {task.text}
                    </label>
                  )}
                  {task.origin === 'user' && (
                    <span className="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      Added by you
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 print:hidden">
                  <button
                    type="button"
                    onClick={() => startEditingDeliverable(task)}
                    className="rounded px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveDeliverable(task.id)}
                    className="rounded px-2 py-0.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/60"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleAddDeliverableSubmit} className="mt-3 flex gap-2 print:hidden">
          <label htmlFor="new-deliverable-input" className="sr-only">
            Add deliverable
          </label>
          <input
            id="new-deliverable-input"
            type="text"
            value={newDeliverable}
            onChange={(e) => setNewDeliverable(e.target.value)}
            placeholder="Add a deliverable (e.g., Responsive homepage)..."
            className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <button
            type="submit"
            className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-800"
          >
            Add
          </button>
        </form>
      </div>

      {/* Brief Items */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
          Extracted Brief &amp; Gaps
        </h3>
        {items.map((item) => {
          const badge = STATUS_BADGE[item.status];
          const isSelected = selectedItemId === item.id;
          const canHighlight =
            item.origin === 'source' && item.status !== 'missing' && item.quote.length > 0;

          return (
            <div
              key={item.id}
              onClick={() => {
                if (canHighlight) {
                  onSelectItem(isSelected ? null : item.id);
                }
              }}
              className={`rounded-lg border p-3 transition ${
                isSelected
                  ? 'border-indigo-500 bg-indigo-50/40 ring-2 ring-indigo-500/20 dark:bg-indigo-950/40'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
              } ${canHighlight ? 'cursor-pointer' : ''}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {item.label}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.classes}`}
                    >
                      {badge.label}
                    </span>
                    {item.origin === 'user' ? (
                      <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                        Added by you
                      </span>
                    ) : canHighlight ? (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Quoted: &ldquo;{item.quote}&rdquo;
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-1.5" onClick={(e) => e.stopPropagation()}>
                    {editingItemId === item.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={draftValue}
                          onChange={(e) => setDraftValue(e.target.value)}
                          onBlur={() => commitItemEdit(item.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitItemEdit(item.id);
                            if (e.key === 'Escape') setEditingItemId(null);
                          }}
                          autoFocus
                          placeholder="Enter confirmed detail..."
                          className="w-full rounded border border-indigo-400 bg-white px-2.5 py-1 text-sm text-slate-900 focus:outline-none dark:bg-slate-950 dark:text-slate-100"
                        />
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`text-sm font-medium ${
                            item.status === 'missing'
                              ? 'italic text-slate-500 dark:text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {item.value}
                        </p>
                        <button
                          type="button"
                          onClick={() => startEditingItem(item)}
                          className="rounded px-1.5 py-0.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/60 print:hidden"
                        >
                          Edit
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className="flex items-center gap-1.5 print:hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <label htmlFor={`status-${item.id}`} className="sr-only">
                    Status for {item.label}
                  </label>
                  <select
                    id={`status-${item.id}`}
                    value={item.status}
                    onChange={(e) =>
                      onUpdateItemStatus(item.id, e.target.value as BriefStatus)
                    }
                    className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <option value="confirmed">Confirmed</option>
                    <option value="unclear">Unclear</option>
                    <option value="missing">Missing</option>
                  </select>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
