/** Form controls for the parent page. They use click, not pointerdown, so scrolling never changes a setting. */
import { h } from './dom';

export function button(label: string, onClick: () => void, cls = 'btn secondary small'): HTMLButtonElement {
  const b = h('button', { class: cls, type: 'button' }, label);
  b.addEventListener('click', onClick);
  return b;
}

export const setting = (label: string, control: HTMLElement): HTMLElement =>
  h('div', { class: 'setting' }, h('span', {}, label), control);

export function toggle(label: string, on: boolean, onChange: () => void, disabled = false): HTMLElement {
  const b = h('button', { class: 'toggle', type: 'button', role: 'switch', 'aria-checked': String(on), 'aria-label': label, disabled }, h('i'));
  b.addEventListener('click', onChange);
  return b;
}

export function stepper(label: string, value: number, onStep: (by: 1 | -1) => void, canLower: boolean, canRaise: boolean): HTMLElement {
  const step = (text: string, by: 1 | -1, enabled: boolean) => {
    const b = button(text, () => onStep(by), 'step');
    b.disabled = !enabled;
    b.setAttribute('aria-label', `${by > 0 ? 'Raise' : 'Lower'} ${label}`);
    return b;
  };
  return h('div', { class: 'stepper' }, step('−', -1, canLower), h('strong', {}, String(value)), step('+', 1, canRaise));
}

/** Fires only after being held down, to keep small hands out. The fill shows how long is left. */
export function holdButton(label: string, ms: number, onHeld: () => void): HTMLElement {
  const b = h('button', { class: 'hold', type: 'button', style: `--hold:${ms}ms` }, h('i'), h('span', {}, label));
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    b.classList.remove('holding');
  };
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    b.classList.add('holding');
    clearTimeout(timer);
    timer = setTimeout(() => {
      stop();
      onHeld();
    }, ms);
  });
  for (const event of ['pointerup', 'pointercancel', 'pointerleave'] as const) b.addEventListener(event, stop);
  return b;
}
