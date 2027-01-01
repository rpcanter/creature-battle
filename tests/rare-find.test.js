import {expect, it} from 'vitest';
import {findTier} from '../src/campaign.js';
import {RARITIES} from '../src/config.js';

it('celebrates Legendary and rarer, more for rarer finds', () => {
  expect(RARITIES.map(r => findTier(r.n))).toEqual([0, 0, 0, 0, 1, 2, 3, 4]);
  expect(findTier('Code')).toBe(0);
});
