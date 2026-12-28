import type { DashboardStats, AnalyticsPoint, PlatformUser, TypingTest, Category, ActivityLog, AppSettings, SeoTest, AdminAnalytics } from './types';

import { adminFetch, storeProof } from './session';

const API = import.meta.env.VITE_API_URL || 'https://api.fasttypinglab.com';

async function authed(path: string, init?: RequestInit): Promise<Response> {
  const res = await adminFetch(path, init);
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || `Request to ${path} failed (${res.status})`);
  return res;
}

async function authedJson<T>(path: string, init?: RequestInit): Promise<T> {
  return (await authed(path, init)).json();
}

// ─── Overview (real) ───────────────────────────────────────
export interface OverviewData {
  stats: DashboardStats;
  chartData: AnalyticsPoint[];
  difficultyDistribution: { easy: number; medium: number; hard: number };
}

export async function fetchOverview(): Promise<OverviewData> {
  return authedJson('/api/admin/stats');
}

// ─── Analytics (real, from test_sessions/users) ─────────────
export async function fetchAdminAnalytics(): Promise<AdminAnalytics> {
  return authedJson('/api/admin/analytics');
}

// ─── Tests (real) ────────────────────────────────────────────
export async function fetchAdminTests(): Promise<TypingTest[]> {
  return authedJson('/api/admin/tests');
}

export async function deleteAdminTest(id: string): Promise<void> {
  await authed(`/api/admin/tests/${id}`, { method: 'DELETE' });
}

export type TestLayout = 'en' | 'mangal_inscript' | 'kruti_dev';
export interface TestInput {
  title: string;
  content: string;
  layout: TestLayout;
  difficulty_level: 'easy' | 'medium' | 'hard';
  category: string;
  excerpt: string;
  is_published: boolean;
}
export interface TestDetail extends Omit<TestInput, 'layout'> {
  id: string;
  display_content: string | null;
  keyboard_layout: Exclude<TestLayout, 'en'> | null;
}

export async function fetchAdminTest(id: string): Promise<TestDetail> {
  return authedJson(`/api/admin/tests/${id}`);
}

export async function saveAdminTest(id: string | null, body: Partial<TestInput>): Promise<void> {
  await authedJson(id ? `/api/admin/tests/${id}` : '/api/admin/tests', {
    method: id ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

// ─── Categories (real, derived from typing_test.category — read-only) ──
export async function fetchAdminCategories(): Promise<Category[]> {
  return authedJson('/api/admin/categories');
}

// ─── Users (real) ────────────────────────────────────────────
export async function fetchAdminUsers(): Promise<PlatformUser[]> {
  return authedJson('/api/admin/users');
}

export async function deleteAdminUser(id: string): Promise<void> {
  await authed(`/api/admin/users/${id}`, { method: 'DELETE' });
}

export async function setUserBanned(id: string, is_banned: boolean): Promise<void> {
  await authed(`/api/admin/users/${id}/ban`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_banned }),
  });
}

export interface UserSession {
  started_at: string;
  duration: number;
  net_wpm: number;
  accuracy: number;
  errors: number;
}

export async function fetchUserSessions(id: string): Promise<UserSession[]> {
  return authedJson(`/api/admin/users/${id}/sessions`);
}

// ─── Settings (real, non-secret fields — app_settings table) ───
export async function fetchAppSettings(): Promise<AppSettings> {
  return authedJson('/api/admin/settings');
}

export async function updateAppSettings(partial: Partial<AppSettings>): Promise<void> {
  await authedJson('/api/admin/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(partial),
  });
}

// ─── SEO (real, per typing_test row) ────────────────────────
export async function fetchAdminSeo(): Promise<SeoTest[]> {
  return authedJson('/api/admin/seo');
}

export async function updateTestSeo(id: string, fields: { seo_title?: string; seo_description?: string }): Promise<void> {
  await authed(`/api/admin/tests/${id}/seo`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  });
}

// ─── Activity logs (real — backs Logs/Security/Notifications) ──
export async function fetchAdminLogs(): Promise<ActivityLog[]> {
  return authedJson('/api/admin/logs');
}

// ─── Two-Factor Auth (TOTP, authenticator-app based) ────────
export async function fetch2faStatus(): Promise<{ enabled: boolean }> {
  return authedJson('/api/admin/2fa/status');
}

export async function start2faSetup(): Promise<{ secret: string; qrCode: string }> {
  return authedJson('/api/admin/2fa/setup', { method: 'POST' });
}

export async function verify2faSetup(code: string): Promise<{ enabled: boolean }> {
  const data = await authedJson('/api/admin/2fa/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) }) as { enabled: boolean; twoFaProof?: string };
  storeProof(data.twoFaProof);
  return data;
}

export async function disable2fa(code: string): Promise<{ enabled: boolean }> {
  return authedJson('/api/admin/2fa/disable', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }) });
}

export async function submit2faLogin(pendingToken: string, code: string): Promise<{ accessToken: string; refreshToken?: string; twoFaProof?: string }> {
  const res = await fetch(`${API}/auth/login/2fa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pendingToken, code }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Invalid code');
  return res.json();
}

// ─── AI Generator — trigger one slot of the real backend pipeline ──
export type GenerationSlot = 'en' | 'hi_mangal' | 'hi_kruti';

export async function triggerGeneration(slot?: GenerationSlot, count?: number): Promise<{ message: string }> {
  return authedJson('/api/tests/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(slot ? { slot, count } : {}),
  });
}

export const FULL_BATCH_CONFIRM =
  'Run the full daily batch (12 tests)? It can take 30 minutes or more. Each test is published on the site and posted to Telegram.';

export interface GenerationLogEntry {
  id: string;
  run_date: string;
  slot: string;
  topic: string | null;
  status: 'success' | 'failed' | 'skipped_duplicate' | 'skipped_quality';
  test_id: string | null;
  error: string | null;
  attempt_count: number;
  created_at: string;
}

export async function fetchGenerationLog(): Promise<{ logs: GenerationLogEntry[]; summary: Record<string, number> }> {
  return authedJson('/api/admin/generation-log');
}
