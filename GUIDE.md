# How to change the game

The whole game is one file, `index.html`. Every change you save on GitHub goes live at
https://rpcanter.github.io/creature-battle/ about a minute later.

## The quickest way: edit on the GitHub website

1. Open `index.html` in the project on GitHub.
2. Click the pencil icon ("Edit this file").
3. Make your change.
4. Click **Commit changes**, write a short note about what you changed (for example "Give Boar class 1"), and confirm.
5. Wait about a minute, then reload the game page.

Made a mistake? Every saved version is kept. Open the file's **History** to see old versions and copy back the bit that worked.

## Where things are in `index.html`

Scroll down to the line `// ===== CREATURE ROSTER =====`. Everything below is the game's data, and it's the easiest place to start.

### Give a creature a class

Find the creature and change `cls:null` to `cls:1`, `cls:2` or `cls:3`:

```js
{name:'Boar',         rarity:'Rare',      hp:50,   dmg:2,  cls:1},
```

It can now come out of the wheels.

### Change HP or damage

Change the numbers after `hp:` and `dmg:`.

### Add a new creature

Copy a line, paste it below, and change the values. Keep the comma at the end of the line.

```js
{name:'Wolf',         rarity:'Rare',      hp:30,   dmg:6,  cls:2},
```

The rarity must be spelt exactly like one on the wheel: `Common`, `Uncommon`, `Rare`, `Epic`, `Legendary`, `Exotic`, `Mythic` or `Eternal`.

### Give a creature Burning or Freeze

Add `burn:{...}` or `freeze:{...}` at the end of its line. `chance:1` means 100%, `chance:0.25` means 25%.

```js
{name:'Wolf', rarity:'Rare', hp:30, dmg:6, cls:2, freeze:{rounds:2, chance:0.25}},
```

### Change the wheel odds

Just below the roster you'll find `RARITIES` and `CLASSES`. The `p:` numbers are the percentages. Each list must still add up to 100.

### Change the battle speed

`const ROUND_MS = 1500;` is the time between rounds in milliseconds. 1500 is 1.5 seconds.

### Make You vs Computer easier or harder

Just below `ROUND_MS` you'll find three settings:

```js
const START_SPINS = 6;                  // your spins on level 1
const SPINS_PER_WIN = 3;                // extra spins after each level you win
const cpuSpins = level => 2 + 4 * level; // computer's spins on each level
```

More spins for you makes it easier. A bigger number in `cpuSpins` makes the computer stronger. For example `level => 5 * level` gives it 5 spins on level 1, 10 on level 2 and 15 on level 3.

## If the game stops working after a change

The game shows a yellow message at the top of the page saying what's wrong:

- **"The game hit an error … (index.html line 180)"**: usually a missing comma, quote mark or bracket. Look at that line and the one above it.
- **"Boar has an unknown rarity …"** (or a wrong class, missing HP and so on): that creature is left out of the game until you fix its line. The rest of the game still works.

For more detail, press **F12** in the browser and open the **Console** tab.

## Testing before you publish

Download `index.html`, edit it in a text editor (VS Code is free and good), and double-click it to try your change. When it works, upload it to GitHub with **Add file → Upload files**.

## Keep the design document up to date

When you change a rule, update `DESIGN.md` too, so the document and the game agree.
