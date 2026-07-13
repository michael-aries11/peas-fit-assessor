import { useEffect, useState } from 'react';
import {
  FileText, Loader2, AlertCircle, Sparkles, Copy, Check, Download, RefreshCw,
  ChevronDown, ChevronUp, Link2, Quote,
} from 'lucide-react';
import MarkdownEditor from './MarkdownEditor.jsx';
import { generateProposal, updateProposal, getProposalSources } from '../lib/api.js';

/**
 * Draft-a-proposal panel. Only rendered when the assessment verdict is "Aligned".
 *
 * Surfaces the alignment sources (applicant profile + funder priorities) that the
 * proposal is grounded in, lets the fundraiser edit them, and drafts a proposal
 * that makes the case to the funder's priorities.
 *
 * Props:
 *   assessment — the full assessment object (must include _id, verdict, proposal?)
 *   onUpdate   — called with the updated assessment after generate/save
 */
export default function ProposalPanel({ assessment, onUpdate }) {
  const [markdown, setMarkdown] = useState(assessment?.proposal?.markdown || '');
  const [partnerSource, setPartnerSource] = useState('');
  const [funderSource, setFunderSource] = useState('');
  const [alignment, setAlignment] = useState({ keyFactors: [], criteria: [] });

  const [sourcesLoaded, setSourcesLoaded] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savingSources, setSavingSources] = useState(false);
  const [sourcesSaved, setSourcesSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const isAligned = assessment?.verdict === 'Aligned';
  const proposal = assessment?.proposal;
  const hasProposal = !!proposal?.generatedAt;

  useEffect(() => {
    setMarkdown(assessment?.proposal?.markdown || '');
  }, [assessment?._id, assessment?.proposal?.markdown]);

  // Load the editable alignment sources for this assessment.
  useEffect(() => {
    if (!isAligned || !assessment?._id) return;
    let active = true;
    setSourcesLoaded(false);
    getProposalSources(assessment._id)
      .then((data) => {
        if (!active) return;
        setPartnerSource(data.partnerSource || '');
        setFunderSource(data.funderSource || '');
        setAlignment({ keyFactors: data.keyFactors || [], criteria: data.criteria || [] });
        setSourcesLoaded(true);
        // Open the sources panel before a first draft so the fundraiser reviews the basis.
        if (!assessment?.proposal?.generatedAt) setShowSources(true);
      })
      .catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, [assessment?._id, isAligned]);

  if (!isAligned) return null;

  async function handleGenerate() {
    setGenerating(true);
    setError('');
    try {
      const data = await generateProposal(assessment._id, { partnerSource, funderSource });
      setMarkdown(data.assessment.proposal?.markdown || '');
      onUpdate?.(data.assessment);
      setShowSources(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const data = await updateProposal(assessment._id, { markdown });
      onUpdate?.(data.assessment);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSources() {
    setSavingSources(true);
    setError('');
    setSourcesSaved(false);
    try {
      const data = await updateProposal(assessment._id, { partnerSource, funderSource });
      onUpdate?.(data.assessment);
      setSourcesSaved(true);
      setTimeout(() => setSourcesSaved(false), 2000);
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingSources(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy to clipboard.');
    }
  }

  function handleDownload() {
    const safeName = (assessment.funderName || 'funder').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `proposal-${safeName}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="card p-5 border-l-4 border-peas-green bg-peas-pale/30 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-peas-dark flex items-center gap-1.5">
            <Sparkles size={15} className="text-peas-green" />
            Draft grant proposal
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            {assessment.funderName} is a strong fit — draft a proposal that makes the case to their priorities,
            grounded in both profiles.
          </p>
        </div>
        {hasProposal && (
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating}
            className="btn-secondary text-xs shrink-0"
            title="Regenerate the draft from the current alignment sources"
          >
            {generating ? (
              <><Loader2 size={13} className="animate-spin" /> Regenerating…</>
            ) : (
              <><RefreshCw size={13} /> Regenerate</>
            )}
          </button>
        )}
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
          <AlertCircle size={14} className="shrink-0 mt-0.5" /> {error}
        </div>
      )}

      {/* Alignment sources — editable basis for the proposal */}
      <div className="rounded-xl border border-gray-200 overflow-hidden bg-white">
        <button
          type="button"
          onClick={() => setShowSources((v) => !v)}
          className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors text-left"
        >
          <span className="flex items-center gap-2 text-sm font-medium text-gray-700">
            <Link2 size={14} className="text-peas-green" />
            Alignment sources
          </span>
          {showSources ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
        </button>

        {showSources && (
          <div className="px-4 py-4 space-y-4 border-t border-gray-100">
            <p className="text-xs text-gray-500">
              These are the profile facts the proposal is built from. Edit them to sharpen the case —
              the funder profile drives which priorities the proposal addresses; the applicant profile
              supplies the evidence that you meet them.
            </p>

            {!sourcesLoaded ? (
              <div className="flex justify-center py-6">
                <Loader2 size={18} className="animate-spin text-peas-green" />
              </div>
            ) : (
              <>
                {/* Alignment signals from the assessment */}
                {(alignment.keyFactors.length > 0 || alignment.criteria.length > 0) && (
                  <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-3 space-y-2">
                    <p className="text-xs font-semibold text-emerald-700">Why this is a match (from the assessment)</p>
                    {alignment.keyFactors.length > 0 && (
                      <ul className="space-y-1">
                        {alignment.keyFactors.map((f, i) => (
                          <li key={i} className="text-xs text-gray-700 flex gap-1.5">
                            <span className="text-emerald-500 shrink-0">•</span>{f}
                          </li>
                        ))}
                      </ul>
                    )}
                    {alignment.criteria.filter((c) => c.funderEvidence || c.partnerEvidence).length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        {alignment.criteria
                          .filter((c) => c.funderEvidence || c.partnerEvidence)
                          .map((c, i) => (
                            <div key={i} className="text-xs text-gray-600">
                              <span className="font-medium text-gray-700">{c.name}</span>
                              {c.funderEvidence && (
                                <span className="flex items-start gap-1 mt-0.5">
                                  <Quote size={10} className="text-blue-400 shrink-0 mt-0.5" />
                                  <span className="italic">Funder: “{c.funderEvidence}”</span>
                                </span>
                              )}
                              {c.partnerEvidence && (
                                <span className="flex items-start gap-1">
                                  <Quote size={10} className="text-peas-green shrink-0 mt-0.5" />
                                  <span className="italic">Applicant: “{c.partnerEvidence}”</span>
                                </span>
                              )}
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="label">Applicant profile (your organisation — source of facts)</label>
                  <MarkdownEditor
                    value={partnerSource}
                    onChange={setPartnerSource}
                    minHeight="min-h-[220px]"
                    placeholder="The applicant profile used to ground the proposal."
                  />
                </div>

                <div>
                  <label className="label">Funder priorities & profile (drives the case you make)</label>
                  <MarkdownEditor
                    value={funderSource}
                    onChange={setFunderSource}
                    minHeight="min-h-[220px]"
                    placeholder="The funder's priorities and guidelines the proposal responds to."
                  />
                </div>

                {hasProposal && (
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={handleSaveSources}
                      disabled={savingSources}
                      className="btn-secondary text-xs"
                    >
                      {savingSources ? (
                        <><Loader2 size={13} className="animate-spin" /> Saving…</>
                      ) : sourcesSaved ? (
                        <><Check size={13} /> Sources saved</>
                      ) : (
                        <>Save sources</>
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {!hasProposal && !generating && (
        <button
          type="button"
          onClick={handleGenerate}
          disabled={!sourcesLoaded}
          className="btn-primary w-full justify-center"
        >
          <FileText size={16} /> Draft proposal for {assessment.funderName}
        </button>
      )}

      {generating && !hasProposal && (
        <div className="flex items-center justify-center gap-2 text-sm text-gray-500 py-6">
          <Loader2 size={18} className="animate-spin text-peas-green" />
          Drafting a tailored proposal… this can take ~15 seconds.
        </div>
      )}

      {hasProposal && (
        <div className="space-y-3">
          <MarkdownEditor
            value={markdown}
            onChange={setMarkdown}
            onSave={handleSave}
            saving={saving}
            saved={saved}
            minHeight="min-h-[420px]"
            placeholder="The drafted proposal will appear here."
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-gray-400">
              Draft only — review, complete every [placeholder], and verify all figures before sending.
              {proposal.modelUsed && (
                <> · {proposal.modelUsed} · {proposal.tokensUsed?.toLocaleString()} tokens</>
              )}
            </p>
            <div className="flex items-center gap-2">
              <button type="button" onClick={handleCopy} className="btn-secondary text-xs">
                {copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
              </button>
              <button type="button" onClick={handleDownload} className="btn-secondary text-xs">
                <Download size={13} /> Download .md
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
