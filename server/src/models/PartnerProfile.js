import mongoose from 'mongoose';

const CriterionWeightSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    weight: { type: Number, required: true, min: 0, max: 100 },
    description: { type: String },
  },
  { _id: false }
);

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

    // Structured profile built by OpenAI from the source docs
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

    // Configurable scoring weights — must sum to ~100
    criteriaWeights: {
      type: [CriterionWeightSchema],
      default: [
        {
          key: 'thematic_alignment',
          label: 'Funding objectives / thematic alignment',
          weight: 25,
          description: 'How closely the funder\'s stated themes match the partner\'s work',
        },
        {
          key: 'org_type_fit',
          label: 'Organisation-type fit',
          weight: 20,
          description: 'Does the funder explicitly support non-profits / charities in sub-Saharan Africa?',
        },
        {
          key: 'funding_level',
          label: 'Funding level fit',
          weight: 15,
          description: 'Does the funder\'s typical grant size match the partner\'s needs?',
        },
        {
          key: 'geographic_focus',
          label: 'Geographic focus',
          weight: 15,
          description: 'Does the funder\'s geographic scope include the partner\'s operating countries?',
        },
        {
          key: 'mission_correlation',
          label: 'Mission / vision correlation',
          weight: 15,
          description: 'Depth of alignment between mission statements and strategic priorities',
        },
        {
          key: 'eligibility',
          label: 'Eligibility & exclusions',
          weight: 10,
          description: 'No explicit exclusions that would disqualify the partner',
        },
      ],
    },

    profileBuiltAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model('PartnerProfile', PartnerProfileSchema);
