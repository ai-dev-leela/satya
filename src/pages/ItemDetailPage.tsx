import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Loader2, Sparkles, Trash2 } from 'lucide-react';
import {
  AgentLog,
  deleteItem,
  fetchItemDetail,
  Item,
  MatchRecord,
  runMatchingForItem,
} from '../api/client';
import { useAppContext } from '../context/AppContext';
import { ConfidenceMeter } from '../components/ConfidenceMeter';
import { ItemImage } from '../components/ItemImage';

export function ItemDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast, refreshUnreadCount } = useAppContext();

  const [item, setItem] = useState<Item | null>(null);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [logs, setLogs] = useState<AgentLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningMatch, setRunningMatch] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchItemDetail(Number(id));
      setItem(data.item);
      setMatches(data.matches);
      setLogs(data.agent_logs);
    } catch {
      setError('Could not load item details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleRunMatch() {
    if (!item) return;
    setRunningMatch(true);
    try {
      const res = await runMatchingForItem(item.id);
      await Promise.all([loadDetail(), refreshUnreadCount()]);
      addToast({
        tone: res.new_matches_created > 0 ? 'success' : 'info',
        title:
          res.new_matches_created > 0
            ? `Discovered ${res.new_matches_created} new match${res.new_matches_created > 1 ? 'es' : ''}`
            : 'AI scan completed',
        description: `Evaluated ${res.evaluated_count} opposite-type campus reports.`,
      });
    } catch {
      addToast({ tone: 'error', title: 'Matching failed', description: 'Please try again.' });
    } finally {
      setRunningMatch(false);
    }
  }

  async function handleDelete() {
    if (!item) return;
    setDeleting(true);
    try {
      await deleteItem(item.id);
      addToast({ tone: 'info', title: 'Item report deleted' });
      navigate('/browse');
    } catch {
      addToast({ tone: 'error', title: 'Could not delete item' });
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 animate-pulse space-y-4">
          <div className="h-6 w-1/3 bg-slate-200 rounded" />
          <div className="h-64 w-full bg-slate-200 rounded-lg" />
        </div>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">Item unavailable</h1>
        <p className="text-slate-600 mt-2">{error || 'This item could not be found.'}</p>
        <Link
          to="/browse"
          className="inline-flex items-center gap-2 mt-5 px-4 py-2 text-sm font-semibold text-white bg-indigo-900 rounded-lg"
        >
          Back to Browse
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <Link
          to="/browse"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Browse Items
        </Link>
      </div>

      {/* Main Detail Card */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50">
          <ItemImage
            src={item.image_path}
            alt={item.title}
            category={item.category}
            className="w-full h-80 lg:h-full min-h-[300px]"
          />
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                <strong
                  className={item.report_type === 'lost' ? 'text-indigo-900' : 'text-amber-700'}
                >
                  {item.report_type === 'lost' ? 'Lost Item' : 'Found Item'}
                </strong>{' '}
                · {item.category} · {item.location}
              </span>
              <span className="font-mono text-slate-700 capitalize font-semibold">
                Status: {item.status}
              </span>
            </div>

            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-slate-900">
              {item.title}
            </h1>
            <p className="mt-4 text-slate-700 leading-relaxed">{item.description}</p>

            <div className="mt-6 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-xs text-slate-500">Occurred Date &amp; Time</div>
                <div className="font-medium text-slate-900 mt-0.5 tabular-nums">
                  {new Date(item.occurred_at).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Reported By</div>
                <div className="font-medium text-slate-900 mt-0.5">
                  {item.reporter_name || 'Campus Member'}
                </div>
                <div className="text-xs text-slate-500">{item.reporter_email}</div>
              </div>
              {item.image_hash && (
                <div className="sm:col-span-2">
                  <div className="text-xs text-slate-500">64-bit Perceptual Image Hash</div>
                  <div className="font-mono text-xs text-slate-700 mt-0.5 tabular-nums">
                    {item.image_hash}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={handleRunMatch}
              disabled={runningMatch || item.status === 'resolved'}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 disabled:opacity-50 rounded-lg transition-colors"
            >
              {runningMatch ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-300" />
              )}
              {runningMatch ? 'Scanning Campus Reports...' : 'Run AI Match'}
            </button>

            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-600">Delete this report?</span>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-rose-700 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Delete Report
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Related Matches */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-indigo-950">
          Related Matches ({matches.length})
        </h2>

        {matches.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">
            No matches linked yet. Click <strong>Run AI Match</strong> above to compare this item
            against all open opposite-type campus reports.
          </div>
        ) : (
          <div className="space-y-4">
            {matches.map((match) => {
              const other = item.report_type === 'lost' ? match.found_item : match.lost_item;
              return (
                <div
                  key={match.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row gap-5"
                >
                  <div className="w-full md:w-44 h-36 rounded-lg overflow-hidden border border-slate-200 shrink-0">
                    <ItemImage
                      src={other.image_path}
                      alt={other.title}
                      category={other.category}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="flex-1 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-500">
                          Match #{match.id} · {other.report_type.toUpperCase()} · {other.location}
                        </div>
                        <Link
                          to={`/items/${other.id}`}
                          className="font-display text-lg font-bold text-slate-900 hover:text-indigo-900"
                        >
                          {other.title}
                        </Link>
                      </div>
                      <span className="text-xs font-semibold capitalize px-2.5 py-1 rounded bg-slate-100 text-slate-800">
                        {match.status}
                      </span>
                    </div>

                    <ConfidenceMeter
                      confidence={match.confidence}
                      breakdown={match.score_breakdown}
                    />

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {match.status === 'verification' && (
                        <Link
                          to={`/verify/${match.id}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg"
                        >
                          Answer Verification
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      )}
                      {match.status === 'confirmed' && (
                        <Link
                          to={`/verify/${match.id}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg"
                        >
                          View Handoff Receipt
                        </Link>
                      )}
                      {match.status === 'suggested' && (
                        <Link
                          to="/matches"
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-amber-950 bg-amber-400 hover:bg-amber-300 rounded-lg"
                        >
                          Review in Matches
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Match Agent Logs */}
      {logs.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-indigo-950">Agent Reasoning Logs</h2>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {logs.map((log) => (
              <div key={log.id} className="p-4 text-sm">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                  <span className="font-semibold text-indigo-900">{log.agent_name}</span>
                  <span className="font-mono tabular-nums">
                    {new Date(log.created_at + 'Z').toLocaleString()}
                  </span>
                </div>
                <p className="text-slate-700">{log.reasoning}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
