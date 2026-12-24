/**
 * The facts themselves: which ones exist, how they are asked, how hard they are.
 *
 * A key is `op:a:b`. For mul and add, a <= b, so 7 x 8 and 8 x 7 share one key.
 * div and sub are the inverse of a pair: div:a:b asks (a*b) ÷ b, sub:a:b asks (a+b) − b.
 * gap is a missing number: gap:a:b asks a × ? = a*b, and the answer is b.
 */
export type Op = 'mul' | 'div' | 'add' | 'sub' | 'gap';
export type FactKey = string;
/** 1 is easiest. */
export type Tier = 1 | 2 | 3 | 4;

export interface Settings {
  ops: Op[];
  min: number;
  max: number;
  roundLength: number;
}

export const DEFAULT_SETTINGS: Settings = { ops: ['mul'], min: 0, max: 12, roundLength: 12 };

export interface Question {
  key: FactKey;
  op: Op;
  left: number;
  right: number;
  answer: number;
  /** The other order: 8 x 7 for 7 x 8, or ? x 7 for 7 x ?. */
  flipped: boolean;
}

export function parseKey(key: FactKey): { op: Op; a: number; b: number } {
  const m = /^(mul|div|add|sub|gap):(\d+):(\d+)$/.exec(key);
  if (!m) throw new Error(`Bad fact key: ${key}`);
  return { op: m[1] as Op, a: Number(m[2]), b: Number(m[3]) };
}

export function factKeys(settings: Pick<Settings, 'ops' | 'min' | 'max'>): FactKey[] {
  const keys: FactKey[] = [];
  for (const op of settings.ops) {
    const commutes = op === 'mul' || op === 'add';
    for (let a = settings.min; a <= settings.max; a++) {
      for (let b = commutes ? a : settings.min; b <= settings.max; b++) {
        if (op === 'div' && b === 0) continue;
        // 0 × ? = 0 has every number as its answer.
        if (op === 'gap' && a === 0) continue;
        keys.push(`${op}:${a}:${b}`);
      }
    }
  }
  return keys;
}

export function questionFor(key: FactKey, flipped = false): Question {
  const { op, a, b } = parseKey(key);
  switch (op) {
    case 'mul':
    case 'add': {
      const [left, right] = flipped ? [b, a] : [a, b];
      return { key, op, left, right, answer: op === 'mul' ? a * b : a + b, flipped };
    }
    case 'div':
      return { key, op, left: a * b, right: b, answer: a, flipped: false };
    case 'sub':
      return { key, op, left: a + b, right: b, answer: a, flipped: false };
    case 'gap':
      return { key, op, left: a, right: a * b, answer: b, flipped };
  }
}

/** Rough order in which facts are usually learned. Sets what is "easy" and what is introduced next. */
export function tierOf(key: FactKey): Tier {
  const { op, a, b } = parseKey(key);
  const has = (...ns: number[]) => ns.includes(a) || ns.includes(b);
  if (op === 'mul' || op === 'div' || op === 'gap') {
    if (has(0, 1, 2, 10)) return 1;
    if (has(3, 5, 11)) return 2;
    if (has(4, 9) || a === b) return 3;
    return 4;
  }
  if (has(0, 1, 2, 10)) return 1;
  if (a + b <= 10 || a === b) return 2;
  if (a + b <= 15) return 3;
  return 4;
}

/** The multiplication fact behind a missing-number question. */
export function basisOf(key: FactKey): FactKey | null {
  const { op, a, b } = parseKey(key);
  return op === 'gap' ? `mul:${Math.min(a, b)}:${Math.max(a, b)}` : null;
}
