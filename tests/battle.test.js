// Tests for the game rules. Run them with: npm test
// If a change breaks one of these rules, the test says which one.
import {describe, it, expect, vi, afterEach} from 'vitest';
import {ALL_RARITIES, RARITIES, CLASSES} from '../src/config.js';
import {ROSTER, rosterProblems, wheelRoster, checkRoster} from '../src/roster.js';
import {createGame, newMember, nextRound, boosted, alive} from '../src/battle.js';
import {draftRed, redTiers} from '../src/campaign.js';
import {pick} from '../src/util.js';
import {readFileSync} from 'node:fs';
import {checkRosterText} from '../tools/roster-plugin.js';
import schema from '../src/data/roster.schema.json';
import {soundOn, setSound} from '../src/sound.js';

// Makes a fight with the named creatures. Math.random is fixed so results are the same every time.
function fight(blue, red, {mode = 'free', random = 0.99} = {}) {
  vi.spyOn(Math, 'random').mockReturnValue(random);
  const g = createGame(mode);
  const lines = [];
  g.log = html => lines.push(html.replace(/<[^>]+>/g, ''));
  g.lines = lines;
  g.teams.blue = blue.map(n => newMember(g, n));
  g.teams.red = red.map(n => newMember(g, n));
  return g;
}
const roundLines = (g, round) => {
  const start = g.lines.indexOf('Round ' + round), end = g.lines.indexOf('Round ' + (round + 1));
  return g.lines.slice(start, end < 0 ? undefined : end);
};

afterEach(() => vi.restoreAllMocks());

describe('wheels', () => {
  it('use the exact rarity odds', () => {
    expect(Object.fromEntries(RARITIES.map(r => [r.n, r.p]))).toEqual({
      Common: 29, Uncommon: 25, Rare: 15, Epic: 13.5, Legendary: 10, Exotic: 5, Mythic: 1, Eternal: 0.5,
    });
  });
  it('use the exact class odds', () => {
    expect(CLASSES.map(c => c.p)).toEqual([50, 30, 10, 10]);
  });
  it('class odds add up to 100%', () => {
    expect(CLASSES.reduce((s, c) => s + c.p, 0)).toBe(100);
  });
  it('rarity odds add up to 99% (decide where the missing 1% goes, then change this to 100)', () => {
    expect(RARITIES.reduce((s, r) => s + r.p, 0)).toBe(99);
  });
  it('land on the slice the random number points at', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    expect(pick(RARITIES).n).toBe('Common');
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    expect(pick(RARITIES).n).toBe('Eternal');
    vi.spyOn(Math, 'random').mockReturnValue(0.99); // was secretly Eternal before
    expect(pick(RARITIES).n).toBe('Mythic');
  });
});

describe('roster', () => {
  it('has no typos', () => {
    expect(rosterProblems).toEqual([]);
  });
  it('catches typos', () => {
    const {good, problems} = checkRoster([{name: 'Oops', rarity: 'Rarre', hp: 5, dmg: 1, cls: 4}]);
    expect(good).toEqual([]);
    expect(problems[0]).toMatch(/unknown rarity "Rarre"/);
  });
  it('keeps Dragon evolutions off the wheels', () => {
    expect(wheelRoster.map(c => c.name)).not.toContain('Ice Dragon');
    expect(wheelRoster.map(c => c.name)).not.toContain('Fire Dragon');
    expect(ROSTER.map(c => c.name)).toContain('Ice Dragon');
  });
});

describe('computer team', () => {
  it('only gets creatures that match a rarity and class on its wheels', () => {
    vi.restoreAllMocks();
    for (let level = 1; level <= 10; level++) {
      const g = createGame('cpu');
      const {team} = draftRed(g, level);
      const tiers = redTiers(level).map(r => r.n);
      expect(team.length).toBeGreaterThan(0);
      for (const m of team) {
        const c = ROSTER.find(x => x.name === m.name);
        // evolved Dragons come from a Dragon, which is Eternal
        expect(tiers).toContain(c.rarity);
      }
    }
  });
});

describe('battle rounds', () => {
  it.each([['infection', 'blue'], ['darkMagic', 'red']])(
    '%s pauses enemy attacks, including Ranged, until the duel ends', (cause, side) => {
      const casters = ['Zombie', 'Archer'], allies = ['Boar', 'Boar'];
      const g = side === 'blue' ? fight(casters, allies) : fight(allies, casters);
      const caster = ROSTER.find(c => c.name === 'Zombie');
      const archer = ROSTER.find(c => c.name === 'Archer');
      const original = {...caster}, ranged = archer.ranged;
      try {
        caster[cause] = {chance: 1};
        archer.ranged = 0.5;
        nextRound(g);
        const [front, partner] = g.teams[side === 'blue' ? 'red' : 'blue'];
        expect(front.duelCause).toBe(cause);
        const attackers = () => g.events.filter(e => e.type === 'attack').map(e => e.id);
        nextRound(g);
        expect(attackers()).toEqual([front.id, partner.id]);
        if (side === 'blue') partner.hp = 1;
        else front.hp = 1;
        nextRound(g);
        expect(attackers()).toEqual(side === 'blue' ? [front.id] : [front.id, partner.id]);
        nextRound(g);
        for (const pet of g.teams[side]) expect(attackers()).toContain(pet.id);
      } finally {
        delete caster[cause];
        Object.assign(caster, original);
        if (ranged === undefined) delete archer.ranged;
        else archer.ranged = ranged;
      }
    });

  it('Infection makes a creature duel its ally and ends when either is defeated', () => {
    const zombie = ROSTER.find(c => c.name === 'Zombie');
    zombie.infection = {chance: 1};
    try {
      const g = fight(['Zombie'], ['Boar', 'Knight'], {random: 0});
      const [infected, partner] = g.teams.red;
      infected.cooldowns.slam = 99;
      nextRound(g);
      expect(infected.duelWith).toBe(partner.id);
      expect(infected.cooldowns).toEqual({});
      expect(g.lines.join('\n')).toContain('Infected Boar is infected and must duel');
      partner.hp = 1;
      nextRound(g);
      expect(partner.hp).toBe(0);
      expect(infected.duelWith).toBeNull();
      expect(infected.possessed).toBe(false);
    } finally {
      delete zombie.infection;
    }
  });

  it.each([[0.49, 0], [0.5, 1.5]])('Ranged uses its damage share and 50% miss chance at %f', (roll, extra) => {
    const archer = ROSTER.find(c => c.name === 'Archer');
    const before = archer.ranged;
    archer.ranged = 0.5;
    try {
      const g = fight(['Boar', 'Archer', 'Archer'], ['Boar'], {random: roll});
      nextRound(g);
      expect(g.teams.red[0].hp).toBe(48 - extra);
      g.teams.blue[0].hp = 0;
      g.teams.blue.pop();
      nextRound(g);
      expect(g.teams.red[0].hp).toBe(45 - extra);
    } finally {
      if (before === undefined) delete archer.ranged;
      else archer.ranged = before;
    }
  });

  it('allows both teams to shoot from second place at level 0', () => {
    const archer = ROSTER.find(c => c.name === 'Archer');
    const before = archer.ranged;
    archer.ranged = 0.5;
    try {
      const g = fight(['Boar', 'Archer'], ['Boar', 'Archer'], {mode: 'cpu'});
      nextRound(g);
      for (const team of [g.teams.blue, g.teams.red]) {
        expect(team[1].petLevel).toBe(0);
        expect(team[0].hp).toBe(46.5);
      }
    } finally {
      if (before === undefined) delete archer.ranged;
      else archer.ranged = before;
    }
  });

  it('validates ranged percentages on roster saves', () => {
    const pet = {...ROSTER[0], ranged: 0.25};
    expect(checkRosterText(JSON.stringify([pet]))).toEqual([]);
    expect(checkRosterText(JSON.stringify([{...pet, ranged: 25}]))).not.toEqual([]);
  });

  it('ordinary replacements wait after a knockout', () => {
    const g = fight(['Boar', 'Boar'], ['Ant', 'Boar']);
    nextRound(g);
    expect(g.teams.blue[0].hp).toBe(50);
    expect(g.teams.red[1].hp).toBe(50);
    nextRound(g);
    expect(g.teams.blue[0].hp).toBe(48);
    expect(g.teams.red[1].hp).toBe(48);
  });

  it('Blue attacks first on odd rounds and Red on even rounds', () => {
    const g = fight(['Boar'], ['Boar']);
    nextRound(g);
    expect(roundLines(g, 1)[1]).toMatch(/^Blue Boar hits Red Boar/);
    nextRound(g);
    expect(roundLines(g, 2)[1]).toMatch(/^Red Boar hits Blue Boar/);
  });

  it('Burning starts next round, deals 1 damage a round and does not stack', () => {
    const g = fight(['Flamethrower'], ['Boar']);
    nextRound(g); // round 1: Flamethrower hits for 2 and sets Burning
    const boar = g.teams.red[0];
    expect(boar.hp).toBe(48);           // only the hit, no burn damage yet
    expect(boar.burn).toBe(3);
    nextRound(g); // round 2: burns for 1, then gets hit again
    expect(boar.hp).toBe(48 - 1 - 2);
    expect(boar.burn).toBe(3);          // refreshed to 3, not 2 + 3
  });

  it.each([['Boar', 5, 1], ['Yeti', 10, 2], ['Ice Dragon', 10, 2], ['Phoenix', 5, 0], ['Fire Dragon', 5, 0]])(
    'Fire Ball and Burning respect %s fire damage', (name, direct, tick) => {
      const pet = ROSTER.find(c => c.name === 'Knight');
      const original = pet.fireBall;
      pet.fireBall = {chance: 1};
      try {
        expect(checkRosterText(JSON.stringify([pet]))).toEqual([]);
        const g = fight(['Knight'], [name]);
        const target = g.teams.red[0];
        target.freeze = 5;
        nextRound(g);
        expect(target.hp).toBe(target.max - pet.dmg - direct);
        expect(target.burn).toBe(tick ? 3 : 0);
        g.teams.blue[0].freeze = 4;
        for (let i = 0; i < 4; i++) nextRound(g);
        expect(target.hp).toBe(target.max - pet.dmg - direct - 3 * tick);
        expect(target.burn).toBe(0);
      } finally {
        if (original) pet.fireBall = original;
        else delete pet.fireBall;
      }
    });

  it('Freeze starts next round and stops the creature from attacking', () => {
    const g = fight(['Yeti'], ['Boar'], {random: 0.05}); // under Yeti's 10% chance
    nextRound(g);
    const boar = g.teams.red[0];
    expect(boar.freeze).toBe(3);
    const yeti = g.teams.blue[0];
    const hpBefore = yeti.hp;
    nextRound(g); // Boar is frozen: Yeti takes no damage
    expect(yeti.hp).toBe(hpBefore);
    expect(roundLines(g, 2).some(l => /Red Boar is frozen/.test(l))).toBe(true);
  });

  it.each([[1, 0], [2, 1], [3, 1], [4, 2], [5, 3]])('returns Thorns damage at level %i', (level, damage) => {
    const g = fight(['Boar'], ['Porcupine'], {mode: 'cpu'});
    g.teams.red[0].petLevel = level;
    nextRound(g);
    expect(g.teams.blue[0].hp).toBeCloseTo(50 - boosted(2, level) - damage);
  });

  it('evolves Dragon at level 3, later than its abilities unlock', () => {
    const g = createGame('cpu');
    expect(newMember(g, 'Dragon', 2).name).toBe('Dragon');
    expect(newMember(g, 'Dragon', 3).name).not.toBe('Dragon');
  });

  it('raises the whole fallen queue once and preserves spent rewards', () => {
    const caster = ROSTER.find(c => c.name === 'Necromancer');
    caster.raiseDead = 0.2;
    try {
      const g = fight(['Boar', 'Slime', 'Necromancer'], ['Knight'], {mode: 'cpu'});
      const [a, b, owner] = g.teams.blue;
      owner.petLevel = 3;
      a.hp = 0;
      a.bountyPaid = true;
      b.hp = 20;
      nextRound(g);
      expect(a.hp).toBe(0);
      nextRound(g);
      expect([a.hp, b.hp]).toEqual([10, 1]);
      expect(a.bountyPaid).toBe(true);
      a.hp = b.hp = 0;
      nextRound(g);
      expect(a.hp).toBe(0);
    } finally {
      delete caster.raiseDead;
    }
  });

  it('Fire creatures never burn', () => {
    const g = fight(['Flamethrower'], ['Phoenix']);
    nextRound(g);
    expect(g.teams.red[0].burn).toBe(0);
  });

  it('a battle ends with a winner', () => {
    vi.restoreAllMocks();
    const g = createGame('free');
    g.teams.blue = ['Knight', 'Soldier'].map(n => newMember(g, n));
    g.teams.red = ['Slime', 'Ant'].map(n => newMember(g, n));
    for (let i = 0; i < 500 && !g.over; i++) nextRound(g);
    expect(g.over).toBe(true);
    expect(g.result).toBe('blue');
    expect(alive(g, 'red')).toEqual([]);
  });
});

describe('You vs Computer pets', () => {
  it('boosts are rounded to 2 decimals', () => {
    expect(boosted(1, 1)).toBe(1.01);
    expect(boosted(40, 1)).toBe(40.4);
    expect(boosted(50, 5)).toBe(75);
  });

  it.each([
    ['cpu', 0, 0],
    ['cpu', 1, 0],
    ['cpu', 2, 3],
    ['free', 0, 3],
  ])('in %s mode a level %i Flamethrower applies %i Burning rounds', (mode, level, burning) => {
    const g = fight(['Flamethrower'], ['Boar'], {mode});
    g.teams.blue[0].petLevel = level;
    nextRound(g);
    expect(g.teams.red[0].burn).toBe(burning);
  });

  it('effects do not land when the attack is dodged', () => {
    const g = fight(['Flamethrower'], ['Boar'], {random: 0.01}); // under the 5% dodge chance
    g.teams.red[0].petLevel = 5;
    nextRound(g);
    expect(g.teams.red[0].burn).toBe(0);
  });
});

describe('sprites', () => {
  it('every creature has a 16 x 16 sprite using only colours from its palette', async () => {
    const {SPRITES} = await import('../src/sprites.js');
    for (const c of ROSTER) {
      const s = SPRITES[c.name];
      expect(s, `${c.name} has no sprite`).toBeTruthy();
      expect(s.px.length, `${c.name} rows`).toBe(16);
      s.px.forEach((row, y) => {
        expect(row.length, `${c.name} row ${y + 1}`).toBe(16);
        for (const ch of row) if (ch !== '.') expect(s.pal[ch], `${c.name} row ${y + 1} letter ${ch}`).toBeTruthy();
      });
    }
  });
});

// ----- roster editor saving (tools/roster-plugin.js) and the roster schema -----

describe('roster editor saving', () => {
  const text = readFileSync(new URL('../src/data/roster.json', import.meta.url), 'utf8');
  it('accepts the current roster', () => {
    expect(checkRosterText(text)).toEqual([]);
  });
  it('accepts Infection as a roster ability', () => {
    const list = JSON.parse(text);
    list.find(c => c.name === 'Zombie').infection = {chance: 0.1};
    expect(checkRosterText(JSON.stringify(list))).toEqual([]);
    expect(schema.items.properties.infection).toBeDefined();
  });
  it('refuses broken JSON, typos and unknown fields', () => {
    expect(checkRosterText('[{"name": "Wolf",')[0]).toMatch(/not valid JSON/);
    expect(checkRosterText('[]')[0]).toMatch(/at least one creature/);
    expect(checkRosterText('[{"name": "Wolf", "rarity": "Rar", "hp": 30, "dmg": 4, "cls": 2}]')[0]).toMatch(/unknown rarity/);
    expect(checkRosterText('[{"name": "Wolf", "rarity": "Rare", "hp": 30, "dmg": 4, "cls": 2, "burnn": {"rounds": 2, "chance": 1}}]')[0]).toMatch(/unknown fields: burnn/);
  });
});

describe('roster schema', () => {
  const props = schema.items.properties;
  it('knows every field used in roster.json', () => {
    for (const c of ROSTER) for (const key of Object.keys(c)) expect(props, `${c.name}.${key}`).toHaveProperty(key);
  });
  it('lists the same rarities as the game', () => {
    expect(props.rarity.enum).toEqual(ALL_RARITIES.map(r => r.n));
  });
});

describe('sound', () => {
  it('works when the browser blocks saving (here: no localStorage at all)', () => {
    expect(soundOn()).toBe(true);
    expect(() => setSound(false)).not.toThrow();
    expect(soundOn()).toBe(false);
  });
});
