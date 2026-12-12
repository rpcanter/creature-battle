// ===== SCREEN AND BUTTONS =====
// Shows the game on the page and reacts to clicks. The fight rules are in battle.js.
import './style.css';
import {
  RARITIES, CLASSES, ROUND_MS, POUNCE_CHANCE, BLIND_MISS_CHANCE, THORNS_ROUNDS, DRAGON_EVOLUTIONS,
  FIRE_CREATURES, BLIZZARD_IMMUNE, HOLDS, EFFECTS, START_SPINS, SPINS_PER_WIN, PET_BOOST,
  UPGRADE_COST, MAX_PET_LEVEL, ELIMINATION_COINS, LOSS_COINS, ABILITY_PET_LEVEL,
} from './config.js';
import {ROSTER, rosterProblems, byName, wheelRoster, rarityColor} from './roster.js';
import {
  TN, createGame, newMember, evolvedName, boosted, battleState, resetFight, nextRound,
  alive, label, tag, abilitiesUnlocked,
} from './battle.js';
import {draftRed, loadSave, writeSave} from './campaign.js';
import {drawWheel, odds, spinTo, reduced} from './wheels.js';
import {spriteUrl} from './sprites.js';
import {renderStage, animateRound} from './stage.js';
import * as sfx from './sound.js';
import {esc, percent, stat, pick, randomItem, total} from './util.js';

const $ = id => document.getElementById(id);
const oops = window.oops;

// ----- State -----
const g = createGame('cpu'); // the fight: teams, round, effects
g.log = log;
g.onDefeat = payBounty;
const saved = loadSave();
const S = {
  timer: null, spinning: false, filter: 'All',
  level: 1, spinsLeft: 0, best: saved.best, history: saved.history,
  run: null, outcome: '', choosingLives: true, savedActive: saved.active,
};

const locked = () => g.round > 0;
const canEdit = () => !locked() && g.mode === 'free'; // picking and removing creatures by hand
const canReorder = t => !locked() && !S.spinning && (g.mode === 'free' || (t === 'blue' && S.run && !S.choosingLives)) && g.teams[t].length > 1;
const canUpgrade = m => g.mode === 'cpu' && S.run && !S.choosingLives && !locked() && !S.spinning &&
  m.petLevel < MAX_PET_LEVEL && S.run.coins >= UPGRADE_COST[m.petLevel + 1];
const livesLabel = lives => lives === 'one' ? 'One life' : 'Infinite lives';
const finishedRun = () => S.run?.lives === 'one' && S.outcome === 'loss';
// A creature's picture in its rarity frame
const portrait = (name, rarity) =>
  `<div class="fr ${rarity.toLowerCase()}" style="--c:${rarityColor(rarity)}"><div class="in"><img src="${spriteUrl(name)}" alt=""></div></div>`;
const cooldownLabel = ability => ability.cooldown ? `, ${ability.cooldown} round cooldown` : '';

function abilityChips(c) {
  const chips = [];
  if (c.burn) chips.push(['burn', `Burning: ${c.burn.rounds} rounds, ${percent(c.burn.chance)}`]);
  if (c.freeze) chips.push(['freeze', `Freeze: ${c.freeze.rounds} rounds, ${percent(c.freeze.chance)}${cooldownLabel(c.freeze)}`]);
  if (c.thorns) chips.push(['ab', `Thorns: returns ${c.thorns} damage and halves ability chances for ${THORNS_ROUNDS} rounds`]);
  if (c.rebirth) chips.push(['ab', `Rebirth: revives once with ${percent(c.rebirth)} HP`]);
  for (const [kind, name] of Object.entries(HOLDS)) {
    if (c[kind]) chips.push(['ab', `${name}: ${percent(c[kind].chance ?? POUNCE_CHANCE)}, 25% damage and stun until escape or elimination${cooldownLabel(c[kind])}`]);
  }
  if (c.flashbang) chips.push(['ab', `Flashbang: ${percent(c.flashbang.chance)}, ${percent(BLIND_MISS_CHANCE)} miss chance for one round`]);
  if (c.slam) chips.push(['ab', `Slam: ${percent(c.slam.chance)}, 150% damage and one round of stun${cooldownLabel(c.slam)}`]);
  if (c.venom) chips.push(['ab', `Venom: ${c.venom.damage} damage per round, 50% attack miss and 25% ability miss for ${c.venom.rounds} rounds`]);
  if (c.blizzard) chips.push(['freeze', `Blizzard: Frostbite and 40% attack miss for ${c.blizzard.rounds} rounds`]);
  if (c.darkMagic) chips.push(['ab', 'Dark Magic: makes an enemy duel its next ally']);
  if (c.mirror) chips.push(['ab', `Mirror: reflects one incoming attack or ability per round${cooldownLabel(c.mirror)}`]);
  if (FIRE_CREATURES.has(c.name)) chips.push(['burn', 'Immune to Burning']);
  if (BLIZZARD_IMMUNE.has(c.name)) chips.push(['freeze', 'Immune to Blizzard']);
  return chips.map(([style, text]) => `<span class="chip ${style}">${text}</span>`).join('');
}

// ===== TEAMS =====
function addCreature(t, name) {
  if (locked()) return;
  g.teams[t].push(newMember(g, name));
  render();
}
function removeCreature(t, id) {
  if (!canEdit()) return;
  g.teams[t] = g.teams[t].filter(m => m.id !== id);
  render();
}
function moveCreature(t, id, index) {
  if (!canReorder(t)) return false;
  const team = g.teams[t], from = team.findIndex(m => m.id === id);
  if (from < 0 || from === index || index < 0 || index >= team.length) return false;
  const [member] = team.splice(from, 1);
  team.splice(index, 0, member);
  renderTeam(t);
  saveCampaign();
  return true;
}
function upgradePet(id) {
  const member = g.teams.blue.find(m => m.id === id);
  if (!member || !canUpgrade(member)) return;
  const next = member.petLevel + 1;
  S.run.coins -= UPGRADE_COST[next];
  member.petLevel = next;
  const previous = member.name;
  member.name = evolvedName(member.name, next);
  member.max = member.hp = boosted(byName(member.name).hp, next);
  log(`${tag(g, 'blue', member)} reached pet level ${next}!`, 'win');
  if (previous !== member.name) log(`${esc(previous)} evolved into ${tag(g, 'blue', member)}!`, 'win');
  render();
}

function renderTeam(t) {
  const list = g.teams[t];
  const cur = stat(list.reduce((s, m) => s + m.hp, 0)), max = stat(list.reduce((s, m) => s + m.max, 0));
  const front = alive(g, t)[0];
  const reorder = canReorder(t);
  const rows = list.map((m, index) => {
    const c = byName(m.name);
    const name = esc(label(g, t, m));
    const fx = Object.entries(EFFECTS).filter(([effect]) => m[effect] > 0)
      .map(([effect, {name, style}]) => `<span class="chip ${style}">${name} ${m[effect]} left</span>`);
    if (m.pouncedBy !== null) fx.push(`<span class="chip ab">Held by ${HOLDS[m.holdKind]}</span>`);
    if (m.duelWith !== null) fx.push(`<span class="chip ab">${m.possessed ? 'Possessed' : 'Dueling ally'}</span>`);
    if (abilitiesUnlocked(g, m) && c.thorns) fx.push('<span class="chip ab">Thorns</span>');
    if (abilitiesUnlocked(g, m) && c.rebirth) fx.push(`<span class="chip ab">Rebirth ${m.rebirthUsed ? 'used' : 'ready'}</span>`);
    const cls = ['mem', m === front && g.round > 0 ? 'front' : '', m.hp <= 0 ? 'dead' : '', g.hits.has(m.id) ? 'hit' : ''].join(' ');
    return `<li class="${cls}" style="--rc:${rarityColor(c.rarity)}" ${reorder ? `draggable="true" data-order-team="${t}" data-order-id="${m.id}"` : ''}>
      ${portrait(m.name, c.rarity)}
      <div><div class="nm">${name}${m.hp <= 0 ? ' (defeated)' : ''}</div>
        <div class="sub">${c.rarity}${g.mode === 'cpu' ? ` · Pet level ${m.petLevel}` : ''} · ${m.hp}/${m.max} HP · ${boosted(c.dmg, m.petLevel)} damage</div>
        <div class="bar"><span style="width:${m.hp / m.max * 100}%"></span></div>
        ${fx.length ? `<div class="fx">${fx.join('')}</div>` : ''}
        ${g.mode === 'cpu' && t === 'blue' && m.petLevel < MAX_PET_LEVEL ? `<button class="upgrade" data-upgrade="${m.id}" ${canUpgrade(m) ? '' : 'disabled'} aria-label="Upgrade ${name} to pet level ${m.petLevel + 1} for ${UPGRADE_COST[m.petLevel + 1]} coins">Upgrade · ${UPGRADE_COST[m.petLevel + 1]} coins</button>` : ''}
      </div>
      <div class="member-actions">
        ${reorder ? `<button class="move-member" data-move="-1" ${index === 0 ? 'disabled' : ''} aria-label="Move ${name} up">↑</button>
        <button class="move-member" data-move="1" ${index === list.length - 1 ? 'disabled' : ''} aria-label="Move ${name} down">↓</button>` : ''}
        ${canEdit() ? `<button class="x" data-rm="${t}:${m.id}" aria-label="Remove ${name}">×</button>` : ''}
      </div>
    </li>`;
  }).join('');
  $('team-' + t).innerHTML = `
    <div class="thead"><h2>${TN[t]} Team${g.mode === 'cpu' ? (t === 'blue' ? ' (you)' : ' (computer)') : ''}</h2><button data-clear="${t}" ${!canEdit() || !list.length ? 'disabled' : ''}>Clear</button></div>
    <div class="bar tbar"><span style="width:${max ? cur / max * 100 : 0}%"></span></div>
    <div class="thp">Team HP <b>${cur} / ${max}</b> · ${alive(g, t).length} of ${list.length} standing</div>
    ${reorder ? '<p class="order-note">Drag creatures or use the arrows to set attack order.</p>' : ''}
    ${list.length ? `<ul>${rows}</ul>` : `<p class="empty">${g.mode === 'cpu' ? 'No creatures yet. Use your spins to build your team.' : 'No creatures yet. Add some from the list below or spin the wheels.'}</p>`}`;
}

function render() {
  renderTeam('blue'); renderTeam('red');
  renderStage(g, $('stage'));
  g.hits.clear();
  $('roundLbl').textContent = 'Round ' + g.round;
  const cpu = g.mode === 'cpu';
  const ready = g.teams.blue.length && g.teams.red.length && (!cpu || (S.run && !S.choosingLives && S.spinsLeft === 0));
  // no battling while the wheels are spinning, or the spun creature would be lost
  $('start').disabled = !ready || g.over || !!S.timer || S.spinning;
  $('pause').disabled = !S.timer;
  $('next').disabled = !ready || g.over || !!S.timer || S.spinning;
  $('reset').hidden = cpu;
  $('reset').disabled = g.round === 0 && !S.timer;
  $('spinB').disabled = S.spinning || locked() || (cpu && (!S.run || S.choosingLives || S.spinsLeft <= 0));
  $('spinR').disabled = S.spinning || locked();
  $('spinR').hidden = cpu;
  document.querySelectorAll('.card .add button').forEach(b => b.disabled = !canEdit());

  $('mFree').setAttribute('aria-pressed', !cpu);
  $('mCpu').setAttribute('aria-pressed', cpu);
  $('mFree').disabled = $('mCpu').disabled = !!S.timer || S.spinning;
  $('runSetup').hidden = !cpu || !S.choosingLives;
  $('cancelRun').hidden = !S.run;
  $('runHistory').hidden = !cpu;
  $('upgradeRules').hidden = !cpu;
  $('newRun').hidden = !cpu || !S.run || S.choosingLives || finishedRun();
  $('newRun').disabled = !!S.timer || S.spinning;
  $('cpuSpin').hidden = !cpu || S.choosingLives || locked() || S.spinsLeft <= 0;
  $('cpuSpin').disabled = S.spinning;
  $('cpuSpin').textContent = `Spin (${S.spinsLeft} left)`;
  $('cpuNext').hidden = !(cpu && g.over && !S.choosingLives);
  if (cpu && g.over) showCpuResult();
  $('cpuStat').innerHTML = !cpu ? 'Build both teams yourself and watch them fight.'
    : S.run ? `${livesLabel(S.run.lives)} · Stage <b>${S.level}</b> · Coins <b>${S.run.coins}</b> · Blue spins left <b>${S.spinsLeft}</b> · Best stage cleared <b>${S.best || 'none yet'}</b>`
    : 'Choose a lives mode to start.';

  $('lockNote').textContent =
    !cpu ? (locked()
      ? 'Teams are locked during a battle. Press Reset Battle to change them.'
      : 'Add creatures to both teams, then press Start. One round every 1.5 seconds.')
    : !S.run || S.choosingLives ? 'Choose One life or Infinite lives to start.'
    : finishedRun() ? 'This run ended. Its progress is in Game history.'
    : g.over ? 'Review the result and continue when you’re ready.'
    : locked() ? `Battle on! Each Red elimination earns ${ELIMINATION_COINS} coins.`
    : S.spinsLeft > 0 ? `Spin to build Blue. Beat Red for ${SPINS_PER_WIN} more spins. Coins upgrade individual pets and abilities unlock at pet level ${ABILITY_PET_LEVEL}.`
    : 'Your team is ready. Spend coins on upgrades or press Start.';
  saveCampaign();
}

// ===== BATTLE LOG =====
function log(html, cls) {
  const p = document.createElement('p');
  if (cls) p.className = cls;
  p.innerHTML = html;
  $('log').appendChild(p);
  $('log').scrollTop = $('log').scrollHeight;
}

// ===== BATTLE =====
function playRound() {
  nextRound(g);
  if (g.over) finishBattle();
  render();
  animateRound(g, ROUND_MS);
}

function finishBattle() {
  stop();
  const ban = $('banner');
  if (g.result === 'draw') { ban.textContent = "It's a draw!"; ban.className = 'banner on'; }
  else { ban.textContent = TN[g.result] + ' Team wins!'; ban.className = 'banner on ' + g.result; }
  // the result jingle waits until this round's hits have been played
  const delay = reduced ? 0.2 : Math.min(ROUND_MS * 0.8, g.events.length * 260) / 1000 + 0.2;
  if (g.result === 'draw') sfx.draw(delay);
  else if (g.mode === 'cpu' && g.result === 'red') sfx.lose(delay);
  else sfx.win(delay);
  if (g.mode === 'cpu') cpuResult();
}

function start() {
  if (S.timer || g.over || S.spinning || !g.teams.blue.length || !g.teams.red.length) return;
  if (g.mode === 'cpu' && (!S.run || S.choosingLives || S.spinsLeft > 0)) return;
  if (g.round === 0) log('The battle begins!', 'win');
  S.timer = setInterval(playRound, ROUND_MS);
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
  if (g.mode !== 'cpu' || !S.run || t !== 'red' || m.bountyPaid) return;
  m.bountyPaid = true;
  S.run.eliminations++;
  S.run.coins += ELIMINATION_COINS;
  S.run.earned += ELIMINATION_COINS;
  log(`+ ${ELIMINATION_COINS} coins for eliminating ${tag(g, t, m)}.`, 'win');
}

// During a spin, spinFor passes the creature it is about to add (or []), so the save
// already counts the spin: reloading the page mid-spin can't give the spin back.
function saveCampaign(spinResult = null) {
  if (g.mode !== 'cpu' || !S.run || (S.spinning && !spinResult)) return;
  S.savedActive = {
    run: S.run, level: S.level, spinsLeft: S.spinsLeft, round: g.round, outcome: S.outcome, uid: g.uid,
    blue: [...g.teams.blue, ...(spinResult || [])], red: g.teams.red,
  };
  writeSave({best: S.best, history: S.history, active: S.savedActive});
}

function showHistory() {
  $('historyList').innerHTML = S.history.length ? `<ul>${S.history.map(entry => `
    <li><b>${livesLabel(entry.lives)} · ${esc(entry.result)}</b>
    <br>Stage ${entry.stage} reached · ${entry.wins} cleared · ${entry.eliminations} eliminations · ${entry.earned} coins earned · highest pet level ${entry.petLevel}
    <br><time>${esc(new Date(entry.at).toLocaleString())}</time></li>`).join('')}</ul>`
    : '<p>No completed runs yet.</p>';
}

function archiveRun(result) {
  S.history.unshift({
    result, lives: S.run.lives, stage: S.level, wins: S.run.wins, eliminations: S.run.eliminations, earned: S.run.earned,
    petLevel: Math.max(0, ...g.teams.blue.map(m => m.petLevel)), at: Date.now(),
  });
  showHistory();
}

function showCpuResult() {
  const ban = $('banner'), btn = $('cpuNext');
  if (S.outcome === 'win') {
    ban.textContent = `Stage ${S.level} cleared!`;
    ban.className = 'banner on blue';
    btn.textContent = 'Next stage';
  } else if (S.outcome === 'draw') {
    ban.textContent = 'Draw!';
    ban.className = 'banner on';
    btn.textContent = 'Fight again';
  } else {
    ban.textContent = finishedRun() ? 'One-life run ended' : 'The computer wins';
    ban.className = 'banner on red';
    btn.textContent = finishedRun() ? 'Choose a new run' : 'Fight a new Red team';
  }
}

function cpuResult() {
  if (g.result === 'draw') {
    S.outcome = 'draw';
  } else if (g.result === 'blue') {
    S.outcome = 'win';
    S.run.wins++;
    S.best = Math.max(S.best, S.level);
    log(`You cleared stage ${S.level}! Your team heals and gets ${SPINS_PER_WIN} more spins for the next stage.`, 'win');
  } else {
    S.outcome = 'loss';
    if (finishedRun()) {
      log(`Your run ended at stage ${S.level}. The result is saved in Game history.`, 'win');
      archiveRun('Defeated');
    } else {
      const penalty = Math.min(LOSS_COINS, S.run.coins);
      S.run.coins -= penalty;
      log(`You lost ${penalty} coins. You keep your team, and Red will draw a new lineup for stage ${S.level}.`);
    }
  }
}

// Red unlocks stronger rarity pools and higher pet levels as stages are cleared
function rollComputer() {
  const {team, spins, empty, tiers, petLevel} = draftRed(g, S.level);
  g.teams.red = team;
  const names = team.map(m => m.name).join(', ');
  log(`Red drafted ${team.length} pet${team.length === 1 ? '' : 's'} at pet level ${petLevel} from ${tiers[0].n} through ${tiers.at(-1).n}.`);
  $('resR').innerHTML = `<b>Computer's spins</b><span class="msg">${spins} spins, ${empty} empty. Its team: ${esc(names || 'nobody')}.</span>`;
}

function prepareCpuFight(message, replaceOpponent) {
  resetBattle(message);
  if (replaceOpponent) rollComputer();
  render();
}

function startCpu(lives) {
  if (S.run && !finishedRun()) {
    if (!window.confirm('End this run and start a new one? Its progress will be added to Game history.')) return;
    archiveRun('Ended early');
  }
  g.mode = 'cpu'; S.level = 1; S.spinsLeft = START_SPINS;
  S.choosingLives = false;
  S.run = {lives, coins: 0, earned: 0, eliminations: 0, wins: 0};
  g.teams.blue = [];
  g.teams.red = [];
  $('resB').innerHTML = `<b>Blue's last spin</b><span class="msg">No spin yet.</span>`;
  prepareCpuFight(`Stage 1. Use your ${START_SPINS} spins to build Blue. Each Red elimination earns ${ELIMINATION_COINS} coins.`, true);
}

function nextLevel() {
  S.level++;
  S.spinsLeft += SPINS_PER_WIN;
  prepareCpuFight(`Stage ${S.level}. Your team is healed and you have ${SPINS_PER_WIN} more spins.`, true);
}

function chooseLives() {
  S.choosingLives = true;
  render();
}

function enterCpu() {
  g.mode = 'cpu';
  const active = S.savedActive;
  S.choosingLives = !active;
  if (active) {
    ({run: S.run, level: S.level, spinsLeft: S.spinsLeft, outcome: S.outcome} = active);
    g.round = active.round;
    g.uid = Math.max(g.uid, active.uid);
    g.over = Boolean(S.outcome);
    g.result = {win: 'blue', loss: 'red', draw: 'draw'}[S.outcome] || '';
    for (const t of ['blue', 'red']) {
      g.teams[t] = active[t].filter(m => byName(m.name)).map(m => {
        const name = evolvedName(m.name, m.petLevel);
        const max = boosted(byName(name).hp, m.petLevel);
        const hp = stat(m.hp / m.max * max);
        return {...battleState(max), ...m, name, max, hp};
      });
    }
    $('log').innerHTML = '';
    $('banner').className = 'banner';
    log(`Stage ${S.level}${g.round > 0 ? `, round ${g.round}` : ''} restored.`);
    $('resR').innerHTML = `<b>Computer's team</b><span class="msg">${esc(g.teams.red.map(m => m.name).join(', '))}</span>`;
    $('resB').innerHTML = '<b>Blue team restored</b>';
  }
  showHistory();
  render();
}

function freeMode() {
  saveCampaign();
  g.mode = 'free';
  S.run = null;
  S.choosingLives = false;
  g.teams.blue = []; g.teams.red = [];
  resetBattle('Free battle. Build both teams yourself.');
  for (const id of ['resB', 'resR']) $(id).innerHTML = `<b>${id === 'resB' ? 'Blue' : 'Red'}'s last spin</b><span class="msg">No spin yet.</span>`;
  render();
}

// ===== WHEELS =====
async function spinFor(t) {
  if (S.spinning || locked()) return;
  if (g.mode === 'cpu') {
    if (!S.run || S.choosingLives || t !== 'blue' || S.spinsLeft <= 0) return;
    S.spinsLeft--;
  }
  // The result is decided first and saved, then the wheels show it.
  const r = pick(RARITIES), c = pick(CLASSES);
  const pool = wheelRoster.filter(x => x.rarity === r.n && x.cls === c.v);
  const got = pool.length ? newMember(g, randomItem(pool).name) : null;
  // in You vs Computer, an empty team gets a bonus spin so it can still fight
  const bonus = g.mode === 'cpu' && S.spinsLeft === 0 && !g.teams.blue.length && !got;
  if (bonus) S.spinsLeft = 1;
  S.spinning = true;
  saveCampaign(got ? [got] : []);
  render();
  const box = t === 'blue' ? $('resB') : $('resR');
  const head = `<b>${TN[t]}'s last spin</b>`;
  box.innerHTML = head + '<span class="msg">Spinning the rarity wheel…</span>';
  const spinSeconds = reduced ? 0.35 : 2.4;
  sfx.spinTicks(spinSeconds);
  await spinTo($('wR'), r);
  box.innerHTML = head + `<span class="msg">Rarity: <b style="display:inline;color:${r.c}">${r.n}</b>. Spinning the class wheel…</span>`;
  sfx.spinTicks(spinSeconds);
  await spinTo($('wC'), c);
  if (got) sfx.gotCreature(); else sfx.nothing();
  const res = `<span style="color:${r.c}">${r.n}</span> · ${c.n}`;
  S.spinning = false;
  let msg;
  if (got) {
    g.teams[t].push(got);
    msg = `<span class="msg">${res}: <b style="display:inline;color:var(--ink)">${esc(got.name)}</b> joined ${TN[t]} Team.</span>`;
  } else {
    msg = `<span class="msg bad">${res}: no creature has been assigned to this rarity and class yet.</span>`;
  }
  if (bonus) msg += `<span class="msg">You have no creatures yet, so you get a bonus spin.</span>`;
  box.innerHTML = head + msg;
  render();
}

function chanceNote() {
  let hit = 0;
  const rSum = total(RARITIES), cSum = total(CLASSES);
  for (const r of RARITIES) for (const c of CLASSES)
    if (wheelRoster.some(x => x.rarity === r.n && x.cls === c.v)) hit += r.p / rSum * c.p / cSum * 100;
  $('chanceNote').textContent = `With the classes assigned so far, about ${Math.round(hit)}% of spins land on a creature. The rest hit an empty rarity and class.`;
}

// ===== CREATURE PICKER =====
function renderPicker() {
  $('filters').innerHTML = ['All', ...RARITIES.map(r => r.n)]
    .map(n => `<button data-f="${n}" aria-pressed="${n === S.filter}">${n}</button>`).join('');
  $('picker').innerHTML = ROSTER.filter(c => S.filter === 'All' || c.rarity === S.filter).map(c => `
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

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  if (b.dataset.add) { if (canEdit()) { const [t, n] = b.dataset.add.split(':'); addCreature(t, n); } }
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
  else if (b.dataset.clear) { if (canEdit()) { g.teams[b.dataset.clear] = []; render(); } }
  else if (b.dataset.f) { S.filter = b.dataset.f; renderPicker(); }
});
$('start').onclick = start;
$('pause').onclick = pause;
$('next').onclick = () => { if ($('next').disabled) return; if (g.round === 0) log('The battle begins!', 'win'); playRound(); };
$('reset').onclick = () => { resetBattle(); render(); };
$('spinB').onclick = () => spinFor('blue');
$('spinR').onclick = () => spinFor('red');
$('mFree').onclick = () => { if (g.mode !== 'free') freeMode(); };
$('mCpu').onclick = () => { if (g.mode !== 'cpu') enterCpu(); };
$('newRun').onclick = chooseLives;
$('cancelRun').onclick = () => { S.choosingLives = false; render(); };
$('cpuSpin').onclick = () => {
  $('wR').closest('section').scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block: 'start'});
  spinFor('blue');
};
$('cpuNext').onclick = () => {
  if (g.mode !== 'cpu' || !g.over || S.choosingLives) return;
  if (S.outcome === 'win') nextLevel();
  else if (S.outcome === 'draw') prepareCpuFight('Draw. The same teams fight again.', false);
  else if (finishedRun()) chooseLives();
  else prepareCpuFight(`Stage ${S.level}. Red drafted a replacement lineup and your team is healed.`, true);
};

// ===== START UP =====
for (const problem of rosterProblems) oops(problem);
drawWheel($('wR'), RARITIES); odds($('oddsR'), RARITIES);
drawWheel($('wC'), CLASSES); odds($('oddsC'), CLASSES);
$('upgradeList').innerHTML = PET_BOOST.map((boost, index) => {
  const cost = index ? ` · ${UPGRADE_COST[index]} coins` : '';
  const perk = index === ABILITY_PET_LEVEL ? ' · unlocks abilities' : index === MAX_PET_LEVEL ? ' · 5% chance to dodge basic attacks' : '';
  return `<li>Pet level ${index} · ${percent(boost)} HP and damage${cost}${perk}</li>`;
}).join('');
chanceNote();
enterCpu();
renderPicker();

// While `npm run dev` runs: reload when the roster editor (or anyone) changes roster.json.
// This line does nothing in the published game.
if (import.meta.hot) import.meta.hot.on('roster:changed', () => location.reload());

// Sound on/off button in the header; the choice is remembered
function showSoundButton() {
  const button = $('sound');
  button.textContent = sfx.soundOn() ? '🔊 Sound' : '🔇 Muted';
  button.setAttribute('aria-pressed', String(sfx.soundOn()));
}
$('sound').addEventListener('click', () => { sfx.setSound(!sfx.soundOn()); showSoundButton(); });
showSoundButton();
