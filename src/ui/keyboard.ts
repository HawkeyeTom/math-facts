/** On-screen A to Z. Uses no <input>, so the system keyboard never opens. */
import { h, onTap } from './dom';

export interface Keyboard {
  el: HTMLElement;
  /** Show a letter as done: found in the phrase, or just used. */
  mark(letter: string, as: 'right' | 'used'): void;
  setEnabled(on: boolean): void;
}

export function createKeyboard(onLetter: (letter: string) => void): Keyboard {
  let enabled = true;
  const keys = new Map(
    [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => {
      const key = h('button', { class: 'letter', type: 'button' }, letter);
      onTap(key, () => {
        if (enabled) onLetter(letter);
      });
      return [letter, key] as const;
    }),
  );
  return {
    el: h('div', { class: 'keyboard' }, ...keys.values()),
    mark: (letter, as) => keys.get(letter)?.classList.add(as),
    setEnabled: (on) => {
      enabled = on;
    },
  };
}
