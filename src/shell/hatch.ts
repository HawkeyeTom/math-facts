/** The end of every round: the egg cracks, a creature comes out, and the player hears one specific win. */
import type { RoundResult } from '../games/types';
import { h, onTap } from '../ui/dom';
import { sparks } from '../ui/effects';
import { creatureSvg, eggSvg } from './creatures';
import type { Hatched } from './rewards';
import type { SoundService } from './sound';

const CRACKS = 3;
/** The egg cracks by itself if he does not tap it. */
const CRACK_EVERY_MS = 1100;

export interface HatchOptions {
  result: RoundResult;
  hatched: Hatched;
  sound: SoundService;
  onAgain: () => void;
  onDone: () => void;
}

export function showHatch(root: HTMLElement, { result, hatched, sound, onAgain, onDone }: HatchOptions): () => void {
  let cracks = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const egg = h('button', { class: 'big-egg', type: 'button', 'aria-label': 'Egg' });
  egg.innerHTML = eggSvg(result.goldenEgg);
  const title = h('h1', {}, result.goldenEgg ? 'A golden egg!' : 'Your egg is hatching!');
  const screen = h('section', { class: 'screen hatch' }, title, egg, h('p', { class: 'muted' }, 'Tap it!'));

  function crack(): void {
    clearTimeout(timer);
    cracks += 1;
    if (cracks > CRACKS) return reveal();
    sound.play('crack', cracks * 2);
    egg.innerHTML = eggSvg(result.goldenEgg, cracks);
    egg.dataset.cracks = String(cracks);
    timer = setTimeout(crack, CRACK_EVERY_MS);
  }
  onTap(egg, crack);
  timer = setTimeout(crack, CRACK_EVERY_MS);

  function reveal(): void {
    const { creature, stage } = hatched;
    sound.play(creature.rarity === 'rare' ? 'rare' : 'hatch');
    const picture = h('div', { class: 'picture' });
    picture.innerHTML = creatureSvg(creature, stage);
    const again = h('button', { class: 'btn', type: 'button' }, 'Play again');
    onTap(again, onAgain);
    const done = h('button', { class: 'btn secondary', type: 'button' }, 'Done');
    onTap(done, onDone);
    screen.classList.add('hatched');
    screen.replaceChildren(
      h('div', { class: 'reveal' }, sparks(16), picture),
      h(
        'div',
        { class: 'story' },
        h('h1', {}, headline(hatched)),
        creature.rarity !== 'common' && h('span', { class: `tag ${creature.rarity}` }, creature.rarity),
        h('p', { class: 'win' }, result.win),
        h('div', { class: 'row' }, again, done),
      ),
    );
  }

  root.replaceChildren(screen);
  return () => clearTimeout(timer);
}

function headline({ creature, stage, kind }: Hatched): string {
  if (kind === 'new') return `You found ${creature.name}!`;
  if (kind === 'evolved') return stage === 3 ? `${creature.name} is fully evolved!` : `${creature.name} evolved!`;
  return `${creature.name} came to visit!`;
}
