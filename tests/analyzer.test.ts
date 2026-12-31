import { describe, expect, it } from 'vitest';
import { analyzeClientMessage } from '../src/engine/analyzer';
import { verifyItemQuote } from '../src/engine/quoteVerify';
import type { BriefItem } from '../src/types/brief';

describe('quoteVerify', () => {
  it('keeps confirmed source item when quote matches exact slice', () => {
    const text = 'Build a modern website quickly';
    const item: BriefItem = {
      id: '1',
      category: 'deliverable',
      label: 'Deliverable',
      value: 'Website',
      status: 'confirmed',
      quote: 'website',
      start: 15,
      end: 22,
      origin: 'source',
      priority: 'high',
      question: '',
    };

    const verified = verifyItemQuote(text, item);
    expect(verified.status).toBe('confirmed');
    expect(verified.quote).toBe('website');
    expect(text.slice(verified.start, verified.end)).toBe('website');
  });

  it('downgrades source item to missing when quote or offsets are invalid', () => {
    const text = 'Build a modern website quickly';
    const badOffset: BriefItem = {
      id: '1',
      category: 'budget',
      label: 'Budget',
      value: '$5,000',
      status: 'confirmed',
      quote: '$5,000',
      start: 0,
      end: 6,
      origin: 'source',
      priority: 'high',
      question: '',
    };

    const verified = verifyItemQuote(text, badOffset);
    expect(verified.status).toBe('missing');
    expect(verified.value).toBe('To be confirmed');
    expect(verified.quote).toBe('');
    expect(verified.start).toBe(-1);
    expect(verified.end).toBe(-1);
  });

  it('does not downgrade user-origin items', () => {
    const text = 'Build a modern website quickly';
    const userItem: BriefItem = {
      id: 'u1',
      category: 'budget',
      label: 'Budget',
      value: '$4,000',
      status: 'confirmed',
      quote: '',
      start: -1,
      end: -1,
      origin: 'user',
      priority: 'high',
      question: '',
    };

    const verified = verifyItemQuote(text, userItem);
    expect(verified.status).toBe('confirmed');
    expect(verified.value).toBe('$4,000');
    expect(verified.origin).toBe('user');
  });
});

describe('analyzeClientMessage', () => {
  it('handles the canonical case: "Build a modern website quickly"', () => {
    const text = 'Build a modern website quickly';
    const result = analyzeClientMessage(text);

    const website = result.items.find(
      (i) => i.category === 'deliverable' && i.value.toLowerCase() === 'website',
    );
    expect(website).toBeDefined();
    expect(website?.status).toBe('confirmed');
    expect(text.slice(website!.start, website!.end)).toBe('website');

    const modern = result.items.find((i) => i.quote.toLowerCase() === 'modern');
    expect(modern).toBeDefined();
    expect(modern?.status).toBe('unclear');
    expect(text.slice(modern!.start, modern!.end)).toBe('modern');

    const quickly = result.items.find((i) => i.quote.toLowerCase() === 'quickly');
    expect(quickly).toBeDefined();
    expect(quickly?.status).toBe('unclear');
    expect(text.slice(quickly!.start, quickly!.end)).toBe('quickly');

    const missingCategories = result.items
      .filter((i) => i.status === 'missing')
      .map((i) => i.category);

    expect(missingCategories).toContain('page_count');
    expect(missingCategories).toContain('feature');
    expect(missingCategories).toContain('content_owner');
    expect(missingCategories).toContain('date');
    expect(missingCategories).toContain('budget');
    expect(missingCategories).toContain('definition_of_done');

    for (const missingItem of result.items.filter((i) => i.status === 'missing')) {
      expect(missingItem.value).toBe('To be confirmed');
    }
  });

  it('handles negation without marking excluded features as wanted', () => {
    const text = 'Build a landing page with a contact form. No payment gateway needed and without login.';
    const result = analyzeClientMessage(text);

    const wantedFeatures = result.items.filter(
      (i) => i.category === 'feature' && i.status === 'confirmed',
    );
    expect(wantedFeatures.map((f) => f.value.toLowerCase())).toContain('contact form');
    expect(wantedFeatures.map((f) => f.value.toLowerCase())).not.toContain('payment gateway');
    expect(wantedFeatures.map((f) => f.value.toLowerCase())).not.toContain('login');

    const excluded = result.items.filter(
      (i) => i.category === 'constraint' && i.value.startsWith('Excluded:'),
    );
    expect(excluded.length).toBeGreaterThanOrEqual(2);
    for (const ex of excluded) {
      expect(text.slice(ex.start, ex.end)).toBe(ex.quote);
    }
  });

  it('tracks repeated phrases with distinct exact start/end offsets', () => {
    const text = 'Need a modern site with a modern layout and modern colors.';
    const result = analyzeClientMessage(text);

    const modernItems = result.items.filter((i) => i.quote.toLowerCase() === 'modern');
    expect(modernItems).toHaveLength(3);

    const starts = modernItems.map((i) => i.start);
    expect(new Set(starts).size).toBe(3);

    for (const item of modernItems) {
      expect(text.slice(item.start, item.end)).toBe(item.quote);
    }
  });

  it('handles empty and whitespace-only input safely', () => {
    const empty = analyzeClientMessage('');
    expect(empty.deliverables).toHaveLength(0);
    expect(empty.items.every((i) => i.status === 'missing')).toBe(true);
    expect(empty.truncated).toBe(false);

    const spaces = analyzeClientMessage('   \n\t  ');
    expect(spaces.deliverables).toHaveLength(0);
    expect(spaces.items.every((i) => i.status === 'missing')).toBe(true);
  });

  it('handles very long input without crashing and flags truncation', () => {
    const chunk = 'We need a website with a contact form. ';
    const longText = chunk.repeat(2000); // ~78,000 chars
    const result = analyzeClientMessage(longText);

    expect(result.truncated).toBe(true);
    expect(result.items.length).toBeGreaterThan(0);
    for (const item of result.items) {
      if (item.status !== 'missing') {
        expect(longText.slice(item.start, item.end)).toBe(item.quote);
      }
    }
  });
});
