import { useEffect, useState } from 'react';
import { Loader2, Zap, AlertCircle, ChevronDown, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getPartners, runAssessment } from '../lib/api.js';
import FileDropZone from '../components/FileDropZone.jsx';
import AlignmentBadge from '../components/AlignmentBadge.jsx';
import ScoreCard from '../components/ScoreCard.jsx';

export default function AssessPage() {
  const [partners, setPartners] = useState([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [funderName, setFunderName] = useState('');
  const [funderFiles, setFunderFiles] = useState([]);
  const [pastedText, setPastedText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    getPartners()
      .then((data) => {
        setPartners(data);
        const def = data.find((p) => p.isDefault) || data[0];
        if (def) setSelectedPartnerId(def._id);
      })
      .catch(() => {});
  }, []);

  const selectedPartner = partners.find((p) => p._id === selectedPartnerId);
  const hasProfile = !!selectedPartner?.structuredProfile?.mission;
  const canAssess = (funderFiles.length > 0 || pastedText.trim()) && hasProfile;

  async function handleAssess(e) {
    e.preventDefault();
    if (!canAssess) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const data = await runAssessment({
        partnerId: selectedPartnerId,
        funderFiles,
        pastedText,
        funderName,
      });
      setResult(data.assessment);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setResult(null);
    setFunderFiles([]);
    setPastedText('');
    setFunderName('');
    setError('');
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Funder fit assessment</h1>
          <p className="text-gray-500 text-sm mt-1">
            Upload or paste a funder's published guidelines to assess alignment with your partner profile.
          </p>
        </div>
        {result && (
          <button className="btn-secondary text-sm" onClick={handleReset}>
            New assessment
          </button>
        )}
      </div>

      {/* Result panel */}
      {result && (
        <div className="space-y-4">
          <AlignmentBadge
            verdict={result.verdict}
            score={result.overallScore}
            summary={result.verdictSummary}
            funderName={result.funderName}
          />
          <ScoreCard assessment={result} />
          <p className="text-xs text-gray-400 text-right">
            Model: {result.modelUsed} · {result.tokensUsed?.toLocaleString()} tokens
          </p>
        </div>
      )}

      {/* Input form */}
      {!result && (
        <form className="space-y-5" onSubmit={handleAssess}>
          {/* Partner selector */}
          <div>
            <label className="label">Partner profile (your organisation)</label>
            {partners.length === 0 ? (
              <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                No partner profiles found. Go to{' '}
                <Link to="/settings" className="underline font-medium">
                  Settings
                </Link>{' '}
                to create and configure one first.
              </div>
            ) : (
              <div className="relative">
                <select
                  className="input appearance-none pr-8"
                  value={selectedPartnerId}
                  onChange={(e) => setSelectedPartnerId(e.target.value)}
                >
                  {partners.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} {p.isDefault ? '(default)' : ''}{' '}
                      {!p.structuredProfile?.mission ? '— no profile yet' : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
              </div>
            )}

            {selectedPartner && !hasProfile && (
              <p className="text-xs text-amber-600 mt-1.5 flex items-center gap-1">
                <AlertCircle size={11} />
                This profile has no documents yet.{' '}
                <Link to={`/settings/${selectedPartnerId}`} className="underline">
                  Upload documents in Settings
                </Link>{' '}
                to enable assessments.
              </p>
            )}

            {selectedPartner && hasProfile && (
              <p className="text-xs text-emerald-600 mt-1.5 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                Profile ready · {selectedPartner.sourceFiles?.length || 0} document(s) loaded
              </p>
            )}
          </div>

          {/* Funder name */}
          <div>
            <label className="label">Funder name (optional)</label>
            <input
              className="input"
              placeholder="e.g. Waterloo Foundation"
              value={funderName}
              onChange={(e) => setFunderName(e.target.value)}
            />
          </div>

          {/* Funder documents */}
          <div>
            <label className="label">Funder guidelines — upload files</label>
            <FileDropZone
              files={funderFiles}
              onChange={setFunderFiles}
              label="Drop funder guidelines here"
              hint="PDF, DOCX, or TXT — upload the funder's published priorities and guidelines"
            />
          </div>

          {/* Paste text */}
          <div>
            <label className="label">…or paste funder text</label>
            <textarea
              className="input min-h-[140px] resize-y font-mono text-xs"
              placeholder="Paste the funder's published priorities, eligibility criteria, or any relevant text here…"
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
            />
          </div>

          {error && (
            <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary w-full justify-center text-base py-3"
            disabled={loading || !canAssess}
          >
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Assessing fit…
              </>
            ) : (
              <>
                <Zap size={18} />
                Assess fit
              </>
            )}
          </button>

          {!hasProfile && selectedPartnerId && (
            <Link
              to={`/settings/${selectedPartnerId}`}
              className="btn-secondary w-full justify-center text-sm"
            >
              <Settings size={14} />
              Configure partner profile
            </Link>
          )}
        </form>
      )}
    </div>
  );
}
