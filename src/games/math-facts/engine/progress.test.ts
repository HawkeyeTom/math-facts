import { describe, expect, it } from 'vitest';
import { factKeys, questionFor, tierOf } from './facts';
import {
  addResult, EASIER_MIX, HARDER_MIX, localDay, mixFor, newRecord, NORMAL_MIX, placeAnswer, recordAnswer,
} from './progress';

const now = new Date(2026, 11, 30, 16, 0);

describe('facts', () => {
  it('counts 7x8 and 8x7 as one multiplication fact', () => {
    const keys = factKeys({ ops: ['mul'], min: 0, max: 12 });
    expect(keys).toHaveLength(91);
    expect(keys).toContain('mul:7:8');
    expect(keys).not.toContain('mul:8:7');
  });
  it('asks both orders', () => {
    expect(questionFor('mul:7:8')).toMatchObject({ left: 7, right: 8, answer: 56 });
    expect(questionFor('mul:7:8', true)).toMatchObject({ left: 8, right: 7, answer: 56 });
  });
  it('makes whole, non-negative division and subtraction facts, never dividing by 0', () => {
    for (const key of factKeys({ ops: ['div', 'sub'], min: 0, max: 12 })) {
      const q = questionFor(key);
      if (q.op === 'div') {
        expect(q.right).toBeGreaterThan(0);
        expect(q.left / q.right).toBe(q.answer);
      } else {
        expect(q.left - q.right).toBe(q.answer);
        expect(q.answer).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it('makes missing-number facts with exactly one answer each', () => {
    const keys = factKeys({ ops: ['gap'], min: 0, max: 12 });
    expect(keys).toHaveLength(12 * 13);
    for (const q of keys.map((k) => questionFor(k))) expect(q.left * q.answer).toBe(q.right);
    expect(keys.every((k) => questionFor(k).left > 0)).toBe(true);
  });
  it('ranks 2x9 easier than 7x8', () => {
    expect(tierOf('mul:2:9')).toBeLessThan(tierOf('mul:7:8'));
  });
});

describe('levels', () => {
  const at = (level: number) => newRecord(level, now);
  it('goes up only when right first time in under 4 seconds', () => {
    expect(recordAnswer(at(2), 'first', 3999, now).level).toBe(3);
    expect(recordAnswer(at(2), 'first', 4000, now).level).toBe(2);
    expect(recordAnswer(at(2), 'second', 1000, now).level).toBe(2);
  });
  it('does not go up before the fact is due, and keeps its due date', () => {
    const early = { ...at(2), dueDay: '2026-12-31' };
    expect(recordAnswer(early, 'first', 1000, now)).toMatchObject({ level: 2, dueDay: '2026-12-31', attempts: 1 });
    expect(recordAnswer(early, 'missed', 1000, now)).toMatchObject({ level: 1, dueDay: '2026-12-30' });
  });
  it('reaches at most level 2 on the first day', () => {
    let r = at(0);
    for (let i = 0; i < 6; i++) r = recordAnswer(r, 'first', 1000, now);
    expect(r).toMatchObject({ level: 2, dueDay: '2026-12-31' });
  });
  it('goes down one when missed twice', () => {
    expect(recordAnswer(at(2), 'missed', 1000, now).level).toBe(1);
  });
  it('stays within 0 to 5', () => {
    expect(recordAnswer(at(5), 'first', 1000, now).level).toBe(5);
    expect(recordAnswer(at(0), 'missed', 1000, now).level).toBe(0);
  });
  it('returns after same day, 1, 3, 7, 14 days', () => {
    const due = [0, 1, 2, 3, 4].map((l) => recordAnswer(at(l), 'first', 1000, now).dueDay);
    expect(due).toEqual(['2026-12-30', '2026-12-31', '2027-01-02', '2027-01-06', '2027-01-13']);
  });
  it('brings any missed fact back the same day', () => {
    expect(recordAnswer(at(5), 'second', 1000, now).dueDay).toBe('2026-12-30');
    expect(recordAnswer(at(5), 'missed', 1000, now).dueDay).toBe('2026-12-30');
  });
  it('counts attempts and keeps the last 10 real times', () => {
    let r = at(0);
    for (let i = 1; i <= 12; i++) r = recordAnswer(r, 'first', i * 100, now);
    r = recordAnswer(r, 'first', 600_000, now);
    r = recordAnswer(r, 'second', 50, now);
    expect(r).toMatchObject({ attempts: 14, firstTryCorrect: 13 });
    expect(r.times.map((t) => t.ms)).toEqual([300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200]);
  });
  it('places warm-up answers directly', () => {
    const place = (o: 'first' | 'second' | 'missed', ms: number) => placeAnswer(undefined, o, ms, now).level;
    expect([place('first', 1000), place('first', 9000), place('second', 1000), place('missed', 1000)]).toEqual([3, 2, 1, 0]);
  });
  it('uses local calendar days across daylight saving changes', () => {
    expect(localDay(new Date(2026, 2, 7, 23, 59), 1)).toBe('2026-03-08');
    expect(localDay(new Date(2026, 2, 8, 0, 1), 1)).toBe('2026-03-09');
  });
});

describe('difficulty', () => {
  const results = (right: number, wrong: number) => [...Array(right).fill(true), ...Array(wrong).fill(false)] as boolean[];
  it('eases off below 80% and pushes above 90%', () => {
    expect(mixFor(results(15, 5))).toBe(EASIER_MIX);
    expect(mixFor(results(16, 4))).toBe(NORMAL_MIX);
    expect(mixFor(results(18, 2))).toBe(NORMAL_MIX);
    expect(mixFor(results(19, 1))).toBe(HARDER_MIX);
  });
  it('waits for enough answers before changing anything', () => {
    expect(mixFor(results(0, 9))).toBe(NORMAL_MIX);
  });
  it('looks only at the last 20', () => {
    expect(addResult(results(20, 0), false)).toHaveLength(20);
  });
});
