// The roster check on its own, without loading roster.json, so the roster editor
// and the dev server can use it too.
import {ALL_RARITIES as RARITIES} from './config.js';

export const PET_ABILITIES = ['play', 'flight', 'eat', 'meow', 'tooCute', 'shadowSlash', 'backFromTheDead'];

function validSkill(key, value) {
  if (!Number.isFinite(value?.chance) || value.chance < 0 || value.chance > 1) return false;
  if (value.cooldown !== undefined && (!Number.isInteger(value.cooldown) || value.cooldown < 0)) return false;
  if (key === 'backFromTheDead' && (!Number.isFinite(value.revive) || value.revive <= 0 || value.revive > 1)) return false;
  if (key === 'shadowSlash' && (!Number.isFinite(value.dodge) || value.dodge < 0 || value.dodge > 1)) return false;
  if (key === 'eat' || key === 'meow' || key === 'shadowSlash') {
    if (!Number.isInteger(value.rounds) || value.rounds < 1) return false;
  }
  return key !== 'eat' || (Number.isFinite(value.multiplier) && value.multiplier >= 1);
}

// Checks the roster for typos. Returns the good creatures and a message for each bad one.
export function checkRoster(list) {
  const good = [], problems = [];
  list.forEach((c, i) => {
    const name = c.name || `Creature number ${i + 1}`, bad = [];
    for (const key of PET_ABILITIES) {
      if (key in c && !validSkill(key, c[key])) bad.push('has invalid ' + key + ' settings');
    }
    if (!c.name) bad.push('has no name');
    else if (list.findIndex(x => x.name === c.name) !== i) bad.push('has the same name as another creature');
    if (!RARITIES.some(r => r.n === c.rarity)) bad.push(`has an unknown rarity "${c.rarity}" (use ${RARITIES.map(r => r.n).join(', ')})`);
    if (![null, 1, 2, 3, 4].includes(c.cls)) bad.push(`has class ${c.cls}, but it must be 1, 2, 3, 4 or null`);
    if ('fireBall' in c && !(Number.isFinite(c.fireBall?.chance) && c.fireBall.chance >= 0 && c.fireBall.chance <= 1)) {
      bad.push('needs a Fire Ball chance from 0% to 100%');
    }
    if (!(c.hp > 0)) bad.push('needs hp above 0');
    if (!(c.dmg >= 0)) bad.push('needs a dmg number');
    if ('jollyRide' in c && !(Number.isFinite(c.jollyRide) && c.jollyRide > 0 && c.jollyRide <= 1)) bad.push('needs Jolly Ride healing above 0% and at most 100%');
    if ('naughtyList' in c && !(Number.isFinite(c.naughtyList) && c.naughtyList > 0)) bad.push('needs positive coal damage');
    if ('ranged' in c && !(Number.isFinite(c.ranged) && c.ranged > 0 && c.ranged <= 1)) bad.push('needs Ranged damage above 0% and at most 100%');
    if ('raiseDead' in c && !(Number.isFinite(c.raiseDead) && c.raiseDead > 0 && c.raiseDead <= 1)) bad.push('needs Raise the Dead HP above 0% and at most 100%');
    if (bad.length) problems.push(`${name} ${bad.join(' and ')}. It has been left out of the game until this is fixed.`);
    else good.push(c);
  });
  return {good, problems};
}
