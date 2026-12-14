import {beforeEach, afterEach, expect, it, vi} from 'vitest';
import {createGame, newMember, nextRound, resetFight, syncPerks, attackDamage} from '../src/battle.js';
import {byName, wheelRoster} from '../src/roster.js';
import {checkRosterText} from '../tools/roster-plugin.js';

const peanut = byName('Peanut');
// Test fixed settings independently of changes made in the local roster editor.
const original = {...peanut};
beforeEach(() => {
  delete peanut.rebirth;
  peanut.backFromTheDead = {chance: 0.2, revive: 0.5, cooldown: 5};
});
afterEach(() => {
  vi.restoreAllMocks();
  delete peanut.rebirth;
  Object.assign(peanut, original);
});

function setup(level = 3, roll = 0.1) {
  vi.spyOn(Math, 'random').mockReturnValue(roll);
  const g = createGame('cpu');
  g.teams.blue = ['Boar', 'Boar', 'Peanut', 'Boar'].map(name => newMember(g, name, level));
  g.teams.red = [newMember(g, 'Boar')];
  return g;
}

it('keeps Peanut off the wheels and validates the editor settings', () => {
  expect(wheelRoster).not.toContain(peanut);
  const check = changes => checkRosterText(JSON.stringify([{...peanut,
    backFromTheDead: {...peanut.backFromTheDead, ...changes}}]));
  expect(check({chance: 1, revive: 0.25, cooldown: 0})).toEqual([]);
  for (const invalid of [{revive: 0}, {revive: 1.1}, {chance: -1}, {cooldown: 1.5}]) {
    expect(check(invalid).length).toBeGreaterThan(0);
  }
});

it('revives all fallen allies in place and waits five full rounds between casts', () => {
  const g = setup();
  const [, before, caster, after] = g.teams.blue;
  before.hp = after.hp = 0;
  after.burn = 3;
  nextRound(g);
  expect(before.hp).toBe(before.max / 2);
  expect(after.hp).toBe(after.max / 2);
  expect(after.burn).toBe(0);
  expect(caster.cooldowns.backFromTheDead).toBe(7);
  before.hp = 0;
  for (let i = 0; i < 5; i++) nextRound(g);
  expect(before.hp).toBe(0);
  nextRound(g);
  expect(before.hp).toBe(before.max / 2);
});

it.each([[2, 0.1], [3, 0.9]])('checks level %i and chance roll %f', (level, roll) => {
  const g = setup(level, roll);
  g.teams.blue[1].hp = 0;
  nextRound(g);
  expect(g.teams.blue[1].hp).toBe(0);
});

it('leaves surrendered allies out and spends no cooldown on them', () => {
  const g = setup();
  const [, ally, caster] = g.teams.blue;
  ally.hp = 0;
  ally.surrendered = true;
  nextRound(g);
  expect(ally.hp).toBe(0);
  expect(caster.cooldowns.backFromTheDead).toBeUndefined();
});

it('turns a defeated owner into a fighting ghost only once and resets between fights', () => {
  const g = setup();
  const pet = g.teams.blue[2];
  const max = pet.max, dmg = attackDamage(g, pet);
  pet.hp = pet.burn = 1;
  nextRound(g);
  syncPerks(g, []);
  expect(pet.ghost).toBe(true);
  expect(pet.hp).toBe(max * 2);
  expect(attackDamage(g, pet)).toBe(dmg);
  pet.hp = pet.burn = 1;
  nextRound(g);
  expect(pet.hp).toBe(0);
  expect(pet.max).toBe(max);
  g.teams.blue.push(newMember(g, 'Peanut', 3));
  nextRound(g);
  expect(pet.hp).toBe(max / 2);
  expect(pet.ghostUsed).toBe(true);
  resetFight(g);
  expect(pet.ghostUsed).toBe(false);
});

it.each([[0.099, 0], [0.1, 2]])('ghost dodge at roll %f', (roll, damage) => {
  const g = setup(3, roll);
  const pet = g.teams.blue[2];
  g.teams.blue = [pet];
  g.teams.red[0].max = g.teams.red[0].hp = 1000;
  pet.hp = pet.burn = 1;
  nextRound(g);
  expect(g.over).toBe(false);
  expect(pet.hp).toBe(pet.max - damage);
  expect(g.teams.red[0].hp).toBe(1000 - attackDamage(g, pet));
  resetFight(g);
  expect(pet.max).toBe(165);
  expect(pet.ghost).toBe(false);
});

it('does not give a locked pet a ghost life', () => {
  const g = setup(2);
  const pet = g.teams.blue[2];
  pet.hp = pet.burn = 1;
  nextRound(g);
  expect(pet.hp).toBe(0);
  expect(pet.ghost).toBe(false);
});

it('uses Rebirth first, then one ghost life and only pays for the final defeat', () => {
  peanut.rebirth = 0.25;
  peanut.backFromTheDead = {chance: 0.3, revive: 0.5, cooldown: 30};
  const g = setup(), pet = g.teams.blue[2];
  const max = pet.max;
  g.onDefeat = vi.fn();
  pet.hp = pet.burn = 1;
  nextRound(g);
  expect(pet.hp).toBe(Math.floor(max / 4));
  expect(pet.ghost).toBe(false);
  pet.hp = pet.burn = 1;
  nextRound(g);
  expect(pet.hp).toBe(max * 2);
  expect(pet.ghost).toBe(true);
  expect(g.onDefeat).not.toHaveBeenCalled();
  pet.hp = pet.burn = 1;
  nextRound(g);
  expect(pet.hp).toBe(0);
  expect(g.onDefeat).toHaveBeenCalledOnce();
});

it('cannot revive allies while frozen or stunned', () => {
  for (const effect of ['freeze', 'stun']) {
    const g = setup();
    const [first, , caster] = g.teams.blue;
    first.hp = 0;
    caster[effect] = 2;
    nextRound(g);
    expect(first.hp).toBe(0);
    expect(caster.cooldowns.backFromTheDead ?? 0).toBe(0);
    vi.restoreAllMocks();
  }
});

it('cannot revive allies while held', () => {
  const g = setup(3, 0.1);
  const [first, , caster] = g.teams.blue;
  first.hp = 0;
  caster.pouncedBy = g.teams.red[0].id;
  // the roll of 0.1 is below the escape chance, so Peanut stays held
  nextRound(g);
  expect(caster.pouncedBy).not.toBe(null);
  expect(first.hp).toBe(0);
});

it('can still revive in the round a hold lands on it, because holds start next round', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.01);
  const g = createGame('cpu');
  const [fallen, caster] = g.teams.blue = ['Boar', 'Peanut'].map(name => newMember(g, name, 3));
  const lion = newMember(g, 'Lion', 3);
  lion.hp = lion.max = 10000; // survives Peanut's hit, so it can pounce
  g.teams.red = [lion];
  fallen.hp = 0;
  nextRound(g);
  expect(caster.pouncedBy).toBe(g.teams.red[0].id); // the Pounce landed this round
  expect(fallen.hp).toBeGreaterThan(0);
});

