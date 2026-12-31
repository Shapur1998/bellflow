import type {
  MotionPhaseMeta,
  StopMotionExerciseSpec,
  StopMotionFrame,
} from './types';

export type { MotionPhaseMeta, StopMotionExerciseSpec, StopMotionFrame };

function buildFrames(
  slug: string,
  phases: Omit<MotionPhaseMeta, 'index'>[],
  version?: number,
): StopMotionFrame[] {
  const query = version ? `?v=${version}` : '';
  return phases.map((phase, index) => ({
    index,
    ...phase,
    src: `/exercises/${slug}/frame-${index + 1}.webp${query}`,
  }));
}

export const STOP_MOTION_MANIFEST: Record<string, StopMotionExerciseSpec> = {
  // ======================== KETTLEBELL (13) ========================
  'ex-kb-swing': {
    exerciseId: 'ex-kb-swing',
    slug: 'kettlebell-swing',
    accentTone: 'work',
    frames: buildFrames('kettlebell-swing', [
      {
        labelDe: 'Setup',
        breath: 'in',
        cueDe: 'Hüfte zurück, Rücken lang, Griff fest',
        durationMs: 1100,
      },
      {
        labelDe: 'Hinge',
        breath: 'in',
        cueDe: 'Kugel tief zwischen die Beine schwingen',
        durationMs: 900,
      },
      {
        labelDe: 'Hüft-Impuls',
        breath: 'out',
        cueDe: 'Gesäß explosiv anspannen, Hüfte strecken',
        durationMs: 850,
      },
      {
        labelDe: 'Float',
        breath: 'out',
        cueDe: 'Kugel schwebt auf Brusthöhe, Arme locker',
        durationMs: 950,
      },
    ], 2),
  },
  'ex-goblet-squat': {
    exerciseId: 'ex-goblet-squat',
    slug: 'goblet-squat',
    accentTone: 'work',
    frames: buildFrames('goblet-squat', [
      {
        labelDe: 'Rack',
        breath: 'in',
        cueDe: 'Kugel eng an der Brust, Schultern tief',
        durationMs: 1050,
      },
      {
        labelDe: 'Absenken',
        breath: 'in',
        cueDe: 'Hüfte nach hinten, Knie leicht nach außen',
        durationMs: 1150,
      },
      {
        labelDe: 'Tiefe Hocke',
        breath: 'hold',
        cueDe: 'Ellbogen innen an den Knien, Brust stolz',
        durationMs: 1200,
      },
      {
        labelDe: 'Aufstehen',
        breath: 'out',
        cueDe: 'Fersen in den Boden, kontrolliert hoch',
        durationMs: 1050,
      },
    ]),
  },
  'ex-clean-press': {
    exerciseId: 'ex-clean-press',
    slug: 'one-arm-clean-and-press',
    accentTone: 'work',
    frames: buildFrames('one-arm-clean-and-press', [
      {
        labelDe: 'Hinge & Zug',
        breath: 'in',
        cueDe: 'Hüftimpuls einleiten, Daumen nach hinten',
        durationMs: 1000,
      },
      {
        labelDe: 'Rack-Position',
        breath: 'out',
        cueDe: 'Kugel sanft am Unterarm, Handgelenk gerade',
        durationMs: 1150,
      },
      {
        labelDe: 'Überkopf-Press',
        breath: 'out',
        cueDe: 'Core fest, Kugel senkrecht nach oben drücken',
        durationMs: 1050,
      },
      {
        labelDe: 'Lockout',
        breath: 'hold',
        cueDe: 'Bizeps am Ohr, Rippen unten halten',
        durationMs: 1250,
      },
    ]),
  },
  'ex-gorilla-row': {
    exerciseId: 'ex-gorilla-row',
    slug: 'gorilla-row',
    accentTone: 'work',
    frames: buildFrames('gorilla-row', [
      {
        labelDe: 'Breites Setup',
        breath: 'in',
        cueDe: 'Tiefe Hüfte, Rücken flach, Hände an den Kugeln',
        durationMs: 1050,
      },
      {
        labelDe: 'Zug links',
        breath: 'out',
        cueDe: 'Ellenbogen eng zur Hüfte, Schulterblatt zurück',
        durationMs: 1000,
      },
      {
        labelDe: 'Seitenwechsel',
        breath: 'in',
        cueDe: 'Kugel stabil absetzen, Rumpf bleibt ruhig',
        durationMs: 950,
      },
      {
        labelDe: 'Zug rechts',
        breath: 'out',
        cueDe: 'Gegenhand drückt in den Boden, sauber ziehen',
        durationMs: 1000,
      },
    ]),
  },
  'ex-kb-deadlift': {
    exerciseId: 'ex-kb-deadlift',
    slug: 'kettlebell-deadlift',
    accentTone: 'work',
    frames: buildFrames('kettlebell-deadlift', [
      {
        labelDe: 'Start-Hinge',
        breath: 'in',
        cueDe: 'Kugel zwischen den Knöcheln, Lat fest anspannen',
        durationMs: 1100,
      },
      {
        labelDe: 'Anheben',
        breath: 'out',
        cueDe: 'Boden mit den Füßen wegdrücken, Rücken neutral',
        durationMs: 1000,
      },
      {
        labelDe: 'Lockout',
        breath: 'hold',
        cueDe: 'Aufrecht stehen, Gesäß fest, Schultern tief',
        durationMs: 1150,
      },
      {
        labelDe: 'Absenken',
        breath: 'in',
        cueDe: 'Hüfte sauber zurückschieben, kontrolliert absetzen',
        durationMs: 1050,
      },
    ]),
  },
  'ex-kb-single-arm-swing': {
    exerciseId: 'ex-kb-single-arm-swing',
    slug: 'einarmiger-kettlebell-swing',
    accentTone: 'work',
    frames: buildFrames('einarmiger-kettlebell-swing', [
      {
        labelDe: 'Hike-Setup',
        breath: 'in',
        cueDe: 'Schultern waagerecht, freier Arm balanciert',
        durationMs: 1050,
      },
      {
        labelDe: 'Rückschwung',
        breath: 'in',
        cueDe: 'Kugel tief zwischen die Beine, Core gegen Rotation',
        durationMs: 900,
      },
      {
        labelDe: 'Hüft-Snap',
        breath: 'out',
        cueDe: 'Hüfte explosiv strecken, Schulter bleibt stabil',
        durationMs: 850,
      },
      {
        labelDe: 'Float',
        breath: 'out',
        cueDe: 'Kugel schwebt auf Schulterhöhe, Brust gerade',
        durationMs: 950,
      },
    ], 2),
  },
  'ex-kb-rack-lunge': {
    exerciseId: 'ex-kb-rack-lunge',
    slug: 'rack-reverse-lunge',
    accentTone: 'work',
    frames: buildFrames('rack-reverse-lunge', [
      {
        labelDe: 'Rack-Stand',
        breath: 'in',
        cueDe: 'Kugel eng am Körper, Bauch fest anspannen',
        durationMs: 1050,
      },
      {
        labelDe: 'Schritt zurück',
        breath: 'in',
        cueDe: 'Großer kontrollierter Schritt nach hinten',
        durationMs: 1050,
      },
      {
        labelDe: 'Tiefer Lunge',
        breath: 'hold',
        cueDe: 'Hinteres Knie knapp über Boden, Oberkörper aufrecht',
        durationMs: 1150,
      },
      {
        labelDe: 'Hochdrücken',
        breath: 'out',
        cueDe: 'Über das vordere Bein kraftvoll in den Stand',
        durationMs: 1050,
      },
    ]),
  },
  'ex-kb-single-leg-rdl': {
    exerciseId: 'ex-kb-single-leg-rdl',
    slug: 'einbeiniges-kreuzheben',
    accentTone: 'work',
    frames: buildFrames('einbeiniges-kreuzheben', [
      {
        labelDe: 'Stand-Setup',
        breath: 'in',
        cueDe: 'Standknie leicht weich, Kugel gegenüber halten',
        durationMs: 1100,
      },
      {
        labelDe: 'Hüftbeuge',
        breath: 'in',
        cueDe: 'Becken bleibt gerade, hinteres Bein nach hinten',
        durationMs: 1150,
      },
      {
        labelDe: 'Waage',
        breath: 'hold',
        cueDe: 'Oberkörper und Bein auf einer Linie, Rücken lang',
        durationMs: 1250,
      },
      {
        labelDe: 'Aufrichten',
        breath: 'out',
        cueDe: 'Gesäß anspannen und sauber in den Stand führen',
        durationMs: 1100,
      },
    ]),
  },
  'ex-kb-floor-press': {
    exerciseId: 'ex-kb-floor-press',
    slug: 'kettlebell-floor-press',
    accentTone: 'work',
    frames: buildFrames('kettlebell-floor-press', [
      {
        labelDe: 'Boden-Setup',
        breath: 'in',
        cueDe: 'Oberarm im 45°-Winkel, Schulterblätter stabil',
        durationMs: 1100,
      },
      {
        labelDe: 'Hochdrücken',
        breath: 'out',
        cueDe: 'Kugel senkrecht über die Brust drücken',
        durationMs: 1000,
      },
      {
        labelDe: 'Lockout',
        breath: 'hold',
        cueDe: 'Arm gestreckt, Handgelenk gerade über der Schulter',
        durationMs: 1150,
      },
      {
        labelDe: 'Absenken',
        breath: 'in',
        cueDe: 'Ellenbogen kontrolliert bis zum Bodenkontakt senken',
        durationMs: 1100,
      },
    ]),
  },
  'ex-kb-turkish-getup': {
    exerciseId: 'ex-kb-turkish-getup',
    slug: 'half-turkish-get-up',
    accentTone: 'work',
    frames: buildFrames('half-turkish-get-up', [
      {
        labelDe: 'Press am Boden',
        breath: 'out',
        cueDe: 'Kugel gestreckt nach oben, Blick zur Kugel',
        durationMs: 1200,
      },
      {
        labelDe: 'Auf den Ellbogen',
        breath: 'out',
        cueDe: 'Über freien Ellbogen hochrollen, Arm bleibt vertikal',
        durationMs: 1250,
      },
      {
        labelDe: 'Hohe Brücke',
        breath: 'out',
        cueDe: 'Auf freie Hand stützen, Hüfte hochheben',
        durationMs: 1250,
      },
      {
        labelDe: 'Bein durchziehen',
        breath: 'in',
        cueDe: 'Gestrecktes Bein sauber unter Hüfte ins Halbkniestand-Setup',
        durationMs: 1350,
      },
    ]),
  },
  'ex-kb-thruster': {
    exerciseId: 'ex-kb-thruster',
    slug: 'kettlebell-thruster',
    accentTone: 'work',
    frames: buildFrames('kettlebell-thruster', [
      {
        labelDe: 'Rack-Setup',
        breath: 'in',
        cueDe: 'Kugel stabil im Rack, Füße schulterbreit',
        durationMs: 1000,
      },
      {
        labelDe: 'Tiefe Beuge',
        breath: 'in',
        cueDe: 'Kontrolliert tief absenken, Brust aufrecht',
        durationMs: 1050,
      },
      {
        labelDe: 'Explosiver Schub',
        breath: 'out',
        cueDe: 'Schwung aus den Beinen direkt in den Press nutzen',
        durationMs: 900,
      },
      {
        labelDe: 'Überkopf-Lockout',
        breath: 'hold',
        cueDe: 'Arm gestreckt, Core und Gesäß fest anspannen',
        durationMs: 1100,
      },
    ]),
  },
  'ex-kb-suitcase-march': {
    exerciseId: 'ex-kb-suitcase-march',
    slug: 'suitcase-march',
    accentTone: 'work',
    frames: buildFrames('suitcase-march', [
      {
        labelDe: 'Koffer-Stand',
        breath: 'in',
        cueDe: 'Kugel seitlich tragen, Schultern exakt waagerecht',
        durationMs: 1050,
      },
      {
        labelDe: 'Knie links hoch',
        breath: 'out',
        cueDe: 'Knie langsam auf Hüfthöhe, Rumpf kippt nicht weg',
        durationMs: 1100,
      },
      {
        labelDe: 'Ruhig absetzen',
        breath: 'in',
        cueDe: 'Fuß kontrolliert abstellen, Spannung im Core halten',
        durationMs: 1000,
      },
      {
        labelDe: 'Knie rechts hoch',
        breath: 'out',
        cueDe: 'Körper kerzengerade, gleichmäßig weiteratmen',
        durationMs: 1100,
      },
    ]),
  },
  'ex-kb-figure-eight': {
    exerciseId: 'ex-kb-figure-eight',
    slug: 'kettlebell-figure-eight',
    accentTone: 'work',
    frames: buildFrames('kettlebell-figure-eight', [
      {
        labelDe: 'Weites Setup',
        breath: 'in',
        cueDe: 'Hüfte leicht zurück, Rücken gerade, Griff locker',
        durationMs: 950,
      },
      {
        labelDe: 'Durchschwung',
        breath: 'out',
        cueDe: 'Kugel von vorn nach hinten zwischen den Beinen führen',
        durationMs: 950,
      },
      {
        labelDe: 'Übergabe hinten',
        breath: 'in',
        cueDe: 'Sauberer Griffwechsel hinter dem Oberschenkel',
        durationMs: 950,
      },
      {
        labelDe: 'Gegenschwung',
        breath: 'out',
        cueDe: 'Fließend um das andere Bein in die Acht schwingen',
        durationMs: 950,
      },
    ]),
  },

  // ======================== WARM-UP & MOBILITY (4) ========================
  'ex-kb-halo': {
    exerciseId: 'ex-kb-halo',
    slug: 'kettlebell-halo',
    accentTone: 'work',
    frames: buildFrames('kettlebell-halo', [
      {
        labelDe: 'Kopfüber-Griff',
        breath: 'in',
        cueDe: 'Kugel an den Hörnern vor dem Kinn, Rippen unten',
        durationMs: 1100,
      },
      {
        labelDe: 'Seitlich führen',
        breath: 'out',
        cueDe: 'Eng am Ohr vorbei kreisen, Kopf bleibt still',
        durationMs: 1100,
      },
      {
        labelDe: 'Hinter dem Kopf',
        breath: 'in',
        cueDe: 'Schultern öffnen, Nacken lang und entspannt',
        durationMs: 1150,
      },
      {
        labelDe: 'Kreis schließen',
        breath: 'out',
        cueDe: 'Über die Gegenseite kontrolliert nach vorn zurück',
        durationMs: 1100,
      },
    ]),
  },
  'ex-kb-prying-goblet': {
    exerciseId: 'ex-kb-prying-goblet',
    slug: 'prying-goblet-squat',
    accentTone: 'work',
    frames: buildFrames('prying-goblet-squat', [
      {
        labelDe: 'Goblet-Stand',
        breath: 'in',
        cueDe: 'Leichte Kugel vor der Brust, Füße stabil',
        durationMs: 1100,
      },
      {
        labelDe: 'Tiefe Hocke',
        breath: 'out',
        cueDe: 'Zwischen die Fersen sinken, Ellenbogen innen an Knien',
        durationMs: 1200,
      },
      {
        labelDe: 'Öffnen links',
        breath: 'in',
        cueDe: 'Gewicht sanft verlagern, Knie aktiv nach außen drücken',
        durationMs: 1250,
      },
      {
        labelDe: 'Öffnen rechts',
        breath: 'out',
        cueDe: 'Brust stolz aufgerichtet, tief in den Bauch atmen',
        durationMs: 1250,
      },
    ]),
  },
  'ex-cat-cow': {
    exerciseId: 'ex-cat-cow',
    slug: 'katze-kuh-mobilisation',
    accentTone: 'work',
    frames: buildFrames('katze-kuh-mobilisation', [
      {
        labelDe: 'Vierfüßler',
        breath: 'in',
        cueDe: 'Hände unter Schultern, Knie unter der Hüfte',
        durationMs: 1150,
      },
      {
        labelDe: 'Kuh-Position',
        breath: 'in',
        cueDe: 'Brustbein weiten, Blick sanft heben, Rücken sinkt',
        durationMs: 1300,
      },
      {
        labelDe: 'Übergang',
        breath: 'out',
        cueDe: 'Becken einrollen, Wirbel für Wirbel nach oben schieben',
        durationMs: 1150,
      },
      {
        labelDe: 'Katzenbuckel',
        breath: 'out',
        cueDe: 'Hände in die Matte drücken, Nacken locker hängen lassen',
        durationMs: 1300,
      },
    ]),
  },
  'ex-thoracic-open-book': {
    exerciseId: 'ex-thoracic-open-book',
    slug: 'brustwirbel-open-book',
    accentTone: 'work',
    frames: buildFrames('brustwirbel-open-book', [
      {
        labelDe: 'Seitlage',
        breath: 'in',
        cueDe: 'Knie im 90°-Winkel am Boden, Arme vorn gestreckt',
        durationMs: 1200,
      },
      {
        labelDe: 'Arm heben',
        breath: 'in',
        cueDe: 'Oberen Arm senkrecht zur Decke führen, Blick folgt',
        durationMs: 1150,
      },
      {
        labelDe: 'Weit aufdrehen',
        breath: 'out',
        cueDe: 'Brustkorb im Bogen öffnen, Knie bleiben am Boden',
        durationMs: 1350,
      },
      {
        labelDe: 'Ruhig halten',
        breath: 'out',
        cueDe: 'Schulter sanft sinken lassen, lang ausatmen',
        durationMs: 1400,
      },
    ]),
  },

  // ======================== STRETCHING (6) ========================
  'ex-hip-flexor-stretch': {
    exerciseId: 'ex-hip-flexor-stretch',
    slug: 'hueftbeuger-dehnung',
    accentTone: 'stretch',
    frames: buildFrames('hueftbeuger-dehnung', [
      {
        labelDe: 'Halbkniestand',
        breath: 'in',
        cueDe: 'Hinteres Knie weich auf der Matte, Oberkörper aufrecht',
        durationMs: 1200,
      },
      {
        labelDe: 'Becken kippen',
        breath: 'out',
        cueDe: 'Schambein aufrichten, hinteres Gesäß leicht anspannen',
        durationMs: 1250,
      },
      {
        labelDe: 'Sanft vorschieben',
        breath: 'in',
        cueDe: 'Spannung in der Leiste spüren, kein Hohlkreuz',
        durationMs: 1300,
      },
      {
        labelDe: 'Arme strecken',
        breath: 'out',
        cueDe: 'Lang nach oben wachsen, mit dem Ausatmen weicher werden',
        durationMs: 1400,
      },
    ]),
  },
  'ex-worlds-greatest': {
    exerciseId: 'ex-worlds-greatest',
    slug: 'weltbeste-dehnung',
    accentTone: 'stretch',
    frames: buildFrames('weltbeste-dehnung', [
      {
        labelDe: 'Tiefer Lunge',
        breath: 'in',
        cueDe: 'Hände innen neben dem vorderen Fuß, hinteres Bein lang',
        durationMs: 1200,
      },
      {
        labelDe: 'Ellenbogen tief',
        breath: 'in',
        cueDe: 'Inneren Ellenbogen sanft Richtung Knöchel absenken',
        durationMs: 1250,
      },
      {
        labelDe: 'Brust aufdrehen',
        breath: 'out',
        cueDe: 'Arm weit zur Decke öffnen, Blick folgt der Hand',
        durationMs: 1350,
      },
      {
        labelDe: 'Hüfte aufrichten',
        breath: 'out',
        cueDe: 'Hand absetzen, Brust stolz und Hüfte weich halten',
        durationMs: 1250,
      },
    ]),
  },
  'ex-hamstring-fold': {
    exerciseId: 'ex-hamstring-fold',
    slug: 'halbe-vorbeuge-beinbeuger',
    accentTone: 'stretch',
    frames: buildFrames('halbe-vorbeuge-beinbeuger', [
      {
        labelDe: 'Ausfall-Setup',
        breath: 'in',
        cueDe: 'Aus dem Halbkniestand Hände locker neben dem Fuß',
        durationMs: 1150,
      },
      {
        labelDe: 'Bein strecken',
        breath: 'in',
        cueDe: 'Hüfte zurückschieben, vordere Ferse aufstellen, Zehen hoch',
        durationMs: 1250,
      },
      {
        labelDe: 'Langer Rücken',
        breath: 'out',
        cueDe: 'Aus der Hüfte mit geradem Rücken nach vorn neigen',
        durationMs: 1350,
      },
      {
        labelDe: 'Tiefe Dehnung',
        breath: 'out',
        cueDe: 'Mit jedem Ausatmen weicher Richtung Schienbein sinken',
        durationMs: 1400,
      },
    ]),
  },
  'ex-90-90-hip': {
    exerciseId: 'ex-90-90-hip',
    slug: '90-90-hueft-mobilisation',
    accentTone: 'stretch',
    frames: buildFrames('90-90-hueft-mobilisation', [
      {
        labelDe: '90/90-Sitz',
        breath: 'in',
        cueDe: 'Beide Beine im 90°-Winkel ablegen, Rücken aufrecht',
        durationMs: 1200,
      },
      {
        labelDe: 'Vorbeuge',
        breath: 'out',
        cueDe: 'Mit stolzer Brust sanft über das vordere Schienbein neigen',
        durationMs: 1350,
      },
      {
        labelDe: 'Hüftwechsel',
        breath: 'in',
        cueDe: 'Knie kontrolliert aufrichten und zur Gegenseite rotieren',
        durationMs: 1250,
      },
      {
        labelDe: 'Gegenseite',
        breath: 'out',
        cueDe: 'Sauber absetzen, ruhig und tief weiteratmen',
        durationMs: 1350,
      },
    ]),
  },
  'ex-chest-opener': {
    exerciseId: 'ex-chest-opener',
    slug: 'brust-und-schulteroefner',
    accentTone: 'stretch',
    frames: buildFrames('brust-und-schulteroefner', [
      {
        labelDe: 'Bauchlage',
        breath: 'in',
        cueDe: 'Einen Arm im 90°-Winkel seitlich auf Schulterhöhe ablegen',
        durationMs: 1200,
      },
      {
        labelDe: 'Sanft abdrücken',
        breath: 'in',
        cueDe: 'Gegenhand neben der Brust aufstellen und ruhig lösen',
        durationMs: 1200,
      },
      {
        labelDe: 'Seitlich rollen',
        breath: 'out',
        cueDe: 'Körper langsam zur Gegenseite aufdrehen, Schulter weich',
        durationMs: 1350,
      },
      {
        labelDe: 'Sanft lösen',
        breath: 'out',
        cueDe: 'Kontrolliert zurückrollen, Schultern entspannt ablegen',
        durationMs: 1350,
      },
    ]),
  },
  'ex-adductor-rockback': {
    exerciseId: 'ex-adductor-rockback',
    slug: 'adduktoren-rockback',
    accentTone: 'stretch',
    frames: buildFrames('adduktoren-rockback', [
      {
        labelDe: 'Seit-Setup',
        breath: 'in',
        cueDe: 'Ein Bein gestreckt zur Seite ausstellen, Fuß flach',
        durationMs: 1150,
      },
      {
        labelDe: 'Zurücklehnen',
        breath: 'out',
        cueDe: 'Gesäß langsam Richtung Ferse schieben, Rücken neutral',
        durationMs: 1250,
      },
      {
        labelDe: 'Tiefer Rockback',
        breath: 'hold',
        cueDe: 'Dehnung an der Innenseite ruhig halten und atmen',
        durationMs: 1350,
      },
      {
        labelDe: 'Sanft lösen',
        breath: 'in',
        cueDe: 'Kontrolliert nach vorn zurückkommen, Hüfte bleibt weich',
        durationMs: 1200,
      },
    ]),
  },

  // ======================== YOGA (5) ========================
  'ex-downward-dog': {
    exerciseId: 'ex-downward-dog',
    slug: 'herabschauender-hund',
    accentTone: 'stretch',
    frames: buildFrames('herabschauender-hund', [
      {
        labelDe: 'Vierfüßler',
        breath: 'in',
        cueDe: 'Hände schulterbreit, Finger weit gespreizt',
        durationMs: 1200,
      },
      {
        labelDe: 'Hüfte heben',
        breath: 'out',
        cueDe: 'Sitzbeinhöcker hoch zur Decke schieben',
        durationMs: 1150,
      },
      {
        labelDe: 'Rücken strecken',
        breath: 'in',
        cueDe: 'Brust Richtung Oberschenkel, Knie weich',
        durationMs: 1300,
      },
      {
        labelDe: 'Fersen senken',
        breath: 'out',
        cueDe: 'Ruhig atmen, Nacken locker lassen',
        durationMs: 1400,
      },
    ]),
  },
  'ex-pigeon': {
    exerciseId: 'ex-pigeon',
    slug: 'taube-pigeon-stretch',
    accentTone: 'stretch',
    frames: buildFrames('taube-pigeon-stretch', [
      {
        labelDe: 'Einstieg',
        breath: 'in',
        cueDe: 'Vorderes Bein nach vorn bringen, hinteres Bein lang',
        durationMs: 1200,
      },
      {
        labelDe: 'Aufrechte Taube',
        breath: 'in',
        cueDe: 'Schienbein ablegen, Becken parallel zur Matte ausrichten',
        durationMs: 1300,
      },
      {
        labelDe: 'Auf Unterarme',
        breath: 'out',
        cueDe: 'Oberkörper kontrolliert absenken, Hüfte bleibt gerade',
        durationMs: 1350,
      },
      {
        labelDe: 'Entspannt sinken',
        breath: 'out',
        cueDe: 'Stirn ablegen, lange Ausatmungen ins tiefe Gesäß',
        durationMs: 1450,
      },
    ]),
  },
  'ex-childs-pose': {
    exerciseId: 'ex-childs-pose',
    slug: 'kindeshaltung',
    accentTone: 'stretch',
    frames: buildFrames('kindeshaltung', [
      {
        labelDe: 'Vierfüßler',
        breath: 'in',
        cueDe: 'Knie mattenbreit öffnen, große Zehen berühren sich',
        durationMs: 1150,
      },
      {
        labelDe: 'Zurücksinken',
        breath: 'out',
        cueDe: 'Gesäß langsam Richtung Fersen nach hinten führen',
        durationMs: 1250,
      },
      {
        labelDe: 'Arme strecken',
        breath: 'in',
        cueDe: 'Hände weit nach vorn schieben, Rücken wird ganz lang',
        durationMs: 1300,
      },
      {
        labelDe: 'Ruhehaltung',
        breath: 'out',
        cueDe: 'Stirn entspannt ablegen, tief in den Rücken atmen',
        durationMs: 1450,
      },
    ]),
  },
  'ex-cobra-sphinx': {
    exerciseId: 'ex-cobra-sphinx',
    slug: 'sphinx-und-sanfte-kobra',
    accentTone: 'stretch',
    frames: buildFrames('sphinx-und-sanfte-kobra', [
      {
        labelDe: 'Bauchlage',
        breath: 'in',
        cueDe: 'Beine lang ablegen, Stirn kurz entspannen',
        durationMs: 1150,
      },
      {
        labelDe: 'Sphinx aufbauen',
        breath: 'in',
        cueDe: 'Ellenbogen unter die Schultern, Brustbein sanft heben',
        durationMs: 1250,
      },
      {
        labelDe: 'Brust weiten',
        breath: 'out',
        cueDe: 'Unterarme gedanklich zur Hüfte ziehen, Schultern tief',
        durationMs: 1350,
      },
      {
        labelDe: 'Sanfte Kobra',
        breath: 'in',
        cueDe: 'Herzraum weit öffnen, Gesäß locker, Blick geradeaus',
        durationMs: 1400,
      },
    ]),
  },
  'ex-supine-twist': {
    exerciseId: 'ex-supine-twist',
    slug: 'liegender-wirbelsaeulen-twist',
    accentTone: 'stretch',
    frames: buildFrames('liegender-wirbelsaeulen-twist', [
      {
        labelDe: 'Knie heranziehen',
        breath: 'in',
        cueDe: 'In Rückenlage ein Knie sanft Richtung Brust ziehen',
        durationMs: 1200,
      },
      {
        labelDe: 'Drehung starten',
        breath: 'out',
        cueDe: 'Knie langsam über den Körper zur Gegenseite führen',
        durationMs: 1250,
      },
      {
        labelDe: 'Arme öffnen',
        breath: 'in',
        cueDe: 'Beide Schulterblätter schwer in die Matte sinken lassen',
        durationMs: 1350,
      },
      {
        labelDe: 'Weich loslassen',
        breath: 'out',
        cueDe: 'Blick zur Gegenhand, mit jedem Ausatmen entspannen',
        durationMs: 1450,
      },
    ]),
  },
};

export const STOP_MOTION_EXERCISE_IDS = Object.keys(STOP_MOTION_MANIFEST);
