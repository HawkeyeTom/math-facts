import { describe, expect, it } from 'vitest';
import { factKeys, questionFor } from './engine/facts';
import { aroundAnswer, ask, hintFor } from './hints';

const all = factKeys({ ops: ['mul', 'div', 'add', 'sub', 'gap'], min: 0, max: 12 }).map((k) => questionFor(k));

describe('hints', () => {
  it('uses the example from the spec', () => {
    const hint = hintFor(questionFor('mul:7:8'));
    expect(hint.text).toBe('7 × 7 = 49. Add one more 7.');
    expect(hint.dots).toEqual({ count: 56, perRow: 7, extraFrom: 49 });
  });

  it('puts the box where the missing number goes', () => {
    expect(aroundAnswer(questionFor('mul:7:8'))).toEqual({ before: '7 × 8 =', after: '' });
    expect(aroundAnswer(questionFor('gap:7:8'))).toEqual({ before: '7 ×', after: '= 56' });
    expect(aroundAnswer(questionFor('gap:7:8', true))).toEqual({ before: '', after: '× 7 = 56' });
    expect(ask(questionFor('gap:7:8'))).toBe('7 × ? = 56');
    expect(hintFor(questionFor('gap:7:8')).text).toBe('Count by 7s until you reach 56. How many 7s is that?');
  });

  it('is the same picture for 8 × 7', () => {
    expect(hintFor(questionFor('mul:7:8', true))).toEqual(hintFor(questionFor('mul:7:8')));
  });

  it('only states true sums, and never the answer as a result', () => {
    for (const q of all) {
      const { text } = hintFor(q);
      for (const [, a, op, b, c] of text.matchAll(/(\d+) ([×+]) (\d+) = (\d+)/g)) {
        expect(op === '×' ? Number(a) * Number(b) : Number(a) + Number(b)).toBe(Number(c));
        expect(`${ask(q)}: ${c}`).not.toBe(`${ask(q)}: ${q.answer}`);
      }
    }
  });

  it('reaches the right total by following the "add more" and "take away" steps', () => {
    for (const q of all) {
      const { text } = hintFor(q);
      let m = /= (\d+)\. Add (one|\d+) more (\d+)s?\./.exec(text);
      if (m) expect(Number(m[1]) + (m[2] === 'one' ? 1 : Number(m[2])) * Number(m[3])).toBe(q.answer);
      m = /= (\d+)\. Take away one (\d+)/.exec(text);
      if (m) expect(Number(m[1]) - Number(m[2])).toBe(q.answer);
      m = /= (\d+)\. Now double/.exec(text);
      if (m) expect(Number(m[1]) * 2).toBe(q.answer);
      m = /= 10\. Then add (\d+) more/.exec(text);
      if (m) expect(10 + Number(m[1])).toBe(q.answer);
    }
  });

  it('draws the right number of dots', () => {
    for (const q of all) {
      const { dots } = hintFor(q);
      if (dots) expect(dots.count).toBe(q.op === 'div' ? q.left : q.op === 'gap' ? q.right : q.answer);
      if (dots) expect(dots.extraFrom).toBeLessThanOrEqual(dots.count);
    }
  });
});
