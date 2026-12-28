// Turns what the admin typed into a typing_test row. Shared by the create and
// edit endpoints so manual tests are stored the same way generated ones are.
import { cleanTypingText } from '../generation/cleanTypingText.js';
import { unicodeToKrutiDev } from '../generation/krutiDevConverter.js';
import { countWords } from '../generation/qualityGate.js';

export const LAYOUTS = {
  en: { language: 'en', keyboard_layout: null },
  mangal_inscript: { language: 'hi', keyboard_layout: 'mangal_inscript' },
  kruti_dev: { language: 'hi', keyboard_layout: 'kruti_dev' },
};
const DIFFICULTIES = ['easy', 'medium', 'hard'];

export const layoutOf = (row) => row?.keyboard_layout || 'en';

/**
 * @param {object} body     request body
 * @param {object|null} existing  the stored row when editing, null when creating
 * @returns {{ row: object } | { error: string }}
 */
export function buildTestRow(body = {}, existing = null) {
  const row = {};
  const text = (v) => (typeof v === 'string' ? v.trim() : '');

  if (body.title !== undefined || !existing) {
    if (!text(body.title)) return { error: 'Title is required.' };
    row.title = text(body.title);
  }
  if (body.difficulty_level !== undefined || !existing) {
    if (!DIFFICULTIES.includes(body.difficulty_level)) return { error: 'Difficulty must be easy, medium or hard.' };
    row.difficulty_level = body.difficulty_level;
  }
  if (body.category !== undefined) row.category = text(body.category) || null;
  if (body.excerpt !== undefined) row.excerpt = text(body.excerpt) || null;
  if (typeof body.is_published === 'boolean') row.is_published = body.is_published;

  const layout = body.layout ?? (existing ? layoutOf(existing) : 'en');
  if (!LAYOUTS[layout]) return { error: 'Unknown keyboard layout.' };
  const content = body.content === undefined ? '' : cleanTypingText(body.content);

  if (!content) {
    if (!existing || body.content !== undefined) return { error: 'Passage text is required.' };
    if (layout !== layoutOf(existing)) return { error: 'Re-enter the passage to change its keyboard layout.' };
    return { row };
  }

  const wordCount = countWords(content);
  Object.assign(row, LAYOUTS[layout], {
    content: layout === 'kruti_dev' ? unicodeToKrutiDev(content) : content,
    display_content: layout === 'kruti_dev' ? content : null,
    word_count: wordCount,
    estimated_read_time: Math.ceil(wordCount / 200),
  });
  return { row, plainText: content };
}
