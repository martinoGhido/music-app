# Music App

Web app per caricare e ascoltare la propria musica. Ogni utente si registra, carica i suoi file **mp3** e li riproduce dal browser con un player integrato. Ognuno vede solo i propri brani.

## Stack

| Parte | Tecnologia |
|---|---|
| Frontend | Angular 22 (componenti standalone, signals), servito da Nginx |
| Backend | Node.js 24 + Express 5 |
| Database | PostgreSQL 17 |
| File mp3 | Volume Docker (`uploads`), nel database solo i metadati |
| Avvio | Docker Compose |

```
browser ──► frontend (Nginx :8080) ──/api──► backend (Express :3000) ──► PostgreSQL
                                                    │
                                                    └──► volume uploads (file .mp3)
```

## Funzionalità

- Registrazione e login con password cifrate (bcrypt) e sessione in un cookie **httpOnly** (JWT, 7 giorni)
- Upload di file mp3 con barra di avanzamento (max 50 MB, configurabile)
- Controllo che il file sia davvero un mp3 (firma ID3 o frame MPEG), non solo l'estensione
- Titolo, artista e durata letti in automatico dai tag del file, oppure inseriti a mano
- Player con play/pausa, brano precedente/successivo e passaggio automatico al brano dopo
- Streaming con richieste `Range`: si può saltare in qualsiasi punto del brano
- Eliminazione dei brani (anche il file viene cancellato)

## Avvio

Serve [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
cp .env.example .env      # poi cambia POSTGRES_PASSWORD e JWT_SECRET
docker compose up -d --build
```

Apri <http://localhost:8080>.

Per fermare: `docker compose down`. Per cancellare anche database e file caricati: `docker compose down -v`.

### Variabili d'ambiente (`.env`)

| Variabile | Default | Descrizione |
|---|---|---|
| `POSTGRES_PASSWORD` | — (obbligatoria) | Password del database |
| `JWT_SECRET` | — (obbligatoria) | Segreto per firmare i token di sessione |
| `POSTGRES_DB` / `POSTGRES_USER` | `music` | Nome database e utente |
| `APP_PORT` | `8080` | Porta su cui si apre l'app |
| `MAX_UPLOAD_MB` | `50` | Dimensione massima di un mp3 |
| `SECURE_COOKIES` | `false` | `true` se l'app è servita in HTTPS |

## API

Tutte sotto `/api`. Le rotte dei brani richiedono il login.

| Metodo | Rotta | Descrizione |
|---|---|---|
| `POST` | `/auth/register` | `{ username, password }` → crea l'utente e apre la sessione |
| `POST` | `/auth/login` | `{ username, password }` → apre la sessione |
| `POST` | `/auth/logout` | Chiude la sessione |
| `GET` | `/auth/me` | Utente loggato |
| `GET` | `/tracks` | Brani dell'utente |
| `POST` | `/tracks` | Upload `multipart/form-data`: `file` (mp3), `title` e `artist` facoltativi |
| `GET` | `/tracks/:id/stream` | Audio del brano (supporta `Range`) |
| `DELETE` | `/tracks/:id` | Elimina il brano |
| `GET` | `/health` | Stato del backend e del database |

## Sviluppo senza Docker per frontend e backend

```bash
# database
docker compose up -d db   # oppure un PostgreSQL locale

# backend (porta 3000)
cd backend
npm install
DATABASE_URL=postgres://music:<password>@localhost:5432/music JWT_SECRET=dev UPLOAD_DIR=./uploads npm run dev

# frontend (porta 4200, /api inoltrato al backend tramite proxy.conf.json)
cd frontend
npm install
npm start
```

Per raggiungere il database dall'host in sviluppo aggiungi `ports: ["5432:5432"]` al servizio `db`.

## Struttura

```
backend/
  src/index.js          avvio del server e gestione errori
  src/db.js             connessione e creazione tabelle
  src/auth.js           cookie JWT e middleware di autenticazione
  src/routes/auth.js    registrazione, login, logout
  src/routes/tracks.js  upload, lista, streaming, eliminazione
frontend/
  src/app/core/         servizi, guard e interceptor
  src/app/pages/auth/   pagina di login / registrazione
  src/app/pages/library/ libreria, upload e player
  nginx.conf            file statici + proxy verso il backend
docker-compose.yml
```
