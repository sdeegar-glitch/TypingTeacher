import { useState, useMemo, useEffect, useCallback, Fragment } from 'react';
import LoadError from '../LoadError';
import { Search, Ban, Shield, Trash2, Eye, ChevronDown, Download } from 'lucide-react';
import type { PlatformUser } from '../types';
import { fetchAdminUsers, deleteAdminUser, setUserBanned, fetchUserSessions, type UserSession } from '../api';

const ROLE_COLORS: Record<string, string> = {
  admin: 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30',
  user: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
  moderator: 'bg-violet-500/20 text-violet-400 border-violet-500/30',
  content_manager: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function UsersPage() {
  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filterRole, setFilterRole] = useState('all');
  const [page, setPage] = useState(1);
  const PER_PAGE = 8;
  const [viewing, setViewing] = useState<{ id: string; sessions: UserSession[] | null; error?: boolean } | null>(null);

  const [loadError, setLoadError] = useState('');
  const load = useCallback(() => {
    fetchAdminUsers().then(setUsers).catch(e => setLoadError(e.message)).finally(() => setLoading(false));
  }, []);
  const retry = () => { setLoading(true); setLoadError(''); load(); };
  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    let u = users;
    const q = search.trim().toLowerCase();
    if (q) u = u.filter(x => x.email.toLowerCase().includes(q) || (x.name || '').toLowerCase().includes(q));
    if (filterRole !== 'all') u = u.filter(x => x.role === filterRole);
    return u;
  }, [users, search, filterRole]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  // Deleting the last row of the last page must not leave an empty page behind.
  if (page > totalPages) setPage(totalPages);
  const paged = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const toggleSelect = (id: string) => {
    const next = new Set(selectedIds);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelectedIds(next);
  };

  const deleteUser = async (id: string) => {
    if (!confirm('Permanently delete this user? This removes their account entirely and cannot be undone.')) return;
    try {
      await deleteAdminUser(id);
      setUsers(prev => prev.filter(u => u.id !== id));
    } catch (err) {
      alert(`Failed to delete user: ${(err as Error).message}`);
    }
  };

  const toggleBan = async (user: PlatformUser) => {
    const next = !user.is_banned;
    if (!confirm(`${next ? 'Ban' : 'Unban'} ${user.email}?${next ? ' They will be unable to log in.' : ''}`)) return;
    try {
      await setUserBanned(user.id, next);
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_banned: next } : u));
    } catch (err) {
      alert(`Failed to update ban status: ${(err as Error).message}`);
    }
  };

  const viewUser = (id: string) => {
    if (viewing?.id === id) { setViewing(null); return; }
    setViewing({ id, sessions: null });
    fetchUserSessions(id)
      .then(sessions => setViewing(v => (v?.id === id ? { id, sessions } : v)))
      .catch(() => setViewing(v => (v?.id === id ? { id, sessions: [], error: true } : v)));
  };

  const bulk = async (action: 'ban' | 'delete') => {
    const ids = [...selectedIds];
    const warning = action === 'delete'
      ? `Permanently delete ${ids.length} account(s)? This cannot be undone.`
      : `Ban ${ids.length} account(s)? They will be unable to log in.`;
    if (!confirm(warning)) return;
    const done = new Set<string>();
    for (const id of ids) {
      try {
        await (action === 'delete' ? deleteAdminUser(id) : setUserBanned(id, true));
        done.add(id);
      } catch { /* counted below */ }
    }
    setUsers(prev => action === 'delete'
      ? prev.filter(u => !done.has(u.id))
      : prev.map(u => (done.has(u.id) ? { ...u, is_banned: true } : u)));
    setSelectedIds(new Set());
    if (done.size < ids.length) alert(`${ids.length - done.size} of ${ids.length} failed (your own admin account can't be changed).`);
  };

  const exportCsv = () => {
    // Names are chosen by users: quote everything and defuse spreadsheet formulas.
    const cell = (v: unknown) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
    const rows = [
      ['Name', 'Email', 'Role', 'Tests', 'Best WPM', 'Accuracy', 'Joined', 'Banned'],
      ...filtered.map(u => [u.name, u.email, u.role, u.total_tests, u.best_wpm, u.average_accuracy, u.created_at, u.is_banned ? 'yes' : 'no']),
    ];
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'users.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white">Users Management</h1>
          <p className="text-slate-400 text-sm mt-1">{loading ? 'Loading…' : loadError ? 'Unavailable' : `${filtered.length} users found`}</p>
        </div>
        <button onClick={exportCsv} disabled={!filtered.length} className="flex items-center gap-2 disabled:opacity-50 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-colors">
          <Download size={16} /> Export CSV
        </button>
      </div>

      {loadError && <LoadError message={loadError} onRetry={retry} />}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/30"
          />
        </div>
        <div className="relative">
          <select
            value={filterRole}
            onChange={e => { setFilterRole(e.target.value); setPage(1); }}
            className="appearance-none bg-white/5 border border-white/10 text-slate-300 text-sm rounded-xl px-4 py-2.5 pr-8 focus:outline-none focus:border-indigo-500/50 cursor-pointer"
          >
            <option value="all">All Roles</option>
            <option value="admin">Admin</option>
            <option value="user">User</option>
            <option value="moderator">Moderator</option>
          </select>
          <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
        </div>
      </div>

      {/* Bulk Actions */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 bg-indigo-500/10 border border-indigo-500/30 rounded-xl px-4 py-2.5">
          <span className="text-indigo-300 text-sm font-semibold">{selectedIds.size} selected</span>
          <button onClick={() => setSelectedIds(new Set())} className="text-xs text-slate-400 hover:text-white ml-2">Clear</button>
          <div className="ml-auto flex gap-2">
            <button onClick={() => bulk('delete')} className="text-xs bg-red-500/20 text-red-400 border border-red-500/30 px-3 py-1 rounded-lg hover:bg-red-500/30 transition-colors">
              Bulk Delete
            </button>
            <button onClick={() => bulk('ban')} className="text-xs bg-amber-500/20 text-amber-400 border border-amber-500/30 px-3 py-1 rounded-lg hover:bg-amber-500/30 transition-colors">
              Bulk Ban
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5">
                <th className="px-4 py-3 text-left">
                  <input
                    type="checkbox"
                    onChange={e => setSelectedIds(e.target.checked ? new Set(paged.map(u => u.id)) : new Set())}
                    className="rounded"
                  />
                </th>
                {['User', 'Role', 'Tests', 'Best WPM', 'Accuracy', 'Joined', 'Status', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading && (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">Loading users…</td></tr>
              )}
              {!loading && !loadError && paged.length === 0 && (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-sm text-slate-500">No users found.</td></tr>
              )}
              {paged.map(user => (
                <Fragment key={user.id}>
                <tr className="hover:bg-white/3 transition-colors">
                  <td className="px-4 py-3">
                    <input type="checkbox" checked={selectedIds.has(user.id)} onChange={() => toggleSelect(user.id)} className="rounded" />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold text-sm shrink-0">
                        {(user.name || user.email)[0].toUpperCase()}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-white">{user.name || '—'}</div>
                        <div className="text-xs text-slate-500">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full border ${ROLE_COLORS[user.role] || ROLE_COLORS.user}`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-300">{user.total_tests}</td>
                  <td className="px-4 py-3">
                    <span className="text-sm font-bold text-indigo-400">{user.best_wpm}</span>
                    <span className="text-slate-500 text-xs"> wpm</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-slate-300">{user.average_accuracy}%</td>
                  <td className="px-4 py-3 text-xs text-slate-400">{formatDate(user.created_at)}</td>
                  <td className="px-4 py-3">
                    {user.is_banned ? (
                      <span className="text-xs font-semibold px-2 py-1 rounded-full bg-red-500/20 text-red-400 border border-red-500/30">Banned</span>
                    ) : (
                      <span className="text-xs font-semibold px-2 py-1 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Active</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button title="Recent sessions" aria-expanded={viewing?.id === user.id} onClick={() => viewUser(user.id)} className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
                        <Eye size={14} />
                      </button>
                      <button title={user.is_banned ? 'Unban' : 'Ban'} onClick={() => toggleBan(user)} className="p-1.5 text-slate-400 hover:text-amber-400 hover:bg-amber-400/10 rounded-lg transition-colors">
                        {user.is_banned ? <Shield size={14} /> : <Ban size={14} />}
                      </button>
                      <button title="Delete" onClick={() => deleteUser(user.id)} className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
                {viewing?.id === user.id && (
                  <tr>
                    <td colSpan={9} className="px-4 py-3 bg-black/20 text-xs text-slate-300">
                      {viewing.sessions === null ? 'Loading…'
                        : viewing.error ? 'Could not load sessions.'
                        : viewing.sessions.length === 0 ? 'No typing sessions yet.'
                        : (
                          <ul className="space-y-1">
                            {viewing.sessions.map(s => (
                              <li key={s.started_at}>
                                {formatDate(s.started_at)} · {Math.round(s.net_wpm)} wpm · {Math.round(s.accuracy)}% · {s.errors} errors · {s.duration}s
                              </li>
                            ))}
                          </ul>
                        )}
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-white/5">
          <span className="text-xs text-slate-400">Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1.5 text-xs bg-white/5 border border-white/10 text-slate-300 rounded-lg disabled:opacity-30 hover:bg-white/10 transition-colors">
              Previous
            </button>
            <button disabled={page === totalPages} onClick={() => setPage(p => p + 1)} className="px-3 py-1.5 text-xs bg-white/5 border border-white/10 text-slate-300 rounded-lg disabled:opacity-30 hover:bg-white/10 transition-colors">
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
