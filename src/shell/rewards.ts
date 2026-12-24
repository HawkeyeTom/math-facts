/** Which creature hatches. Pure; the shell saves the result. */
import { CREATURES, type Creature, type Rarity, type Stage } from './creatures';

/** Creature id to how many have hatched. */
export type Collection = Record<string, number>;

export interface Hatched {
  creature: Creature;
  stage: Stage;
  /** new: first one. evolved: a duplicate that raised its stage. again: already at full stage. */
  kind: 'new' | 'evolved' | 'again';
}

const WEIGHT: Record<Rarity, number> = { common: 6, uncommon: 3, rare: 1 };
/** Golden eggs, from beaten bosses, hold only the scarcer ones. */
const GOLDEN_WEIGHT: Record<Rarity, number> = { common: 0, uncommon: 3, rare: 2 };
const MAX_STAGE = 3;
/** The first few eggs are always someone new. */
const ALWAYS_NEW = 3;

export const stageOf = (count: number): Stage => Math.min(MAX_STAGE, Math.max(1, count)) as Stage;

export function hatch(
  collection: Collection,
  golden: boolean,
  rng: () => number,
): { hatched: Hatched; collection: Collection } {
  const count = (c: Creature) => collection[c.id] ?? 0;
  const found = CREATURES.filter((c) => count(c) > 0).length;
  const weights = golden ? GOLDEN_WEIGHT : WEIGHT;

  // Prefer creatures that can still change, so no egg is wasted until all are fully evolved.
  const allowed = CREATURES.filter((c) => weights[c.rarity] > 0);
  const canGrow = (list: readonly Creature[]) => list.filter((c) => count(c) < MAX_STAGE);
  let pool: readonly Creature[] = canGrow(allowed);
  if (found < ALWAYS_NEW) pool = pool.filter((c) => count(c) === 0);
  if (pool.length === 0) pool = canGrow(CREATURES);
  if (pool.length === 0) pool = allowed;

  const weight = (c: Creature) => weights[c.rarity] || 1;
  let at = rng() * pool.reduce((sum, c) => sum + weight(c), 0);
  const creature = pool.find((c) => (at -= weight(c)) < 0) ?? pool[pool.length - 1]!;

  const before = count(creature);
  return {
    hatched: {
      creature,
      stage: stageOf(before + 1),
      kind: before === 0 ? 'new' : before < MAX_STAGE ? 'evolved' : 'again',
    },
    collection: { ...collection, [creature.id]: before + 1 },
  };
}
