import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import { CATEGORIES, fetchItems, Item } from '../api/client';
import { ItemImage } from '../components/ItemImage';

export function BrowseItemsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchText, setSearchText] = useState('');

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchItems({
        type: typeFilter === 'all' ? undefined : typeFilter,
        category: categoryFilter === 'All' ? undefined : categoryFilter,
        status: statusFilter || undefined,
        q: searchText.trim() || undefined,
      });
      setItems(data);
    } catch {
      setError('Could not load campus items. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, categoryFilter, statusFilter, searchText]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadItems();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadItems]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-indigo-950">
            Browse Campus Reports
          </h1>
          <p className="mt-1.5 text-slate-600">
            Search open lost and found belongings or open any item to run an AI scan.
          </p>
        </div>
        <Link
          to="/report"
          className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          Report New Item
        </Link>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-8 flex flex-col lg:flex-row items-stretch lg:items-center gap-4">
        {/* Segmented Type Filter */}
        <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200 shrink-0">
          {(['all', 'lost', 'found'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors whitespace-nowrap ${
                typeFilter === t
                  ? 'bg-white text-indigo-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t === 'all' ? 'All Items' : `${t} Only`}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search by title, sticker, brand, or campus building..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
          >
            <option value="">All Statuses</option>
            <option value="open">Open</option>
            <option value="matched">Matched</option>
            <option value="verification">Verification</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-4 text-sm text-rose-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadItems}
            className="px-3 py-1.5 text-xs font-semibold bg-white border border-rose-200 rounded-lg hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse"
            >
              <div className="h-48 bg-slate-200" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-1/2 bg-slate-200 rounded" />
                <div className="h-5 w-3/4 bg-slate-200 rounded" />
                <div className="h-3 w-full bg-slate-200 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">No items found</h2>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            Try clearing your search filters or submit a new lost or found report.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setTypeFilter('all');
                setCategoryFilter('All');
                setStatusFilter('');
                setSearchText('');
              }}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Reset Filters
            </button>
            <Link
              to="/report"
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-900 rounded-lg hover:bg-indigo-800"
            >
              Report Item
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => {
            const formattedDate = new Date(item.occurred_at).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            });
            return (
              <Link
                key={item.id}
                to={`/items/${item.id}`}
                className="group bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-indigo-300 transition-colors flex flex-col"
              >
                <div className="overflow-hidden border-b border-slate-200">
                  <ItemImage
                    src={item.image_path}
                    alt={item.title}
                    category={item.category}
                    className="w-full h-48 group-hover:scale-[1.02] transition-transform duration-200"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    {/* Zero-pill clean unboxed metadata line */}
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="truncate">
                        <strong
                          className={
                            item.report_type === 'lost' ? 'text-indigo-900' : 'text-amber-700'
                          }
                        >
                          {item.report_type === 'lost' ? 'Lost' : 'Found'}
                        </strong>{' '}
                        · {item.category} · {item.location}
                      </span>
                      <span className="shrink-0 tabular-nums">{formattedDate}</span>
                    </div>

                    <h2 className="mt-2 font-display text-lg font-semibold text-slate-900 group-hover:text-indigo-900 transition-colors line-clamp-1">
                      {item.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">
                      By {item.reporter_name || 'Campus Member'}
                    </span>
                    <span
                      className={`font-semibold capitalize ${
                        item.status === 'resolved'
                          ? 'text-emerald-700'
                          : item.status === 'verification'
                          ? 'text-indigo-800'
                          : item.status === 'matched'
                          ? 'text-amber-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
