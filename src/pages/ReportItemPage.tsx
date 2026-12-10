import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import {
  AgentLog,
  CAMPUS_LOCATIONS,
  CATEGORIES,
  Item,
  MatchRecord,
  submitItemForm,
} from '../api/client';
import { useAppContext } from '../context/AppContext';
import { ConfidenceMeter } from '../components/ConfidenceMeter';
import { ItemImage } from '../components/ItemImage';

function defaultLocalDateTime(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export function ReportItemPage() {
  const [searchParams] = useSearchParams();
  const initialType = searchParams.get('type') === 'found' ? 'found' : 'lost';

  const { users, activeUser, refreshUsers, refreshUnreadCount, addToast } = useAppContext();

  const [reportType, setReportType] = useState<'lost' | 'found'>(initialType);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>('Phone');
  const [location, setLocation] = useState<string>('CSE Block');
  const [occurredAt, setOccurredAt] = useState<string>(defaultLocalDateTime);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [result, setResult] = useState<{
    item: Item;
    matches: MatchRecord[];
    agent_logs: AgentLog[];
  } | null>(null);

  useEffect(() => {
    const paramType = searchParams.get('type');
    if (paramType === 'lost' || paramType === 'found') {
      setReportType(paramType);
    }
  }, [searchParams]);

  useEffect(() => {
    if (activeUser && !email) {
      setName(activeUser.name);
      setEmail(activeUser.email);
      setPhone(activeUser.phone || '');
    }
  }, [activeUser, email]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(selected.type)) {
      setErrorMsg('Please select a JPG, PNG, or WEBP image.');
      return;
    }
    if (selected.size > 5 * 1024 * 1024) {
      setErrorMsg('Image must be 5 MB or smaller.');
      return;
    }

    setErrorMsg(null);
    setFile(selected);
    const url = URL.createObjectURL(selected);
    setPreviewUrl(url);
  }

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (title.trim().length < 3) {
      setErrorMsg('Please enter an item title (at least 3 characters).');
      return;
    }
    if (description.trim().length < 6) {
      setErrorMsg('Please add a clear description including identifying features.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid contact email.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('report_type', reportType);
      fd.append('title', title.trim());
      fd.append('description', description.trim());
      fd.append('category', category);
      fd.append('location', location.trim());
      fd.append('occurred_at', new Date(occurredAt).toISOString());
      fd.append('name', name.trim() || 'Campus Member');
      fd.append('email', email.trim());
      fd.append('phone', phone.trim());
      if (file) {
        fd.append('image', file);
      }

      const data = await submitItemForm(fd);
      setResult(data);
      await Promise.all([refreshUsers(), refreshUnreadCount()]);

      addToast({
        tone: data.matches.length > 0 ? 'success' : 'info',
        title: `${reportType === 'lost' ? 'Lost' : 'Found'} item submitted`,
        description:
          data.matches.length > 0
            ? `Found ${data.matches.length} potential match${data.matches.length > 1 ? 'es' : ''}!`
            : 'Registered and indexed for ongoing matching.',
      });
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Submission failed. Please check your inputs.';
      setErrorMsg(message);
      addToast({ tone: 'error', title: 'Submission error', description: message });
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    setResult(null);
    setTitle('');
    setDescription('');
    clearFile();
    setErrorMsg(null);
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold tracking-tight text-indigo-950">
          Report a Lost or Found Item
        </h1>
        <p className="mt-2 text-slate-600">
          Include distinct details (stickers, marks, contents, or brand) and an image so our
          matching agents can score pairs accurately.
        </p>
      </div>

      {result ? (
        <div className="space-y-8">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Report Logged — Case #{result.item.id}
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    {result.item.report_type === 'lost' ? 'Lost' : 'Found'} · {result.item.category} ·{' '}
                    {result.item.location}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  to={`/items/${result.item.id}`}
                  className="px-4 py-2 text-sm font-medium text-indigo-900 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  View Item Page
                </Link>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  Submit Another
                </button>
              </div>
            </div>

            {/* AI Match Results */}
            <div className="mt-6">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                AI Detective Match Results ({result.matches.length})
              </h3>

              {result.matches.length === 0 ? (
                <div className="mt-3 bg-slate-50 border border-slate-200 rounded-lg p-5 text-sm text-slate-600">
                  No open opposite-type reports scored 55% or higher yet. Your item remains active and
                  will be scanned automatically as new campus reports arrive.
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  {result.matches.map((match) => {
                    const matchedItem =
                      result.item.report_type === 'lost' ? match.found_item : match.lost_item;
                    return (
                      <div
                        key={match.id}
                        className="border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row gap-5"
                      >
                        <div className="w-full md:w-44 h-36 rounded-lg overflow-hidden border border-slate-200 shrink-0">
                          <ItemImage
                            src={matchedItem.image_path}
                            alt={matchedItem.title}
                            category={matchedItem.category}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="flex-1 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-xs text-slate-500">
                                Match #{match.id} · {matchedItem.report_type.toUpperCase()} ·{' '}
                                {matchedItem.location}
                              </div>
                              <h4 className="font-display text-base font-bold text-slate-900">
                                {matchedItem.title}
                              </h4>
                            </div>
                            <span className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-100 text-slate-800 capitalize">
                              {match.status}
                            </span>
                          </div>

                          <ConfidenceMeter
                            confidence={match.confidence}
                            breakdown={match.score_breakdown}
                          />

                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            {match.status === 'verification' ? (
                              <Link
                                to={`/verify/${match.id}`}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 rounded-lg transition-colors"
                              >
                                Verify Ownership
                                <ArrowRight className="w-4 h-4" />
                              </Link>
                            ) : (
                              <Link
                                to="/matches"
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-amber-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors"
                              >
                                Review Suggested Match
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Agent Reasoning Trail */}
            {result.agent_logs.length > 0 && (
              <div className="mt-8 pt-6 border-t border-slate-200">
                <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
                  Recent Agent Reasoning Trail
                </h3>
                <div className="space-y-2.5">
                  {result.agent_logs.slice(0, 4).map((log) => (
                    <div
                      key={log.id}
                      className="text-sm bg-slate-50 border border-slate-200/80 rounded-lg px-4 py-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1">
                        <span className="font-semibold text-indigo-900">{log.agent_name}</span>
                        <span>{log.action}</span>
                      </div>
                      <p className="text-slate-700 leading-relaxed">{log.reasoning}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          {/* Lost / Found Segmented Toggle */}
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">Report Type</label>
            <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setReportType('lost')}
                className={`px-5 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  reportType === 'lost'
                    ? 'bg-indigo-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                I Lost Something
              </button>
              <button
                type="button"
                onClick={() => setReportType('found')}
                className={`px-5 py-2 text-sm font-semibold rounded-md transition-colors whitespace-nowrap ${
                  reportType === 'found'
                    ? 'bg-amber-500 text-amber-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                I Found Something
              </button>
            </div>
          </div>

          {/* Image Upload & Preview */}
          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-2">
              Item Photo (JPG, PNG, WEBP up to 5 MB)
            </label>
            {previewUrl ? (
              <div className="relative w-full max-w-md rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img
                  src={previewUrl}
                  alt="Uploaded preview"
                  className="w-full h-56 object-cover"
                />
                <button
                  type="button"
                  onClick={clearFile}
                  className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white/95 text-slate-800 border border-slate-200 rounded-lg hover:bg-rose-50 hover:text-rose-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center w-full h-44 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50/70 hover:bg-indigo-50/40 hover:border-indigo-400 cursor-pointer transition-colors px-4 text-center">
                <ImagePlus className="w-8 h-8 text-indigo-700 mb-2" />
                <span className="text-sm font-medium text-slate-800">
                  Click to upload an item photo
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  Enables 64-bit perceptual visual matching (35% weight)
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="title" className="block text-sm font-semibold text-slate-900 mb-1.5">
                Item Title
              </label>
              <input
                id="title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Midnight Blue Smartphone with Clear Case"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
              />
            </div>

            <div>
              <label htmlFor="category" className="block text-sm font-semibold text-slate-900 mb-1.5">
                Category
              </label>
              <select
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-semibold text-slate-900 mb-1.5">
              Detailed Description &amp; Hidden Clues
            </label>
            <textarea
              id="description"
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe colors, stickers, brand, scratches, or items inside pockets..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="location" className="block text-sm font-semibold text-slate-900 mb-1.5">
                Campus Location
              </label>
              <input
                id="location"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Library 2nd Floor"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {CAMPUS_LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setLocation(loc)}
                    className={`px-2.5 py-1 text-xs rounded border transition-colors ${
                      location === loc
                        ? 'bg-indigo-900 text-white border-indigo-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="occurredAt" className="block text-sm font-semibold text-slate-900 mb-1.5">
                Date &amp; Time {reportType === 'lost' ? 'Lost' : 'Found'}
              </label>
              <input
                id="occurredAt"
                type="datetime-local"
                required
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-indigo-600"
              />
            </div>
          </div>

          {/* Reporter Contact Info */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Contact Information
              </h2>
              {users.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="text-slate-500">Quick-fill campus user:</span>
                  {users.slice(0, 4).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setName(u.name);
                        setEmail(u.email);
                        setPhone(u.phone || '');
                      }}
                      className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-indigo-50 text-slate-700"
                    >
                      {u.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="name" className="block text-xs font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Maya Lin"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <div>
                <label htmlFor="email" className="block text-xs font-medium text-slate-700 mb-1">
                  Campus Email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="maya.lin@campus.edu"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <div>
                <label htmlFor="phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Phone (optional)
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 234-8910"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3.5 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <Link
              to="/browse"
              className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-900"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-indigo-900 hover:bg-indigo-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitting ? 'Running AI Detective...' : 'Submit & Scan for Matches'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
