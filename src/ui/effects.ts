import { h } from './dom';

const COLORS = ['#ffc933', '#5b4bdb', '#1fa67a', '#ef7d6b'];

/** A burst of sparks from the middle of its container. CSS does the moving. */
export function sparks(count: number): HTMLElement {
  const dots = Array.from({ length: count }, (_, i) => {
    const angle = (360 / count) * i;
    return h('span', { class: 'spark', style: `--angle:${angle}deg;background:${COLORS[i % COLORS.length]}` });
  });
  return h('div', { class: 'sparks', 'aria-hidden': 'true' }, ...dots);
}
