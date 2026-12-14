import {expect, it} from 'vitest';
import {createGame, newMember, nextRound, resetFight} from '../src/battle.js';
import {canRetryWave} from '../src/campaign.js';

it('allows a rematch only after losing an Infinite lives wave', () => {
  const g = createGame('cpu');
  const run = {lives: 'infinite'};
  g.teams.blue.push(newMember(g, 'Boar'));
  g.teams.red.push(newMember(g, 'Boar'));
  expect(canRetryWave(g, run)).toBe(false);
  g.teams.blue[0].hp = 1;
  nextRound(g);
  expect(canRetryWave(g, run)).toBe(true);
  expect(canRetryWave(g, {lives: 'one'})).toBe(false);
  expect(canRetryWave(g, null)).toBe(false);
  const opponent = g.teams.red[0];
  resetFight(g);
  expect(canRetryWave(g, run)).toBe(false);
  expect(g.teams.red[0]).toBe(opponent);
  for (const pet of [opponent, g.teams.blue[0]]) expect(pet.hp).toBe(pet.max);
});

it('does not offer defeat retries for wins, draws or Free battle', () => {
  const g = createGame('cpu'), run = {lives: 'infinite'};
  g.over = true;
  for (const result of ['blue', 'draw']) {
    g.result = result;
    expect(canRetryWave(g, run)).toBe(false);
  }
  g.mode = 'free';
  g.result = 'red';
  expect(canRetryWave(g, run)).toBe(false);
});
