import {expect, test} from 'vitest';
import {validTexts} from '../tools/texts-plugin.js';
import entries from '../src/data/texts.json';

test('game texts allow optional titles, multiple lines and deleting the last entry', () => {
  expect(validTexts(entries)).toBe(true);
  expect(validTexts([])).toBe(true);
  expect(validTexts([{title: '', body: 'Hello!\nWelcome'}, {title: 'Tips', body: '☃'}])).toBe(true);
});

test('rejects invalid entries and empty messages', () => {
  for (const data of [null, {}, [null], [{title: '', body: '  '}], [{title: 1, body: 'Hi'}],
    [{title: '', body: false}], [{title: '', body: 'Hi', extra: true}]]) {
    expect(validTexts(data)).toBe(false);
  }
});
