import { useEffect, useState } from 'react';
import { Globe, Key, Save, CheckCircle, Lock, Keyboard } from 'lucide-react';
import type { AppSettings } from '../types';
import { fetchAppSettings, updateAppSettings } from '../api';
import { CONTACT_EMAIL, X_URL } from '../../lib/social';

const DEFAULTS: AppSettings = { maintenanceMode: false, mistakeHandling: 'lenient', contactEmail: '', xUrl: '' };

const INPUT = 'w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/50';

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-5">
      <div className="flex items-center gap-2 pb-3 border-b border-white/5">
        <span className="text-indigo-400">{icon}</span>
        <h3 className="text-white font-bold">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function Field({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-1.5">{label}</span>
      {children}
      {note && <p className="text-xs text-slate-500 mt-1">{note}</p>}
    </div>
  );
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAppSettings().then(s => setSettings({ ...DEFAULTS, ...s })).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof AppSettings>(key: K, val: AppSettings[K]) => setSettings(prev => ({ ...prev, [key]: val }));

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await updateAppSettings(settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      setError((e as Error).message);
    }
    setSaving(false);
  };

  if (loading) return (
    <div className="p-8">
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {[...Array(2)].map((_, i) => <div key={i} className="h-64 rounded-2xl bg-white/5 animate-pulse" />)}
      </div>
    </div>
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white">Settings</h1>
          <p className="text-slate-400 text-sm mt-1">Changes apply to the live site</p>
        </div>
        <button onClick={save} disabled={saving} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors">
          {saved ? <><CheckCircle size={16} /> Saved!</> : <><Save size={16} /> {saving ? 'Saving…' : 'Save All'}</>}
        </button>
      </div>

      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Section icon={<Globe size={16} />} title="Website">
          <Field label="Maintenance mode" note="Visitors see a maintenance notice on every page except this admin panel. Takes effect on their next page load.">
            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={settings.maintenanceMode} onChange={e => set('maintenanceMode', e.target.checked)} />
              <span className={`text-sm ${settings.maintenanceMode ? 'text-rose-400 font-semibold' : 'text-slate-300'}`}>{settings.maintenanceMode ? 'Site offline' : 'Site online'}</span>
            </label>
          </Field>
          <Field label="Contact email" note="Footer, contact and policy pages. Empty keeps the built-in address.">
            <input aria-label="Contact email" type="email" value={settings.contactEmail} onChange={e => set('contactEmail', e.target.value)} placeholder={CONTACT_EMAIL} className={INPUT} />
          </Field>
          <Field label="X (Twitter) link" note="Footer icon. Empty keeps the built-in link.">
            <input aria-label="X (Twitter) link" type="url" value={settings.xUrl} onChange={e => set('xUrl', e.target.value)} placeholder={X_URL} className={INPUT} />
          </Field>
        </Section>

        <Section icon={<Keyboard size={16} />} title="Typing Behavior">
          <Field label="Mistake Handling" note="Lenient: keep typing past errors, they're just marked red. Strict: a wrong keystroke is rejected — the user must correct it before continuing. Applies site-wide on the public typing test page.">
            <div className="grid grid-cols-2 gap-2">
              {(['lenient', 'strict'] as const).map(mode => (
                <button
                  key={mode}
                  onClick={() => set('mistakeHandling', mode)}
                  className={`py-2.5 rounded-xl text-sm font-semibold capitalize transition-colors border ${
                    settings.mistakeHandling === mode
                      ? 'bg-indigo-600 border-indigo-500 text-white'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:border-indigo-500/40'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </Field>
        </Section>

        <Section icon={<Key size={16} />} title="Secrets & API Keys">
          <div className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3 text-sm text-amber-300">
            <Lock size={16} className="shrink-0 mt-0.5" />
            <p>These are environment variables on the VPS backend (<code className="text-amber-200">GEMINI_API_KEY</code>, <code className="text-amber-200">GROQ_API_KEY</code>, <code className="text-amber-200">SUPABASE_SERVICE_KEY</code>), not editable here. Storing live secrets behind a settings-page UI is a different risk tier than the rest of this form — change them on the server, then restart the API.</p>
          </div>
          <Field label="Rewrite Model" note="Set in backend/generation/groqClient.js">
            <input disabled value="Groq openai/gpt-oss-120b (source/dedup stay on Gemini 2.5 Flash + embeddings)" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-500 cursor-not-allowed" />
          </Field>
          <Field label="Generation Schedule" note="Set in backend/cronService.js">
            <input disabled value="3:00 AM IST · 12 tests/day (4 EN + 4 HI/Mangal + 4 HI/Kruti)" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-500 cursor-not-allowed" />
          </Field>
        </Section>
      </div>
    </div>
  );
}
