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

## Trying a creature

In You vs Computer, open **More → Saves / New run** and tick **Admin**
before choosing lives. Open **Admin tools**, select a pet and level, then **Spawn for Blue** or **Spawn for Red**. **Choose from all creatures** opens the bottom picker. Both places use the same level. Clear Blue moves pets to reserve. Clear Red removes the bot’s current team.
Admin pets equip automatically if there is space. Otherwise use **Swap with** in the inventory.
Ranged works from level 0. Level 3 unlocks other abilities. Use **Set wave** or **Spawn coins** before battle. Pause to switch saves. Each match keeps its own
spawning setting and progress in the same browser.

In **Creatures**, use **Add all to Blue**, **Add all to Red** or **Add all to both**
in Free battle. Existing pets stay in front. Rarity filters do not limit this action.
In Admin runs, add all to Blue at the selected level. Extra pets enter reserve.
The base Dragon stays at level 2 or below so you get all three forms.

## Reward codes

Open **More → Redeem code** in the game. The Christmas reward unlocks Santa and Elf.
Redeem Admin before using Admin creatures or starting an Admin save.

In the local roster editor, expand **Reward codes**. Click **Add code**, enter
a label and code, select Admin or one or more Code pets and click **Save codes**.
Save a new Code creature in the roster first. Untick **Enabled** and save codes
to disable new claims. Leave an existing code blank to keep it. The editor
stores hashes in src/data/codes.json, so keep a separate copy of the codes.
This browser-based game unlock does not provide secure access control.

Set **Chance %** separately for Jolly Ride and Naughty List from 0 to 100.
Older settings start at 100%. Jolly Ride rolls once at the end of each round from any position when another living teammate needs healing. Naughty List rolls on a landed hit.
Edit **Jolly Ride** for healing as a percent of each living ally's maximum HP.
Edit **Naughty List** for the extra hit damage from coal.

## Where things are

| I want to change… | File |
| --- | --- |
| A creature's stats, class or abilities, or add a creature | `src/data/roster.json` (or the roster editor) |
| Wheel odds, battle speed, You vs Computer numbers | `src/config.js` |
| How a fight works | `src/battle.js` |
| How the computer builds its team, or saving | `src/campaign.js` |
| What's on the screen, buttons | `src/main.js` and `index.html` |
| The "How to play" steps | `src/main.js`, search for `HOW TO PLAY` |
| The tips in a new player's first two waves | `src/main.js`, search for `TIPS FOR NEW PLAYERS` |
| A creature's picture | `src/sprites.js` |
| The battle stage animations | `src/stage.js` |
| Sound effects | `src/sound.js` |
| Colours and layout | `src/style.css` |

## Creatures: `src/data/roster.json`

One creature per line:

```json
{"name": "Boar", "rarity": "Rare", "hp": 50, "dmg": 2, "cls": 2},
```

- **Add a creature:** copy a line, paste it below and change the values. Every line ends with a comma except the last one.
- **Rarity** must be spelt exactly like one on the wheel: `Common`, `Uncommon`, `Rare`, `Epic`, `Legendary`, `Exotic`, `Mythic` `Eternal` or `Admin` (Free battle or Admin spawning only).
- **Class** is `1`, `2`, `3`, `4`, or `null` for "not chosen yet". A creature with `null` never comes out of the wheels.
- Adding a Class 4 wheel creature automatically moves 10% from Class 1 to Class 4 for that rarity. Removing the last one puts it back.
- **Abilities** go at the end. `chance` 1 means 100%, 0.25 means 25%:

```json
{"name": "Wolf", "rarity": "Rare", "hp": 30, "dmg": 6, "cls": 2, "freeze": {"rounds": 2, "chance": 0.25}},
```

Choose **Back from the Dead** to adjust activation chance, revived HP and cooldown in rounds. Peanut starts with 20% activation, 50% HP and a five-round cooldown. The effect can revive allies anywhere in the lineup. Its owner also gets one ghost life per fight with double HP, normal damage and 10% basic attack dodge.

Choose **Shadow Slash** to set activation chance, dodge chance, hidden rounds and cooldown rounds. The defaults are 20%, 100%, 2 and 3. It unlocks at level 3 in You vs Computer.

Choose **Ranged** and edit **Second position damage %** (default 25%). In JSON, `"ranged": 0.25` means 25% damage. The 50% miss chance is separate.

The other abilities the game knows: `burn`, `freeze`, `blizzard` and `venom` (`rounds`, `chance`; venom also `damage`), `flashbang`, `darkMagic` and `infection` (`chance`), `pounce`, `grab`, `strangle` and `slam` (`chance`, optional `cooldown`), `raiseDead` (share of each ally’s maximum HP, default 0.2 or 20% in the editor), `thorns` (base damage plus 1 per level above 3), `rebirth` (share of HP, for example 0.25) and `mirror` (`cooldown`).

In the editor, choose **Fire Ball** and set its chance (default 25%).
In JSON, use `"fireBall": {"chance": 0.25}`.

### The roster editor

With `npm run dev` running, click **Roster editor** in the local game header, or open http://localhost:5173/roster-editor.html in your browser.

- **Change** anything in the table and click **Save**. It goes straight into `src/data/roster.json`, and the game tab reloads by itself with the new numbers.
- **Add creature** puts an empty row at the bottom. Give it a name and stats. Its class starts as Unassigned, and it shows a question mark until you draw its sprite.
- **✕** deletes a creature when you save.
- Mistakes such as a missing name or two creatures with the same name are caught before saving, and nothing is saved until they're fixed.

The editor is a tool for your own computer only: it isn't on the published website. Saving changes only the file in your project; publish it the usual way, with a branch and a pull request.

### Editing roster.json by hand

Open the project folder in VS Code and edit `src/data/roster.json`. VS Code uses `src/data/roster.schema.json` to underline mistakes (a typo in a rarity or an ability, a missing `hp`) and to suggest field names as you type. Hover over a field to see what it does. If you add a new ability to the game, add it to the schema too (`npm test` reminds you).

### New pet abilities

Choose **Play**, **Flight**, **Eat**, **MEOW** or **Too Cute** in either
ability slot. Set the trigger chance as a percentage. Cooldowns count
rounds after a trigger. Eat also has a damage multiplier and a duration.
MEOW has a stun duration. Too Cute is limited to one success per wave.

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

## Sound effects: `src/sound.js`

The sounds are made by the browser, like an old games console: short beeps and bursts of noise, with no sound files. Each sound is a few lines, for example the chime when a spin gets a creature:

```js
export const gotCreature = () => tune([[784, 0.08], [1175, 0.2]], 'square', 0.28);
//                                     note in Hz, length in seconds   wave    volume
```

- **Higher or lower:** change the numbers in Hz (440 is the A above middle C; double it to go an octave up).
- **Longer or shorter:** change the seconds.
- **Different feel:** the wave `'square'` sounds buzzy and retro, `'triangle'` soft, `'sine'` pure, `'sawtooth'` harsh.
- **Overall volume:** `VOLUME` at the top of the file.

Players can turn sound off with the button under the round counter; the game remembers their choice.

## Settings: `src/config.js`

- `RARITIES` and `CLASSES`: the wheel odds (`p:` is the percentage) and colours.
- `ROUND_MS = 1500`: time between rounds in milliseconds.
- You vs Computer: `START_SPINS`, `SPINS_PER_WIN`, `cpuSpins`, `PET_BOOST`, `UPGRADE_COST`, `ELIMINATION_COINS` and so on. Each has a comment saying what it does.

Perk costs, percentages, duration in waves and slot prices are in `PERKS` and `PERK_SLOTS` in `src/config.js`.

## The tests: `tests/battle.test.js`

Each test checks one rule, for example "Burning starts next round and doesn't stack" or "the wheels use the exact odds". When you change a rule on purpose (say Yeti's Freeze becomes 4 rounds), a test may fail because it still expects the old rule. Update that test so it describes the new rule.

When you add a new ability, add a test for it too. You can ask Codex or Claude: "add a test for the new ability".

## If the game stops working after a change

- **Yellow message at the top of the page**, for example "Boar has an unknown rarity…": that creature is left out until you fix its line. The rest of the game still works.
- **Red error screen from Vite while `npm run dev` runs:** it names the file and line. In `roster.json` this is usually a missing comma or quote mark.
- For more detail, press **F12** in the browser and open the **Console** tab.

## Making a change: branch, pull request, done

`main` is the live game, so nobody pushes to it directly. Every change goes on its own **branch**, then into `main` through a **pull request** (PR). GitHub runs the tests on the PR and only lets it in when they pass.

1. **Start a branch** named after the change, for example `add-wolf` or `faster-rounds`:
   ```
   git switch main
   git pull
   git switch -c add-wolf
   ```
   Codex does this for you when you ask it for a change.
2. **Make the change**, try it with `npm run dev`, and run `npm test`.
3. **Commit and push** the branch: `git push -u origin add-wolf`.
4. **Open a pull request** on GitHub (it shows a yellow "Compare & pull request" button), or let Codex open it. Then click **Enable auto-merge**.
5. **Wait about a minute.** The tests run. When they pass, the PR merges by itself, the branch is deleted and the game goes live a minute later. Codex's reviewer may also leave comments: read them, they are often right.

If a test fails, the PR stays open and the live game doesn't change. Fix it on the same branch and push again; the tests run again.

**Editing on github.com:** when you commit, GitHub asks you to **create a new branch and start a pull request**. Choose that, then enable auto-merge as above.

**Emergency:** you can still merge a PR without waiting for the tests (GitHub offers to "bypass rules" when you merge). Only do that if the live game is broken and you know the fix is right.

You can watch the tests and the publishing under the **Actions** tab on GitHub: a green tick is good, a red cross means something failed.

## Keep the design document up to date

When you change a rule, update `DESIGN.md` too, so the document and the game agree.

## Pet names

In You vs Computer, open the inventory before fighting. Choose **Name** or **Rename** on an owned pet. Save a blank name to reset it. Names belong to this save only.

## Write game texts

Open [Texts in the local roster editor](http://127.0.0.1:5173/roster-editor.html#texts) while the dev server runs. Choose **Add text**, optionally give it a title, then write your message. Edit existing messages in place or use **Remove text**. Choose **Save texts** to save the whole list separately from the roster. Check **More → Texts** in the game. Include `src/data/texts.json` in a pull request to publish changes. Everything you put there will be public.
