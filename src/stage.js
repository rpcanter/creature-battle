// ===== BATTLE STAGE =====
// The arena where the two teams face each other. It only shows what battle.js
// decided: it never changes the fight.
import * as sfx from './sound.js';
import {teamSpriteUrl, flameUrl, duelLook} from './sprites.js';
import {byName, rarityColor} from './roster.js';
import {alive, label} from './battle.js';
import {reduced} from './wheels.js';

const units = new Map(); // member id -> its element on the stage
let rows = null;

function makeUnit(m) {
  const el = document.createElement('div');
  el.className = 'u';
  el.dataset.id = m.id; // main.js opens this creature's info card on a tap
  el.innerHTML = `<div class="hp"><span></span></div>
    <div class="spr"><div class="shadow"></div><img alt="" draggable="false">
      <div class="flames"><img alt="" src="${flameUrl()}"><img alt="" src="${flameUrl()}"></div>
      <div class="ice"></div><div class="stars">✦ ✦</div></div>
    <div class="un"></div>
    <div class="fxi"></div>`;
  return el;
}

// Small icons under a creature for what is happening to it, with rounds left.
// Burning and Freeze also have their own animation on the sprite.
function effectIcons(g, t, m) {
  if (m.hp <= 0) return [];
  const icons = [
    ['🔥', 'Burning', m.burn],
    ['❄️', 'Frozen', m.freeze],
    ['💫', 'Stunned', m.stun],
    ['🙈', 'Blinded', m.blind],
    ['🧪', 'Poisoned', m.venom],
    ['🥶', 'Frostbite', m.blizzard],
    ['🌵', 'Ability chance halved (Thorns)', m.thorned],
    ['🍖', 'Eating: extra damage', m.eatUntil > g.round ? m.eatUntil - g.round : 0],
  ].filter(([, , left]) => left > 0);
  // These last until something ends them, so they have no number
  if (m.pouncedBy !== null) icons.push(['🐾', 'Held', '']);
  if (m.flying) icons.push(['🪶', 'Flying', '']);
  if (m.homeTeam && m.homeTeam !== t) icons.push(['🤝', 'Recruited from the other team', '']);
  // A ghost still fights, so it keeps its other effect icons too
  if (m.ghost) icons.unshift(['👻', 'Ghost', '']);
  return icons;
}

// Brings the stage up to date with the teams. Called on every redraw.
export function renderStage(g, box) {
  if (!rows) {
    box.innerHTML = `<div class="teams"><div class="row b"></div><div class="row r"></div></div>
      <p class="stage-empty">Add creatures to see them line up here.</p>`;
    rows = {blue: box.querySelector('.row.b'), red: box.querySelector('.row.r')};
  }
  const seen = new Set();
  for (const t of ['blue', 'red']) {
    const front = alive(g, t)[0];
    const els = g.teams[t].map(m => {
      seen.add(m.id);
      let el = units.get(m.id);
      if (!el) { el = makeUnit(m); units.set(m.id, el); }
      const sprite = el.querySelector('.spr > img');
      const look = duelLook(m);
      if (sprite.dataset.name !== m.name || sprite.dataset.team !== t || sprite.className !== look) {
        sprite.className = look;
        sprite.src = teamSpriteUrl(m.name, t, look);
        sprite.dataset.team = t;
        sprite.dataset.name = m.name;
      }
      el.style.setProperty('--rc', rarityColor(byName(m.name).rarity));
      el.querySelector('.un').textContent = label(g, t, m);
      const pct = m.hp / m.max * 100, bar = el.querySelector('.hp span');
      bar.style.width = pct + '%';
      bar.className = pct < 25 ? 'crit' : pct < 50 ? 'low' : '';
      const up = m.hp > 0;
      el.classList.toggle('dead', !up);
      el.classList.toggle('ghost', !!m.ghost);
      el.classList.toggle('front', up && m === front && g.round > 0);
      el.classList.toggle('flying', up && m.flying);
      el.classList.toggle('in-shadow', up && g.round > 0 && m.shadowUntil >= g.round);
      el.classList.toggle('burning', up && m.burn > 0);
      el.classList.toggle('frozen', up && m.freeze > 0);
      el.classList.toggle('dazed', up && (m.stun > 0 || m.pouncedBy !== null));
      const icons = effectIcons(g, t, m).map(([icon, name, left]) => `<span title="${name}${left ? ', ' + left + ' left' : ''}">${icon}${left ? '<b>' + left + '</b>' : ''}</span>`).join('');
      const fxi = el.querySelector('.fxi');
      if (fxi.innerHTML !== icons) fxi.innerHTML = icons; // only redraw when something changed
      el.dataset.id = m.id;
      return el;
    });
    // only touch the page if the lineup changed, so running animations aren't cut off
    const current = [...rows[t].children];
    if (current.length !== els.length || current.some((el, i) => el !== els[i])) rows[t].replaceChildren(...els);
  }
  for (const id of units.keys()) if (!seen.has(id)) units.delete(id);
  box.classList.toggle('empty', !g.teams.blue.length && !g.teams.red.length);
}

function float(el, text, cls = '') {
  const d = document.createElement('span');
  d.className = 'dmg ' + cls;
  d.textContent = text;
  el.append(d);
  setTimeout(() => d.remove(), 950);
}
function flash(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the animation
  el.classList.add(cls);
}

// Plays this round's events (attacks, damage, defeats) one after another
export function animateRound(g, roundMs) {
  const events = g.events;
  if (!events.length) return;
  const step = reduced ? 0 : Math.min(260, (roundMs * 0.8) / events.length);
  events.forEach((e, i) => setTimeout(() => {
    if (e.type === 'attack') {
      const attacker = units.get(e.id), target = units.get(e.target);
      if (attacker) flash(attacker, e.t === 'blue' ? 'lunge-b' : 'lunge-r');
      if (target) {
        if (e.miss) float(target, 'Miss', 'miss');
        else { flash(target, 'hit'); float(target, '-' + e.dealt, e.special ? 'big' : ''); }
      }
      if (e.miss) sfx.miss(); else sfx.hit(e.dealt, e.special);
    } else if (e.type === 'heal') {
      const el = units.get(e.id);
      if (el) float(el, '+' + e.amount, 'heal');
    } else if (e.type === 'tick') {
      const el = units.get(e.id);
      if (el) { flash(el, 'hit'); float(el, '-' + e.dealt, e.kind); }
      if (e.kind !== 'coal') sfx.tick(e.kind);
    } else if (e.type === 'rebirth') {
      const el = units.get(e.id);
      if (el) float(el, 'Reborn!', 'burn');
      sfx.rebirth();
    } else if (e.type === 'defeat') {
      sfx.defeat();
    } else if (e.type === 'effect') {
      sfx.effect(e.kind);
    }
  }, i * step));
}
