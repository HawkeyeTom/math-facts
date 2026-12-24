/**
 * What this game saves. `readData` accepts anything, including older saves and
 * imported files, and always returns something the game can run on.
 */
import { DEFAULT_SETTINGS, parseKey, type Op, type Settings } from './engine/facts';
import { emptyProgress, MAX_LEVEL, type FactRecord, type Progress } from './engine/progress';

export interface GameSettings extends Settings {
  showTimer: boolean;
}

export interface MathFactsData {
  progress: Progress;
  settings: GameSettings;
  /** Milliseconds spent answering, by local day. */
  played: Record<string, number>;
}

export const OPS: readonly Op[] = ['mul', 'gap', 'div', 'add', 'sub'];
export const ROUND_LENGTHS = [8, 10, 12, 16, 20] as const;
export const RANGE_LIMIT = 12;
/** Any narrower and a round would keep repeating the same few facts. */
export const MIN_SPAN = 4;
/** One question counts for at most this long, in case the tablet was put down. */
const MAX_QUESTION_MS = 60_000;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Bag) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const whole = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max ? v : fallback;
const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v);
const isOp = (v: unknown): v is Op => OPS.includes(v as Op);

export function readData(saved: unknown): MathFactsData {
  const data = bag(saved);
  const progress = bag(data.progress);
  return {
    progress: {
      facts: readFacts(progress.facts),
      recent: list(progress.recent).filter((r): r is boolean => typeof r === 'boolean'),
      warmedUp: list(progress.warmedUp).filter(isOp),
      bossesBeaten: list(progress.bossesBeaten).filter((b): b is string => typeof b === 'string'),
      lastBossDay: isDay(progress.lastBossDay) ? progress.lastBossDay : '',
    },
    settings: readSettings(data.settings),
    played: Object.fromEntries(
      Object.entries(bag(data.played)).filter(([day, ms]) => isDay(day) && count(ms) > 0),
    ) as Record<string, number>,
  };
}

function readFacts(saved: unknown): Progress['facts'] {
  const facts: Progress['facts'] = {};
  for (const [key, value] of Object.entries(bag(saved))) {
    try {
      parseKey(key);
    } catch {
      continue;
    }
    const r = bag(value);
    if (!isDay(r.dueDay)) continue;
    const attempts = count(r.attempts);
    facts[key] = {
      attempts,
      firstTryCorrect: Math.min(attempts, count(r.firstTryCorrect)),
      times: list(r.times)
        .map(bag)
        .filter((t): t is Bag & FactRecord['times'][number] => count(t.ms) > 0 && isDay(t.day))
        .map(({ ms, day }) => ({ ms, day })),
      level: whole(r.level, 0, MAX_LEVEL, 0),
      dueDay: r.dueDay,
    };
  }
  return facts;
}

function readSettings(saved: unknown): GameSettings {
  const s = bag(saved);
  const ops = OPS.filter((op) => list(s.ops).includes(op));
  let min = whole(s.min, 0, RANGE_LIMIT, DEFAULT_SETTINGS.min);
  let max = whole(s.max, 0, RANGE_LIMIT, DEFAULT_SETTINGS.max);
  if (max - min < MIN_SPAN) ({ min, max } = DEFAULT_SETTINGS);
  return {
    ops: ops.length > 0 ? ops : [...DEFAULT_SETTINGS.ops],
    min,
    max,
    roundLength: ROUND_LENGTHS.find((n) => n === s.roundLength) ?? DEFAULT_SETTINGS.roundLength,
    showTimer: s.showTimer === true,
  };
}

export function addPlayed(played: MathFactsData['played'], day: string, ms: number): MathFactsData['played'] {
  return { ...played, [day]: (played[day] ?? 0) + Math.min(MAX_QUESTION_MS, Math.max(0, Math.round(ms))) };
}

/** Clears what he has done and keeps how the parent set the game up. */
export const resetData = (data: MathFactsData): MathFactsData => ({
  progress: emptyProgress(),
  settings: data.settings,
  played: {},
});
