import type { BriefItem, BriefPriority, DeliverableTask } from '../types/brief';

const PRIORITY_ORDER: Record<BriefPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export interface PrioritizedQuestion {
  id: string;
  priority: BriefPriority;
  label: string;
  question: string;
}

export function extractPrioritizedQuestions(items: BriefItem[]): PrioritizedQuestion[] {
  const seen = new Set<string>();
  const list: PrioritizedQuestion[] = [];

  for (const item of items) {
    if (item.status === 'confirmed') continue;
    const q = item.question.trim();
    if (!q || seen.has(q.toLowerCase())) continue;
    seen.add(q.toLowerCase());
    list.push({
      id: item.id,
      priority: item.priority,
      label: item.label,
      question: q,
    });
  }

  return list.sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
}

export function formatQuestionsText(questions: PrioritizedQuestion[]): string {
  if (questions.length === 0) {
    return 'No open questions — all items are confirmed.';
  }
  return questions
    .map((q, idx) => `${idx + 1}. [${q.priority.toUpperCase()}] ${q.question}`)
    .join('\n');
}

export function formatEmailDraft(items: BriefItem[]): string {
  const confirmed = items.filter((i) => i.status === 'confirmed');
  const questions = extractPrioritizedQuestions(items);

  const lines: string[] = [
    'Subject: Quick follow-up to confirm project scope & details',
    '',
    'Hi [Client Name],',
    '',
    'Thanks for reaching out! I reviewed your message and want to make sure we are aligned before putting together a timeline and estimate.',
    '',
  ];

  if (confirmed.length > 0) {
    lines.push('Here is what I have noted so far:');
    for (const item of confirmed) {
      lines.push(`- ${item.label}: ${item.value}`);
    }
    lines.push('');
  }

  if (questions.length > 0) {
    lines.push('Could you please clarify a few details so we do not make any assumptions?');
    questions.forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.question}`);
    });
    lines.push('');
  } else {
    lines.push('Everything looks clear on my end. Let me know if you would like to proceed with next steps.');
    lines.push('');
  }

  lines.push('Best regards,', '[Your Name]');
  return lines.join('\n');
}

export function formatWhatsAppDraft(items: BriefItem[]): string {
  const questions = extractPrioritizedQuestions(items);
  if (questions.length === 0) {
    return 'Hi [Client Name]! Thanks for the message — everything looks clear on my end. Ready to discuss next steps whenever you are.';
  }

  const numbered = questions.map((q, idx) => `${idx + 1}. ${q.question}`).join('\n');
  return [
    'Hi [Client Name]! Thanks for sending this over.',
    'Before I estimate timeline & cost, could you quickly clarify:',
    '',
    numbered,
    '',
    'Thanks!',
  ].join('\n');
}

export function formatBriefMarkdown(
  items: BriefItem[],
  deliverables: DeliverableTask[],
): string {
  const confirmed = items.filter((i) => i.status === 'confirmed');
  const unclear = items.filter((i) => i.status === 'unclear');
  const missing = items.filter((i) => i.status === 'missing');
  const questions = extractPrioritizedQuestions(items);

  const lines: string[] = ['# Project Brief', ''];

  lines.push('## Deliverables');
  if (deliverables.length === 0) {
    lines.push('- _To be confirmed_');
  } else {
    for (const d of deliverables) {
      const check = d.done ? 'x' : ' ';
      const originNote = d.origin === 'user' ? ' *(Added by you)*' : '';
      lines.push(`- [${check}] ${d.text}${originNote}`);
    }
  }
  lines.push('');

  lines.push('## Confirmed Details');
  if (confirmed.length === 0) {
    lines.push('- None yet');
  } else {
    for (const item of confirmed) {
      const originNote =
        item.origin === 'user'
          ? ' *(Added by you)*'
          : item.quote
            ? ` *(Quote: "${item.quote}")*`
            : '';
      lines.push(`- **${item.label}**: ${item.value}${originNote}`);
    }
  }
  lines.push('');

  if (unclear.length > 0) {
    lines.push('## Unclear / Needs Clarification');
    for (const item of unclear) {
      const quoteNote =
        item.origin === 'source' && item.quote ? ` *(Quote: "${item.quote}")*` : '';
      lines.push(`- **${item.label}**: ${item.value}${quoteNote}`);
    }
    lines.push('');
  }

  if (missing.length > 0) {
    lines.push('## Missing Information');
    for (const item of missing) {
      lines.push(`- **${item.label}**: ${item.value}`);
    }
    lines.push('');
  }

  if (questions.length > 0) {
    lines.push('## Client Questions');
    questions.forEach((q, idx) => {
      lines.push(`${idx + 1}. **[${q.priority.toUpperCase()}]** ${q.question}`);
    });
    lines.push('');
  }

  return lines.join('\n');
}
