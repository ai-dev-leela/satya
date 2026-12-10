import { ScoreBreakdown } from '../api/client';

interface ConfidenceMeterProps {
  confidence: number;
  breakdown?: ScoreBreakdown;
  compact?: boolean;
}

export function ConfidenceMeter({ confidence, breakdown, compact = false }: ConfidenceMeterProps) {
  const rounded = Math.round(confidence * 10) / 10;

  let barColor = 'bg-slate-400';
  let textColor = 'text-slate-700';
  let label = 'Low Match';

  if (rounded >= 75) {
    barColor = 'bg-emerald-600';
    textColor = 'text-emerald-700';
    label = 'High Confidence';
  } else if (rounded >= 55) {
    barColor = 'bg-amber-500';
    textColor = 'text-amber-700';
    label = 'Suggested Review';
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className={`font-medium ${textColor}`}>{label}</span>
        <span className="font-mono font-semibold tabular-nums text-slate-900">{rounded}%</span>
      </div>

      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/70">
        <div
          className={`h-full rounded-full transition-all duration-300 ${barColor}`}
          style={{ width: `${Math.min(100, Math.max(0, rounded))}%` }}
        />
      </div>

      {!compact && breakdown && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 text-xs text-slate-600">
          <div className="bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-1.5">
            <div className="text-slate-500">Visual</div>
            <div className="font-mono font-medium tabular-nums text-slate-900">
              {breakdown.image_score !== null && breakdown.image_score !== undefined
                ? `${breakdown.image_score}%`
                : 'N/A'}
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-1.5">
            <div className="text-slate-500">Text</div>
            <div className="font-mono font-medium tabular-nums text-slate-900">
              {breakdown.text_score}%
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-1.5">
            <div className="text-slate-500">Category</div>
            <div className="font-mono font-medium tabular-nums text-slate-900">
              {breakdown.category_score}%
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-1.5">
            <div className="text-slate-500">Location</div>
            <div className="font-mono font-medium tabular-nums text-slate-900">
              {breakdown.location_score}%
            </div>
          </div>
          <div className="bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-1.5">
            <div className="text-slate-500">Time</div>
            <div className="font-mono font-medium tabular-nums text-slate-900">
              {breakdown.time_score}%
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
