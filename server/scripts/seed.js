/**
 * Standalone seed script — run manually to backfill default criteria on production:
 *
 *   MONGODB_URI=<your-uri> node scripts/seed.js
 *
 * Or via npm:
 *
 *   npm run seed
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { seedDefaultCriteria } from '../src/config/seed.js';

await connectDB();
await seedDefaultCriteria();
await mongoose.disconnect();
console.log('[seed] Done.');
