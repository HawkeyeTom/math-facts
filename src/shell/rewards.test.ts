import { describe, expect, it } from 'vitest';
import { CREATURES, creatureSvg } from './creatures';
import { hatch, type Collection } from './rewards';

function hatchMany(times: number, golden = false) {
  let collection: Collection = {};
  const all = [];
  for (let i = 0; i < times; i++) {
    const r = hatch(collection, golden, Math.random);
    collection = r.collection;
    all.push(r.hatched);
  }
  return { all, collection };
}

describe('creatures', () => {
  it('has 24, each with its own id and its own look', () => {
    expect(CREATURES).toHaveLength(24);
    expect(new Set(CREATURES.map((c) => c.id)).size).toBe(24);
    expect(new Set(CREATURES.map((c) => creatureSvg(c))).size).toBe(24);
    expect(new Set(CREATURES.map((c) => [c.body, c.top, c.side, c.face, c.eyes].join())).size).toBe(24);
  });
  it('looks different at every stage', () => {
    for (const c of CREATURES) expect(new Set([1, 2, 3].map((s) => creatureSvg(c, s as 1 | 2 | 3))).size).toBe(3);
  });
});

describe('hatching', () => {
  it('starts with three new creatures', () => {
    for (let i = 0; i < 100; i++) expect(hatchMany(3).all.map((x) => x.kind)).toEqual(['new', 'new', 'new']);
  });
  it('never wastes an egg: 72 eggs complete and fully evolve all 24', () => {
    const { all, collection } = hatchMany(72);
    expect(all.some((x) => x.kind === 'again')).toBe(false);
    expect(Object.values(collection)).toEqual(Array(24).fill(3));
  });
  it('still hatches after that', () => {
    expect(hatchMany(73).all[72]!.kind).toBe('again');
    expect(hatchMany(80, true).all).toHaveLength(80);
  });
  it('makes rare ones rarer, and golden eggs never common', () => {
    const first = (golden: boolean) => Array.from({ length: 3000 }, () => hatch({}, golden, Math.random).hatched.creature.rarity);
    const share = (list: string[], r: string) => list.filter((x) => x === r).length / list.length;
    const normal = first(false);
    expect(share(normal, 'rare')).toBeLessThan(0.08);
    expect(share(normal, 'common')).toBeGreaterThan(0.6);
    const golden = first(true);
    expect(share(golden, 'common')).toBe(0);
    expect(share(golden, 'rare')).toBeGreaterThan(0.15);
  });
});
