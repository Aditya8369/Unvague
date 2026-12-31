export type BriefCategory =
  | 'deliverable'
  | 'feature'
  | 'constraint'
  | 'date'
  | 'responsibility'
  | 'budget'
  | 'content_owner'
  | 'page_count'
  | 'definition_of_done';

export type BriefStatus = 'confirmed' | 'unclear' | 'missing';

export type BriefOrigin = 'source' | 'user';

export type BriefPriority = 'high' | 'medium' | 'low';

export interface BriefItem {
  id: string;
  category: BriefCategory;
  label: string;
  value: string;
  status: BriefStatus;
  quote: string;
  start: number;
  end: number;
  origin: BriefOrigin;
  priority: BriefPriority;
  question: string;
}

export interface DeliverableTask {
  id: string;
  text: string;
  done: boolean;
  origin: BriefOrigin;
}

export interface AppState {
  sourceText: string;
  analyzedText: string;
  items: BriefItem[];
  deliverables: DeliverableTask[];
  hasUserEdits: boolean;
  selectedItemId: string | null;
  llmEnabled: boolean;
}
