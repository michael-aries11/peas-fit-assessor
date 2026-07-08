import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB } from './config/db.js';
import { seedDefaultCriteria } from './config/seed.js';
import partnersRouter from './routes/partners.js';
import assessRouter from './routes/assess.js';
import scrapeRouter from './routes/scrape.js';
import fundersRouter from './routes/funders.js';
import criteriaRouter from './routes/criteria.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 5000;

const app = express();

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

app.use('/api/partners', partnersRouter);
app.use('/api/assess', assessRouter);
app.use('/api/scrape', scrapeRouter);
app.use('/api/funders', fundersRouter);
app.use('/api/criteria', criteriaRouter);

app.get('/api/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));

// Serve compiled React client in production
const publicDir = path.join(__dirname, '../public');
app.use(express.static(publicDir));
app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

connectDB()
  .then(async () => {
    await seedDefaultCriteria();
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
