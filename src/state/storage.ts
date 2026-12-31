import type { AppState, BriefItem, DeliverableTask } from '../types/brief';

export const STORAGE_KEY = 'unvague_state_v1';
export const THEME_STORAGE_KEY = 'unvague_theme_v1';

export type ThemeMode = 'light' | 'dark';

export function loadTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors gracefully
  }
}

export const DEFAULT_APP_STATE: AppState = {
  sourceText: '',
  analyzedText: '',
  items: [],
  deliverables: [],
  hasUserEdits: false,
  selectedItemId: null,
  llmEnabled: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isBriefItem(value: unknown): value is BriefItem {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.category === 'string' &&
    typeof value.label === 'string' &&
    typeof value.value === 'string' &&
    (value.status === 'confirmed' || value.status === 'unclear' || value.status === 'missing') &&
    typeof value.quote === 'string' &&
    typeof value.start === 'number' &&
    typeof value.end === 'number' &&
    (value.origin === 'source' || value.origin === 'user') &&
    (value.priority === 'high' || value.priority === 'medium' || value.priority === 'low') &&
    typeof value.question === 'string'
  );
}

function isDeliverableTask(value: unknown): value is DeliverableTask {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.text === 'string' &&
    typeof value.done === 'boolean' &&
    (value.origin === 'source' || value.origin === 'user')
  );
}

export function loadAppState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APP_STATE;

    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return DEFAULT_APP_STATE;

    const items = Array.isArray(parsed.items) ? parsed.items.filter(isBriefItem) : [];
    const deliverables = Array.isArray(parsed.deliverables)
      ? parsed.deliverables.filter(isDeliverableTask)
      : [];

    return {
      sourceText: typeof parsed.sourceText === 'string' ? parsed.sourceText : '',
      analyzedText: typeof parsed.analyzedText === 'string' ? parsed.analyzedText : '',
      items,
      deliverables,
      hasUserEdits: typeof parsed.hasUserEdits === 'boolean' ? parsed.hasUserEdits : false,
      selectedItemId: typeof parsed.selectedItemId === 'string' ? parsed.selectedItemId : null,
      llmEnabled: typeof parsed.llmEnabled === 'boolean' ? parsed.llmEnabled : false,
    };
  } catch {
    return DEFAULT_APP_STATE;
  }
}

export function saveAppState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy-mode errors gracefully
  }
}

export function clearAppState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors gracefully
  }
}
