import { useEffect, useState } from 'react';
import {
  Loader2, Zap, AlertCircle, ChevronDown, Settings,
  Paperclip, ClipboardType, Globe, CheckCircle2, ChevronUp, BookMarked, Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  getPartners, getFunders, createFunder, buildFunderProfile,
  runAssessment, scrapeUrl,
} from '../lib/api.js';
import FileDropZone from '../components/FileDropZone.jsx';
import AlignmentBadge from '../components/AlignmentBadge.jsx';
import ScoreCard from '../components/ScoreCard.jsx';
import CriteriaEditor from '../components/CriteriaEditor.jsx';
import ProposalPanel from '../components/ProposalPanel.jsx';

const INPUT_METHODS = [
  { id: 'files', label: 'Upload files', icon: Paperclip },
  { id: 'text', label: 'Paste text', icon: ClipboardType },
  { id: 'url', label: 'Fetch from URL', icon: Globe },
];

export default function AssessPage() {
  const [partners, setPartners] = useState([]);
  const [funders, setFunders] = useState([]);
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [funderName, setFunderName] = useState('');

  // Funder source mode: 'saved' or 'new'
  const [funderMode, setFunderMode] = useState('saved');
  const [selectedFunderId, setSelectedFunderId] = useState('');

  // One-off input state
  const [inputMethod, setInputMethod] = useState('url');
  const [funderFiles, setFunderFiles] = useState([]);
  const [pastedText, setPastedText] = useState('');
  const [funderUrl, setFunderUrl] = useState('');
  const [scrapedText, setScrapedText] = useState('');
  const [scrapedCharCount, setScrapedCharCount] = useState(0);
  const [scrapeLoading, setScrapeLoading] = useState(false);
  const [scrapeError, setScrapeError] = useState('');
  const [previewExpanded, setPreviewExpanded] = useState(false);

  // Criteria override (pre-populated from selected partner, editable per-run)
  const [criteriaOverride, setCriteriaOverride] = useState([]);
  const [showCriteria, setShowCriteria] = useState(false);

  // Save as funder profile
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    getPartners()
      .then((data) => {
        setPartners(data);
        const def = data.find((p) => p.isDefault) || data[0];
        if (def) {
          setSelectedPartnerId(def._id);
          setCriteriaOverride(def.criteriaWeights || []);
        }
      })
      .catch(() => {});

    getFunders()
      .then((data) => {
        setFunders(data);
        if (data.length > 0) setSelectedFunderId(data[0]._id);
        else setFunderMode('new');
      })
      .catch(() => {});
  }, []);

  const selectedPartner = partners.find((p) => p._id === selectedPartnerId);

  function handlePartnerChange(id) {
    setSelectedPartnerId(id);
    const partner = partners.find((p) => p._id === id);
    setCriteriaOverride(partner?.criteriaWeights || []);
  }
  const hasProfile = !!selectedPartner?.profileMarkdown?.trim() || !!selectedPartner?.structuredProfile?.mission;
  const selectedFunder = funders.find((f) => f._id === selectedFunderId);

  const oneOffReady =
    inputMethod === 'files'
      ? funderFiles.length > 0
      : inputMethod === 'text'
      ? pastedText.trim().length > 0
      : scrapedText.trim().length > 0;

  const canAssess =
    hasProfile && (funderMode === 'saved' ? !!selectedFunderId : oneOffReady);

  function handleMethodChange(method) {
    setInputMethod(method);
    setScrapeError('');
    setError('');
  }

  async function handleFetchUrl() {
    if (!funderUrl.trim()) return;
    setScrapeLoading(true);
    setScrapeError('');
    setScrapedText('');
    setScrapedCharCount(0);
    setPreviewExpanded(false);
    try {
      const data = await scrapeUrl(funderUrl.trim());
      setScrapedText(data.text);
      setScrapedCharCount(data.charCount);
    } catch (e) {
      setScrapeError(e.message);
    } finally {
      setScrapeLoading(false);
    }
  }

  async function handleAssess(e) {
    e.preventDefault();
    if (!canAssess) return;
    setLoading(true);
    setError('');
    setResult(null);
    setSaveSuccess('');

    const effectivePastedText =
      funderMode === 'new'
        ? inputMethod === 'text'
          ? pastedText
          : inputMethod === 'url'
          ? scrapedText
          : ''
        : '';

    const effectiveFiles = funderMode === 'new' && inputMethod === 'files' ? funderFiles : [];

    try {
      const data = await runAssessment({
        partnerId: selectedPartnerId,
        funderProfileId: funderMode === 'saved' ? selectedFunderId : undefined,
        funderFiles: effectiveFiles,
        pastedText: effectivePastedText,
        funderName: funderMode === 'saved' ? (selectedFunder?.name || funderName) : funderName,
        criteriaOverride: criteriaOverride.length > 0 ? criteriaOverride : undefined,
      });
      setResult(data.assessment);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveAsFunder() {
    const name = result?.funderName || funderName || 'Untitled Funder';
    const rawText =
      inputMethod === 'text'
        ? pastedText
        : inputMethod === 'url'
        ? scrapedText
        : '';

    if (!rawText.trim() && !funderFiles.length) {
      setSaveSuccess('Nothing to save — use paste or URL mode to save a funder profile.');
      return;
    }

    setSaving(true);
    setSaveSuccess('');
    try {
      const created = await createFunder({ name });
      await buildFunderProfile(created._id, {
        files: inputMethod === 'files' ? funderFiles : [],
        pastedText: rawText,
        sourceUrl: inputMethod === 'url' ? funderUrl : '',
      });
      const updated = await getFunders();
      setFunders(updated);
      setSelectedFunderId(created._id);
      setSaveSuccess(`Saved as "${name}" in Funder profiles.`);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setResult(null);
    setFunderFiles([]);
    setPastedText('');
    setFunderUrl('');
    setScrapedText('');
    setScrapedCharCount(0);
    setFunderName('');
    setError('');
    setScrapeError('');
    setSaveSuccess('');
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Funder fit assessment</h1>
          <p className="text-gray-500 text-sm mt-1">
            Select a funder profile or provide guidelines directly to assess alignment.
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

          <ProposalPanel assessment={result} onUpdate={setResult} />

          {/* Save as funder profile (one-off only) */}
          {funderMode === 'new' && !result.funderProfileId && (
            <div className="card p-4 space-y-2">
              <p className="text-sm font-medium text-gray-700">Save this funder for future assessments?</p>
              {saveSuccess ? (
                <p className="text-sm text-emerald-600 flex items-center gap-1.5">
                  <CheckCircle2 size={14} /> {saveSuccess}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={handleSaveAsFunder}
                  disabled={saving}
                  className="btn-secondary text-sm"
                >
                  {saving ? (
                    <><Loader2 size={14} className="animate-spin" /> Saving…</>
                  ) : (
                    <><BookMarked size={14} /> Save as funder profile</>
                  )}
                </button>
              )}
            </div>
          )}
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
                <Link to="/settings" className="underline font-medium">Settings</Link>{' '}
                to create and configure one first.
              </div>
            ) : (
              <div className="relative">
                <select
                  className="input appearance-none pr-8"
                  value={selectedPartnerId}
                  onChange={(e) => handlePartnerChange(e.target.value)}
                >
                  {partners.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} {p.isDefault ? '(default)' : ''}
                      {!p.profileMarkdown && !p.structuredProfile?.mission ? ' — no profile yet' : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
            )}

            {selectedPartner && !hasProfile && (
              <p className="text-xs text-amber-600 mt-1.5 flex items-center gap-1">
                <AlertCircle size={11} />
                This profile has no documents yet.{' '}
                <Link to={`/settings/${selectedPartnerId}`} className="underline">Upload documents in Settings</Link>
                {' '}to enable assessments.
              </p>
            )}
            {selectedPartner && hasProfile && (
              <p className="text-xs text-emerald-600 mt-1.5 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                Profile ready · {selectedPartner.sourceFiles?.length || 0} document(s) loaded
              </p>
            )}
          </div>

          {/* Funder source mode */}
          <div>
            <label className="label">Funder (grantor)</label>

            {/* Mode toggle */}
            <div className="flex gap-1 p-1 bg-gray-100 rounded-lg mb-4">
              <button
                type="button"
                onClick={() => setFunderMode('saved')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-sm font-medium transition-all ${
                  funderMode === 'saved' ? 'bg-white text-peas-dark shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <BookMarked size={14} />
                Saved funder profile
              </button>
              <button
                type="button"
                onClick={() => setFunderMode('new')}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-sm font-medium transition-all ${
                  funderMode === 'new' ? 'bg-white text-peas-dark shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                <Plus size={14} />
                New / one-off input
              </button>
            </div>

            {/* Saved funder panel */}
            {funderMode === 'saved' && (
              <div>
                {funders.length === 0 ? (
                  <div className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
                    <AlertCircle size={14} className="shrink-0 mt-0.5" />
                    No funder profiles yet. Go to{' '}
                    <Link to="/funders" className="underline font-medium">Funders</Link>{' '}
                    to create one, or switch to New / one-off input.
                  </div>
                ) : (
                  <div className="relative">
                    <select
                      className="input appearance-none pr-8"
                      value={selectedFunderId}
                      onChange={(e) => setSelectedFunderId(e.target.value)}
                    >
                      {funders.map((f) => (
                        <option key={f._id} value={f._id}>
                          {f.name} {f.profileBuiltAt ? '' : '— no profile yet'}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                  </div>
                )}
                {selectedFunder && !selectedFunder.profileBuiltAt && (
                  <p className="text-xs text-amber-600 mt-1.5 flex items-center gap-1">
                    <AlertCircle size={11} />
                    This funder has no profile yet.{' '}
                    <Link to="/funders" className="underline">Build it in Funders</Link>.
                  </p>
                )}
              </div>
            )}

            {/* One-off funder panel */}
            {funderMode === 'new' && (
              <div className="space-y-4">
                <div>
                  <label className="label">Funder name (optional)</label>
                  <input
                    className="input"
                    placeholder="e.g. Waterloo Foundation"
                    value={funderName}
                    onChange={(e) => setFunderName(e.target.value)}
                  />
                </div>

                {/* Input method tabs */}
                <div>
                  <label className="label">Funder guidelines — input method</label>
                  <div className="flex gap-1 p-1 bg-gray-100 rounded-lg mb-4">
                    {INPUT_METHODS.map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleMethodChange(id)}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-md text-sm font-medium transition-all ${
                          inputMethod === id
                            ? 'bg-white text-peas-dark shadow-sm'
                            : 'text-gray-500 hover:text-gray-700'
                        }`}
                      >
                        <Icon size={14} />
                        <span className="hidden sm:inline">{label}</span>
                        <span className="sm:hidden">{label.split(' ')[0]}</span>
                      </button>
                    ))}
                  </div>

                  {inputMethod === 'files' && (
                    <FileDropZone
                      files={funderFiles}
                      onChange={setFunderFiles}
                      label="Drop funder guidelines here"
                      hint="PDF, DOCX, or TXT"
                    />
                  )}

                  {inputMethod === 'text' && (
                    <textarea
                      className="input min-h-[160px] resize-y font-mono text-xs"
                      placeholder="Paste the funder's published priorities, eligibility criteria, or any relevant text here…"
                      value={pastedText}
                      onChange={(e) => setPastedText(e.target.value)}
                    />
                  )}

                  {inputMethod === 'url' && (
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <input
                          className="input flex-1"
                          type="url"
                          placeholder="https://www.waterloofoundation.org.uk/world-development"
                          value={funderUrl}
                          onChange={(e) => {
                            setFunderUrl(e.target.value);
                            if (scrapedText) { setScrapedText(''); setScrapedCharCount(0); }
                          }}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleFetchUrl(); } }}
                        />
                        <button
                          type="button"
                          onClick={handleFetchUrl}
                          disabled={!funderUrl.trim() || scrapeLoading}
                          className="btn-secondary shrink-0"
                        >
                          {scrapeLoading ? (
                            <><Loader2 size={14} className="animate-spin" /> Fetching…</>
                          ) : (
                            <><Globe size={14} /> Fetch</>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-gray-400">
                        The server fetches the page and extracts its text. If the site blocks automated access, use Paste text instead.
                      </p>
                      {scrapeError && (
                        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
                          <AlertCircle size={14} className="shrink-0 mt-0.5" />
                          <span>
                            {scrapeError}{' '}
                            <button type="button" className="underline font-medium ml-1" onClick={() => handleMethodChange('text')}>
                              Switch to Paste text
                            </button>
                          </span>
                        </div>
                      )}
                      {scrapedText && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 overflow-hidden">
                          <div className="flex items-center justify-between px-3 py-2">
                            <span className="flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                              <CheckCircle2 size={14} />
                              Content fetched · {scrapedCharCount.toLocaleString()} characters
                            </span>
                            <button
                              type="button"
                              onClick={() => setPreviewExpanded((v) => !v)}
                              className="text-xs text-emerald-600 hover:text-emerald-800 flex items-center gap-0.5"
                            >
                              {previewExpanded ? <>Hide <ChevronUp size={12} /></> : <>Preview <ChevronDown size={12} /></>}
                            </button>
                          </div>
                          {previewExpanded && (
                            <div className="border-t border-emerald-200 px-3 py-2 max-h-48 overflow-y-auto bg-white">
                              <pre className="text-xs text-gray-600 whitespace-pre-wrap font-mono">
                                {scrapedText.slice(0, 3000)}
                                {scrapedText.length > 3000 && '\n\n[… preview truncated]'}
                              </pre>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Criteria override panel */}
          {criteriaOverride.length > 0 && (
            <div className="border border-gray-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowCriteria((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors text-left"
              >
                <span className="flex items-center gap-2 text-sm font-medium text-gray-700">
                  <SlidersHorizontal size={14} className="text-peas-green" />
                  Customise criteria for this run
                </span>
                {showCriteria ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
              </button>
              {showCriteria && (
                <div className="px-4 py-4 space-y-3 border-t border-gray-100">
                  <p className="text-xs text-gray-500">
                    Adjustments here apply only to this assessment run and do not change the defaults saved in Settings.
                  </p>
                  <CriteriaEditor
                    criteria={criteriaOverride}
                    onChange={setCriteriaOverride}
                    onReset={() => setCriteriaOverride(selectedPartner?.criteriaWeights || [])}
                  />
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
              <AlertCircle size={14} className="shrink-0 mt-0.5" /> {error}
            </div>
          )}

          <button
            type="submit"
            className="btn-primary w-full justify-center text-base py-3"
            disabled={loading || !canAssess}
          >
            {loading ? (
              <><Loader2 size={18} className="animate-spin" /> Assessing fit…</>
            ) : (
              <><Zap size={18} /> Assess fit</>
            )}
          </button>

          {!hasProfile && selectedPartnerId && (
            <Link to={`/settings/${selectedPartnerId}`} className="btn-secondary w-full justify-center text-sm">
              <Settings size={14} /> Configure partner profile
            </Link>
          )}
        </form>
      )}
    </div>
  );
}
