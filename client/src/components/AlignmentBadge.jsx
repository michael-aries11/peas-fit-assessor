import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';

const CONFIG = {
  Aligned: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-800',
    ring: 'bg-emerald-500',
    icon: CheckCircle2,
    iconColor: 'text-emerald-500',
    barColor: 'bg-emerald-500',
  },
  'Partially Aligned': {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-800',
    ring: 'bg-amber-500',
    icon: AlertTriangle,
    iconColor: 'text-amber-500',
    barColor: 'bg-amber-400',
  },
  'Not Aligned': {
    bg: 'bg-red-50',
    border: 'border-red-200',
    text: 'text-red-800',
    ring: 'bg-red-500',
    icon: XCircle,
    iconColor: 'text-red-500',
    barColor: 'bg-red-400',
  },
};

export default function AlignmentBadge({ verdict, score, summary, funderName }) {
  const cfg = CONFIG[verdict] || CONFIG['Partially Aligned'];
  const Icon = cfg.icon;

  return (
    <div className={`card p-6 border ${cfg.border} ${cfg.bg}`}>
      <div className="flex items-start gap-4">
        <Icon size={40} className={cfg.iconColor} strokeWidth={1.5} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className={`text-2xl font-bold ${cfg.text}`}>{verdict}</h2>
            <span className={`text-3xl font-black ${cfg.text}`}>{score}/100</span>
          </div>
          {funderName && (
            <p className="text-sm text-gray-500 mt-0.5">
              Funder: <span className="font-medium text-gray-700">{funderName}</span>
            </p>
          )}
          {summary && (
            <p className={`mt-2 text-sm font-medium ${cfg.text}`}>{summary}</p>
          )}
        </div>
      </div>

      {/* Score bar */}
      <div className="mt-4">
        <div className="flex justify-between text-xs text-gray-400 mb-1">
          <span>Not Aligned</span>
          <span>Partially Aligned</span>
          <span>Aligned</span>
        </div>
        <div className="h-3 bg-gray-200 rounded-full overflow-hidden relative">
          {/* Band markers */}
          <div className="absolute left-[40%] top-0 h-full w-px bg-gray-400/50" />
          <div className="absolute left-[70%] top-0 h-full w-px bg-gray-400/50" />
          {/* Score bar */}
          <div
            className={`h-full rounded-full transition-all duration-700 ${cfg.barColor}`}
            style={{ width: `${score}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-gray-400 mt-0.5">
          <span>0</span>
          <span>40</span>
          <span>70</span>
          <span>100</span>
        </div>
      </div>
    </div>
  );
}
