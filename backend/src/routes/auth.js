import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { setAuthCookie, clearAuthCookie, requireAuth } from '../auth.js';

export const authRouter = Router();

const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,50}$/;

function readCredentials(body) {
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  return { username, password };
}

authRouter.post('/register', async (req, res) => {
  const { username, password } = readCredentials(req.body);
  if (!USERNAME_RE.test(username)) {
    return res
      .status(400)
      .json({ error: 'Username di 3-50 caratteri: lettere, numeri, punto, trattino o underscore' });
  }
  if (password.length < 8 || password.length > 72) {
    return res.status(400).json({ error: 'La password deve avere tra 8 e 72 caratteri' });
  }

  const hash = await bcrypt.hash(password, 12);
  try {
    const { rows } = await pool.query(
      'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username',
      [username, hash],
    );
    setAuthCookie(res, rows[0]);
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'Username già in uso' });
    throw err;
  }
});

authRouter.post('/login', async (req, res) => {
  const { username, password } = readCredentials(req.body);
  const { rows } = await pool.query(
    'SELECT id, username, password_hash FROM users WHERE username = $1',
    [username],
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Username o password errati' });
  }
  setAuthCookie(res, user);
  res.json({ id: user.id, username: user.username });
});

authRouter.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json(req.user);
});
