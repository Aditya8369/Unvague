import type {
  BriefCategory,
  BriefItem,
  BriefPriority,
  DeliverableTask,
} from '../types/brief';
import { verifyAllQuotes } from './quoteVerify';

const MAX_ANALYZER_LENGTH = 50_000;

interface PatternRule {
  pattern: RegExp;
  label: string;
  category: BriefCategory;
  priority: BriefPriority;
  question: string;
  formatValue?: (match: string) => string;
}

interface VagueRule {
  term: string;
  pattern: RegExp;
  label: string;
  priority: BriefPriority;
  question: string;
}

const NEGATION_PREFIX_RE =
  /(?:^|[\s,.;:!?()-])(?:no|not|without|don't\s+need|do\s+not\s+need|doesn't\s+need|does\s+not\s+need|won't\s+need|will\s+not\s+need|never|skip|exclude|excluding|aren't\s+looking\s+for|not\s+looking\s+for)\s+(?:any\s+|a\s+|an\s+|the\s+)?$/i;

const NEGATION_SUFFIX_RE =
  /^\s+(?:is\s+)?(?:not\s+needed|not\s+required|unnecessary|excluded|skipped|out\s+of\s+scope)\b/i;

const VAGUE_RULES: VagueRule[] = [
  {
    term: 'modern',
    pattern: /\bmodern\b/gi,
    label: 'Design direction ("modern")',
    priority: 'medium',
    question: 'What does "modern" look like to you — can you share 2–3 reference sites or brand guidelines?',
  },
  {
    term: 'simple',
    pattern: /\bsimple\b/gi,
    label: 'Scope complexity ("simple")',
    priority: 'high',
    question: 'Which specific pages or actions are in scope for "simple", and what is explicitly out of scope?',
  },
  {
    term: 'clean',
    pattern: /\bclean\b/gi,
    label: 'Visual style ("clean")',
    priority: 'low',
    question: 'Do you have existing brand colors, typography, or layout examples for the "clean" look?',
  },
  {
    term: 'quickly',
    pattern: /\bquickly\b/gi,
    label: 'Timeline expectation ("quickly")',
    priority: 'high',
    question: 'What exact target launch date or milestone deadline does "quickly" mean for you?',
  },
  {
    term: 'ASAP',
    pattern: /\basap\b/gi,
    label: 'Timeline expectation ("ASAP")',
    priority: 'high',
    question: 'What is the hard calendar deadline behind "ASAP", and is a phased launch acceptable?',
  },
  {
    term: 'soon',
    pattern: /\bsoon\b/gi,
    label: 'Timeline expectation ("soon")',
    priority: 'high',
    question: 'Which specific date or week are you targeting for "soon"?',
  },
  {
    term: 'user-friendly',
    pattern: /\buser[- ]friendly\b/gi,
    label: 'Usability expectation ("user-friendly")',
    priority: 'medium',
    question: 'Who are the primary users, and what key tasks must they complete without friction?',
  },
  {
    term: 'seamless',
    pattern: /\bseamless\b/gi,
    label: 'Experience expectation ("seamless")',
    priority: 'medium',
    question: 'Which integrations or handoffs need to feel "seamless"?',
  },
  {
    term: 'sleek',
    pattern: /\bsleek\b/gi,
    label: 'Visual style ("sleek")',
    priority: 'low',
    question: 'Can you share 1–2 visual references that match the "sleek" style you have in mind?',
  },
  {
    term: 'minimalist',
    pattern: /\bminimalist\b/gi,
    label: 'Visual style ("minimalist")',
    priority: 'low',
    question: 'Which elements must stay on screen vs. be removed for the "minimalist" layout?',
  },
  {
    term: 'affordable',
    pattern: /\baffordable\b/gi,
    label: 'Budget expectation ("affordable")',
    priority: 'high',
    question: 'What specific budget range do you consider "affordable" for this project?',
  },
  {
    term: 'cheap',
    pattern: /\bcheap\b/gi,
    label: 'Budget expectation ("cheap")',
    priority: 'high',
    question: 'What is your maximum budget cap so we can scope features accordingly?',
  },
  {
    term: 'scalable',
    pattern: /\bscalable\b/gi,
    label: 'Technical constraint ("scalable")',
    priority: 'medium',
    question: 'What expected traffic, user count, or data volume should we plan for?',
  },
  {
    term: 'a few',
    pattern: /\b(?:a\s+few|couple\s+of)\b/gi,
    label: 'Unspecified quantity',
    priority: 'medium',
    question: 'What is the exact count for the items described as "a few" / "couple of"?',
  },
  {
    term: 'etc.',
    pattern: /\betc\.?(?=\s|$|[,;])/gi,
    label: 'Open-ended scope ("etc.")',
    priority: 'high',
    question: 'What specific items are included under "etc." so nothing is assumed?',
  },
];

const DELIVERABLE_RULES: PatternRule[] = [
  {
    pattern: /\b(?:e-?commerce\s+(?:store|site|website)|online\s+store)\b/gi,
    label: 'Deliverable',
    category: 'deliverable',
    priority: 'high',
    question: 'Confirm the store platform, product count, and checkout requirements.',
  },
  {
    pattern: /\b(?:landing\s+page)\b/gi,
    label: 'Deliverable',
    category: 'deliverable',
    priority: 'high',
    question: 'Confirm the sections and conversion goal for the landing page.',
  },
  {
    pattern: /\b(?:web\s*app|web\s+application|saas(?:\s+app)?)\b/gi,
    label: 'Deliverable',
    category: 'deliverable',
    priority: 'high',
    question: 'Confirm the core user roles and workflows for the web app.',
  },
  {
    pattern: /\b(?:mobile\s+app|ios\s+app|android\s+app)\b/gi,
    label: 'Deliverable',
    category: 'deliverable',
    priority: 'high',
    question: 'Confirm target platforms (iOS, Android, or both) and store submission ownership.',
  },
  {
    pattern: /\b(?:admin\s+panel|dashboard)\b/gi,
    label: 'Deliverable',
    category: 'deliverable',
    priority: 'medium',
    question: 'Confirm what metrics and actions are needed in the dashboard/admin panel.',
  },
  {
    pattern: /\b(?:website|web\s+site|site)\b/gi,
    label: 'Deliverable',
    category: 'deliverable',
    priority: 'high',
    question: 'Confirm the type of website and its primary goal.',
    formatValue: (m) => capitalizeFirst(m.trim()),
  },
  {
    pattern: /\b(?:portfolio|blog|redesign|prototype|mvp)\b/gi,
    label: 'Deliverable',
    category: 'deliverable',
    priority: 'high',
    question: 'Confirm the scope and expected output format for this deliverable.',
    formatValue: (m) => capitalizeFirst(m.trim()),
  },
];

const FEATURE_RULES: PatternRule[] = [
  {
    pattern: /\b(?:payment\s+gateway|stripe\s+integration|checkout|online\s+payments?)\b/gi,
    label: 'Feature',
    category: 'feature',
    priority: 'high',
    question: 'Which payment provider and currencies need to be supported?',
  },
  {
    pattern: /\b(?:user\s+authentication|login|sign\s*up|auth)\b/gi,
    label: 'Feature',
    category: 'feature',
    priority: 'high',
    question: 'Which sign-in methods (email/password, Google, magic link) are required?',
  },
  {
    pattern: /\b(?:contact\s+form|lead\s+form)\b/gi,
    label: 'Feature',
    category: 'feature',
    priority: 'medium',
    question: 'Where should form submissions be sent, and what fields are required?',
  },
  {
    pattern: /\b(?:booking\s+system|appointment\s+scheduling|calendar\s+booking)\b/gi,
    label: 'Feature',
    category: 'feature',
    priority: 'high',
    question: 'Should bookings sync with an existing calendar or require payment upfront?',
  },
  {
    pattern: /\b(?:cms|content\s+management)\b/gi,
    label: 'Feature',
    category: 'feature',
    priority: 'medium',
    question: 'Which parts of the site do you need to edit yourself via the CMS?',
  },
  {
    pattern: /\b(?:search\s+bar|search\s+functionality|filtering)\b/gi,
    label: 'Feature',
    category: 'feature',
    priority: 'medium',
    question: 'What content needs to be searchable and by which filters?',
  },
  {
    pattern: /\b(?:dark\s+mode|multi[- ]language|analytics|newsletter|notifications?|file\s+upload)\b/gi,
    label: 'Feature',
    category: 'feature',
    priority: 'low',
    question: 'Confirm the exact behavior expected for this feature.',
  },
];

const DATE_PATTERNS: RegExp[] = [
  /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?\b/gi,
  /\b\d{4}-\d{2}-\d{2}\b/g,
  /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g,
  /\b(?:by|before|on)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|next\s+week|end\s+of\s+(?:the\s+)?(?:week|month|quarter|q[1-4]))\b/gi,
  /\b(?:in|within)\s+\d+\s+(?:days?|weeks?|months?)\b/gi,
];

const BUDGET_PATTERNS: RegExp[] = [
  /(?:[$€£₹]\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?[kKmM])?(?:\s*(?:-|to)\s*[$€£₹]?\s?\d[\d,]*(?:\.\d{1,2})?(?:\s?[kKmM])?)?)/g,
  /\b\d[\d,]*(?:\.\d{1,2})?\s?(?:usd|eur|gbp|inr|dollars?|euros?|pounds?)\b/gi,
];

const PAGE_COUNT_PATTERNS: RegExp[] = [
  /\b\d+\s*(?:-|\s)?\s*(?:pages?|screens?|views?)\b/gi,
  /\b(?:single[- ]page|one[- ]page)\b/gi,
];

const CONTENT_OWNER_PATTERNS: RegExp[] = [
  /\b(?:we|i|client)\s+(?:will\s+)?(?:provide|supply|send|have)\s+(?:the\s+)?(?:copy|text|content|images|photos|assets|branding)\b/gi,
  /\b(?:copy|content|text|images)\s+(?:is|are)\s+ready\b/gi,
  /\b(?:need\s+you\s+to\s+write|copywriting\s+included|you\s+handle\s+content)\b/gi,
];

const DOD_PATTERNS: RegExp[] = [
  /\b(?:deployed\s+to\s+[a-z0-9.-]+|live\s+on\s+(?:our\s+)?domain|handed\s+over\s+in\s+[a-z0-9.-]+|approved\s+by\s+[a-z0-9\s]+)\b/gi,
];

function capitalizeFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function isNegatedAt(text: string, start: number, end: number): boolean {
  const lookbackStart = Math.max(0, start - 40);
  const before = text.slice(lookbackStart, start);
  if (NEGATION_PREFIX_RE.test(before)) {
    return true;
  }
  const lookaheadEnd = Math.min(text.length, end + 30);
  const after = text.slice(end, lookaheadEnd);
  return NEGATION_SUFFIX_RE.test(after);
}

function extractNegatedPhrase(text: string, start: number, end: number): {
  quote: string;
  start: number;
  end: number;
} {
  const lookbackStart = Math.max(0, start - 40);
  const before = text.slice(lookbackStart, start);
  const prefixMatch = NEGATION_PREFIX_RE.exec(before);
  if (prefixMatch) {
    const trimmedMatch = prefixMatch[0].replace(/^[\s,.;:!?()-]+/, '');
    const prefixOffset = prefixMatch[0].indexOf(trimmedMatch);
    const actualStart = lookbackStart + prefixOffset;
    const lookaheadEnd = Math.min(text.length, end + 30);
    const after = text.slice(end, lookaheadEnd);
    const suffixMatch = NEGATION_SUFFIX_RE.exec(after);
    const actualEnd = suffixMatch ? end + suffixMatch[0].length : end;
    return {
      quote: text.slice(actualStart, actualEnd),
      start: actualStart,
      end: actualEnd,
    };
  }

  const lookaheadEnd = Math.min(text.length, end + 30);
  const after = text.slice(end, lookaheadEnd);
  const suffixMatch = NEGATION_SUFFIX_RE.exec(after);
  if (suffixMatch) {
    const actualEnd = end + suffixMatch[0].length;
    return {
      quote: text.slice(start, actualEnd),
      start,
      end: actualEnd,
    };
  }

  return { quote: text.slice(start, end), start, end };
}

function collectPatternMatches(
  text: string,
  patterns: RegExp[],
  category: BriefCategory,
  label: string,
  priority: BriefPriority,
  question: string,
  nextId: () => string,
): BriefItem[] {
  const found: BriefItem[] = [];
  const seenRanges = new Set<string>();

  for (const regex of patterns) {
    const re = new RegExp(regex.source, regex.flags);
    for (const match of text.matchAll(re)) {
      if (match.index === undefined) continue;
      const quote = match[0];
      const start = match.index;
      const end = start + quote.length;
      const rangeKey = `${start}:${end}`;
      if (seenRanges.has(rangeKey)) continue;
      seenRanges.add(rangeKey);

      if (isNegatedAt(text, start, end)) {
        continue;
      }

      found.push({
        id: nextId(),
        category,
        label,
        value: quote.trim(),
        status: 'confirmed',
        quote,
        start,
        end,
        origin: 'source',
        priority,
        question,
      });
    }
  }

  return found;
}

export interface AnalysisResult {
  items: BriefItem[];
  deliverables: DeliverableTask[];
  truncated: boolean;
}

export function analyzeClientMessage(rawInput: string): AnalysisResult {
  const truncated = rawInput.length > MAX_ANALYZER_LENGTH;
  const text = truncated ? rawInput.slice(0, MAX_ANALYZER_LENGTH) : rawInput;

  let seq = 1;
  const nextId = (): string => `src-${seq++}`;

  if (!text.trim()) {
    return {
      items: buildMissingItems([], nextId),
      deliverables: [],
      truncated: false,
    };
  }

  const items: BriefItem[] = [];
  const deliverables: DeliverableTask[] = [];
  const seenDeliverableRanges = new Set<string>();
  const seenFeatureRanges = new Set<string>();

  // 1. Deliverables
  for (const rule of DELIVERABLE_RULES) {
    const re = new RegExp(rule.pattern.source, rule.pattern.flags);
    for (const match of text.matchAll(re)) {
      if (match.index === undefined) continue;
      const quote = match[0];
      const start = match.index;
      const end = start + quote.length;

      if (overlapsExisting(seenDeliverableRanges, start, end)) continue;
      seenDeliverableRanges.add(`${start}:${end}`);

      if (isNegatedAt(text, start, end)) {
        const neg = extractNegatedPhrase(text, start, end);
        items.push({
          id: nextId(),
          category: 'constraint',
          label: 'Excluded deliverable',
          value: `Excluded: ${quote.trim()}`,
          status: 'confirmed',
          quote: neg.quote,
          start: neg.start,
          end: neg.end,
          origin: 'source',
          priority: 'medium',
          question: '',
        });
        continue;
      }

      const value = rule.formatValue ? rule.formatValue(quote) : capitalizeFirst(quote.trim());
      items.push({
        id: nextId(),
        category: rule.category,
        label: rule.label,
        value,
        status: 'confirmed',
        quote,
        start,
        end,
        origin: 'source',
        priority: rule.priority,
        question: '',
      });
      deliverables.push({
        id: `deliv-${deliverables.length + 1}`,
        text: value,
        done: false,
        origin: 'source',
      });
    }
  }

  // 2. Features (with negation handling)
  for (const rule of FEATURE_RULES) {
    const re = new RegExp(rule.pattern.source, rule.pattern.flags);
    for (const match of text.matchAll(re)) {
      if (match.index === undefined) continue;
      const quote = match[0];
      const start = match.index;
      const end = start + quote.length;

      if (overlapsExisting(seenFeatureRanges, start, end)) continue;
      seenFeatureRanges.add(`${start}:${end}`);

      if (isNegatedAt(text, start, end)) {
        const neg = extractNegatedPhrase(text, start, end);
        items.push({
          id: nextId(),
          category: 'constraint',
          label: 'Excluded feature',
          value: `Excluded: ${quote.trim()}`,
          status: 'confirmed',
          quote: neg.quote,
          start: neg.start,
          end: neg.end,
          origin: 'source',
          priority: 'low',
          question: '',
        });
        continue;
      }

      items.push({
        id: nextId(),
        category: rule.category,
        label: rule.label,
        value: capitalizeFirst(quote.trim()),
        status: 'confirmed',
        quote,
        start,
        end,
        origin: 'source',
        priority: rule.priority,
        question: '',
      });
    }
  }

  // 3. Specific dates, budget, page count, content owner, definition of done
  items.push(
    ...collectPatternMatches(
      text,
      DATE_PATTERNS,
      'date',
      'Deadline / target date',
      'high',
      '',
      nextId,
    ),
    ...collectPatternMatches(
      text,
      BUDGET_PATTERNS,
      'budget',
      'Budget',
      'high',
      '',
      nextId,
    ),
    ...collectPatternMatches(
      text,
      PAGE_COUNT_PATTERNS,
      'page_count',
      'Page / screen count',
      'medium',
      '',
      nextId,
    ),
    ...collectPatternMatches(
      text,
      CONTENT_OWNER_PATTERNS,
      'content_owner',
      'Content & asset owner',
      'medium',
      '',
      nextId,
    ),
    ...collectPatternMatches(
      text,
      DOD_PATTERNS,
      'definition_of_done',
      'Definition of done',
      'medium',
      '',
      nextId,
    ),
  );

  // 4. Vague terms dictionary
  for (const rule of VAGUE_RULES) {
    const re = new RegExp(rule.pattern.source, rule.pattern.flags);
    for (const match of text.matchAll(re)) {
      if (match.index === undefined) continue;
      const quote = match[0];
      const start = match.index;
      const end = start + quote.length;

      if (isNegatedAt(text, start, end)) continue;

      items.push({
        id: nextId(),
        category: 'constraint',
        label: rule.label,
        value: `Unclear: "${quote}"`,
        status: 'unclear',
        quote,
        start,
        end,
        origin: 'source',
        priority: rule.priority,
        question: rule.question,
      });
    }
  }

  // 5. Missing-field checks (Core Rule 2: never invent; unresolved -> "To be confirmed")
  items.push(...buildMissingItems(items, nextId));

  return {
    items: verifyAllQuotes(text, items),
    deliverables,
    truncated,
  };
}

function overlapsExisting(ranges: Set<string>, start: number, end: number): boolean {
  for (const entry of ranges) {
    const [sStr, eStr] = entry.split(':');
    const s = Number(sStr);
    const e = Number(eStr);
    if (start < e && end > s) {
      return true;
    }
  }
  return false;
}

interface MissingSpec {
  category: BriefCategory;
  label: string;
  priority: BriefPriority;
  question: string;
}

const REQUIRED_FIELDS: MissingSpec[] = [
  {
    category: 'page_count',
    label: 'Page / screen count',
    priority: 'medium',
    question: 'How many pages or screens do you expect in the initial release?',
  },
  {
    category: 'feature',
    label: 'Features',
    priority: 'high',
    question: 'Which specific features or integrations are required (and which are out of scope)?',
  },
  {
    category: 'content_owner',
    label: 'Content owner',
    priority: 'medium',
    question: 'Who will provide the written copy, images, and brand assets, and when will they be ready?',
  },
  {
    category: 'date',
    label: 'Deadline date',
    priority: 'high',
    question: 'What is your target launch date or hard deadline?',
  },
  {
    category: 'budget',
    label: 'Budget',
    priority: 'high',
    question: 'What budget range have you allocated for this project?',
  },
  {
    category: 'definition_of_done',
    label: 'Definition of done',
    priority: 'medium',
    question: 'What needs to happen for you to consider the project complete and ready for sign-off?',
  },
];

function buildMissingItems(existing: BriefItem[], nextId: () => string): BriefItem[] {
  const missing: BriefItem[] = [];
  for (const spec of REQUIRED_FIELDS) {
    const hasConfirmed = existing.some(
      (item) => item.category === spec.category && item.status === 'confirmed',
    );
    if (!hasConfirmed) {
      missing.push({
        id: nextId(),
        category: spec.category,
        label: spec.label,
        value: 'To be confirmed',
        status: 'missing',
        quote: '',
        start: -1,
        end: -1,
        origin: 'source',
        priority: spec.priority,
        question: spec.question,
      });
    }
  }
  return missing;
}
