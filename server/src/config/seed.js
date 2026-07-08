import Criterion from '../models/Criterion.js';
import PartnerProfile from '../models/PartnerProfile.js';
import { DEFAULT_CRITERIA } from './defaultCriteria.js';

/**
 * 1. Upsert each DEFAULT_CRITERIA entry into the Criterion collection (by key).
 * 2. For every PartnerProfile with an empty criteriaConfig, backfill it with
 *    refs to the default criteria at their default weights.
 *
 * Idempotent — safe to run on every server startup.
 */
export async function seedDefaultCriteria() {
  // ── Step 1: Ensure all default criteria exist in the Criterion collection ──
  const criterionDocs = await Promise.all(
    DEFAULT_CRITERIA.map((c, i) =>
      Criterion.findOneAndUpdate(
        { key: c.key },
        {
          $setOnInsert: {
            key: c.key,
            label: c.label,
            description: c.description || '',
            isActive: true,
            order: i,
          },
        },
        { upsert: true, new: true }
      )
    )
  );

  const insertedCount = criterionDocs.filter(Boolean).length;
  console.log(`[seed] Criterion collection: ${insertedCount} default criteria ensured.`);

  // Build a lookup map: key → { _id, defaultWeight }
  const keyToDoc = {};
  criterionDocs.forEach((doc, i) => {
    if (doc) keyToDoc[DEFAULT_CRITERIA[i].key] = { _id: doc._id, weight: DEFAULT_CRITERIA[i].weight };
  });

  // ── Step 2: Backfill partners that have no criteriaConfig entries ──────────
  const partners = await PartnerProfile.find({
    $or: [{ criteriaConfig: { $exists: false } }, { criteriaConfig: { $size: 0 } }],
  });

  if (partners.length === 0) {
    console.log('[seed] All partner profiles already have criteriaConfig — nothing to backfill.');
    return;
  }

  const defaultConfig = DEFAULT_CRITERIA
    .filter((c) => keyToDoc[c.key])
    .map((c) => ({ criterion: keyToDoc[c.key]._id, weight: keyToDoc[c.key].weight }));

  await Promise.all(
    partners.map((p) => {
      p.criteriaConfig = defaultConfig;
      return p.save();
    })
  );

  console.log(`[seed] Backfilled criteriaConfig into ${partners.length} partner profile(s).`);
}
