import { useCallback, useEffect, useState } from 'react';
import { Search, FileText, Link as LinkIcon } from 'lucide-react';
import LoadError from '../LoadError';
import type { SeoTest } from '../types';
import { fetchAdminSeo, updateTestSeo } from '../api';

const PAGE_SIZE = 50;

// Same weighting as GET /api/admin/seo, so a saved row shows its new score at once.
function seoScore(t: SeoTest) {
  const title = (t.seo_title || t.title || '').length;
  const desc = (t.seo_description || '').length;
  return 40 + (title > 0 && title <= 60 ? 30 : title > 60 ? 10 : 0) + (desc >= 70 && desc <= 160 ? 30 : desc > 0 ? 10 : 0);
}

function ScoreRing({ score }: { score: number }) {
  const color = score >= 85 ? 'text-emerald-400' : score >= 65 ? 'text-amber-400' : 'text-rose-400';
  const bg = score >= 85 ? 'bg-emerald-500/10 border-emerald-500/30' : score >= 65 ? 'bg-amber-500/10 border-amber-500/30' : 'bg-rose-500/10 border-rose-500/30';
  return (
    <div className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-sm font-black shrink-0 ${color} ${bg}`}>
      {score}
    </div>
  );
}

export default function SEOPage() {
  const [tests, setTests] = useState<SeoTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ seo_title: string; seo_description: string }>({ seo_title: '', seo_description: '' });
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);

  const load = useCallback(() => {
    fetchAdminSeo().then(setTests).catch(e => setLoadError(e.message)).finally(() => setLoading(false));
  }, []);
  const retry = () => { setLoading(true); setLoadError(''); load(); };
  useEffect(() => { load(); }, [load]);

  const filtered = tests.filter(t => !search || t.title.toLowerCase().includes(search.toLowerCase()));

  const startEdit = (t: SeoTest) => {
    setEditing(t.id);
    setSaveError('');
    setDraft({ seo_title: t.seo_title || '', seo_description: t.seo_description || '' });
  };

  const saveEdit = async (id: string) => {
    setSaving(true);
    setSaveError('');
    try {
      await updateTestSeo(id, draft);
      setTests(prev => prev.map(t => t.id === id ? { ...t, ...draft, score: seoScore({ ...t, ...draft }) } : t));
      setEditing(null);
    } catch (err) {
      setSaveError((err as Error).message);
    }
    setSaving(false);
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-black text-white">SEO Manager</h1>
        <p className="text-slate-400 text-sm mt-1">{loading ? 'Loading…' : loadError ? 'Unavailable' : `Real per-test SEO data from ${tests.length} typing tests`}</p>
      </div>

      {loadError && <LoadError message={loadError} onRetry={retry} />}

      {/* Test SEO Table */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-indigo-400" />
            <h3 className="text-white font-bold">Typing Test SEO</h3>
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={search} onChange={e => { setSearch(e.target.value); setVisible(PAGE_SIZE); }} placeholder="Search tests..." className="pl-8 pr-4 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs text-white focus:outline-none focus:border-indigo-500/50" />
          </div>
        </div>
        <div className="divide-y divide-white/5 max-h-[480px] overflow-y-auto">
          {loading && <p className="px-5 py-6 text-sm text-slate-500">Loading…</p>}
          {!loading && !loadError && filtered.length === 0 && <p className="px-5 py-6 text-sm text-slate-500">No tests found.</p>}
          {filtered.slice(0, visible).map(t => (
            <div key={t.id}>
              <div className="px-5 py-4 flex items-center gap-4">
                <ScoreRing score={t.score} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-white font-semibold text-sm truncate">{t.title}</span>
                    <span className="text-xs text-slate-500 font-mono shrink-0">/tests/{t.slug}</span>
                  </div>
                  <p className="text-xs text-slate-300 truncate">{t.seo_title || '— no SEO title set —'}</p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">{t.seo_description || '— no SEO description set —'}</p>
                </div>
                <button onClick={() => editing === t.id ? setEditing(null) : startEdit(t)} className="shrink-0 text-xs bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 px-3 py-1.5 rounded-lg transition-colors">
                  {editing === t.id ? 'Close' : 'Edit'}
                </button>
              </div>
              {editing === t.id && (
                <div className="px-5 pb-5 space-y-3 bg-white/3">
                  <div>
                    <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-1">Meta Title ({draft.seo_title.length}/60 chars)</label>
                    <input
                      value={draft.seo_title}
                      onChange={e => setDraft(d => ({ ...d, seo_title: e.target.value }))}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500/50"
                    />
                    <div className={`mt-1 h-1 rounded ${draft.seo_title.length > 60 ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-1">Meta Description ({draft.seo_description.length}/160 chars)</label>
                    <textarea
                      rows={2}
                      value={draft.seo_description}
                      onChange={e => setDraft(d => ({ ...d, seo_description: e.target.value }))}
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-500/50 resize-none"
                    />
                  </div>
                  <button onClick={() => saveEdit(t.id)} disabled={saving} className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold px-4 py-2 rounded-lg transition-colors">
                    {saving ? 'Saving…' : 'Save Changes'}
                  </button>
                  {saveError && <p role="alert" className="text-xs text-rose-400">Save failed: {saveError}</p>}
                </div>
              )}
            </div>
          ))}
          {filtered.length > visible && (
            <button onClick={() => setVisible(v => v + PAGE_SIZE)} className="w-full px-5 py-3 text-xs font-semibold text-slate-300 hover:bg-white/5">
              Show more ({filtered.length - visible} left)
            </button>
          )}
        </div>
      </div>

      <a href="https://fasttypinglab.com/sitemap.xml" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-300 hover:underline">
        <LinkIcon size={14} /> View live sitemap
      </a>
    </div>
  );
}
