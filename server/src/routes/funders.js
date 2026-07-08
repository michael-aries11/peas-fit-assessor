import { Router } from 'express';
import fs from 'fs/promises';
import { upload } from '../middleware/upload.js';
import { extractTextFromFiles } from '../services/extractText.js';
import { buildFunderProfile } from '../services/openai.js';
import FunderProfile from '../models/FunderProfile.js';

const router = Router();

// GET /api/funders — list all funder profiles (summary)
router.get('/', async (_req, res, next) => {
  try {
    const funders = await FunderProfile.find(
      {},
      'name profileBuiltAt sourceFiles sourceUrls createdAt updatedAt'
    ).sort({ updatedAt: -1 });
    res.json(funders);
  } catch (err) {
    next(err);
  }
});

// GET /api/funders/:id — full funder profile
router.get('/:id', async (req, res, next) => {
  try {
    const funder = await FunderProfile.findById(req.params.id);
    if (!funder) return res.status(404).json({ error: 'Funder profile not found' });
    res.json(funder);
  } catch (err) {
    next(err);
  }
});

// POST /api/funders — create a new funder (name only)
router.post('/', async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Funder name is required' });
    const funder = await FunderProfile.create({ name });
    res.status(201).json(funder);
  } catch (err) {
    next(err);
  }
});

// POST /api/funders/:id/docs — ingest docs + optional pasted text, build Markdown profile
router.post('/:id/docs', upload.array('files', 10), async (req, res, next) => {
  const files = req.files || [];
  try {
    const funder = await FunderProfile.findById(req.params.id);
    if (!funder) return res.status(404).json({ error: 'Funder profile not found' });

    const { pastedText, sourceUrl } = req.body;

    if (files.length === 0 && !pastedText?.trim()) {
      return res.status(400).json({ error: 'Provide at least one file or some pasted text.' });
    }

    let combined = '';
    const newSourceFiles = [];

    if (files.length > 0) {
      const { results, combined: fileCombined } = await extractTextFromFiles(files);
      combined = fileCombined;
      newSourceFiles.push(
        ...results.map((r) => ({ originalName: r.originalName, mimeType: r.mimeType }))
      );
    }

    if (pastedText?.trim()) {
      combined = combined
        ? `${combined}\n\n--- Pasted / Scraped Text ---\n${pastedText.trim()}`
        : pastedText.trim();
    }

    const newRawText = funder.rawText ? `${funder.rawText}\n\n${combined}` : combined;

    const { markdown, tokensUsed, model } = await buildFunderProfile(funder.name, newRawText);

    funder.rawText = newRawText;
    funder.sourceFiles.push(...newSourceFiles);
    if (sourceUrl?.trim()) {
      funder.sourceUrls.addToSet(sourceUrl.trim());
    }
    funder.profileMarkdown = markdown;
    funder.profileBuiltAt = new Date();
    await funder.save();

    await Promise.allSettled(files.map((f) => fs.unlink(f.path)));

    res.json({ message: 'Funder profile built successfully', funder, tokensUsed, model });
  } catch (err) {
    await Promise.allSettled(files.map((f) => fs.unlink(f.path)));
    next(err);
  }
});

// PATCH /api/funders/:id — update name or profileMarkdown
router.patch('/:id', async (req, res, next) => {
  try {
    const { name, profileMarkdown } = req.body;
    const funder = await FunderProfile.findById(req.params.id);
    if (!funder) return res.status(404).json({ error: 'Funder profile not found' });

    if (name !== undefined) funder.name = name;
    if (profileMarkdown !== undefined) funder.profileMarkdown = profileMarkdown;

    await funder.save();
    res.json(funder);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/funders/:id/docs — clear all source material and reset profile
router.delete('/:id/docs', async (req, res, next) => {
  try {
    const funder = await FunderProfile.findById(req.params.id);
    if (!funder) return res.status(404).json({ error: 'Funder profile not found' });
    funder.rawText = '';
    funder.sourceFiles = [];
    funder.sourceUrls = [];
    funder.profileMarkdown = '';
    funder.profileBuiltAt = undefined;
    await funder.save();
    res.json({ message: 'Funder sources cleared.' });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/funders/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const funder = await FunderProfile.findByIdAndDelete(req.params.id);
    if (!funder) return res.status(404).json({ error: 'Funder profile not found' });
    res.json({ message: 'Funder profile deleted' });
  } catch (err) {
    next(err);
  }
});

export default router;
