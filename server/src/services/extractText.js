import fs from 'fs/promises';
import path from 'path';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';

/**
 * Extract plain text from a single file on disk.
 * Supports: .pdf, .docx, .doc, .txt
 */
export async function extractTextFromFile(filePath, mimeType) {
  const ext = path.extname(filePath).toLowerCase();

  if (mimeType === 'application/pdf' || ext === '.pdf') {
    const buffer = await fs.readFile(filePath);
    const data = await pdfParse(buffer);
    return data.text;
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimeType === 'application/msword' ||
    ext === '.docx' ||
    ext === '.doc'
  ) {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  }

  if (mimeType === 'text/plain' || ext === '.txt') {
    return fs.readFile(filePath, 'utf-8');
  }

  throw new Error(`Cannot extract text from file type: ${mimeType || ext}`);
}

/**
 * Extract and concatenate text from an array of multer file objects.
 * Returns an array of { originalName, mimeType, text } plus a combined string.
 */
export async function extractTextFromFiles(files) {
  const results = await Promise.all(
    files.map(async (file) => {
      const text = await extractTextFromFile(file.path, file.mimetype);
      return {
        originalName: file.originalname,
        mimeType: file.mimetype,
        text: cleanText(text),
      };
    })
  );

  const combined = results.map((r) => `--- ${r.originalName} ---\n${r.text}`).join('\n\n');
  return { results, combined };
}

/**
 * Light cleanup: collapse excessive whitespace, remove null bytes.
 */
function cleanText(raw) {
  return raw
    .replace(/\0/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Truncate text to a max character limit for API calls (preserves start + end).
 */
export function truncateText(text, maxChars = 60000) {
  if (text.length <= maxChars) return text;
  const half = Math.floor(maxChars / 2);
  return (
    text.slice(0, half) +
    '\n\n[... content truncated for length ...]\n\n' +
    text.slice(text.length - half)
  );
}
