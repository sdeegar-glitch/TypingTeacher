import test from 'node:test';
import assert from 'node:assert/strict';
import { signProof, checkProof } from './twofaProof.js';

const token = sid => `h.${Buffer.from(JSON.stringify({ session_id: sid })).toString('base64url')}.s`;

test('accepts the proof for the same session, user and secret', () => {
  const proof = signProof(token('a'), 'u1', 'SECRET', 'key');
  assert.equal(checkProof(proof, token('a'), 'u1', 'SECRET', 'key'), true);
});

test('rejects a missing proof or one from another session or secret', () => {
  const proof = signProof(token('a'), 'u1', 'SECRET', 'key');
  assert.equal(checkProof(undefined, token('a'), 'u1', 'SECRET', 'key'), false);
  assert.equal(checkProof(proof, token('b'), 'u1', 'SECRET', 'key'), false);
  assert.equal(checkProof(proof, token('a'), 'u1', 'OTHER', 'key'), false);
  assert.equal(checkProof(proof, 'garbage', 'u1', 'SECRET', 'key'), false);
});
