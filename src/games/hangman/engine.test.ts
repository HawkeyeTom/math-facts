import { describe, expect, it } from 'vitest';
import { BALLOONS, guess, lettersIn, nextHint, pickPhrase, startPuzzle, statusOf, takeHint } from './engine';
import { CATEGORIES, PHRASES } from './phrases';

const puzzle = startPuzzle({ text: "BEE'S KNEES", clue: 'Great', category: 'Test' });
const play = (letters: string) => [...letters].reduce(guess, puzzle);

describe('phrases', () => {
  it('has 25 in each of 8 categories, all different', () => {
    expect(CATEGORIES).toHaveLength(8);
    for (const c of CATEGORIES) expect(PHRASES.filter((p) => p.category === c)).toHaveLength(25);
    expect(new Set(PHRASES.map((p) => p.text)).size).toBe(200);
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
  it('keeps what was used in other categories when one starts over', () => {
    const space = PHRASES.filter((p) => p.category === 'Space').map((p) => p.text);
    expect(pickPhrase(PHRASES, 'Space', ['PIECE OF CAKE', ...space], Math.random).used).toHaveLength(2);
  });
});
