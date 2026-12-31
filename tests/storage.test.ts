import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAppState,
  DEFAULT_APP_STATE,
  loadAppState,
  loadTheme,
  saveAppState,
  saveTheme,
  STORAGE_KEY,
} from '../src/state/storage';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('storage', () => {
  let memoryStorage: Storage;

  beforeEach(() => {
    memoryStorage = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', {
      value: memoryStorage,
      configurable: true,
      writable: true,
    });
    vi.restoreAllMocks();
  });

  it('returns default state when localStorage contains corrupted JSON', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not valid json!!!');
    expect(loadAppState()).toEqual(DEFAULT_APP_STATE);
  });

  it('returns default state when localStorage contains wrong JSON type', () => {
    window.localStorage.setItem(STORAGE_KEY, '["array", "not", "object"]');
    expect(loadAppState()).toEqual(DEFAULT_APP_STATE);
  });

  it('filters out malformed items without crashing', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        sourceText: 'Hello',
        analyzedText: 'Hello',
        items: [{ bad: true }, null, 42],
        deliverables: [{ wrong: 'shape' }],
        hasUserEdits: 'yes',
      }),
    );
    const loaded = loadAppState();
    expect(loaded.sourceText).toBe('Hello');
    expect(loaded.items).toEqual([]);
    expect(loaded.deliverables).toEqual([]);
    expect(loaded.hasUserEdits).toBe(false);
  });

  it('handles localStorage throwing errors gracefully', () => {
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: () => {
          throw new Error('SecurityError');
        },
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
        removeItem: () => {
          throw new Error('SecurityError');
        },
      },
      configurable: true,
      writable: true,
    });

    expect(loadAppState()).toEqual(DEFAULT_APP_STATE);
    expect(() => saveAppState(DEFAULT_APP_STATE)).not.toThrow();
    expect(() => clearAppState()).not.toThrow();
  });

  it('persists and loads dark/light theme safely', () => {
    expect(loadTheme()).toBe('light');
    saveTheme('dark');
    expect(loadTheme()).toBe('dark');
    saveTheme('light');
    expect(loadTheme()).toBe('light');
  });
});
