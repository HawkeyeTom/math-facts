/**
 * On-screen number pad. Uses no <input>, so the system keyboard never opens.
 */
import { h, onTap } from './dom';

export interface NumPadOptions {
  maxDigits?: number;
  onChange?: (value: string) => void;
  onSubmit?: (value: string) => void;
  onKey?: () => void;
}

export interface NumPad {
  el: HTMLElement;
  value(): string;
  clear(): void;
  /** While off, taps do nothing. */
  setEnabled(on: boolean): void;
}

export function createNumPad(opts: NumPadOptions = {}): NumPad {
  const maxDigits = opts.maxDigits ?? 3;
  let value = '';
  let enabled = true;

  const set = (next: string) => {
    value = next;
    opts.onChange?.(value);
  };

  const key = (label: string, cls: string, action: () => void, aria?: string) => {
    const b = h('button', { class: `key ${cls}`, type: 'button', 'aria-label': aria ?? label }, label);
    onTap(b, () => {
      if (!enabled) return;
      opts.onKey?.();
      action();
    });
    return b;
  };

  const digits = ['7', '8', '9', '4', '5', '6', '1', '2', '3'].map((d) =>
    key(d, 'digit', () => {
      if (value.length < maxDigits) set(value === '0' ? d : value + d);
    }),
  );
  const zero = key('0', 'digit', () => {
    if (value.length < maxDigits && value !== '0') set(value + '0');
  });
  const back = key('⌫', 'back', () => set(value.slice(0, -1)), 'Delete');
  const go = key('Go', 'go', () => {
    if (value !== '') opts.onSubmit?.(value);
  });

  const el = h('div', { class: 'numpad' }, ...digits, back, zero, go);

  return {
    el,
    value: () => value,
    clear: () => set(''),
    setEnabled: (on) => {
      enabled = on;
    },
  };
}
