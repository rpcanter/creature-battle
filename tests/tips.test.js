import {expect, it} from 'vitest';
import {nextTip} from '../src/campaign.js';

const now = {wave: 1, round: 0, over: false, spins: 3, canUpgrade: false};

it('guides a new player through the first two waves', () => {
  expect(nextTip(now)).toBe('spin');
  expect(nextTip({...now, spins: 0})).toBe('order');
  expect(nextTip({...now, spins: 0, round: 1})).toBe('watch');
  expect(nextTip({...now, wave: 2})).toBe('newSpins');
  expect(nextTip({...now, wave: 2, spins: 0, canUpgrade: true})).toBe('upgrade');
  expect(nextTip({...now, wave: 2, spins: 0})).toBe('');
  expect(nextTip({...now, wave: 3})).toBe('done');
});

it('stays quiet when the result is on screen', () => {
  expect(nextTip({...now, round: 9, over: true})).toBe('');
});
