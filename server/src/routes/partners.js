import { Router } from 'express';
import fs from 'fs/promises';
import { upload } from '../middleware/upload.js';
import { extractTextFromFiles } from '../services/extractText.js';
import { buildProfile } from '../services/openai.js';
import PartnerProfile from '../models/PartnerProfile.js';

const router = Router();

// GET /api/partners — list all partner profiles (summary)
router.get('/', async (_req, res, next) => {
  try {
    const profiles = await PartnerProfile.find(
      {},
      'name isDefault profileBuiltAt createdAt updatedAt structuredProfile.mission sourceFiles'
    ).sort({ isDefault: -1, updatedAt: -1 });
    res.json(profiles);
  } catch (err) {
    next(err);
  }
});

// GET /api/partners/:id — full profile
router.get('/:id', async (req, res, next) => {
  try {
    const profile = await PartnerProfile.findById(req.params.id);
    if (!profile) return res.status(404).json({ error: 'Partner profile not found' });
    res.json(profile);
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

    // Extract text from all uploaded files
    const { results, combined } = await extractTextFromFiles(files);

    // Append to existing raw text (so you can upload docs in batches)
    const newRawText = partner.rawText
      ? `${partner.rawText}\n\n${combined}`
      : combined;

    // Track source files
    const newSourceFiles = results.map((r) => ({
      originalName: r.originalName,
      mimeType: r.mimeType,
      uploadedAt: new Date(),
    }));

    // Build structured profile using OpenAI
    const { profile: structuredProfile, tokensUsed, model } = await buildProfile(
      partner.name,
      newRawText
    );

    // Persist
    partner.rawText = newRawText;
    partner.sourceFiles.push(...newSourceFiles);
    partner.structuredProfile = structuredProfile;
    partner.profileBuiltAt = new Date();
    await partner.save();

    // Clean up temp uploads
    await Promise.allSettled(files.map((f) => fs.unlink(f.path)));

    res.json({
      message: 'Profile built successfully',
      partner,
      tokensUsed,
      model,
    });
  } catch (err) {
    // Clean up on error
    await Promise.allSettled(files.map((f) => fs.unlink(f.path)));
    next(err);
  }
});

// PATCH /api/partners/:id — update name, isDefault, or criteriaWeights
router.patch('/:id', async (req, res, next) => {
  try {
    const { name, isDefault, criteriaWeights } = req.body;

    const partner = await PartnerProfile.findById(req.params.id);
    if (!partner) return res.status(404).json({ error: 'Partner profile not found' });

    if (name !== undefined) partner.name = name;

    if (isDefault !== undefined) {
      if (isDefault) {
        await PartnerProfile.updateMany({ _id: { $ne: partner._id } }, { $set: { isDefault: false } });
      }
      partner.isDefault = isDefault;
    }

    if (criteriaWeights !== undefined) {
      // Validate weights sum to ~100 (allow ±5)
      const total = criteriaWeights.reduce((s, c) => s + (c.weight || 0), 0);
      if (Math.abs(total - 100) > 5) {
        return res.status(400).json({ error: `Criteria weights must sum to 100 (got ${total})` });
      }
      partner.criteriaWeights = criteriaWeights;
    }

    await partner.save();
    res.json(partner);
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

// DELETE /api/partners/:id/docs — clear all documents, reset raw text and structured profile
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
