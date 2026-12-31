import { useEffect, useState } from 'react';
import { formatEmailDraft, formatWhatsAppDraft } from '../engine/export';
import type { BriefItem } from '../types/brief';

interface DraftsModalProps {
  open: boolean;
  items: BriefItem[];
  onClose: () => void;
}

export function DraftsModal({ open, items, onClose }: DraftsModalProps) {
  const [tab, setTab] = useState<'email' | 'whatsapp'>('email');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const content = tab === 'email' ? formatEmailDraft(items) : formatWhatsAppDraft(items);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drafts-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <h3 id="drafts-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Client Follow-Up Drafts
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            Close
          </button>
        </div>

        <div className="mt-3 flex gap-2" role="tablist" aria-label="Draft format">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'email'}
            onClick={() => {
              setTab('email');
              setCopied(false);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'email'
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Polite Email
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'whatsapp'}
            onClick={() => {
              setTab('whatsapp');
              setCopied(false);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'whatsapp'
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            WhatsApp Message
          </button>
        </div>

        <textarea
          readOnly
          value={content}
          rows={12}
          aria-label="Generated message draft"
          className="mt-3 w-full flex-1 resize-none rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-800 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
        />

        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Done
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {copied ? 'Copied!' : 'Copy draft'}
          </button>
        </div>
      </div>
    </div>
  );
}
