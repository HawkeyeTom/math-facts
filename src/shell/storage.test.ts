import { describe, expect, it } from 'vitest';
import {
  BACKUP_KEY,
  SAVE_KEY,
  SCHEMA_VERSION,
  createStore,
  defaultSave,
  parseSave,
  type StorageLike,
} from './storage';

const NOW = new Date('2026-12-24T12:00:00Z');

function memoryBackend(initial: Record<string, string> = {}): StorageLike & {
  items: Map<string, string>;
} {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => void items.set(k, v),
  };
}

describe('parseSave', () => {
  it('starts fresh when nothing is stored', () => {
    const result = parseSave(null, NOW);
    expect(result.status).toBe('fresh');
    expect(result.data).toEqual(defaultSave(NOW));
    expect(result.data.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('loads a valid current-version save', () => {
    const saved = defaultSave(NOW);
    saved.profile.launchCount = 7;
    const result = parseSave(JSON.stringify(saved), NOW);
    expect(result.status).toBe('loaded');
    expect(result.data.profile.launchCount).toBe(7);
  });

  it('rejects corrupt JSON', () => {
    expect(parseSave('{not json', NOW).status).toBe('unreadable');
  });

  it('rejects a save from a newer version rather than guessing', () => {
    const result = parseSave(JSON.stringify({ schemaVersion: SCHEMA_VERSION + 1 }), NOW);
    expect(result.status).toBe('unreadable');
  });

  it('rejects a save with the right version but the wrong shape', () => {
    const result = parseSave(JSON.stringify({ schemaVersion: SCHEMA_VERSION, profile: 'x' }), NOW);
    expect(result.status).toBe('unreadable');
  });
});

describe('upgrading a version 1 save', () => {
  const v1 = {
    schemaVersion: 1,
    createdAt: NOW.toISOString(),
    profile: { launchCount: 4, lastLaunchAt: NOW.toISOString() },
    settings: { muted: true },
    games: { 'math-facts': { progress: { facts: { 'mul:7:8': { level: 3 } } } } },
  };
  it('keeps everything and adds an empty collection', () => {
    const result = parseSave(JSON.stringify(v1), NOW);
    expect(result.status).toBe('migrated');
    expect(result.data).toEqual({ ...v1, schemaVersion: 2, creatures: {} });
  });
  it('saves the upgrade, so the next launch loads it directly', () => {
    const backend = memoryBackend({ [SAVE_KEY]: JSON.stringify(v1) });
    expect(createStore(backend, NOW).loadStatus).toBe('migrated');
    expect(createStore(backend, NOW).loadStatus).toBe('loaded');
    expect(backend.items.has(BACKUP_KEY)).toBe(false);
  });
});

describe('createStore', () => {
  it('writes a fresh save on first launch', () => {
    const backend = memoryBackend();
    createStore(backend, NOW);
    expect(backend.items.has(SAVE_KEY)).toBe(true);
  });

  it('persists updates across store instances (a reload)', () => {
    const backend = memoryBackend();
    const first = createStore(backend, NOW);
    first.update((d) => {
      d.profile.launchCount += 1;
    });
    const second = createStore(backend, NOW);
    expect(second.loadStatus).toBe('loaded');
    expect(second.get().profile.launchCount).toBe(1);
  });

  it('backs up an unreadable save before starting fresh', () => {
    const backend = memoryBackend({ [SAVE_KEY]: '{broken' });
    const store = createStore(backend, NOW);
    expect(store.loadStatus).toBe('unreadable');
    expect(backend.items.get(BACKUP_KEY)).toBe('{broken');
    expect(store.get().profile.launchCount).toBe(0);
  });

  it('keeps working in memory when storage throws', () => {
    const backend: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const store = createStore(backend, NOW);
    store.update((d) => {
      d.settings.muted = true;
    });
    expect(store.persistent).toBe(false);
    expect(store.get().settings.muted).toBe(true);
  });

  it('does not let a failed update corrupt current data', () => {
    const store = createStore(memoryBackend(), NOW);
    expect(() =>
      store.update((d) => {
        d.profile.launchCount = 5;
        throw new Error('oops');
      }),
    ).toThrow();
    expect(store.get().profile.launchCount).toBe(0);
  });
});
