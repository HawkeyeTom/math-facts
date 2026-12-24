import { describe, expect, it } from 'vitest';
import { bossFor, bossKeys } from './boss';
import { DEFAULT_SETTINGS, parseKey } from './facts';
import { emptyProgress, newRecord, type Progress } from './progress';
import { startRound, submit } from './round';

const now = new Date(2026, 11, 30, 16, 0);
const tomorrow = new Date(2026, 11, 31, 16, 0);
const sevens = bossKeys({ op: 'mul', n: 7 }, DEFAULT_SETTINGS);

function knowsSevens(known = 13, practiced = 13): Progress {
  const p: Progress = { ...emptyProgress(), warmedUp: ['mul'] };
  sevens.forEach((key, i) => {
    p.facts[key] = { ...newRecord(i < known ? 3 : 1, now), attempts: i < practiced ? 2 : 0 };
  });
  return p;
}

function play(progress: Progress, misses: number) {
  let round = startRound(progress, DEFAULT_SETTINGS, now, Math.random);
  const send = (value: number) => ({ round, progress } = submit(round, progress, value, 1500, now, Math.random));
  while (!round.done) {
    const { answer } = round.question;
    if (round.turns.length < misses) {
      send(answer + 1);
      send(answer + 1);
    }
    send(answer);
  }
  return { round, progress };
}

describe('boss rounds', () => {
  it('has 13 facts in the 7s', () => {
    expect(sevens).toHaveLength(13);
  });
  it('appears when a family is nearly mastered', () => {
    expect(bossFor(knowsSevens(11), DEFAULT_SETTINGS, now)?.id).toBe('mul:7');
    expect(bossFor(knowsSevens(10), DEFAULT_SETTINGS, now)).toBeNull();
  });
  it('does not appear for facts only assumed known after the warm-up', () => {
    expect(bossFor(knowsSevens(13, 7), DEFAULT_SETTINGS, now)).toBeNull();
  });
  it('asks only that family', () => {
    const { round } = play(knowsSevens(), 0);
    expect(round.boss?.id).toBe('mul:7');
    for (const t of round.turns) {
      const { a, b } = parseKey(t.key);
      expect([a, b]).toContain(7);
    }
  });
  it('has a missing-number boss with 13 facts that all show its number', () => {
    const keys = bossKeys({ op: 'gap', n: 7 }, { ...DEFAULT_SETTINGS, ops: ['gap'] });
    expect(keys).toHaveLength(13);
    for (const key of keys) expect(parseKey(key).a).toBe(7);
  });
  it('stays beaten', () => {
    const { progress } = play(knowsSevens(), 2);
    expect(progress.bossesBeaten).toEqual(['mul:7']);
    expect(bossFor(progress, DEFAULT_SETTINGS, tomorrow)).toBeNull();
  });
  it('comes back another day if it was not beaten', () => {
    const { progress } = play(knowsSevens(), 6);
    expect(progress.bossesBeaten).toEqual([]);
    expect(bossFor({ ...knowsSevens(), lastBossDay: progress.lastBossDay }, DEFAULT_SETTINGS, now)).toBeNull();
    expect(bossFor({ ...knowsSevens(), lastBossDay: progress.lastBossDay }, DEFAULT_SETTINGS, tomorrow)?.id).toBe('mul:7');
  });
});
