// ===== ROOM SERVER (Cloudflare Worker) =====
// Each room code gets its own small Durable Object, which runs one Room.
// Players connect with a WebSocket to /room/CODE.
import {Room} from './room.js';
import {RULES_ID} from '../src/match.js';

// Only the game's own pages may connect.
const ALLOWED_ORIGINS = ['https://rpcanter.github.io', 'http://localhost:5173', 'http://localhost:5174'];
const CODE = /^[A-Z2-9]{4}$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // The automatic deploy reads this to see whether the server is out of date
    if (url.pathname === '/version') return new Response(RULES_ID);
    const code = url.pathname.match(/^\/room\/([^/]+)$/)?.[1]?.toUpperCase();
    if (!code) return new Response('Creature Battle room server. Open the game to play.');
    if (!CODE.test(code)) return new Response('Bad room code', {status: 400});
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', {status: 426});
    if (!ALLOWED_ORIGINS.includes(request.headers.get('Origin'))) return new Response('Not allowed', {status: 403});
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
  },
};

export class GameRoom {
  constructor() {
    this.room = new Room({send: (ws, msg) => { try { ws.send(JSON.stringify(msg)); } catch { /* already closed */ } }});
  }

  async fetch(request) {
    const url = new URL(request.url);
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    const joined = this.room.join(server, {
      create: url.searchParams.get('create') === '1', rules: url.searchParams.get('rules'), rejoin: url.searchParams.get('rejoin'),
    });
    if (!joined) server.close(1000, 'refused');
    else {
      server.addEventListener('message', event => {
        if (typeof event.data !== 'string' || event.data.length > 2000) return;
        try { this.room.message(server, JSON.parse(event.data)); } catch { /* ignore bad messages */ }
      });
      const gone = () => this.room.leave(server);
      server.addEventListener('close', gone);
      server.addEventListener('error', gone);
    }
    return new Response(null, {status: 101, webSocket: client});
  }
}
