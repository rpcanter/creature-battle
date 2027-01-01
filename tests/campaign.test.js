import {afterEach, describe, expect, it, vi} from 'vitest';
import {createGame, newMember, abilitiesUnlocked} from '../src/battle.js';
import {robotLevelCap, draftRed, equipPet, makeLoaner, redTiers, saleValue, sellPet, unequipPet} from '../src/campaign.js';
import {collectSpins} from '../src/campaign.js';
import {ELIMINATION_COINS, TEAM_LIMIT, WAVE_SPINS} from '../src/config.js';
import {adminAmount, bestWave, spawnPet, switchMatch, loadSave, writeSave} from '../src/campaign.js';
import {byName, wheelRoster} from '../src/roster.js';

afterEach(() => vi.restoreAllMocks());

import {withoutRun} from '../src/campaign.js';

describe('saved matches', () => {
  it('deletes only the selected run even when names repeat', () => {
    const saved = {best: 12, active: {run: {name: 'A'}}, others: [{name: 'A'}, {name: 'A'}], history: [{}, {}]};
    expect(withoutRun(saved, 'active', 0)).toEqual({...saved, active: null});
    expect(withoutRun(saved, 'others', 0).others[0]).toBe(saved.others[1]);
    expect(withoutRun(saved, 'history', 1).history).toHaveLength(1);
    expect(saved.others).toHaveLength(2);
    saved.active = {run: {lives: 'one'}, outcome: 'loss'};
    expect(withoutRun(saved, 'history', 0).active).toBeNull();
    expect(withoutRun(saved, 'history', 1).active).toBe(saved.active);
  });
  it('only counts normal matches toward the best wave', () => {
    expect(bestWave(4, {testing: false}, 7)).toBe(7);
    expect(bestWave(4, {}, 2)).toBe(4);
    expect(bestWave(4, {testing: true}, 1000)).toBe(4);
  });

  it('keeps an old save, switches matches after reload and retires lost one-life games', () => {
    const old = {run: {coins: 15, lives: 'infinite'}, round: 7};
    let json = JSON.stringify({active: old});
    vi.stubGlobal('localStorage', {
      getItem: key => key.endsWith('best') ? null : json,
      setItem: (key, value) => { json = value; },
    });
    try {
      const saves = loadSave();
      switchMatch(saves);
      saves.active = {run: {testing: true, lives: 'one'}, round: 2};
      writeSave(saves);
      const restored = loadSave();
      switchMatch(restored, 0);
      expect(restored.active).toEqual(old);
      switchMatch(restored, 0);
      expect(restored.active.run.testing).toBe(true);
      restored.active.outcome = 'loss';
      switchMatch(restored, 0);
      expect(restored.others).toEqual([]);
    } finally { vi.unstubAllGlobals(); }
  });

  it('only accepts positive whole Admin amounts in enabled matches', () => {
    expect(adminAmount({}, 3)).toBe(false);
    for (const n of [0, -1, 1.5, NaN, Infinity]) expect(adminAmount({testing: true}, n)).toBe(false);
    expect(adminAmount({testing: true}, 30)).toBe(true);
  });

  it('only spawns during testing setup and sends overflow to reserve', () => {
    const g = createGame('cpu'), reserve = [], run = {testing: true};
    expect(spawnPet(g, {}, reserve, 'Boar', 3)).toBeUndefined();
    for (let i = 0; i <= TEAM_LIMIT; i++) spawnPet(g, run, reserve, 'Boar', 3);
    expect(g.teams.blue).toHaveLength(6);
    expect(reserve[0].petLevel).toBe(3);
    g.round = 1;
    expect(spawnPet(g, run, reserve, 'Boar', 3)).toBeUndefined();
  });
});

describe('wave progression', () => {
  it('awards 10 coins for a Red elimination', () => {
    expect(ELIMINATION_COINS).toBe(10);
  });
  it.each([
    [1, 'Common', 'Rare', 2], [5, 'Common', 'Rare', 3],
    [6, 'Common', 'Legendary', 4], [10, 'Common', 'Legendary', 4],
    [11, 'Rare', 'Exotic', 5], [20, 'Rare', 'Exotic', 5],
    [21, 'Epic', 'Eternal', 6], [29, 'Epic', 'Eternal', 6],
    [30, 'Epic', 'Eternal', 6], [50, 'Epic', 'Eternal', 6], [51, 'Epic', 'Eternal', 6],
  ])('drafts wave %i from %s through %s with %i pets', (wave, first, last, size) => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const tiers = redTiers(wave).map(r => r.n);
    expect(tiers[0]).toBe(first);
    expect(tiers.at(-1)).toBe(last);
    const {team} = draftRed(createGame('cpu'), wave);
    expect(team).toHaveLength(size);
    expect(team.every(pet => tiers.includes(byName(pet.name).rarity))).toBe(true);
    expect(team.every(pet => pet.petLevel === 0)).toBe(true);
  });

  it('only rolls Red pet levels from wave 30 and unlocks abilities from level 2', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const g = createGame('cpu');
    expect(draftRed(g, 29).team.every(m => m.petLevel === 0)).toBe(true);
    expect(draftRed(g, 30).team[0].petLevel).toBe(1);
    random.mockReturnValueOnce(0).mockReturnValueOnce(0).mockReturnValueOnce(0)
      .mockReturnValueOnce(0).mockReturnValueOnce(0.8).mockReturnValue(0.99);
    const {team} = draftRed(g, 30);
    expect(team[0].petLevel).toBe(3);
    expect(abilitiesUnlocked(g, team[0])).toBe(true);
    expect(abilitiesUnlocked(g, team[1])).toBe(false);
  });

  it.each([[29, 0], [30, 3], [49, 3], [50, 5], [51, 5]])('caps Red at wave %i', (wave, cap) => {
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0)
      .mockReturnValueOnce(0).mockReturnValueOnce(0).mockReturnValue(0.999);
    expect(robotLevelCap(wave)).toBe(cap);
    expect(draftRed(createGame('cpu'), wave).team[0].petLevel).toBe(cap);
  });

  it('gives three spins per wave and offers a temporary Common loaner', () => {
    expect(WAVE_SPINS).toBe(3);
    const loaner = makeLoaner(createGame('cpu'));
    expect(loaner.loaner).toBe(true);
    expect(byName(loaner.name).rarity).toBe('Common');
  });
});

describe('pet inventory', () => {
  it('caps the lineup at six and lets the player swap or unequip a pet', () => {
    const g = createGame('cpu');
    const blue = Array.from({length: TEAM_LIMIT}, () => newMember(g, 'Soldier'));
    const [front] = blue, spare = newMember(g, 'Rat'), reserve = [spare];
    expect(TEAM_LIMIT).toBe(6);
    expect(equipPet(blue, reserve, spare.id)).toBe(false);
    expect(equipPet(blue, reserve, spare.id, front.id)).toBe(true);
    expect(blue[0]).toBe(spare);
    expect(reserve).toEqual([front]);
    expect(unequipPet(blue, reserve, spare.id)).toBe(true);
    expect(equipPet(blue, reserve, front.id)).toBe(true);
    expect(blue).toHaveLength(6);
    expect(reserve).toEqual([spare]);
  });

  it('pays by rarity for all owned pets and rejects loaners and duplicate sales', () => {
    const g = createGame('cpu');
    const run = {coins: 0, earned: 0};
    const prices = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Exotic', 'Mythic', 'Eternal'];
    const pets = prices.map((rarity, index) => {
      const member = newMember(g, wheelRoster.find(c => c.rarity === rarity).name);
      expect(saleValue(member)).toBe(index + 1);
      return member;
    });
    const blue = pets.slice(0, 4), reserve = pets.slice(4), loaner = makeLoaner(g);
    const keeper = newMember(g, 'Ant');
    reserve.push(loaner, keeper);
    for (const [index, pet] of pets.entries()) expect(sellPet(blue, reserve, pet.id, run)?.coins).toBe(index + 1);
    expect(sellPet(blue, reserve, pets[0].id, run)).toBeNull();
    expect(sellPet(blue, reserve, loaner.id, run)).toBeNull();
    expect(run).toEqual({coins: 36, earned: 36});
    expect(reserve).toEqual([loaner, keeper]);
    expect(sellPet(blue, reserve, keeper.id, run)).toBeNull();
  });

  it('auto-sells marked rolls only and protects one pet even with empty slices', () => {
    const g = createGame('cpu'), blue = [], reserve = [];
    const run = {coins: 0, earned: 0, autoSell: ['Boar']};
    const roll = name => ({got: newMember(g, name)});
    const picks = [roll('Boar'), {got: null}, roll('Boar')];
    collectSpins(blue, reserve, run, picks);
    expect(blue).toEqual([picks[0].got]);
    expect(run.coins).toBe(3);
    const mixed = [roll('Boar'), roll('Ant'), roll('Boar')];
    collectSpins([], reserve, run, mixed);
    expect(mixed.map(r => r.sold)).toEqual([3, undefined, 3]);
    expect(run.earned).toBe(9);
    while (blue.length < 5) blue.push(newMember(g, 'Ant'));
    collectSpins(blue, reserve, run, [roll('Ant'), roll('Boar'), roll('Ant')]);
    expect(blue).toHaveLength(6);
    expect(reserve).toHaveLength(1);
    expect(run.coins).toBe(12);
  });
});
