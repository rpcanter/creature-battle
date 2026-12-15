// ===== PLAY A FRIEND (test version) =====
// The page for a live match against a friend. The room server (server/room.js)
// spins the creatures and decides each battle. This page shows the spins, lets
// you set your order, and then plays the battle the server sent: same teams and
// same seed, so both players see exactly the same fight.
import './style.css';
import {FRIEND_SERVER, ROUND_MS, RARITIES} from './config.js';
import {RULES_ID, setupBattle} from './match.js';
import {nextRound} from './battle.js';
import {useSeed} from './rng.js';
import {renderStage, animateRound} from './stage.js';
import {teamSpriteUrl} from './sprites.js';
import {byName, rarityColor, classesFor} from './roster.js';
import {drawWheel, spinTo, reduced} from './wheels.js';
import {abilityChips} from './ability-text.js';
import {esc} from './util.js';
import {createLog} from './battle-log.js';
import * as sfx from './sound.js';

const $ = id => document.getElementById(id);
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I, which look alike

// On your own computer you can try a local server: friend.html?server=ws://127.0.0.1:8787
const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const SERVER = (local && new URLSearchParams(location.search).get('server')) || FRIEND_SERVER;

const log = createLog($('log'), $('logFilter'));

let ws = null, side = '', code = '', spins = [], order = [], timer = null, countdown = null;

// ===== COMING BACK AFTER A DROPPED CONNECTION =====
// The server keeps a dropped player's place for a minute. This tab remembers the
// room and its secret token, so a reload or a phone waking up can rejoin.
const SAVE = 'creatureBattle.friendRoom';
const RETRIES = 15; // about a minute of tries
let refused = false, retries = 0, retryTimer = null;
function saved() {
  try { return JSON.parse(sessionStorage.getItem(SAVE)); } catch { return null; }
}
function remember(token) {
  try { sessionStorage.setItem(SAVE, JSON.stringify({code, token})); } catch { /* storage blocked: no rejoin */ }
}
function forget() {
  try { sessionStorage.removeItem(SAVE); } catch { /* nothing saved */ }
}
function rejoin() {
  const room = saved();
  if (!room || refused || ws) return false;
  clearTimeout(retryTimer);
  connect(room.code, false, 0, room.token);
  return true;
}
// A phone that wakes up tries straight away instead of waiting for the next try
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && retries) rejoin();
});
function startOver() {
  clearTimeout(retryTimer);
  forget();
  refused = false;
  retries = 0;
}

function status(text) { $('status').textContent = text; }
function show(part) {
  $('lobby').hidden = part !== 'lobby';
  $('draft').hidden = part !== 'draft';
  $('fight').hidden = part !== 'fight';
}
const me = t => t === side ? 'You' : 'Your friend';

function showScore(score) {
  const friend = side === 'blue' ? 'red' : 'blue';
  $('score').hidden = false;
  $('score').innerHTML = `You <b>${score[side]}</b> · <b>${score[friend]}</b> Your friend` +
    (score.draw ? ` <span>(${score.draw} draw${score.draw > 1 ? 's' : ''})</span>` : '');
}

function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, b => CODE_LETTERS[b % CODE_LETTERS.length]).join('');
}

// token: rejoin with this player's secret token after a dropped connection
function connect(roomCode, create, tries = 0, token = '') {
  if (!SERVER) { status('Play a friend is not switched on yet: the room server still has to be set up.'); return; }
  ws?.close();
  code = roomCode;
  status(token ? 'The connection was lost. Reconnecting…' : create ? 'Making a room…' : 'Joining room ' + code + '…');
  const rejoining = token ? `&rejoin=${encodeURIComponent(token)}` : '';
  const socket = ws = new WebSocket(`${SERVER}/room/${code}?create=${create ? 1 : 0}&rules=${RULES_ID}${rejoining}`);
  socket.onmessage = event => {
    const msg = JSON.parse(event.data);
    // a room code that is already in use: try another one
    if (msg.t === 'error' && msg.reason === 'taken' && tries < 3) { connect(newCode(), true, tries + 1); return; }
    if (msg.t === 'error') { refused = true; if (msg.reason === 'expired') forget(); }
    handle(msg);
  };
  socket.onclose = () => {
    if (ws !== socket) return; // replaced by a newer connection
    ws = null;
    stopBattle();
    // Dropped in the middle of a match: try to get back in
    if (!refused && saved() && retries < RETRIES) {
      retries++;
      status('The connection was lost. Reconnecting…');
      retryTimer = setTimeout(rejoin, Math.min(1000 * retries, 5000));
      return;
    }
    show('lobby');
    showInvite(false);
    if (!$('status').dataset.keep) status('The connection was lost. Make or join a room to play again.');
    delete $('status').dataset.keep;
  };
}
function send(msg) { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg)); }

const ERRORS = {
  'no-room': 'There is no room with that code. Check the code with your friend.',
  full: 'That room already has two players.',
  taken: 'Could not make a room. Please try again.',
  version: 'Your game is a different version from the server. Reload the page (Ctrl+F5) and try again.',
  expired: 'The match ended while you were away. Make or join a room to play again.',
};

function handle(msg) {
  if (msg.t === 'error') {
    $('status').dataset.keep = '1';
    status(ERRORS[msg.reason] ?? 'Something went wrong.');
  } else if (msg.t === 'joined') {
    side = msg.side;
    retries = 0;
    remember(msg.token);
    if (side === 'blue') { status(`Your room code is ${code}. Send it to your friend, and keep this page open.`); showInvite(true); }
    else status('You joined! Getting your spins…');
    $('lobby').hidden = true;
  } else if (msg.t === 'left') {
    side = 'blue';
    stopBattle();
    show('none');
    $('score').hidden = true;
    status(`Your friend left. A friend can join again with code ${code}.`);
    showInvite(true);
  } else if (msg.t === 'draft') {
    startDraft(msg);
  } else if (msg.t === 'away') {
    status(`Your friend's connection dropped. Waiting up to ${msg.seconds} s for them to come back…`);
  } else if (msg.t === 'back') {
    status('Your friend is back!');
  } else if (msg.t === 'friendReady') {
    status(order.length && $('ready').disabled ? 'Your friend is ready too. Starting…' : 'Your friend is ready!');
  } else if (msg.t === 'battle') {
    playBattle(msg);
  }
}

// ===== DRAFT =====
function startDraft(msg) {
  showInvite(false);
  spins = msg.spins;
  // After a dropped connection the server sends back the order already set
  order = msg.order ?? spins.map((s, i) => s.name ? i : -1).filter(i => i >= 0);
  $('draftTitle').textContent = 'Battle ' + msg.battle;
  $('ready').disabled = Boolean(msg.ready);
  showScore(msg.score);
  show('draft');
  const orderStatus = () => {
    if (msg.ready) status('Waiting for your friend to be ready…');
    else status(msg.battle === 1 ? 'Your friend is here. Set your order!' : 'Set your order for the next battle.');
  };
  orderStatus();
  renderLineup();
  $('empties').innerHTML = spins.filter(s => !s.name).map(s =>
    `<li><b style="color:${rarityColor(s.rarity)}">${s.rarity}, Class ${s.cls}:</b> No creature has been assigned to this rarity and class yet.</li>`).join('');
  renderFriend(msg.friendSpins ?? []);
  const endsAt = Date.now() + msg.seconds * 1000;
  clearInterval(countdown);
  const tick = () => {
    const left = Math.ceil((endsAt - Date.now()) / 1000);
    $('timer').textContent = left > 0 ? `${left} s left` : '';
    if (left <= 0) clearInterval(countdown);
  };
  tick();
  countdown = setInterval(tick, 1000);
  // A new draft turns the wheels first. Back after a dropped connection (the
  // server sends the order already set), the spins are shown straight away.
  const run = ++spinRun;
  const turning = !('order' in msg);
  $('spinArea').hidden = !turning;
  $('orderArea').hidden = turning;
  if (!turning) return;
  status(msg.battle === 1 ? 'Your friend is here! Spinning the wheels…' : 'Spinning the wheels for the next battle…');
  const ready = $('ready').disabled;
  $('ready').disabled = true;
  showSpins(spins).then(() => {
    if (run !== spinRun) return; // a newer draft or the battle took over
    $('ready').disabled = ready;
    orderStatus();
    renderLineup();
    $('spinArea').hidden = true;
    $('orderArea').hidden = false;
  });
}

// ===== SPINNING THE WHEELS =====
// The server already picked the spins. The wheels show how, like Spin all in the
// main game: all rarity wheels turn, then each becomes its class wheel and turns.
let spinRun = 0;
async function showSpins(list) {
  const box = $('spinWheels');
  box.innerHTML = list.map((_, i) => `<div><b>Spin ${i + 1}</b>
    <div class="wheel"><svg viewBox="0 0 200 200"></svg></div><small></small></div>`).join('');
  const wheels = [...box.querySelectorAll('svg')], labels = [...box.querySelectorAll('small')];
  const picked = list.map(s => {
    const slices = classesFor(s.rarity);
    return {r: RARITIES.find(x => x.n === s.rarity), slices, c: slices.find(x => x.v === s.cls)};
  });
  for (const svg of wheels) drawWheel(svg, RARITIES);
  const seconds = reduced ? 0.35 : 2.4;
  $('spinNote').textContent = 'Rolling rarity…';
  void box.getBoundingClientRect(); // paint the start position before turning
  sfx.spinTicks(seconds);
  await Promise.all(picked.map(({r}, i) => spinTo(wheels[i], r)));
  picked.forEach(({r, slices}, i) => {
    labels[i].innerHTML = `<b style="color:${r.c}">${r.n}</b>`;
    const rotation = wheels[i].rot;
    drawWheel(wheels[i], slices);
    wheels[i].rot = rotation;
  });
  $('spinNote').textContent = 'Rolling class…';
  sfx.spinTicks(seconds);
  await Promise.all(picked.map(({c}, i) => spinTo(wheels[i], c)));
  picked.forEach(({c}, i) => {
    const name = list[i].name;
    labels[i].innerHTML += ` · ${c.n}<br>${name ? '<b>' + esc(name) + '</b>' : 'Empty'}`;
  });
  if (list.some(s => s.name)) sfx.gotCreature(); else sfx.nothing();
  $('spinNote').textContent = 'Your spins are in!';
  await new Promise(done => setTimeout(done, reduced ? 300 : 1000));
}

// The friend's creatures, in spin order: their fighting order stays secret.
function renderFriend(list) {
  const friendSide = side === 'blue' ? 'red' : 'blue';
  const found = list.filter(s => s.name);
  const empty = list.length - found.length;
  $('friendList').innerHTML = found.map(s => {
    const c = byName(s.name);
    const chips = abilityChips(c) || '<span class="chip ab">No special abilities: it just attacks</span>';
    return `<li style="--rc:${rarityColor(s.rarity)}">
      <img src="${teamSpriteUrl(s.name, friendSide)}" alt=""><span><b>${esc(s.name)}</b><small>${s.rarity} · ❤️ ${c.hp} HP · ⚔️ ${c.dmg} damage</small></span>
      <div class="fchips">${chips}</div>
    </li>`;
  }).join('') + (empty ? `<li class="fempty">${empty} empty spin${empty > 1 ? 's' : ''}</li>` : '');
}

function renderLineup() {
  $('lineup').innerHTML = order.map((i, n) => {
    const s = spins[i], c = byName(s.name);
    const chips = abilityChips(c) || '<span class="chip ab">No special abilities: it just attacks</span>';
    return `<li style="--rc:${rarityColor(s.rarity)}">
      <img src="${teamSpriteUrl(s.name, side)}" alt=""><span><b>${esc(s.name)}</b><small>${s.rarity} · ❤️ ${c.hp} HP · ⚔️ ${c.dmg} damage</small></span>
      <button type="button" data-move="${n}" data-by="-1" ${n === 0 ? 'disabled' : ''} aria-label="Move ${esc(s.name)} up">▲</button>
      <button type="button" data-move="${n}" data-by="1" ${n === order.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(s.name)} down">▼</button>
      <div class="fchips">${chips}</div>
    </li>`;
  }).join('') || '<li>Every spin was empty this time, so you have no creatures for this battle.</li>';
  for (const b of $('lineup').querySelectorAll('[data-move]')) b.disabled ||= $('ready').disabled;
}

$('lineup').addEventListener('click', event => {
  const b = event.target.closest('[data-move]');
  if (!b || $('ready').disabled) return;
  const n = Number(b.dataset.move), to = n + Number(b.dataset.by);
  [order[n], order[to]] = [order[to], order[n]];
  sfx.click();
  renderLineup();
  send({t: 'order', order}); // so the timer uses this order too
});

$('ready').onclick = () => {
  $('ready').disabled = true;
  renderLineup();
  send({t: 'ready', order});
  status('Waiting for your friend to be ready…');
};

// ===== BATTLE =====
function stopBattle() {
  clearInterval(timer);
  clearInterval(countdown);
  timer = null;
  useSeed(null);
}

function playBattle(msg) {
  stopBattle();
  spinRun++; // stop a draft that is still showing its wheels
  show('fight');
  $('timer').textContent = '';
  $('next').hidden = true;
  $('banner').className = 'banner';
  $('blueName').textContent = me('blue') + ' (Blue)';
  $('redName').textContent = me('red') + ' (Red)';
  status('Battle ' + msg.battle + '!');
  const g = setupBattle(msg.blue, msg.red, msg.seed);
  g.log = (html, cls) => log(html, cls || 'hit'); // battle lines without a style are plain hits
  $('log').innerHTML = '';
  log(`Battle ${msg.battle}: ${me('blue')} (Blue) against ${me('red')} (Red)!`, 'win');
  // Back after a dropped connection: skip the rounds already played
  const missed = Math.floor((msg.elapsed ?? 0) / ROUND_MS);
  for (let i = 0; i < missed && !g.over; i++) nextRound(g);
  renderStage(g, $('stage'));
  const round = () => {
    nextRound(g);
    renderStage(g, $('stage'));
    animateRound(g, ROUND_MS);
    if (g.over) finish(g, msg);
  };
  if (g.over) finish(g, msg);
  else { timer = setInterval(round, ROUND_MS); round(); }
}

function finish(g, msg) {
  stopBattle();
  // The server decided the winner. If this screen got something else, the two
  // games are different versions.
  if (g.result !== msg.result) status('This screen and the server disagree about the winner. Reload the page (Ctrl+F5).');
  const ban = $('banner');
  if (msg.result === 'draw') { ban.textContent = "It's a draw!"; sfx.draw(); }
  else { ban.textContent = msg.result === side ? 'You win!' : 'Your friend wins!'; (msg.result === side ? sfx.win : sfx.lose)(); }
  ban.className = 'banner on ' + (msg.result === 'draw' ? '' : msg.result);
  showScore(msg.score);
  if (msg.over) {
    const friend = side === 'blue' ? 'red' : 'blue';
    const verdict = msg.score[side] > msg.score[friend] ? 'You won the match!' : msg.score[side] < msg.score[friend] ? 'Your friend won the match.' : 'The match is a draw.';
    status(verdict + ' Press Play again for a rematch.');
  }
  $('next').textContent = msg.over ? 'Play again' : 'Next battle';
  $('next').hidden = false;
  if (msg.watched) $('next').click(); // pressed before the connection dropped
}

$('next').onclick = () => {
  $('next').hidden = true;
  send({t: 'next'});
  status('Waiting for your friend…');
};

// ===== INVITE LINK =====
// A link that opens this page and joins the room straight away: friend.html?room=CODE
function inviteLink() {
  const url = new URL(location.href);
  url.hash = '';
  url.searchParams.set('room', code);
  return url.href;
}
function showInvite(on) {
  $('invite').hidden = !on;
  $('inviteNote').textContent = '';
}
$('copyInvite').onclick = async () => {
  const link = inviteLink();
  try {
    // Phones open their share menu (messages, WhatsApp...); computers copy the link
    if (navigator.share) await navigator.share({title: 'Creature Battle', text: `Play Creature Battle with me! Room code ${code}`, url: link});
    else { await navigator.clipboard.writeText(link); $('inviteNote').textContent = 'Copied! Paste it in a message to your friend.'; }
  } catch (error) {
    if (error?.name === 'AbortError') return; // closed the share menu
    $('inviteNote').textContent = 'Copy this link: ' + link;
  }
};

// ===== LOBBY =====
$('make').onclick = () => { startOver(); connect(newCode(), true); };
$('joinForm').onsubmit = event => {
  event.preventDefault();
  const typed = $('code').value.trim().toUpperCase();
  if (!/^[A-Z2-9]{4}$/.test(typed)) { status('A room code has 4 letters or numbers.'); return; }
  startOver();
  connect(typed, false);
};
if (!SERVER) status('Play a friend is not switched on yet: the room server still has to be set up.');
else {
  // Opened from an invite link: join that room straight away, unless this tab
  // is already in that room (a reload in the middle of a match)
  const invited = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
  if (/^[A-Z2-9]{4}$/.test(invited) && saved()?.code !== invited) { startOver(); $('code').value = invited; connect(invited, false); }
  else rejoin();
}
