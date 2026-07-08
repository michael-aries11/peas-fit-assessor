import mongoose from 'mongoose';

const CriterionResultSchema = new mongoose.Schema(
  {
    key: String,
    name: String,
    weight: Number,
    score: Number,
    weightedScore: Number,
    rationale: String,
    funderEvidence: String,
    partnerEvidence: String,
  },
  { _id: false }
);

const AssessmentSchema = new mongoose.Schema(
  {
    partnerProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PartnerProfile',
      required: true,
    },
    partnerName: { type: String },

    funderName: { type: String, default: 'Unknown Funder' },
    funderProfileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FunderProfile',
      default: null,
    },
    funderRawText: { type: String },
    funderSourceFiles: [
      {
        originalName: String,
        mimeType: String,
      },
    ],

    // Top-level verdict
    overallScore: { type: Number, required: true },
    verdict: {
      type: String,
      enum: ['Aligned', 'Partially Aligned', 'Not Aligned'],
      required: true,
    },

    // Detailed breakdown
    criteria: [CriterionResultSchema],
    keyFactors: [String],
    gapsRisks: [String],
    assumptions: [String],
    nextStep: { type: String },

    modelUsed: { type: String },
    tokensUsed: { type: Number },
  },
  { timestamps: true }
);

export default mongoose.model('Assessment', AssessmentSchema);
