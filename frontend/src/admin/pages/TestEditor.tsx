import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { fetchAdminTest, saveAdminTest, type TestInput } from '../api';

const EMPTY: TestInput = { title: '', content: '', layout: 'en', difficulty_level: 'medium', category: '', excerpt: '', is_published: true };
const FIELD = 'w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500/50';
const LABEL = 'block text-xs font-semibold text-slate-400 mb-1';

interface Props {
  /** null = write a new test */
  testId: string | null;
  categories: string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

export default function TestEditor({ testId, categories, onClose, onSaved }: Props) {
  const [form, setForm] = useState<TestInput>(EMPTY);
  const [original, setOriginal] = useState<TestInput | null>(null);
  const [loading, setLoading] = useState(testId !== null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!testId) return;
    fetchAdminTest(testId)
      .then(t => {
        const layout = t.keyboard_layout || 'en';
        const loaded: TestInput = {
          title: t.title,
          // Kruti Dev rows store keystrokes in `content`; only the Unicode copy is editable.
          content: (layout === 'kruti_dev' ? t.display_content : t.content) || '',
          layout,
          difficulty_level: t.difficulty_level,
          category: t.category || '',
          excerpt: t.excerpt || '',
          is_published: t.is_published,
        };
        setForm(loaded);
        setOriginal(loaded);
        setLoading(false);
      })
      .catch(e => setError(e.message));
  }, [testId]);

  const set = <K extends keyof TestInput>(key: K, value: TestInput[K]) => setForm(f => ({ ...f, [key]: value }));
  const words = (form.content || '').trim().split(/\s+/).filter(Boolean).length;
  const keptText = original?.layout === 'kruti_dev' && !original.content;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    // An untouched passage is not resent, so the stored text stays exactly as it was.
    const body: Partial<TestInput> = { ...form };
    if (original && form.content === original.content && form.layout === original.layout) delete body.content;
    try {
      await saveAdminTest(testId, body);
      onSaved(testId ? 'Test saved.' : 'Test created.');
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-start justify-center overflow-y-auto p-4">
      <form onSubmit={submit} role="dialog" aria-label={testId ? 'Edit test' : 'New test'} className="w-full max-w-3xl bg-[#0f1117] border border-white/10 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white">{testId ? 'Edit test' : 'New test'}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 text-slate-400 hover:text-white"><X size={18} /></button>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400">{error || 'Loading…'}</p>
        ) : (
          <>
            <label className="block"><span className={LABEL}>Title</span>
              <input required value={form.title} onChange={e => set('title', e.target.value)} className={FIELD} />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block"><span className={LABEL}>Keyboard</span>
                <select value={form.layout} onChange={e => set('layout', e.target.value as TestInput['layout'])} className={`${FIELD} [&>option]:bg-slate-900`}>
                  <option value="en">English</option>
                  <option value="mangal_inscript">Hindi — Mangal</option>
                  <option value="kruti_dev">Hindi — Kruti Dev</option>
                </select>
              </label>
              <label className="block"><span className={LABEL}>Difficulty</span>
                <select value={form.difficulty_level} onChange={e => set('difficulty_level', e.target.value as TestInput['difficulty_level'])} className={`${FIELD} capitalize [&>option]:bg-slate-900`}>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </label>
              <label className="block"><span className={LABEL}>Category</span>
                <input list="test-categories" value={form.category} onChange={e => set('category', e.target.value)} className={FIELD} />
                <datalist id="test-categories">{categories.map(c => <option key={c} value={c} />)}</datalist>
              </label>
            </div>
            <label className="block"><span className={LABEL}>Short summary (shown on test cards)</span>
              <input value={form.excerpt} onChange={e => set('excerpt', e.target.value)} className={FIELD} />
            </label>
            <label className="block"><span className={LABEL}>Passage · {words} words</span>
              <textarea
                rows={12}
                required={!keptText}
                value={form.content}
                onChange={e => set('content', e.target.value)}
                placeholder={keptText ? 'This older Kruti Dev test has no editable copy. Leave empty to keep its text, or paste a new passage in Unicode Hindi.' : form.layout === 'en' ? '' : 'Type or paste Unicode Hindi'}
                className={FIELD}
              />
            </label>
            {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
            <div className="flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-slate-300">
                <input type="checkbox" checked={form.is_published} onChange={e => set('is_published', e.target.checked)} />
                Published
              </label>
              <button type="submit" disabled={saving} className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-5 py-2 rounded-xl text-sm font-semibold">
                {saving ? 'Saving…' : 'Save test'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
