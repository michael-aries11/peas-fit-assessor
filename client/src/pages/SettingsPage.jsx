import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Plus, Trash2, Upload, Star, StarOff, RefreshCw, ChevronDown, ChevronRight,
  AlertCircle, CheckCircle2, Loader2, Building2, FileText, X, BookOpen,
} from 'lucide-react';
import {
  getPartners, createPartner, updatePartner, deletePartner,
  uploadPartnerDocs, clearPartnerDocs,
  getCriteria, createCriterion, updateCriterion, deleteCriterion,
} from '../lib/api.js';
import FileDropZone from '../components/FileDropZone.jsx';
import MarkdownEditor from '../components/MarkdownEditor.jsx';

// ─── PartnerCriteriaAssigner ──────────────────────────────────────────────────
// Shows all global criteria as rows. Each row has a checkbox (enabled for this
// partner) and a weight input. Saves as criteriaConfig: [{ criterionId, weight }].

function PartnerCriteriaAssigner({ partner, allCriteria, onRefresh }) {
  // Build initial selection from partner.criteriaWeights (already flattened by server)
  function buildSelection() {
    const byId = {};
    (partner.criteriaWeights || []).forEach((w) => {
      byId[w.criterionId] = w.weight;
    });
    return byId; // { criterionId: weight }
  }

  const [selection, setSelection] = useState(buildSelection);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  // Recompute when partner prop changes (refresh after save)
  useEffect(() => {
    setSelection(buildSelection());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partner._id, partner.criteriaWeights?.length]);

  const active = allCriteria.filter((c) => c.isActive);
  const enabled = active.filter((c) => selection[c._id] !== undefined);
  const total = enabled.reduce((s, c) => s + (Number(selection[c._id]) || 0), 0);
  const valid = enabled.length === 0 || Math.abs(total - 100) <= 5;

  function toggle(cId) {
    setSelection((prev) => {
      const next = { ...prev };
      if (next[cId] !== undefined) {
        delete next[cId];
      } else {
        // Default weight: spread remaining budget equally
        next[cId] = 0;
      }
      return next;
    });
  }

  function setWeight(cId, val) {
    setSelection((prev) => ({ ...prev, [cId]: Number(val) }));
  }

  async function handleSave() {
    if (!valid && enabled.length > 0) {
      setError('Weights of enabled criteria must sum to 100');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const criteriaConfig = enabled.map((c) => ({
        criterionId: c._id,
        weight: Number(selection[c._id]) || 0,
      }));
      await updatePartner(partner._id, { criteriaConfig });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      onRefresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  if (active.length === 0) {
    return (
      <p className="text-xs text-gray-400 italic">
        No criteria defined yet. Add some in the Criteria Library below.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {active.map((c) => {
        const isEnabled = selection[c._id] !== undefined;
        return (
          <div
            key={c._id}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 border transition-colors ${
              isEnabled ? 'bg-white border-gray-200' : 'bg-gray-50 border-gray-100 opacity-60'
            }`}
          >
            <input
              type="checkbox"
              className="accent-peas-green shrink-0"
              checked={isEnabled}
              onChange={() => toggle(c._id)}
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-700 truncate">{c.label}</p>
              {c.description && (
                <p className="text-xs text-gray-400 truncate">{c.description}</p>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <input
                type="number"
                min={0}
                max={100}
                disabled={!isEnabled}
                value={isEnabled ? (selection[c._id] ?? 0) : ''}
                onChange={(e) => setWeight(c._id, e.target.value)}
                className="input w-16 text-center py-1 text-sm disabled:opacity-40"
              />
              <span className="text-xs text-gray-400">%</span>
            </div>
          </div>
        );
      })}

      {/* Total indicator */}
      {enabled.length > 0 && (
        <div className={`flex items-center gap-1.5 text-xs font-medium pt-1 ${valid ? 'text-emerald-600' : 'text-red-600'}`}>
          {valid ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
          Total: {total}%{valid ? '' : ' — must equal 100'}
        </div>
      )}

      {error && (
        <p className="text-xs text-red-600 flex items-center gap-1">
          <AlertCircle size={12} /> {error}
        </p>
      )}

      <button
        type="button"
        onClick={handleSave}
        disabled={saving || (!valid && enabled.length > 0)}
        className="btn-primary text-xs mt-1"
      >
        {saving ? 'Saving…' : saved ? <><CheckCircle2 size={12} className="inline mr-1" />Saved</> : 'Save criteria'}
      </button>
    </div>
  );
}

// ─── PartnerCard ──────────────────────────────────────────────────────────────

function PartnerCard({ partner, selected, onSelect, onRefresh, allCriteria }) {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [markdown, setMarkdown] = useState(partner.profileMarkdown || '');
  const [mdSaving, setMdSaving] = useState(false);
  const [mdSaved, setMdSaved] = useState(false);
  const navigate = useNavigate();

  // Keep local markdown in sync when partner refreshes
  useEffect(() => {
    setMarkdown(partner.profileMarkdown || '');
  }, [partner.profileMarkdown]);

  async function handleUpload() {
    if (!files.length) return;
    setUploading(true);
    setError('');
    setSuccess('');
    try {
      const res = await uploadPartnerDocs(partner._id, files);
      setFiles([]);
      setMarkdown(res.partner?.profileMarkdown || '');
      setSuccess('Profile built successfully from uploaded documents.');
      onRefresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveMarkdown() {
    setMdSaving(true);
    setError('');
    try {
      await updatePartner(partner._id, { profileMarkdown: markdown });
      setMdSaved(true);
      setTimeout(() => setMdSaved(false), 2500);
      onRefresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setMdSaving(false);
    }
  }

  async function handleSetDefault() {
    try {
      await updatePartner(partner._id, { isDefault: true });
      onRefresh();
    } catch (e) {
      setError(e.message);
    }
  }

  async function handleClearDocs() {
    try {
      await clearPartnerDocs(partner._id);
      setSuccess('Documents cleared.');
      onRefresh();
    } catch (e) {
      setError(e.message);
    }
  }

  async function handleDelete() {
    try {
      await deletePartner(partner._id);
      navigate('/settings');
      onRefresh();
    } catch (e) {
      setError(e.message);
    }
  }

  const hasProfile = !!(partner.profileMarkdown?.trim() || partner.structuredProfile?.mission);

  return (
    <div className={`card ${selected ? 'border-peas-green ring-1 ring-peas-green' : ''}`}>
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-4 cursor-pointer hover:bg-gray-50 rounded-t-xl"
        onClick={() => onSelect(partner._id)}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Building2 size={18} className="text-peas-green shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-gray-800 truncate">{partner.name}</span>
              {partner.isDefault && (
                <span className="text-xs bg-peas-pale text-peas-dark px-2 py-0.5 rounded-full font-medium">
                  Default
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-0.5">
              {hasProfile
                ? `Profile built · ${partner.sourceFiles?.length || 0} document(s)`
                : 'No profile — upload documents below'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!partner.isDefault && (
            <button
              title="Set as default"
              className="text-gray-400 hover:text-peas-green transition-colors p-1"
              onClick={(e) => { e.stopPropagation(); handleSetDefault(); }}
            >
              <StarOff size={16} />
            </button>
          )}
          {partner.isDefault && <Star size={16} className="text-peas-green" />}
          {selected ? (
            <ChevronDown size={16} className="text-gray-400" />
          ) : (
            <ChevronRight size={16} className="text-gray-400" />
          )}
        </div>
      </div>

      {/* Expanded detail */}
      {selected && (
        <div className="border-t border-gray-100 px-5 py-5 space-y-6">
          {error && (
            <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              {error}
            </div>
          )}
          {success && (
            <div className="flex items-start gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
              <CheckCircle2 size={14} className="shrink-0 mt-0.5" />
              {success}
            </div>
          )}

          {/* Document upload */}
          <div>
            <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
              <FileText size={14} /> Source documents
            </h4>
            <p className="text-xs text-gray-500 mb-3">
              Upload the partner's key documents (Annual Report, strategy papers, pitch deck).
              The AI will condense them into a reusable profile — you only need to do this once.
            </p>

            {partner.sourceFiles?.length > 0 && (
              <div className="mb-3">
                <p className="text-xs font-medium text-gray-500 mb-1">Uploaded documents:</p>
                <ul className="space-y-1">
                  {partner.sourceFiles.map((f, i) => (
                    <li key={i} className="flex items-center gap-2 text-xs text-gray-600 bg-gray-50 rounded px-2 py-1.5">
                      <FileText size={12} className="text-peas-green" />
                      {f.originalName}
                    </li>
                  ))}
                </ul>
                <button className="btn-danger text-xs mt-2" onClick={handleClearDocs}>
                  <X size={12} /> Clear all documents
                </button>
              </div>
            )}

            <FileDropZone
              files={files}
              onChange={setFiles}
              label="Drop partner documents here"
              hint="PDF, DOCX, TXT — upload all 3 PEAS source documents together"
            />

            {files.length > 0 && (
              <button className="btn-primary mt-3" onClick={handleUpload} disabled={uploading}>
                {uploading ? (
                  <><Loader2 size={14} className="animate-spin" /> Building profile…</>
                ) : (
                  <><Upload size={14} /> Build profile from documents</>
                )}
              </button>
            )}

            <div className="mt-4">
              <p className="text-xs font-medium text-gray-500 mb-2">
                Generated profile — edit to correct mistakes or add context:
              </p>
              <MarkdownEditor
                value={markdown}
                onChange={setMarkdown}
                onSave={handleSaveMarkdown}
                saving={mdSaving}
                saved={mdSaved}
                placeholder="No profile yet — upload documents above to generate one."
                minHeight="min-h-[360px]"
              />
            </div>
          </div>

          {/* Criteria assignment */}
          <div>
            <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
              <RefreshCw size={14} /> Scoring criteria for this partner
            </h4>
            <p className="text-xs text-gray-500 mb-3">
              Select which criteria from the global library apply to this partner and set their weights.
              Weights of selected criteria must sum to 100. You can override these per-run on the Assess page.
            </p>
            <PartnerCriteriaAssigner
              partner={partner}
              allCriteria={allCriteria}
              onRefresh={onRefresh}
            />
          </div>

          {/* Danger zone */}
          <div className="border-t border-gray-100 pt-4">
            {!confirmDelete ? (
              <button className="btn-danger text-xs" onClick={() => setConfirmDelete(true)}>
                <Trash2 size={12} /> Delete partner profile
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

// ─── CriteriaLibraryCard ──────────────────────────────────────────────────────

function CriteriaLibraryCard({ criteria, onRefresh }) {
  const [editState, setEditState] = useState({}); // { [id]: { label, description } }
  const [newLabel, setNewLabel] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  function startEdit(c) {
    setEditState((prev) => ({
      ...prev,
      [c._id]: { label: c.label, description: c.description || '' },
    }));
  }

  async function saveEdit(c) {
    const e = editState[c._id];
    if (!e) return;
    try {
      await updateCriterion(c._id, { label: e.label, description: e.description });
      setEditState((prev) => { const n = { ...prev }; delete n[c._id]; return n; });
      onRefresh();
    } catch (err) {
      setError(err.message);
    }
  }

  function cancelEdit(id) {
    setEditState((prev) => { const n = { ...prev }; delete n[id]; return n; });
  }

  async function handleDelete(c) {
    if (!window.confirm(`Delete "${c.label}"? It will be removed from all partner assignments.`)) return;
    try {
      await deleteCriterion(c._id);
      onRefresh();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAdd(e) {
    e.preventDefault();
    if (!newLabel.trim()) return;
    setAdding(true);
    setError('');
    try {
      const key = newLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/, '');
      await createCriterion({ key, label: newLabel.trim(), description: newDesc.trim(), order: criteria.length });
      setNewLabel('');
      setNewDesc('');
      onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="card p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-1.5">
          <BookOpen size={14} /> Criteria library
        </h3>
        <p className="text-xs text-gray-500 mt-1">
          Define the global pool of scoring criteria. Partners pick from this list and assign weights.
          Deleting a criterion removes it from all partner assignments.
        </p>
      </div>

      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2 flex items-start gap-1.5">
          <AlertCircle size={12} className="shrink-0 mt-0.5" /> {error}
        </div>
      )}

      <div className="space-y-2">
        {criteria.map((c) => {
          const editing = editState[c._id];
          return (
            <div key={c._id} className="border border-gray-200 rounded-lg px-3 py-2.5 bg-gray-50 space-y-1.5">
              {editing ? (
                <>
                  <input
                    className="input text-sm py-1 w-full"
                    value={editing.label}
                    onChange={(ev) => setEditState((prev) => ({ ...prev, [c._id]: { ...prev[c._id], label: ev.target.value } }))}
                    placeholder="Criterion label"
                  />
                  <input
                    className="input text-xs py-1 w-full text-gray-500"
                    value={editing.description}
                    onChange={(ev) => setEditState((prev) => ({ ...prev, [c._id]: { ...prev[c._id], description: ev.target.value } }))}
                    placeholder="Description (AI guidance)"
                  />
                  <div className="flex gap-2 pt-0.5">
                    <button type="button" onClick={() => saveEdit(c)} className="btn-primary text-xs">Save</button>
                    <button type="button" onClick={() => cancelEdit(c._id)} className="btn-secondary text-xs">Cancel</button>
                  </div>
                </>
              ) : (
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-700">{c.label}</p>
                    {c.description && <p className="text-xs text-gray-400">{c.description}</p>}
                    <p className="text-xs text-gray-300 font-mono mt-0.5">{c.key}</p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      className="text-xs text-gray-400 hover:text-peas-green px-2 py-1 rounded border border-gray-200 bg-white"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
                      className="text-gray-300 hover:text-red-500 transition-colors p-1"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add new criterion */}
      <form onSubmit={handleAdd} className="space-y-2 border-t border-gray-100 pt-4">
        <p className="text-xs font-medium text-gray-500">Add a criterion to the library:</p>
        <input
          className="input text-sm"
          placeholder="Label, e.g. Co-funding requirement"
          value={newLabel}
          onChange={(e) => setNewLabel(e.target.value)}
        />
        <input
          className="input text-xs text-gray-500"
          placeholder="Description (optional — AI guidance on how to score)"
          value={newDesc}
          onChange={(e) => setNewDesc(e.target.value)}
        />
        <button type="submit" disabled={adding || !newLabel.trim()} className="btn-primary text-xs">
          {adding ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
          Add to library
        </button>
      </form>
    </div>
  );
}

// ─── SettingsPage ─────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { partnerId } = useParams();
  const navigate = useNavigate();
  const [partners, setPartners] = useState([]);
  const [allCriteria, setAllCriteria] = useState([]);
  const [selected, setSelected] = useState(partnerId || null);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const loadCriteria = useCallback(async () => {
    try {
      const data = await getCriteria();
      setAllCriteria(data);
    } catch (e) {
      console.error('Failed to load criteria', e);
    }
  }, []);

  const loadPartners = useCallback(async () => {
    try {
      const data = await getPartners();
      setPartners(data);
      if (!selected && data.length > 0) {
        const def = data.find((p) => p.isDefault) || data[0];
        setSelected(def._id);
      }
    } catch (e) {
      setError(e.message);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadAll = useCallback(async () => {
    await Promise.all([loadPartners(), loadCriteria()]);
  }, [loadPartners, loadCriteria]);

  useEffect(() => { loadAll(); }, []);

  async function handleCreate(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError('');
    try {
      const p = await createPartner({ name: newName.trim(), isDefault: partners.length === 0 });
      setNewName('');
      setSelected(p._id);
      await loadAll();
    } catch (e) {
      setError(e.message);
    } finally {
      setCreating(false);
    }
  }

  function handleSelect(id) {
    setSelected((prev) => (prev === id ? null : id));
    navigate(`/settings/${id}`, { replace: true });
  }

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-gray-500 text-sm mt-1">
          Configure partner profiles and scoring criteria. Upload your organisation's documents
          once to build a reusable profile used in all assessments.
        </p>
      </div>

      {error && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3 flex items-start gap-2">
          <AlertCircle size={14} className="shrink-0 mt-0.5" /> {error}
        </div>
      )}

      {/* Partner list */}
      <div className="space-y-3">
        {partners.map((p) => (
          <PartnerCard
            key={p._id}
            partner={p}
            selected={selected === p._id}
            onSelect={handleSelect}
            onRefresh={loadAll}
            allCriteria={allCriteria}
          />
        ))}
      </div>

      {/* Add new partner */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
          <Plus size={14} /> Add partner profile
        </h3>
        <form className="flex gap-2" onSubmit={handleCreate}>
          <input
            className="input flex-1"
            placeholder="e.g. PEAS — Promoting Equality in African Schools"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <button className="btn-primary shrink-0" disabled={creating || !newName.trim()}>
            {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Create
          </button>
        </form>
      </div>

      {/* Criteria library */}
      <CriteriaLibraryCard criteria={allCriteria} onRefresh={loadAll} />
    </div>
  );
}
