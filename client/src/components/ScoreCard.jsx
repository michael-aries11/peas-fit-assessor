import { useState } from 'react';
import { ChevronDown, ChevronUp, Quote, AlertCircle, CheckCircle2, Info } from 'lucide-react';

function ScorePill({ score }) {
  const color =
    score >= 70
      ? 'bg-emerald-100 text-emerald-800'
      : score >= 40
      ? 'bg-amber-100 text-amber-800'
      : 'bg-red-100 text-red-800';
  return (
    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${color}`}>{score}/100</span>
  );
}

function CriterionRow({ criterion }) {
  const [open, setOpen] = useState(false);
  const pct = `${criterion.score}%`;

  const barColor =
    criterion.score >= 70
      ? 'bg-emerald-500'
      : criterion.score >= 40
      ? 'bg-amber-400'
      : 'bg-red-400';

  return (
    <div className="border border-gray-100 rounded-lg overflow-hidden">
      <button
        className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-gray-50 transition-colors"
        onClick={() => setOpen((o) => !o)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-sm text-gray-800">{criterion.name}</span>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs text-gray-400">Weight {criterion.weight}%</span>
              <ScorePill score={criterion.score} />
              {open ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
            </div>
          </div>
          {/* Mini progress bar */}
          <div className="h-1.5 bg-gray-100 rounded-full mt-2 overflow-hidden">
            <div className={`h-full rounded-full ${barColor}`} style={{ width: pct }} />
          </div>
        </div>
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-3 border-t border-gray-100 bg-gray-50/50">
          <p className="text-sm text-gray-700 mt-3 leading-relaxed">{criterion.rationale}</p>

          {criterion.funderEvidence && (
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
              <p className="text-xs font-semibold text-blue-700 mb-1 flex items-center gap-1">
                <Quote size={12} /> Funder evidence
              </p>
              <p className="text-xs text-blue-800 italic leading-relaxed">
                "{criterion.funderEvidence}"
              </p>
            </div>
          )}

          {criterion.partnerEvidence && (
            <div className="bg-peas-pale border border-peas-light/40 rounded-lg p-3">
              <p className="text-xs font-semibold text-peas-dark mb-1 flex items-center gap-1">
                <Quote size={12} /> Partner evidence
              </p>
              <p className="text-xs text-peas-dark italic leading-relaxed">
                "{criterion.partnerEvidence}"
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ScoreCard({ assessment }) {
  const [expanded, setExpanded] = useState(false);

  if (!assessment) return null;

  const { criteria = [], keyFactors = [], gapsRisks = [], assumptions = [], nextStep } = assessment;

  return (
    <div className="space-y-4">
      {/* Toggle button */}
      <button
        className="btn-secondary w-full justify-center"
        onClick={() => setExpanded((e) => !e)}
      >
        {expanded ? (
          <>
            <ChevronUp size={16} /> Hide detailed scorecard
          </>
        ) : (
          <>
            <ChevronDown size={16} /> View detailed scorecard
          </>
        )}
      </button>

      {expanded && (
        <div className="space-y-6">
          {/* Criteria breakdown */}
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">
              Scoring breakdown
            </h3>
            <div className="space-y-2">
              {criteria.map((c) => (
                <CriterionRow key={c.key} criterion={c} />
              ))}
            </div>
          </div>

          {/* Key factors + Gaps grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {keyFactors.length > 0 && (
              <div className="card p-5">
                <h3 className="text-sm font-semibold text-emerald-700 mb-3 flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> Key factors
                </h3>
                <ul className="space-y-2">
                  {keyFactors.map((f, i) => (
                    <li key={i} className="flex gap-2 text-sm text-gray-700">
                      <span className="text-emerald-500 mt-0.5 shrink-0">•</span>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {gapsRisks.length > 0 && (
              <div className="card p-5">
                <h3 className="text-sm font-semibold text-amber-700 mb-3 flex items-center gap-1.5">
                  <AlertCircle size={14} /> Gaps &amp; risks
                </h3>
                <ul className="space-y-2">
                  {gapsRisks.map((g, i) => (
                    <li key={i} className="flex gap-2 text-sm text-gray-700">
                      <span className="text-amber-500 mt-0.5 shrink-0">•</span>
                      {g}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Assumptions */}
          {assumptions.length > 0 && (
            <div className="card p-5 bg-gray-50">
              <h3 className="text-sm font-semibold text-gray-500 mb-2 flex items-center gap-1.5">
                <Info size={14} /> Assumptions made
              </h3>
              <ul className="space-y-1">
                {assumptions.map((a, i) => (
                  <li key={i} className="text-sm text-gray-600 flex gap-2">
                    <span className="text-gray-400 shrink-0">—</span>
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Next step */}
          {nextStep && (
            <div className="card p-5 border-l-4 border-peas-green bg-peas-pale/40">
              <h3 className="text-sm font-semibold text-peas-dark mb-1">Recommended next step</h3>
              <p className="text-sm text-gray-800">{nextStep}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
