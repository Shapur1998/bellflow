# BellFlow *(Kugel & Flow)* — Architektur-, Design- & Security-Bauplan

> **Status:** Final abgestimmter Bauplan nach `/grill-me` — bereit für Etappe 1 inkl. sofortigem VPS-Deploy hinter Traefik.
> **Detail-Dokumente:** [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) · [SECURITY_AND_VPS.md](SECURITY_AND_VPS.md)

---

## 1. Produkt-Vision & Nutzerkontext
Eine persönliche, werbefreie, blitzschnelle **Progressive Web App (PWA)** für **zwei Nutzer (Mann & Frau)** für Workouts zu Hause:
- **Disziplinen:** Kettlebell, Dehnen (Stretching), Yoga & Mobility
- **Geräte (installierte PWA auf dem Homescreen):**
  - Android Smartphones: **Pixel 7 Pro**, **Pixel 11 Pro** (Hoch- & Querformat)
  - Android Tablet: **Samsung Galaxy Tab S10 FE** (Querformat / „Wohnzimmer-Modus“)
- **Audio-Realität:** Musik läuft im Wohnzimmer separat über den Fernseher — die App gibt klare, angenehm klingende Timer-Signale (und optional kurze Sprachansagen) direkt über Smartphone oder Tablet aus, ohne Rücksicht auf Hintergrund-Spotify nehmen zu müssen.

---

## 2. Kernfunktionen & Trainingsabläufe

### A. Vier entspannte Trainings-Einstiege (kein Planungszwang, kein Rückfall zu YouTube)
1. **1-Klick-Start (Kuratierte Workouts & „Zuletzt gemacht“):** Direkt auf dem Startscreen warten **5–6 sofort startbare Standard-Workouts** im Seed (z. B. *20 Min Ganzkörper KB*, *15 Min Swing & Core*, *10 Min Hüfte & Rücken*, *12 Min Yoga Flow*, *25 Min Partner-EMOM*) sowie **„Letztes Workout wiederholen“**. Ein Tap → Countdown läuft.
2. **Freier Timer (Zero-Exercise):** Sofort einen reinen Intervall- (`40/20 × 12`), EMOM- oder Hold-Timer starten, ohne erst Übungen aussuchen zu müssen.
3. **Visueller Workout-Builder & Vorlagen:** Ein attraktiver, leicht bedienbarer **1-Block-Builder** mit optionalem **„+ Block hinzufügen“** (z. B. *Warm-up → Hauptteil → Stretch*), einheitlichen Block-Zeiten und schneller Reihenfolge-Sortierung (ohne fummelige Einzelzeiten pro Übung). Gute Workouts lassen sich mit 1 Klick als Vorlage speichern.
4. **Nahtloses „+ 5 Min Stretch anhängen“:** Direkt auf dem Abschluss-Screen ein 1-Klick-Vorschlag passend zu den gerade beanspruchten Muskeln (z. B. nach Swings direkt Hüftbeuger, Beinbeuger & unterer Rücken) oder schnell selbst gewählt.

### B. Unterstützte Timer-Methoden (`packages/core`)
Die Timer-Engine arbeitet **100 % timestamp-basiert** (kein `setInterval`-Drift) und läuft während des Trainings komplett lokal im Client (unabhängig von WLAN-Wacklern):
- **Kernmodi (v1-Fokus):**
  - **Intervall / HIIT / Tabata** (Arbeitszeit, Pausenzeit, Runden, Rundenpause)
  - **EMOM** *(Every Minute On the Minute)* mit Ziel-Wiederholungen & Restzeit-Countdown
  - **Hold / Dehnen / Yoga** mit ruhigen Übergängen
  - **Freier Timer** (ohne Übungsliste)
- **Seitenwechsel bei einseitigen Übungen (`is_unilateral`):** Konfigurierbar je Block/Übung — **`sequential_sides`** (*Links → Wechselpuffer → Rechts*, ideal für Dehnen/Yoga) oder **`alternate_rounds`** (*Runde 1 Links → Pause → Runde 2 Rechts*, ideal für Kettlebell-Intervalle).
- **Sekundäre Modi (minimalistisch / Phase 2):** **AMRAP** *(Gesamt-Countdown)* und **Zirkel (For Time)** *(manuelles Weiterklicken, primär für Solo am Smartphone)*.

### C. Haushalts- & Partner-Modus (Null Login-Reibung im Wohnzimmer)
- **1 gemeinsamer Haushalts-Login + 2 getrennte Trainingsprofile:** Jedes Gerät meldet sich einmalig mit dem geschützten Haushalts-Login an (langlebige, serverseitig widerrufbare Session). Auf dem Wohnzimmer-Tablet entfällt ständiges Aus- und Einloggen komplett.
- **1-Tap-Auswahl vor dem Start:** **„Wer trainiert heute?“ → `[Profil A]` · `[Profil B]` · `[Gemeinsam]`**. Jedes Gerät merkt sich sein Standard-Profil lokal (z. B. Pixel A → Er, Pixel B → Sie, Tab S10 FE → zuletzt genutzt / Gemeinsam).
- **Individuelle Profile & Kettlebell-Gewichte:** Eigene Gewichte pro Übung (**4–32 kg in 2-kg-Schritten + Körpergewicht** sowie optionaler **`2×`-Toggle für Doppel-Kettlebells**, z. B. `2×12 kg`), eigene Theme-Präferenz (Hell/Dunkel/System) und Audio-Präferenz.
- **Gemeinsam trainieren:** Auf dem Galaxy Tab S10 FE zeigt der Timer beide Gewichte nebeneinander an und loggt die Session für beide Profile gleichzeitig.
- **Zero-Friction-Logging:** Am Workout-Ende sind die verwendeten Standardgewichte bereits vorbefüllt → **1 Klick „Speichern“** (mit optionalem 1-Tap `+2 kg` / `-2 kg` Bump, der auf Wunsch direkt das Standardgewicht aktualisiert). Bei kurzem Netzverlust wird der Log lokal gepuffert und automatisch nachgesendet.

### D. Übungskatalog & hochwertige SVG-Muskelkarte
- **25–30 hochwertig kuratierte deutsche Kernübungen** zum Start (Fokus Qualität statt Masse: Kettlebell-Basics, Mobility, Dehnen & Yoga) plus eigene Übungen anlegbar.
- Pro Übung:
  - **Ultra-kurzer Player-Cue (4–6 Wörter)** für die 3-Meter-Lesbarkeit während des Workouts (z. B. *„Hüfte explosiv strecken, Rücken neutral“*)
  - Ausführliche Ansicht: Schritt-für-Schritt-Ausführung, Atmung, häufige Fehler, *„Warum ist die Übung gut?“*, optionaler externer Link (`https://`, öffnet in neuem Tab).
- **Anatomische SVG-Muskelkarte:**
  - Ein **geprüftes, hochwertiges Open-Source-Vektor-SVG-Asset** (**1 edle Unisex-Figur, Vorder- & Rückseite**, keine prozedural generierten Polygone!), sauber über Muskel-IDs einfärbbar.
  - Einsatz dort, wo Detailtiefe wirkt: **Katalog (Klick-Filter pro Muskel)**, **Übungsdetail-Ansicht** und **Wochen-Heatmap (Etappe 5)** — nicht als unlesbare Mini-Grafik im 3-Meter-Live-Player.

### E. Audio- & Wake-Lock-Player
- **Web Audio API:** Synthetisierte, warme harmonische Töne (sanftes 3-2-1-Ticken, klarer Start-Impuls, Doppel-Chime für Seitenwechsel, ruhiger Abschluss-Gong) — direkt aus der App.
- **Audio-Modi pro Profil:** `Töne` (Standard) · `Töne + Sprachansage (TTS)` · `Stumm (nur visuell + optional Vibration)`.
- **Screen Wake Lock API:** Display bleibt bei laufendem Workout aktiv (inkl. Re-Acquire bei `visibilitychange`, 60 s Gnadenfrist bei Pause und Hinweis bei aktivem Energiesparmodus).

---

## 3. Design-System („1a Warm Airy Light“ + „3 Atelier Dusk Dark“)

Vollständige Tokens, Typografie (`Barlow Condensed`, `Plus Jakarta Sans`, `JetBrains Mono` self-hosted) und die 3 responsiven Layouts für Pixel Hoch-/Querformat und Galaxy Tab S10 FE siehe [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).

---

## 4. Tech-Stack & Clean Architecture (Maximal schlank)

| Schicht | Technologie | Begründung |
|---|---|---|
| **Frontend (PWA)** | **React 19 + Vite + TypeScript + Tailwind CSS** | Blitzschnell, null SSR-Overhead, optimale Homescreen-PWA (`vite-plugin-pwa`) |
| **Shared Core** | **TypeScript (`packages/core`) + Zod** | Reine, timestamp-basierte Timer-Engine & gemeinsame Validierungsschemas — 100 % unit-testbar |
| **Backend (API + Static)** | **Node.js + Fastify + TypeScript** | Schlank, schnell; liefert `/api/*` **und** das gebaute SPA-Frontend (`/`) aus einem Prozess |
| **Datenbank** | **SQLite (`better-sqlite3`, WAL-Modus) + Drizzle ORM** | Null DB-Container-Overhead, winziger RAM-Bedarf, blitzschnell, einfache File-Backups — dank Drizzle bei Bedarf später auf PostgreSQL migrierbar |
| **Tests** | **Vitest** (Core-Engine & API) | Schnelle automatisierte Absicherung der Timer-Logik & Security-Guards |
| **Deployment** | **1 Docker-Container + Traefik** | Ein einziger gehärteter Container + persistentes `/data`-Volume + automatisches HTTPS via Traefik |

### Projektstruktur (`pnpm` Workspaces)
```text
kettlebell-app/
├── apps/
│   ├── web/                    # React + Vite + Tailwind + PWA
│   │   └── src/
│   │       ├── features/
│   │       │   ├── auth/       # Einmal-Login, Session-Handling, Profil-Switch
│   │       │   ├── catalog/    # Übungskatalog + anatomische SVG-Muskelkarte
│   │       │   ├── workouts/   # 1-Klick-Start, Freier Timer, visueller Builder, Vorlagen
│   │       │   ├── player/     # Timer-UI (3 Layouts), Web-Audio/TTS, WakeLock
│   │       │   └── history/    # Trainingsverlauf, Kalender, Wochen-Heatmap
│   │       └── shared/         # Design-System-Komponenten, Theme-Provider, API-Client
│   └── api/                    # Fastify + Drizzle ORM + SQLite (serviert auch apps/web/dist)
│       └── src/
│           ├── modules/        # Pragmatisch pro Domain: routes + domain/db
│           │   ├── auth/
│           │   ├── profiles/
│           │   ├── exercises/
│           │   ├── workouts/
│           │   └── logs/
│           ├── db/             # Drizzle-SQLite-Schema, Migrationen, Start-Seed
│           └── plugins/        # Security (Helmet, CSP, Rate-Limit, Auth-Guard, Static SPA)
├── packages/
│   └── core/                   # Reine Timer-State-Machine, Typen, Zod-Schemas
├── Dockerfile                  # Ein Multi-Stage-Dockerfile (baut Web + API-Bundle, Non-Root)
├── docker-compose.yml          # Ein App-Container + Volume /data + Traefik-Labels
├── scripts/
│   └── backup-sqlite.sh        # Konsistentes WAL-sicheres SQLite-Backup (Cron-ready)
└── docs/
    ├── KONZEPT.md
    ├── DESIGN_SYSTEM.md
    └── SECURITY_AND_VPS.md
```

---

## 5. Datenbank-Schema (SQLite + Drizzle ORM)

Alle Tabellen nutzen saubere Fremdschlüssel (`PRAGMA foreign_keys = ON`) und WAL-Modus (`PRAGMA journal_mode = WAL`):

- **`auth_accounts`**: `id`, `username`, `password_hash` (Argon2id), `created_at` *(1 gemeinsamer Haushalts-Login)*
- **`sessions`**: `id`, `account_id`, `token_hash` (SHA-256), `expires_at`, `last_touched_at`, `user_agent`, `created_at` *(serverseitig widerrufbar)*
- **`profiles`**: `id`, `slug`, `display_name`, `theme_preference` (`light` | `dark` | `system`), `audio_mode` (`tones` | `tones_and_voice` | `mute`), `created_at`
- **`exercises`**: `id`, `slug`, `name_de`, `short_cue`, `category` (`kettlebell` | `stretching` | `yoga` | `warmup`), `difficulty`, `is_unilateral`, `primary_muscles` (JSON array), `secondary_muscles` (JSON array), `why_good`, `instructions` (JSON: Schritte, Atmung, häufige Fehler), `media_url`, `is_custom`, `created_at`
- **`profile_exercise_weights`**: `profile_id`, `exercise_id`, `default_weight_kg` *(nullable für Körpergewicht)*, `is_double_kb` *(boolean für `2×`)*, `notes`, `updated_at`
- **`workouts`**: `id`, `title`, `description`, `is_preset`, `is_favorite`, `created_at`, `updated_at` *(geteilte Haushalts-Workouts & Vorlagen)*
- **`workout_blocks`**: `id`, `workout_id`, `order_index`, `title`, `block_type` (`interval` | `emom` | `hold` | `free` | `amrap` | `circuit`), `rounds`, `work_sec`, `rest_sec`, `round_rest_sec`, `switch_sec`, `unilateral_mode` (`sequential_sides` | `alternate_rounds`), `total_sec`
- **`workout_block_exercises`**: `id`, `block_id`, `order_index`, `exercise_id`, `notes`
- **`workout_logs`**: `id`, `workout_id` *(nullable für Spontan-/Freier-Timer)*, `title`, `mode` (`solo` | `partner`), `started_at`, `finished_at`, `duration_sec`, `summary_json` *(kompakter Snapshot der absolvierten Übungen & Muskelgruppen für schnelle Heatmap)*, `notes`
- **`workout_log_participants`**: `log_id`, `profile_id`, `weights_json` *(Snapshot der genutzten Gewichte pro Übung)*, `perceived_effort`

---

## 6. IT-Security-Architektur (Kurzfassung)

Die vollständige Defense-in-Depth-Spezifikation (Argon2id, SHA-256 Session-Cookies, `trustProxy` hinter Traefik, Rate-Limiting, CSRF-Schutz, Single-Container-Hardening mit `read_only: true` + `/data`-Mount und WAL-sichere Backups) steht in [SECURITY_AND_VPS.md](SECURITY_AND_VPS.md).

---

## 7. Umsetzungs-Roadmap (In sauberen, testbaren Etappen)

1. **Etappe 1 — Fundament, SQLite, Player-Prototyp & sofortiger VPS-Deploy:** `pnpm`-Monorepo, SQLite + Drizzle + Migrationen, Haushalts-Auth & Security-Middleware (`trustProxy`, Helmet/CSP, Rate-Limit), PWA-Manifest („BellFlow“), Single-Container Docker + Traefik-Config, erster interaktiver Player-Prototyp (Theme `1a` / `3`) und **direkter Deploy auf den Hostinger-VPS**, um Homescreen-PWA, Auth, Audio/Wake-Lock und Optik live auf Pixel & Galaxy Tab S10 FE zu testen.
2. **Etappe 2 — Core Timer, Audio/TTS & 3 Player-Layouts:** Timestamp-basierte `packages/core` Timer-Engine (Intervall, EMOM, Hold, Freier Timer, L/R-Modi, Blöcke) + Vitest-Suite + Web-Audio/TTS/Wake-Lock + fertige Responsive Layouts (Pixel Hoch/Quer & Galaxy Tab S10 FE Quer).
3. **Etappe 3 — Kuratierter Katalog, 1-Klick-Workouts & SVG-Muskelkarte:** 25–30 hochwertige deutsche Kernübungen (inkl. 5-Wort-Player-Cues), 5–6 sofort startbare Standard-Workouts, geprüftes Unisex-SVG-Muskelkarten-Asset (Front/Back) mit Klick-Filter, persönliche Gewichte (4–32 kg + `2×`-Toggle) & 1-Tap-Profilwechsel.
4. **Etappe 4 — Visueller Workout-Builder, Vorlagen & Spontan-Stretch:** 1-Block-Builder mit optionalem „+ Block hinzufügen“ & Reihenfolge-Sortierung, Vorlagen speichern, 1-Klick „+ 5 Min Stretch anhängen“, Zero-Friction-Logging + Offline-Retry.
5. **Etappe 5 — Verlauf, Heatmap, Backup & Security-Abnahme:** Trainingslog (Solo & Partner), Kalender/Streak, Wochen-Muskel-Heatmap, automatisiertes Cron-Backup + Restore-Test & finale Security-Prüfung auf dem VPS.
