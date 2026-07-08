import { Router } from 'express';
import fs from 'fs/promises';
import { upload } from '../middleware/upload.js';
import { extractTextFromFiles } from '../services/extractText.js';
import { buildProfile } from '../services/openai.js';
import PartnerProfile from '../models/PartnerProfile.js';

const router = Router();

/**
 * Populate criteriaConfig and flatten to the shape the client + LLM expect:
 *   [{ key, label, description, weight }]
 * Filters out any stale refs whose Criterion document was deleted.
 */
function flattenCriteria(partner) {
  return (partner.criteriaConfig || [])
    .filter((c) => c.criterion)
    .map((c) => ({
      criterionId: c.criterion._id,
      key: c.criterion.key,
      label: c.criterion.label,
      description: c.criterion.description || '',
      weight: c.weight,
    }));
}

// GET /api/partners — list all partner profiles (summary)
router.get('/', async (_req, res, next) => {
  try {
    const profiles = await PartnerProfile.find(
      {},
      'name isDefault profileBuiltAt profileMarkdown createdAt updatedAt structuredProfile.mission sourceFiles criteriaConfig'
    )
      .populate('criteriaConfig.criterion')
      .sort({ isDefault: -1, updatedAt: -1 });

    const result = profiles.map((p) => {
      const obj = p.toObject();
      obj.criteriaWeights = flattenCriteria(p);
      return obj;
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/partners/:id — full profile
router.get('/:id', async (req, res, next) => {
  try {
    const profile = await PartnerProfile.findById(req.params.id).populate(
      'criteriaConfig.criterion'
    );
    if (!profile) return res.status(404).json({ error: 'Partner profile not found' });

    const obj = profile.toObject();
    obj.criteriaWeights = flattenCriteria(profile);
    res.json(obj);
  } catch (err) {
    next(err);
  }
});

// POST /api/partners — create a new partner (name only, no docs yet)
router.post('/', async (req, res, next) => {
  try {
    const { name, isDefault } = req.body;
    if (!name) return res.status(400).json({ error: 'Partner name is required' });

    if (isDefault) {
      await PartnerProfile.updateMany({}, { $set: { isDefault: false } });
    }

    const profile = await PartnerProfile.create({ name, isDefault: !!isDefault });
    res.status(201).json(profile);
  } catch (err) {
    next(err);
  }
});

// POST /api/partners/:id/docs — upload documents, extract text, build AI profile
router.post('/:id/docs', upload.array('files', 10), async (req, res, next) => {
  const files = req.files || [];
  try {
    const partner = await PartnerProfile.findById(req.params.id);
    if (!partner) return res.status(404).json({ error: 'Partner profile not found' });

    if (files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const { results, combined } = await extractTextFromFiles(files);

    const newRawText = partner.rawText
      ? `${partner.rawText}\n\n${combined}`
      : combined;

    const newSourceFiles = results.map((r) => ({
      originalName: r.originalName,
      mimeType: r.mimeType,
      uploadedAt: new Date(),
    }));

    const { markdown, tokensUsed, model } = await buildProfile(partner.name, newRawText);

    partner.rawText = newRawText;
    partner.sourceFiles.push(...newSourceFiles);
    partner.profileMarkdown = markdown;
    partner.profileBuiltAt = new Date();
    await partner.save();

    await Promise.allSettled(files.map((f) => fs.unlink(f.path)));

    const populated = await PartnerProfile.findById(partner._id).populate(
      'criteriaConfig.criterion'
    );
    const obj = populated.toObject();
    obj.criteriaWeights = flattenCriteria(populated);

    res.json({ message: 'Profile built successfully', partner: obj, tokensUsed, model });
  } catch (err) {
    await Promise.allSettled(files.map((f) => fs.unlink(f.path)));
    next(err);
  }
});

// PATCH /api/partners/:id — update name, isDefault, criteriaConfig, or profileMarkdown
router.patch('/:id', async (req, res, next) => {
  try {
    const { name, isDefault, criteriaConfig, profileMarkdown } = req.body;

    const partner = await PartnerProfile.findById(req.params.id);
    if (!partner) return res.status(404).json({ error: 'Partner profile not found' });

    if (name !== undefined) partner.name = name;

    if (isDefault !== undefined) {
      if (isDefault) {
        await PartnerProfile.updateMany({ _id: { $ne: partner._id } }, { $set: { isDefault: false } });
      }
      partner.isDefault = isDefault;
    }

    if (profileMarkdown !== undefined) {
      partner.profileMarkdown = profileMarkdown;
    }

    // criteriaConfig: [{ criterionId, weight }]
    if (criteriaConfig !== undefined) {
      const total = criteriaConfig.reduce((s, c) => s + (Number(c.weight) || 0), 0);
      if (criteriaConfig.length > 0 && Math.abs(total - 100) > 5) {
        return res.status(400).json({
          error: `Criteria weights must sum to 100 (got ${total})`,
        });
      }
      partner.criteriaConfig = criteriaConfig.map((c) => ({
        criterion: c.criterionId,
        weight: Number(c.weight),
      }));
    }

    await partner.save();

    const populated = await PartnerProfile.findById(partner._id).populate(
      'criteriaConfig.criterion'
    );
    const obj = populated.toObject();
    obj.criteriaWeights = flattenCriteria(populated);
    res.json(obj);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/partners/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const partner = await PartnerProfile.findByIdAndDelete(req.params.id);
    if (!partner) return res.status(404).json({ error: 'Partner profile not found' });
    res.json({ message: 'Partner profile deleted' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/partners/:id/docs — clear all documents, reset raw text and profile
router.delete('/:id/docs', async (req, res, next) => {
  try {
    const partner = await PartnerProfile.findById(req.params.id);
    if (!partner) return res.status(404).json({ error: 'Partner profile not found' });

    partner.rawText = '';
    partner.sourceFiles = [];
    partner.structuredProfile = {};
    partner.profileBuiltAt = undefined;
    await partner.save();

    res.json({ message: 'Documents cleared. Upload new documents to rebuild the profile.' });
  } catch (err) {
    next(err);
  }
});

export default router;
