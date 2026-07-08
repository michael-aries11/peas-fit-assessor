import mongoose from 'mongoose';

const FunderProfileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },

    // Combined raw text from all ingested sources
    rawText: { type: String, default: '' },

    // Source file metadata (uploaded docs)
    sourceFiles: [
      {
        originalName: String,
        mimeType: String,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],

    // URLs that were scraped to build this profile
    sourceUrls: [{ type: String }],

    // Markdown-canonical profile — LLM-generated, human-editable
    profileMarkdown: { type: String, default: '' },

    profileBuiltAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model('FunderProfile', FunderProfileSchema);
