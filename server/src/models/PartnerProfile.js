import mongoose from 'mongoose';

const PartnerProfileSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    isDefault: { type: Boolean, default: false },

    // Raw text extracted from uploaded documents
    rawText: { type: String, default: '' },

    // Source file metadata
    sourceFiles: [
      {
        originalName: String,
        mimeType: String,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],

    // Structured profile built by OpenAI from the source docs (legacy)
    structuredProfile: {
      mission: { type: String },
      vision: { type: String },
      sectors: [String],
      geographies: [String],
      beneficiaries: { type: String },
      fundingNeedsMin: { type: Number },
      fundingNeedsMax: { type: Number },
      fundingNeedsNarrative: { type: String },
      currentFunders: [String],
      keyImpactStats: [String],
      strategicPriorities: [String],
      organisationType: { type: String },
      registeredCharity: { type: Boolean },
      charityNumber: { type: String },
      annualIncome: { type: Number },
      additionalContext: { type: String },
    },

    // Criteria selected for this partner, each with an individual weight.
    // Definitions live in the Criterion collection; only the ObjectId ref + weight
    // are stored here. The GET routes populate and flatten to { key, label, weight }.
    criteriaConfig: {
      type: [
        {
          criterion: { type: mongoose.Schema.Types.ObjectId, ref: 'Criterion', required: true },
          weight: { type: Number, required: true, min: 0, max: 100 },
          _id: false,
        },
      ],
      default: [],
    },

    // Markdown-canonical profile — editable by humans; used directly as LLM input
    profileMarkdown: { type: String, default: '' },

    profileBuiltAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model('PartnerProfile', PartnerProfileSchema);
