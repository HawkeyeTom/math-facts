import { describe, expect, it } from 'vitest';
import { emptyProgress, type Outcome, type Progress } from './engine/progress';
import type { Turn } from './engine/round';
import { winFor } from './win';

const today = '2026-12-30';
const turn = (key: string, outcome: Outcome, ms = 2000, extra: Partial<Turn> = {}): Turn => ({
  key, outcome, ms, bucket: 'known', comeback: false, ...extra,
});
const past = (key: string, ms: number, day: string): Progress => ({
  ...emptyProgress(),
  facts: { [key]: { attempts: 1, firstTryCorrect: 1, times: [{ ms, day }], level: 3, dueDay: today } },
});

describe('the end-of-round win', () => {
  it('compares with his own earlier time', () => {
    const win = winFor([turn('mul:7:8', 'first')], past('mul:7:8', 6000, '2026-12-22'), today);
    expect(win).toBe('You got 7 × 8 in 2 seconds. Last week it took 6.');
  });
  it('does not claim a speedup against today, or when he was slower', () => {
    expect(winFor([turn('mul:7:8', 'first')], past('mul:7:8', 6000, today), today)).not.toContain('took');
    expect(winFor([turn('mul:7:8', 'first')], past('mul:7:8', 1000, '2026-12-22'), today)).not.toContain('took');
  });
  it('puts a comeback first', () => {
    const turns = [turn('mul:6:7', 'missed'), turn('mul:6:7', 'first', 2000, { comeback: true })];
    expect(winFor(turns, emptyProgress(), today)).toContain('Comeback! 6 × 7');
  });
  it('picks the hardest new fact, and does not say he is still learning it', () => {
    const turns = ['mul:1:3', 'mul:7:8', 'mul:2:12'].map((k) => turn(k, 'first', 2000, { bucket: 'new' }));
    expect(winFor(turns, emptyProgress(), today)).toBe('You got 7 × 8 the very first time you saw it here.');
  });
  it('celebrates a beaten boss, and never mentions losing to one', () => {
    const boss = { id: 'mul:7', op: 'mul', n: 7 } as const;
    const right = turn('mul:7:8', 'first');
    const wrong = turn('mul:7:9', 'missed');
    expect(winFor([right, right, right, wrong], emptyProgress(), today, boss)).toBe(
      'You beat the boss of the 7s! 3 of 4 right on the first try.',
    );
    expect(winFor([right, wrong, wrong, wrong], emptyProgress(), today, boss)).toBe('You got 7 × 8 in 2 seconds.');
  });
  it('stays positive and true when everything was wrong', () => {
    const win = winFor([turn('mul:6:7', 'missed'), turn('mul:6:8', 'missed')], emptyProgress(), today);
    expect(win).toBe('You practiced 2 tricky facts and finished the whole round.');
  });
});
