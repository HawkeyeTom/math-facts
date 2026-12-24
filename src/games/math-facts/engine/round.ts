/**
 * One round, as a pure state machine:
 *
 *   startRound -> submit -> submit -> ... -> round.done
 *
 * The UI shows `round.question`, times the first try, passes each typed answer
 * to `submit`, and saves the progress that comes back.
 */
import { bossFor, bossKeys, isBossBeaten, type Boss } from './boss';
import { basisOf, factKeys, questionFor, tierOf, type FactKey, type Op, type Question, type Settings, type Tier } from './facts';
import {
  addResult,
  bucketOf,
  confidence,
  FAST_MS,
  KNOWN_LEVEL,
  localDay,
  mixFor,
  newRecord,
  placeAnswer,
  recordAnswer,
  type Bucket,
  type Outcome,
  type Progress,
} from './progress';

/** Returns 0 <= n < 1. Passed in so tests can repeat a round exactly. */
export type Rng = () => number;

export interface Turn {
  key: FactKey;
  bucket: Bucket;
  comeback: boolean;
  outcome: Outcome;
  /** Time to the first try. */
  ms: number;
}

export interface Round {
  settings: Settings;
  /** Set when this round is the warm-up for an operation. */
  warmup: Op | null;
  /** Set when this round is all about one fact family. */
  boss: Boss | null;
  turns: Turn[];
  question: Question;
  bucket: Bucket;
  isComeback: boolean;
  /** try: first go. retry: hint showing. copy: answer showing, type it to move on. */
  phase: 'try' | 'retry' | 'copy';
  firstMs: number;
  /** A miss pauses the streak; it never resets. */
  streak: number;
  comebacks: { key: FactKey; flipped: boolean; at: number }[];
  /** Easy questions still owed after two misses in a row. */
  easyLeft: number;
  done: boolean;
}

export type RoundEvent =
  | { type: 'correct'; outcome: 'first' | 'second'; fast: boolean; comeback: boolean }
  | { type: 'hint' }
  | { type: 'reveal'; answer: number }
  | { type: 'copied' }
  | { type: 'copy-again'; answer: number };

const COMEBACK_GAP = 3;
const SURE_THING_CHOICES = 5;

interface Pick {
  key: FactKey;
  flipped: boolean;
  comeback: boolean;
}

export function startRound(progress: Progress, settings: Settings, now: Date, rng: Rng): Round {
  if (factKeys(settings).length === 0) throw new Error('No facts match these settings');
  const warmup = settings.ops.find((op) => !progress.warmedUp.includes(op) && !buildsOnMul(op, settings)) ?? null;
  const blank: Round = {
    settings,
    warmup,
    boss: warmup ? null : bossFor(progress, settings, now),
    turns: [],
    question: questionFor(factKeys(settings)[0]!),
    bucket: 'new',
    isComeback: false,
    phase: 'try',
    firstMs: 0,
    streak: 0,
    comebacks: [],
    easyLeft: 0,
    done: false,
  };
  return ask(blank, progress, now, rng);
}

/** `ms` is the time since the question appeared; only the first try's time is kept. */
export function submit(
  round: Round,
  progress: Progress,
  value: number,
  ms: number,
  now: Date,
  rng: Rng,
): { round: Round; progress: Progress; event: RoundEvent } {
  if (round.done) throw new Error('This round is over');
  const { answer } = round.question;
  const right = value === answer;

  if (round.phase === 'copy') {
    if (!right) return { round, progress, event: { type: 'copy-again', answer } };
    return { ...finishTurn(round, progress, 'missed', round.firstMs, now, rng), event: { type: 'copied' } };
  }
  if (round.phase === 'retry') {
    if (!right) return { round: { ...round, phase: 'copy' }, progress, event: { type: 'reveal', answer } };
    return {
      ...finishTurn(round, progress, 'second', round.firstMs, now, rng),
      event: { type: 'correct', outcome: 'second', fast: false, comeback: false },
    };
  }
  if (!right) return { round: { ...round, phase: 'retry', firstMs: ms }, progress, event: { type: 'hint' } };
  return {
    ...finishTurn(round, progress, 'first', ms, now, rng),
    event: { type: 'correct', outcome: 'first', fast: ms < FAST_MS, comeback: round.isComeback },
  };
}

function finishTurn(
  round: Round,
  progress: Progress,
  outcome: Outcome,
  ms: number,
  now: Date,
  rng: Rng,
): { round: Round; progress: Progress } {
  const { key, flipped } = round.question;
  const index = round.turns.length;
  const turns = [...round.turns, { key, bucket: round.bucket, comeback: round.isComeback, outcome, ms }];
  const missed = outcome !== 'first';

  const next: Round = {
    ...round,
    turns,
    streak: round.streak + (missed ? 0 : 1),
    easyLeft: Math.max(0, round.easyLeft - 1),
    comebacks: round.isComeback ? round.comebacks.filter((c) => c.key !== key) : round.comebacks,
    done: turns.length >= round.settings.roundLength,
  };
  // Two misses in a row, counting each miss toward one pair only.
  if (missedInRow(turns) % 2 === 0 && missed) next.easyLeft = 2;
  // The warm-up is for finding his level, so it has no comebacks.
  if (missed && !round.isComeback && !round.warmup) {
    next.comebacks = [...next.comebacks, { key, flipped, at: index + COMEBACK_GAP }];
  }

  let updated = progress;
  if (round.warmup) {
    updated = withFact(progress, key, placeAnswer(progress.facts[key], outcome, ms, now));
    if (next.done) updated = finishWarmup(updated, round.warmup, turns, round.settings, now);
  } else if (!round.isComeback) {
    // Repeating an answer seen minutes ago is not evidence, so comebacks earn the bonus but no level.
    updated = {
      ...withFact(progress, key, recordAnswer(progress.facts[key], outcome, ms, now)),
      recent: addResult(progress.recent, !missed),
    };
  }
  if (next.done && round.boss) {
    const { id } = round.boss;
    updated = {
      ...updated,
      lastBossDay: localDay(now),
      bossesBeaten: isBossBeaten(turns) ? [...updated.bossesBeaten, id] : updated.bossesBeaten,
    };
  }
  return { round: next.done ? next : ask(next, updated, now, rng), progress: updated };
}

const withFact = (p: Progress, key: FactKey, record: Progress['facts'][string]): Progress => ({
  ...p,
  facts: { ...p.facts, [key]: record },
});

function missedInRow(turns: Turn[]): number {
  let n = 0;
  while (n < turns.length && turns[turns.length - 1 - n]!.outcome !== 'first') n++;
  return n;
}

function ask(round: Round, progress: Progress, now: Date, rng: Rng): Round {
  const pick = round.warmup
    ? pickWarmup(round, round.warmup, progress, rng)
    : pickNormal(round, progress, now, rng);
  return {
    ...round,
    question: questionFor(pick.key, pick.flipped),
    bucket: bucketOf(progress.facts[pick.key]),
    isComeback: pick.comeback,
    phase: 'try',
    firstMs: 0,
  };
}

function pickNormal(round: Round, progress: Progress, now: Date, rng: Rng): Pick {
  const { turns, settings } = round;
  const pool = unasked(round.boss ? bossKeys(round.boss, settings) : unlocked(settings, progress), turns);
  const fresh = (key: FactKey): Pick => ({ key, flipped: nextOrder(key, progress), comeback: false });

  const opening = turns.length === 0;
  const closing = turns.length === settings.roundLength - 1;
  if (opening || closing || round.easyLeft > 0) return fresh(sureThing(pool, progress, rng));

  const comeback = round.comebacks.find((c) => c.at <= turns.length);
  if (comeback) return { key: comeback.key, flipped: comeback.flipped, comeback: true };

  return fresh(fromMix(pool, turns, progress, now, rng));
}

/** With multiplication on, missing numbers grow out of the facts he knows, so they need no warm-up. */
const buildsOnMul = (op: Op, settings: Settings): boolean => op === 'gap' && settings.ops.includes('mul');

/** Holds back 7 x ? = 56 until he knows 7 x 8. */
function unlocked(settings: Settings, progress: Progress): FactKey[] {
  const keys = factKeys(settings);
  if (!buildsOnMul('gap', settings)) return keys;
  return keys.filter((key) => {
    const basis = basisOf(key);
    return basis === null || progress.facts[key] !== undefined || bucketOf(progress.facts[basis]) === 'known';
  });
}

/** Facts not yet asked this round. A tiny range can run out; then only avoid repeating the last one. */
function unasked(keys: FactKey[], turns: Turn[]): FactKey[] {
  const asked = new Set(turns.map((t) => t.key));
  const left = keys.filter((k) => !asked.has(k));
  if (left.length > 0) return left;
  const others = keys.filter((k) => k !== turns[turns.length - 1]?.key);
  return others.length > 0 ? others : keys;
}

/** Alternate 7 x 8 and 8 x 7. */
function nextOrder(key: FactKey, progress: Progress): boolean {
  return (progress.facts[key]?.attempts ?? 0) % 2 === 1;
}

function sureThing(pool: FactKey[], progress: Progress, rng: Rng): FactKey {
  const ranked = shuffle(pool, rng).sort(
    (x, y) => confidence(y, progress.facts[y]) - confidence(x, progress.facts[x]),
  );
  // Vary the choice, but only among known facts; otherwise take the single safest.
  const known = ranked.filter((k) => bucketOf(progress.facts[k]) === 'known').slice(0, SURE_THING_CHOICES);
  return known.length > 0 ? pickOne(known, rng) : ranked[0]!;
}

/** Easiest first; a missing number is a step harder than the fact it comes from. */
const introOrder = (key: FactKey): number => tierOf(key) + (basisOf(key) ? 1 : 0);

const FALLBACK: Record<Bucket, Bucket[]> = {
  known: ['known', 'learning', 'new'],
  learning: ['learning', 'new', 'known'],
  new: ['new', 'learning', 'known'],
};

/** Ask from whichever bucket is furthest behind its share of the round so far. */
function fromMix(pool: FactKey[], turns: Turn[], progress: Progress, now: Date, rng: Rng): FactKey {
  const mix = mixFor(progress.recent);
  const behind = (b: Bucket) => mix[b] * (turns.length + 1) - turns.filter((t) => t.bucket === b).length;
  const wanted = (['known', 'learning', 'new'] as const).reduce((best, b) => (behind(b) > behind(best) ? b : best));

  for (const bucket of FALLBACK[wanted]) {
    const keys = shuffle(pool.filter((k) => bucketOf(progress.facts[k]) === bucket), rng);
    if (keys.length === 0) continue;
    if (bucket === 'new') return keys.sort((x, y) => introOrder(x) - introOrder(y))[0]!;
    // Overdue first, then whatever is due soonest. Everything already due today is treated alike.
    const today = localDay(now);
    const due = (k: FactKey) => progress.facts[k]!.dueDay;
    return keys.sort((x, y) => (due(x) <= today && due(y) <= today ? 0 : due(x) < due(y) ? -1 : due(x) > due(y) ? 1 : 0))[0]!;
  }
  throw new Error('No facts to ask');
}

// --- Warm-up: climb the tiers until it gets hard, then place everything below as known ---

function pickWarmup(round: Round, op: Op, progress: Progress, rng: Rng): Pick {
  const { turns, settings } = round;
  const closing = turns.length === settings.roundLength - 1;
  const target = closing || round.easyLeft > 0 ? 1 : warmupTier(turns);
  const pool = shuffle(unasked(factKeys({ ...settings, ops: [op] }), turns), rng);
  const distance = (k: FactKey) => Math.abs(tierOf(k) - target);
  const key = pool.sort((x, y) => distance(x) - distance(y))[0]!;
  return { key, flipped: nextOrder(key, progress), comeback: false };
}

/** Two quick right answers in a row move up a tier; a miss moves down one. */
export function warmupTier(turns: Turn[]): Tier {
  let tier = 1;
  let quick = 0;
  for (const t of turns) {
    if (t.outcome !== 'first') {
      tier = Math.max(1, tier - 1);
      quick = 0;
    } else if (t.ms < FAST_MS && tierOf(t.key) >= tier) {
      if (++quick === 2) {
        tier = Math.min(4, tier + 1);
        quick = 0;
      }
    } else if (t.ms >= FAST_MS) {
      quick = 0;
    }
  }
  return tier as Tier;
}

/**
 * Assume he knows the rest of each tier he handled easily, working up from the
 * easiest. A wrong guess corrects itself: misses bring those facts back down.
 */
function finishWarmup(progress: Progress, op: Op, turns: Turn[], settings: Settings, now: Date): Progress {
  const facts = { ...progress.facts };
  for (const tier of [1, 2, 3, 4] as const) {
    const seen = turns.filter((t) => tierOf(t.key) === tier);
    const quick = seen.filter((t) => t.ms < FAST_MS).length;
    const easy = seen.length >= 2 && seen.every((t) => t.outcome === 'first') && quick * 2 >= seen.length;
    if (!easy) break;
    for (const key of factKeys({ ...settings, ops: [op] })) {
      if (tierOf(key) === tier && !facts[key]) facts[key] = newRecord(KNOWN_LEVEL, now);
    }
  }
  return { ...progress, facts, warmedUp: [...progress.warmedUp, op] };
}

function pickOne<T>(items: T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)]!;
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
