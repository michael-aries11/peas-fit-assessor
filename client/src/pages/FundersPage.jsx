import { useEffect, useState, useCallback } from 'react';
import {
  Plus, Trash2, Upload, ChevronDown, ChevronRight,
  AlertCircle, CheckCircle2, Loader2, Globe, FileText, X, Link2,
} from 'lucide-react';
import {
  getFunders, getFunder, createFunder, updateFunder, deleteFunder,
  buildFunderProfile, clearFunderDocs, scrapeUrl,
} from '../lib/api.js';
import FileDropZone from '../components/FileDropZone.jsx';
import MarkdownEditor from '../components/MarkdownEditor.jsx';

const INPUT_TABS = [
  { id: 'files', label: 'Upload files', icon: FileText },
  { id: 'text', label: 'Paste text', icon: FileText },
  { id: 'url', label: 'Fetch from URL', icon: Globe },
];

function FunderCard({ funder, selected, onSelect, onRefresh }) {
  const [files, setFiles] = useState([]);
  const [pastedText, setPastedText] = useState('');
  const [funderUrl, setFunderUrl] = useState('');
  const [scrapedText, setScrapedText] = useState('');
  const [scrapeLoading, setScrapeLoading] = useState(false);
  const [scrapeError, setScrapeError] = useState('');
  const [inputTab, setInputTab] = useState('url');

  const [building, setBuilding] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [fullFunder, setFullFunder] = useState(null);
  const [markdown, setMarkdown] = useState('');
  const [mdSaving, setMdSaving] = useState(false);
  const [mdSaved, setMdSaved] = useState(false);

  // Load full profile when card expands
  useEffect(() => {
    if (selected && !fullFunder) {
      getFunder(funder._id)
        .then((f) => {
          setFullFunder(f);
          setMarkdown(f.profileMarkdown || '');
        })
        .catch(() => {});
    }
  }, [selected, funder._id, fullFunder]);

  async function handleFetchUrl() {
    if (!funderUrl.trim()) return;
    setScrapeLoading(true);
    setScrapeError('');
    setScrapedText('');
    try {
      const data = await scrapeUrl(funderUrl.trim());
      setScrapedText(data.text);
    } catch (e) {
      setScrapeError(e.message);
    } finally {
      setScrapeLoading(false);
    }
  }

  async function handleBuild() {
    const effectiveFiles = inputTab === 'files' ? files : [];
    const effectivePasted =
      inputTab === 'text' ? pastedText : inputTab === 'url' ? scrapedText : '';
    const effectiveUrl = inputTab === 'url' ? funderUrl : '';

    if (!effectiveFiles.length && !effectivePasted.trim()) {
      setError('Provide at least one file, some text, or a URL to fetch.');
      return;
    }

    setBuilding(true);
    setError('');
    setSuccess('');
    try {
      const res = await buildFunderProfile(funder._id, {
        files: effectiveFiles,
        pastedText: effectivePasted,
        sourceUrl: effectiveUrl,
      });
      const updatedMarkdown = res.funder?.profileMarkdown || '';
      setMarkdown(updatedMarkdown);
      setFullFunder(res.funder);
      setFiles([]);
      setPastedText('');
      setScrapedText('');
      setSuccess('Funder profile built successfully.');
      onRefresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBuilding(false);
    }
  }

  async function handleSaveMarkdown() {
    setMdSaving(true);
    setError('');
    try {
      await updateFunder(funder._id, { profileMarkdown: markdown });
      setMdSaved(true);
      setTimeout(() => setMdSaved(false), 2500);
      onRefresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setMdSaving(false);
    }
  }

  async function handleClearDocs() {
    try {
      await clearFunderDocs(funder._id);
      setMarkdown('');
      setFullFunder(null);
      setSuccess('Sources cleared.');
      onRefresh();
    } catch (e) {
      setError(e.message);
    }
  }

  async function handleDelete() {
    try {
      await deleteFunder(funder._id);
      onRefresh();
    } catch (e) {
      setError(e.message);
    }
  }

  const hasProfile = !!funder.profileBuiltAt;

  return (
    <div className={`card ${selected ? 'border-peas-green ring-1 ring-peas-green' : ''}`}>
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 rounded-t-xl"
        onClick={() => onSelect(funder._id)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Globe size={18} className="text-peas-green shrink-0" />
          <div className="min-w-0">
            <span className="font-semibold text-gray-800 truncate block">{funder.name}</span>
            <p className="text-xs text-gray-400 mt-0.5">
              {hasProfile
                ? `Profile built · ${funder.sourceFiles?.length || 0} file(s) · ${funder.sourceUrls?.length || 0} URL(s)`
                : 'No profile yet — add sources below'}
            </p>
          </div>
        </div>
        {selected ? (
          <ChevronDown size={16} className="text-gray-400 shrink-0" />
        ) : (
          <ChevronRight size={16} className="text-gray-400 shrink-0" />
        )}
      </div>

      {/* Expanded */}
      {selected && (
        <div className="border-t border-gray-100 px-5 py-5 space-y-6">
          {error && (
            <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              <AlertCircle size={14} className="shrink-0 mt-0.5" /> {error}
            </div>
          )}
          {success && (
            <div className="flex items-start gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
              <CheckCircle2 size={14} className="shrink-0 mt-0.5" /> {success}
            </div>
          )}

          {/* Source ingestion */}
          <div>
            <h4 className="text-sm font-semibold text-gray-700 mb-1 flex items-center gap-1.5">
              <Upload size={14} /> Add source material
            </h4>
            <p className="text-xs text-gray-500 mb-3">
              Provide the funder's published guidelines via any combination of methods. The AI will generate an editable Markdown profile.
            </p>

            {/* Existing sources */}
            {(funder.sourceFiles?.length > 0 || funder.sourceUrls?.length > 0) && (
              <div className="mb-3 space-y-1">
                {funder.sourceFiles?.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-gray-600 bg-gray-50 rounded px-2 py-1.5">
                    <FileText size={12} className="text-peas-green" /> {f.originalName}
                  </div>
                ))}
                {funder.sourceUrls?.map((u, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-gray-600 bg-gray-50 rounded px-2 py-1.5">
                    <Link2 size={12} className="text-peas-green" /> {u}
                  </div>
                ))}
                <button className="btn-danger text-xs mt-1" onClick={handleClearDocs}>
                  <X size={12} /> Clear all sources
                </button>
              </div>
            )}

            {/* Input tabs */}
            <div className="flex gap-1 p-1 bg-gray-100 rounded-lg mb-3">
              {INPUT_TABS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setInputTab(id)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-xs font-medium transition-all ${
                    inputTab === id
                      ? 'bg-white text-peas-dark shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  <Icon size={12} />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>

            {inputTab === 'files' && (
              <FileDropZone
                files={files}
                onChange={setFiles}
                label="Drop funder documents here"
                hint="PDF, DOCX, or TXT"
              />
            )}

            {inputTab === 'text' && (
              <textarea
                className="input min-h-[120px] resize-y text-xs font-mono"
                placeholder="Paste the funder's published guidelines, priorities, or eligibility criteria…"
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
              />
            )}

            {inputTab === 'url' && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    className="input flex-1 text-sm"
                    type="url"
                    placeholder="https://www.waterloofoundation.org.uk/world-development"
                    value={funderUrl}
                    onChange={(e) => { setFunderUrl(e.target.value); setScrapedText(''); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleFetchUrl(); } }}
                  />
                  <button
                    type="button"
                    onClick={handleFetchUrl}
                    disabled={!funderUrl.trim() || scrapeLoading}
                    className="btn-secondary shrink-0 text-xs"
                  >
                    {scrapeLoading ? <><Loader2 size={12} className="animate-spin" /> Fetching…</> : <><Globe size={12} /> Fetch</>}
                  </button>
                </div>
                {scrapeError && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle size={11} /> {scrapeError}
                  </p>
                )}
                {scrapedText && (
                  <p className="text-xs text-emerald-600 flex items-center gap-1">
                    <CheckCircle2 size={11} /> {scrapedText.length.toLocaleString()} chars fetched — ready to build
                  </p>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleBuild}
              disabled={building}
              className="btn-primary mt-3 text-sm"
            >
              {building ? (
                <><Loader2 size={14} className="animate-spin" /> Building profile…</>
              ) : (
                <><Upload size={14} /> {hasProfile ? 'Rebuild profile' : 'Build profile'}</>
              )}
            </button>
          </div>

          {/* Markdown profile */}
          <div>
            <h4 className="text-sm font-semibold text-gray-700 mb-2">Funder profile (editable Markdown)</h4>
            <MarkdownEditor
              value={markdown}
              onChange={setMarkdown}
              onSave={handleSaveMarkdown}
              saving={mdSaving}
              saved={mdSaved}
              placeholder="No profile yet — add sources and click Build profile."
              minHeight="min-h-[400px]"
            />
          </div>

          {/* Danger zone */}
          <div className="border-t border-gray-100 pt-4">
            {!confirmDelete ? (
              <button className="btn-danger text-xs" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={12} /> Delete funder profile
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-600">Are you sure?</span>
                <button className="btn-danger text-xs" onClick={handleDelete}>Yes, delete</button>
                <button className="btn-secondary text-xs" onClick={() => setConfirmDelete(false)}>Cancel</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function FundersPage() {
  const [funders, setFunders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await getFunders();
      setFunders(data);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { load(); }, []);

  async function handleCreate(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError('');
    try {
      const f = await createFunder({ name: newName.trim() });
      setNewName('');
      setSelected(f._id);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setCreating(false);
    }
  }

  function handleSelect(id) {
    setSelected((prev) => (prev === id ? null : id));
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Funder profiles</h1>
        <p className="text-gray-500 text-sm mt-1">
          Build and edit reusable Markdown profiles for funders (grantors). Profiles are stored and can be selected directly in the Assess flow.
        </p>
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
          <AlertCircle size={14} className="shrink-0 mt-0.5" /> {error}
        </div>
      )}

      <div className="space-y-3">
        {funders.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-8">
            No funder profiles yet. Create one below.
          </p>
        )}
        {funders.map((f) => (
          <FunderCard
            key={f._id}
            funder={f}
            selected={selected === f._id}
            onSelect={handleSelect}
            onRefresh={load}
          />
        ))}
      </div>

      <div className="card p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
          <Plus size={14} /> Add funder profile
        </h3>
        <form className="flex gap-2" onSubmit={handleCreate}>
          <input
            className="input flex-1"
            placeholder="e.g. Waterloo Foundation"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button className="btn-primary shrink-0" disabled={creating || !newName.trim()}>
            {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Create
          </button>
        </form>
      </div>
    </div>
  );
}
