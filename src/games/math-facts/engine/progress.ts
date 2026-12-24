/**
 * What the player knows, fact by fact, and when each fact is due again.
 * Everything here is plain JSON, so the shell can save it as is.
 */
import { tierOf, type FactKey, type Op } from './facts';

export const MAX_LEVEL = 5;
/** At this level and above a fact counts as known. */
export const KNOWN_LEVEL = 3;
export const FAST_MS = 4000;
/** Days until a fact returns, by level. */
export const INTERVAL_DAYS = [0, 0, 1, 3, 7, 14] as const;

const TIMES_KEPT = 10;
/** Longer than this means he walked away, not that he was thinking. */
const MAX_TIMED_MS = 30_000;
const RESULTS_KEPT = 20;
const RESULTS_NEEDED = 10;

export interface FactRecord {
  attempts: number;
  firstTryCorrect: number;
  /** Correct first tries only, oldest first. Dated, so praise can compare with last week. */
  times: { ms: number; day: string }[];
  level: number;
  /** Local calendar day, YYYY-MM-DD. */
  dueDay: string;
}

export interface Progress {
  facts: Record<FactKey, FactRecord>;
  /** Recent first-try results, oldest first; steers difficulty. */
  recent: boolean[];
  /** Operations whose warm-up is finished. */
  warmedUp: Op[];
  /** Fact families whose boss he has beaten, such as `mul:7`. */
  bossesBeaten: string[];
  /** Local day of the last finished boss round; at most one a day. */
  lastBossDay: string;
}

/** first: right first time. second: right after a hint. missed: the answer had to be shown. */
export type Outcome = 'first' | 'second' | 'missed';
export type Bucket = 'known' | 'learning' | 'new';

export const emptyProgress = (): Progress => ({
  facts: {},
  recent: [],
  warmedUp: [],
  bossesBeaten: [],
  lastBossDay: '',
});

/** Calendar days, not 24-hour periods: 4pm today to 3pm tomorrow is one day. */
export function localDay(now: Date, plusDays = 0): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + plusDays);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

export function bucketOf(record: FactRecord | undefined): Bucket {
  if (!record) return 'new';
  return record.level >= KNOWN_LEVEL ? 'known' : 'learning';
}

export function newRecord(level: number, now: Date): FactRecord {
  return { attempts: 0, firstTryCorrect: 0, times: [], level, dueDay: localDay(now) };
}

function logAttempt(record: FactRecord, outcome: Outcome, ms: number, now: Date): FactRecord {
  const first = outcome === 'first';
  const timed = first && ms <= MAX_TIMED_MS;
  return {
    ...record,
    attempts: record.attempts + 1,
    firstTryCorrect: record.firstTryCorrect + (first ? 1 : 0),
    times: timed ? [...record.times, { ms, day: localDay(now) }].slice(-TIMES_KEPT) : record.times,
  };
}

/** Update one fact after a normal question. */
export function recordAnswer(
  record: FactRecord | undefined,
  outcome: Outcome,
  ms: number,
  now: Date,
): FactRecord {
  const old = record ?? newRecord(0, now);
  if (outcome === 'first' && old.dueDay > localDay(now)) {
    // Early practice is welcome but proves nothing about remembering, so it changes no level or date.
    return logAttempt(old, outcome, ms, now);
  }
  let level = old.level;
  if (outcome === 'first' && ms < FAST_MS) level = Math.min(MAX_LEVEL, level + 1);
  if (outcome === 'missed') level = Math.max(0, level - 1);
  // Any miss brings the fact back the same day, whatever its level.
  const days = outcome === 'first' ? INTERVAL_DAYS[level]! : 0;
  return { ...logAttempt(old, outcome, ms, now), level, dueDay: localDay(now, days) };
}

/** Update one fact after a warm-up question, which places it directly instead of one level at a time. */
export function placeAnswer(
  record: FactRecord | undefined,
  outcome: Outcome,
  ms: number,
  now: Date,
): FactRecord {
  const level =
    outcome === 'missed' ? 0 : outcome === 'second' ? 1 : ms < FAST_MS ? KNOWN_LEVEL : KNOWN_LEVEL - 1;
  return { ...logAttempt(record ?? newRecord(0, now), outcome, ms, now), level, dueDay: localDay(now) };
}

export function addResult(recent: boolean[], firstTry: boolean): boolean[] {
  return [...recent, firstTry].slice(-RESULTS_KEPT);
}

export type Mix = Record<Bucket, number>;
export const NORMAL_MIX: Mix = { known: 0.7, learning: 0.2, new: 0.1 };
export const EASIER_MIX: Mix = { known: 0.85, learning: 0.15, new: 0 };
export const HARDER_MIX: Mix = { known: 0.5, learning: 0.3, new: 0.2 };

/** Aim for 80-90% right first time. */
export function mixFor(recent: boolean[]): Mix {
  if (recent.length < RESULTS_NEEDED) return NORMAL_MIX;
  const accuracy = recent.filter(Boolean).length / recent.length;
  if (accuracy < 0.8) return EASIER_MIX;
  if (accuracy > 0.9) return HARDER_MIX;
  return NORMAL_MIX;
}

/** Higher is safer to ask when he needs a sure thing. */
export function confidence(key: FactKey, record: FactRecord | undefined): number {
  return (record?.level ?? -1) * 10 - tierOf(key);
}
