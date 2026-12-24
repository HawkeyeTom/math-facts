/** The creatures: who they are, and how they are drawn from simple shapes. All original. */
export type Rarity = 'common' | 'uncommon' | 'rare';
/** A creature evolves once for each duplicate, up to stage 3. */
export type Stage = 1 | 2 | 3;

type Body = 'round' | 'tall' | 'wide' | 'pear' | 'cloud' | 'block';
type Top = 'cat' | 'long' | 'horns' | 'antennae' | 'leaf' | 'tuft' | 'fin' | 'none';
type Side = 'arms' | 'wings' | 'flippers' | 'none';
type Face = 'smile' | 'fang' | 'beak' | 'oh';

export interface Creature {
  id: string;
  name: string;
  rarity: Rarity;
  body: Body;
  top: Top;
  side: Side;
  face: Face;
  eyes: 1 | 2 | 3;
  color: string;
  accent: string;
}

const make = (
  name: string, rarity: Rarity, body: Body, top: Top, side: Side, face: Face, eyes: 1 | 2 | 3, color: string, accent: string,
): Creature => ({ id: name.toLowerCase(), name, rarity, body, top, side, face, eyes, color, accent });

/** Saves refer to creatures by id, so never rename or remove one. */
export const CREATURES: readonly Creature[] = [
  make('Mossle', 'common', 'round', 'leaf', 'arms', 'smile', 2, '#7cc36a', '#3f8f4a'),
  make('Pebblewump', 'common', 'wide', 'none', 'arms', 'fang', 2, '#a7a9be', '#6d7090'),
  make('Fizzlefin', 'common', 'round', 'fin', 'flippers', 'oh', 2, '#5cc4e0', '#2a86b5'),
  make('Tumbleroo', 'common', 'pear', 'long', 'arms', 'smile', 2, '#e8a86b', '#b5703a'),
  make('Puddlump', 'common', 'cloud', 'none', 'none', 'smile', 2, '#7fa8f0', '#4a6fc4'),
  make('Nibblenook', 'common', 'block', 'cat', 'arms', 'fang', 2, '#f2c14e', '#c48a1b'),
  make('Skitterbug', 'common', 'wide', 'antennae', 'none', 'smile', 3, '#ef7d6b', '#b8443a'),
  make('Crumbo', 'common', 'block', 'tuft', 'none', 'oh', 2, '#d9a679', '#96643b'),
  make('Bramblepuff', 'common', 'cloud', 'leaf', 'arms', 'smile', 2, '#c78fd6', '#8a4fa0'),
  make('Chillip', 'common', 'tall', 'none', 'flippers', 'beak', 2, '#9fd8e8', '#3f8fae'),
  make('Zibbit', 'common', 'round', 'antennae', 'arms', 'smile', 1, '#a4d65e', '#5f9626'),
  make('Quillow', 'common', 'pear', 'tuft', 'wings', 'beak', 2, '#f09fb8', '#c05a7e'),
  make('Dapplehorn', 'uncommon', 'tall', 'horns', 'none', 'smile', 2, '#f0b8a0', '#a8553a'),
  make('Glimmoth', 'uncommon', 'pear', 'antennae', 'wings', 'oh', 2, '#b9a5f5', '#6f52d0'),
  make('Embertoe', 'uncommon', 'round', 'horns', 'arms', 'fang', 2, '#f58a4b', '#c2410c'),
  make('Thistlewing', 'uncommon', 'round', 'tuft', 'wings', 'beak', 2, '#8f7fe0', '#4c3bab'),
  make('Sprocklet', 'uncommon', 'block', 'antennae', 'arms', 'smile', 1, '#8fb8c4', '#466f7c'),
  make('Moonbun', 'uncommon', 'cloud', 'long', 'none', 'smile', 2, '#e6e0fa', '#8d80c4'),
  make('Jellop', 'uncommon', 'cloud', 'none', 'flippers', 'oh', 3, '#f7a1d0', '#c94f95'),
  make('Voltmole', 'uncommon', 'wide', 'cat', 'arms', 'fang', 2, '#6b6f9c', '#f2c230'),
  make('Cindermew', 'rare', 'pear', 'cat', 'wings', 'fang', 2, '#4a3f6b', '#ff8a3d'),
  make('Prismaroo', 'rare', 'tall', 'long', 'wings', 'smile', 3, '#5fe0c0', '#e85fb0'),
  make('Tidewyrm', 'rare', 'tall', 'fin', 'flippers', 'fang', 2, '#2f7fd6', '#9ff0ff'),
  make('Starbellow', 'rare', 'round', 'horns', 'wings', 'oh', 1, '#3b3a8f', '#ffd84d'),
];

const BODY: Record<Body, string> = {
  round: 'M50 26C72 26 82 42 82 60S70 90 50 90 18 78 18 60 28 26 50 26Z',
  tall: 'M50 20C68 20 74 34 74 54S70 90 50 90 26 74 26 54 32 20 50 20Z',
  wide: 'M50 38C76 38 90 50 90 66S76 90 50 90 10 82 10 66 24 38 50 38Z',
  pear: 'M50 24C64 24 68 36 72 50 80 60 84 90 50 90S20 60 28 50C32 36 36 24 50 24Z',
  cloud: 'M34 32C40 22 60 22 66 32 80 32 86 46 80 56 90 66 82 84 68 82 62 92 38 92 32 82 18 84 10 66 20 56 14 46 20 32 34 32Z',
  block: 'M32 28H68Q80 28 80 40V78Q80 90 68 90H32Q20 90 20 78V40Q20 28 32 28Z',
};
/** Where each body's top edge is. */
const TOP_Y: Record<Body, number> = { round: 28, tall: 22, wide: 40, pear: 26, cloud: 28, block: 30 };

export function creatureSvg(c: Creature, stage: Stage = 1): string {
  const y = TOP_Y[c.body];
  const a = c.accent;
  const line = `stroke="${a}" stroke-width="4" stroke-linecap="round" fill="none"`;
  const both = (left: string) => `${left}<g transform="matrix(-1 0 0 1 100 0)">${left}</g>`;

  const top: Record<Top, string> = {
    none: '',
    cat: both(`<path d="M28 ${y + 14}L30 ${y - 10}L46 ${y + 4}Z" fill="${a}"/>`),
    long: both(`<ellipse cx="38" cy="${y - 6}" rx="6" ry="18" fill="${a}" transform="rotate(-10 38 ${y})"/>`),
    horns: both(`<path d="M34 ${y + 6}Q22 ${y - 4} 26 ${y - 16}Q34 ${y - 6} 44 ${y + 2}Z" fill="${a}"/>`),
    antennae: both(`<path d="M42 ${y + 4}Q40 ${y - 8} 32 ${y - 12}" ${line}/><circle cx="32" cy="${y - 12}" r="4.5" fill="${a}"/>`),
    leaf: `<path d="M50 ${y + 2}Q48 ${y - 18} 66 ${y - 18}Q66 ${y - 2} 50 ${y + 2}Z" fill="${a}"/>`,
    tuft: `<path d="M38 ${y + 4}L36 ${y - 10}L46 ${y - 2}L50 ${y - 16}L54 ${y - 2}L64 ${y - 10}L62 ${y + 4}Z" fill="${a}"/>`,
    fin: `<path d="M40 ${y + 4}Q44 ${y - 18} 64 ${y - 14}Q56 ${y - 6} 62 ${y + 4}Z" fill="${a}"/>`,
  };
  const side: Record<Side, string> = {
    none: '',
    arms: both(`<path d="M24 62Q12 62 10 52" stroke="${a}" stroke-width="7" stroke-linecap="round" fill="none"/>`),
    wings: both(`<path d="M28 58Q2 30 4 52Q0 66 12 68Q12 78 28 70Z" fill="${a}" opacity=".85"/>`),
    flippers: both(`<path d="M26 58Q8 62 6 78Q20 80 30 70Z" fill="${a}"/>`),
  };
  const eye = (x: number, r: number) =>
    `<circle cx="${x}" cy="54" r="${r}" fill="#fff"/><circle cx="${x + 1}" cy="55" r="${r * 0.55}" fill="#1f1a3d"/><circle cx="${x + 2.5}" cy="52.5" r="${r * 0.2}" fill="#fff"/>`;
  const eyes = c.eyes === 1 ? eye(50, 12) : c.eyes === 2 ? eye(39, 8) + eye(61, 8) : eye(34, 6) + eye(50, 7) + eye(66, 6);
  const mouth = 'stroke="#1f1a3d" stroke-width="3" stroke-linecap="round" fill="none"';
  const face: Record<Face, string> = {
    smile: `<path d="M42 70Q50 78 58 70" ${mouth}/>`,
    fang: `<path d="M40 70Q50 77 60 70" ${mouth}/><path d="M44 72L47 79L50 73.5Z" fill="#fff"/>`,
    beak: '<path d="M43 67H57L50 76Z" fill="#f2a516"/>',
    oh: '<ellipse cx="50" cy="73" rx="4.5" ry="5" fill="#1f1a3d"/>',
  };
  const spots = `<g fill="${a}" opacity=".55"><circle cx="34" cy="78" r="4"/><circle cx="66" cy="80" r="3.5"/><circle cx="72" cy="66" r="3"/><circle cx="29" cy="67" r="2.5"/></g>`;
  const star = (x: number, sy: number, s: number) =>
    `<path transform="translate(${x} ${sy}) scale(${s})" d="M0-10L2.9-3.5 10-3 4.5 1.800 6.200 9 0 5-6.200 9-4.5 1.800-10-3-2.9-3.5Z" fill="#ffc933" stroke="#d99a00"/>`;

  // Stage 1 is small and plain, 2 is bigger with spots, 3 is full size with stars.
  const scale = stage === 1 ? 0.8 : stage === 2 ? 0.92 : 1;
  return (
    `<svg viewBox="-4 -4 108 104" aria-hidden="true">` +
    (stage === 3 ? `<circle cx="50" cy="52" r="50" fill="${a}" opacity=".18"/>` : '') +
    `<g transform="translate(50 92) scale(${scale}) translate(-50 -92)">` +
    `<ellipse cx="38" cy="90" rx="9" ry="5" fill="${a}"/><ellipse cx="62" cy="90" rx="9" ry="5" fill="${a}"/>` +
    side[c.side] + top[c.top] +
    `<path d="${BODY[c.body]}" fill="${c.color}"/>` +
    (stage >= 2 ? spots : '') + eyes + face[c.face] + '</g>' +
    (stage === 3 ? star(12, 16, 0.9) + star(88, 16, 0.9) + star(94, 74, 0.6) : '') +
    '</svg>'
  );
}

/** The boss wears the number of its fact family. */
export function bossSvg(label: string): string {
  return (
    '<svg viewBox="0 0 100 96" aria-hidden="true">' +
    '<path d="M24 34Q8 20 14 4Q26 16 40 22ZM76 34Q92 20 86 4Q74 16 60 22Z" fill="#7a1f4b"/>' +
    '<path d="M50 14C80 14 92 36 92 58S76 92 50 92 8 80 8 58 20 14 50 14Z" fill="#c2376f"/>' +
    '<circle cx="35" cy="40" r="9" fill="#fff"/><circle cx="65" cy="40" r="9" fill="#fff"/>' +
    '<circle cx="37" cy="42" r="4.5" fill="#1f1a3d"/><circle cx="63" cy="42" r="4.5" fill="#1f1a3d"/>' +
    '<path d="M24 28L42 34M76 28L58 34" stroke="#7a1f4b" stroke-width="5" stroke-linecap="round"/>' +
    `<text x="50" y="82" text-anchor="middle" font-size="32" font-weight="800" fill="#fff">${label}</text></svg>`
  );
}

/** `cracks` runs from 0 to 3. */
export function eggSvg(golden: boolean, cracks = 0): string {
  const [shell, spot] = golden ? ['#ffd45c', '#f0a91b'] : ['#fff', '#b9a5f5'];
  const lines = ['M34 46L44 54L50 44', 'M50 44L58 56L68 46', 'M24 58L34 46M68 46L78 58M44 54L42 68M58 56L62 70'];
  return (
    '<svg viewBox="0 0 100 100" aria-hidden="true">' +
    `<path d="M50 6C74 6 86 40 86 60A36 34 0 0 1 14 60C14 40 26 6 50 6Z" fill="${shell}" stroke="${spot}" stroke-width="3"/>` +
    `<g fill="${spot}"><circle cx="36" cy="30" r="6"/><circle cx="66" cy="34" r="5"/><circle cx="28" cy="70" r="6"/><circle cx="54" cy="80" r="7"/><circle cx="74" cy="66" r="5"/></g>` +
    `<path d="${lines.slice(0, cracks).join('') || 'M0 0'}" stroke="#1f1a3d" stroke-width="3" stroke-linejoin="round" fill="none"/></svg>`
  );
}
