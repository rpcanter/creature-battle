// The roster check on its own, without loading roster.json, so the roster editor
// and the dev server can use it too.
import {RARITIES} from './config.js';

// Checks the roster for typos. Returns the good creatures and a message for each bad one.
export function checkRoster(list) {
  const good = [], problems = [];
  list.forEach((c, i) => {
    const name = c.name || `Creature number ${i + 1}`, bad = [];
    if (!c.name) bad.push('has no name');
    else if (list.findIndex(x => x.name === c.name) !== i) bad.push('has the same name as another creature');
    if (!RARITIES.some(r => r.n === c.rarity)) bad.push(`has an unknown rarity "${c.rarity}" (use ${RARITIES.map(r => r.n).join(', ')})`);
    if (![null, 1, 2, 3].includes(c.cls)) bad.push(`has class ${c.cls}, but it must be 1, 2, 3 or null`);
    if ('fireBall' in c && !(Number.isFinite(c.fireBall?.chance) && c.fireBall.chance >= 0 && c.fireBall.chance <= 1)) {
      bad.push('needs a Fire Ball chance from 0% to 100%');
    }
    if (!(c.hp > 0)) bad.push('needs hp above 0');
    if (!(c.dmg >= 0)) bad.push('needs a dmg number');
    if ('ranged' in c && !(Number.isFinite(c.ranged) && c.ranged > 0 && c.ranged <= 1)) bad.push('needs Ranged damage above 0% and at most 100%');
    if ('raiseDead' in c && !(Number.isFinite(c.raiseDead) && c.raiseDead > 0 && c.raiseDead <= 1)) bad.push('needs Raise the Dead HP above 0% and at most 100%');
    if (bad.length) problems.push(`${name} ${bad.join(' and ')}. It has been left out of the game until this is fixed.`);
    else good.push(c);
  });
  return {good, problems};
}
