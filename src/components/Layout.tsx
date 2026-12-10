import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Info, Menu, X } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

export function Layout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { unreadCount, toasts, dismissToast } = useAppContext();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { to: '/browse', label: 'Browse Items' },
    { to: '/matches', label: 'Matches' },
    { to: '/dashboard', label: 'Dashboard' },
    {
      to: '/notifications',
      label: unreadCount > 0 ? `Notifications (${unreadCount})` : 'Notifications',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-indigo-950 whitespace-nowrap shrink-0"
          >
            The Lost &amp; Found Detective
          </Link>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navLinks.map((link) => {
              const active = pathname === link.to || pathname.startsWith(link.to + '/');
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                    active
                      ? 'text-indigo-900 border-amber-500'
                      : 'border-transparent hover:text-indigo-900 hover:border-slate-300'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA + Mobile menu toggle */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/report"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Report Item
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                {link.label}
              </Link>
            ))}
            <Link
              to="/report"
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 rounded-lg text-sm font-semibold text-white bg-indigo-900 text-center mt-2"
            >
              Report Item
            </Link>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div className="font-medium text-slate-700">The Lost &amp; Found Detective</div>
          <div className="flex items-center gap-6">
            <Link to="/browse" className="hover:text-indigo-900 transition-colors">
              Browse Catalog
            </Link>
            <Link to="/matches" className="hover:text-indigo-900 transition-colors">
              Active Matches
            </Link>
            <Link to="/dashboard" className="hover:text-indigo-900 transition-colors">
              Operations Dashboard
            </Link>
          </div>
          <div className="text-xs text-slate-400">Campus Recovery Network</div>
        </div>
      </footer>

      {/* Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((toast) => {
          const icon =
            toast.tone === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            ) : (
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            );

          return (
            <div
              key={toast.id}
              className="pointer-events-auto bg-white border border-slate-200 shadow-lg rounded-lg p-3.5 flex items-start gap-3"
            >
              {icon}
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-slate-900">{toast.title}</div>
                {toast.description && (
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="text-slate-400 hover:text-slate-700 p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
