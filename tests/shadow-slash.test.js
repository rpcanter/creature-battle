import {afterEach, expect, it, vi} from 'vitest';
import {createGame, newMember, nextRound, resetFight} from '../src/battle.js';
import {byName} from '../src/roster.js';
import {checkRosterText} from '../tools/roster-plugin.js';

const slash = {chance: 1, dodge: 1, rounds: 2, cooldown: 3};
const boar = byName('Boar');
const original = {...boar};
afterEach(() => {
  delete boar.shadowSlash;
  Object.assign(boar, original);
  vi.restoreAllMocks();
});

function fight(level = 3, settings = slash) {
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  boar.shadowSlash = settings;
  const g = createGame('cpu');
  g.teams.blue.push(newMember(g, 'Soldier'));
  g.teams.red.push(newMember(g, 'Boar', level));
  return g;
}

it('hides before the first hit, keeps attacking and expires after two rounds', () => {
  const g = fight(), pet = g.teams.red[0];
  pet.burn = 1;
  nextRound(g);
  expect(pet.hp).toBe(pet.max - 1);
  expect(g.teams.blue[0].hp).toBeLessThan(g.teams.blue[0].max);
  nextRound(g);
  expect(pet.hp).toBe(pet.max - 1);
  nextRound(g);
  expect(pet.hp).toBeLessThan(pet.max - 1);
  expect(pet.shadowUntil).toBe(2);
  resetFight(g);
  expect(pet.shadowUntil).toBe(0);
});

it.each([[2, 1, 1], [3, 0, 1], [3, 1, 0.5]])('respects level %i, activation %f and dodge %f', (level, chance, dodge) => {
  const g = fight(level, {...slash, chance, dodge});
  nextRound(g);
  const pet = g.teams.red[0];
  expect(pet.hp).toBeLessThan(pet.max);
});

it('validates Shadow Slash when saving the roster', () => {
  const check = changes => checkRosterText(JSON.stringify([{...boar, shadowSlash: {...slash, ...changes}}]));
  expect(check({})).toEqual([]);
  for (const invalid of [{dodge: 1.1}, {rounds: 0}, {chance: -1}, {cooldown: -1}]) {
    expect(check(invalid).length).toBeGreaterThan(0);
  }
});
