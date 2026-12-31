import type { BriefItem } from '../types/brief';

/**
 * Verifies Core Rule 1:
 * Any source item marked `confirmed` or `unclear` must have a non-empty `quote`
 * that is an exact substring of `sourceText` at `[start, end]`.
 * Otherwise it is downgraded to `missing` with "To be confirmed".
 */
export function verifyItemQuote(sourceText: string, item: BriefItem): BriefItem {
  if (item.origin === 'user') {
    return item;
  }

  if (item.status === 'missing') {
    return {
      ...item,
      value: item.value.trim() ? item.value : 'To be confirmed',
      quote: '',
      start: -1,
      end: -1,
    };
  }

  const hasValidOffsets =
    item.quote.length > 0 &&
    Number.isInteger(item.start) &&
    Number.isInteger(item.end) &&
    item.start >= 0 &&
    item.end > item.start &&
    item.end <= sourceText.length &&
    sourceText.slice(item.start, item.end) === item.quote;

  if (!hasValidOffsets) {
    return {
      ...item,
      status: 'missing',
      value: 'To be confirmed',
      quote: '',
      start: -1,
      end: -1,
    };
  }

  return item;
}

export function verifyAllQuotes(sourceText: string, items: BriefItem[]): BriefItem[] {
  return items.map((item) => verifyItemQuote(sourceText, item));
}
