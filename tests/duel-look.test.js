import {it, expect} from 'vitest';
import {SPRITES, infectedSprite, duelLook} from '../src/sprites.js';

it('keeps the original silhouette and gives every infected sprite red eyes', () => {
  for (const [name, original] of Object.entries(SPRITES)) {
    const {px, pal} = infectedSprite(name);
    expect(px.join(''), name).toContain('e');
    expect(pal.e).toBe('#ff112b');
    expect(px.join('').replace(/[^.]/g, '#')).toBe(original.px.join('').replace(/[^.]/g, '#'));
    for (const colour of Object.values(pal)) expect(colour).not.toContain('NaN');
  }
});

it('only marks the affected duelist', () => {
  expect(duelLook({possessed: true, duelCause: 'infection'})).toBe('infected');
  expect(duelLook({possessed: true, duelCause: 'darkMagic'})).toBe('possessed');
  expect(duelLook({possessed: false, duelWith: 1})).toBe('');
});
