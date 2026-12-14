# Play a friend: the room server

The game itself stays on GitHub Pages. Live matches need one small extra piece:
this room server, which runs on Cloudflare's free plan. It holds the rooms, spins
the creatures and decides each battle with the same rule files as the game
(`src/battle.js`, `src/match.js`), so nobody can cheat by changing their own copy.

- `room.js`: one match room (plain JavaScript, tested in `tests/friend-room.test.js`).
- `worker.js`: connects rooms to players over WebSockets (one Durable Object per room code).
- `wrangler.toml`: Cloudflare settings.

## Try it on your own computer

    cd server
    npm install
    npm run dev

Then start the game (`npm run dev` in the main folder) and open
`http://localhost:5173/friend.html?server=ws://127.0.0.1:8787` in two browser
tabs: make a room in one and join it from the other.

## Put it online (once)

1. Make a free Cloudflare account at https://dash.cloudflare.com/sign-up (a parent's account).
2. In this folder run `npx wrangler login`. A browser window asks you to allow access.
3. Run `npm run deploy`. At the end it prints the address, something like
   `https://creature-battle-rooms.YOUR-NAME.workers.dev`.
4. In `src/config.js`, set `FRIEND_SERVER` to that address with `wss://` instead of
   `https://`, for example `'wss://creature-battle-rooms.YOUR-NAME.workers.dev'`.
   Open a pull request with that change. Once it is merged, Play a friend works on
   the live site.

## When you change creatures or rules

The server must run the same creatures and settings as the game, or the same seed
could give a different battle. The game checks this: if they don't match, players
see "Your game is a different version from the server". After a change to the
roster, `src/config.js` or the battle rules is merged, run `npm run deploy` here again.

## Cost

The free plan allows 100,000 requests a day; a whole match uses only a few dozen.
If a daily limit is ever reached, rooms stop working until the next day: it never
bills anything on the free plan.
