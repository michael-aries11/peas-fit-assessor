import { useEffect, useState } from 'react';
import { Trash2, ChevronRight, Loader2, AlertCircle, Clock } from 'lucide-react';
import { getAssessments, getAssessment, deleteAssessment } from '../lib/api.js';
import AlignmentBadge from '../components/AlignmentBadge.jsx';
import ScoreCard from '../components/ScoreCard.jsx';
import ProposalPanel from '../components/ProposalPanel.jsx';

function VerdictBadge({ verdict, score }) {
  const color =
    verdict === 'Aligned'
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : verdict === 'Partially Aligned'
      ? 'text-amber-700 bg-amber-50 border-amber-200'
      : 'text-red-700 bg-red-50 border-red-200';
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${color}`}>
      {verdict} · {score}
    </span>
  );
}

export default function HistoryPage() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    try {
      const data = await getAssessments();
      setList(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleSelect(id) {
    if (selected === id) {
      setSelected(null);
      setDetail(null);
      return;
    }
    setSelected(id);
    setDetailLoading(true);
    try {
      const data = await getAssessment(id);
      setDetail(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleDelete(e, id) {
    e.stopPropagation();
    await deleteAssessment(id);
    if (selected === id) { setSelected(null); setDetail(null); }
    load();
  }

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 size={28} className="animate-spin text-peas-green" />
    </div>
  );

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Assessment history</h1>
        <p className="text-gray-500 text-sm mt-1">Past funder fit assessments, most recent first.</p>
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
          <AlertCircle size={14} className="shrink-0 mt-0.5" /> {error}
        </div>
      )}

      {list.length === 0 && !loading && (
        <div className="card p-8 text-center text-gray-400">
          <p className="text-sm">No assessments yet. Run your first assessment on the Assess page.</p>
        </div>
      )}

      <div className="space-y-3">
        {list.map((item) => (
          <div key={item._id} className="card overflow-hidden">
            <div
              className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => handleSelect(item._id)}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-gray-800 truncate">{item.funderName}</span>
                  <VerdictBadge verdict={item.verdict} score={item.overallScore} />
                </div>
                <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Clock size={11} />
                    {new Date(item.createdAt).toLocaleString()}
                  </span>
                  <span>Partner: {item.partnerName}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 ml-3 shrink-0">
                <button
                  className="text-gray-300 hover:text-red-400 transition-colors p-1"
                  title="Delete"
                  onClick={(e) => handleDelete(e, item._id)}
                >
                  <Trash2 size={14} />
                </button>
                <ChevronRight
                  size={14}
                  className={`text-gray-400 transition-transform ${selected === item._id ? 'rotate-90' : ''}`}
                />
              </div>
            </div>

            {selected === item._id && (
              <div className="border-t border-gray-100 px-5 py-5 space-y-4">
                {detailLoading && (
                  <div className="flex justify-center py-4">
                    <Loader2 size={20} className="animate-spin text-peas-green" />
                  </div>
                )}
                {detail && detail._id === item._id && (
                  <>
                    <AlignmentBadge
                      verdict={detail.verdict}
                      score={detail.overallScore}
                      summary={detail.verdictSummary}
                      funderName={detail.funderName}
                    />
                    <ScoreCard assessment={detail} />
                    <p className="text-xs text-gray-400 text-right">
                      Model: {detail.modelUsed} · {detail.tokensUsed?.toLocaleString()} tokens
                    </p>
                    <ProposalPanel assessment={detail} onUpdate={setDetail} />
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
