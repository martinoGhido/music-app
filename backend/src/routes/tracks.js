import { Router } from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseFile } from 'music-metadata';
import { pool } from '../db.js';
import { config } from '../config.js';
import { requireAuth } from '../auth.js';

export const tracksRouter = Router();
tracksRouter.use(requireAuth);

fs.mkdirSync(config.uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: config.uploadDir,
    // Nome casuale: il nome originale non tocca mai il filesystem.
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}.mp3`),
  }),
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const isMp3 = file.originalname.toLowerCase().endsWith('.mp3');
    cb(null, isMp3);
  },
});

// Controlla i primi byte: un mp3 inizia con un tag ID3 o con un frame MPEG.
async function looksLikeMp3(filePath) {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const buf = Buffer.alloc(3);
    await handle.read(buf, 0, 3, 0);
    const id3 = buf.toString('latin1') === 'ID3';
    const frameSync = buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
    return id3 || frameSync;
  } finally {
    await handle.close();
  }
}

const clean = (value, max) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().slice(0, max);
  return trimmed || null;
};

const publicTrack = (row) => ({
  id: row.id,
  title: row.title,
  artist: row.artist,
  durationSec: row.duration_sec,
  sizeBytes: Number(row.size_bytes),
  createdAt: row.created_at,
});

tracksRouter.get('/', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM tracks WHERE user_id = $1 ORDER BY created_at DESC',
    [req.user.id],
  );
  res.json(rows.map(publicTrack));
});

tracksRouter.post('/', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: `File troppo grande (max ${config.maxUploadMb} MB)` });
    }
    if (err) return next(err);
    next();
  });
}, async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Carica un file .mp3' });

  const filePath = req.file.path;
  try {
    if (!(await looksLikeMp3(filePath))) {
      await fs.promises.unlink(filePath);
      return res.status(400).json({ error: 'Il file non sembra un mp3 valido' });
    }

    let meta = {};
    try {
      const parsed = await parseFile(filePath, { duration: true });
      meta = {
        title: parsed.common.title,
        artist: parsed.common.artist,
        duration: parsed.format.duration,
      };
    } catch {
      // Metadati illeggibili: si usano il nome del file e i campi del form.
    }

    const fallbackTitle = path.parse(req.file.originalname).name;
    const title = clean(req.body.title, 200) ?? clean(meta.title, 200) ?? clean(fallbackTitle, 200) ?? 'Senza titolo';
    const artist = clean(req.body.artist, 200) ?? clean(meta.artist, 200);
    const duration = meta.duration ? Math.round(meta.duration) : null;

    const { rows } = await pool.query(
      `INSERT INTO tracks (user_id, title, artist, duration_sec, file_name, size_bytes)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.user.id, title, artist, duration, req.file.filename, req.file.size],
    );
    res.status(201).json(publicTrack(rows[0]));
  } catch (err) {
    await fs.promises.unlink(filePath).catch(() => {});
    throw err;
  }
});

async function findOwnTrack(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return null;
  const { rows } = await pool.query('SELECT * FROM tracks WHERE id = $1 AND user_id = $2', [
    id,
    req.user.id,
  ]);
  return rows[0] ?? null;
}

// res.sendFile gestisce gli header Range, così il player può saltare
// avanti e indietro nel brano senza scaricarlo tutto.
tracksRouter.get('/:id/stream', async (req, res) => {
  const track = await findOwnTrack(req);
  if (!track) return res.status(404).json({ error: 'Brano non trovato' });
  res.type('audio/mpeg');
  res.sendFile(track.file_name, { root: config.uploadDir, maxAge: 0 });
});

tracksRouter.delete('/:id', async (req, res) => {
  const track = await findOwnTrack(req);
  if (!track) return res.status(404).json({ error: 'Brano non trovato' });
  await pool.query('DELETE FROM tracks WHERE id = $1', [track.id]);
  await fs.promises.unlink(path.join(config.uploadDir, track.file_name)).catch(() => {});
  res.status(204).end();
});
