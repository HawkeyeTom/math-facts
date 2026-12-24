/** On-screen A to Z. Uses no <input>, so the system keyboard never opens. */
import { h, onTap } from './dom';

export interface Keyboard {
  el: HTMLElement;
  /** Show a letter as done: found in the phrase, or just used. */
  mark(letter: string, as: 'right' | 'used'): void;
  setEnabled(on: boolean): void;
}

/** Pass `typing` to add Space and Delete, for writing a phrase instead of guessing one. */
export function createKeyboard(
  onLetter: (letter: string) => void,
  typing?: { onSpace: () => void; onDelete: () => void },
): Keyboard {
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
  const extra = (label: string, name: string, action: () => void) => {
    const key = h('button', { class: 'letter extra', type: 'button', 'aria-label': name }, label);
    onTap(key, action);
    return key;
  };
  const extras = typing ? [extra('space', 'Space', typing.onSpace), extra('⌫', 'Delete', typing.onDelete)] : [];
  return {
    el: h('div', { class: 'keyboard' }, ...keys.values(), ...extras),
    mark: (letter, as) => keys.get(letter)?.classList.add(as),
    setEnabled: (on) => {
      enabled = on;
    },
  };
}
