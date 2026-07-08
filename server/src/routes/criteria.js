import { Router } from 'express';
import Criterion from '../models/Criterion.js';
import PartnerProfile from '../models/PartnerProfile.js';

const router = Router();

// GET /api/criteria — list all criteria, active ones first, sorted by order
router.get('/', async (_req, res, next) => {
  try {
    const criteria = await Criterion.find({}).sort({ isActive: -1, order: 1, createdAt: 1 });
    res.json(criteria);
  } catch (err) {
    next(err);
  }
});

// POST /api/criteria — create a new criterion
router.post('/', async (req, res, next) => {
  try {
    const { key, label, description, order } = req.body;
    if (!key || !label) {
      return res.status(400).json({ error: 'key and label are required' });
    }
    const criterion = await Criterion.create({ key, label, description, order });
    res.status(201).json(criterion);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: `A criterion with key "${req.body.key}" already exists.` });
    }
    next(err);
  }
});

// PATCH /api/criteria/:id — update label, description, order, or isActive
router.patch('/:id', async (req, res, next) => {
  try {
    const { label, description, order, isActive } = req.body;
    const criterion = await Criterion.findById(req.params.id);
    if (!criterion) return res.status(404).json({ error: 'Criterion not found' });

    if (label !== undefined) criterion.label = label;
    if (description !== undefined) criterion.description = description;
    if (order !== undefined) criterion.order = order;
    if (isActive !== undefined) criterion.isActive = isActive;

    await criterion.save();
    res.json(criterion);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/criteria/:id — hard delete and remove refs from all partners
router.delete('/:id', async (req, res, next) => {
  try {
    const criterion = await Criterion.findByIdAndDelete(req.params.id);
    if (!criterion) return res.status(404).json({ error: 'Criterion not found' });

    // Remove this criterion from every partner's criteriaConfig
    await PartnerProfile.updateMany(
      { 'criteriaConfig.criterion': criterion._id },
      { $pull: { criteriaConfig: { criterion: criterion._id } } }
    );

    res.json({ message: 'Criterion deleted and removed from all partners.' });
  } catch (err) {
    next(err);
  }
});

export default router;
