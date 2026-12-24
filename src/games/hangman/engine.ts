/** Hangman rules, with balloons in place of the gallows. Pure. */
import type { Phrase } from './phrases';

export const BALLOONS = 7;

export interface Puzzle {
  phrase: Phrase;
  /** Letters tried or revealed, in order. */
  tried: string[];
  popped: number;
  clueShown: boolean;
}

export type Status = 'playing' | 'solved' | 'landed';

export const startPuzzle = (phrase: Phrase): Puzzle => ({ phrase, tried: [], popped: 0, clueShown: false });

export const lettersIn = (text: string): string[] => [...new Set(text.replace(/[^A-Z]/g, ''))];

const hidden = (p: Puzzle): string[] => lettersIn(p.phrase.text).filter((l) => !p.tried.includes(l));

export function statusOf(p: Puzzle): Status {
  if (hidden(p).length === 0) return 'solved';
  return p.popped >= BALLOONS ? 'landed' : 'playing';
}

export function guess(p: Puzzle, letter: string): Puzzle {
  if (statusOf(p) !== 'playing' || p.tried.includes(letter)) return p;
  const right = p.phrase.text.includes(letter);
  return { ...p, tried: [...p.tried, letter], popped: p.popped + (right ? 0 : 1) };
}

/** The first hint is the clue, free. After that a hint costs a balloon, but never the last one. */
export function nextHint(p: Puzzle): 'clue' | 'letter' | null {
  if (statusOf(p) !== 'playing') return null;
  if (!p.clueShown) return 'clue';
  return p.popped < BALLOONS - 1 ? 'letter' : null;
}

export function takeHint(p: Puzzle, rng: () => number): Puzzle {
  const hint = nextHint(p);
  if (hint === 'clue') return { ...p, clueShown: true };
  if (hint === null) return p;
  const left = hidden(p);
  const letter = left[Math.floor(rng() * left.length)]!;
  return { ...p, tried: [...p.tried, letter], popped: p.popped + 1 };
}

/** Prefers phrases he has not had. Once a category runs out, it starts over. */
export function pickPhrase(
  all: readonly Phrase[],
  category: string | null,
  used: readonly string[],
  rng: () => number,
): { phrase: Phrase; used: string[] } {
  const pool = all.filter((p) => category === null || p.category === category);
  let fresh = pool.filter((p) => !used.includes(p.text));
  let kept = [...used];
  if (fresh.length === 0) {
    const last = used[used.length - 1];
    kept = used.filter((text) => !pool.some((p) => p.text === text));
    fresh = pool.length > 1 ? pool.filter((p) => p.text !== last) : pool;
  }
  const phrase = fresh[Math.floor(rng() * fresh.length)]!;
  return { phrase, used: [...kept, phrase.text] };
}
