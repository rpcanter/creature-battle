import {random} from './rng.js';

export const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
export const percent = fraction => `${Number((fraction * 100).toPrecision(12))}%`;
export const stat = value => Number(value.toFixed(4)); // hides tiny rounding errors like 0.30000000000000004
export const randomItem = list => list[Math.floor(random() * list.length)];

export const total = items => items.reduce((sum, it) => sum + it.p, 0);

// Picks one slice of a wheel, using the slice percentages as odds.
// Uses the real total of the slices, so if the odds don't add up to exactly 100
// no slice secretly gets the leftover.
export function pick(items, sum = total(items)) {
  let r = random() * sum;
  for (const it of items) { if (r < it.p) return it; r -= it.p; }
  return items[items.length - 1];
}
