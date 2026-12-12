# How to change the game

The game is split into a few files, each with one job. Every change that lands on `main` is tested, built and goes live at https://rpcanter.github.io/creature-battle/ a couple of minutes later. If a test fails, the live game doesn't change, so a mistake can't break it.

## Setting up your computer (once)

1. Install [Node.js](https://nodejs.org) (the LTS version).
2. Open a terminal in your copy of the project (the folder with `package.json`).
3. Run `npm install`. This downloads Vite (runs the game while you work) and Vitest (runs the tests) into a `node_modules` folder. That folder is never uploaded to GitHub.

## Every time you work on the game

```
npm run dev
```

Open the address it shows (usually http://localhost:5173). Leave it running: whenever you save a file, the page updates by itself. Press **Ctrl+C** in the terminal to stop it.

Before you push, run the tests:

```
npm test
```

All green means the game rules still work. A red test tells you which rule broke.

## Where things are

| I want to change… | File |
| --- | --- |
| A creature's stats, class or abilities, or add a creature | `src/data/roster.json` (or the roster editor) |
| Wheel odds, battle speed, You vs Computer numbers | `src/config.js` |
| How a fight works | `src/battle.js` |
| How the computer builds its team, or saving | `src/campaign.js` |
| What's on the screen, buttons | `src/main.js` and `index.html` |
| A creature's picture | `src/sprites.js` |
| The battle stage animations | `src/stage.js` |
| Colours and layout | `src/style.css` |

## Creatures: `src/data/roster.json`

One creature per line:

```json
{"name": "Boar", "rarity": "Rare", "hp": 50, "dmg": 2, "cls": 2},
```

- **Add a creature:** copy a line, paste it below and change the values. Every line ends with a comma except the last one.
- **Rarity** must be spelt exactly like one on the wheel: `Common`, `Uncommon`, `Rare`, `Epic`, `Legendary`, `Exotic`, `Mythic` or `Eternal`.
- **Class** is `1`, `2`, `3`, or `null` for "not chosen yet". A creature with `null` never comes out of the wheels.
- **Abilities** go at the end. `chance` 1 means 100%, 0.25 means 25%:

```json
{"name": "Wolf", "rarity": "Rare", "hp": 30, "dmg": 6, "cls": 2, "freeze": {"rounds": 2, "chance": 0.25}},
```

The abilities the game knows: `burn`, `freeze`, `blizzard` and `venom` (`rounds`, `chance`; venom also `damage`), `flashbang` and `darkMagic` (`chance`), `pounce`, `grab`, `strangle` and `slam` (`chance`, optional `cooldown`), `thorns` (damage number), `rebirth` (share of HP, for example 0.25) and `mirror` (`cooldown`).

### The roster editor

With `npm run dev` running, open http://localhost:5173/roster-editor.html. Click **Open roster.json**, pick `src/data/roster.json` in your project folder, change things in the table and click **Save roster.json**. Saving straight to the file works in Chrome and Edge; other browsers download a new `roster.json` that you put in place of the old one.

## Creature pictures: `src/sprites.js`

Each creature is drawn as 16 rows of 16 letters. Every letter is a colour from the sprite's `pal` (palette), and a dot `.` is see-through. This is part of the Slime:

```js
'......kkkk......',
'....kkllllkk....',
'...kllwwlllgk...',
// k = outline, l = light green, g = green, w = white shine
```

- **Change a creature:** edit its letters, or change a colour in its `pal`.
- **New creature:** copy a sprite, rename it to the creature's exact name and draw. Creatures face right; Red's are flipped automatically.
- **Draw it instead:** use a free pixel editor such as Piskel (piskelapp.com) at 16 × 16, then ask Codex or Claude to turn the picture into letters.

A new creature without a sprite shows a grey question mark, and `npm test` reminds you it's missing.

## Settings: `src/config.js`

- `RARITIES` and `CLASSES`: the wheel odds (`p:` is the percentage) and colours.
- `ROUND_MS = 1500`: time between rounds in milliseconds.
- You vs Computer: `START_SPINS`, `SPINS_PER_WIN`, `cpuSpins`, `PET_BOOST`, `UPGRADE_COST`, `ELIMINATION_COINS` and so on. Each has a comment saying what it does.

## The tests: `tests/battle.test.js`

Each test checks one rule, for example "Burning starts next round and doesn't stack" or "the wheels use the exact odds". When you change a rule on purpose (say Yeti's Freeze becomes 4 rounds), a test may fail because it still expects the old rule. Update that test so it describes the new rule.

When you add a new ability, add a test for it too. You can ask Codex or Claude: "add a test for the new ability".

## If the game stops working after a change

- **Yellow message at the top of the page**, for example "Boar has an unknown rarity…": that creature is left out until you fix its line. The rest of the game still works.
- **Red error screen from Vite while `npm run dev` runs:** it names the file and line. In `roster.json` this is usually a missing comma or quote mark.
- For more detail, press **F12** in the browser and open the **Console** tab.

## Publishing

Commit and push to `main` (or merge a pull request). GitHub runs the tests, builds the game and publishes it. You can watch it under the **Actions** tab on GitHub: a green tick means it's live, a red cross means a test failed and the live game didn't change.

Editing a file straight on github.com still works: the same checks run when you commit.

## Keep the design document up to date

When you change a rule, update `DESIGN.md` too, so the document and the game agree.
