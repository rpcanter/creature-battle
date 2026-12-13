import {describe, it, expect} from 'vitest';
import {createGame, newMember, nextRound, syncPerks, attackDamage} from '../src/battle.js';
import {buyPerk} from '../src/campaign.js';

function setup() {
  const g = createGame('cpu');
  for (const team of Object.values(g.teams)) team.push(newMember(g, 'Boar'));
  return g;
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
    expect(attackDamage(g, g.teams.blue[0])).toBe(2.8);
    expect(attackDamage(g, g.teams.red[0])).toBe(2);
    nextRound(g);
    expect(g.teams.red[0].hp).toBe(47.2);
    nextRound(g);
    nextRound(g);
    expect(run.perks).toEqual([]);
    expect(run.slots).toBe(3);
    expect(attackDamage(g, g.teams.blue[0])).toBe(2);
  });

  it('resists attacks and ticks, preserves HP share and expires after round three', () => {
    const g = setup(), run = {coins: 20};
    buyPerk(run, 'defence');
    syncPerks(g, run.perks);
    const pet = g.teams.blue[0];
    pet.burn = 1;
    expect(pet.hp).toBe(55);
    nextRound(g);
    expect(pet.hp).toBe(52.3);
    syncPerks(g, run.perks);
    expect(pet.hp).toBe(52.3);
    nextRound(g);
    expect(pet.max).toBe(55);
    nextRound(g);
    expect(pet.max).toBe(50);
    expect(pet.hp).toBeCloseTo(48.7 / 55 * 50, 3);
  });

  it('counts a winning round once and saves remaining rounds', () => {
    const g = setup(), run = {coins: 20};
    buyPerk(run, 'offence');
    syncPerks(g, run.perks);
    g.teams.red[0].hp = 1;
    nextRound(g);
    nextRound(g);
    expect(JSON.parse(JSON.stringify(run)).perks[0].left).toBe(2);
  });
});
