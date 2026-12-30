# IT-Security-, Audio- & VPS-Deployment-Spezifikation

> Ziel: Die App ist bequem ohne VPN per HTTPS von überall erreichbar — gleichzeitig sind **alle persönlichen Daten strikt privat**, der **VPS ist sauber isoliert**, und der Betrieb bleibt dank **Single-Container + SQLite** extrem wartungsarm.

---

## 1. Bedrohungsmodell & Grundprinzipien
- **Öffentlich erreichbarer HTTPS-Endpunkt** hinter bestehendem **Traefik** auf Hostinger-VPS.
- **Geschlossener Haushalt:** Ausschließlich 2 autorisierte Nutzer (Ehepaar). Starke Authentifizierung schützt den Haushalt gegen das Internet; *innerhalb* eines angemeldeten Geräts entfällt lästiges Aus-/Einloggen (1-Tap-Profilwahl).
- **Defense-in-Depth:** Selbst wenn eine Schicht versagt, schützt die nächste Schicht Host-VPS und Daten.

---

## 2. Authentifizierung & Session-Sicherheit
1. **Geschlossene Nutzerbasis:**
   - Kein `/api/auth/register`-Endpunkt.
   - Zugangsdaten werden einmalig per CLI-Seed-Script im Container angelegt (`pnpm run seed:auth`).
   - Passwortänderung jederzeit im eingeloggten Bereich möglich (Prüfung des alten Passworts + Invalidierung anderer Sessions).
2. **Passwort-Hashing:** `argon2` (**Argon2id**, OWASP-Parameter: `memoryCost >= 19456`, `timeCost >= 2`, `parallelism = 1`).
3. **Session-Handling:**
   - 256-Bit kryptografisch zufälliger Session-Token (`crypto.randomBytes(32)`).
   - In SQLite wird **nur der SHA-256-Hash** des Tokens gespeichert (ein DB-Backup kompromittiert keine laufenden Sessions).
   - Cookie-Flags: `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`, langlebiges Sliding-Window (z. B. 90 Tage, damit Smartphone & Tablet im Alltag eingeloggt bleiben; `expires_at` wird max. alle 24 h verlängert, nicht bei jedem GET).
   - Periodischer Cleanup abgelaufener Sessions + serverseitiger Logout („Dieses Gerät abmelden“ / „Alle Geräte abmelden“).
   - Kein Token im `localStorage` / `sessionStorage`.
4. **Default-Deny Auth-Guard:**
   - Globaler Fastify `onRequest`-Hook schützt alle `/api/*`-Endpunkte.
   - Einzige Ausnahmen: `POST /api/auth/login` und `GET /api/health` (liefert ausschließlich `{ "status": "ok" }` ohne Versions- oder Systeminfos).
   - Keine privaten Daten (Namen, Gewichte, Workouts) im unauthentifizierten Frontend-Bundle — alles wird erst nach Auth via `/api/*` geladen.
5. **Brute-Force-Schutz & Proxy-Vertrauen (`trustProxy`):**
   - **Kritisch hinter Traefik:** Fastify `trustProxy` gezielt auf das Traefik-Docker-Subnetz / `1` Hop konfigurieren (niemals blind `trustProxy: true` gegen ungeprüfte externe Header!), damit echte Client-IPs und `X-Forwarded-Proto: https` korrekt ausgewertet werden.
   - `@fastify/rate-limit`: strenges Limit auf `POST /api/auth/login` (z. B. 5 Versuche / 15 Min pro IP **und** pro Username) + moderates globales API-Limit.
   - Zusätzliche **Traefik-RateLimit-Middleware** *vor* Fastify, damit Brute-Force-Bursts gar nicht erst Argon2id-RAM verbrauchen.

---

## 3. Anwendungs- & API-Härtung
- **Strikte Schema-Validierung:** Alle Request-Bodies, Params & Queries mit **Zod `.strict()`** (unbekannte Felder werden abgelehnt).
- **SQL-Injection ausgeschlossen:** Ausschließlich parametrisierte Queries über **Drizzle ORM** (keine dynamische SQL-Konkatenation).
- **CSRF Defense-in-Depth:** Zusätzlich zu `SameSite=Strict`-Cookies prüfen alle mutierenden Routen (`POST/PUT/PATCH/DELETE`) den `Origin`-Header (Same-Origin) und verlangen `Content-Type: application/json`.
- **Kein RCE / File-Upload-Risiko:** Keine `child_process`/`exec`-Aufrufe, kein `eval`/`new Function`, kein Datei-Upload. Optionale `media_url`-Einträge werden strikt auf `https://` validiert und im UI ausschließlich als externer Link (`target="_blank" rel="noopener noreferrer"`) gerendert — kein Embed/Iframe, kein externes `<img>`.
- **HTTP Security-Header (`@fastify/helmet` + Traefik):**
  - Strikte `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: no-referrer`
  - `Permissions-Policy`: unnötige Browser-Features deaktiviert (Wake Lock bleibt erlaubt)
  - `Strict-Transport-Security` (HSTS) über Traefik
  - `robots.txt` (`User-agent: * / Disallow: /`) + `X-Robots-Tag: noindex, nofollow` gegen Suchmaschinen-Indexierung nach CT-Log-Eintrag.
- **Fehlerbehandlung:** Keine Stacktraces, keine SQL-Fehlermeldungen und keine internen Pfade in HTTP-Antworten.
- **Same-Origin:** Frontend (`/`) und API (`/api/*`) laufen über denselben Fastify-Server auf derselben Origin — kein CORS-Wildcard nötig.

---

## 4. Single-Container Docker-, SQLite- & VPS-Isolation
Durch **SQLite + Single-Container** entfällt ein separater Datenbank-Container samt internem Netzwerk komplett:

- **Container-Architektur:**
  - Genau **1 Container** (`kettlebell-app`) im bestehenden Traefik-Netzwerk (`traefik_proxy`), **kein `ports:`-Mapping** auf dem VPS-Host.
  - Fastify serviert sowohl `/api/*` als auch das gebaute PWA-Frontend (`/`) via `@fastify/static` (inkl. SPA-Fallback).
- **Container-Hardening:**
  - Multi-Stage-`Dockerfile` (Build-Stage getrennt von schlanker Node-Slim-Runtime; API als kompaktes Bundle).
  - Dedizierter **Non-Root-User** (`uid 1001`, `gid 1001`).
  - `cap_drop: [ALL]`
  - `security_opt: [no-new-privileges:true]`
  - `read_only: true` fürs Container-Dateisystem + `tmpfs: [/tmp]` + genau ein beschreibbares Daten-Volume `/data` (gehört `uid 1001`, `chmod 700`).
  - Realistische Ressourcenlimits: `mem_limit: 512m` (ausreichend Puffer für Node + parallele Argon2id-Hashes ohne OOM-Risiko), `cpus: 1.0`, `pids_limit: 128`.
- **SQLite-Betrieb & Migrationen:**
  - Datenbankdatei liegt unter `/data/kettlebell.db` mit `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;`.
  - Drizzle-Migrationen laufen kontrolliert und idempotent per explizitem Deploy-Befehl (`docker compose run --rm app pnpm run db:migrate`) oder sauber beim Container-Start.
- **Secrets & Backups (nicht nur auf derselben Platte!):**
  - `.env` niemals im Git-Repository (`.env.example` im Repo, echte `.env` nur `chmod 600` auf dem VPS).
  - **WAL-sicheres Online-Backup:** Mitgeliefertes Script (`scripts/backup-sqlite.sh`) nutzt SQLites konsistentes `.backup`-Kommando → `gzip` → 14-Tage-Rotation per Cron/Systemd-Timer, ergänzt um Hostinger-Snapshot oder periodische Offsite-Kopie + **1x getesteter Restore** beim Go-Live.

---

## 5. Audio- & Wake-Lock-Architektur (Homescreen-PWA)
Da Musik im Wohnzimmer separat über den Fernseher läuft, benötigt die App keine Spotify-Workarounds:
- **Web Audio API (`AudioContext` + `OscillatorNode` + `GainNode`):**
  - Freischaltung beim ersten Tipp auf „Start“ (`audioCtx.resume()`).
  - Synthetisierte, warm klingende Signale mit weichen Attack/Release-Hüllkurven (3-2-1-Ticken, Start-Impuls, Seitenwechsel-Doppelchime, Abschluss-Gong).
- **Optionale Sprachansage (Web Speech API / TTS):** Per Profil-Toggle aktivierbar (z. B. Ansage der nächsten Übung *„Als Nächstes: Goblet Squat“* — im Wohnzimmer besonders praktisch).
- **Stumm-Modus:** Visuelles Phasen-Aufleuchten + optionale Vibration (`navigator.vibrate`) auf den Pixel-Smartphones.
- **Screen Wake Lock API:** Aktiv bei laufendem Timer, verzögerter Release bei Pause (60 s), automatisches Re-Acquire bei `visibilitychange` und dezenter Hinweis, falls der Android-Energiesparmodus Wake Lock blockiert.

---

## 6. Vor dem VPS-Deployment zu klären (Hostinger / SSH)
- Name des bestehenden **Traefik Docker-Netzwerks** (z. B. `traefik_default` / `proxy`) & Traefik-Subnetz für Fastify `trustProxy`
- Name des **Traefik CertResolvers** (z. B. `letsencrypt` / `mytlschallenge`)
- Gewünschte **Subdomain** (z. B. `workout.deinedomain.de`) & **App-Name** (für PWA-Homescreen-Icon & Manifest)
- Bestehende Hostinger-Snapshot-/Backup-Routine für Offsite-Sicherung von `/data`
