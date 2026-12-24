import { BALLOONS } from './engine';

const COLORS = ['#ef5d60', '#f2a516', '#1fa67a', '#5b4bdb', '#e85fb0', '#2a86b5', '#8bbf3a'];
const SPOTS: [number, number][] = [[120, 30], [88, 36], [152, 36], [58, 56], [182, 56], [104, 66], [138, 66]];
/** Outer balloons go first, so the bunch stays centered. */
const POP_ORDER = [3, 4, 1, 2, 5, 6, 0];

/** A creature hanging from its balloons. It sinks a little with each pop. */
export function balloonSvg(friend: string, popped: number): string {
  const gone = POP_ORDER.slice(0, popped);
  const justPopped = popped > 0 ? SPOTS[POP_ORDER[popped - 1]!] : undefined;
  const balloons = SPOTS.map(([x, y], i) =>
    gone.includes(i)
      ? ''
      : `<path d="M${x} ${y + 21}Q${(x + 120) / 2} 105 120 124" stroke="#a09abf" fill="none"/>` +
        `<ellipse cx="${x}" cy="${y}" rx="17" ry="21" fill="${COLORS[i]}"/><ellipse cx="${x - 6}" cy="${y - 8}" rx="4" ry="6" fill="#fff" opacity=".5"/>`,
  ).join('');
  const pop = justPopped
    ? `<g class="pop" stroke="#f2a516" stroke-width="4" stroke-linecap="round" transform="translate(${justPopped[0]} ${justPopped[1]})"><path d="M0-10V-20M0 10V20M-10 0H-20M10 0H20M7-7L14-14M-7-7L-14-14M7 7L14 14M-7 7L-14 14"/></g>`
    : '';
  const sink = (popped / BALLOONS) * 18;
  return (
    '<svg viewBox="0 0 240 222" aria-hidden="true">' +
    '<ellipse cx="120" cy="214" rx="60" ry="6" fill="#d9d3f5"/>' +
    `<g transform="translate(0 ${sink})">${balloons}${friend.replace('<svg ', '<svg x="81" y="118" width="78" height="76" ')}${pop}</g></svg>`
  );
}
