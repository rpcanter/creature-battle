# Instructions for AI coding helpers (Codex, Claude and others)

This is a 14-year-old's game. He designs it; you help build it. `DESIGN.md` is his design document and the source of truth for the rules.

## Rules that must not change unless he asks

- **Wheel odds are exact** (`src/config.js`): rarity Common 29, Uncommon 25, Rare 15, Epic 13.5, Legendary 10, Exotic 5, Mythic 1, Eternal 0.5; class 50 / 30 / 10 / 10 where an eligible Class 4 exists in that rarity, otherwise 60 / 30 / 10. Admin pets are manual picks in Free battle and Admin runs only.
- **Never invent a class** for a creature. `cls: null` means "not chosen yet".
- **Empty wheel pools stay empty.** If a rarity and class have no creature, show "No creature has been assigned to this rarity and class yet." Never substitute another creature.
- **Don't change existing stats** (HP, damage, abilities) without being asked.
- **Effects:** Burning and Freeze don't stack; landing again resets the rounds left. New effects land after the attacks and start working next round.
- **Rounds take 1.5 seconds** (`ROUND_MS`) at normal speed. The 2× and 4× speed buttons and Skip to result only change how fast rounds are shown, never `ROUND_MS` or the rules.
- The deck tracker is separate from this game.

## How the code is organised

- `src/data/roster.json`: creatures, one per line. Keep that format (the roster editor reads and writes it).
- `src/data/roster.schema.json`: JSON schema for the roster. When you add an ability or a field, add it here and in the editor (`src/editor.js`) and the save check (`tools/roster-plugin.js`).
- `roster-editor.html`, `src/editor.js`, `tools/roster-plugin.js`: the roster editor. It saves through the dev server, so it is never part of the build.
- `src/check-roster.js`: the roster typo check, shared by the game, the editor and the dev server.
- `src/config.js`: all tunable numbers.
- `src/battle.js`: battle rules only, **no DOM code**, so the tests can run it.
- `src/rng.js`: every chance in the battle rules uses `random()` from here, never `Math.random()` directly, so a friend match can replay the same battle from a shared seed (`useSeed`).
- `src/campaign.js`: computer team drafting and saving (no DOM).
- `src/main.js`: screen, buttons and game flow. Spins run in the pop-up `#spinDialog` (`openSpinDialog`, `showReveal`); the inventory, perks and auto-sell are panels opened from the panel bar (`showPanels`, one open at a time); Saves / New run, upgrade costs, history and Wheels & odds sit in its **More** menu (`#moreMenu`). `phase()` says what the player is doing (setup, prep, fighting, paused, over); on narrow screens `#controls` is a fixed bar at the bottom that shows only the buttons for that phase. Tapping a creature's picture opens its info card (`#infoDialog`, `openInfo`, `renderInfo`), which reuses `abilityChips` and `statusChips`.
- `src/sprites.js`: 16 x 16 pixel-art sprites (letters + palette). Every roster creature needs one; the tests check this.
- `src/sound.js`: retro sound effects made with the Web Audio API (no sound files). Played from `src/stage.js` (battle events) and `src/main.js` (spins, results, the sound button).
- `src/stage.js`: battle stage. It only displays `g.events` and member state from battle.js; it never changes the fight. `effectIcons` lists the effect icons under each creature; add a line there when you add a new effect.
- `src/ability-text.js`: the ability descriptions (chips), shared by the game and the Play a friend order screen.
- `src/title.js`, `src/assets/title/`: the animated title screen (8 PNG frames of 320 x 180, drawn in Pixelwright). It shows once per browser tab. A new player then starts a first match at once, with tips (`TIPS`, `showTip` in `src/main.js`; `nextTip` in `src/campaign.js` picks the tip). To change the art, replace the frames with new ones of the same size.
- `src/battle-result.js`: counts your pets' damage and coins per battle for the result screen (no DOM; `showResult` in `src/main.js` shows it).
- `src/battle-log.js`: the battle log with its "Key moments only" filter, shared by both pages.
- `friend.html`, `src/friend.js`: the Play a friend page. `src/match.js` holds the friend match rules (spins, battle setup, `RULES_ID`), shared with the room server in `server/` (Cloudflare Worker, see `server/README.md`). After a merge, `.github/workflows/room-server.yml` redeploys the server when the rules fingerprint (`tools/rules-id.js`, `RULE_FILES`) changes. If battle.js or match.js start importing a new file, add it to `RULE_FILES` (a test checks this).
- `tests/battle.test.js`: Vitest tests of the rules.

## When you change something

1. Work on a new branch from an up-to-date `main`, never on `main` itself: `main` is protected and only accepts pull requests whose tests pass. Open a pull request when the change is ready. Run `npm install` first if `node_modules` is missing.
2. Run `npm test`. All tests must pass before you commit.
3. If you change or add a rule, add or update a test for it.
4. Update `DESIGN.md` when a rule changes, and `GUIDE.md` when the way to edit the game changes.
5. Keep the code readable for a beginner: plain JavaScript, short comments that say *why*, no new frameworks or libraries without asking.
6. Run `npm run build` to check the production build works.
7. One change per pull request, with a title that says what changed for the player (for example "Add Wolf" or "Make Freeze last 3 rounds"). Pull requests are squash-merged, so the title becomes the commit on `main`.
