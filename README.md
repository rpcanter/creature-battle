# Creature Battle

A creature-collection team battle game that runs in the browser.

**Play it here:** https://rpcanter.github.io/creature-battle/

Build teams by spinning the rarity wheel and the class wheel (or by picking creatures), then watch them fight, one round every 1.5 seconds.

There are two modes:

- **You vs Computer:** use your spins to build a team, beat the computer stage after stage, earn coins and level up your pets.
- **Free battle:** build both the Blue and the Red team yourself.

## Files

| File | What it is |
| --- | --- |
| `src/data/roster.json` | All the creatures: rarity, class, HP, damage and abilities |
| `src/config.js` | Game settings: wheel odds, battle speed, You vs Computer numbers |
| `src/battle.js` | The battle rules |
| `src/campaign.js` | How the computer builds its team, and saving |
| `src/main.js` | The screen and buttons |
| `src/wheels.js` | Drawing and spinning the wheels |
| `src/sprites.js` | The pixel-art pictures of every creature |
| `src/stage.js` | The battle stage where the teams face each other |
| `src/sound.js` | The retro sound effects |
| `src/style.css` | How the game looks |
| `index.html` | The page itself |
| `roster-editor.html`, `src/editor.js` | A table for editing the creatures (with `npm run dev` only) |
| `tools/roster-plugin.js` | Lets the roster editor save to `roster.json` |
| `src/data/roster.schema.json` | Describes a creature, so VS Code can spot typos in `roster.json` |
| `tests/battle.test.js` | Automatic checks of the game rules |
| `DESIGN.md` | The design document with all the game rules |
| `GUIDE.md` | How to change the game and publish your changes |
| `AGENTS.md` | Instructions for AI helpers such as Codex and Claude |

## Run it on your own computer

You need [Node.js](https://nodejs.org) (the LTS version). Then, in the project folder:

```
npm install
npm run dev
```

Open the address it shows (usually http://localhost:5173). The page reloads by itself when you save a file. Run the tests with `npm test`.

Changes go in through pull requests: GitHub runs the tests, and when a pull request is merged into `main` it builds the game and publishes it. See `GUIDE.md`.
