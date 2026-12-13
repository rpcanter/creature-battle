import {describe, it, expect} from 'vitest';
import {createGame, newMember, nextRound, resetFight, syncPerks, attackDamage} from '../src/battle.js';
import {buyPerk} from '../src/campaign.js';

function setup() {
  const g = createGame('cpu');
  for (const team of Object.values(g.teams)) team.push(newMember(g, 'Boar'));
  return g;
}

function clearWave(g) {
  g.teams.red[0].hp = 1;
  nextRound(g);
  expect(g.result).toBe('blue');
  resetFight(g);
  syncPerks(g, g.perks);
}

describe('team perks', () => {
  it('charges only for available purchases, with two permanent slot upgrades', () => {
    const run = {coins: 19};
    expect(buyPerk(run, 'defence')).toBe(false);
    run.coins = 210;
    expect(buyPerk(run, 'offence')).toBe(true);
    expect(buyPerk(run, 'defence')).toBe(false);
    expect(run.coins).toBe(190);
    expect(buyPerk(run, 'slot')).toBe(true);
    expect(run.coins).toBe(140);
    expect(buyPerk(run, 'slot')).toBe(true);
    expect(run.coins).toBe(40);
    expect(buyPerk(run, 'slot')).toBe(false);
    buyPerk(run, 'defence');
    buyPerk(run, 'offence');
    expect(run.coins).toBe(0);
    const g = setup();
    syncPerks(g, run.perks);
    expect(attackDamage(g, g.teams.blue[0])).toBe(2.2);
    expect(attackDamage(g, g.teams.red[0])).toBe(2);
    nextRound(g);
    expect(g.teams.red[0].hp).toBe(47.8);
    for (let wave = 0; wave < 3; wave++) clearWave(g);
    expect(run.perks).toEqual([]);
    expect(run.slots).toBe(3);
    expect(attackDamage(g, g.teams.blue[0])).toBe(2);
  });

  it('resists attacks and ticks, preserves HP share and expires after wave three', () => {
    const g = setup(), run = {coins: 20};
    buyPerk(run, 'defence');
    syncPerks(g, run.perks);
    const pet = g.teams.blue[0];
    clearWave(g);
    clearWave(g);
    pet.burn = 1;
    expect(pet.hp).toBe(52.5);
    nextRound(g);
    expect(pet.hp).toBe(49.65);
    syncPerks(g, run.perks);
    expect(pet.hp).toBe(49.65);
    nextRound(g);
    expect(pet.max).toBe(52.5);
    g.teams.red[0].hp = 1;
    nextRound(g);
    expect(pet.max).toBe(50);
    expect(pet.hp).toBeCloseTo(47.75 / 52.5 * 50, 3);
  });

  it.each([['', 20, 3, 5, 1.5], ['II', 50, 5, 10, 7.5], ['III', 75, 10, 20, 15]])(
    'applies tier %s for the purchased duration', (suffix, cost, waves, pct, heal) => {
      const g = setup(), run = {coins: cost * 3, slots: 3};
      for (const kind of ['offence', 'defence', 'healing']) expect(buyPerk(run, kind + suffix)).toBe(true);
      expect(run.coins).toBe(0);
      syncPerks(g, run.perks);
      const front = g.teams.blue[0];
      expect(front.max).toBeCloseTo(50 * (1 + pct / 100));
      expect(attackDamage(g, front)).toBeCloseTo(2 * (1 + pct / 100));
      const waiting = newMember(g, 'Boar'), dead = newMember(g, 'Boar');
      g.teams.blue.push(waiting, dead);
      syncPerks(g, run.perks);
      waiting.hp = 5;
      dead.hp = 0;
      nextRound(g);
      expect(waiting.hp).toBe(5 + heal);
      expect(front.hp).toBeCloseTo(Math.min(front.max, front.max - 2 * (1 - pct / 100) + heal));
      expect(dead.hp).toBe(0);
      for (let left = waves; left > 0; left--) {
        expect(run.perks.map(p => p.left)).toEqual([left, left, left]);
        clearWave(g);
      }
      expect(run.perks).toEqual([]);
      expect(front.max).toBe(50);
    });

  it('keeps the full duration through combat rounds and a failed wave', () => {
    const g = setup(), run = {coins: 20};
    buyPerk(run, 'offence');
    syncPerks(g, run.perks);
    for (let i = 0; i < 5; i++) nextRound(g);
    g.teams.blue[0].hp = 1;
    nextRound(g);
    expect(g.result).toBe('red');
    expect(run.perks[0].left).toBe(3);
  });

  it('counts a cleared wave once and saves remaining waves', () => {
    const g = setup(), run = {coins: 20};
    buyPerk(run, 'offence');
    syncPerks(g, run.perks);
    g.teams.red[0].hp = 1;
    nextRound(g);
    nextRound(g);
    expect(JSON.parse(JSON.stringify(run)).perks[0].left).toBe(2);
  });
});
