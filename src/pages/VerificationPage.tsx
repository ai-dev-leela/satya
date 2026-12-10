import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  fetchVerificationQuestions,
  MatchRecord,
  retryVerification,
  submitVerificationAnswers,
  VerificationQuestion,
} from '../api/client';
import { useAppContext } from '../context/AppContext';
import { ConfidenceMeter } from '../components/ConfidenceMeter';
import { ItemImage } from '../components/ItemImage';

export function VerificationPage() {
  const { matchId } = useParams();
  const { addToast, refreshUnreadCount } = useAppContext();

  const [match, setMatch] = useState<MatchRecord | null>(null);
  const [questions, setQuestions] = useState<VerificationQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!matchId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchVerificationQuestions(Number(matchId));
      setMatch(data.match);
      setQuestions(data.questions);
      const initial: Record<number, string> = {};
      for (const q of data.questions) {
        initial[q.id] = q.answer || '';
      }
      setAnswers(initial);
    } catch {
      setError('Could not load verification challenge for this match.');
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!match) return;

    const payload = questions.map((q) => ({
      question_id: q.id,
      answer: (answers[q.id] || '').trim(),
    }));

    if (payload.some((p) => !p.answer)) {
      addToast({
        tone: 'warning',
        title: 'Answer all 3 questions',
        description: 'Please provide an answer for each detective prompt before submitting.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitVerificationAnswers(match.id, payload);
      setMatch(res.match);
      setQuestions(res.questions);
      await refreshUnreadCount();

      addToast({
        tone: res.passed ? 'success' : 'error',
        title: res.passed ? 'Ownership verified!' : 'Verification did not pass',
        description: res.passed
          ? `Scored ${res.correctCount}/${res.totalCount}. Contact details unlocked for pickup.`
          : `Scored ${res.correctCount}/${res.totalCount}. ${res.retryAllowed ? 'You have 1 retry remaining.' : 'No retries left.'}`,
      });
    } catch {
      addToast({ tone: 'error', title: 'Submission failed' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRetry() {
    if (!match) return;
    setRetrying(true);
    try {
      const res = await retryVerification(match.id);
      setMatch(res.match);
      setQuestions(res.questions);
      const cleared: Record<number, string> = {};
      for (const q of res.questions) cleared[q.id] = '';
      setAnswers(cleared);
      addToast({ tone: 'info', title: 'Retry started', description: 'Please review the clues and submit carefully.' });
    } catch {
      addToast({ tone: 'error', title: 'Retry is no longer available' });
    } finally {
      setRetrying(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-8 animate-pulse h-64" />
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">Challenge unavailable</h1>
        <p className="text-slate-600 mt-2">{error}</p>
        <Link
          to="/matches"
          className="inline-flex mt-5 px-4 py-2 text-sm font-semibold text-white bg-indigo-900 rounded-lg"
        >
          Back to Matches
        </Link>
      </div>
    );
  }

  const isConfirmed = match.status === 'confirmed';
  const isRejected = match.status === 'rejected';
  const correctCount = questions.filter((q) => q.is_correct === 1).length;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <Link
          to="/matches"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Matches
        </Link>
      </div>

      {/* Match Header Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Match #{match.id} · Ownership Challenge · Lost Owner: {match.lost_user?.name}
            </div>
            <h1 className="font-display text-2xl font-bold text-indigo-950 mt-1">
              Verify Ownership for {match.lost_item?.title}
            </h1>
          </div>
          <span className="text-xs font-semibold capitalize px-3 py-1 rounded bg-slate-100 text-slate-800">
            {match.status}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="flex gap-3 items-center bg-slate-50 border border-slate-200/80 rounded-lg p-3">
            <div className="w-16 h-16 rounded-md overflow-hidden border border-slate-200 shrink-0">
              <ItemImage
                src={match.lost_item?.image_path}
                alt={match.lost_item?.title || 'Lost'}
                category={match.lost_item?.category || 'Accessories'}
                className="w-full h-full"
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-indigo-900">Your Lost Report</div>
              <div className="text-sm font-semibold text-slate-900 truncate">
                {match.lost_item?.title}
              </div>
              <div className="text-xs text-slate-500 truncate">{match.lost_item?.location}</div>
            </div>
          </div>

          <div className="flex gap-3 items-center bg-slate-50 border border-slate-200/80 rounded-lg p-3">
            <div className="w-16 h-16 rounded-md overflow-hidden border border-slate-200 shrink-0">
              <ItemImage
                src={match.found_item?.image_path}
                alt={match.found_item?.title || 'Found'}
                category={match.found_item?.category || 'Accessories'}
                className="w-full h-full"
              />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-700">Found Turn-In</div>
              <div className="text-sm font-semibold text-slate-900 truncate">
                {match.found_item?.title}
              </div>
              <div className="text-xs text-slate-500 truncate">{match.found_item?.location}</div>
            </div>
          </div>
        </div>

        <ConfidenceMeter confidence={match.confidence} breakdown={match.score_breakdown} compact />
      </div>

      {/* Confirmed / Resolved Banner */}
      {isConfirmed && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-xl font-bold text-emerald-950">
                Ownership Confirmed ({correctCount}/{questions.length} Passed)
              </h2>
              <p className="text-sm text-emerald-800 mt-1">
                Both the lost and found reports are now marked <strong>Resolved</strong>. Arrange
                handoff directly with the finder using the verified contact details below.
              </p>
            </div>
          </div>

          <div className="bg-white border border-emerald-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-emerald-700 shrink-0" />
              <div>
                <div className="text-xs text-slate-500">Finder ({match.found_user?.name})</div>
                <div className="font-medium text-slate-900">{match.found_user?.email}</div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-emerald-700 shrink-0" />
              <div>
                <div className="text-xs text-slate-500">Phone</div>
                <div className="font-medium text-slate-900">
                  {match.found_user?.phone || 'Not provided'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <MapPin className="w-4 h-4 text-emerald-700 shrink-0" />
              <div>
                <div className="text-xs text-slate-500">Found Location</div>
                <div className="font-medium text-slate-900">{match.found_item?.location}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rejected Banner */}
      {isRejected && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <XCircle className="w-6 h-6 text-rose-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-rose-950">
                Verification Failed ({correctCount}/{questions.length} Correct)
              </h2>
              <p className="text-sm text-rose-800 mt-0.5">
                At least 2 of 3 answers must match private details from the found report.
                {match.retry_count < 1
                  ? ' You have 1 retry attempt available.'
                  : ' Retry limit reached.'}
              </p>
            </div>
          </div>

          {match.retry_count < 1 && (
            <button
              type="button"
              onClick={handleRetry}
              disabled={retrying}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-amber-950 bg-amber-400 hover:bg-amber-300 rounded-lg whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              {retrying ? 'Resetting...' : 'Retry Verification'}
            </button>
          )}
        </div>
      )}

      {/* Chat-style Verification Flow */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {questions.map((q, idx) => {
          const answered = q.answer !== null;
          const passedQ = q.is_correct === 1;
          return (
            <div
              key={q.id}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
            >
              {/* Detective Prompt Bubble */}
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-indigo-900 text-white text-xs font-mono font-bold flex items-center justify-center shrink-0">
                  Q{idx + 1}
                </div>
                <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl px-4 py-3 flex-1">
                  <div className="text-xs font-semibold text-indigo-900 mb-1">
                    Verification Agent
                  </div>
                  <p className="text-sm text-slate-900 font-medium">{q.question}</p>
                </div>
              </div>

              {/* Owner Answer Input or Result */}
              <div className="pl-11">
                {isConfirmed || isRejected ? (
                  <div className="flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5 text-sm">
                    <div>
                      <span className="text-xs text-slate-500 block">Your Answer</span>
                      <span className="font-medium text-slate-900">{q.answer || '—'}</span>
                    </div>
                    {answered && (
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          passedQ ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {passedQ ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" /> Matched
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" /> Not matched
                          </>
                        )}
                      </span>
                    )}
                  </div>
                ) : (
                  <input
                    type="text"
                    required
                    value={answers[q.id] || ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Type a specific color, sticker, brand, or interior detail..."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
                  />
                )}
              </div>
            </div>
          );
        })}

        {!isConfirmed && !isRejected && (
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? 'Evaluating Answers...' : 'Submit Ownership Answers'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
