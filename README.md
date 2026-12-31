# BellFlow *(Kugel & Flow)* — Kettlebell & Mobility PWA

Eine schlanke, charakterstarke Mobile-First Fitness-App (PWA) für zu Hause — speziell für **Kettlebell-Workouts, Dehnen & Yoga** zu zweit (Android Smartphones + Samsung Galaxy Tab S10 FE, installiert auf dem Homescreen).

## Dokumentation
- [docs/KONZEPT.md](docs/KONZEPT.md) — Vision, 1-Klick-Workouts, Builder, Haushalts-Modus, SQLite-Architektur & Roadmap
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — Theme-Paar (`1a Warm Airy Light` + `3 Atelier Dusk Dark`), Typografie, SVG-Muskelkarte & 3 Responsive Layouts
- [docs/SECURITY_AND_VPS.md](docs/SECURITY_AND_VPS.md) — Defense-in-Depth IT-Security, Audio/Wake-Lock & Single-Container Docker/SQLite/Traefik-Deployment

## Status
- [x] Projektordner & Planungs-Doku angelegt
- [x] `/grill-me` komplett abgeschlossen (alle Design-, Architektur-, Security- & Deploy-Entscheidungen fixiert)
- [x] Etappe 1 umgesetzt & live auf dem VPS hinter Traefik deployed (Auth, Haushalts-Profile, Timer-Engine, Player, PWA)
- [x] Etappe 2 & 3 umgesetzt (28 kuratierte Übungen + eigene Übungen + `https://`-Videolinks, 6 fertige 1-Klick-Workouts, anatomische Z-Anatomy SVG-Muskelkarte Front & Back mit Klick-Filter, 3-Layout-Responsive-Player)
- [ ] Etappen 4–5 iterativ ausbauen (Workout-Builder, Historie, Heatmap & Kalender)
