import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Plus, Trash2, Upload, Star, StarOff, RefreshCw, ChevronDown, ChevronRight,
  AlertCircle, CheckCircle2, Loader2, Building2, FileText, X
} from 'lucide-react';
import {
  getPartners, getPartner, createPartner, updatePartner, deletePartner,
  uploadPartnerDocs, clearPartnerDocs,
} from '../lib/api.js';
import FileDropZone from '../components/FileDropZone.jsx';

function WeightEditor({ weights, onChange }) {
  const total = weights.reduce((s, w) => s + w.weight, 0);
  const ok = Math.abs(total - 100) <= 5;

  function setWeight(idx, val) {
    const next = [...weights];
    next[idx] = { ...next[idx], weight: Number(val) };
    onChange(next);
  }

  return (
    <div className="space-y-3">
      {weights.map((w, i) => (
        <div key={w.key} className="flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-700">{w.label}</p>
            {w.description && (
              <p className="text-xs text-gray-400 mt-0.5">{w.description}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <input
              type="number"
              min={0}
              max={100}
              value={w.weight}
              onChange={(e) => setWeight(i, e.target.value)}
              className="w-16 input text-center py-1"
            />
            <span className="text-xs text-gray-400">%</span>
          </div>
        </div>
      ))}
      <div
        className={`text-xs font-medium mt-2 flex items-center gap-1 ${
          ok ? 'text-emerald-600' : 'text-red-600'
        }`}
      >
        {ok ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
        Total: {total}% {ok ? '(valid)' : '— must equal 100'}
      </div>
    </div>
  );
}

function ProfileSummary({ profile }) {
  const [open, setOpen] = useState(false);
  if (!profile?.mission) return null;

  return (
    <div className="mt-3">
      <button
        className="flex items-center gap-1 text-xs text-peas-green font-medium hover:underline"
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        {open ? 'Hide' : 'Show'} generated profile
      </button>
      {open && (
        <div className="mt-2 bg-gray-50 border border-gray-200 rounded-lg p-4 text-xs space-y-2 text-gray-700">
          {profile.mission && <p><strong>Mission:</strong> {profile.mission}</p>}
          {profile.sectors?.length > 0 && (
            <p><strong>Sectors:</strong> {profile.sectors.join(', ')}</p>
          )}
          {profile.geographies?.length > 0 && (
            <p><strong>Geographies:</strong> {profile.geographies.join(', ')}</p>
          )}
          {profile.fundingNeedsNarrative && (
            <p><strong>Funding needs:</strong> {profile.fundingNeedsNarrative}</p>
          )}
          {profile.keyImpactStats?.length > 0 && (
            <div>
              <strong>Key impact stats:</strong>
              <ul className="mt-1 space-y-0.5 list-disc list-inside">
                {profile.keyImpactStats.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
          )}
          {profile.currentFunders?.length > 0 && (
            <p><strong>Current funders:</strong> {profile.currentFunders.join(', ')}</p>
          )}
        </div>
      )}
    </div>
  );
}

function PartnerCard({ partner, selected, onSelect, onRefresh }) {
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [weights, setWeights] = useState(partner.criteriaWeights || []);
  const [weightsChanged, setWeightsChanged] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const navigate = useNavigate();

  function handleWeightChange(w) {
    setWeights(w);
    setWeightsChanged(true);
  }

  async function handleUpload() {
    if (!files.length) return;
    setUploading(true);
    setError('');
    setSuccess('');
    try {
      await uploadPartnerDocs(partner._id, files);
      setFiles([]);
      setSuccess('Profile built successfully from uploaded documents.');
      onRefresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveWeights() {
    const total = weights.reduce((s, w) => s + w.weight, 0);
    if (Math.abs(total - 100) > 5) {
      setError('Weights must sum to 100');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await updatePartner(partner._id, { criteriaWeights: weights });
      setWeightsChanged(false);
      setSuccess('Weights saved.');
      onRefresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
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

  const hasProfile = !!partner.structuredProfile?.mission;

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

            {/* Existing files */}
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
                <button
                  className="btn-danger text-xs mt-2"
                  onClick={handleClearDocs}
                >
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
              <button
                className="btn-primary mt-3"
                onClick={handleUpload}
                disabled={uploading}
              >
                {uploading ? (
                  <><Loader2 size={14} className="animate-spin" /> Building profile…</>
                ) : (
                  <><Upload size={14} /> Build profile from documents</>
                )}
              </button>
            )}

            <ProfileSummary profile={partner.structuredProfile} />
          </div>

          {/* Criteria weights */}
          <div>
            <h4 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
              <RefreshCw size={14} /> Scoring criteria weights
            </h4>
            <WeightEditor weights={weights} onChange={handleWeightChange} />
            {weightsChanged && (
              <button
                className="btn-primary mt-3 text-xs"
                onClick={handleSaveWeights}
                disabled={saving}
              >
                {saving ? <><Loader2 size={12} className="animate-spin" /> Saving…</> : 'Save weights'}
              </button>
            )}
          </div>

          {/* Danger zone */}
          <div className="border-t border-gray-100 pt-4">
            {!confirmDelete ? (
              <button
                className="btn-danger text-xs"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 size={12} /> Delete partner profile
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-600">Are you sure?</span>
                <button className="btn-danger text-xs" onClick={handleDelete}>
                  Yes, delete
                </button>
                <button className="btn-secondary text-xs" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  const { partnerId } = useParams();
  const navigate = useNavigate();
  const [partners, setPartners] = useState([]);
  const [selected, setSelected] = useState(partnerId || null);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await getPartners();
      setPartners(data);
      // Auto-expand default if nothing selected
      if (!selected && data.length > 0) {
        const def = data.find((p) => p.isDefault) || data[0];
        setSelected(def._id);
      }
    } catch (e) {
      setError(e.message);
    }
  }, [selected]);

  useEffect(() => { load(); }, []);

  async function handleCreate(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError('');
    try {
      const p = await createPartner({ name: newName.trim(), isDefault: partners.length === 0 });
      setNewName('');
      setSelected(p._id);
      await load();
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
            onRefresh={load}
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
    </div>
  );
}
