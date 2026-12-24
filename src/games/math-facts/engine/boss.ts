/** Boss rounds: one whole round on a fact family he has nearly mastered, such as the 7s. */
import { factKeys, parseKey, type FactKey, type Op, type Settings } from './facts';
import { bucketOf, localDay, type Progress } from './progress';
import type { Turn } from './round';

export interface Boss {
  /** `op:n`, such as `mul:7`. */
  id: string;
  op: Op;
  n: number;
}

/** Share of the family that must be known. */
const KNOWN_SHARE = 0.8;
/** Share he must really have answered here, so facts assumed known after the warm-up do not count alone. */
const PRACTICED_SHARE = 0.6;
/** Right first time, to beat the boss. */
const BEATEN_SHARE = 0.75;

export function bossKeys(boss: Pick<Boss, 'op' | 'n'>, settings: Settings): FactKey[] {
  const commutes = boss.op === 'mul' || boss.op === 'add';
  return factKeys({ ...settings, ops: [boss.op] }).filter((key) => {
    const { a, b } = parseKey(key);
    // The 7s with a missing number are the ones that show a 7.
    if (boss.op === 'gap') return a === boss.n;
    return b === boss.n || (commutes && a === boss.n);
  });
}

export function bossFor(progress: Progress, settings: Settings, now: Date): Boss | null {
  if (progress.lastBossDay === localDay(now)) return null;
  for (const op of settings.ops) {
    // The 0s and 1s are too easy to deserve a boss.
    for (let n = Math.max(2, settings.min); n <= settings.max; n++) {
      const boss: Boss = { id: `${op}:${n}`, op, n };
      if (progress.bossesBeaten.includes(boss.id)) continue;
      const keys = bossKeys(boss, settings);
      // A narrow range would repeat the same few facts all round.
      if (keys.length < settings.roundLength / 2) continue;
      const known = keys.filter((k) => bucketOf(progress.facts[k]) === 'known').length;
      const practiced = keys.filter((k) => (progress.facts[k]?.attempts ?? 0) > 0).length;
      if (known >= keys.length * KNOWN_SHARE && practiced >= keys.length * PRACTICED_SHARE) return boss;
    }
  }
  return null;
}

export const isBossBeaten = (turns: Turn[]): boolean =>
  turns.filter((t) => t.outcome === 'first').length >= turns.length * BEATEN_SHARE;

export function bossName({ op, n }: Boss): string {
  if (op === 'mul') return `the ${n}s`;
  if (op === 'gap') return `the ${n}s with a missing number`;
  if (op === 'div') return `dividing by ${n}`;
  return op === 'add' ? `adding ${n}` : `taking away ${n}`;
}
