# Design-System & UX-Spezifikation

> Abgestimmtes Theme-Paar: **„1a · Warm Airy Light“** + **„3 · Atelier Dusk Dark“** — pro Profil umschaltbar (`light` | `dark` | `system`).
> Ziel: **Kein generischer KI-Look** (keine flachen 1px-Einheitsboxen, kein Card-in-Card-Salat, kein Standard-Lila/Neon), sondern markante Typografie, feine Flächenverläufe, morphendes Phasen-Licht und hohe Lesbarkeit aus 3–4 Metern Distanz.

---

## 1. Typografie (Self-Hosted, nur `latin`-Subset & genutzte Schnitte)
- **Display & Timer-Zahlen:** `Barlow Condensed` (SemiBold 600 / Bold 700, `font-variant-numeric: tabular-nums`) — große, markante Ziffern, aus 3–4 Metern auf dem Tablet mühelos ablesbar.
- **UI & Lesetext:** `Plus Jakarta Sans` (Regular 400 / Medium 500 / SemiBold 600 / Bold 700) — warm, modern, hervorragend lesbar im Katalog und Builder.
- **Gewichte, Intervalle & Metadaten:** `JetBrains Mono` (Medium 500, `tabular-nums`) — z. B. `40s / 20s`, `16 kg`, `02 / 04`.
- **Hierarchie-Regel:** Tracked uppercase Micro-Labels (`0.14em`–`0.16em`, `11–12px`) kombiniert mit kontrastreichen Display-Headlines und feinen Hairline-Trennlinien statt verschachtelter Boxen.

---

## 2. Farb- & Oberflächen-Tokens

### Mode A: `1a · Warm Airy` (Light Mode)
- **Canvas Background:** `linear-gradient(145deg, #F5F2EB 0%, #EAE4D8 100%)`
- **Hero Timer Surface:** `linear-gradient(155deg, #FFFFFF 0%, #FFF7F0 65%, #FDF0E6 100%)` mit weichem warmem Schatten & `inset 0 1px 0 #FFFFFF`
- **Secondary Surface / Cards:** `linear-gradient(160deg, rgba(255,255,255,0.92) 0%, rgba(252,250,246,0.82) 100%)`
- **Text:** Primär `#1A1917` · Sekundär `#6A655D` · Hairlines `rgba(26,25,23,0.09)`
- **Phasen-Verläufe (Timer-Ring, Buttons, Ambient Glow):**
  - **Arbeit (Kettlebell):** `#EA580C` → `#F59E0B` (Glow: `rgba(249,115,22,0.16)`)
  - **Pause:** `#2563EB` → `#60A5FA` (Glow: `rgba(59,130,246,0.15)`)
  - **Seitenwechsel (L/R):** `#D97706` → `#FBBF24` (Glow: `rgba(245,158,11,0.18)`)
  - **Dehnen / Yoga:** `#0D9488` → `#2DD4BF` (Glow: `rgba(13,148,136,0.16)`)

### Mode B: `3 · Atelier Dusk` (Dark Mode)
- **Canvas Background:** `linear-gradient(145deg, #13161E 0%, #1C1B22 55%, #16181F 100%)`
- **Hero Timer Surface:** `linear-gradient(155deg, rgba(37,42,58,0.90) 0%, rgba(21,24,34,0.96) 100%)` mit Oberkanten-Sheen `inset 0 1px 0 rgba(255,244,230,0.12)`
- **Secondary Surface / Cards:** `linear-gradient(160deg, rgba(33,36,48,0.80) 0%, rgba(22,24,33,0.90) 100%)`
- **Text:** Primär `#F5F2EC` · Sekundär `#A39E96` · Hairlines `rgba(255,244,230,0.09)`
- **Phasen-Verläufe (Timer-Ring, Buttons, Ambient Glow):**
  - **Arbeit (Kettlebell):** `#F97316` → `#FBBF24` (Glow: `rgba(249,115,22,0.24)`)
  - **Pause:** `#60A5FA` → `#93C5FD` (Glow: `rgba(96,165,250,0.20)`)
  - **Seitenwechsel (L/R):** `#FB7185` → `#FDBA74` (Glow: `rgba(251,113,133,0.22)`)
  - **Dehnen / Yoga:** `#34D399` → `#22D3EE` (Glow: `rgba(52,211,153,0.22)`)

---

## 3. Bewegung, Übergänge & PWA-Ergonomie
- **Phasen-Morph:** Beim Wechsel zwischen *Arbeit → Pause → Wechsel → Dehnen* gehen das radiale Umgebungslicht, der SVG-Fortschrittsring und die primären Akzente mit `400–550ms cubic-bezier(.22,1,.36,1)` weich ineinander über. Bei Stumm-Modus optional kurzes, klares visuelles Phasen-Aufleuchten.
- **Taktile Controls:** Große Touch-Ziele (mind. `48x48px`, im Player `56–64px`), feines Druck-Feedback (`scale(0.96)`), klare aktive Zustände — auch mit verschwitzten Händen sicher bedienbar.
- **Homescreen-PWA & Viewport-Disziplin:** `display: "standalone"` im Web-App-Manifest, strikt `100dvh` (statt `100vh`) und `env(safe-area-inset-*)` für Kamera-Punchhole (Pixel Querformat) und Android-Gestenleiste.
- **Respektiert `prefers-reduced-motion`:** Reduziert Animationen sauber bei entsprechender Systemeinstellung.

---

## 4. Anatomische SVG-Muskelkarte (Qualitätsanspruch)
- **Kein generierter Polygon-Look:** Wir verwenden ein **geprüftes, hochwertiges Open-Source-Vektor-SVG-Asset** (**1 edle Unisex-Figur, Vorder- & Rückseite**) mit anatomisch feinen Muskelpfaden und sauberen Muskel-IDs — sauber über CSS/React einfärbbar.
- **Farbcodierung:** Primärmuskeln im aktiven Work-/Korallen-Gradienten, Sekundärmuskeln gedämpft-warm, inaktive Muskelgruppen in feiner neutraler Linienführung.
- **Wo sie glänzt:**
  1. **Übungsdetail-Ansicht:** Zeigt primär & sekundär beanspruchte Muskeln inkl. Benennung.
  2. **Katalog:** Klick auf einen Muskel filtert alle Übungen für diese Muskelgruppe.
  3. **Verlauf (Etappe 5):** Wochen-Heatmap der trainierten Muskelgruppen.
  *(Im 3-Meter-Live-Player bewusst ersetzt durch große, lesbare Muskel-Tags + kurzen Form-Cue, damit nichts winzig und unlesbar wirkt.)*

---

## 5. Startscreen, Builder & Drei Responsive Layouts

### Startscreen (Wohnzimmer-tauglich in 2 Sekunden)
- Oben kompakter **1-Tap-Schalter „Wer trainiert?“** (`Er` · `Sie` · `Gemeinsam`).
- Direkt darunter **„Zuletzt gemacht“** + **5–6 kuratierte 1-Klick-Workouts** (z. B. *20 Min Ganzkörper KB*, *10 Min Hüfte & Rücken*) + **Freier Timer**.
- Klarer Einstieg in den **visuellen Workout-Builder** zum spielerischen Zusammenstellen eigener Sessions (mit Live-Dauer-Vorschau, 1-Block-Standard, optional weiteren Blöcken und 1-Klick-Speichern als Vorlage).

### Die drei Player-Layouts
1. **Pixel 7 Pro / Pixel 11 Pro — Hochformat:**
   - Einhand-Bottom-Navigation (`Start` · `Katalog` · `Builder` · `Verlauf`).
   - Im Player: großer Fortschrittsring oben, aktuelle Übung + 5-Wort-Cue + Gewichte darunter, große Play/Pause/Skip-Buttons ergonomisch unten.
2. **Pixel 7 Pro / Pixel 11 Pro — Querformat:**
   - Automatischer Split-Screen-Player ohne Navigations-Ballast (`100dvh`, kompakt für ~360–400 CSS-px Höhe): Links Countdown-Ring + Phase, rechts Übungsname, Kurz-Cue & große Touch-Controls.
3. **Samsung Galaxy Tab S10 FE — Querformat („Wohnzimmer-Modus“):**
   - Großzügiges 2-Spalten-Dashboard für gemeinsames Training:
     - **Links (~55 %):** Riesiger Timer-Ring + Countdown (aus 3–4 m lesbar), Runden-/Block-Fortschritt, große Controls.
     - **Rechts (~45 %):** Partner-Gewichte groß nebeneinander (*Du: 16 kg | Sie: 10 kg*), prägnanter 5-Wort-Form-Cue, Muskel-Tags und klare Vorschau *„Als Nächstes“*.
   - Auf dem Abschluss-Screen: **1-Klick „Speichern“** (inkl. schnellem `+2 kg`-Gewichts-Bump) und prominenter Button **„+ 5 Min Spontan-Stretch anhängen“**.
