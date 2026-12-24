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

export const MAX_TYPED = 24;
export const MAX_WORD = 13;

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

/** The first hint is the clue, free, if there is one. After that a hint costs a balloon, but never the last one. */
export function nextHint(p: Puzzle): 'clue' | 'letter' | null {
  if (statusOf(p) !== 'playing') return null;
  if (p.phrase.clue && !p.clueShown) return 'clue';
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

/** Adds a letter or space to a typed phrase, or returns it unchanged where that would not fit. */
export function typeInto(text: string, char: string): string {
  if (text.length >= MAX_TYPED) return text;
  const word = text.slice(text.lastIndexOf(' ') + 1);
  if (char === ' ') return word === '' ? text : `${text} `;
  return word.length >= MAX_WORD ? text : text + char;
}

/** A single letter is not much of a puzzle. */
export const isReady = (text: string): boolean => lettersIn(text).length >= 2;

/** The shortest line, in characters, that fits the text in `lines` lines without splitting a word. */
export function lineLength(text: string, lines: number): number {
  const words = text.split(' ').map((w) => w.length);
  for (let limit = Math.max(...words); ; limit++) {
    let used = 1;
    let at = 0;
    for (const w of words) {
      if (at > 0 && at + 1 + w > limit) {
        used++;
        at = w;
      } else at += (at > 0 ? 1 : 0) + w;
    }
    if (used <= lines) return limit;
  }
}

/**
 * Prefers phrases he has not had. Once a category runs out, it starts over.
 * With no category it draws one first, so a long list does not crowd out the rest.
 */
export function pickPhrase(
  all: readonly Phrase[],
  category: string | null,
  used: readonly string[],
  rng: () => number,
): { phrase: Phrase; used: string[] } {
  if (category === null) {
    const names = [...new Set(all.map((p) => p.category))];
    return pickPhrase(all, names[Math.floor(rng() * names.length)]!, used, rng);
  }
  const pool = all.filter((p) => p.category === category);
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
