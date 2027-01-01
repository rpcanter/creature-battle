// ===== RESULT OF A WAVE =====
// Keeps track of what your pets did in a battle, for the result screen.
// It only reads what battle.js reports (g.events); it never changes the fight.
// The numbers are kept in run.battle, so they survive a reload.

export function startTally(run) {
  run.battle = {earned: run.earned, lost: 0, damage: {}};
}

// Call after every round. Counts attack damage from your pets to Red's pets.
export function tallyRound(g, run) {
  if (!run?.battle) return; // a battle from an older save
  const owner = {}; // a recruited creature still belongs to its first team
  for (const t of ['blue', 'red']) for (const m of g.teams[t]) owner[m.id] = m.homeTeam ?? t;
  for (const e of g.events) {
    if (e.type !== 'attack' || owner[e.id] !== 'blue' || owner[e.target] !== 'red') continue;
    run.battle.damage[e.id] = (run.battle.damage[e.id] ?? 0) + e.dealt;
  }
}

// The coins this battle brought in, and the pet that did the most damage
export function battleResult(g, run) {
  if (!run?.battle) return null;
  const {earned, lost, damage} = run.battle;
  const [id, most] = Object.entries(damage).sort((a, b) => b[1] - a[1])[0] ?? [];
  const best = most > 0 ? [...g.teams.blue, ...g.teams.red].find(m => m.id === Number(id)) : null;
  return {coins: run.earned - earned - lost, best: best ?? null, damage: best ? Math.round(most) : 0};
}
