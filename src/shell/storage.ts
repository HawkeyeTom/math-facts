/**
 * Versioned save data in localStorage.
 *
 * Everything the app remembers lives in one JSON document under one key.
 * `schemaVersion` lets later builds upgrade old saves instead of losing them.
 * If a save cannot be read (corrupt, or written by a newer build), it is copied
 * to a backup key before starting fresh, so progress is never silently dropped.
 */

import type { BackupNote } from './backup';
import type { Collection } from './rewards';

export const SCHEMA_VERSION = 2;
export const SAVE_KEY = 'mathfacts.save';
export const BACKUP_KEY = 'mathfacts.save.backup';

export interface SaveData {
  schemaVersion: typeof SCHEMA_VERSION;
  createdAt: string;
  profile: {
    launchCount: number;
    lastLaunchAt: string;
  };
  settings: {
    muted: boolean;
  };
  /** Hatched creatures; shared by every game. Added in version 2. */
  creatures: Collection;
  /** Missing until the first backup is saved. */
  lastBackup?: BackupNote;
  /** Per-game data, owned by each game module. Keyed by game id. */
  games: Record<string, unknown>;
}

/** The subset of the Web Storage API we use, so tests can pass a fake. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function defaultSave(now: Date): SaveData {
  const iso = now.toISOString();
  return {
    schemaVersion: SCHEMA_VERSION,
    createdAt: iso,
    profile: { launchCount: 0, lastLaunchAt: iso },
    settings: { muted: false },
    creatures: {},
    games: {},
  };
}

export type LoadResult =
  | { status: 'fresh'; data: SaveData }
  | { status: 'loaded'; data: SaveData }
  | { status: 'migrated'; data: SaveData; from: number }
  | { status: 'unreadable'; data: SaveData; reason: string };

/**
 * Upgrades from older schema versions go here, one step at a time:
 * migrations[1] turns a v1 save into a v2 save, and so on.
 */
const migrations: Record<number, (old: Record<string, unknown>) => Record<string, unknown>> = {
  1: (old) => ({ ...old, schemaVersion: 2, creatures: {} }),
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isBackupNote(value: unknown): value is BackupNote {
  return isObject(value) && typeof value.at === 'string' && !Number.isNaN(Date.parse(value.at)) && typeof value.eggs === 'number';
}

function isValid(value: Record<string, unknown>): boolean {
  const profile = value.profile;
  const settings = value.settings;
  return (
    value.schemaVersion === SCHEMA_VERSION &&
    typeof value.createdAt === 'string' &&
    isObject(profile) &&
    typeof profile.launchCount === 'number' &&
    typeof profile.lastLaunchAt === 'string' &&
    isObject(settings) &&
    typeof settings.muted === 'boolean' &&
    isObject(value.creatures) &&
    isObject(value.games)
  );
}

/** Pure: turn whatever was stored into current-version save data. */
export function parseSave(raw: string | null, now: Date): LoadResult {
  if (raw === null) return { status: 'fresh', data: defaultSave(now) };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 'unreadable', data: defaultSave(now), reason: 'not valid JSON' };
  }
  if (!isObject(parsed) || typeof parsed.schemaVersion !== 'number') {
    return { status: 'unreadable', data: defaultSave(now), reason: 'no schema version' };
  }

  const from = parsed.schemaVersion;
  if (from > SCHEMA_VERSION) {
    return {
      status: 'unreadable',
      data: defaultSave(now),
      reason: `saved by a newer version (schema ${from})`,
    };
  }

  let current: Record<string, unknown> = parsed;
  for (let v = from; v < SCHEMA_VERSION; v++) {
    const step = migrations[v];
    if (!step) {
      return { status: 'unreadable', data: defaultSave(now), reason: `no migration from ${v}` };
    }
    current = step(current);
  }

  if (!isValid(current)) {
    return { status: 'unreadable', data: defaultSave(now), reason: 'unexpected shape' };
  }
  const data = current as unknown as SaveData;
  if (!isBackupNote(data.lastBackup)) delete data.lastBackup;
  return from === SCHEMA_VERSION
    ? { status: 'loaded', data }
    : { status: 'migrated', data, from };
}

export interface Store {
  get(): SaveData;
  update(change: (data: SaveData) => void): void;
  /** Swap in a whole save, such as a restored backup. */
  replace(data: SaveData): void;
  /** How the save was found at startup, for the test bench and the parent page. */
  readonly loadStatus: LoadResult['status'];
  /** False if writes fail (e.g. storage disabled); progress then lasts only this visit. */
  readonly persistent: boolean;
}

export function createStore(backend: StorageLike, now: Date = new Date()): Store {
  let raw: string | null = null;
  let persistent = true;
  try {
    raw = backend.getItem(SAVE_KEY);
  } catch {
    persistent = false;
  }

  const result = parseSave(raw, now);
  if (result.status === 'unreadable' && raw !== null) {
    try {
      backend.setItem(BACKUP_KEY, raw);
    } catch {
      persistent = false;
    }
  }

  let data = result.data;

  function write(): void {
    if (!persistent) return;
    try {
      backend.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      persistent = false;
    }
  }

  if (result.status !== 'loaded') write();

  return {
    get: () => data,
    update(change) {
      const next = structuredCloneSafe(data);
      change(next);
      data = next;
      write();
    },
    replace(next) {
      data = structuredCloneSafe(next);
      write();
    },
    loadStatus: result.status,
    get persistent() {
      return persistent;
    },
  };
}

function structuredCloneSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** localStorage, or an in-memory stand-in when the browser blocks it. */
export function browserStorage(): StorageLike {
  try {
    const probe = '__mathfacts_probe__';
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    const memory = new Map<string, string>();
    return {
      getItem: (k) => memory.get(k) ?? null,
      setItem: (k, v) => void memory.set(k, v),
    };
  }
}

/**
 * Ask the browser not to evict our data under storage pressure.
 * Not all browsers support it or grant it; the export file (step 5) is the real backup.
 */
export async function requestPersistence(): Promise<boolean | null> {
  try {
    if (navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    // ignore
  }
  return null;
}
