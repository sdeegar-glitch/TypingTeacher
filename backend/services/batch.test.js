import test from 'node:test';
import assert from 'node:assert/strict';
import { retryMissing, shortfallMessage } from './batch.js';

test('retries only the missing tests, at the same difficulty', async () => {
  const calls = [];
  const out = await retryMissing(
    [{ slot: 'en', difficulty: 'easy', status: 'failed' }, { slot: 'en', difficulty: 'hard', status: 'success' }],
    async (slot, difficulty) => { calls.push([slot, difficulty]); return { status: 'success' }; },
  );
  assert.deepEqual(calls, [['en', 'easy']]);
  assert.equal(shortfallMessage(out), null);
});

test('reports what is still missing', async () => {
  const out = await retryMissing(
    [{ slot: 'hi_mangal', difficulty: 'easy', status: 'skipped_quality' }],
    async () => { throw new Error('source down'); },
  );
  assert.match(shortfallMessage(out), /0\/1 published[\s\S]*hi_mangal \(easy\): source down/);
});
