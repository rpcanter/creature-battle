// ===== YOU VS COMPUTER: computer team and saving =====
import {RARITIES, CLASSES, MAX_PET_LEVEL, SAVE_KEY, cpuSpins} from './config.js';
import {wheelRoster} from './roster.js';
import {newMember} from './battle.js';
import {pick, randomItem} from './util.js';

// The rarities Red can draw on a stage: a window of 4 that moves up as stages are cleared
export function redTiers(level) {
  const ceiling = Math.min(level, RARITIES.length - 1);
  return RARITIES.slice(Math.max(0, ceiling - 3), ceiling + 1);
}
export const redPetLevel = level => Math.min(MAX_PET_LEVEL, Math.floor((level - 1) / 2));

// Builds Red's team for a stage. Returns {team, spins, empty}.
export function draftRed(g, level) {
  const spins = cpuSpins(level), tiers = redTiers(level), petLevel = redPetLevel(level);
  const team = [];
  let empty = 0;
  const spin = () => {
    const r = pick(tiers), c = pick(CLASSES);
    const pool = wheelRoster.filter(x => x.rarity === r.n && x.cls === c.v);
    if (!pool.length) return false; // empty rarity and class: no creature
    team.push(newMember(g, randomItem(pool).name, petLevel));
    return true;
  };
  for (let i = 0; i < spins; i++) if (!spin()) empty++;
  // An empty team can't fight, so Red spins again (same wheels) until it gets a creature.
  for (let tries = 0; !team.length && tries < 1000; tries++) spin();
  return {team, spins, empty, tiers, petLevel};
}

// ----- Saving in the browser -----
export function loadSave() {
  const out = {best: 0, history: [], active: null};
  try {
    out.best = +localStorage.getItem('creatureBattle.best') || 0;
    const stored = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    if (Array.isArray(stored.history)) out.history = stored.history;
    out.best = Math.max(out.best, stored.best || 0);
    if (stored.active) out.active = stored.active;
  } catch (e) { /* a broken save just starts fresh */ }
  return out;
}

export function writeSave(data) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (e) { /* private mode: no saving */ }
}
