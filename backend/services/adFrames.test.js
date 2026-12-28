import test from 'node:test';
import assert from 'node:assert/strict';
import { adFrame, AD_FRAME_HEADERS } from './adFrames.js';

test('each unit renders its own ad script', () => {
  assert.match(adFrame('banner'), /bauval\.org\/22\/a792117208f4576ad073b6312dc3b212/);
  assert.match(adFrame('rail'), /bauval\.org\/22\/fcde44d51218cd5aefb6069faa561772/);
  assert.match(adFrame('native'), /bauval\.org\/21\/893bfccfd3ec7a8bea8b78e3f9553971/);
  assert.match(adFrame('native'), /id="container-893bfccfd3ec7a8bea8b78e3f9553971"/);
});

test('unknown units and object prototype names render nothing', () => {
  assert.equal(adFrame('nope'), null);
  assert.equal(adFrame('constructor'), null);
});

test('only the website may frame the ads, and the ad network gets a referrer', () => {
  assert.equal(
    AD_FRAME_HEADERS['Content-Security-Policy'],
    'frame-ancestors https://fasttypinglab.com http://localhost:5173',
  );
  assert.equal(AD_FRAME_HEADERS['Referrer-Policy'], 'strict-origin-when-cross-origin');
});
