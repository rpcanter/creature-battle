import {afterEach, describe, expect, it, vi} from 'vitest';
import {createGame, newMember, nextRound, resetFight} from '../src/battle.js';
import {spawnPet} from '../src/campaign.js';
import {classesFor, byName, wheelRoster} from '../src/roster.js';
import {checkRosterText} from '../tools/roster-plugin.js';

function fight(blue, red, level = 0, mode = 'free') {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  const g = createGame(mode);
  g.teams.blue = blue.map(n => newMember(g, n, level));
  g.teams.red = red.map(n => newMember(g, n));
  return g;
}

afterEach(() => vi.restoreAllMocks());

describe('roster rules', () => {
  it('only shares Class 1 odds with Class 4 in eligible rarities', () => {
    const pool = [{rarity: 'Rare', cls: 4}];
    expect(classesFor('Rare', pool).map(c => c.p)).toEqual([50, 30, 10, 10]);
    expect(classesFor('Epic', pool).map(c => c.p)).toEqual([60, 30, 10]);
    expect(classesFor('Rare', []).map(c => c.p)).toEqual([60, 30, 10]);
    expect(classesFor('Rare', pool)[1]).not.toBe(classesFor('Epic', pool)[1]);
  });
  it('keeps Admin off the wheels and allows spawning only in Admin runs', () => {
    expect(wheelRoster.some(c => c.rarity === 'Admin')).toBe(false);
    const g = createGame('cpu');
    const reserve = [];
    expect(spawnPet(g, {testing: false}, reserve, 'Bowie', 3)).toBeUndefined();
    const admin = {testing: true};
    const pet = spawnPet(g, admin, reserve, 'Bowie', 3);
    expect(g.teams.blue).toEqual([pet]);
    expect(pet).toMatchObject({name: 'Bowie', petLevel: 3});
    for (let i = 1; i < 6; i++) spawnPet(g, admin, reserve, 'Boar', 0);
    spawnPet(g, admin, reserve, 'Mollie', 4);
    expect(reserve).toMatchObject([{name: 'Mollie', petLevel: 4}]);
  });
  it('rejects invalid multiplier and chance settings', () => {
    const pet = {...byName('Boar'), eat: {chance: 1, rounds: 1, multiplier: 0}};
    expect(checkRosterText(JSON.stringify([pet]))).not.toEqual([]);
    expect(checkRosterText(JSON.stringify([{...byName('Boar'), play: {chance: 9}}]))).not.toEqual([]);
  });
});

describe('new abilities', () => {
  it('Play moves the opponent to the back without a second turn and reset restores order', () => {
    const g = fight(['Bowie', 'Ant'], ['Boar', 'Knight']);
    const target = g.teams.red[0];
    nextRound(g);
    expect(g.teams.blue.at(-1)).toBe(target);
    expect(g.teams.blue[0].hp).toBe(g.teams.blue[0].max);
    expect(g.teams.blue[0].cooldowns.play).toBe(6);
    resetFight(g);
    expect(g.teams.red.map(p => p.name)).toEqual(['Boar', 'Knight']);
  });
  it('Play can win by recruiting the last opponent', () => {
    const g = fight(['Bowie'], ['Ant']);
    nextRound(g);
    expect(g.result).toBe('blue');
  });
  it.each([[3,5], [4,7], [5,10]])('Flight at level %i heals, skips the attack and blocks Burning', (level, heal) => {
    const g = fight(['Hawk'], ['Flamethrower'], level, 'cpu');
    const bird = g.teams.blue[0], enemy = g.teams.red[0];
    enemy.petLevel = 3;
    bird.hp = 5;
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    nextRound(g);
    expect(bird.hp).toBeCloseTo(5 + heal - 2.2);
    expect(bird.burn).toBe(0);
    expect(enemy.hp).toBe(enemy.max);
  });
  it.each(['Archer', 'Sniper', 'Eagle', 'Hawk'])('%s counters Flight', name => {
    const g = fight(['Eagle'], [name]);
    g.teams.blue[0].hp--;
    nextRound(g);
    expect(g.teams.blue[0].flying).toBe(false);
    expect(g.teams.red[0].hp).toBeLessThan(g.teams.red[0].max);
  });
  it('Eat multiplies two attacks, then waits for cooldown', () => {
    const g = fight(['Tiger'], ['Knight']);
    nextRound(g);
    nextRound(g);
    expect(g.teams.red[0].hp).toBe(46);
    nextRound(g);
    expect(g.teams.red[0].hp).toBe(37);
  });
  it('MEOW stuns from the following round', () => {
    const g = fight(['Mollie'], ['Boar']);
    vi.spyOn(Math, 'random').mockReturnValue(0.17);
    nextRound(g);
    expect(g.teams.red[0].stun).toBe(2);
    nextRound(g);
    expect(g.teams.red[0].stun).toBe(1);
    expect(g.teams.blue[0].hp).toBe(g.teams.blue[0].max - 2);
  });
  it('Too Cute only forces one surrender per wave, even on a retry', () => {
    const g = fight(['Mollie'], ['Boar', 'Boar'], 3, 'cpu');
    nextRound(g);
    expect(g.teams.red[0].surrendered).toBe(true);
    nextRound(g);
    expect(g.teams.red[1].hp).toBeGreaterThan(0);
    resetFight(g);
    expect(g.teams.blue[0].cuteUsed).toBe(true);
  });
  it('keeps abilities locked below level 3 in campaign', () => {
    const g = fight(['Tiger'], ['Boar'], 0, 'cpu');
    nextRound(g);
    expect(g.teams.red[0].hp).toBe(41);
  });
});
