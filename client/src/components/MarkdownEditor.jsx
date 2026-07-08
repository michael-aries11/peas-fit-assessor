import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Eye, Pencil, Save, Loader2, CheckCircle2 } from 'lucide-react';

/**
 * Reusable Markdown editor with Edit / Preview toggle and a Save callback.
 *
 * Props:
 *   value        — current Markdown string
 *   onChange     — called with new string on every keystroke
 *   onSave       — async function() called when Save is clicked
 *   saving       — boolean — shows spinner on Save button
 *   saved        — boolean — shows brief "Saved" confirmation
 *   placeholder  — textarea placeholder text
 *   minHeight    — Tailwind class for min-height (default "min-h-[320px]")
 *   readOnly     — if true, hides Edit tab and Save button
 */
export default function MarkdownEditor({
  value = '',
  onChange,
  onSave,
  saving = false,
  saved = false,
  placeholder = 'No profile yet. Build one from documents above, then edit here.',
  minHeight = 'min-h-[320px]',
  readOnly = false,
}) {
  const [mode, setMode] = useState(value ? 'preview' : 'edit');

  const hasContent = value.trim().length > 0;

  return (
    <div className="rounded-xl border border-gray-200 overflow-hidden bg-white">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b border-gray-100 bg-gray-50 px-3 py-2">
        <div className="flex gap-1">
          {!readOnly && (
            <button
              type="button"
              onClick={() => setMode('edit')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                mode === 'edit'
                  ? 'bg-white text-peas-dark shadow-sm border border-gray-200'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <Pencil size={12} />
              Edit
            </button>
          )}
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
              mode === 'preview'
                ? 'bg-white text-peas-dark shadow-sm border border-gray-200'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Eye size={12} />
            Preview
          </button>
        </div>

        {!readOnly && onSave && (
          <button
            type="button"
            onClick={onSave}
            disabled={saving || !hasContent}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-peas-green text-white hover:bg-peas-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? (
              <><Loader2 size={12} className="animate-spin" /> Saving…</>
            ) : saved ? (
              <><CheckCircle2 size={12} /> Saved</>
            ) : (
              <><Save size={12} /> Save changes</>
            )}
          </button>
        )}
      </div>

      {/* Edit pane */}
      {mode === 'edit' && !readOnly && (
        <textarea
          className={`w-full px-4 py-3 text-sm font-mono text-gray-800 resize-y focus:outline-none focus:ring-2 focus:ring-peas-green/30 ${minHeight}`}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          spellCheck={false}
        />
      )}

      {/* Preview pane */}
      {mode === 'preview' && (
        <div className={`px-5 py-4 overflow-y-auto ${minHeight} prose prose-sm prose-headings:text-peas-dark prose-headings:font-semibold prose-h1:text-xl prose-h2:text-base prose-h2:border-b prose-h2:border-gray-100 prose-h2:pb-1 prose-li:my-0.5 prose-a:text-peas-green max-w-none`}>
          {hasContent ? (
            <ReactMarkdown>{value}</ReactMarkdown>
          ) : (
            <p className="text-gray-400 text-sm italic">{placeholder}</p>
          )}
        </div>
      )}
    </div>
  );
}
