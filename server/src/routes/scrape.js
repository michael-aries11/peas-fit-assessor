import { Router } from 'express';
import { scrapeUrl } from '../services/scraper.js';

const router = Router();

// POST /api/scrape — fetch and extract text from a public URL
router.post('/', async (req, res, next) => {
  try {
    const { url } = req.body;
    if (!url || !url.trim()) {
      return res.status(400).json({ error: 'A URL is required.' });
    }
    const { text, charCount } = await scrapeUrl(url.trim());
    res.json({ url: url.trim(), text, charCount });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    next(err);
  }
});

export default router;
