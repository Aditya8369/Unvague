import { describe, expect, it } from 'vitest';
import { buildHighlightSegments } from '../src/components/SourcePane';
import type { BriefItem } from '../src/types/brief';

describe('buildHighlightSegments', () => {
  it('reconstructs exact original text for overlapping and repeated quotes', () => {
    const text = 'Build a modern e-commerce store quickly with a modern look.';
    const items: BriefItem[] = [
      {
        id: 'a',
        category: 'constraint',
        label: 'Design direction',
        value: 'Unclear: "modern"',
        status: 'unclear',
        quote: 'modern',
        start: 8,
        end: 14,
        origin: 'source',
        priority: 'medium',
        question: '',
      },
      {
        id: 'b',
        category: 'deliverable',
        label: 'Deliverable',
        value: 'modern e-commerce store',
        status: 'confirmed',
        quote: 'modern e-commerce store',
        start: 8,
        end: 31,
        origin: 'source',
        priority: 'high',
        question: '',
      },
      {
        id: 'c',
        category: 'constraint',
        label: 'Design direction',
        value: 'Unclear: "modern"',
        status: 'unclear',
        quote: 'modern',
        start: 47,
        end: 53,
        origin: 'source',
        priority: 'medium',
        question: '',
      },
    ];

    const segments = buildHighlightSegments(text, items, 'a');
    expect(segments.map((s) => s.text).join('')).toBe(text);

    const selected = segments.filter((s) => s.isSelected);
    expect(selected).toHaveLength(1);
    expect(selected[0]?.text).toBe('modern');
  });
});
