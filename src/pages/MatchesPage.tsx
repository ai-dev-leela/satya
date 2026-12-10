import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Loader2, X } from 'lucide-react';
import {
  confirmMatch,
  fetchMatches,
  MatchRecord,
  rejectMatch,
} from '../api/client';
import { useAppContext } from '../context/AppContext';
import { ConfidenceMeter } from '../components/ConfidenceMeter';
import { ItemImage } from '../components/ItemImage';

const STATUS_TABS = [
  { key: '', label: 'All Matches' },
  { key: 'verification', label: 'Verification' },
  { key: 'suggested', label: 'Suggested' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'rejected', label: 'Rejected' },
];

export function MatchesPage() {
  const { addToast, refreshUnreadCount } = useAppContext();
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMatches(statusFilter || undefined);
      setMatches(data);
    } catch {
      setError('Could not load matches.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  async function handleConfirm(matchId: number) {
    setBusyId(matchId);
    try {
      await confirmMatch(matchId);
      await Promise.all([loadMatches(), refreshUnreadCount()]);
      addToast({
        tone: 'success',
        title: 'Match promoted to verification',
        description: 'Generated 3 ownership verification questions and notified both users.',
      });
    } catch {
      addToast({ tone: 'error', title: 'Could not confirm match' });
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(matchId: number) {
    setBusyId(matchId);
    try {
      await rejectMatch(matchId);
      await loadMatches();
      addToast({ tone: 'info', title: 'Match dismissed' });
    } catch {
      addToast({ tone: 'error', title: 'Could not dismiss match' });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-indigo-950">
            AI Detective Matches
          </h1>
          <p className="mt-1.5 text-slate-600">
            Review confidence scores, signal breakdowns, and verify ownership before item handoff.
          </p>
        </div>

        {/* Segmented Status Tabs */}
        <div className="inline-flex flex-wrap p-1 bg-slate-100 rounded-lg border border-slate-200">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tab.key
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800 flex justify-between items-center">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadMatches}
            className="px-3 py-1 bg-white border border-rose-200 rounded-md text-xs font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse h-48" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No matches in this view
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Browse open items and click &ldquo;Run AI Match&rdquo;, or load the campus demo dataset
            from the Dashboard.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              to="/browse"
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-900 rounded-lg"
            >
              Browse Items
            </Link>
            <Link
              to="/dashboard"
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
            >
              Open Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {matches.map((match) => (
            <div
              key={match.id}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div className="text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-800">Match #{match.id}</span> ·{' '}
                  {match.lost_item?.category} · Created{' '}
                  <span className="tabular-nums">
                    {new Date(match.created_at + 'Z').toLocaleDateString()}
                  </span>
                </div>
                <div className="text-xs font-semibold capitalize px-2.5 py-1 rounded bg-slate-100 text-slate-800">
                  {match.status}
                </div>
              </div>

              {/* Side-by-Side Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex gap-4 items-start">
                  <div className="w-24 h-24 rounded-lg overflow-hidden border border-slate-200 shrink-0">
                    <ItemImage
                      src={match.lost_item?.image_path}
                      alt={match.lost_item?.title || 'Lost item'}
                      category={match.lost_item?.category || 'Accessories'}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-indigo-900">
                      Lost · {match.lost_item?.location}
                    </div>
                    <Link
                      to={`/items/${match.lost_item?.id}`}
                      className="font-display text-base font-bold text-slate-900 hover:text-indigo-900 line-clamp-1"
                    >
                      {match.lost_item?.title}
                    </Link>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                      {match.lost_item?.description}
                    </p>
                    <div className="text-xs text-slate-500 mt-1.5">
                      Owner: {match.lost_user?.name || 'Reporter'}
                    </div>
                  </div>
                </div>

                <div className="flex gap-4 items-start">
                  <div className="w-24 h-24 rounded-lg overflow-hidden border border-slate-200 shrink-0">
                    <ItemImage
                      src={match.found_item?.image_path}
                      alt={match.found_item?.title || 'Found item'}
                      category={match.found_item?.category || 'Accessories'}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-amber-700">
                      Found · {match.found_item?.location}
                    </div>
                    <Link
                      to={`/items/${match.found_item?.id}`}
                      className="font-display text-base font-bold text-slate-900 hover:text-indigo-900 line-clamp-1"
                    >
                      {match.found_item?.title}
                    </Link>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                      {match.found_item?.description}
                    </p>
                    <div className="text-xs text-slate-500 mt-1.5">
                      Finder: {match.found_user?.name || 'Finder'}
                    </div>
                  </div>
                </div>
              </div>

              {/* Confidence Meter + Breakdown */}
              <ConfidenceMeter confidence={match.confidence} breakdown={match.score_breakdown} />

              {/* Action Row */}
              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                {match.status === 'suggested' && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === match.id}
                      onClick={() => handleReject(match.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                    >
                      <X className="w-4 h-4" />
                      Dismiss
                    </button>
                    <button
                      type="button"
                      disabled={busyId === match.id}
                      onClick={() => handleConfirm(match.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg transition-colors"
                    >
                      {busyId === match.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Check className="w-4 h-4" />
                      )}
                      Confirm &amp; Start Verification
                    </button>
                  </>
                )}

                {match.status === 'verification' && (
                  <Link
                    to={`/verify/${match.id}`}
                    className="inline-flex items-center gap-1.5 px-5 py-2 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg transition-colors"
                  >
                    Answer Verification Questions
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                )}

                {match.status === 'confirmed' && (
                  <Link
                    to={`/verify/${match.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors"
                  >
                    View Recovery Summary
                  </Link>
                )}

                {match.status === 'rejected' && match.retry_count < 1 && (
                  <Link
                    to={`/verify/${match.id}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-amber-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
                  >
                    Open Retry Option
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
