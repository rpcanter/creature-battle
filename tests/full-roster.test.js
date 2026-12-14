import {expect, it, vi} from 'vitest';
import {ALL_RARITIES} from '../src/config.js';
import {ROSTER, rosterByRarity} from '../src/roster.js';
import {createGame, newMember, nextRound} from '../src/battle.js';

it('includes every species exactly once in rarity order without changing the source roster', () => {
  const original = [...ROSTER];
  const list = rosterByRarity();
  expect(list).toHaveLength(ROSTER.length);
  expect(new Set(list)).toEqual(new Set(ROSTER));
  const ranks = list.map(c => ALL_RARITIES.findIndex(r => r.n === c.rarity));
  expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  expect(ROSTER).toEqual(original);
});

it('a Play recruit attacks a former teammate when it reaches the front', () => {
  const rng = vi.spyOn(Math, 'random').mockReturnValue(0);
  try {
    const g = createGame('free');
    const bowie = newMember(g, 'Bowie');
    const recruit = newMember(g, 'Boar'), enemy = newMember(g, 'Boar');
    g.teams.blue = [bowie];
    g.teams.red = [recruit, enemy];
    nextRound(g);
    expect(g.teams.blue[1]).toBe(recruit);
    bowie.hp = bowie.burn = 1;
    nextRound(g);
    expect(g.events).toContainEqual(expect.objectContaining({
      type: 'attack', t: 'blue', id: recruit.id, target: enemy.id,
    }));
    expect(enemy.hp).toBeLessThan(enemy.max);
  } finally {
    rng.mockRestore();
  }
});
