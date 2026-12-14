// ===== RANDOM NUMBERS =====
// Every chance in the battle rules goes through random(). Normally that is just
// Math.random. A friend match sets a shared seed first, so both players' games
// roll the exact same numbers and show the exact same battle.
let seeded = null;

// Called at roll time (not stored), so tests that mock Math.random still work.
export const random = () => seeded ? seeded() : Math.random();

// A small, well-known seeded generator (mulberry32): the same seed always gives
// the same list of numbers between 0 and 1, on every computer.
export function seededRandom(seed) {
  let a = seed | 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// useSeed(1234) makes the rolls repeatable; useSeed(null) goes back to Math.random.
export function useSeed(seed) {
  seeded = seed === null || seed === undefined ? null : seededRandom(seed);
}
