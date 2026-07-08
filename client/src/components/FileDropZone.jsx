import { useRef, useState } from 'react';
import { Upload, X, FileText } from 'lucide-react';

const ACCEPTED = '.pdf,.docx,.doc,.txt';

export default function FileDropZone({ files, onChange, label = 'Drop files here or click to browse', hint = 'PDF, DOCX, TXT up to 20 MB each' }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  function addFiles(newFiles) {
    const combined = [...files];
    for (const f of newFiles) {
      if (!combined.find((x) => x.name === f.name && x.size === f.size)) {
        combined.push(f);
      }
    }
    onChange(combined);
  }

  function removeFile(idx) {
    onChange(files.filter((_, i) => i !== idx));
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    addFiles([...e.dataTransfer.files]);
  }

  return (
    <div className="space-y-2">
      <div
        className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
          dragging
            ? 'border-peas-green bg-peas-pale/40'
            : 'border-gray-300 hover:border-peas-green hover:bg-gray-50'
        }`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
      >
        <Upload size={28} className="mx-auto text-gray-400 mb-2" />
        <p className="text-sm font-medium text-gray-600">{label}</p>
        <p className="text-xs text-gray-400 mt-0.5">{hint}</p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED}
          className="hidden"
          onChange={(e) => addFiles([...e.target.files])}
        />
      </div>

      {files.length > 0 && (
        <ul className="space-y-1">
          {files.map((f, i) => (
            <li
              key={i}
              className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-lg px-3 py-2"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileText size={14} className="text-peas-green shrink-0" />
                <span className="text-sm text-gray-700 truncate">{f.name}</span>
                <span className="text-xs text-gray-400 shrink-0">
                  {(f.size / 1024).toFixed(0)} KB
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); removeFile(i); }}
                className="text-gray-400 hover:text-red-500 transition-colors ml-2 shrink-0"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
