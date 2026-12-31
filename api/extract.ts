import { verifyAllQuotes } from '../src/engine/quoteVerify';
import type {
  BriefCategory,
  BriefItem,
  BriefPriority,
  BriefStatus,
  DeliverableTask,
} from '../src/types/brief';

declare const process: {
  env: Record<string, string | undefined>;
};

const MAX_INPUT_LENGTH = 8_000;
const REQUEST_TIMEOUT_MS = 12_000;

interface ApiRequest {
  method?: string;
  body?: unknown;
}

interface ApiResponse {
  status: (code: number) => ApiResponse;
  json: (payload: unknown) => void;
}

const VALID_CATEGORIES = new Set<BriefCategory>([
  'deliverable',
  'feature',
  'constraint',
  'date',
  'responsibility',
  'budget',
  'content_owner',
  'page_count',
  'definition_of_done',
]);

const VALID_STATUSES = new Set<BriefStatus>(['confirmed', 'unclear', 'missing']);
const VALID_PRIORITIES = new Set<BriefPriority>(['high', 'medium', 'low']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function findQuoteRange(sourceText: string, quote: string): { start: number; end: number } {
  if (!quote) return { start: -1, end: -1 };
  const idx = sourceText.indexOf(quote);
  if (idx === -1) return { start: -1, end: -1 };
  return { start: idx, end: idx + quote.length };
}

function parseAndValidatePayload(
  raw: unknown,
  sourceText: string,
): { items: BriefItem[]; deliverables: DeliverableTask[] } | null {
  if (!isRecord(raw) || !Array.isArray(raw.items)) {
    return null;
  }

  const items: BriefItem[] = [];
  const deliverables: DeliverableTask[] = [];

  for (let i = 0; i < raw.items.length; i++) {
    const entry = raw.items[i];
    if (!isRecord(entry)) return null;

    const category = entry.category;
    const status = entry.status;
    const priority = entry.priority;
    const label = entry.label;
    const value = entry.value;
    const quote = typeof entry.quote === 'string' ? entry.quote : '';
    const question = typeof entry.question === 'string' ? entry.question : '';

    if (
      typeof category !== 'string' ||
      !VALID_CATEGORIES.has(category as BriefCategory) ||
      typeof status !== 'string' ||
      !VALID_STATUSES.has(status as BriefStatus) ||
      typeof priority !== 'string' ||
      !VALID_PRIORITIES.has(priority as BriefPriority) ||
      typeof label !== 'string' ||
      typeof value !== 'string'
    ) {
      return null;
    }

    const range =
      status === 'missing' ? { start: -1, end: -1 } : findQuoteRange(sourceText, quote);

    const briefItem: BriefItem = {
      id: `llm-${i + 1}`,
      category: category as BriefCategory,
      label: label.trim() || 'Item',
      value: value.trim() || 'To be confirmed',
      status: status as BriefStatus,
      quote,
      start: range.start,
      end: range.end,
      origin: 'source',
      priority: priority as BriefPriority,
      question,
    };

    items.push(briefItem);

    if (briefItem.category === 'deliverable' && briefItem.status === 'confirmed') {
      deliverables.push({
        id: `llm-deliv-${deliverables.length + 1}`,
        text: briefItem.value,
        done: false,
        origin: 'source',
      });
    }
  }

  return {
    items: verifyAllQuotes(sourceText, items),
    deliverables,
  };
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.LLM_API_KEY;
  const model = process.env.LLM_MODEL || 'gpt-4o-mini';

  if (!apiKey) {
    res.status(503).json({ error: 'Optional LLM extraction is not configured on the server.' });
    return;
  }

  if (!isRecord(req.body) || typeof req.body.text !== 'string') {
    res.status(400).json({ error: 'Invalid request body: expected { text: string }.' });
    return;
  }

  const text = req.body.text;
  if (!text.trim()) {
    res.status(400).json({ error: 'Input text cannot be empty.' });
    return;
  }

  if (text.length > MAX_INPUT_LENGTH) {
    res.status(400).json({
      error: `Input exceeds maximum length of ${MAX_INPUT_LENGTH} characters.`,
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const systemPrompt = [
      'You extract a grounded project brief from a client message.',
      'Return ONLY valid JSON with shape: { "items": BriefItem[] }.',
      'Each item must have: category (deliverable|feature|constraint|date|responsibility|budget|content_owner|page_count|definition_of_done), label, value, status (confirmed|unclear|missing), quote (exact verbatim substring from the message for confirmed/unclear, or "" for missing), priority (high|medium|low), question (clarifying question if unclear/missing, else "").',
      'NEVER invent page counts, dates, budgets, features, or owners. If not stated, use status="missing", value="To be confirmed", quote="".',
    ].join(' ');

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: text },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      res.status(502).json({ error: `LLM provider returned status ${response.status}.` });
      return;
    }

    const data: unknown = await response.json();
    if (
      !isRecord(data) ||
      !Array.isArray(data.choices) ||
      !isRecord(data.choices[0]) ||
      !isRecord(data.choices[0].message) ||
      typeof data.choices[0].message.content !== 'string'
    ) {
      res.status(502).json({ error: 'Unexpected response structure from LLM provider.' });
      return;
    }

    const parsedJson: unknown = JSON.parse(data.choices[0].message.content);
    const validated = parseAndValidatePayload(parsedJson, text);
    if (!validated) {
      res.status(502).json({ error: 'LLM output failed schema validation.' });
      return;
    }

    res.status(200).json(validated);
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    res.status(isAbort ? 504 : 502).json({
      error: isAbort ? 'LLM request timed out.' : 'Failed to extract brief via LLM.',
    });
  } finally {
    clearTimeout(timeout);
  }
}
