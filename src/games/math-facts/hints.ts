/** Hints for a first miss: a nearby easier fact and a dot picture. Never the answer itself. */
import type { Question } from './engine/facts';

export interface Hint {
  text: string;
  /** Dots in rows. Those from `extraFrom` on are the part being added to the easier fact. */
  dots?: { count: number; perRow: number; extraFrom: number };
}

export const SYMBOL = { mul: '×', div: '÷', add: '+', sub: '−', gap: '×' } as const;

/** The question in words for the parent page and the end of a round: 7 × 8, or 7 × ? = 56. */
export function ask(q: Question): string {
  if (q.op !== 'gap') return `${q.left} ${SYMBOL[q.op]} ${q.right}`;
  const { before, after } = aroundAnswer(q);
  return `${before} ? ${after}`.trim();
}

/** What goes on each side of the answer box. */
export function aroundAnswer(q: Question): { before: string; after: string } {
  if (q.op !== 'gap') return { before: `${ask(q)} =`, after: '' };
  return q.flipped ? { before: '', after: `× ${q.left} = ${q.right}` } : { before: `${q.left} ×`, after: `= ${q.right}` };
}

export function hintFor(q: Question): Hint {
  switch (q.op) {
    case 'mul':
      return mulHint(Math.min(q.left, q.right), Math.max(q.left, q.right));
    case 'div':
      return {
        text: `How many ${q.right}s make ${q.left}? Think ${q.right} × ? = ${q.left}`,
        dots: grid(q.answer, q.right),
      };
    case 'add':
      return addHint(q.left, q.right);
    case 'gap':
      if (q.right === 0) return { text: `${q.left} times something makes nothing at all.` };
      if (q.left === 1) return { text: `Just one group makes ${q.right}. How big is it?`, dots: grid(1, q.right) };
      return { text: `Count by ${q.left}s until you reach ${q.right}. How many ${q.left}s is that?`, dots: grid(q.answer, q.left) };
    case 'sub':
      return { text: `Think ${q.right} + ? = ${q.left}` };
  }
}

function grid(rows: number, perRow: number, baseRows = rows): Hint['dots'] {
  return rows * perRow === 0 ? undefined : { count: rows * perRow, perRow, extraFrom: baseRows * perRow };
}

function mulHint(a: number, b: number): Hint {
  /** `rows` groups of `size`, starting from the easier `base` groups. */
  const buildUp = (rows: number, size: number, base: number): Hint => {
    const more = rows - base;
    const rest = more === 1 ? `Add one more ${size}.` : `Add ${more} more ${size}s.`;
    return { text: `${base} × ${size} = ${base * size}. ${rest}`, dots: grid(rows, size, base) };
  };

  if (a === 0) return { text: `Zero groups of ${b}. How many is that?` };
  if (a === 1) return { text: `Just one group of ${b}.`, dots: grid(1, b) };
  if (a === 2) return { text: `Double it: ${b} + ${b}`, dots: grid(2, b, 1) };
  if (a === 10 || b === 10) {
    const n = a === 10 ? b : a;
    return { text: `Count by tens, ${n} times.`, dots: grid(n, 10) };
  }
  if (b === 11 || b === 12) return buildUp(b, a, 10);
  if (b - a === 1) return buildUp(b, a, a);
  if (a === 5 || b === 5) {
    const n = a === 5 ? b : a;
    return { text: `Count by fives, ${n} times.`, dots: grid(n, 5) };
  }
  if (b === 9) return { text: `10 × ${a} = ${10 * a}. Take away one ${a}.`, dots: grid(9, a) };
  if (a === 3) return buildUp(3, b, 2);
  if (a === 4) return { text: `2 × ${b} = ${2 * b}. Now double it.`, dots: grid(4, b, 2) };
  return buildUp(a, b, a > 5 ? 5 : a - 1);
}

function addHint(left: number, right: number): Hint {
  const small = Math.min(left, right);
  const big = Math.max(left, right);
  const dots = left + right === 0 ? undefined : { count: left + right, perRow: 10, extraFrom: big };
  if (small === 0) return { text: `Start at ${big} and add nothing.`, dots };
  if (big - small === 1 && small > 2) return { text: `${small} + ${small} = ${2 * small}. Add one more.`, dots };
  if (big < 10 && big + small > 10) {
    const toTen = 10 - big;
    return { text: `${big} + ${toTen} = 10. Then add ${small - toTen} more.`, dots };
  }
  return { text: `Start at ${big} and count up ${small}.`, dots };
}
