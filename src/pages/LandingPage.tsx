import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { DashboardStats, fetchDashboardStats } from '../api/client';
import { ConfidenceMeter } from '../components/ConfidenceMeter';
import { ItemImage } from '../components/ItemImage';

export function LandingPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardStats()
      .then(setStats)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-amber-700 mb-3">
                Campus Recovery &amp; Verification Network
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-indigo-950 text-balance leading-[1.12]">
                Reunite lost campus belongings in minutes, not weeks.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Report what you lost or found with a quick photo and campus spot. Our detective
                pipeline scores visual similarity, text clues, and time proximity, then verifies
                ownership before exchanging contact details.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/report?type=lost"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Report Lost Item
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/report?type=found"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-amber-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Report Found Item
                </Link>
                <Link
                  to="/browse"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-slate-700 hover:text-indigo-900 transition-colors whitespace-nowrap shrink-0"
                >
                  <Search className="w-4 h-4" />
                  Browse Catalog
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-72 sm:h-96 lg:h-full min-h-[320px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/hero_campus_desk_1796904142281.jpg"
                  alt="University campus lost and found help desk with catalogued items"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Live KPI Strip */}
          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="text-xs font-medium text-slate-500">Lost Reports Logged</div>
              <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-indigo-950">
                {loading ? '—' : stats?.total_lost ?? 0}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Found Items Turned In</div>
              <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-indigo-950">
                {loading ? '—' : stats?.total_found ?? 0}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Active Matches Discovered</div>
              <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-amber-600">
                {loading ? '—' : stats?.matches_found ?? 0}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-slate-500">Verified Recoveries</div>
              <div className="mt-1 font-mono text-2xl sm:text-3xl font-bold tabular-nums text-emerald-700">
                {loading ? '—' : stats?.items_returned ?? 0}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How the Multi-Agent Detective Pipeline Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="max-w-2xl mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-indigo-950">
            Four-stage automated recovery workflow
          </h2>
          <p className="mt-2 text-slate-600">
            Every submission passes through our structured intake, matching, verification, and
            handoff pipeline with transparent reasoning logs.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              num: '01. Visual & Text Intake',
              body: 'Extracts a 64-bit perceptual image hash and normalizes campus categories and locations.',
            },
            {
              num: '02. Multi-Signal Matching',
              body: 'Combines visual similarity (35%), fuzzy text (30%), category (15%), location (10%), and time (10%).',
            },
            {
              num: '03. Ownership Challenge',
              body: 'Generates 3 private detail questions from the found report; answering 2 of 3 confirms the owner.',
            },
            {
              num: '04. Safe Handoff',
              body: 'Notifies both reporter and finder in-app and unlocks contact info once ownership is verified.',
            },
          ].map((step) => (
            <div
              key={step.num}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
            >
              <div>
                <h3 className="font-display text-base font-semibold text-indigo-950">{step.num}</h3>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{step.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Matches Spotlight */}
      {stats && stats.recent_matches.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-indigo-950">
                Recent Detective Matches
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Live high-confidence and suggested pairs currently moving through recovery.
              </p>
            </div>
            <Link
              to="/matches"
              className="text-sm font-semibold text-indigo-900 hover:text-indigo-700 whitespace-nowrap"
            >
              View all matches →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {stats.recent_matches.slice(0, 3).map((match) => (
              <div
                key={match.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="grid grid-cols-2 border-b border-slate-200">
                  <div className="border-r border-slate-200">
                    <ItemImage
                      src={match.lost_item?.image_path}
                      alt={match.lost_item?.title || 'Lost item'}
                      category={match.lost_item?.category || 'Accessories'}
                      className="w-full h-32"
                    />
                  </div>
                  <div>
                    <ItemImage
                      src={match.found_item?.image_path}
                      alt={match.found_item?.title || 'Found item'}
                      category={match.found_item?.category || 'Accessories'}
                      className="w-full h-32"
                    />
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="text-xs text-slate-500">
                      {match.lost_item?.category} · {match.lost_item?.location} ·{' '}
                      <span className="capitalize font-medium text-slate-700">{match.status}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-semibold text-slate-900 line-clamp-1">
                      {match.lost_item?.title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                      Matched with: {match.found_item?.title}
                    </p>
                  </div>

                  <ConfidenceMeter
                    confidence={match.confidence}
                    breakdown={match.score_breakdown}
                    compact
                  />

                  <div className="pt-1">
                    {match.status === 'verification' ? (
                      <Link
                        to={`/verify/${match.id}`}
                        className="block w-full text-center px-4 py-2 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg transition-colors"
                      >
                        Answer Verification
                      </Link>
                    ) : (
                      <Link
                        to="/matches"
                        className="block w-full text-center px-4 py-2 text-sm font-medium text-indigo-900 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
                      >
                        Inspect Breakdown
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
