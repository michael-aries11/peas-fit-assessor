import { Router } from 'express';
import fs from 'fs/promises';
import { upload } from '../middleware/upload.js';
import { extractTextFromFiles } from '../services/extractText.js';
import { assessFit } from '../services/openai.js';
import PartnerProfile from '../models/PartnerProfile.js';
import Assessment from '../models/Assessment.js';

const router = Router();

// POST /api/assess — run a funder fit assessment
// Accepts: multipart/form-data with optional funder files + pastedText + partnerId
router.post('/', upload.array('funderFiles', 10), async (req, res, next) => {
  const files = req.files || [];
  try {
    const { partnerId, pastedText, funderName } = req.body;

    // Resolve partner profile
    let partner;
    if (partnerId) {
      partner = await PartnerProfile.findById(partnerId);
    } else {
      partner = await PartnerProfile.findOne({ isDefault: true });
    }
    if (!partner) {
      return res.status(400).json({
        error: 'No partner profile found. Create and configure a partner profile in Settings first.',
      });
    }
    if (!partner.structuredProfile?.mission) {
      return res.status(400).json({
        error: 'Partner profile has not been built yet. Upload documents in Settings to generate it.',
      });
    }

    // Build funder text from uploaded files + pasted text
    let funderRawText = '';
    let sourceFiles = [];

    if (files.length > 0) {
      const { results, combined } = await extractTextFromFiles(files);
      funderRawText = combined;
      sourceFiles = results.map((r) => ({ originalName: r.originalName, mimeType: r.mimeType }));
    }

    if (pastedText && pastedText.trim()) {
      funderRawText = funderRawText
        ? `${funderRawText}\n\n--- Pasted Text ---\n${pastedText.trim()}`
        : pastedText.trim();
    }

    if (!funderRawText) {
      return res.status(400).json({
        error: 'Please upload funder files or paste funder text before assessing.',
      });
    }

    // Run AI assessment
    const { assessment, tokensUsed, model } = await assessFit(
      partner.structuredProfile,
      partner.criteriaWeights,
      funderRawText
    );

    // Persist to history
    const saved = await Assessment.create({
      partnerProfileId: partner._id,
      partnerName: partner.name,
      funderName: funderName || assessment.funderName || 'Unknown Funder',
      funderRawText,
      funderSourceFiles: sourceFiles,
      overallScore: assessment.overallScore,
      verdict: assessment.verdict,
      criteria: assessment.criteria.map((c) => ({
        key: c.key,
        name: c.name,
        weight: c.weight,
        score: c.score,
        weightedScore: c.weightedScore,
        rationale: c.rationale,
        funderEvidence: c.funderEvidence,
        partnerEvidence: c.partnerEvidence,
      })),
      keyFactors: assessment.keyFactors || [],
      gapsRisks: assessment.gapsRisks || [],
      assumptions: assessment.assumptions || [],
      nextStep: assessment.nextStep || '',
      modelUsed: model,
      tokensUsed,
    });

    // Clean up temp files
    await Promise.allSettled(files.map((f) => fs.unlink(f.path)));

    res.json({ assessment: saved });
  } catch (err) {
    await Promise.allSettled(files.map((f) => fs.unlink(f.path)));
    next(err);
  }
});

// GET /api/assess — list past assessments (summary)
router.get('/', async (req, res, next) => {
  try {
    const { partnerId } = req.query;
    const filter = partnerId ? { partnerProfileId: partnerId } : {};
    const assessments = await Assessment.find(
      filter,
      'partnerName funderName overallScore verdict createdAt modelUsed'
    ).sort({ createdAt: -1 }).limit(50);
    res.json(assessments);
  } catch (err) {
    next(err);
  }
});

// GET /api/assess/:id — full assessment detail
router.get('/:id', async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ error: 'Assessment not found' });
    res.json(assessment);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/assess/:id
router.delete('/:id', async (req, res, next) => {
  try {
    await Assessment.findByIdAndDelete(req.params.id);
    res.json({ message: 'Assessment deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
