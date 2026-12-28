// Run with: node --test services/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTestRow } from './testInput.js';

const base = { title: ' T ', difficulty_level: 'easy', content: 'one  two\n“three”' };

test('creates an English row with cleaned text and counts', () => {
  const { row } = buildTestRow(base);
  assert.equal(row.title, 'T');
  assert.equal(row.content, 'one two "three"');
  assert.equal(row.word_count, 3);
  assert.equal(row.language, 'en');
  assert.equal(row.keyboard_layout, null);
});

test('Kruti Dev stores keystrokes and keeps the Unicode for display', () => {
  const { row } = buildTestRow({ ...base, layout: 'kruti_dev', content: 'भारत देश' });
  assert.equal(row.display_content, 'भारत देश');
  assert.notEqual(row.content, row.display_content);
  assert.equal(row.language, 'hi');
});

test('rejects missing fields', () => {
  assert.ok(buildTestRow({ ...base, title: '' }).error);
  assert.ok(buildTestRow({ ...base, content: '   ' }).error);
  assert.ok(buildTestRow({ ...base, difficulty_level: 'extreme' }).error);
});

test('editing without content leaves the passage alone', () => {
  const existing = { keyboard_layout: 'kruti_dev' };
  assert.deepEqual(buildTestRow({ is_published: false }, existing), { row: { is_published: false } });
  assert.ok(buildTestRow({ layout: 'en' }, existing).error);
});
