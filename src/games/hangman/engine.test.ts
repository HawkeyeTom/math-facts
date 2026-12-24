import { describe, expect, it } from 'vitest';
import {
  BALLOONS, guess, isReady, lettersIn, lineLength, nextHint, pickPhrase, startPuzzle, statusOf, takeHint, typeInto,
} from './engine';
import { CATEGORIES, PHRASES } from './phrases';

const puzzle = startPuzzle({ text: "BEE'S KNEES", clue: 'Great', category: 'Test' });
const play = (letters: string) => [...letters].reduce(guess, puzzle);

describe('phrases', () => {
  const inCategory = (c: string) => PHRASES.filter((p) => p.category === c);
  it('has 25 in each everyday category, and every team, all different', () => {
    const teams = { 'College teams': 50, 'NFL teams': 32, 'MLB teams': 30 };
    expect(CATEGORIES).toHaveLength(11);
    for (const c of CATEGORIES) expect(inCategory(c), c).toHaveLength(teams[c as keyof typeof teams] ?? 25);
    expect(new Set(PHRASES.map((p) => p.text)).size).toBe(312);
  });
  it('has 18 Big Ten, 16 SEC and 16 Big 12 schools', () => {
    const count = (league: string) => inCategory('College teams').filter((p) => p.clue.startsWith(`${league}: `)).length;
    expect([count('Big Ten'), count('SEC'), count('Big 12')]).toEqual([18, 16, 16]);
  });
  it('fits the screen and the keyboard', () => {
    for (const { text } of PHRASES) {
      expect(text).toMatch(/^[A-Z']+( [A-Z']+)*$/);
      expect(text.length).toBeLessThanOrEqual(26);
      expect(Math.max(...text.split(' ').map((w) => w.length))).toBeLessThanOrEqual(13);
    }
  });
  it('has a clue for each that does not give a word away', () => {
    for (const { text, clue } of PHRASES) {
      expect(clue.length).toBeGreaterThan(4);
      const words = clue.toUpperCase().split(/[^A-Z]+/);
      for (const w of text.split(' ').filter((x) => x.length > 3)) expect(words, text).not.toContain(w);
    }
  });
});

describe('guessing', () => {
  it('is solved once every letter is found; the apostrophe is not one', () => {
    expect(lettersIn("BEE'S KNEES")).toEqual(['B', 'E', 'S', 'K', 'N']);
    expect(statusOf(play('BESK'))).toBe('playing');
    expect(statusOf(play('BESKN'))).toBe('solved');
    expect(play('BESKN').popped).toBe(0);
  });
  it('pops one balloon per wrong letter, and none for a repeat', () => {
    expect(play('ZZZQ').popped).toBe(2);
  });
  it('lands after the last balloon and then ignores guesses', () => {
    const done = play('ZQXWVUT');
    expect(done.popped).toBe(BALLOONS);
    expect(statusOf(done)).toBe('landed');
    expect(guess(done, 'B')).toBe(done);
  });
});

describe('hints', () => {
  it('gives the clue free, then a letter for a balloon', () => {
    const clue = takeHint(puzzle, Math.random);
    expect(clue).toMatchObject({ clueShown: true, popped: 0, tried: [] });
    const letter = takeHint(clue, Math.random);
    expect(letter.popped).toBe(1);
    expect(lettersIn(puzzle.phrase.text)).toContain(letter.tried[0]);
  });
  it('never takes the last balloon', () => {
    const nearly = { ...play('ZQXWVU'), clueShown: true };
    expect(nextHint(nearly)).toBeNull();
    expect(takeHint(nearly, Math.random)).toBe(nearly);
  });
});

describe('two players', () => {
  const type = (keys: string) => [...keys].reduce(typeInto, '');
  it('ignores leading and double spaces', () => {
    expect(type('  MY  DOG')).toBe('MY DOG');
  });
  it('stops at 24 characters, and at 13 in one word', () => {
    expect(type('ABCDEF '.repeat(5))).toHaveLength(24);
    expect(type('A'.repeat(20) + ' B')).toBe('A'.repeat(13) + ' B');
  });
  it('needs two different letters', () => {
    expect([isReady(''), isReady('AAA'), isReady('NO')]).toEqual([false, false, true]);
  });
  it('goes straight to letter hints, since there is no clue', () => {
    const typed = startPuzzle({ text: 'MY DOG', clue: '', category: '' });
    expect(nextHint(typed)).toBe('letter');
    expect(takeHint(typed, Math.random)).toMatchObject({ popped: 1, clueShown: false });
  });
  it('finds the line length that keeps a phrase to three lines', () => {
    expect(lineLength('MY DOG', 3)).toBe(3);
    expect(lineLength('ABCDEF ABCDEF ABCDE ABCD', 3)).toBe(10);
    expect(lineLength('A B C D E F G H I J K L', 3)).toBe(7);
  });
});

describe('picking a phrase', () => {
  it('goes through a whole category before repeating, and never twice in a row', () => {
    let used: string[] = [];
    const seen: string[] = [];
    for (let i = 0; i < 26; i++) {
      const next = pickPhrase(PHRASES, 'Space', used, Math.random);
      used = next.used;
      seen.push(next.phrase.text);
      expect(next.phrase.category).toBe('Space');
    }
    expect(new Set(seen.slice(0, 25)).size).toBe(25);
    expect(seen[25]).not.toBe(seen[24]);
  });
  it('gives every category an equal chance in a surprise', () => {
    const draws = Array.from({ length: 5500 }, () => pickPhrase(PHRASES, null, [], Math.random).phrase.category);
    for (const c of CATEGORIES) {
      const n = draws.filter((d) => d === c).length;
      expect(n, c).toBeGreaterThan(350);
      expect(n, c).toBeLessThan(650);
    }
  });
  it('keeps what was used in other categories when one starts over', () => {
    const space = PHRASES.filter((p) => p.category === 'Space').map((p) => p.text);
    expect(pickPhrase(PHRASES, 'Space', ['PIECE OF CAKE', ...space], Math.random).used).toHaveLength(2);
  });
});
