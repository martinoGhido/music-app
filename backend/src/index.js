import express from 'express';
import cookieParser from 'cookie-parser';
import { config } from './config.js';
import { initDb, pool } from './db.js';
import { authRouter } from './routes/auth.js';
import { tracksRouter } from './routes/tracks.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

app.get('/api/health', async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok' });
});
app.use('/api/auth', authRouter);
app.use('/api/tracks', tracksRouter);

app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint non trovato' }));

// Express 5 passa qui anche gli errori lanciati dalle funzioni async.
app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Errore interno del server' });
});

await initDb();
const server = app.listen(config.port, () => {
  console.log(`Backend in ascolto sulla porta ${config.port}`);
});

const shutdown = () => {
  server.close(() => pool.end().then(() => process.exit(0)));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
