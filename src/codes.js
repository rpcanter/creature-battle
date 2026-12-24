// Browser-local game unlocks. They grant no server or editor permissions.
export async function codeHash(text) {
  const clean = text.trim().toUpperCase().replace(/\s+/g, ' ');
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clean));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function codeProblem(rows, roster) {
  if (!Array.isArray(rows)) return 'Expected a list of codes.';
  const seen = new Set();
  for (const row of rows) {
    if (!row || typeof row.label !== 'string' || !row.label.trim() || !/^[a-f0-9]{64}$/.test(row.hash) ||
        typeof row.enabled !== 'boolean' || typeof row.admin !== 'boolean' || !Array.isArray(row.pets)) return 'Check the label and code.';
    if (seen.has(row.hash)) return 'Use a different code for each entry.';
    seen.add(row.hash);
    if (!row.admin && !row.pets.length) return 'Choose a reward for ' + row.label + '.';
    if (row.pets.some(name => !roster.some(p => p.name === name && p.rarity === 'Code'))) return 'Choose existing Code pets for ' + row.label + '.';
  }
  return '';
}

export function redeem(rows, hash, owned) {
  const row = rows.find(c => c.hash === hash && c.enabled);
  if (!row) return {message: 'Invalid or disabled code.'};
  const pets = row.pets.filter(name => !owned.pets.includes(name));
  const admin = row.admin && !owned.admin;
  if (!admin && !pets.length) return {message: 'Already unlocked.'};
  const names = admin ? ['Admin', ...pets] : pets;
  return {
    message: 'Unlocked ' + names.join(' + ') + '!',
    rewards: {admin: owned.admin || admin, pets: [...owned.pets, ...pets]},
  };
}

export function available(pet, owned) {
  if (!pet) return false;
  if (pet.rarity === 'Admin') return owned.admin;
  if (pet.rarity === 'Code') return owned.pets.includes(pet.name);
  return true;
}

export function grantPets(run, roster, owned, add) {
  run.claimedPets ??= [];
  for (const pet of roster) {
    if (pet.rarity !== 'Code' || !available(pet, owned) || run.claimedPets.includes(pet.name)) continue;
    add(pet.name);
    run.claimedPets.push(pet.name);
  }
}
