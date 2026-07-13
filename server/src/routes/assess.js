import { Router } from 'express';
import fs from 'fs/promises';
import { upload } from '../middleware/upload.js';
import { extractTextFromFiles } from '../services/extractText.js';
import { assessFit, draftProposal } from '../services/openai.js';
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

/**
 * Resolve the default alignment sources for a proposal:
 *   - partnerMarkdown: the applicant (grantee) profile — source of truth for org facts
 *   - funderText:      the funder's priorities/profile — source of truth for funder wants
 * Returns { partnerMarkdown, funderText } (either may be null/empty).
 */
async function resolveDefaultSources(assessment) {
  const partner = await PartnerProfile.findById(assessment.partnerProfileId);
  const partnerMarkdown =
    partner?.profileMarkdown?.trim() ||
    (partner?.structuredProfile?.mission
      ? JSON.stringify(partner.structuredProfile, null, 2)
      : '');

  let funderText = assessment.funderRawText || '';
  if (assessment.funderProfileId) {
    const funder = await FunderProfile.findById(assessment.funderProfileId);
    if (funder) funderText = funder.profileMarkdown?.trim() || funder.rawText || funderText;
  }

  return { partnerMarkdown, funderText };
}

// GET /api/assess/:id/proposal-sources — the editable alignment sources for a proposal.
// Returns any previously-saved (edited) sources, else the resolved defaults, plus the
// assessment's alignment signals so the fundraiser can see what the case is built on.
router.get('/:id/proposal-sources', async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ error: 'Assessment not found' });

    const defaults = await resolveDefaultSources(assessment);
    res.json({
      partnerSource: assessment.proposal?.partnerSource ?? defaults.partnerMarkdown,
      funderSource: assessment.proposal?.funderSource ?? defaults.funderText,
      funderName: assessment.funderName,
      keyFactors: assessment.keyFactors || [],
      criteria: (assessment.criteria || []).map((c) => ({
        name: c.name,
        score: c.score,
        funderEvidence: c.funderEvidence,
        partnerEvidence: c.partnerEvidence,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/assess/:id/proposal — draft a tailored grant proposal for an aligned funder.
// Optional body { partnerSource, funderSource } lets the fundraiser edit the alignment
// sources the draft is grounded in before generating.
router.post('/:id/proposal', async (req, res, next) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ error: 'Assessment not found' });

    // Guard: proposals are only offered when the funder is a strong fit.
    if (assessment.verdict !== 'Aligned') {
      return res.status(400).json({
        error: 'Proposals can only be drafted for funders assessed as "Aligned".',
      });
    }

    const defaults = await resolveDefaultSources(assessment);

    // Prefer edited sources from the request; fall back to any saved edits, then defaults.
    const { partnerSource, funderSource } = req.body || {};
    const partnerMarkdown =
      (typeof partnerSource === 'string' && partnerSource.trim()) ||
      assessment.proposal?.partnerSource ||
      defaults.partnerMarkdown;
    const funderText =
      (typeof funderSource === 'string' && funderSource.trim()) ||
      assessment.proposal?.funderSource ||
      defaults.funderText;

    if (!partnerMarkdown) {
      return res.status(400).json({
        error: 'No applicant profile is available for this assessment. Rebuild it in Settings or paste it into the applicant source field.',
      });
    }

    const { markdown, tokensUsed, model } = await draftProposal(
      partnerMarkdown,
      assessment.funderName,
      funderText,
      assessment.toObject(),
    );

    assessment.proposal = {
      markdown,
      partnerSource: partnerMarkdown,
      funderSource: funderText,
      generatedAt: new Date(),
      modelUsed: model,
      tokensUsed,
    };
    await assessment.save();

    res.json({ assessment });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/assess/:id/proposal — save human edits to the drafted proposal and/or its sources
router.patch('/:id/proposal', async (req, res, next) => {
  try {
    const { markdown, partnerSource, funderSource } = req.body || {};
    if (
      typeof markdown !== 'string' &&
      typeof partnerSource !== 'string' &&
      typeof funderSource !== 'string'
    ) {
      return res.status(400).json({ error: 'Provide markdown, partnerSource, or funderSource to update.' });
    }
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) return res.status(404).json({ error: 'Assessment not found' });
    if (!assessment.proposal?.generatedAt) {
      return res.status(400).json({ error: 'No proposal has been drafted for this assessment yet.' });
    }

    if (typeof markdown === 'string') assessment.proposal.markdown = markdown;
    if (typeof partnerSource === 'string') assessment.proposal.partnerSource = partnerSource;
    if (typeof funderSource === 'string') assessment.proposal.funderSource = funderSource;
    await assessment.save();
    res.json({ assessment });
  } catch (err) {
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
