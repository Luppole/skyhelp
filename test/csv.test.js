import { expect, test } from 'vitest';
import { parseCsv, toCsv } from '../src/utils/csv';

test('reads back what it writes', () => {
  const rows = [['name', 'qty'], ['Sword, sharp', '1'], ['The "Best"', '2'], ['two\nlines', '']];
  expect(parseCsv(toCsv(rows))).toEqual(rows);
});

test('reads Windows line endings and skips empty lines', () => {
  expect(parseCsv('a,b\r\n\r\n1,2\r\n')).toEqual([['a', 'b'], ['1', '2']]);
});
