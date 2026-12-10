import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Database, Loader2, RefreshCw } from 'lucide-react';
import {
  DashboardStats,
  fetchDashboardStats,
  seedDemoDataset,
} from '../api/client';
import { useAppContext } from '../context/AppContext';
import { ConfidenceMeter } from '../components/ConfidenceMeter';

export function DashboardPage() {
  const { addToast, refreshUsers, refreshUnreadCount } = useAppContext();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDashboardStats();
      setStats(data);
    } catch {
      setError('Could not load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  async function handleLoadDemo() {
    setSeeding(true);
    try {
      await seedDemoDataset();
      await Promise.all([loadStats(), refreshUsers(), refreshUnreadCount()]);
      addToast({
        tone: 'success',
        title: 'Demo dataset loaded',
        description: '4 campus users, 12 lost & found items, matches, and agent logs restored.',
      });
    } catch {
      addToast({ tone: 'error', title: 'Failed to load demo data' });
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header + Seed Button */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-indigo-950">
            Detective Operations Dashboard
          </h1>
          <p className="mt-1.5 text-slate-600">
            Real-time recovery counts, recent match activity, and the multi-agent reasoning log.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadStats}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleLoadDemo}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-amber-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            {seeding ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Database className="w-4 h-4" />
            )}
            {seeding ? 'Loading Demo Data...' : 'Load Demo Data'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* 4-Column KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Total Lost Items</div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-indigo-950">
            {loading ? '—' : stats?.total_lost ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {stats?.open_items ?? 0} open across campus
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Total Found Items</div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-indigo-950">
            {loading ? '—' : stats?.total_found ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">Turned in by community</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Matches Found</div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-amber-600">
            {loading ? '—' : stats?.matches_found ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {stats?.verification_pending ?? 0} awaiting verification
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">Items Returned</div>
          <div className="mt-2 font-mono text-3xl font-bold tabular-nums text-emerald-700">
            {loading ? '—' : stats?.items_returned ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-500">Verified ownership handoffs</div>
        </div>
      </div>

      {/* Main Two-Column Activity + AI Detective Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Recent Activity & Matches */}
        <div className="lg:col-span-6 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-indigo-950">
                Recent Match Queue
              </h2>
              <Link to="/matches" className="text-xs font-semibold text-indigo-900 hover:underline">
                View all →
              </Link>
            </div>

            {!stats || stats.recent_matches.length === 0 ? (
              <p className="text-sm text-slate-600 py-6">
                No matches yet. Click &ldquo;Load Demo Data&rdquo; or run AI Match on an item.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {stats.recent_matches.map((m) => (
                  <div key={m.id} className="py-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {m.lost_item?.title} ↔ {m.found_item?.title}
                      </div>
                      <span className="text-xs font-semibold capitalize text-slate-600 shrink-0">
                        {m.status}
                      </span>
                    </div>
                    <ConfidenceMeter confidence={m.confidence} compact />
                    <div className="flex justify-end">
                      {m.status === 'verification' ? (
                        <Link
                          to={`/verify/${m.id}`}
                          className="text-xs font-semibold text-indigo-900 hover:underline"
                        >
                          Verify Ownership →
                        </Link>
                      ) : (
                        <Link
                          to="/matches"
                          className="text-xs font-medium text-slate-600 hover:text-indigo-900"
                        >
                          Inspect Match →
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-indigo-950">
                Latest Campus Reports
              </h2>
              <Link to="/browse" className="text-xs font-semibold text-indigo-900 hover:underline">
                Browse all →
              </Link>
            </div>

            <div className="divide-y divide-slate-200">
              {stats?.recent_items.map((item) => (
                <Link
                  key={item.id}
                  to={`/items/${item.id}`}
                  className="py-3 flex items-center justify-between gap-4 hover:bg-slate-50/80 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-500">
                      <span
                        className={
                          item.report_type === 'lost' ? 'text-indigo-900 font-medium' : 'text-amber-700 font-medium'
                        }
                      >
                        {item.report_type.toUpperCase()}
                      </span>{' '}
                      · {item.category} · {item.location}
                    </div>
                  </div>
                  <span className="text-xs font-medium capitalize text-slate-600 shrink-0">
                    {item.status}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Right: AI Detective Timeline */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="pb-4 border-b border-slate-200">
            <h2 className="font-display text-lg font-bold text-indigo-950">
              AI Detective Timeline
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Step-by-step reasoning from Intake, Matching, Verification, Notification, and Resolution agents.
            </p>
          </div>

          {!stats || stats.agent_timeline.length === 0 ? (
            <p className="text-sm text-slate-600 py-6">
              Agent logs will appear here as items are submitted and matched.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100 max-h-[640px] overflow-y-auto pr-1">
              {stats.agent_timeline.map((log) => (
                <div key={log.id} className="py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-indigo-900">
                      {log.agent_name} · <span className="text-amber-700">{log.action}</span>
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums shrink-0">
                      {new Date(log.created_at + 'Z').toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{log.reasoning}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
