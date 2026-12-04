export interface User {
  id: number;
  username: string;
}

export interface Track {
  id: number;
  title: string;
  artist: string | null;
  durationSec: number | null;
  sizeBytes: number;
  createdAt: string;
}

/** Estrae il messaggio d'errore mandato dal backend ({ error: "..." }). */
export function apiErrorMessage(err: unknown, fallback = 'Qualcosa è andato storto'): string {
  const body = (err as { error?: { error?: unknown } })?.error;
  return typeof body?.error === 'string' ? body.error : fallback;
}
