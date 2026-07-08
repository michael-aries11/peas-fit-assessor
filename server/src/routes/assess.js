import { Router } from 'express';
import fs from 'fs/promises';
import { upload } from '../middleware/upload.js';
import { extractTextFromFiles } from '../services/extractText.js';
import { assessFit } from '../services/openai.js';
import PartnerProfile from '../models/PartnerProfile.js';
import FunderProfile from '../models/FunderProfile.js';
import Assessment from '../models/Assessment.js';

const router = Router();

// POST /api/assess — run a funder fit assessment
// Accepts multipart/form-data:
//   partnerId     — ObjectId of the partner profile
//   funderProfileId — ObjectId of a saved funder profile (optional)
//   funderFiles   — file uploads (for one-off funder input)
//   pastedText    — pasted/scraped text (for one-off funder input)
//   funderName    — display name override
router.post('/', upload.array('funderFiles', 10), async (req, res, next) => {
  const files = req.files || [];
  try {
    const { partnerId, pastedText, funderName, funderProfileId } = req.body;

    // ── Parse per-assessment criteria override ───────────────────────────────
    let criteriaOverride = null;
    if (req.body.criteriaOverride) {
      try {
        const parsed = JSON.parse(req.body.criteriaOverride);
        if (
          Array.isArray(parsed) &&
          parsed.length > 0 &&
          parsed.every((c) => c.key && c.label && typeof c.weight === 'number')
        ) {
          const total = parsed.reduce((s, c) => s + c.weight, 0);
          if (Math.abs(total - 100) <= 15) {
            criteriaOverride = parsed;
          }
        }
      } catch {
        // Malformed JSON — ignore and fall back to partner defaults
      }
    }

    // ── Resolve partner profile ──────────────────────────────────────────────
    let partner;
    if (partnerId) {
      partner = await PartnerProfile.findById(partnerId).populate('criteriaConfig.criterion');
    } else {
      partner = await PartnerProfile.findOne({ isDefault: true }).populate('criteriaConfig.criterion');
    }
    if (!partner) {
      return res.status(400).json({
        error: 'No partner profile found. Create and configure a partner profile in Settings first.',
      });
    }

    // Flatten criteriaConfig refs to { key, label, weight } for the prompt
    const partnerCriteria = (partner.criteriaConfig || [])
      .filter((c) => c.criterion)
      .map((c) => ({
        key: c.criterion.key,
        label: c.criterion.label,
        weight: c.weight,
      }));

    // Prefer Markdown profile; fall back to stringified structuredProfile for legacy records
    const partnerMarkdown =
      partner.profileMarkdown?.trim() ||
      (partner.structuredProfile?.mission
        ? JSON.stringify(partner.structuredProfile, null, 2)
        : null);

    if (!partnerMarkdown) {
      return res.status(400).json({
        error: 'Partner profile has not been built yet. Upload documents in Settings to generate it.',
      });
    }

    // ── Resolve funder text ──────────────────────────────────────────────────
    let funderRawText = '';
    let sourceFiles = [];
    let resolvedFunderName = funderName || '';
    let resolvedFunderProfileId = null;

    if (funderProfileId) {
      // Saved funder profile path
      const savedFunder = await FunderProfile.findById(funderProfileId);
      if (!savedFunder) {
        return res.status(400).json({ error: 'Saved funder profile not found.' });
      }
      funderRawText = savedFunder.profileMarkdown?.trim() || savedFunder.rawText || '';
      resolvedFunderName = funderName || savedFunder.name;
      resolvedFunderProfileId = savedFunder._id;
    } else {
      // One-off path: files + pasted text
      if (files.length > 0) {
        const { results, combined } = await extractTextFromFiles(files);
        funderRawText = combined;
        sourceFiles = results.map((r) => ({ originalName: r.originalName, mimeType: r.mimeType }));
      }

      if (pastedText?.trim()) {
        funderRawText = funderRawText
          ? `${funderRawText}\n\n--- Pasted Text ---\n${pastedText.trim()}`
          : pastedText.trim();
      }

      if (!funderRawText) {
        return res.status(400).json({
          error: 'Please select a saved funder profile, upload funder files, or paste funder text before assessing.',
        });
      }
    }

    // ── Run AI assessment ────────────────────────────────────────────────────
    const effectiveCriteria = criteriaOverride || partnerCriteria;
    const { assessment, tokensUsed, model } = await assessFit(
      partnerMarkdown,
      effectiveCriteria,
      funderRawText
    );

    // ── Persist to history ───────────────────────────────────────────────────
    const saved = await Assessment.create({
      partnerProfileId: partner._id,
      partnerName: partner.name,
      funderName: resolvedFunderName || assessment.funderName || 'Unknown Funder',
      funderProfileId: resolvedFunderProfileId,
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
      'partnerName funderName funderProfileId overallScore verdict createdAt modelUsed'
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
