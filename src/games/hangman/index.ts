/** Hangman for one player: guess the phrase before the balloons run out. No eggs; it is just for fun. */
import type { GameModule } from '../types';
import { h, onTap } from '../../ui/dom';
import { sparks } from '../../ui/effects';
import { createKeyboard } from '../../ui/keyboard';
import { BALLOONS, guess, nextHint, pickPhrase, startPuzzle, statusOf, takeHint, type Puzzle } from './engine';
import { CATEGORIES, PHRASES } from './phrases';
import { balloonSvg } from './picture';

interface HangmanData {
  /** Phrases already played, oldest first. */
  used: string[];
}

function readData(saved: unknown): HangmanData {
  const used = (saved as Partial<HangmanData> | null | undefined)?.used;
  return { used: Array.isArray(used) ? used.filter((t): t is string => typeof t === 'string') : [] };
}

export const hangman: GameModule = {
  id: 'hangman',
  title: 'Hangman',
  reset: () => ({ used: [] }),
  mount(root, services, finish) {
    const { sound } = services;
    const tapButton = (label: string, cls: string, action: () => void) => {
      const b = h('button', { class: cls, type: 'button' }, label);
      onTap(b, action);
      return b;
    };

    function chooseCategory(): void {
      const choose = (category: string | null) => () => {
        sound.play('tap');
        playPhrase(category);
      };
      root.replaceChildren(
        h(
          'section',
          { class: 'screen categories' },
          h('h1', {}, 'Pick a category'),
          h(
            'div',
            { class: 'choices' },
            tapButton('Surprise me!', 'btn', choose(null)),
            ...CATEGORIES.map((c) => tapButton(c, 'btn secondary', choose(c))),
          ),
          tapButton('Back', 'btn secondary', () => finish(null)),
        ),
      );
    }

    function playPhrase(category: string | null): void {
      const picked = pickPhrase(PHRASES, category, readData(services.loadData()).used, Math.random);
      services.saveData<HangmanData>({ used: picked.used });
      const friend = services.companion();
      let puzzle = startPuzzle(picked.phrase);
      const { text, clue } = puzzle.phrase;

      const picture = h('div', { class: 'balloons' });
      const words = h('div', { class: 'phrase', style: `--longest:${Math.max(...text.split(' ').map((w) => w.length))}` });
      const message = h('p', { class: 'message', 'aria-live': 'polite' });
      const actions = h('div', { class: 'row' });
      const keyboard = createKeyboard((letter) => {
        const next = guess(puzzle, letter);
        if (next === puzzle) return;
        const right = next.popped === puzzle.popped;
        if (right) sound.play('correct', next.tried.length);
        else sound.play('crack');
        message.textContent = right ? `Yes, ${letter}!` : `No ${letter} in this one.`;
        update(next);
      });

      const hint = tapButton('', 'btn secondary', () => {
        const kind = nextHint(puzzle);
        if (!kind) return;
        const next = takeHint(puzzle, Math.random);
        sound.play(kind === 'clue' ? 'tap' : 'crack');
        message.textContent = kind === 'clue' ? clue : `Here’s a letter: ${next.tried[next.tried.length - 1]}`;
        update(next);
      });
      const stop = tapButton('Stop', 'btn secondary', () => finish(null));

      function update(next: Puzzle): void {
        const popped = next.popped > puzzle.popped;
        puzzle = next;
        const status = statusOf(puzzle);
        picture.innerHTML = balloonSvg(friend.svg, puzzle.popped);
        picture.classList.toggle('popping', popped);
        words.replaceChildren(...drawWords(puzzle, status !== 'playing'));
        for (const letter of puzzle.tried) keyboard.mark(letter, text.includes(letter) ? 'right' : 'used');
        if (status !== 'playing') return end(status === 'solved');
        const kind = nextHint(puzzle);
        hint.textContent = kind === 'letter' ? 'Letter (1 🎈)' : 'Hint';
        hint.toggleAttribute('disabled', kind === null);
      }

      function end(solved: boolean): void {
        keyboard.setEnabled(false);
        sound.play(solved ? 'fanfare' : 'gentle');
        const left = BALLOONS - puzzle.popped;
        message.textContent = solved
          ? `You got it, with ${left} balloon${left === 1 ? '' : 's'} left!`
          : `${friend.name[0]!.toUpperCase()}${friend.name.slice(1)} made a soft landing. Now you know this one!`;
        if (solved) picture.append(sparks(16));
        screen.dataset.end = solved ? 'solved' : 'landed';
        actions.replaceChildren(
          tapButton('Next', 'btn', () => playPhrase(category)),
          tapButton('Categories', 'btn secondary', chooseCategory),
          tapButton('Done', 'btn secondary', () => finish(null)),
        );
      }

      actions.append(hint, stop);
      const screen = h(
        'section',
        { class: 'screen hangman' },
        h('div', { class: 'board' }, h('p', { class: 'category' }, picked.phrase.category), picture, words, message),
        h('div', { class: 'controls' }, keyboard.el, actions),
      );
      message.textContent = `Guess the letters to keep ${friend.name} in the air!`;
      update(puzzle);
      root.replaceChildren(screen);
    }

    chooseCategory();
    return () => root.replaceChildren();
  },
};

/** One tile per letter, words kept whole. Letters he missed show in a second color at the end. */
function drawWords(puzzle: Puzzle, showAll: boolean): HTMLElement[] {
  return puzzle.phrase.text.split(' ').map((word) =>
    h(
      'span',
      { class: 'word' },
      ...[...word].map((c) => {
        if (!/[A-Z]/.test(c)) return h('span', { class: 'mark' }, c);
        const found = puzzle.tried.includes(c);
        return h('span', { class: `tile ${found ? '' : showAll ? 'missed' : 'blank'}` }, found || showAll ? c : '\u00a0');
      }),
    ),
  );
}
