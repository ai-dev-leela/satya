import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check } from 'lucide-react';
import {
  fetchNotifications,
  markNotificationRead,
  NotificationItem,
} from '../api/client';
import { useAppContext } from '../context/AppContext';

export function NotificationsPage() {
  const { users, activeUser, setActiveUserId, refreshUnreadCount, addToast } = useAppContext();
  const [viewAllUsers, setViewAllUsers] = useState(true);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchNotifications(viewAllUsers ? undefined : activeUser?.id);
      setNotifications(data);
    } catch {
      setError('Could not load notifications.');
    } finally {
      setLoading(false);
    }
  }, [viewAllUsers, activeUser?.id]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  async function handleMarkRead(id: number) {
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n))
      );
      await refreshUnreadCount();
      addToast({ tone: 'info', title: 'Marked as read' });
    } catch {
      addToast({ tone: 'error', title: 'Could not update notification' });
    }
  }

  const unread = notifications.filter((n) => n.is_read === 0).length;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-indigo-950">
            In-App Notifications
          </h1>
          <p className="mt-1.5 text-slate-600">
            Alerts sent by NotificationAgent to both lost-item owners and campus finders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setViewAllUsers(true)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                viewAllUsers ? 'bg-white text-indigo-950 shadow-sm' : 'text-slate-600'
              }`}
            >
              All Users
            </button>
            <button
              type="button"
              onClick={() => setViewAllUsers(false)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                !viewAllUsers ? 'bg-white text-indigo-950 shadow-sm' : 'text-slate-600'
              }`}
            >
              Filter by User
            </button>
          </div>

          {!viewAllUsers && users.length > 0 && (
            <select
              aria-label="Select campus user"
              value={activeUser?.id || ''}
              onChange={(e) => setActiveUserId(Number(e.target.value))}
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-slate-600 bg-white border border-slate-200 rounded-xl px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-indigo-900" />
          <span>
            Showing <strong className="tabular-nums text-slate-900">{notifications.length}</strong>{' '}
            notifications · <strong className="tabular-nums text-amber-700">{unread}</strong> unread
          </span>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse h-24" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            No notifications yet
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Notifications appear automatically when high-confidence matches or resolutions occur.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => {
            const isUnread = n.is_read === 0;
            return (
              <div
                key={n.id}
                className={`border rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  isUnread
                    ? 'bg-indigo-50/40 border-indigo-200'
                    : 'bg-white border-slate-200'
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {isUnread && (
                      <span className="font-semibold text-amber-700">Unread</span>
                    )}
                    {isUnread && <span aria-hidden="true">·</span>}
                    {n.user_name && <span>To {n.user_name}</span>}
                    {n.user_name && <span aria-hidden="true">·</span>}
                    <span className="font-mono tabular-nums">
                      {new Date(n.created_at + 'Z').toLocaleString()}
                    </span>
                  </div>
                  <h2 className="font-display text-base font-bold text-slate-900">{n.title}</h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{n.message}</p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  {n.related_match_id && (
                    <Link
                      to={`/verify/${n.related_match_id}`}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg whitespace-nowrap"
                    >
                      Open Match
                    </Link>
                  )}
                  {!n.related_match_id && n.related_item_id && (
                    <Link
                      to={`/items/${n.related_item_id}`}
                      className="px-3.5 py-2 text-xs font-semibold text-indigo-900 bg-indigo-50 hover:bg-indigo-100 rounded-lg whitespace-nowrap"
                    >
                      View Item
                    </Link>
                  )}
                  {isUnread && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
