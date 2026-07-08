import { useState } from 'react';
import { Plus, Trash2, AlertCircle, CheckCircle2, RotateCcw } from 'lucide-react';

/**
 * Full criteria editor — add, rename, reweight, delete criteria rows.
 *
 * Props:
 *   criteria      — array of { key, label, weight, description }
 *   onChange      — called with the updated array on every change
 *   onSave        — optional async fn() — if provided, shows a Save button
 *   saving        — boolean
 *   saved         — boolean (shows brief "Saved" state)
 *   onReset       — optional fn() — shows a "Reset to defaults" link
 *   readOnly      — hides controls (preview only)
 */
export default function CriteriaEditor({
  criteria = [],
  onChange,
  onSave,
  saving = false,
  saved = false,
  onReset,
  readOnly = false,
}) {
  const [newLabel, setNewLabel] = useState('');

  const total = criteria.reduce((s, c) => s + (Number(c.weight) || 0), 0);
  const valid = Math.abs(total - 100) <= 5;

  function update(idx, field, value) {
    const next = criteria.map((c, i) =>
      i === idx ? { ...c, [field]: field === 'weight' ? Number(value) : value } : c
    );
    onChange(next);
  }

  function remove(idx) {
    if (criteria.length <= 1) return;
    onChange(criteria.filter((_, i) => i !== idx));
  }

  function addRow() {
    if (!newLabel.trim()) return;
    const key = newLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    onChange([
      ...criteria,
      { key: key || `custom_${criteria.length + 1}`, label: newLabel.trim(), weight: 0, description: '' },
    ]);
    setNewLabel('');
  }

  return (
    <div className="space-y-3">
      {/* Criterion rows */}
      <div className="space-y-2">
        {criteria.map((c, i) => (
          <div key={c.key + i} className="bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-2">
            <div className="flex items-center gap-2">
              {/* Label */}
              {readOnly ? (
                <span className="flex-1 text-sm font-medium text-gray-800">{c.label}</span>
              ) : (
                <input
                  className="input flex-1 text-sm py-1.5"
                  value={c.label}
                  onChange={(e) => update(i, 'label', e.target.value)}
                  placeholder="Criterion name"
                />
              )}

              {/* Weight */}
              <div className="flex items-center gap-1 shrink-0">
                {readOnly ? (
                  <span className="text-sm font-medium text-gray-700 w-10 text-right">{c.weight}</span>
                ) : (
                  <input
                    type="number"
                    min={0}
                    max={100}
                    className="input w-16 text-center py-1.5 text-sm"
                    value={c.weight}
                    onChange={(e) => update(i, 'weight', e.target.value)}
                  />
                )}
                <span className="text-xs text-gray-400">%</span>
              </div>

              {/* Delete */}
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => remove(i)}
                  disabled={criteria.length <= 1}
                  className="text-gray-300 hover:text-red-500 disabled:opacity-30 transition-colors p-1"
                  title="Remove criterion"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>

            {/* Description */}
            {!readOnly ? (
              <input
                className="input text-xs py-1 text-gray-500"
                value={c.description || ''}
                onChange={(e) => update(i, 'description', e.target.value)}
                placeholder="Optional: guidance for the AI on how to score this criterion"
              />
            ) : (
              c.description && (
                <p className="text-xs text-gray-400">{c.description}</p>
              )
            )}
          </div>
        ))}
      </div>

      {/* Weight total */}
      <div className={`flex items-center gap-1.5 text-xs font-medium ${valid ? 'text-emerald-600' : 'text-red-600'}`}>
        {valid ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
        Total: {total}%{valid ? ' (valid)' : ' — must equal 100'}
      </div>

      {/* Add row */}
      {!readOnly && (
        <div className="flex gap-2">
          <input
            className="input flex-1 text-sm"
            placeholder="New criterion name, e.g. Co-funding requirement"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addRow(); } }}
          />
          <button
            type="button"
            onClick={addRow}
            disabled={!newLabel.trim()}
            className="btn-secondary shrink-0 text-sm"
          >
            <Plus size={14} /> Add
          </button>
        </div>
      )}

      {/* Actions row */}
      {!readOnly && (onSave || onReset) && (
        <div className="flex items-center gap-3 pt-1">
          {onSave && (
            <button
              type="button"
              onClick={onSave}
              disabled={saving || !valid}
              className="btn-primary text-xs"
            >
              {saving ? 'Saving…' : saved ? <><CheckCircle2 size={12} className="inline mr-1" />Saved</> : 'Save defaults'}
            </button>
          )}
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600"
            >
              <RotateCcw size={12} /> Reset to defaults
            </button>
          )}
        </div>
      )}
    </div>
  );
}
