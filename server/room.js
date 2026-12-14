// ===== ONE FRIEND MATCH ROOM =====
// Plain JavaScript, no Cloudflare code, so tests/friend-room.test.js can run it.
// server/worker.js connects it to real players.
//
// How a match goes:
// 1. The host makes a room and gets a code; the guest joins with it.
// 2. Draft: the server spins MATCH_SPINS creatures for each player.
// 3. Each player sets their order and presses Ready (or the timer runs out).
// 4. The server picks a seed, plays the battle to find the winner, and sends both
//    teams and the seed. Both screens then show that same battle.
// 5. When both have watched it, the next draft starts. First to MATCH_WINS wins.
import {MATCH_SPINS, MATCH_WINS, MATCH_MAX_BATTLES, ORDER_SECONDS} from '../src/config.js';
import {spinCreature, playOut, RULES_ID} from '../src/match.js';

export class Room {
  // send(conn, message) delivers to one player; later(fn, ms) starts a timer and
  // returns a function that cancels it.
  constructor({send, later = (fn, ms) => { const id = setTimeout(fn, ms); return () => clearTimeout(id); }, seed = () => Math.random() * 2 ** 32 >>> 0}) {
    Object.assign(this, {sendTo: send, later, newSeed: seed});
    this.players = [];
    this.reset();
  }

  reset() {
    this.score = {blue: 0, red: 0, draw: 0};
    this.battle = 0;
    this.phase = 'waiting'; // waiting -> draft -> watching -> (draft again | over)
    this.cancelTimer?.();
  }

  send(player, msg) { this.sendTo(player.conn, msg); }
  sendAll(msg) { for (const p of this.players) this.send(p, msg); }
  find(conn) { return this.players.find(p => p.conn === conn); }

  // create: true for the host. Returns false if the player was turned away.
  join(conn, {create, rules}) {
    const refuse = (reason) => { this.sendTo(conn, {t: 'error', reason}); return false; };
    if (rules !== RULES_ID) return refuse('version');
    if (create && this.players.length) return refuse('taken');
    if (!create && !this.players.length) return refuse('no-room');
    if (this.players.length >= 2) return refuse('full');
    const side = create ? 'blue' : 'red';
    const player = {conn, side, spins: [], order: [], ready: false, next: false};
    this.players.push(player);
    this.send(player, {t: 'joined', side});
    if (this.players.length === 2) this.startDraft();
    return true;
  }

  leave(conn) {
    const player = this.find(conn);
    if (!player) return;
    this.players = this.players.filter(p => p !== player);
    this.reset();
    // The match can't go on alone. The one left over waits as host for a new friend.
    for (const p of this.players) { p.side = 'blue'; this.send(p, {t: 'left'}); }
  }

  message(conn, msg) {
    const player = this.find(conn);
    if (!player || !msg || typeof msg !== 'object') return;
    if (msg.t === 'order' && this.phase === 'draft' && !player.ready) {
      // Each move is sent straight away, so the timer starts the battle with the order on screen
      player.order = this.checkOrder(player, msg.order);
    } else if (msg.t === 'ready' && this.phase === 'draft' && !player.ready) {
      player.order = this.checkOrder(player, msg.order);
      player.ready = true;
      for (const p of this.players) if (p !== player) this.send(p, {t: 'friendReady'});
      if (this.players.every(p => p.ready)) this.fight();
    } else if (msg.t === 'next' && (this.phase === 'watching' || this.phase === 'over')) {
      player.next = true;
      if (this.players.length === 2 && this.players.every(p => p.next)) {
        if (this.phase === 'over') this.reset();
        this.startDraft();
      }
    }
  }

  // Only accept an order made of this player's own spins, each used once.
  checkOrder(player, order) {
    const own = player.spins.map((s, i) => s.name ? i : -1).filter(i => i >= 0);
    if (!Array.isArray(order)) return own;
    const picked = [...new Set(order)].filter(i => own.includes(i));
    return [...picked, ...own.filter(i => !picked.includes(i))];
  }

  startDraft() {
    this.battle++;
    this.phase = 'draft';
    for (const p of this.players) {
      p.spins = Array.from({length: MATCH_SPINS}, spinCreature);
      p.order = this.checkOrder(p, null);
      p.ready = p.next = false;
      this.send(p, {t: 'draft', battle: this.battle, spins: p.spins, score: this.score, seconds: ORDER_SECONDS});
    }
    this.cancelTimer?.();
    this.cancelTimer = this.later(() => { if (this.phase === 'draft') this.fight(); }, ORDER_SECONDS * 1000);
  }

  fight() {
    this.cancelTimer?.();
    const team = side => {
      const p = this.players.find(x => x.side === side);
      return p.order.map(i => p.spins[i].name);
    };
    const blue = team('blue'), red = team('red'), seed = this.newSeed();
    const result = playOut(blue, red, seed);
    this.score[result]++;
    const over = this.score.blue >= MATCH_WINS || this.score.red >= MATCH_WINS || this.battle >= MATCH_MAX_BATTLES;
    this.phase = over ? 'over' : 'watching';
    this.sendAll({t: 'battle', battle: this.battle, blue, red, seed, result, score: this.score, over});
  }
}
