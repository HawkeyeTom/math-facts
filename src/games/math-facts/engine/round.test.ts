import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, factKeys, tierOf, type Question, type Settings } from './facts';
import { bucketOf, emptyProgress, localDay, newRecord, type Progress } from './progress';
import { startRound, submit, type Rng, type Round } from './round';

const now = new Date(2026, 11, 30, 16, 0);
const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);

function seeded(seed: number): Rng {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Easy half known, some being learned, the rest new. */
function midway(): Progress {
  const p = emptyProgress();
  p.warmedUp = ['mul'];
  for (const key of factKeys(DEFAULT_SETTINGS)) {
    if (tierOf(key) <= 2) p.facts[key] = newRecord(4, now);
    else if (tierOf(key) === 3) p.facts[key] = newRecord(1, now);
  }
  return p;
}

type Answer = 'fast' | 'slow' | 'second' | 'missed';

function play(
  progress: Progress,
  answer: (q: Question, index: number, round: Round) => Answer,
  { seed = 1, settings = DEFAULT_SETTINGS }: { seed?: number; settings?: Settings } = {},
) {
  const rng = seeded(seed);
  let round = startRound(progress, settings, now, rng);
  const asked: Round[] = [];
  const events: string[] = [];
  const send = (value: number, ms: number) => {
    const r = submit(round, progress, value, ms, now, rng);
    ({ round, progress } = r);
    events.push(r.event.type);
  };
  while (!round.done) {
    asked.push(round);
    const q = round.question;
    const a = answer(q, round.turns.length, round);
    if (a === 'second' || a === 'missed') send(q.answer + 1, 2000);
    if (a === 'missed') send(q.answer + 1, 2000);
    send(q.answer, a === 'slow' ? 6000 : 1500);
  }
  return { round, progress, asked, events };
}

describe('round', () => {
  it('has 12 questions and never repeats a fact when all are right', () => {
    for (const seed of SEEDS) {
      const { round } = play(midway(), () => 'fast', { seed });
      expect(round.turns).toHaveLength(12);
      expect(new Set(round.turns.map((t) => t.key)).size).toBe(12);
    }
  });

  it('opens and closes with a known fact, whatever happens between', () => {
    for (const seed of SEEDS) {
      const r = seeded(seed + 999);
      const { round } = play(midway(), () => (r() < 0.5 ? 'missed' : 'fast'), { seed });
      expect(round.turns[0]!.bucket).toBe('known');
      expect(round.turns[11]!.bucket).toBe('known');
    }
  });

  it('is about 70% known, 20% learning, 10% new', () => {
    const p = midway();
    // 85% right lately, and progress held still, so the normal mix applies throughout.
    p.recent = Array.from({ length: 20 }, (_, i) => i % 7 !== 0);
    const rng = seeded(2);
    let round = startRound(p, DEFAULT_SETTINGS, now, rng);
    while (!round.done) round = submit(round, p, round.question.answer, 1500, now, rng).round;
    const count = (b: string) => round.turns.filter((t) => t.bucket === b).length;
    expect([count('known'), count('learning'), count('new')]).toEqual([9, 2, 1]);
  });

  it('hints on the first miss, then shows the answer and waits for it to be typed', () => {
    const p = midway();
    const rng = seeded(1);
    let r = { round: startRound(p, DEFAULT_SETTINGS, now, rng), progress: p };
    const { answer, key } = r.round.question;
    const wrong = submit(r.round, r.progress, answer + 1, 1000, now, rng);
    expect(wrong.event).toEqual({ type: 'hint' });
    const again = submit(wrong.round, wrong.progress, answer + 1, 2000, now, rng);
    expect(again.event).toEqual({ type: 'reveal', answer });
    const typo = submit(again.round, again.progress, answer + 1, 3000, now, rng);
    expect(typo.event.type).toBe('copy-again');
    expect(typo.round.turns).toHaveLength(0);
    r = submit(typo.round, typo.progress, answer, 4000, now, rng);
    expect(r.round.turns).toHaveLength(1);
    expect(r.progress.facts[key]!.level).toBe(3);
  });

  it('brings a missed fact back 3 or 4 questions later, in the same order', () => {
    for (const seed of SEEDS) {
      for (const missAt of [0, 3, 6]) {
        const { asked, round } = play(midway(), (_, i) => (i === missAt ? 'missed' : 'fast'), { seed });
        const back = asked.findIndex((r) => r.isComeback);
        expect([3, 4]).toContain(back - missAt);
        expect(asked[back]!.question).toEqual(asked[missAt]!.question);
        expect(round.turns.filter((t) => t.comeback)).toHaveLength(1);
      }
    }
  });

  it('keeps both comebacks 3 or 4 later after two misses in a row, with 2 known facts between', () => {
    for (const seed of SEEDS) {
      const { asked } = play(midway(), (_, i) => (i === 3 || i === 4 ? 'missed' : 'fast'), { seed });
      expect(asked[5]!.bucket).toBe('known');
      expect(asked[6]!.bucket).toBe('known');
      expect(asked[7]!.question.key).toBe(asked[3]!.question.key);
      expect(asked[8]!.question.key).toBe(asked[4]!.question.key);
    }
  });

  it('does not raise the level for a comeback', () => {
    const { asked, progress } = play(midway(), (_, i) => (i === 3 ? 'missed' : 'fast'));
    const key = asked[3]!.question.key;
    const before = asked[3]!.bucket === 'known' ? 4 : asked[3]!.bucket === 'learning' ? 1 : 0;
    expect(progress.facts[key]!.level).toBe(Math.max(0, before - 1));
  });

  it('pauses the streak on a miss instead of resetting it', () => {
    const { asked } = play(midway(), (_, i) => (i === 4 ? 'missed' : 'fast'));
    expect(asked.map((r) => r.streak).slice(0, 7)).toEqual([0, 1, 2, 3, 4, 4, 5]);
  });

  it('still finishes when every answer is wrong', () => {
    for (const seed of SEEDS) {
      expect(play(midway(), () => 'missed', { seed }).round.turns).toHaveLength(12);
      expect(play(emptyProgress(), () => 'missed', { seed }).round.turns).toHaveLength(12);
    }
  });

  it('shows the other order next time', () => {
    const settings = { ...DEFAULT_SETTINGS, min: 7, max: 8 };
    const p: Progress = { ...emptyProgress(), warmedUp: ['mul'] };
    const orders = play(p, () => 'fast', { settings })
      .asked.filter((r) => r.question.key === 'mul:7:8')
      .map((r) => r.question.left);
    expect(orders.slice(0, 2)).toEqual([7, 8]);
  });

  it('prefers known facts that are due over ones that are not', () => {
    const p = midway();
    const dueKeys = factKeys(DEFAULT_SETTINGS).filter((k) => tierOf(k) === 2);
    for (const k of factKeys(DEFAULT_SETTINGS)) if (tierOf(k) === 1) p.facts[k]!.dueDay = localDay(now, 5);
    const { asked } = play(p, () => 'fast');
    const middle = asked.slice(1, -1).filter((r) => r.bucket === 'known');
    expect(middle.length).toBeGreaterThan(0);
    for (const r of middle) expect(dueKeys).toContain(r.question.key);
  });

  it('does not change the progress it was given, and survives being saved', () => {
    const p = midway();
    const copy = JSON.stringify(p);
    const { progress } = play(p, () => 'missed');
    expect(JSON.stringify(p)).toBe(copy);
    expect(JSON.parse(JSON.stringify(progress))).toEqual(progress);
  });

  it('rejects settings with no facts', () => {
    expect(() => startRound(emptyProgress(), { ...DEFAULT_SETTINGS, ops: [] }, now, seeded(1))).toThrow();
  });
});

describe('missing numbers', () => {
  const both: Settings = { ...DEFAULT_SETTINGS, ops: ['mul', 'gap'] };
  it('needs no warm-up when multiplication is on, but has one on its own', () => {
    expect(startRound(midway(), both, now, seeded(1)).warmup).toBeNull();
    expect(startRound(midway(), { ...both, ops: ['gap'] }, now, seeded(1)).warmup).toBe('gap');
  });
  it('asks only about multiplication facts he knows', () => {
    let asked = 0;
    for (const seed of SEEDS) {
      let progress = midway();
      for (let i = 0; i < 3; i++) {
        const r = play(progress, () => 'fast', { seed: seed + i * 1000, settings: both });
        progress = r.progress;
        for (const { question: q } of r.asked) {
          if (q.op !== 'gap') continue;
          asked++;
          expect(tierOf(q.key), q.key).toBeLessThanOrEqual(3);
          const basis = `mul:${Math.min(q.left, q.answer)}:${Math.max(q.left, q.answer)}`;
          expect(progress.facts[basis]!.level).toBeGreaterThanOrEqual(3);
        }
      }
    }
    expect(asked).toBeGreaterThan(0);
  });
  it('keeps its own level, apart from the multiplication fact', () => {
    const p = midway();
    p.facts['gap:2:9'] = newRecord(1, now);
    const { progress, asked } = play(p, (q) => (q.op === 'gap' ? 'missed' : 'fast'), { settings: both });
    const missed = asked.filter((r) => r.question.op === 'gap' && !r.isComeback);
    expect(missed.length).toBeGreaterThan(0);
    for (const r of missed) expect(progress.facts[r.question.key]!.level).toBe(0);
    expect(progress.facts['mul:2:9']!.level).toBeGreaterThanOrEqual(4);
  });
});

describe('warm-up', () => {
  const known = (p: Progress, tier: number) =>
    factKeys(DEFAULT_SETTINGS).filter((k) => tierOf(k) === tier && bucketOf(p.facts[k]) === 'known').length;

  it('runs once per operation', () => {
    const first = play(emptyProgress(), () => 'fast');
    expect(first.asked[0]!.warmup).toBe('mul');
    expect(startRound(first.progress, DEFAULT_SETTINGS, now, seeded(1)).warmup).toBeNull();
    const more: Settings = { ...DEFAULT_SETTINGS, ops: ['mul', 'div'] };
    expect(startRound(first.progress, more, now, seeded(1)).warmup).toBe('div');
  });

  it('places everything as known for someone who knows it all', () => {
    for (const seed of SEEDS) {
      const { progress } = play(emptyProgress(), () => 'fast', { seed });
      expect(Object.keys(progress.facts)).toHaveLength(91);
    }
  });

  it('finds the edge for someone who only knows the easy ones', () => {
    for (const seed of SEEDS) {
      const { progress, round } = play(emptyProgress(), (q) => (tierOf(q.key) <= 1 ? 'fast' : 'missed'), { seed });
      expect(known(progress, 1)).toBe(factKeys(DEFAULT_SETTINGS).filter((k) => tierOf(k) === 1).length);
      expect(known(progress, 2) + known(progress, 3) + known(progress, 4)).toBe(0);
      expect(round.turns[11]!.outcome).toBe('first');
    }
  });

  it('assumes nothing for someone who misses everything', () => {
    const { progress } = play(emptyProgress(), () => 'missed');
    expect(Object.keys(progress.facts)).toHaveLength(12);
    expect(Object.values(progress.facts).every((f) => f.level === 0)).toBe(true);
  });
});
