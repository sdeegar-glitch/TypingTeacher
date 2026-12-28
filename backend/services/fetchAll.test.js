import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchAll } from './fetchAll.js';

const table = (n, cap) => () => ({
  range: async (from, to) => ({ data: Array.from({ length: n }, (_, i) => i).slice(from, Math.min(to + 1, from + cap)), error: null }),
});

test('reads past the first page', async () => {
  const { data } = await fetchAll(table(2345, 1000));
  assert.equal(data.length, 2345);
  assert.equal(data[2344], 2344);
});

test('keeps going when the server cap is below the page size', async () => {
  const { data } = await fetchAll(table(1200, 500));
  assert.equal(data.length, 1200);
});

test('passes errors through', async () => {
  const { data, error } = await fetchAll(() => ({ range: async () => ({ data: null, error: { message: 'boom' } }) }));
  assert.equal(data, null);
  assert.equal(error.message, 'boom');
});
