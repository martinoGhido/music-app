import pg from 'pg';
import { config } from './config.js';

export const pool = new pg.Pool({ connectionString: config.databaseUrl });

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tracks (
  id            SERIAL PRIMARY KEY,
  user_id       INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title         VARCHAR(200) NOT NULL,
  artist        VARCHAR(200),
  duration_sec  INTEGER,
  file_name     TEXT         NOT NULL UNIQUE,
  size_bytes    BIGINT       NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tracks_user_id_idx ON tracks(user_id);
`;

// Il database può metterci qualche secondo ad accettare connessioni:
// riprova finché non risponde, poi crea le tabelle se mancano.
export async function initDb({ attempts = 20, delayMs = 1500 } = {}) {
  for (let i = 1; i <= attempts; i++) {
    try {
      await pool.query(schema);
      return;
    } catch (err) {
      if (i === attempts) throw err;
      console.log(`Database non pronto (tentativo ${i}/${attempts}): ${err.message}`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}
