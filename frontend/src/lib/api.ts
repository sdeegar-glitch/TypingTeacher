export const API_URL = import.meta.env.VITE_API_URL || 'https://api.fasttypinglab.com';

import { isTauri, offlineList, offlineBySlug } from './offlineTests';

/**
 * Fetch a track's test list. Tries the network first (short timeout) and falls
 * back to the bundled offline tests when the request fails, is empty, or when
 * running in the desktop app with no connection. Never throws.
 */
// In the desktop app we want a snappy fall-through to bundled content when
// offline. On the web we keep a generous timeout so a slow Render cold-start
// still resolves to the full catalogue instead of the small bundled subset.
const NET_TIMEOUT = () => (isTauri() ? 4000 : 60000);

export async function fetchTestList(query: Record<string, string> = {}): Promise<any[]> {
  const params = new URLSearchParams(query).toString();
  try {
    const res = await fetch(`${API_URL}/api/tests/latest?${params}`, { signal: AbortSignal.timeout(NET_TIMEOUT()) });
    const json = await res.json();
    if (Array.isArray(json) && json.length) return json;
    return offlineList(query);
  } catch {
    return offlineList(query);
  }
}

export interface TestPage {
  data: any[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

/**
 * One page of a track's test list, via the server-paginated /api/tests
 * (unlike fetchTestList's /api/tests/latest, which returns up to 100 at once
 * with no paging — used by the tests hub, whose catalogue grows every day).
 * Falls back to slicing the bundled offline list the same way on failure.
 */
export async function fetchTestPage(query: Record<string, string>, page: number, limit = 12): Promise<TestPage> {
  const params = new URLSearchParams({ ...query, page: String(page), limit: String(limit) }).toString();
  try {
    const res = await fetch(`${API_URL}/api/tests?${params}`, { signal: AbortSignal.timeout(NET_TIMEOUT()) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const json = await res.json();
    if (!Array.isArray(json?.data)) throw new Error('unexpected response shape');
    return json;
  } catch {
    const all = offlineList(query);
    const start = (page - 1) * limit;
    return {
      data: all.slice(start, start + limit),
      meta: { total: all.length, page, limit, totalPages: Math.max(1, Math.ceil(all.length / limit)) },
    };
  }
}

/** Fetch a single test by slug/id, falling back to the bundled offline copy. */
export async function fetchTestBySlug(slug: string): Promise<any | null> {
  try {
    const res = await fetch(`${API_URL}/api/tests/${encodeURIComponent(slug)}`, { signal: AbortSignal.timeout(NET_TIMEOUT()) });
    if (!res.ok) throw new Error('not ok');
    const json = await res.json();
    if (json && json.content) return json;
    return offlineBySlug(slug);
  } catch {
    return offlineBySlug(slug);
  }
}

interface SessionPayload {
  user_id?: string | null;
  test_id?: number | null;
  duration: number;
  gross_wpm: number;
  net_wpm: number;
  errors: number;
  accuracy: number;
  lang?: string;
  /** Per-key breakdown for the heatmap / AI weak-key analysis. */
  key_stats?: { key: string; hits: number; errors: number; total_ms: number }[];
  /** Which typing engine produced this run ('v1' | 'v2') and how text was entered. */
  engine_version?: string;
  input_method?: string;
}

function authHeader(): Record<string, string> {
  try {
    const token = localStorage.getItem('accessToken');
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

/** POST a completed typing session to the backend. Fire-and-forget — never throws. */
export async function saveSession(payload: SessionPayload): Promise<void> {
  try {
    await fetch(`${API_URL}/test_sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify(payload),
    });
  } catch {
    // non-blocking — local localStorage save is the source of truth
  }
}

interface GameScorePayload {
  game: string;
  score: number;
  wpm?: number;
  accuracy?: number;
  duration?: number;
  difficulty?: string;
  xp?: number;
}

/** POST a game result to /api/game-scores (kept out of typing sessions). Fire-and-forget. */
export async function saveGameScore(payload: GameScorePayload): Promise<void> {
  try {
    await fetch(`${API_URL}/api/game-scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body: JSON.stringify({
        game: payload.game,
        score: Math.max(0, Math.round(payload.score)),
        ...(payload.wpm !== undefined ? { wpm: Math.round(payload.wpm) } : {}),
        ...(payload.accuracy !== undefined ? { accuracy: payload.accuracy } : {}),
        ...(payload.duration !== undefined ? { duration: Math.round(payload.duration) } : {}),
      }),
    });
  } catch {}
}

/** Fetch the global leaderboard. Returns empty array on error. */
export async function fetchLeaderboard(): Promise<any[]> {
  try {
    const res = await fetch(`${API_URL}/leaderboard`);
    const json = await res.json();
    return Array.isArray(json) ? json : [];
  } catch { return []; }
}

/** Call the AI coach with recent session data. Returns analysis object. */
export async function analyzeWithAI(sessions: any[]): Promise<any> {
  const res = await fetch(`${API_URL}/api/ai/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessions }),
  });
  if (!res.ok) throw new Error('AI analyze failed');
  return res.json();
}

/* ─── Visitor tracking ──────────────────────────────────────────── */

const VISITOR_ID_KEY = 'ftl_visitor_id';

/** Stable per-browser id used to distinguish unique visitors. */
function getVisitorId(): string {
  let id = localStorage.getItem(VISITOR_ID_KEY);
  if (!id) {
    id = (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);
    localStorage.setItem(VISITOR_ID_KEY, id);
  }
  return id;
}

export interface VisitorCount {
  total: number;
  unique: number | null;
}

/** Record one visit and return updated totals. Fire-and-forget — never throws. */
export async function trackVisit(path: string): Promise<VisitorCount> {
  try {
    const res = await fetch(`${API_URL}/api/visitors/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitor_id: getVisitorId(),
        path,
        referrer: document.referrer || null,
      }),
    });
    return await res.json();
  } catch {
    return { total: 0, unique: null };
  }
}

/** Fetch current visit totals. Returns zeros on error. */
export async function fetchVisitorCount(): Promise<VisitorCount> {
  try {
    const res = await fetch(`${API_URL}/api/visitors/count`);
    // An error body has no totals; rendering it used to blank the whole page.
    if (!res.ok) return { total: 0, unique: null };
    return await res.json();
  } catch {
    return { total: 0, unique: null };
  }
}

/* ─── AI Tutor (Groq) ───────────────────────────────────────────── */

export interface TutorStats {
  avgWpm: number;
  bestWpm: number;
  avgAccuracy: number;
  totalSessions: number;
  trend: 'improving' | 'declining' | 'stable';
  hindiShare: number;
  goal?: string;
}

export interface TutorPlan {
  level: string;
  analysis: string;
  strengths: string[];
  weakAreas: string[];
  targetWpm: number;
  plan: { title: string; detail: string }[];
  dailyRoutine: string[];
  practiceText: string;
  encouragement: string;
  avgWpm?: number;
  bestWpm?: number;
  avgAccuracy?: number;
}

/** Ask the Groq-powered AI tutor for a one-shot personalized improvement plan. */
export async function getTutorPlan(stats: TutorStats): Promise<TutorPlan> {
  const res = await fetch(`${API_URL}/api/ai/tutor`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stats }),
  });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error || 'The AI tutor is busy right now. Please try again in a moment.');
  }
  return res.json();
}

/** Fetch the site-wide mistake-handling mode (admin-configurable). Defaults to 'lenient' on any error. */
export async function fetchMistakeHandlingMode(): Promise<'strict' | 'lenient'> {
  try {
    const res = await fetch(`${API_URL}/api/settings/public`);
    const json = await res.json();
    return json.mistakeHandling === 'strict' ? 'strict' : 'lenient';
  } catch {
    return 'lenient';
  }
}
