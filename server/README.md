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

## How it stays up to date

After every merge to `main`, GitHub runs **Room server**
(`.github/workflows/room-server.yml`). It compares the game's *rules fingerprint*
with the live server's (`/version` on the server) and deploys the server only
when they differ.

The fingerprint (`tools/rules-id.js`) is made from every file that decides a
friend battle: the creatures (`src/data/roster.json`), `src/config.js`, the battle
rules and the room code. So:

- **Changes to creatures, settings or battle rules:** the server is deployed
  automatically, about a minute after the merge.
- **Changes to looks, sounds, single player or docs:** the server is left alone,
  so matches that are being played carry on.

Between the website updating and the server updating, a new match may say
"Your game is a different version from the server" for a minute. Reloading the
page after that fixes it.

The deploy needs a Cloudflare key saved in GitHub as the secret
`CLOUDFLARE_API_TOKEN`:

1. In Cloudflare, open **My Profile → API Tokens → Create Token** and use the
   **Edit Cloudflare Workers** template. Under *Account Resources* pick this
   account, under *Zone Resources* pick **All zones**. Create it and copy the key
   (Cloudflare shows it only once).
2. In GitHub, open the repository's **Settings → Secrets and variables → Actions →
   New repository secret**. Name: `CLOUDFLARE_API_TOKEN`, Secret: the key.

If the secret is missing, the Room server run fails with a message saying so.
You can always deploy by hand: `npm run deploy` in this folder (after
`npx wrangler login`).

## Put it online by hand

1. Make a free Cloudflare account at https://dash.cloudflare.com/sign-up (a parent's account).
2. In this folder run `npx wrangler login`. A browser window asks you to allow access.
3. Run `npm run deploy`. At the end it prints the address, something like
   `https://creature-battle-rooms.YOUR-NAME.workers.dev`.
4. In `src/config.js`, set `FRIEND_SERVER` to that address with `wss://` instead of
   `https://`.

## Cost

The free plan allows 100,000 requests a day; a whole match uses only a few dozen.
If a daily limit is ever reached, rooms stop working until the next day: it never
bills anything on the free plan.
