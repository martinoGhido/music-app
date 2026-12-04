import jwt from 'jsonwebtoken';
import { config } from './config.js';

export const COOKIE_NAME = 'music_token';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function setAuthCookie(res, user) {
  const token = jwt.sign({ sub: user.id, username: user.username }, config.jwtSecret, {
    expiresIn: '7d',
  });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.secureCookies,
    maxAge: MAX_AGE_MS,
    path: '/',
  });
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

// Il token sta in un cookie httpOnly: così anche il tag <audio> lo invia
// quando chiede lo stream, senza esporre il token a JavaScript.
export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: 'Non autenticato' });
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: Number(payload.sub), username: payload.username };
    next();
  } catch {
    clearAuthCookie(res);
    res.status(401).json({ error: 'Sessione scaduta, accedi di nuovo' });
  }
}
