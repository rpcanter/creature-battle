import {expect, it} from 'vitest';
import {createGame, newMember} from '../src/battle.js';
import {lossAdvice} from '../src/campaign.js';
import {MAX_PET_LEVEL, PERKS, UPGRADE_COST} from '../src/config.js';

const g = createGame('cpu');
const pet = (level = 0) => newMember(g, 'Boar', level);

it('points at spins and coins that can still be used', () => {
  const run = {coins: UPGRADE_COST[1]};
  expect(lossAdvice(run, 2, [pet()], [])).toEqual({spins: 2, upgrade: 'team', perk: true});
  expect(run).toEqual({coins: UPGRADE_COST[1]}); // only looks, never buys
});

it('offers no upgrade when it costs too much or no pet can level up', () => {
  expect(lossAdvice({coins: UPGRADE_COST[1] - 1}, 0, [pet()], []).upgrade).toBe('');
  expect(lossAdvice({coins: 9999}, 0, [pet(MAX_PET_LEVEL)], []).upgrade).toBe('');
  expect(lossAdvice({coins: 9999}, 0, [{...pet(), loaner: true}], []).upgrade).toBe('');
});

it('points at the reserve when only a reserve pet can level up', () => {
  expect(lossAdvice({coins: UPGRADE_COST[1]}, 0, [pet(MAX_PET_LEVEL)], [pet()]).upgrade).toBe('reserve');
});

it('offers a perk only with enough coins and a free slot', () => {
  const cheapest = PERKS.healing.cost;
  expect(lossAdvice({coins: cheapest}, 0, [], []).perk).toBe(true);
  expect(lossAdvice({coins: cheapest - 1}, 0, [], []).perk).toBe(false);
  expect(lossAdvice({coins: cheapest, perks: [{kind: 'healing', left: 1}]}, 0, [], []).perk).toBe(false);
});
