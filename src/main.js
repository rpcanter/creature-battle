// ===== SCREEN AND BUTTONS =====
// Shows the game on the page and reacts to clicks. The fight rules are in battle.js.
import './style.css';
import {PERKS, PERK_SLOTS, GHOST_HP} from './config.js';
import {attackDamage, syncPerks, petName} from './battle.js';
import {buyPerk, canRetryWave, lossAdvice, nextTip} from './campaign.js';
import {adminAmount, bestWave, spawnPet, switchMatch} from './campaign.js';
import {
  ALL_RARITIES, RARITIES, CLASSES, ROUND_MS, POUNCE_CHANCE, BLIND_MISS_CHANCE, THORNS_ROUNDS, DRAGON_EVOLUTIONS,
  FIRE_CREATURES, BLIZZARD_IMMUNE, HOLDS, EFFECTS, WAVE_SPINS, TEAM_LIMIT, PET_BOOST,
  UPGRADE_COST, MAX_PET_LEVEL, ELIMINATION_COINS, LOSS_COINS, ABILITY_PET_LEVEL, EVOLVE_PET_LEVEL,
} from './config.js';
import {rosterByRarity, campaignRoster, classesFor, ROSTER, rosterProblems, byName, wheelRoster, rarityColor} from './roster.js';
import {
  TN, restoreLineups, createGame, newMember, evolvedName, boosted, battleState, resetFight, nextRound,
  alive, label, tag, abilitiesUnlocked, thornsDamage,
} from './battle.js';
import {draftRed, loadSave, writeSave, equipPet, unequipPet, sellPet, undoSale, saleValue, makeLoaner} from './campaign.js';
import {withoutRun, collectSpins, waveInfo} from './campaign.js';
import {startTally, tallyRound, battleResult} from './battle-result.js';
import {drawWheel, odds, spinTo, reduced} from './wheels.js';
import {robotLevelCap, findTier} from './campaign.js';
import {teamSpriteUrl, duelLook} from './sprites.js';
import {renderStage, animateRound} from './stage.js';
import {creatureAbilities, abilityChips} from './ability-text.js';
import {createLog} from './battle-log.js';
import * as sfx from './sound.js';
import codes from './data/codes.json';
import {available, codeHash, grantPets, redeem} from './codes.js';
import {showTitle} from './title.js';
import {esc, percent, stat, pick, randomItem, total} from './util.js';

const $ = id => document.getElementById(id);
const oops = window.oops;
// The battle log (battle-log.js, shared with Play a friend)
const log = createLog($('log'), $('logFilter'));

// ----- State -----
const g = createGame('cpu'); // the fight: teams, round, effects
g.log = (html, cls) => log(html, cls || 'hit'); // battle lines without a style are plain hits
g.onDefeat = payBounty;
const saved = loadSave();
const rewardKey = 'creatureBattle.unlocks.v1';
let owned = {admin: false, pets: []};
try {
  const previous = JSON.parse(localStorage.getItem(rewardKey));
  if (Array.isArray(previous?.pets)) owned = {admin: previous.admin === true, pets: previous.pets};
} catch { /* The redeem form reports blocked storage. */ }
const unlocked = pet => available(pet, owned);
// Preserve existing Admin saves in the save list while the unlock is missing.
if (saved.active?.run.testing && !owned.admin) switchMatch(saved);
const S = {
  timer: null, spinning: false, filter: 'All',
  level: 1, spinsLeft: 0, best: saved.best, history: saved.history,
  run: null, outcome: '', choosingLives: true, reserve: [],
};

const locked = () => g.round > 0;
const canEdit = () => !locked() && g.mode === 'free'; // picking and removing creatures by hand
const canManage = () => g.mode === 'cpu' && S.run && !S.choosingLives && !locked() && !g.over && !S.spinning;
const canAdmin = () => owned.admin && canManage() && S.run.testing;
const canReorder = t => !locked() && !S.spinning && (g.mode === 'free' || (t === 'blue' && canManage())) && g.teams[t].length > 1;
const canUpgrade = m => canManage() && !m.loaner &&
  m.petLevel < MAX_PET_LEVEL && S.run.coins >= UPGRADE_COST[m.petLevel + 1];
const ownedPets = () => [...g.teams.blue, ...S.reserve];
const livesLabel = lives => lives === 'one' ? 'One life' : 'Infinite lives';
const finishedRun = () => S.run?.lives === 'one' && S.outcome === 'loss';
// A creature's picture in its rarity frame
const portrait = (name, rarity, member) =>
  `<div class="fr ${rarity.toLowerCase()}" style="--c:${rarityColor(rarity)}"><div class="in"><img class="${duelLook(member)}" src="${teamSpriteUrl(name, null, duelLook(member))}" alt=""></div></div>`;
function abilityUnlockNote(member, creature) {
  if (g.mode !== 'cpu') return '';
  const count = creatureAbilities(creature).length;
  if (!count) return '';
  if (creature.ranged && !abilitiesUnlocked(g, member)) {
    return count === 1 ? 'Ranged unlocked' : `Ranged unlocked · Other abilities unlock at level ${ABILITY_PET_LEVEL}`;
  }
  return abilitiesUnlocked(g, member) ? 'Abilities unlocked' : `Abilities unlock at pet level ${ABILITY_PET_LEVEL}`;
}

// ===== TEAMS =====
function addCreature(t, name) {
  if (locked() || !unlocked(byName(name))) return;
  g.teams[t].push(newMember(g, name));
  render();
}
function removeCreature(t, id) {
  if (canAdmin() && t === 'blue') unequipPet(g.teams.blue, S.reserve, id);
  else if (canEdit() || canAdmin()) g.teams[t] = g.teams[t].filter(m => m.id !== id);
  else return;
  render();
}
function moveCreature(t, id, index) {
  if (!canReorder(t)) return false;
  const team = g.teams[t], from = team.findIndex(m => m.id === id);
  if (from < 0 || from === index || index < 0 || index >= team.length) return false;
  const [member] = team.splice(from, 1);
  team.splice(index, 0, member);
  renderTeam(t);
  renderInventory();
  renderStage(g, $('stage'));
  renderInfo();
  saveCampaign();
  return true;
}

function loanerIfNeeded() {
  if (S.spinsLeft || g.teams.blue.length || S.reserve.length) return null;
  return makeLoaner(g);
}

function lendStarter() {
  const member = loanerIfNeeded();
  if (!member) return;
  g.teams.blue.push(member);
  log(`Blue borrowed a ${esc(member.name)} for this wave because it has no pets or spins left.`, 'win');
}

function sellOwnedPet(id) {
  if (!canManage()) return;
  const sale = sellPet(g.teams.blue, S.reserve, id, S.run);
  if (!sale) return;
  const {member, coins} = sale;
  const text = `Sold ${petName(g, member)} for ${coins} coin${coins === 1 ? '' : 's'}.`;
  log(esc(text), 'win');
  lendStarter();
  offerUndo(sale, text);
  render();
}

// ----- Undo a sale -----
// Selling happens at once, so a wrong tap can be taken back for a few seconds.
// (Kept here, not in config.js: a change there redeploys the friend match server.)
const UNDO_SECONDS = 10;
let lastSale = null, undoTimer = null;
function offerUndo(sale, text) {
  lastSale = {...sale, run: S.run, level: S.level};
  $('undoText').textContent = text;
  clearTimeout(undoTimer);
  undoTimer = setTimeout(() => { lastSale = null; showUndo(); }, UNDO_SECONDS * 1000);
}
// The offer ends when a battle or spin starts, in another match or wave, or when the coins are spent
function showUndo() {
  if (lastSale && (!canManage() || lastSale.run !== S.run || lastSale.level !== S.level || S.run.coins < lastSale.coins)) lastSale = null;
  $('undoSale').hidden = !lastSale;
}
$('undoButton').onclick = () => {
  showUndo();
  if (!lastSale || !undoSale(g.teams.blue, S.reserve, S.run, lastSale)) return;
  log(`${esc(petName(g, lastSale.member))} is back. The sale was undone.`, 'win');
  lastSale = null;
  render();
};

function upgradePet(id) {
  const member = ownedPets().find(m => m.id === id);
  if (!member || !canUpgrade(member)) return;
  const next = member.petLevel + 1;
  S.run.coins -= UPGRADE_COST[next];
  member.petLevel = next;
  const previous = member.name;
  member.name = evolvedName(member.name, next);
  member.max = member.hp = boosted(byName(member.name).hp, next);
  log(`${esc(petName(g, member))} reached pet level ${next}!`, 'win');
  if (previous !== member.name) log(`${esc(previous)} evolved into ${esc(member.name)}!`, 'win');
  render();
}

const inShadow = m => g.round > 0 && m.hp > 0 && m.shadowUntil >= g.round;

// What is happening to a creature right now: effects and ready/used abilities.
// Shown on its team row and on its info card.
function statusChips(t, m) {
  const c = byName(m.name);
  const fx = Object.entries(EFFECTS).filter(([effect]) => m[effect] > 0)
    .map(([effect, {name, style}]) => `<span class="chip ${style}">${name} ${m[effect]} left</span>`);
  if (m.homeTeam && m.homeTeam !== t) fx.push('<span class="chip ab">Friendly</span>');
  if (m.ghost) fx.push('<span class="chip ab">Ghost · 2× HP · 10% dodge</span>');
  if (c.backFromTheDead && abilitiesUnlocked(g, m) && m.hp > 0) {
    const wait = (m.cooldowns.backFromTheDead ?? 0) - g.round - 1;
    fx.push(`<span class="chip ab">Back from the Dead · ${wait > 0 ? wait + ' rounds left' : 'ready'}</span>`);
  }
  if (inShadow(m)) fx.push(`<span class="chip ab">Shadow Slash · ${m.shadowUntil - g.round + 1} left</span>`);
  if (m.flying) fx.push('<span class="chip ab">Flight</span>');
  if (m.eatUntil > g.round) fx.push(`<span class="chip ab">Eat ×${c.eat?.multiplier} · ${m.eatUntil - g.round} left</span>`);
  if (c.tooCute && abilitiesUnlocked(g, m)) fx.push(`<span class="chip ab">Too Cute · ${m.cuteUsed ? 'used' : 'ready'}</span>`);
  if (m.pouncedBy !== null) fx.push(`<span class="chip ab">Held by ${HOLDS[m.holdKind]}</span>`);
  if (m.duelWith !== null) fx.push(`<span class="chip ab">${m.possessed ? (m.duelCause === 'infection' ? 'Infected' : 'Possessed') : 'Dueling ally'}</span>`);
  if (c.ranged) fx.push(`<span class="chip ab">Ranged · ${percent(c.ranged)} from second</span>`);
  if (abilitiesUnlocked(g, m) && c.thorns) fx.push(`<span class="chip ab">Thorns ${thornsDamage(m)}</span>`);
  if (abilitiesUnlocked(g, m) && c.raiseDead) fx.push(`<span class="chip ab">Raise the Dead ${m.raisedThisWave ? 'used' : 'ready'}</span>`);
  if (abilitiesUnlocked(g, m) && c.rebirth) fx.push(`<span class="chip ab">Rebirth ${m.rebirthUsed ? 'used' : 'ready'}</span>`);
  return fx;
}

function renderTeam(t) {
  const list = g.teams[t];
  const cur = stat(list.reduce((s, m) => s + m.hp, 0)), max = stat(list.reduce((s, m) => s + m.max, 0));
  const front = alive(g, t)[0];
  const reorder = canReorder(t);
  const rows = list.map((m, index) => {
    const c = byName(m.name);
    const name = esc(label(g, t, m));
    const fx = statusChips(t, m);
    const unlockNote = abilityUnlockNote(m, c);
    const cls = ['mem', m.ghost ? 'ghost' : '', inShadow(m) ? 'in-shadow' : '', m === front && g.round > 0 ? 'front' : '', m.hp <= 0 ? 'dead' : '', g.hits.has(m.id) ? 'hit' : ''].join(' ');
    return `<li class="${cls}" style="--rc:${rarityColor(c.rarity)}" ${reorder ? `draggable="true" data-order-team="${t}" data-order-id="${m.id}"` : ''}>
      <button type="button" class="info-btn" data-info="${m.id}" aria-label="What ${name} does">${portrait(m.name, c.rarity, m)}</button>
      <div><div class="nm">${name}${m.hp <= 0 ? ' (defeated)' : ''}</div>
        <div class="sub">${g.mode === 'cpu' && m.nickname ? esc(m.name) + ' · ' : ''}${c.rarity}${g.mode === 'cpu' ? ` · Pet level ${m.petLevel}` : ''} · ${m.hp}/${m.max} HP · ${attackDamage(g, m)} damage</div>
        ${unlockNote ? `<div class="sub">${unlockNote}</div>` : ''}
        <div class="bar"><span style="width:${m.hp / m.max * 100}%"></span></div>
        ${fx.length ? `<div class="fx">${fx.join('')}</div>` : ''}
        ${g.mode === 'cpu' && t === 'blue' && !locked() && !m.loaner && m.petLevel < MAX_PET_LEVEL ? `<button class="upgrade" data-upgrade="${m.id}" ${canUpgrade(m) ? '' : 'disabled'} aria-label="Upgrade ${name} to pet level ${m.petLevel + 1} for ${UPGRADE_COST[m.petLevel + 1]} coins">Upgrade · ${UPGRADE_COST[m.petLevel + 1]} coins</button>` : ''}
      </div>
      <div class="member-actions">
        ${reorder ? `<button class="move-member" data-move="-1" ${index === 0 ? 'disabled' : ''} aria-label="Move ${name} up">↑</button>
        <button class="move-member" data-move="1" ${index === list.length - 1 ? 'disabled' : ''} aria-label="Move ${name} down">↓</button>` : ''}
        ${canEdit() || canAdmin() ? `<button class="x" data-rm="${t}:${m.id}" aria-label="Remove ${name}">×</button>` : ''}
      </div>
    </li>`;
  }).join('');
  $('team-' + t).innerHTML = `
    <div class="thead"><h2>${TN[t]} Team${g.mode === 'cpu' ? (t === 'blue' ? ' (you)' : ' (computer)') : ''}</h2><button data-clear="${t}" ${!(canEdit() || canAdmin()) || !list.length ? 'disabled' : ''}>Clear</button></div>
    <div class="bar tbar"><span style="width:${max ? cur / max * 100 : 0}%"></span></div>
    <div class="thp">Team HP <b>${cur} / ${max}</b> · ${alive(g, t).length} of ${list.length} standing</div>
    ${reorder ? '<p class="order-note">Drag creatures or use the arrows to set attack order.</p>' : ''}
    ${list.length ? '<p class="order-note">Tap a picture to see what a creature does.</p>' : ''}
    ${list.length ? `<ul>${rows}</ul>` : `<p class="empty">${g.mode === 'cpu' ? 'No creatures yet. Use your spins to build your team.' : 'No creatures yet. Add some from the list below or spin the wheels.'}</p>`}`;
}

function openPetName(id) {
  const pet = ownedPets().find(m => m.id === id);
  if (!canManage() || !pet || pet.loaner) return;
  const dialog = $('petNameDialog');
  const input = $('petNickname');
  $('petNameTitle').textContent = 'Name your ' + pet.name;
  input.value = pet.nickname || '';
  $('petNameForm').onsubmit = event => {
    event.preventDefault();
    dialog.close();
    if (!canManage() || !ownedPets().includes(pet)) return;
    pet.nickname = input.value.trim();
    render();
  };
  dialog.showModal();
  input.select();
}

$('cancelPetName').onclick = () => $('petNameDialog').close();

function renderInventory() {
  panelAvailable.inventory = g.mode === 'cpu' && !!S.run;
  if (!panelAvailable.inventory) return;
  const pets = ownedPets(), equipped = new Set(g.teams.blue.map(m => m.id));
  const lastPet = pets.filter(m => !m.loaner).length < 2;
  const disabled = canManage() ? '' : 'disabled';
  const full = g.teams.blue.length >= TEAM_LIMIT;
  const swapOptions = g.teams.blue.map(m => `<option value="${m.id}">${esc(label(g, 'blue', m))} (Lv ${m.petLevel})</option>`).join('');
  $('inventoryTitle').textContent = `Pet inventory · ${g.teams.blue.length}/${TEAM_LIMIT} equipped · ${S.reserve.length} in reserve`;
  // (the panel itself opens and closes with its button in the panel bar)
  $('inventoryNote').textContent = !pets.length ? 'Spin to add pets to your inventory.'
    : canManage() ? lastPet ? 'You need at least two pets to sell one.' : 'Equip, swap, or sell pets before starting the wave.' : 'Lineup changes reopen between waves.';
  $('inventoryList').innerHTML = pets.map(m => {
    const name = esc(petName(g, m)), c = byName(m.name), active = equipped.has(m.id), coins = saleValue(m);
    const action = active ? `<button data-unequip="${m.id}" ${disabled} aria-label="Unequip ${name}">Unequip</button>`
      : full ? `<select data-swap="${m.id}" ${disabled} aria-label="Swap ${name} into the lineup"><option value="">Swap with…</option>${swapOptions}</select>`
      : `<button data-equip="${m.id}" ${disabled} aria-label="Equip ${name}">Equip</button>`;
    const price = `${coins} coin${coins === 1 ? '' : 's'}`;
    const sale = m.loaner ? '' : `<button data-sell="${m.id}" ${lastPet ? "disabled" : disabled} aria-label="Sell ${name} for ${price}">Sell · ${price}</button>`;
    const upgrade = active || m.loaner || m.petLevel === MAX_PET_LEVEL ? '' :
      `<button class="upgrade" data-upgrade="${m.id}" ${canUpgrade(m) ? '' : 'disabled'} aria-label="Upgrade ${name}">Upgrade · ${UPGRADE_COST[m.petLevel + 1]}</button>`;
    const unlockNote = abilityUnlockNote(m, c);
    return `<li class="inventory-pet" style="--rc:${rarityColor(c.rarity)}">
      <button type="button" class="info-btn" data-info="${m.id}" aria-label="What ${name} does">${portrait(m.name, c.rarity)}</button>
      <div><b>${name}</b>
      <small>${m.nickname ? esc(m.name) + ' · ' : ''}${c.rarity} · Lv ${m.petLevel} · ${active ? 'Equipped' : 'Reserve'}${m.loaner ? ' · Loaner' : ''}</small>
      ${unlockNote ? `<small>${unlockNote}</small>` : ''}</div>
      <div class="inventory-actions">${action}${m.loaner ? '' : `<button data-rename="${m.id}" ${disabled}>${m.nickname ? 'Rename' : 'Name'}</button>`}${sale}${upgrade}</div></li>`;
  }).join('');
}

function renderPerks() {
  const run = S.run;
  panelAvailable.perkShop = !!run && !S.choosingLives;
  $('activePerks').innerHTML = '';
  if (!panelAvailable.perkShop) return;
  const slots = run.slots ?? 1;
  const perks = run.perks ?? [];
  $('perkTab').textContent = 'Perks · ' + perks.length + '/' + slots;
  $('activePerks').innerHTML = perks.map(p =>
    '<span>' + PERKS[p.kind].name + ' · ' + p.left + (p.left === 1 ? ' wave' : ' waves') + '</span>'
  ).join('');
  const offer = (kind, title, description, cost) => {
    const full = kind !== 'slot' && perks.length >= slots;
    const disabled = full || !canManage() || run.coins < cost;
    return `<article><strong>${title}</strong><div>${description}</div>
      <button data-perk="${kind}" ${disabled ? 'disabled' : ''}>${full ? 'Slots full' : 'Buy · ' + cost + ' coins'}</button></article>`;
  };
  const cards = Object.entries(PERKS).map(([kind, perk]) => {
    const effect = perk.attack ? '+' + percent(perk.attack) + ' attack damage'
      : perk.defence ? '+' + percent(perk.defence) + ' HP and ' + percent(perk.defence) + ' resistance'
      : '+' + perk.healing + ' HP/s per living pet';
    return offer(kind, perk.name, effect + ' · ' + perk.waves + ' waves', perk.cost);
  });
  if (slots < PERK_SLOTS.length) {
    cards.push(offer('slot', 'Slot ' + (slots + 1), 'Lasts for this entire match', PERK_SLOTS[slots]));
  }
  $('perkOffers').innerHTML = cards.join('');
}

$('perkOffers').onclick = event => {
  const button = event.target.closest('button[data-perk]');
  if (!button || !canManage() || !buyPerk(S.run, button.dataset.perk)) return;
  render();
};

// ===== TIPS FOR NEW PLAYERS =====
// One short tip at a time, next to the buttons, at the moment it is useful.
// (Players who saw the old How to play pop-up have this key too, so they get no tips.)
const INTRO_KEY = 'creatureBattle.seenIntro';
let coaching = false;
try { coaching = localStorage.getItem(INTRO_KEY) !== 'yes'; } catch { /* no storage: no tips, or they'd return every visit */ }
const TIPS = {
  spin: `Press <b>Spin all</b> to get your first creatures. You get ${WAVE_SPINS} spins every wave.`,
  order: 'Only the <b>front</b> creature fights. Put a strong one first with the arrows in your team. Then press <b>Start</b>.',
  watch: `Your creatures are <b>Blue</b> and fight by themselves. Every Red creature you defeat earns ${ELIMINATION_COINS} coins.`,
  newSpins: `${WAVE_SPINS} new spins! Up to ${TEAM_LIMIT} creatures can fight, so make your team bigger.`,
  upgrade: `You have enough coins to <b>upgrade</b> a creature in your team. At level ${ABILITY_PET_LEVEL} its special abilities switch on.`,
};
function stopTips() {
  coaching = false;
  try { localStorage.setItem(INTRO_KEY, 'yes'); } catch { /* not saved */ }
}
function showTip() {
  const active = coaching && g.mode === 'cpu' && S.run && !S.choosingLives;
  const tip = active ? nextTip({
    wave: S.level, round: g.round, over: g.over, spins: S.spinsLeft, canUpgrade: g.teams.blue.some(canUpgrade),
  }) : '';
  if (tip === 'done') stopTips();
  const text = TIPS[tip] ?? '';
  $('coach').hidden = !text;
  $('lockNote').hidden = !!text; // it says nearly the same
  document.body.dataset.tip = text ? tip : '';
  // Only change the text when it is a new tip, so screen readers read it once
  if ($('coachText').innerHTML !== text) $('coachText').innerHTML = text;
}
$('coachStop').onclick = () => { stopTips(); render(); };

// What the player is doing now. The action bar on phones (style.css) shows
// only the buttons that fit this moment.
function phase() {
  if (g.mode === 'cpu' && (!S.run || S.choosingLives)) return 'setup';
  if (g.over) return 'over';
  if (S.timer) return 'fighting';
  return g.round > 0 ? 'paused' : 'prep';
}

// Before a battle one button is gold: first Spin, then Start when the spins are used
const spinFirst = () => canManage() && S.spinsLeft > 0;

function render() {
  document.body.dataset.phase = phase();
  document.body.classList.toggle('spin-first', !!spinFirst());
  $('testing').disabled = !owned.admin;
  $('adminHint').textContent = owned.admin ? '· spawn pets, set waves and add coins' : '· unlock with More → Redeem code';
  if (canManage()) grantPets(S.run, ROSTER, owned, name => S.reserve.push(newMember(g, name)));
  if (S.run) syncPerks(g, S.run.perks);
  showUndo();
  showTip();
  renderPerks();
  renderTeam('blue'); renderTeam('red');
  renderInventory();
  renderStage(g, $('stage'));
  renderInfo(); // keep an open info card current during a battle
  g.hits.clear();
  renderBulkPicker();
  $('roundLbl').textContent = 'Round ' + g.round;
  const cpu = g.mode === 'cpu';
  const ready = g.teams.blue.length && g.teams.red.length && (!cpu || (S.run && !S.choosingLives));
  // no battling while the wheels are spinning, or the spun creature would be lost
  $('start').disabled = !ready || g.over || !!S.timer || S.spinning;
  $('pause').disabled = !S.timer;
  $('next').disabled = !ready || g.over || !!S.timer || S.spinning;
  $('skip').disabled = !ready || g.over || S.spinning;
  $('reset').hidden = cpu;
  $('reset').disabled = g.round === 0 && !S.timer;
  $('spinB').disabled = S.spinning || locked();
  $('spinR').disabled = S.spinning || locked();
  $('spinB').hidden = $('spinR').hidden = cpu; // You vs Computer uses the Spin (n left) button
  const admin = canAdmin();
  const redFull = g.teams.red.length >= TEAM_LIMIT;
  $('adminPicker').hidden = !admin;
  $('spawnRed').disabled = redFull;
  $('spawnRed').textContent = redFull ? 'Red team full' : 'Spawn for Red';
  $('guideHint').textContent = admin || !cpu ? 'Add creatures to Blue or Red' : `All ${ROSTER.filter(unlocked).length} creatures and their abilities`;
  if (admin) {
    $('pickerCount').textContent = `Blue ${g.teams.blue.length}/${TEAM_LIMIT} · Red ${g.teams.red.length}/${TEAM_LIMIT}`;
    $('resR').innerHTML = "<b>Computer's team</b><span class=\"msg\">" + esc(g.teams.red.map(m => m.name).join(', ') || 'Empty') + '</span>';
    for (const b of $('adminPicker').querySelectorAll('[data-clear]')) b.disabled = !g.teams[b.dataset.clear].length;
  }
  for (const b of document.querySelectorAll('.card .add button')) {
    b.disabled = !canEdit() && (!admin || (redFull && b.dataset.add.startsWith('red:')));
  }

  $('mFree').setAttribute('aria-pressed', !cpu);
  $('mCpu').setAttribute('aria-pressed', cpu);
  $('mFree').disabled = $('mCpu').disabled = !!S.timer || S.spinning;
  $('runSetup').hidden = !cpu || !S.choosingLives;
  $('spawnPanel').hidden = !admin;
  $('cancelRun').hidden = !S.run;
  panelAvailable.autoSell = !!canManage();
  if (canManage()) renderAutoSell();
  panelAvailable.runHistory = panelAvailable.upgradeRules = cpu;
  showPanels();
  showSpinButtons();
  $('newRun').hidden = !cpu || !S.run || S.choosingLives || finishedRun();
  for (const button of $('historyList').querySelectorAll('button')) button.disabled = !!S.timer || S.spinning;
  $('newRun').disabled = !!S.timer || S.spinning;
  $('cpuSpin').hidden = !cpu || S.choosingLives || locked() || S.spinsLeft <= 0;
  $('spinAll').hidden = !canManage() || S.spinsLeft < 2;
  $('spinAll').textContent = 'Spin all (' + S.spinsLeft + ')';
  $('cpuSpin').disabled = S.spinning;
  $('cpuSpin').textContent = `Spin (${S.spinsLeft} left)`;
  $('barSpin').hidden = $('cpuSpin').hidden || g.over;
  $('barSpin').disabled = S.spinning;
  $('barSpin').textContent = $('spinAll').hidden ? $('cpuSpin').textContent : $('spinAll').textContent;
  $('cpuRetry').hidden = S.choosingLives || !canRetryWave(g, S.run);
  $('cpuNext').hidden = !(cpu && g.over && !S.choosingLives);
  if (cpu && g.over) showCpuResult();
  showResult();
  showLossHelp();
  // The three numbers you check every wave are big; the rest is a small line under them
  $('cpuStat').innerHTML = !cpu ? 'Build both teams yourself and watch them fight.'
    : S.run ? `<span class="stats"><span class="stat">Wave <b>${S.level}</b></span><span class="stat">Coins <b>${S.run.coins}</b></span><span class="stat">Spins <b>${S.spinsLeft}</b></span></span>
      <span class="stat-sub">${esc(S.run.name || "Match 1")}${S.run.testing ? " (Admin)" : ""} · ${livesLabel(S.run.lives)} · Best wave cleared: ${S.best || 'none yet'}</span>`
    : 'Choose a lives mode to start.';

  $('lockNote').textContent =
    !cpu ? (locked()
      ? 'Teams are locked during a battle. Press Reset Battle to change them.'
      : 'Add creatures to both teams, then press Start. Creatures can use their abilities right away in Free battle.')
    : !S.run || S.choosingLives ? 'Choose One life or Infinite lives to start.'
    : finishedRun() ? 'This run ended. Its progress is in Game history.'
    : g.over ? 'Review the result and continue when you’re ready.'
    : locked() ? `Battle on! Each Red elimination earns ${ELIMINATION_COINS} coins.`
    : admin && !g.teams.red.length ? 'Spawn a Red opponent with Admin tools or the Creatures list below.'
    : !g.teams.red.length ? 'No creatures are assigned to Red’s rarity range for this wave.'
    : !g.teams.blue.length ? 'Spin or equip a pet from your inventory before starting.'
    : `Set your lineup, use any remaining spins, then press Start. Ranged works from level 0. Other abilities unlock at pet level ${ABILITY_PET_LEVEL}.`;
  saveCampaign();
}

// ===== CREATURE INFO CARD =====
// Tapping a creature's picture (team list or stage) opens its card. The card
// redraws with the page, so HP and effects stay current during a battle.
let infoId = null;
function findMember(id) {
  for (const t of ['blue', 'red']) {
    const m = g.teams[t].find(x => x.id === id);
    if (m) return [t, m];
  }
  const m = S.reserve.find(x => x.id === id);
  return m ? ['blue', m] : [];
}
function renderInfo() {
  if (infoId === null || !$('infoDialog').open) return;
  const [t, m] = findMember(infoId);
  if (!m) { $('infoDialog').close(); return; }
  const c = byName(m.name);
  const cpu = g.mode === 'cpu';
  const fx = statusChips(t, m);
  const unlockNote = abilityUnlockNote(m, c);
  $('infoBody').classList.toggle('ghost', !!m.ghost);
  $('infoBody').classList.toggle('in-shadow', inShadow(m));
  $('infoBody').innerHTML = `
    <div class="info-top">
      ${portrait(m.name, c.rarity, m)}
      <div>
        <h2 id="infoTitle">${esc(label(g, t, m))}</h2>
        <div class="sub">${cpu && m.nickname ? esc(m.name) + ' · ' : ''}${c.rarity} · ${c.cls ? 'Class ' + c.cls : 'No class yet'}${cpu ? ' · Pet level ' + m.petLevel : ''} · ${TN[t]} Team</div>
        <div class="info-stats"><span><b>${m.hp}/${m.max}</b> HP</span><span><b>${attackDamage(g, m)}</b> damage</span></div>
      </div>
    </div>
    <h3>Abilities</h3>
    ${unlockNote ? `<p class="note">${unlockNote}</p>` : ''}
    <div class="info-list">${abilityChips(c) || '<p class="note">No special abilities. It just attacks.</p>'}</div>
    <h3>Right now</h3>
    <div class="info-list">${m.hp <= 0 && !m.ghost ? '<p class="note">Defeated.</p>' : fx.length ? fx.join('') : '<p class="note">No effects.</p>'}</div>`;
}
function openInfo(id) {
  infoId = id;
  $('infoDialog').showModal();
  renderInfo();
}
$('infoClose').onclick = () => $('infoDialog').close();
// tap outside the card to close it
$('infoDialog').addEventListener('click', e => { if (e.target === $('infoDialog')) $('infoDialog').close(); });
$('stage').addEventListener('click', e => {
  const unit = e.target.closest('.u[data-id]');
  if (unit) openInfo(Number(unit.dataset.id));
});


// ===== BATTLE SPEED =====
// 1× is the normal round (ROUND_MS, 1.5 seconds). 2× and 4× only shorten
// the wait between rounds; the rules and the fight stay the same.
const SPEED_KEY = 'creatureBattle.speed', SPEEDS = [1, 2, 4];
let speed = 1;
try { speed = SPEEDS.includes(Number(localStorage.getItem(SPEED_KEY))) ? Number(localStorage.getItem(SPEED_KEY)) : 1; } catch { /* storage blocked */ }
const roundMs = () => ROUND_MS / speed;
function showSpeed() {
  for (const button of document.querySelectorAll('[data-speed]')) button.setAttribute('aria-pressed', String(Number(button.dataset.speed) === speed));
}
document.querySelectorAll('[data-speed]').forEach(button => button.addEventListener('click', () => {
  speed = Number(button.dataset.speed);
  try { localStorage.setItem(SPEED_KEY, String(speed)); } catch { /* not saved */ }
  showSpeed();
  // a running battle switches speed straight away
  if (S.timer) { clearInterval(S.timer); S.timer = setInterval(playRound, roundMs()); }
}));
showSpeed();

// Plays every remaining round at once, without animation
function skipBattle() {
  if ($('skip').disabled) return;
  if (g.round === 0) log('The battle begins!', 'win');
  stop();
  for (let i = 0; !g.over && i < 10000; i++) fightRound();
  if (g.over) finishBattle();
  else log('No winner after 10,000 rounds. Press Start to keep going.');
  render();
  focusBattle();
}
$('skip').onclick = skipBattle;

// ===== BATTLE =====
// One round of the fight, counted for the result screen
function fightRound() {
  const run = g.mode === 'cpu' ? S.run : null;
  if (run && g.round === 0) startTally(run);
  nextRound(g);
  tallyRound(g, run);
}
function playRound() {
  fightRound();
  if (g.over) finishBattle();
  render();
  animateRound(g, roundMs());
  if (g.over) uncoverStage();
}

function finishBattle() {
  stop();
  const ban = $('banner');
  if (g.result === 'draw') { ban.textContent = "It's a draw!"; ban.className = 'banner on'; }
  else { ban.textContent = TN[g.result] + ' Team wins!'; ban.className = 'banner on ' + g.result; }
  // the result jingle waits until this round's hits have been played
  const delay = reduced ? 0.2 : Math.min(roundMs() * 0.8, g.events.length * 260) / 1000 + 0.2;
  if (g.result === 'draw') sfx.draw(delay);
  else if (g.mode === 'cpu' && g.result === 'red') sfx.lose(delay);
  else sfx.win(delay);
  if (g.mode === 'cpu') cpuResult();
}

function start() {
  if (S.timer || g.over || S.spinning || !g.teams.blue.length || !g.teams.red.length) return;
  if (g.mode === 'cpu' && (!S.run || S.choosingLives)) return;
  if (g.round === 0) log('The battle begins!', 'win');
  S.timer = setInterval(playRound, roundMs());
  playRound(); // this redraws the page, so no extra render() here (it would cancel the hit shake)
}
function stop() { clearInterval(S.timer); S.timer = null; }
function pause() { stop(); render(); }
function resetBattle(msg = 'Battle reset. Teams are unlocked.') {
  stop();
  resetFight(g);
  S.outcome = '';
  $('banner').className = 'banner';
  $('log').innerHTML = '';
  log(msg);
}

// ===== YOU VS COMPUTER =====
function payBounty(t, m) {
  if (g.mode !== 'cpu' || !S.run || t !== 'red' || m.homeTeam === 'blue' || m.bountyPaid) return;
  m.bountyPaid = true;
  S.run.eliminations++;
  S.run.coins += ELIMINATION_COINS;
  S.run.earned += ELIMINATION_COINS;
  log(`+ ${ELIMINATION_COINS} coins for eliminating ${tag(g, t, m)}.`, 'win');
}

// Commit every roll and sale before animation so a reload cannot reroll.
function saveCampaign() {
  if (g.mode !== 'cpu' || !S.run || S.spinning) return;
  S.savedActive = {
    run: S.run, level: S.level, spinsLeft: S.spinsLeft, round: g.round, outcome: S.outcome, uid: g.uid,
    blue: [...g.teams.blue], red: g.teams.red,
    reserve: [...S.reserve],
  };
  saved.active = S.savedActive;
  saved.best = S.best;
  $('saveWarning').hidden = writeSave(saved);
}

function showHistory() {
  $('historyList').innerHTML = S.history.length ? `<ul>${S.history.map((entry, index) => `
    <li><b>${esc(entry.name || "Match")}${entry.testing ? " (Admin)" : ""} · ${livesLabel(entry.lives)} · ${esc(entry.result)}</b>
    <br>Wave ${entry.stage} reached · ${entry.wins} cleared · ${entry.eliminations} eliminations · ${entry.earned} coins earned · highest pet level ${entry.petLevel}
    <br><time>${esc(new Date(entry.at).toLocaleString())}</time> <button class="delete-run" data-history-delete="${index}">Delete</button></li>`).join('')}</ul>`
    : '<p>No completed runs yet.</p>';
}

function archiveRun(result) {
  S.history.unshift({
    result, name: S.run.name, testing: S.run.testing, lives: S.run.lives, stage: S.level, wins: S.run.wins, eliminations: S.run.eliminations, earned: S.run.earned,
    petLevel: ownedPets().reduce((highest, m) => Math.max(highest, m.petLevel), 0), at: Date.now(),
  });
  showHistory();
}

function showCpuResult() {
  const ban = $('banner'), btn = $('cpuNext');
  if (S.outcome === 'win') {
    ban.textContent = `Wave ${S.level} cleared!`;
    ban.className = 'banner on blue';
    btn.textContent = 'Next wave';
  } else if (S.outcome === 'draw') {
    ban.textContent = 'Draw!';
    ban.className = 'banner on';
    btn.textContent = 'Fight again';
  } else {
    ban.textContent = finishedRun() ? 'One-life run ended' : 'The computer wins!';
    ban.className = 'banner on red';
    btn.textContent = finishedRun() ? 'Choose a new run' : 'Fight a new Red team';
  }
}

// What this battle brought you and what the next wave looks like
function showResult() {
  const show = g.mode === 'cpu' && S.run && g.over && !S.choosingLives;
  $('result').hidden = !show;
  if (!show) return;
  const result = battleResult(g, S.run), lines = [];
  if (result) {
    const {coins, best, damage} = result;
    lines.push(`<li><span class="coin" aria-hidden="true"></span><span><b>${coins < 0 ? '−' : '+'}${Math.abs(coins)} coins</b> · you have ${S.run.coins}</span></li>`);
    if (best) lines.push(`<li>${portrait(best.name, byName(best.name).rarity)}<span>Best pet: <b>${esc(petName(g, best))}</b> · ${damage} damage</span></li>`);
  }
  if (S.outcome === 'win') {
    const now = waveInfo(S.level), next = waveInfo(S.level + 1);
    const harder = next.size > now.size || next.to !== now.to || next.from !== now.from;
    lines.push(`<li><span class="next-wave" aria-hidden="true">${S.level + 1}</span><span>${harder ? '<b>Red gets stronger!</b> ' : ''}Next wave: ${next.size} Red creatures, ${next.from} to ${next.to}</span></li>`);
  }
  $('result').innerHTML = lines.length ? `<ul>${lines.join('')}</ul>` : '';
}

// After a loss, point at unused spins and coins instead of only offering Retry
function showLossHelp() {
  const show = !S.choosingLives && canRetryWave(g, S.run);
  $('lossHelp').hidden = !show;
  if (!show) return;
  // A pet that Red recruited during the fight is still yours
  const mine = ['blue', 'red'].flatMap(t => g.teams[t].filter(m => (m.homeTeam ?? t) === 'blue'));
  const {spins, upgrade, perk} = lossAdvice(S.run, S.spinsLeft, mine, S.reserve);
  const spend = upgrade || perk;
  const have = [
    spins && `<b>${spins} spin${spins === 1 ? '' : 's'}</b>`,
    spend && `<b>${S.run.coins} coins</b>`,
  ].filter(Boolean).join(' and ');
  $('lossText').innerHTML = have ? `You still have ${have}. Make your team stronger!`
    : 'Tip: only the front creature fights. Try a different order.';
  $('helpSpin').hidden = !spins;
  $('helpSpin').textContent = `Use ${spins} spin${spins === 1 ? '' : 's'}`;
  $('helpCoins').hidden = !spend;
  $('helpCoins').textContent = upgrade ? 'Upgrade a pet' : 'Buy a perk';
  $('helpCoins').dataset.goal = upgrade === 'team' ? 'team-blue' : upgrade ? 'inventory' : 'perkShop';
  $('cpuRetry').classList.toggle('second', !!have); // the help buttons stand out instead
}

function cpuResult() {
  if (g.result === 'draw') {
    S.outcome = 'draw';
  } else if (g.result === 'blue') {
    S.outcome = 'win';
    S.run.wins++;
    S.best = bestWave(S.best, S.run, S.level);
    log(`You cleared wave ${S.level}! Your pets heal and you get ${WAVE_SPINS} spins for the next wave.`, 'win');
  } else {
    S.outcome = 'loss';
    if (finishedRun()) {
      log(`Your run ended at wave ${S.level}. The result is saved in Game history.`, 'win');
      archiveRun('Defeated');
    } else {
      const penalty = Math.min(LOSS_COINS, S.run.coins);
      S.run.coins -= penalty;
      if (S.run.battle) S.run.battle.lost = penalty;
      log(`You lost ${penalty} coins. Retry wave ${S.level} against the same team or fight a new Red team.`);
    }
  }
}

function rollComputer() {
  const {team, from, to} = draftRed(g, S.level);
  g.teams.red = team;
  const names = team.map(m => `${m.name} (Lv ${m.petLevel})`).join(', ');
  log(`Red drafted ${team.length} pets from ${from} through ${to}.`);
  $('resR').innerHTML = `<b>Computer's team</b><span class="msg">${esc(names || 'No pets in this wave’s rarity range.')}</span>`;
}

function prepareCpuFight(message, replaceOpponent) {
  restoreLineups(g);
  S.reserve.unshift(...g.teams.blue.splice(TEAM_LIMIT));
  g.teams.red.splice(TEAM_LIMIT);
  resetBattle(message);
  for (const pet of S.reserve) Object.assign(pet, battleState(pet.max));
  if (replaceOpponent) rollComputer();
  lendStarter();
  render();
}

function startCpu(lives) {
  switchMatch(saved);
  const name = $('matchName').value.trim() || $('matchName').placeholder;
  const testing = owned.admin && $('testing').checked;
  $('matchName').value = '';
  $('testing').checked = false;
  g.mode = 'cpu'; S.level = 1; S.spinsLeft = WAVE_SPINS;
  S.choosingLives = false;
  S.run = {name, testing, lives, coins: 0, earned: 0, eliminations: 0, wins: 0};
  g.teams.blue = [];
  g.teams.red = [];
  S.reserve = [];
  $('resB').innerHTML = `<b>Blue's last spin</b><span class="msg">No spin yet.</span>`;
  prepareCpuFight(`Wave 1. You have ${WAVE_SPINS} spins. Equip up to ${TEAM_LIMIT} pets. Each Red elimination earns ${ELIMINATION_COINS} coins.`, true);
}

function nextLevel(wave = S.level + 1) {
  restoreLineups(g);
  S.level = wave;
  S.spinsLeft = WAVE_SPINS;
  g.teams.blue = g.teams.blue.filter(m => !m.loaner);
  S.reserve = S.reserve.filter(m => !m.loaner);
  for (const pet of ownedPets()) pet.raisedThisWave = pet.cuteUsed = false;
  prepareCpuFight(`Wave ${S.level}. Your pets are healed and you have ${WAVE_SPINS} spins.`, true);
}

function deleteRun(group, index, name) {
  if (S.timer || S.spinning || !window.confirm('Delete ' + name + '? This cannot be undone.')) return;
  const next = withoutRun(saved, group, index);
  if (!next || !writeSave(next)) {
    $('saveWarning').hidden = false;
    return;
  }
  if (next.active !== saved.active) {
    // Drop all live references so the deleted run cannot be autosaved again.
    location.reload();
    return;
  }
  saved.others = next.others;
  saved.history = S.history = next.history;
  showHistory();
  if (S.choosingLives) showMatches();
}

$('historyList').onclick = event => {
  const button = event.target.closest('[data-history-delete]');
  if (!button) return;
  const index = Number(button.dataset.historyDelete);
  const entry = S.history[index];
  deleteRun('history', index, (entry.name || 'Match') + ' (wave ' + entry.stage + ') from history');
};

function deleteButton(group, index, name) {
  const button = document.createElement('button');
  button.className = 'delete-run';
  button.textContent = group === 'active' ? 'Delete current run' : 'Delete';
  button.setAttribute('aria-label', 'Delete ' + name);
  button.onclick = () => deleteRun(group, index, name);
  return button;
}

function showMatches() {
  const list = $('otherMatches');
  $('matchOptions').open = owned.admin; // players with Admin need this every time
  list.replaceChildren();
  $('matchName').placeholder = 'Match ' + (saved.others.length + S.history.length + (S.run && !finishedRun() ? 2 : 1));
  if (S.run && !finishedRun()) {
    const name = (S.run.name || 'Match 1') + ' (wave ' + S.level + ')';
    list.append(deleteButton('active', 0, name));
  }
  if (!saved.others.length) return;
  const title = document.createElement('h2');
  title.textContent = 'Resume a save';
  list.append(title);
  saved.others.forEach(({run, level, round}, index) => {
    const button = document.createElement('button');
    button.textContent = [run.name || 'Match 1', livesLabel(run.lives), 'Wave ' + level,
      'Round ' + round, run.coins + ' coins', run.testing ? 'Admin' : ''].filter(Boolean).join(' · ');
    button.disabled = run.testing && !owned.admin;
    if (button.disabled) button.textContent += ' · Redeem Admin to resume';
    button.onclick = () => {
      if (run.testing && !owned.admin) return;
      switchMatch(saved, index);
      enterCpu();
    };
    const row = document.createElement('div');
    row.append(button, deleteButton('others', index, button.textContent));
    list.append(row);
  });
}

function chooseLives() {
  showMatches();
  S.choosingLives = true;
  render();
}

function enterCpu() {
  g.mode = 'cpu';
  foldCreatureGuide();
  const active = saved.active;
  S.choosingLives = !active;
  if (!active) showMatches();
  if (active) {
    ({run: S.run, level: S.level, outcome: S.outcome} = active);
    S.spinsLeft = Math.min(WAVE_SPINS, active.spinsLeft);
    g.round = active.round;
    g.uid = Math.max(g.uid, active.uid);
    g.over = Boolean(S.outcome);
    g.result = {win: 'blue', loss: 'red', draw: 'draw'}[S.outcome] || '';
    const restorePets = (list, team) => list.filter(m => {
      const pet = byName(m.name);
      return campaignRoster.includes(pet) || (unlocked(pet) && (S.run.testing || pet.rarity === 'Code'));
    }).map(m => {
      // Old wave 30–49 saves can contain level 4 or 5 opponents.
      if (!S.run.testing && (m.homeTeam ?? team) === 'red' && m.petLevel > robotLevelCap(S.level)) {
        m = {...m, petLevel: robotLevelCap(S.level)};
      }
      const name = evolvedName(m.name, m.petLevel);
      // Older saves used a ghost picture for defeated pets with zero HP.
      const ghost = !!m.ghost && m.hp > 0;
      const max = boosted(byName(name).hp, m.petLevel) * (ghost ? GHOST_HP : 1);
      const hp = stat(m.hp / m.max * max);
      return {...battleState(max), ...m, name, max, hp, ghost, ghostUsed: ghost || !!m.ghostUsed};
    });
    for (const t of ['blue', 'red']) g.teams[t] = restorePets(active[t], t);
    S.reserve = restorePets(active.reserve ?? []);
    $('log').innerHTML = '';
    $('banner').className = 'banner';
    log(`Wave ${S.level}${g.round > 0 ? `, round ${g.round}` : ''} restored.`);
    $('resR').innerHTML = `<b>Computer's team</b><span class="msg">${esc(g.teams.red.map(m => m.name).join(', '))}</span>`;
    $('resB').innerHTML = '<b>Blue team restored</b>';
    // Let an existing fight finish before applying a smaller lineup to an old save.
    if (g.round === 0 && !g.over) {
      S.reserve.unshift(...g.teams.blue.splice(TEAM_LIMIT));
      if (!active.reserve || (!S.run.testing && !g.teams.red.length)) rollComputer();
      lendStarter();
    }
  }
  showHistory();
  render();
}

function freeMode() {
  saveCampaign();
  g.mode = 'free';
  foldCreatureGuide();
  S.run = null;
  S.choosingLives = false;
  g.teams.blue = []; g.teams.red = [];
  S.reserve = [];
  resetBattle('Free battle. Build both teams yourself.');
  for (const id of ['resB', 'resR']) $(id).innerHTML = `<b>${id === 'resB' ? 'Blue' : 'Red'}'s last spin</b><span class="msg">No spin yet.</span>`;
  render();
}

// ===== WHEELS =====
function renderAutoSell() {
  const selected = S.run.autoSell ?? [];
  $('autoTab').textContent = 'Auto-sell · ' + selected.length;
  $('autoChoices').innerHTML = wheelRoster.filter(c => c.cls !== null).map(c =>
    `<label><input type="checkbox" value="${esc(c.name)}" ${selected.includes(c.name) ? 'checked' : ''}>
      <span style="color:${rarityColor(c.rarity)}">${esc(c.name)}</span><small>+${saleValue(c)}</small></label>`
  ).join('');
}

$('autoChoices').onchange = () => {
  if (!canManage()) return;
  S.run.autoSell = Array.from($('autoChoices').querySelectorAll('input:checked'), el => el.value);
  $('autoTab').textContent = 'Auto-sell · ' + S.run.autoSell.length;
  saveCampaign();
};

function rollCreature() {
  const r = pick(RARITIES), slices = classesFor(r.n), c = pick(slices);
  const pool = wheelRoster.filter(x => x.rarity === r.n && x.cls === c.v);
  const got = pool.length ? newMember(g, randomItem(pool).name) : null;
  return {r, c, got, slices};
}

function prepareWheels(results) {
  if (results.length === 1) return [$('wR'), $('wC')].map(svg => [svg]);
  $('spinDialog').classList.add('batch');
  const box = $('batchWheels');
  box.innerHTML = results.map((_, i) => `<div><b>Spin ${i + 1}</b>
    <div class="wheel"><svg viewBox="0 0 200 200"></svg></div></div>`).join('');
  const wheels = [...box.querySelectorAll('svg')];
  for (const svg of wheels) drawWheel(svg, RARITIES);
  return [wheels, wheels];
}

async function spinFor(t, all = false) {
  if (S.spinning || locked()) return;
  const cpu = g.mode === 'cpu';
  if (cpu && (!canManage() || t !== 'blue' || S.spinsLeft <= 0)) return;
  const count = cpu && all ? S.spinsLeft : 1;
  const results = Array.from({length: count}, rollCreature);
  if (cpu) {
    S.spinsLeft -= count;
    collectSpins(g.teams.blue, S.reserve, S.run, results);
    const loaner = loanerIfNeeded();
    if (loaner) {
      g.teams.blue.push(loaner);
      results.at(-1).loaner = loaner;
      log('Blue borrowed a ' + esc(loaner.name) + ' for this wave.', 'win');
    }
    saveCampaign();
  } else if (results[0].got) g.teams[t].push(results[0].got);

  S.spinning = true;
  S.spinTeam = t;
  openSpinDialog(`Spinning for ${TN[t]} Team`);
  const [rarity, classes] = prepareWheels(results);
  render();
  const status = $('spinStatus');
  status.textContent = 'Rolling rarity…';
  const spinSeconds = reduced ? 0.35 : 2.4;
  sfx.spinTicks(spinSeconds);
  // Let the browser paint the starting positions before applying rotation.
  void rarity[0].getBoundingClientRect();
  await Promise.all(results.map(({r}, i) => spinTo(rarity[i], r)));
  status.innerHTML = results.map(({r}) => `<b style="color:${r.c}">${r.n}</b>`).join(' · ') + ' — Rolling class…';
  for (const [i, svg] of classes.entries()) {
    const rotation = svg.rot;
    drawWheel(svg, results[i].slices);
    svg.rot = rotation;
  }
  sfx.spinTicks(spinSeconds);
  await Promise.all(results.map(({c}, i) => spinTo(classes[i], c)));
  const tier = Math.max(...results.map(rareTier));
  if (tier) sfx.rareFind(tier); else if (results.some(r => r.got)) sfx.gotCreature(); else sfx.nothing();
  S.spinning = false;
  $('spinTitle').textContent = count > 1 ? 'Spin results' : TN[t] + ' Team’s spin';
  const coins = results.reduce((sum, r) => sum + (r.sold ?? 0), 0);
  status.textContent = coins ? 'Auto-sold for +' + coins + ' coins' : count + (count === 1 ? ' spin' : ' spins');
  const cards = results.map(result => revealCard(t, result)).join('');
  $(t === 'blue' ? 'resB' : 'resR').innerHTML = '<b>' + TN[t] + ' · Last spin</b>' + cards;
  const reveal = $('reveal');
  reveal.innerHTML = cards;
  reveal.hidden = false;
  if (!reduced) { reveal.classList.remove('pop'); void reveal.offsetWidth; reveal.classList.add('pop'); }
  render();
}

// A find worth celebrating: Legendary or rarer, and not sold straight away
const rareTier = ({r, got, sold}) => got && !sold ? findTier(r.n) : 0;
const SPARKS = Array.from({length: 14}, (_, i) => `<i class="spark" style="--i:${i}"></i>`).join('');

function revealCard(t, result) {
  const {r, c, got, loaner, sold, protected: kept} = result;
  const roll = `${r.n} · ${c.n}`;
  if (!got) return `<div class="reveal-card empty"><div><b>${roll}</b><p>No creature has been assigned to this rarity and class yet.</p>
    ${loaner ? `<p>You borrowed a ${esc(loaner.name)} for this wave.</p>` : ''}</div></div>`;
  const pet = byName(got.name);
  const where = sold ? 'Auto-sold · +' + sold + (sold === 1 ? ' coin' : ' coins')
    : kept ? 'Kept · Your last pet' : S.reserve.includes(got) ? 'Joined your reserve' : 'Joined ' + TN[t] + ' Team';
  const tier = rareTier(result);
  return `<div class="reveal-card${tier ? ' find find-' + tier : ''}" style="--rc:${r.c}">${tier ? `<div class="find-pic">${SPARKS}${portrait(got.name, r.n)}</div>` : portrait(got.name, r.n)}
    <div>${tier ? `<strong class="find-tag">${r.n} find!</strong>` : ''}<b>${esc(got.name)}</b><small>${roll} · ${pet.hp} HP · ${pet.dmg} damage</small><p>${where}</p></div></div>`;
}

// ===== SPIN POP-UP =====
function openSpinDialog(title, viewing = false) {
  const dialog = $('spinDialog');
  $('spinTitle').textContent = title;
  dialog.classList.remove('batch');
  dialog.classList.toggle('viewing', viewing); // viewing: show the odds and last spins, no spin running
  if (viewing) {
    $('spinStatus').textContent = '';
    drawWheel($('wC'), CLASSES);
    $('wC').style.transform = '';
  }
  $('reveal').hidden = true;
  if (!dialog.open) dialog.showModal();
  showSpinButtons();
}
// Spin again / Done, depending on the mode and what's possible right now
function showSpinButtons() {
  const again = $('spinAgain'), cpu = g.mode === 'cpu';
  const canSpin = !S.spinning && !locked() && (!cpu || (canManage() && S.spinsLeft > 0));
  again.hidden = !canSpin;
  $('againAll').hidden = !cpu || !canSpin || S.spinsLeft < 2;
  $('againAll').textContent = 'Spin all (' + S.spinsLeft + ')';
  const team = spinTarget();
  again.textContent = cpu ? `Spin again (${S.spinsLeft} left)` : `Spin again for ${TN[team]}`;
  if ($('spinDialog').classList.contains('viewing')) again.textContent = cpu ? `Spin (${S.spinsLeft} left)` : 'Spin for Blue';
  $('spinDone').disabled = S.spinning;
}
// You vs Computer always spins for Blue; Free battle repeats the last team (Blue when just viewing)
const spinTarget = () => g.mode === 'cpu' || $('spinDialog').classList.contains('viewing') ? 'blue' : S.spinTeam ?? 'blue';
$('spinAll').onclick = $('againAll').onclick = () => spinFor('blue', true);
$('spinAgain').onclick = () => spinFor(spinTarget());
$('spinDone').onclick = () => $('spinDialog').close();
// Escape closes the pop-up, but not while the wheels are still turning
$('spinDialog').addEventListener('cancel', e => { if (S.spinning) e.preventDefault(); });
$('showWheels').onclick = () => openSpinDialog('Wheels & odds', true);

// ===== PANELS: inventory, upgrade costs, history =====
// Only one is open at a time, and they close when a battle starts so the stage stays in view.
const panelAvailable = {inventory: false, upgradeRules: false, runHistory: false};
let openPanel = 'inventory';
function showPanels() {
  for (const tab of document.querySelectorAll('[data-panel]')) {
    const id = tab.dataset.panel, open = panelAvailable[id] && openPanel === id;
    tab.hidden = !panelAvailable[id];
    tab.setAttribute('aria-expanded', String(open));
    $(id).hidden = !open;
  }
}
document.querySelectorAll('[data-panel]').forEach(tab => tab.addEventListener('click', () => {
  openPanel = openPanel === tab.dataset.panel ? null : tab.dataset.panel;
  showPanels();
}));
// The More menu closes after you pick something, or when you click elsewhere
$('moreMenu').addEventListener('click', e => { if (e.target.closest('.more-list button')) $('moreMenu').open = false; });
document.addEventListener('click', e => { if (!e.target.closest('#moreMenu')) $('moreMenu').open = false; });
// When a battle starts: close the panel and bring the stage into view.
// Call this after render(): buttons above the stage disappear when a battle
// starts, and scrolling before that would go too far.
function focusBattle() {
  openPanel = null;
  showPanels();
  const stage = $('stage').getBoundingClientRect();
  if (stage.top < 0 || stage.top > innerHeight * 0.5) $('stage').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block: 'start'});
  else uncoverStage();
}
// On phones the bar grows when it shows the result. Move the stage up if the bar now covers part of it.
function uncoverStage() {
  const bar = $('controls').getBoundingClientRect(), stage = $('stage').getBoundingClientRect();
  if (bar.height && stage.bottom > bar.top) $('stage').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block: 'start'});
}

function chanceNote() {
  let hit = 0;
  const rSum = total(RARITIES), cSum = total(CLASSES);
  for (const r of RARITIES) for (const c of classesFor(r.n))
    if (wheelRoster.some(x => x.rarity === r.n && x.cls === c.v)) hit += r.p / rSum * c.p / cSum * 100;
  const fourth = RARITIES.filter(r => classesFor(r.n).length === 4).map(r => r.n);
  $('oddsC').insertAdjacentHTML('afterend', '<p class="note">Class 4 is available for ' +
    (fourth.join(', ') || 'no rarities yet') + '. Otherwise Class 1 gets 60% and Class 4 is skipped.</p>');
  $('chanceNote').textContent = `With the classes assigned so far, about ${Math.round(hit)}% of spins land on a creature. The rest hit an empty rarity and class.`;
}

// ===== CREATURE PICKER =====
// Free battle needs the list to add creatures, so it starts open there.
// In You vs Computer it is only a guide, so it starts folded.
function foldCreatureGuide() {
  $('creatureGuide').open = g.mode === 'free';

}

function renderBulkPicker() {
  const free = canEdit() && !S.spinning;
  $('bulkPicker').hidden = !free && !canAdmin();
  $('allRed').hidden = $('allBoth').hidden = !free;
  $('bulkHint').textContent = `One of each · Rarity order · ${ROSTER.filter(unlocked).length} creatures` +
    (free ? '' : ' · Extras go to reserve. Dragon stays below level 3 to prevent evolution.');
  $('bulkResult').textContent = '';
}

function addFullRoster(side) {
  const free = canEdit() && !S.spinning;
  if (!free && !(canAdmin() && side === 'blue')) return;
  const roster = rosterByRarity().filter(unlocked);
  const teams = side === 'both' ? ['blue', 'red'] : [side];
  const before = S.reserve.length;
  for (const team of teams) {
    for (const pet of roster) {
      if (free) g.teams[team].push(newMember(g, pet.name));
      else {
        const level = Number($('spawnLevel').value);
        // Keep the original Dragon alongside Ice Dragon and Fire Dragon.
        const petLevel = pet.name === 'Dragon' ? Math.min(level, EVOLVE_PET_LEVEL - 1) : level;
        spawnPet(g, S.run, S.reserve, pet.name, petLevel);
      }
    }
  }
  render();
  const extra = S.reserve.length - before;
  $('bulkResult').textContent = `Added ${roster.length} to ${side === 'both' ? 'each team' : TN[side]}.` +
    (extra ? ` ${extra} went to reserve.` : '');
}

$('allBlue').onclick = () => addFullRoster('blue');
$('allRed').onclick = () => addFullRoster('red');
$('allBoth').onclick = () => addFullRoster('both');

function renderPicker() {
  $('filters').innerHTML = ['All', ...ALL_RARITIES.filter(r => ROSTER.some(c => c.rarity === r.n && unlocked(c))).map(r => r.n)]
    .map(n => `<button data-f="${n}" aria-pressed="${n === S.filter}">${n}</button>`).join('');
  $('picker').innerHTML = ROSTER.filter(c => unlocked(c) && (S.filter === 'All' || c.rarity === S.filter)).map(c => `
    <div class="card" style="--rc:${rarityColor(c.rarity)}">
      ${portrait(c.name, c.rarity)}
      <div><div class="nm">${esc(c.name)}</div><div class="rar">${c.rarity}</div></div>
      <div class="st"><span><b>${c.hp}</b> HP</span><span><b>${c.dmg}</b> damage</span>
        <span>${c.cls ? 'Class <b>' + c.cls + '</b>' : 'No class yet'}</span>
        ${DRAGON_EVOLUTIONS.includes(c.name) ? '<span>Dragon evolution</span>' : ''}
        ${abilityChips(c)}</div>
      <div class="add"><button class="ab" data-add="blue:${esc(c.name)}">+ Blue</button><button class="ar" data-add="red:${esc(c.name)}">+ Red</button></div>
    </div>`).join('');
  render();
}

// ===== EVENTS =====
let dragged = null, dropMarker = null;
function clearDropMarker() {
  dropMarker?.classList.remove('drop-before', 'drop-after');
  dropMarker = null;
}
function finishDrag() {
  dragged?.row.classList.remove('dragging');
  dragged = null;
  clearDropMarker();
}
function dropTarget(event) {
  const row = event.target.closest('[data-order-team]');
  if (!dragged || !row || row.dataset.orderTeam !== dragged.team || row === dragged.row || !canReorder(dragged.team)) return null;
  const bounds = row.getBoundingClientRect();
  return {row, after: event.clientY >= bounds.top + bounds.height / 2};
}

document.addEventListener('dragstart', event => {
  const row = event.target.closest('[data-order-team]');
  if (!row || !canReorder(row.dataset.orderTeam) || !event.dataTransfer) return;
  finishDrag();
  dragged = {row, team: row.dataset.orderTeam, id: Number(row.dataset.orderId)};
  event.dataTransfer.effectAllowed = 'move';
  event.dataTransfer.setData('text/plain', row.dataset.orderId);
  row.classList.add('dragging');
});
document.addEventListener('dragover', event => {
  const target = dropTarget(event);
  clearDropMarker();
  if (!target) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  dropMarker = target.row;
  dropMarker.classList.add(target.after ? 'drop-after' : 'drop-before');
});
document.addEventListener('drop', event => {
  const target = dropTarget(event);
  if (!target) { finishDrag(); return; }
  event.preventDefault();
  const {team, id} = dragged;
  const from = g.teams[team].findIndex(m => m.id === id);
  const droppedOn = g.teams[team].findIndex(m => m.id === Number(target.row.dataset.orderId));
  finishDrag();
  if (from < 0 || droppedOn < 0) return;
  const boundary = droppedOn + (target.after ? 1 : 0);
  moveCreature(team, id, boundary - (from < boundary ? 1 : 0));
});
document.addEventListener('dragend', finishDrag);

document.addEventListener('change', event => {
  const select = event.target.closest('select[data-swap]');
  if (canManage() && select?.value && equipPet(g.teams.blue, S.reserve, Number(select.dataset.swap), Number(select.value))) render();
});

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.info) openInfo(Number(b.dataset.info));
  else if (b.dataset.add) {
    const team = b.dataset.add.split(':')[0], name = b.dataset.add.slice(team.length + 1);
    if (canEdit()) addCreature(team, name);
    else if (canAdmin()) spawnFor(team, name);
  }
  else if (b.dataset.equip) { if (canManage() && equipPet(g.teams.blue, S.reserve, Number(b.dataset.equip))) render(); }
  else if (b.dataset.unequip) { if (canManage() && unequipPet(g.teams.blue, S.reserve, Number(b.dataset.unequip))) render(); }
  else if (b.dataset.rename) openPetName(Number(b.dataset.rename));
  else if (b.dataset.sell) sellOwnedPet(Number(b.dataset.sell));
  else if (b.dataset.upgrade) upgradePet(Number(b.dataset.upgrade));
  else if (b.dataset.lives && g.mode === 'cpu' && S.choosingLives && !S.timer && !S.spinning) startCpu(b.dataset.lives);
  else if (b.dataset.move) {
    const row = b.closest('[data-order-team]');
    const team = row.dataset.orderTeam, id = Number(row.dataset.orderId), step = Number(b.dataset.move);
    const index = g.teams[team].findIndex(m => m.id === id);
    if (index >= 0 && moveCreature(team, id, index + step)) {
      const current = $('team-' + team).querySelector(`[data-order-id="${id}"]`);
      (current.querySelector(`[data-move="${step}"]:not(:disabled)`) ?? current.querySelector('[data-move]:not(:disabled)'))?.focus();
    }
  }
  else if (b.dataset.rm) { const [t, id] = b.dataset.rm.split(':'); removeCreature(t, +id); }
  else if (b.dataset.clear && (canEdit() || canAdmin())) {
    const team = b.dataset.clear;
    if (canAdmin() && team === 'blue') S.reserve.push(...g.teams.blue);
    g.teams[team] = [];
    render();
  }
  else if (b.dataset.f) { S.filter = b.dataset.f; renderPicker(); }
});
$('start').onclick = () => { if ($('start').disabled) return; start(); focusBattle(); };
$('pause').onclick = pause;
$('next').onclick = () => {
  if ($('next').disabled) return;
  const first = g.round === 0;
  if (first) log('The battle begins!', 'win');
  playRound();
  if (first) focusBattle();
};
$('reset').onclick = () => { resetBattle(); render(); };
$('spinB').onclick = () => spinFor('blue');
$('spinR').onclick = () => spinFor('red');
$('mFree').onclick = () => { if (g.mode !== 'free') freeMode(); };
$('mCpu').onclick = () => { if (g.mode !== 'cpu') enterCpu(); };
$('newRun').onclick = chooseLives;
function refreshSpawns() {
  const selected = $('spawnName').value;
  $('spawnName').replaceChildren();
  for (const c of ROSTER.filter(unlocked)) {
    const title = campaignRoster.includes(c) ? c.name : c.name + ' (' + c.rarity + ')';
    $('spawnName').add(new Option(title, c.name, false, c.name === selected));
  }
}
refreshSpawns();
for (let i = 0; i <= MAX_PET_LEVEL; i++) $('spawnLevel').add(new Option(i, i, false, i === ABILITY_PET_LEVEL));
$('adminWave').onsubmit = event => {
  event.preventDefault();
  const wave = $('waveInput').valueAsNumber;
  if (!canManage() || !adminAmount(S.run, wave) || wave === S.level) return;
  nextLevel(wave);
  $('waveInput').value = '';
};
$('adminCoins').onsubmit = event => {
  event.preventDefault();
  const amount = $('coinInput').valueAsNumber;
  if (!canManage() || !adminAmount(S.run, amount) || !Number.isSafeInteger(S.run.coins + amount)) return;
  S.run.coins += amount;
  log('Admin added ' + amount + ' coins.');
  render();
};
$('pickerLevel').innerHTML = $('spawnLevel').innerHTML;
$('pickerLevel').value = $('spawnLevel').value;
$('pickerLevel').onchange = () => { $('spawnLevel').value = $('pickerLevel').value; };
$('spawnLevel').onchange = () => { $('pickerLevel').value = $('spawnLevel').value; };
$('openPicker').onclick = () => {
  $('creatureGuide').open = true;
  $('creatureGuide').scrollIntoView();
};
$('spawnPet').onclick = () => spawnFor('blue', $('spawnName').value);
$('spawnRed').onclick = () => spawnFor('red', $('spawnName').value);
function spawnFor(team, name) {
  if (!canAdmin() || !unlocked(byName(name))) return;
  const pet = spawnPet(g, S.run, S.reserve, name, Number($('spawnLevel').value), team);
  if (!pet) return;
  if (S.reserve.includes(pet)) openPanel = 'inventory';
  log('Spawned ' + esc(pet.name) + (S.reserve.includes(pet) ? ' in reserve.' : ' on ' + TN[team] + '.'));
  render();
}
$('cancelRun').onclick = () => { S.choosingLives = false; render(); };
$('cpuSpin').onclick = () => spinFor('blue');
$('barSpin').onclick = () => spinFor('blue', true); // all spins that are left
function retryWave(panel = 'inventory') {
  if (S.choosingLives || !canRetryWave(g, S.run)) return false;
  openPanel = panel;
  prepareCpuFight(`Retrying wave ${S.level}. Both teams are healed. Adjust your lineup or press Start.`, false);
  return true;
}
$('cpuRetry').onclick = () => retryWave();
// Spins and upgrades only work before a battle, so these start the retry first
$('helpSpin').onclick = () => { if (retryWave()) spinFor('blue', true); };
$('helpCoins').onclick = () => {
  const goal = $('helpCoins').dataset.goal;
  if (retryWave(goal === 'perkShop' ? 'perkShop' : 'inventory')) $(goal).scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block: 'start'});
};
$('cpuNext').onclick = () => {
  if (g.mode !== 'cpu' || !g.over || S.choosingLives) return;
  openPanel = 'inventory'; // between waves: time to manage pets again
  if (S.outcome === 'win') nextLevel();
  else if (S.outcome === 'draw') prepareCpuFight('Draw. The same teams fight again.', false);
  else if (finishedRun()) chooseLives();
  else prepareCpuFight(`Wave ${S.level}. Red drafted a replacement lineup and your pets are healed.`, true);
};

function showUnlocks() {
  $('unlocks').innerHTML = (owned.admin ? '<span class="chip ab">Admin unlocked</span>' : '') +
    ROSTER.filter(c => c.rarity === 'Code' && unlocked(c)).map(c =>
      `<figure>${portrait(c.name, c.rarity)}<figcaption>${esc(c.name)}</figcaption></figure>`).join('');
}
$('openCodes').onclick = () => {
  $('codeMessage').textContent = '';
  $('codeInput').value = '';
  showUnlocks();
  $('codesDialog').showModal();
};
$('closeCodes').onclick = () => $('codesDialog').close();
$('redeemForm').onsubmit = async event => {
  event.preventDefault();
  $('redeem').disabled = true;
  try {
    const result = redeem(codes, await codeHash($('codeInput').value), owned);
    if (result.rewards) {
      localStorage.setItem(rewardKey, JSON.stringify(result.rewards));
      owned = result.rewards;
      refreshSpawns();
      if (S.choosingLives) showMatches();
      S.filter = 'All';
      renderPicker();
      showUnlocks();
      $('codeInput').value = '';
    }
    $('codeMessage').textContent = result.message;
  } catch {
    $('codeMessage').textContent = 'Could not save unlocks. Use localhost or HTTPS and enable browser storage.';
  } finally {
    $('redeem').disabled = false;
  }
};

// ===== START UP =====
for (const problem of rosterProblems) oops(problem);
drawWheel($('wR'), RARITIES); odds($('oddsR'), RARITIES);
drawWheel($('wC'), CLASSES); odds($('oddsC'), CLASSES);
$('upgradeList').innerHTML = PET_BOOST.map((boost, index) => {
  const cost = index ? ` · ${UPGRADE_COST[index]} coins` : '';
  const perk = index === ABILITY_PET_LEVEL ? ' · unlocks remaining abilities' : index === EVOLVE_PET_LEVEL ? ' · Dragon evolves' : index === MAX_PET_LEVEL ? ' · 5% chance to dodge basic attacks' : '';
  return `<li>Pet level ${index} · ${percent(boost)} HP and damage${cost}${perk}</li>`;
}).join('');
chanceNote();
enterCpu();
renderPicker();

// While `npm run dev` runs: reload when the roster editor (or anyone) changes roster.json.
// This line does nothing in the published game.
if (import.meta.hot) import.meta.hot.on('roster:changed', () => location.reload());

if (import.meta.env.DEV) {
  const editor = document.createElement('a');
  editor.className = 'editor-link';
  editor.href = './roster-editor.html';
  editor.target = '_blank';
  editor.rel = 'noopener';
  editor.textContent = 'Roster editor';
  editor.setAttribute('aria-label', 'Open roster editor in a new tab');
  $('headerActions').prepend(editor);
}

// ===== HOW TO PLAY =====
// The numbers come from config.js, so the intro stays right when they change.
$('introSteps').innerHTML = [
  ['Start a match', 'Choose <b>Infinite lives</b> to keep going after a loss, or <b>One life</b> for a run that ends at your first loss.'],
  ['Spin for creatures', `Each wave gives you ${WAVE_SPINS} spins. The rarity wheel picks how rare, the class wheel picks which kind. Up to ${TEAM_LIMIT} pets fight; the rest wait in your inventory.`],
  ['Set your order', 'Only the front creature of each team fights. When it falls, the next one steps up. Ranged creatures can also shoot from second place. Drag creatures or use the arrows.'],
  ['Battle', `Press <b>Start</b>. Every Red creature you defeat earns ${ELIMINATION_COINS} coins. Win the wave to get new spins.`],
  ['Grow your pets', `Spend coins on upgrades. At pet level ${ABILITY_PET_LEVEL} a pet's special abilities switch on (Ranged works from the start).`],
].map(([title, text]) => `<li><b>${title}</b><span>${text}</span></li>`).join('');
// Opening focuses the button at the bottom; scroll back so step 1 shows on phones
function openIntro() {
  $('introDialog').showModal();
  $('introDialog').scrollTop = 0;
}
$('help').onclick = openIntro;
$('introDone').onclick = () => $('introDialog').close();

// The title screen comes first. A new player then goes straight into a first
// match; the tips explain each step when it comes up.
showTitle(() => {
  const newPlayer = coaching && !saved.active && !saved.others.length && !S.history.length;
  if (newPlayer && g.mode === 'cpu') startCpu('infinite');
});

// Sound on/off button in the header; the choice is remembered
function showSoundButton() {
  const button = $('sound');
  button.textContent = sfx.soundOn() ? '🔊 Sound' : '🔇 Muted';
  button.setAttribute('aria-pressed', String(sfx.soundOn()));
}
$('sound').addEventListener('click', () => { sfx.setSound(!sfx.soundOn()); showSoundButton(); });
showSoundButton();
