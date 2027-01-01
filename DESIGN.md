# Creature Battle Game --- Current Design Document

*Last updated: 12 December 2026*

## 1. Game overview

The game is a creature-collection and team-battle game. Players build
two teams, **Blue** and **Red**, by adding creatures manually or by
using two weighted wheels:

1.  A **rarity wheel** chooses a creature rarity.
2.  A **class wheel** chooses a class within that rarity.

The teams then fight in rounds. The first living creature on each team fights the other. Creatures can have special
abilities such as Burning or Freeze.

The game is intended to run as a standalone HTML game in a browser if
automatic round timing is required. The desired automatic battle speed
is **one round every 1.5 seconds**. An in-chat version can instead use a
manual **Next Round** control because it cannot reliably run a
continuous timer.

The deck tracker is a separate feature and should remain separate from
the battle game so that battles do not change deck counts.

------------------------------------------------------------------------

## 2. Teams and team management

There are two teams:

-   **Blue Team**
-   **Red Team**

Each team can contain multiple copies of the same creature.

Players should be able to:

-   Add a creature to either team.
-   Remove an individual creature from either team.
-   See every creature currently on each team.
-   See each creature's current HP during battle.
-   See the team's combined current HP and maximum HP.
-   See a team HP bar.

The team HP bar represents the sum of the current HP of all living team
members compared with the sum of their maximum HP.

Team changes should be made before a battle starts. Once a battle is
running, team changes should be locked until the battle is reset.

------------------------------------------------------------------------

## 3. Creature rarity

Every creature has one rarity. The rarity wheel uses these exact
probabilities:

  Rarity          Chance
  ----------- ----------
  Eternal           0.5%
  Mythic              1%
  Exotic              5%
  Legendary          10%
  Epic             13.5%
  Rare               15%
  Uncommon           25%
  Common             29%
  **Total**      **99%**

**Open question:** these odds add up to 99%, not 100%. Until it is
decided where the missing 1% goes, the game uses the odds relative to
each other (so Common is 29 out of 99). Before December 2026 the missing
1% went to Eternal by mistake, making Eternal a 1.5% chance.

The wheel should be a visible, animated spinning wheel with coloured
slices. It must use the probabilities above to determine the result; the
displayed percentages are not merely decorative.

Better creatures should generally be rarer.

------------------------------------------------------------------------

## 4. Class wheel

After the rarity wheel selects a rarity, the class wheel selects a
class:

  Class           Chance
  ----------- ----------
  Class 1            50%
  Class 2            30%
  Class 3            10%
  Class 4            10%
  **Total**     **100%**

When the rolled rarity has no wheel-eligible Class 4 creature, remove that
slice and return its 10% to Class 1. This applies automatically to future
additions. Admin pets can be picked in Free battle or spawned for Blue in Admin runs.
They never appear on wheels or in robot drafts.

The creature added to the team must match **both** the selected rarity
and the selected class.

Only creatures whose class has actually been assigned should be
eligible. Do not silently substitute a creature from another class if
the selected rarity/class combination has no creature assigned yet.
Instead, show a clear message such as:

> No creature has been assigned to this rarity and class yet.

The rarity and class wheels should be usable separately for Blue and
Red, and the resulting creature should be added to the team whose wheel
was used.

### Class assignments

Every creature now has a class (see the roster in section 5). A new
creature can have no class (`null`) until one is chosen; it then never
comes out of the wheels. Classes should not be guessed or filled in
automatically.

Because some rarity/class combinations can have no creature, a wheel
result may legitimately produce an empty-pool message. The rarity and
class probabilities should not be changed to hide this.

------------------------------------------------------------------------

## 5. Creature roster and stats

HP and damage values below are the current agreed values. In the game
they live in `src/data/roster.json`.

  Creature       Rarity        HP   Damage  Class  Abilities
  -------------- ---------- ----- -------- ------ ---------------------------------
  Santa          Code         100       12      —  Jolly Ride 10%
  Elf            Code          60        8      —  Naughty List 5 damage
  Peanut         Admin        150      114      —  Back from the Dead 20%, 50% HP, 5-round cooldown
  Bowie          Admin         80        9      4  Play 10%, Too Cute 10%
  Mollie         Admin         65        8      4  MEOW 20%, Too Cute 15%
  Hawk           Rare          28        5      4  Flight 25%
  Eagle          Epic          45        7      4  Flight 25%
  Tiger          Legendary     75        9      4  Eat 20%
  Soldier        Common        40        1      1  Flashbang 10%
  Ant            Common         1        1      2
  Slime          Common         5        1      3
  Rat            Uncommon       3        1      1
  Snake          Uncommon      25        5      2  Venom 3 rounds, 20%, 3 damage; Strangle 5%
  Necromancer    Uncommon      50        3      3
  Boar           Rare          50        2      2
  Archer         Rare          25        3      1
  Calvary        Rare          25        7      3
  Lion           Epic          30        5      3  Pounce 5%
  Flamethrower   Epic          35        2      1  Burning 3 rounds, 100%
  Cheetah        Epic          30        4      2  Pounce 5%
  Porcupine      Legendary     40        2      1  Thorns 1
  Ape            Legendary     50        5      3  Slam 5%, 5-round cooldown
  Alligator      Legendary     60       10      2  Grab 5%, 2-round cooldown
  Ninja          Exotic        50        5      1
  Sniper         Exotic        40       50      3  Flashbang 10%
  Knight         Exotic       100       10      2
  Yeti           Mythic        45        8      1  Freeze 3 rounds, 10%
  Giant          Mythic       384       30      3  Slam 10%
  Mage           Mythic        35       10      2  Dark Magic 10%; Mirror, 5-round cooldown
  Zombie         Eternal       30        3      1
  Dragon         Eternal      100        5      2  Pounce 5%, 2-round cooldown
  Ice Dragon     Eternal     1000       50      2  Blizzard 3 rounds, 10%; Freeze 2 rounds, 25% (evolution only)
  Fire Dragon    Eternal     1000       50      2  Burning 10 rounds, 100% (evolution only)
  Phoenix        Eternal     1000       50      3  Rebirth 25% HP, Burning 5 rounds, 25%

Ice Dragon and Fire Dragon never come out of the wheels. A Dragon
evolves into one of them (50/50) when it reaches pet level 3 in You vs
Computer.

------------------------------------------------------------------------

## 6. Battle rules

### Round structure

-   A battle is made up of rounds.
-   After status damage, the first living creature in each queue attacks.
    A Ranged creature in second position can also shoot. A replacement waits until the next round after an attack
    knocks out the leader. A duel partner can fight the leader during
    Infection or Dark Magic. While teammates duel, the opposing team skips
    all attacks, including Ranged. Normal attacks resume in the first
    attack phase after either duelist is defeated. Waiting pets still take status damage.
-   A creature attacks the **first living enemy** in the opposing team's
    list.
-   A creature cannot attack if it has been defeated.
-   A defeated creature cannot use abilities.
-   The battle continues until one team has no living creatures left.
-   When a team wins, automatic round advancement stops.

### Damage

A creature's normal attack deals the damage listed in its roster entry.

Damage reduces the target's current HP. HP cannot go below zero. A
creature at zero HP is defeated.

### Battle display

The battle screen should show:

-   Blue and Red teams.
-   Each creature's name, rarity, current HP, maximum HP, and damage.
-   Team HP bars.
-   Active status effects and their remaining duration. On the stage each
    creature shows small icons under its name, with the rounds left:
    🔥 Burning, ❄️ Frozen, 💫 Stunned, 🙈 Blinded, 🧪 Poisoned, 🥶 Frostbite,
    🌵 ability chance halved by Thorns, 🍖 Eating, 🐾 Held, 🪶 Flying,
    🤝 recruited from the other team. Hover an icon to see its name.
-   A battle log explaining attacks, damage, ability activations,
    defeats, and the winner.

### Round timing

For the standalone browser version, the desired automatic speed is:

-   **1 round every 1.5 seconds.**
-   Include Start and Pause controls.
-   Include a manual Next Round control for testing or step-by-step
    play.
-   Include a Reset Battle control.
-   Stop automatically when a winner is determined.
-   **Speed 1×, 2×, 4×:** 1× is the normal 1.5-second round. 2× and 4×
    only shorten the wait between rounds; the fight itself is the same.
    The choice is remembered.
-   **Skip to result:** play all remaining rounds at once, without the
    animation, and show the winner.
-   **Key moments only:** a log switch that hides plain hits and shows
    abilities, effects, defeats, coins and the result. Each round is a
    separate block in the log.

For an in-chat version, use manual round advancement rather than
claiming that a continuous 1.5-second timer is running.

------------------------------------------------------------------------

## 7. Special abilities

### Burning

Burning is a damage-over-time effect.

-   A creature with Burning can apply it when its attack hits.
-   The target takes **1 extra damage per round** while Burning is
    active.
-   Yeti and Ice Dragon take **2 damage per round** from Burning.
-   **Fire Ball** adds 5 immediate damage on a successful trigger (10 to
    Yeti and Ice Dragon) and applies Burning for 3 rounds starting next
    round. Fire Dragon and Phoenix take the hit but do not burn.
-   Burning does not stack.
-   If Burning is applied again while already active, refresh the
    duration to the full duration rather than adding durations together.
-   The Burning effect remains on the target even if the creature that
    applied it is defeated.

Current Burning creatures:

  Creature         Burning duration   Chance to apply
  -------------- ------------------ -----------------
  Flamethrower             3 rounds              100%
  Fire Dragon             10 rounds              100%
  Phoenix                  5 rounds               25%

### Freeze

Freeze prevents a creature from acting.

-   A frozen creature cannot deal attack damage.
-   A frozen creature cannot use its abilities.
-   Yeti has a **10% chance** to apply Freeze when its attack hits.
-   Freeze lasts **3 rounds**.
-   Freeze does not stack; applying it again must not add another
    duration on top of the current one.

Current Freeze creatures:

  Creature     Freeze duration   Chance to apply
  ---------- ----------------- -----------------
  Yeti                3 rounds               10%
  Ice Dragon          2 rounds               25%

### Play, Flight, Eat, MEOW and Too Cute

- **Play** replaces the attack and moves the opponent to the back of the
  caster's line for the fight. Each creature can switch sides once.
  Recruits attack their former team when they reach the front, or from
  second place with Ranged. Original lineups return on reset or before the next fight.
- **Flight** gives a wounded leader a turn on a branch. It cannot attack.
  Basic hits can still land but opposing attack abilities are blocked.
  It heals 5/7/10 HP at levels 3/4/5 (5 in Free battle). Hawk, Eagle,
  Sniper and Archer prevent Flight.
- **Eat** multiplies attack damage for the selected number of rounds,
  including the current attack. Default is triple damage for two rounds.
- **Shadow Slash** rolls before attacks for active leaders and duelists.
  The user fades and keeps attacking. Each incoming attack, including Ranged
  and special attacks, can be dodged along with its effects. Existing status
  damage still applies. Duration includes the activation round. Cooldown
  counts from activation and the effect cannot refresh while active.
- **MEOW** stuns a hit opponent starting next round.
- **Too Cute** can make one attacker surrender instead of attacking.
  After success it stays spent until the next wave, including retries.
  Surrendered creatures cannot be revived during the fight.

### Other abilities

All on-hit abilities only work when the attack actually lands (not when
it is dodged or missed).

-   **Flashbang:** blinds the target for one round: 50% chance to miss.
-   **Pounce, Grab, Strangle:** deal 25% damage and hold the target. A
    held creature can't act until it breaks free (40% chance on each of
    its turns) or the holder is defeated.
-   **Ranged** lets the second living creature shoot after both leaders
    for an editable share of attack damage. Shots have a 50% chance to
    miss. A duel replaces the shot. At the front it attacks normally.
-   **Slam:** 150% damage and the target is stunned for one round.
-   **Thorns:** an attacker takes the base thorns damage plus 1 per level above 3 (Porcupine returns 1, 2, 3 at levels 3, 4, 5), and its ability
    chances are halved for 3 rounds.
-   **Raise the Dead** activates at round end if everyone ahead of the living
    caster has fallen and at least one ally was ahead. They return in order
    with 20% of their own maximum HP (editable). Each caster gets one use
    per wave, including retries, or once per Free battle.
-   **Back from the Dead** rolls at round end while its owner is alive and
    at least one equipped ally is defeated. It revives all fallen allies
    in place, except those who surrendered. The default chance is 20%,
    restored HP is 50% of each ally’s maximum, and cooldown is 5 rounds.
    Once per fight, an unlocked owner survives lethal damage as a translucent
    ghost with twice its normal max HP, full damage and 10% basic attack
    dodge. This replaces level 5 dodge. The ghost can fight and use abilities.
    Only its final defeat awards coins. Surrender skips ghost form. If a pet also has Rebirth, it uses Rebirth first.
-   **Jolly Ride** rolls once per eligible caster from any position after attacks,
    before revivals, if another living ally is injured. No hit is needed.
    It follows the same status restrictions as Back from the Dead.
    A success heals each other living teammate for an editable
    share of their own maximum HP. It cannot revive a pet or overheal.
-   **Naughty List** gives the opponent coal on a hit for editable extra
    damage. Mirror can reflect it. Both skills follow the level 3 rule.
    Naughty List rolls on a landed hit. One Jolly Ride roll
    covers the whole team. Both default to 100% before status modifiers.
-   **Rebirth:** the first time the creature is defeated, it comes back
    with that share of its HP.
-   **Blizzard:** Frostbite on the whole enemy team: 1 damage a round
    (3 for fire creatures) and a 40% chance to miss. Yeti and Ice Dragon
    are immune.
-   **Immunities:** Phoenix and Fire Dragon never burn.
-   **Infection** works like Dark Magic. The target becomes **Infected**
    and duels its next living ally until either is defeated. Its cooldowns
    reset when it becomes infected. Creatures with Infection or Dark Magic
    are immune to both effects. The infected creature turns green with red
    eyes. Dark Magic gives the possessed creature a black aura. Both visual
    effects disappear when the duel ends.

Abilities can have a cooldown (rounds before they can trigger again).

### Timing convention to use in implementation

The exact timing of status-effect ticks has not yet been separately
confirmed. A consistent implementation should make the duration easy to
understand in the battle log.

A sensible convention is:

1.  Resolve the attacks for the current round.
2.  Apply any newly triggered status effects after those attacks.
3.  On each following round, process active effects before the affected
    creature acts.
4.  Burning deals its extra 1 damage during that processing.
5.  Freeze prevents the affected creature from acting during that round.
6.  Reduce the remaining duration after the effect has been processed.

Under this convention, an effect applied during a round begins affecting
the target on the next round. The interface and battle log should
display the remaining rounds clearly.

------------------------------------------------------------------------

## 8. Wheel and creature-picker interface

The creature picker should:

-   List the available creatures.
-   Show each creature's rarity using a matching rarity colour.
-   Show the creature's HP and damage.
-   Show its class if one has been assigned.
-   Allow a creature to be added to Blue or Red.
-   Allow an individual creature to be removed from a team.
-   Add all appends one of every species to Blue, Red or both in Free battle.
    Use Common through Eternal, then Admin, retaining roster order within
    each rarity. In Admin runs only Blue can take the full roster. Overflow
    goes to reserve. Base Dragon is capped at level 2 to keep all three forms.

The wheel interface should:

-   Show a real visual spinning rarity wheel.
-   Display the exact rarity odds.
-   Spin the rarity wheel first.
-   Then spin the class wheel.
-   Show both results clearly.
-   Add the matching creature to the selected team if that rarity/class
    pool contains a creature.
-   Clearly report when the selected pool is empty.
-   Keep Blue and Red team rolls separate.
-   Open in a pop-up over the page when a spin starts, so the wheels are
    always in view, and end with a big card showing the new creature (or
    the empty slice). From there the player can spin again or close it.
-   Celebrate a **Legendary** or rarer creature with its own fanfare, a glow
    and sparks. The rarer the find, the longer it goes on. This never changes
    the odds, and a creature that is auto-sold gets no celebration.
-   Be viewable without spinning ("Wheels & odds"), with the odds and each
    team's last spin.

First visit: a new player goes from the title screen straight into an
Infinite lives match on wave 1. During the first two waves one short tip at
a time explains the next step (spin, set the order, battle, new spins,
upgrade), right next to the buttons. **Hide tips** stops them. From wave 3
they are over. Players who have played before get no tips.

How to play: a button in the header opens a pop-up with the five steps of
You vs Computer (start a match, spin, set the order, battle, grow your
pets). The numbers in the tips and the pop-up (spins, coins, team size,
unlock level) come from the game's settings, so they stay right when those
change.

Creature info card: tapping a creature's picture, in a team list, in the
pet inventory or on the stage, opens a card with its rarity, class, pet level, HP, damage,
what each ability does (and whether it is unlocked yet), and what is
happening to it right now. The card stays up to date during a battle.

Page layout: the battle (stage, both teams and the battle controls) stays
near the top of the page. The top bar shows Wave, Coins and Spins in big
numbers, with the match name, lives and best wave in small text under them.
The pet inventory, perks and auto-sell open one at a time from a row of
buttons above the stage. Things you need now and then (Saves / New run,
pet upgrade costs, game history, Redeem code, Wheels & odds) are in a
**More** menu at the end of that row. In You vs Computer one button at a time
is gold: the next step. Before a battle that is Spin all while you have
spins, then Start; afterwards it is Next wave or the best help after a loss. In Admin matches the Admin tools are folded until you
open them. When a
battle starts the open panel closes; between waves the inventory opens
again. The creature list sits below the battle. In Free battle it starts
open, because that is where you add creatures. In You vs Computer it is
only a guide, so it starts folded and opens with a click. On phones and
other narrow screens the battle controls and the result stay in a bar at the
bottom of the screen. The bar shows only what fits the moment: Spin and Start
before a battle, Pause and the speed buttons during it, and the result with
Next wave or Retry after it. On phones and touch screens every button is at
least 44 pixels high, with room between them. During a battle
the Upgrade buttons are hidden, because upgrades only work between waves.

------------------------------------------------------------------------

## 9. Reset and battle controls

The game should provide:

-   **Start:** begin automatic rounds.
-   **Pause:** stop automatic rounds without clearing the battle.
-   **Next Round:** advance exactly one round manually.
-   **Reset Battle:** restore all team members to their maximum HP,
    clear active effects, reset the round counter, and stop the timer.
-   **Add Creature:** add a selected creature to a team before battle.
-   **Remove Creature:** remove one selected team member before battle.
-   **Spin for Blue:** roll rarity and class, then add the result to
    Blue if available.
-   **Spin for Red:** roll rarity and class, then add the result to Red
    if available.

Resetting a battle should not change the separate deck tracker.

------------------------------------------------------------------------

## 10. Design principles and decisions still open

These points should be preserved rather than guessed:

1.  **Unassigned classes:** The user will assign classes to the
    remaining creatures. Do not invent assignments.
2.  **Empty wheel pools:** If a rarity/class combination has no
    creature, show that no creature is assigned. Do not silently choose
    another creature.
3.  **Future creature stats:** The user has said the assistant can
    suggest HP and damage for future creatures based on their rarity and
    quality, but the existing values in this document should not be
    changed without the user's direction.
4.  **Status-effect timing:** Use one consistent timing convention and
    show it in the battle log. The convention in the abilities section
    is a proposed implementation rule, not a separately confirmed
    game-design choice.
5.  **Deck tracker:** Keep it separate from the battle game.
6.  **Platform:** A standalone HTML page opened in a browser is the
    intended route for reliable automatic 1.5-second rounds. An in-chat
    version should use manual advancement.

------------------------------------------------------------------------

## 11. Current roster count

There are currently **34 creatures** in the roster (27 on the wheels,
three Admin picks, two Code pets and the two Dragon evolutions):

-   3 Common
-   3 Uncommon
-   4 Rare
-   4 Epic
-   4 Legendary
-   3 Exotic
-   3 Mythic
-   5 Eternal (3 on the wheels)
-   3 Admin
-   2 Code

Peanut, Santa and Elf have unassigned classes.

------------------------------------------------------------------------

### Reward codes

Redeeming a code unlocks its rewards in this browser. Admin is required to
select Admin pets in Free battle and to start or resume Admin runs. Existing
locked saves remain available after unlocking. Code pets are separate rewards.
They are selectable in Free battle and granted once to each campaign save in
reserve before battle. Neither rarity appears on wheels or in bot drafts.
Disabled codes stop new claims and keep existing rewards.

## 12. You vs Computer mode

The player is Blue and the computer is Red. All the numbers below are
settings in `src/config.js`.

### Starting a run

-   Pause before deleting a current or saved match in **Saves / New run**.
    Finished runs can be deleted in **Game history**. Confirming removes
    only that run, leaving the best wave and other matches intact.
-   Name each match and switch between independent saves with **Saves / New run**.
    Pause first during a fight. A lost one-life match can only be viewed in history.
-   At creation only, enable Admin to spawn pets for either team at levels 0–5
    before fights without spending spins. Use Admin tools or the creature picker.
    Extra Blue pets enter reserve. Red holds six. Clearing Blue unequips the pets.
    Clearing Red removes the current opponents. A new wave drafts a fresh team.
    Admin matches are labelled and don't count toward the best wave cleared. Before fighting, Admin can also add coins
    without counting them as earnings or set a different positive wave,
    keeping owned pets and coins and getting a new opponent and three spins. Old matches default to spawning off.
-   Choose **One life** (the run ends at the first loss) or **Infinite
    lives** (a loss costs up to 5 coins). In Infinite lives, **Retry** heals
    both teams for the same wave with the same opponents. Keep remaining
    spins, perks and any rewards already paid. **Fight a new Red team**
    drafts different opponents for the same wave.
    The result also shows unused spins and coins, with buttons to use the
    spins or to upgrade a pet (or buy a perk). These start the retry against
    the same team. With nothing left to use, it gives a tip about the order.
-   The player gets **up to 3 spins per wave**, including wave 1.
    Empty results still use a spin. If the inventory is empty after all
    spins are spent, Blue borrows a Common pet for that wave.
-   **Spin all** rolls all remaining spins in parallel. Each uses its own
    rarity and class wheels with the usual odds. Results save before animation.
-   **Auto-sell** selects species per match. Only new wheel picks sell at
    normal prices. Manual and automatic sales always leave one owned pet.
    With no pets, keep the first unmarked pick or, if all are marked, the first pet.
-   In You vs Computer, players can name their own equipped or reserve pets
    before a wave. Nicknames stay with each pet through upgrades, evolution
    and saves. Leave the name blank to restore the species name.
-   Spun pets go into the inventory. Blue can equip **up to 6 pets**.
    Between waves, equip, unequip, swap, or sell pets. Drag equipped pets
    or use the arrow buttons to set their attack order.

### The computer

| Wave | Red rarity range | Equipped pets |
|---|---|---|
| 1–5 | Common through Rare | 2 on wave 1, then 3 |
| 6–10 | Common through Legendary | 4 |
| 11–20 | Rare through Exotic | 5 |
| 21–50 and later | Epic through Eternal | 6 |

-   Red drafts from eligible rarity and class pools. From wave 30,
    each pet has a **35%** chance to start at a random pet level from
    1 to 3 through wave 49, then 1 to 5 from wave 50. The same caps apply when restoring older saves. On both teams, Ranged works from level 0 and other abilities unlock at level 3.

### Coins and pet levels

-   Every Red creature defeated earns **10 coins**.
-   Pets sell for **1 coin for Common** through **8 for Eternal**.
    Loaners cannot be sold or upgraded.
-   After selling a pet by hand, **Undo** shows for **10 seconds**. The pet
    returns to its place and the coins go back. Undo ends early when a battle
    or spin starts, or when the coins are spent.
-   Coins upgrade one pet at a time:

  Pet level   HP and damage   Cost   Extra
  ----------- --------------- ------ ----------------------------------
  0           100%            --     Ranged available
  1           101%            25
  2           105%            50
  3           110%            100    Other abilities unlock, Dragon evolves
  4           125%            250
  5           150%            500    5% chance to dodge basic attacks

-   Boosted values are rounded to 2 decimals.

### Team perks

Buy perks before combat. One slot is free. Extra slots cost 50 and 100
coins and last for the match. Matching perks stack additively. Clearing a wave uses one wave of each active perk, starting with the wave of purchase. Losses and draws keep the remaining duration.

| Tier | Coins | Waves | Offence | Defence | Healing per living pet |
|---|---:|---:|---:|---:|---:|
| I | 20 | 3 | 5% | 5% | 1 HP/s |
| II | 50 | 5 | 10% | 10% | 5 HP/s |
| III | 75 | 10 | 20% | 20% | 10 HP/s |

Offence boosts attack damage. Defence adds max HP and reduces incoming
damage, including status damage. Current HP keeps the same fraction when
Defence starts or expires. Healing restores 1.5 seconds of HP at the end
of each combat round, capped at maximum HP. It cannot revive a defeated pet.

### Results

-   Every result shows the coins this battle brought in (after the coins lost
    for a defeat), your **best pet** (the most attack damage to Red's
    creatures) and, after a win, how many creatures Red brings next wave and
    from which rarities. It says so when Red gets stronger.
-   **Win:** the wave is cleared. Equipped and reserve pets heal and
    the next wave starts with **3 spins**.
-   **Lose:** see One life and Infinite lives above.
-   **Draw:** the same teams fight again.
-   The run is saved in the browser, so reloading the page continues it.
    Finished runs are listed in Game history.

### Open questions

-   Unlocking level 3 abilities costs 175 coins (18 defeated creatures without sales) for one
    pet. Is that too slow?
-   Should "Calvary" be "Cavalry"?

## 13. Play a friend (test version)

A live match against a friend, each on their own computer or phone. Open it from
**More → Play a friend (test)**.

-   One player presses **Make a room** and gets a 4-letter code. The friend types
    the code and presses **Join**. There are no accounts, no chat and no names:
    the players are just "You" and "Your friend".
-   **Draft:** before every battle each player gets 5 spins (`MATCH_SPINS`) with
    the normal wheel odds. The room server spins, so nobody can fake a lucky spin.
    An empty pool stays empty, with the usual message. The page then turns five
    wheels to show the spins: rarity first, then class, like Spin all in the
    main game. The order timer waits for the wheels (`SPIN_SECONDS`, 6 seconds).
-   **Scouting:** each player sees the friend's creatures (not their order) while
    setting their own order.
-   **Order:** each player puts their creatures in fighting order and presses
    **Ready**. After 60 seconds (`ORDER_SECONDS`) the battle starts anyway.
-   **Battle:** a Free battle: every ability works and pets are level 0. The host
    is Blue and the friend is Red on both screens. Rounds take 1.5 seconds; there
    is no speed-up or Skip, so both players watch together.
-   Both screens show exactly the same battle: the server sends both teams and a
    random seed, and the same seed always plays out the same way (`src/rng.js`).
    The server also plays the battle itself to decide the winner.
-   **Match:** first to 2 battle wins (`MATCH_WINS`), at most 5 battles because
    draws don't count. Then **Play again** starts a rematch.
-   **Dropped connection:** a player whose connection drops (a phone going to
    sleep, a reload) keeps their place for 60 seconds (`RECONNECT_SECONDS`). The
    page reconnects by itself and picks up the draft or the battle where it is.
    The other player sees that their friend is away. The order timer keeps running.
-   If a friend leaves for good, the match stops and the other player keeps the
    room code for a new friend.

## Game texts

**More → Texts** opens a read-only list of messages in roster editor order. Messages keep line breaks and display as plain text. The same list applies to all runs and free battles.
