import type {
  MotionPhaseMeta,
  StopMotionExerciseSpec,
  StopMotionFrame,
} from './types';

export type { MotionPhaseMeta, StopMotionExerciseSpec, StopMotionFrame };

export const STOP_MOTION_ASSET_VERSION = 3;

function buildFrames(
  slug: string,
  phases: Omit<MotionPhaseMeta, 'index'>[],
  version = STOP_MOTION_ASSET_VERSION,
): StopMotionFrame[] {
  const query = version ? `?v=${version}` : '';
  return phases.map((phase, index) => ({
    index,
    ...phase,
    src: `/exercises/${slug}/frame-${index + 1}.webp${query}`,
  }));
}

export const STOP_MOTION_MANIFEST: Record<string, StopMotionExerciseSpec> = {
  // ======================== KETTLEBELL (19) ========================
  'ex-kb-swing': {
    exerciseId: 'ex-kb-swing',
    slug: 'kettlebell-swing',
    accentTone: 'work',
    frames: buildFrames('kettlebell-swing', [
      {
        labelDe: 'Rückschwung',
        breath: 'in',
        cueDe: 'Hüfte tief zurück, Kugel hoch zwischen die Oberschenkel',
        durationMs: 950,
      },
      {
        labelDe: 'Hüft-Impuls',
        breath: 'out',
        cueDe: 'Hüfte explosiv strecken, Gesäß kraftvoll anspannen',
        durationMs: 800,
      },
      {
        labelDe: 'Float',
        breath: 'out',
        cueDe: 'Kugel schwebt auf Brusthöhe, aufrechte Plank-Spannung',
        durationMs: 950,
      },
      {
        labelDe: 'Rückfall',
        breath: 'in',
        cueDe: 'Arme locker führen, Hüfte sauber nach hinten falten',
        durationMs: 850,
      },
    ]),
  },
  'ex-goblet-squat': {
    exerciseId: 'ex-goblet-squat',
    slug: 'goblet-squat',
    accentTone: 'work',
    frames: buildFrames('goblet-squat', [
      {
        labelDe: 'Goblet-Stand',
        breath: 'in',
        cueDe: 'Kugel eng an der Brust, Schultern tief, stolzer Stand',
        durationMs: 1000,
      },
      {
        labelDe: 'Absenken',
        breath: 'in',
        cueDe: 'Hüfte nach hinten, Knie aktiv über die Zehen öffnen',
        durationMs: 1000,
      },
      {
        labelDe: 'Tiefe Hocke',
        breath: 'hold',
        cueDe: 'Tief zwischen die Fersen, Ellenbogen innen an den Knien',
        durationMs: 1150,
      },
      {
        labelDe: 'Aufstehen',
        breath: 'out',
        cueDe: 'Über den ganzen Fuß explosiv nach oben drücken',
        durationMs: 950,
      },
    ]),
  },
  'ex-clean-press': {
    exerciseId: 'ex-clean-press',
    slug: 'one-arm-clean-and-press',
    accentTone: 'work',
    frames: buildFrames('one-arm-clean-and-press', [
      {
        labelDe: 'Clean-Zug',
        breath: 'in',
        cueDe: 'Hüfte tief, Daumen nach hinten, sauber anziehen',
        durationMs: 950,
      },
      {
        labelDe: 'Rack-Position',
        breath: 'out',
        cueDe: 'Kugel eng am Unterarm, Handgelenk gerade, Core fest',
        durationMs: 1050,
      },
      {
        labelDe: 'Überkopf-Drive',
        breath: 'out',
        cueDe: 'Rippen unten halten, Kugel senkrecht nach oben drücken',
        durationMs: 950,
      },
      {
        labelDe: 'Lockout',
        breath: 'hold',
        cueDe: 'Bizeps am Ohr, Schulter stabil, ganze Linie gespannt',
        durationMs: 1150,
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
        cueDe: 'Breiter Stand, Rücken flach, beide Hände an den Kugeln',
        durationMs: 1000,
      },
      {
        labelDe: 'Zug links',
        breath: 'out',
        cueDe: 'Linken Ellenbogen eng zur Hüfte ziehen, rechts drücken',
        durationMs: 950,
      },
      {
        labelDe: 'Wechsel Mitte',
        breath: 'in',
        cueDe: 'Kugel ruhig absetzen, Hüfte und Rücken bleiben stabil',
        durationMs: 900,
      },
      {
        labelDe: 'Zug rechts',
        breath: 'out',
        cueDe: 'Rechten Ellenbogen eng zurück, Rumpf bleibt gerade',
        durationMs: 950,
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
        cueDe: 'Kugel zwischen den Knöcheln, Lat fest, Rücken lang',
        durationMs: 1050,
      },
      {
        labelDe: 'Anheben',
        breath: 'out',
        cueDe: 'Boden mit den Füßen wegdrücken, Brust stolz anheben',
        durationMs: 950,
      },
      {
        labelDe: 'Lockout',
        breath: 'hold',
        cueDe: 'Aufrecht strecken, Gesäß fest, Schultern tief hinten',
        durationMs: 1100,
      },
      {
        labelDe: 'Absenken',
        breath: 'in',
        cueDe: 'Hüfte sauber nach hinten schieben, kontrolliert tief',
        durationMs: 1000,
      },
    ]),
  },
  'ex-kb-single-arm-swing': {
    exerciseId: 'ex-kb-single-arm-swing',
    slug: 'einarmiger-kettlebell-swing',
    accentTone: 'work',
    frames: buildFrames('einarmiger-kettlebell-swing', [
      {
        labelDe: 'Rückschwung',
        breath: 'in',
        cueDe: 'Kugel hoch zwischen die Beine, Schultern waagerecht',
        durationMs: 950,
      },
      {
        labelDe: 'Hüft-Snap',
        breath: 'out',
        cueDe: 'Hüfte explosiv strecken, freier Arm balanciert mit',
        durationMs: 800,
      },
      {
        labelDe: 'Einarm-Float',
        breath: 'out',
        cueDe: 'Kugel schwebt auf Schulterhöhe, Rumpf gegen Rotation',
        durationMs: 950,
      },
      {
        labelDe: 'Abfangen',
        breath: 'in',
        cueDe: 'Kugel eng fallen lassen, Hüfte wieder sauber falten',
        durationMs: 850,
      },
    ]),
  },
  'ex-kb-rack-lunge': {
    exerciseId: 'ex-kb-rack-lunge',
    slug: 'rack-reverse-lunge',
    accentTone: 'work',
    frames: buildFrames('rack-reverse-lunge', [
      {
        labelDe: 'Rack-Stand',
        breath: 'in',
        cueDe: 'Kugel eng im Rack, Core fest, aufrechter Stand',
        durationMs: 1000,
      },
      {
        labelDe: 'Schritt zurück',
        breath: 'in',
        cueDe: 'Großer kontrollierter Schritt zurück, Brust bleibt stolz',
        durationMs: 950,
      },
      {
        labelDe: 'Tiefer Lunge',
        breath: 'hold',
        cueDe: 'Hinteres Knie knapp über Boden, Oberkörper aufrecht',
        durationMs: 1100,
      },
      {
        labelDe: 'Hochdrücken',
        breath: 'out',
        cueDe: 'Über das vordere Bein kraftvoll in den Stand drücken',
        durationMs: 950,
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
        cueDe: 'Standknie weich, Kugel in der Gegenhand halten',
        durationMs: 1050,
      },
      {
        labelDe: 'Hüftbeuge',
        breath: 'in',
        cueDe: 'Becken bleibt waagerecht, hinteres Bein lang zurück',
        durationMs: 1050,
      },
      {
        labelDe: 'Waage',
        breath: 'hold',
        cueDe: 'Rücken und Bein auf einer Linie, Blick ruhig nach vorn',
        durationMs: 1200,
      },
      {
        labelDe: 'Aufrichten',
        breath: 'out',
        cueDe: 'Gesäß anspannen und sauber in den Stand zurückführen',
        durationMs: 1000,
      },
    ]),
  },
  'ex-kb-floor-press': {
    exerciseId: 'ex-kb-floor-press',
    slug: 'kettlebell-floor-press',
    accentTone: 'work',
    frames: buildFrames('kettlebell-floor-press', [
      {
        labelDe: '45°-Boden-Rack',
        breath: 'in',
        cueDe: 'Oberarm 45° am Boden, Unterarm senkrecht, Schultern fest',
        durationMs: 1050,
      },
      {
        labelDe: 'Hochdrücken',
        breath: 'out',
        cueDe: 'Kugel kontrolliert senkrecht über die Brust drücken',
        durationMs: 950,
      },
      {
        labelDe: 'Lockout',
        breath: 'hold',
        cueDe: 'Arm gestreckt über der Schulter, Handgelenk gerade',
        durationMs: 1100,
      },
      {
        labelDe: 'Absenken',
        breath: 'in',
        cueDe: 'Ellenbogen im 45°-Winkel sanft Richtung Matte führen',
        durationMs: 1000,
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
        cueDe: 'Arm senkrecht nach oben, Blick fest zur Kugel',
        durationMs: 1150,
      },
      {
        labelDe: 'Auf den Ellbogen',
        breath: 'out',
        cueDe: 'Über freien Ellbogen aufrollen, Brust stolz, Arm vertikal',
        durationMs: 1200,
      },
      {
        labelDe: 'Hohe Brücke',
        breath: 'out',
        cueDe: 'Auf freie Hand stützen, Hüfte hoch in die Brücke',
        durationMs: 1200,
      },
      {
        labelDe: 'Bein durchziehen',
        breath: 'in',
        cueDe: 'Gestrecktes Bein sauber unter die Hüfte zum Knie ziehen',
        durationMs: 1300,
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
        cueDe: 'Kugel eng im Rack, Füße schulterbreit, Core fest',
        durationMs: 950,
      },
      {
        labelDe: 'Tiefe Beuge',
        breath: 'in',
        cueDe: 'Kontrolliert tief in die Beuge, Brust bleibt stolz',
        durationMs: 1000,
      },
      {
        labelDe: 'Explosiver Schub',
        breath: 'out',
        cueDe: 'Beinschwung direkt in den Überkopf-Press mitnehmen',
        durationMs: 850,
      },
      {
        labelDe: 'Überkopf-Lockout',
        breath: 'hold',
        cueDe: 'Arm gestreckt am Ohr, Gesäß und Rippen fest',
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
        durationMs: 1000,
      },
      {
        labelDe: 'Knie links hoch',
        breath: 'out',
        cueDe: 'Linkes Knie langsam auf Hüfthöhe, Rumpf kippt nicht',
        durationMs: 1100,
      },
      {
        labelDe: 'Ruhig absetzen',
        breath: 'in',
        cueDe: 'Fuß kontrolliert abstellen, Bauchspannung bleibt aktiv',
        durationMs: 950,
      },
      {
        labelDe: 'Knie rechts hoch',
        breath: 'out',
        cueDe: 'Rechtes Knie hochziehen, Körper kerzengerade halten',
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
        labelDe: 'Schwung links',
        breath: 'in',
        cueDe: 'Tiefe Hüfte, Kugel fließend außen ums linke Bein',
        durationMs: 900,
      },
      {
        labelDe: 'Übergabe Mitte',
        breath: 'out',
        cueDe: 'Kugel sauber zwischen den Beinen nach hinten übergeben',
        durationMs: 900,
      },
      {
        labelDe: 'Schwung rechts',
        breath: 'in',
        cueDe: 'Rechte Hand schwingt dynamisch außen ums rechte Bein',
        durationMs: 900,
      },
      {
        labelDe: 'Rückgabe Mitte',
        breath: 'out',
        cueDe: 'Fließender Griffwechsel zurück in die nächste Acht',
        durationMs: 900,
      },
    ]),
  },
  'ex-kb-high-pull': {
    exerciseId: 'ex-kb-high-pull',
    slug: 'kettlebell-high-pull',
    accentTone: 'work',
    frames: buildFrames('kettlebell-high-pull', [
      {
        labelDe: 'Einarm-Hinge',
        breath: 'in',
        cueDe: 'Hüfte tief zurück, Kugel kraftvoll zwischen die Beine',
        durationMs: 900,
      },
      {
        labelDe: 'Hüft-Antrieb',
        breath: 'out',
        cueDe: 'Hüfte explosiv strecken, Kugel eng nach oben starten',
        durationMs: 800,
      },
      {
        labelDe: 'High-Pull Zug',
        breath: 'out',
        cueDe: 'Ellenbogen hoch und zurück, Schulter bleibt tief',
        durationMs: 900,
      },
      {
        labelDe: 'Ausschwingen',
        breath: 'in',
        cueDe: 'Arm nach vorn lösen und fließend in den Hinge fallen',
        durationMs: 850,
      },
    ]),
  },
  'ex-kb-sumo-deadlift': {
    exerciseId: 'ex-kb-sumo-deadlift',
    slug: 'sumo-kreuzheben',
    accentTone: 'work',
    frames: buildFrames('sumo-kreuzheben', [
      {
        labelDe: 'Sumo-Setup',
        breath: 'in',
        cueDe: 'Sehr weiter Stand, Knie außen, Brust stolz aufrecht',
        durationMs: 1050,
      },
      {
        labelDe: 'Bein-Schub',
        breath: 'out',
        cueDe: 'Boden auseinanderdrücken, Kugel eng am Körper heben',
        durationMs: 950,
      },
      {
        labelDe: 'Sumo-Lockout',
        breath: 'hold',
        cueDe: 'Aufrecht strecken, Gesäß und Innenschenkel fest',
        durationMs: 1100,
      },
      {
        labelDe: 'Kontrolliert tief',
        breath: 'in',
        cueDe: 'Knie weit halten, Hüfte sauber zwischen die Fersen',
        durationMs: 1000,
      },
    ]),
  },
  'ex-kb-split-squat': {
    exerciseId: 'ex-kb-split-squat',
    slug: 'kettlebell-split-squat',
    accentTone: 'work',
    frames: buildFrames('kettlebell-split-squat', [
      {
        labelDe: 'Split-Stand',
        breath: 'in',
        cueDe: 'Stabiler stationärer Ausfallschritt, Kugel eng an der Brust',
        durationMs: 1000,
      },
      {
        labelDe: 'Senkrecht tief',
        breath: 'in',
        cueDe: 'Hüfte wie ein Aufzug gerade absenken, Rumpf aufrecht',
        durationMs: 950,
      },
      {
        labelDe: 'Tiefer Split Squat',
        breath: 'hold',
        cueDe: 'Hinteres Knie knapp über Boden, vorderes Schienbein stabil',
        durationMs: 1150,
      },
      {
        labelDe: 'Kraftvoll hoch',
        breath: 'out',
        cueDe: 'Über den vorderen ganzen Fuß senkrecht nach oben drücken',
        durationMs: 950,
      },
    ]),
  },
  'ex-kb-russian-twist': {
    exerciseId: 'ex-kb-russian-twist',
    slug: 'kettlebell-russian-twist',
    accentTone: 'work',
    frames: buildFrames('kettlebell-russian-twist', [
      {
        labelDe: 'V-Sitz Mitte',
        breath: 'in',
        cueDe: 'Rücken lang, leicht zurücklehnen, Kugel vor der Brust',
        durationMs: 950,
      },
      {
        labelDe: 'Drehung rechts',
        breath: 'out',
        cueDe: 'Brustkorb und Schultern sauber zur rechten Hüfte drehen',
        durationMs: 950,
      },
      {
        labelDe: 'Durch die Mitte',
        breath: 'in',
        cueDe: 'Bauch fest, Kugel kontrolliert über die Mitte führen',
        durationMs: 850,
      },
      {
        labelDe: 'Drehung links',
        breath: 'out',
        cueDe: 'Schultern sauber zur linken Hüfte drehen, Rücken lang',
        durationMs: 950,
      },
    ]),
  },
  'ex-kb-windmill': {
    exerciseId: 'ex-kb-windmill',
    slug: 'kettlebell-windmill',
    accentTone: 'work',
    frames: buildFrames('kettlebell-windmill', [
      {
        labelDe: 'Überkopf-Setup',
        breath: 'in',
        cueDe: 'Füße 45° wegdrehen, Arm senkrecht, Blick zur Kugel',
        durationMs: 1050,
      },
      {
        labelDe: 'Hüfte schieben',
        breath: 'in',
        cueDe: 'Hüfte seitlich ausschieben, Hand am Bein entlang tief',
        durationMs: 1050,
      },
      {
        labelDe: 'Tiefer Windmill',
        breath: 'hold',
        cueDe: 'Brust offen, oberer Arm bleibt wie ein Pfeiler senkrecht',
        durationMs: 1200,
      },
      {
        labelDe: 'Aufrichten',
        breath: 'out',
        cueDe: 'Über schrägen Core und Gesäß kraftvoll hochziehen',
        durationMs: 1050,
      },
    ]),
  },
  'ex-kb-snatch': {
    exerciseId: 'ex-kb-snatch',
    slug: 'kettlebell-snatch',
    accentTone: 'work',
    frames: buildFrames('kettlebell-snatch', [
      {
        labelDe: 'Snatch-Hinge',
        breath: 'in',
        cueDe: 'Tiefer Rückschwung, Hüfte explosiv vorspannen',
        durationMs: 900,
      },
      {
        labelDe: 'Explosiver Zug',
        breath: 'out',
        cueDe: 'Hüft-Snap, Kugel ganz eng am Körper hochreißen',
        durationMs: 750,
      },
      {
        labelDe: 'Durchstechen',
        breath: 'out',
        cueDe: 'Hand rechtzeitig nach oben durch den Griff stechen',
        durationMs: 850,
      },
      {
        labelDe: 'Überkopf-Lockout',
        breath: 'hold',
        cueDe: 'Arm lang am Ohr fixieren, Rippen und Gesäß fest',
        durationMs: 1100,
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
        cueDe: 'Kugel kopfüber an den Hörnern vor dem Kinn, Rippen unten',
        durationMs: 1050,
      },
      {
        labelDe: 'Seitlich führen',
        breath: 'out',
        cueDe: 'Eng am rechten Ohr vorbeikreisen, Kopf bleibt still',
        durationMs: 1000,
      },
      {
        labelDe: 'Hinter dem Kopf',
        breath: 'in',
        cueDe: 'Ellenbogen hoch, Schultern weit öffnen, Nacken lang',
        durationMs: 1100,
      },
      {
        labelDe: 'Kreis schließen',
        breath: 'out',
        cueDe: 'Über das linke Ohr flüssig wieder nach vorn schließen',
        durationMs: 1000,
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
        cueDe: 'Breiter Stand, leichte Kugel eng vor der Brust halten',
        durationMs: 1000,
      },
      {
        labelDe: 'Tiefe Hocke',
        breath: 'out',
        cueDe: 'Tief zwischen die Fersen, Ellenbogen innen an die Knie',
        durationMs: 1150,
      },
      {
        labelDe: 'Öffnen rechts',
        breath: 'in',
        cueDe: 'Gewicht sanft nach rechts verlagern, Knie weit öffnen',
        durationMs: 1200,
      },
      {
        labelDe: 'Öffnen links',
        breath: 'out',
        cueDe: 'Gewicht sanft nach links verlagern, Brust stolz, tief atmen',
        durationMs: 1200,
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
        cueDe: 'Hände unter Schultern, Knie unter Hüfte, Rücken lang',
        durationMs: 1050,
      },
      {
        labelDe: 'Kuh-Position',
        breath: 'in',
        cueDe: 'Brustbein weit nach vorn, Bauch weich sinken lassen',
        durationMs: 1250,
      },
      {
        labelDe: 'Übergang',
        breath: 'out',
        cueDe: 'Becken einrollen, Wirbel für Wirbel nach oben wölben',
        durationMs: 1050,
      },
      {
        labelDe: 'Katzenbuckel',
        breath: 'out',
        cueDe: 'Hände in die Matte drücken, Rücken rund zur Decke',
        durationMs: 1250,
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
        cueDe: 'Knie 90° aufeinander, Arme vorn gestreckt geschlossen',
        durationMs: 1100,
      },
      {
        labelDe: 'Arm heben',
        breath: 'in',
        cueDe: 'Oberen Arm senkrecht zur Decke öffnen, Blick folgt',
        durationMs: 1100,
      },
      {
        labelDe: 'Weit aufdrehen',
        breath: 'out',
        cueDe: 'Brustkorb ganz weit zur Gegenseite, Knie am Boden',
        durationMs: 1300,
      },
      {
        labelDe: 'Halten & schließen',
        breath: 'out',
        cueDe: 'Schulter tief sinken lassen, ruhig zurückgleiten',
        durationMs: 1300,
      },
    ]),
  },

  // ======================== STRETCHING (9) ========================
  'ex-hip-flexor-stretch': {
    exerciseId: 'ex-hip-flexor-stretch',
    slug: 'hueftbeuger-dehnung',
    accentTone: 'stretch',
    frames: buildFrames('hueftbeuger-dehnung', [
      {
        labelDe: 'Halbkniestand',
        breath: 'in',
        cueDe: '90/90-Halbkniestand auf der Matte, Oberkörper aufrecht',
        durationMs: 1150,
      },
      {
        labelDe: 'Becken kippen',
        breath: 'out',
        cueDe: 'Schambein aufrichten, hinteres Gesäß sanft anspannen',
        durationMs: 1200,
      },
      {
        labelDe: 'Vorschieben',
        breath: 'in',
        cueDe: 'Becken sanft nach vorn gleiten, Dehnung in der Leiste',
        durationMs: 1250,
      },
      {
        labelDe: 'Lang strecken',
        breath: 'out',
        cueDe: 'Gleichseitigen Arm hoch strecken, weich ausatmen',
        durationMs: 1350,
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
        cueDe: 'Hände innen am vorderen Fuß, hinteres Bein lang aktiv',
        durationMs: 1150,
      },
      {
        labelDe: 'Ellenbogen tief',
        breath: 'in',
        cueDe: 'Inneren Ellenbogen weich Richtung Knöchel absenken',
        durationMs: 1200,
      },
      {
        labelDe: 'Brust aufdrehen',
        breath: 'out',
        cueDe: 'Arm weit zur Decke öffnen, Blick folgt der Hand',
        durationMs: 1350,
      },
      {
        labelDe: 'Zurückfließen',
        breath: 'out',
        cueDe: 'Arm fließend im Bogen zurückführen, Hüfte bleibt tief',
        durationMs: 1200,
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
        durationMs: 1100,
      },
      {
        labelDe: 'Bein strecken',
        breath: 'in',
        cueDe: 'Hüfte zurück, Ferse aufstellen, Zehen locker hoch',
        durationMs: 1200,
      },
      {
        labelDe: 'Langer Rücken',
        breath: 'out',
        cueDe: 'Mit geradem Rücken aus der Hüfte sanft nach vorn',
        durationMs: 1300,
      },
      {
        labelDe: 'Tiefe Dehnung',
        breath: 'out',
        cueDe: 'Rücken bleibt lang, weich Richtung Schienbein atmen',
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
        cueDe: 'Beide Beine im 90°-Winkel ablegen, Wirbelsäule lang',
        durationMs: 1150,
      },
      {
        labelDe: 'Stolze Vorbeuge',
        breath: 'out',
        cueDe: 'Mit geradem Rücken sanft über das vordere Schienbein',
        durationMs: 1350,
      },
      {
        labelDe: 'Hüftwechsel',
        breath: 'in',
        cueDe: 'Knie kontrolliert heben und zur Gegenseite drehen',
        durationMs: 1200,
      },
      {
        labelDe: 'Gegenseite',
        breath: 'out',
        cueDe: 'Sauber absetzen, tief und ruhig weiteratmen',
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
        labelDe: 'Bauchlage T-Arm',
        breath: 'in',
        cueDe: 'Einen Arm im 90°-Winkel seitlich auf Schulterhöhe ablegen',
        durationMs: 1150,
      },
      {
        labelDe: 'Sanft abdrücken',
        breath: 'in',
        cueDe: 'Mit der Gegenhand leicht lösen, Schulter bleibt liegen',
        durationMs: 1150,
      },
      {
        labelDe: 'Seitlich öffnen',
        breath: 'out',
        cueDe: 'Weich zur Seite rollen, angenehme Brustdehnung halten',
        durationMs: 1400,
      },
      {
        labelDe: 'Sanft lösen',
        breath: 'out',
        cueDe: 'Kontrolliert zurückrollen und Schultern weich lösen',
        durationMs: 1250,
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
        durationMs: 1100,
      },
      {
        labelDe: 'Zurückgleiten',
        breath: 'out',
        cueDe: 'Rücken neutral, Gesäß langsam Richtung Ferse schieben',
        durationMs: 1200,
      },
      {
        labelDe: 'Tiefer Rockback',
        breath: 'hold',
        cueDe: 'Dehnung an der Innenseite ruhig halten und atmen',
        durationMs: 1350,
      },
      {
        labelDe: 'Sanft vorrollen',
        breath: 'in',
        cueDe: 'Fließend nach vorn zurückkommen, Hüfte bleibt weich',
        durationMs: 1150,
      },
    ]),
  },
  'ex-straddle-fold': {
    exerciseId: 'ex-straddle-fold',
    slug: 'graetsch-vorbeuge',
    accentTone: 'stretch',
    frames: buildFrames('graetsch-vorbeuge', [
      {
        labelDe: 'Aufrechte Grätsche',
        breath: 'in',
        cueDe: 'Beine weit öffnen, Zehen zeigen locker nach oben',
        durationMs: 1150,
      },
      {
        labelDe: 'Hüft-Hinge',
        breath: 'in',
        cueDe: 'Aus der Hüfte mit langem Rücken sanft nach vorn',
        durationMs: 1200,
      },
      {
        labelDe: 'Tiefe Vorbeuge',
        breath: 'out',
        cueDe: 'Unterarme locker ablegen, tief in die Innenschenkel atmen',
        durationMs: 1400,
      },
      {
        labelDe: 'Ruhig aufrichten',
        breath: 'out',
        cueDe: 'Hände sanft zurückwandern, entspannt aufrichten',
        durationMs: 1200,
      },
    ]),
  },
  'ex-kneeling-quad-stretch': {
    exerciseId: 'ex-kneeling-quad-stretch',
    slug: 'kniende-quadrizeps-dehnung',
    accentTone: 'stretch',
    frames: buildFrames('kniende-quadrizeps-dehnung', [
      {
        labelDe: 'Halbkniestand',
        breath: 'in',
        cueDe: 'Weich auf dem hinteren Knie, vordere Hand stützt stabil',
        durationMs: 1150,
      },
      {
        labelDe: 'Fuß greifen',
        breath: 'in',
        cueDe: 'Hinteres Knie beugen und sanft am Fußrücken greifen',
        durationMs: 1200,
      },
      {
        labelDe: 'Quadrizeps dehnen',
        breath: 'out',
        cueDe: 'Brust stolz aufrichten, Ferse weich Richtung Gesäß',
        durationMs: 1400,
      },
      {
        labelDe: 'Sanft lösen',
        breath: 'out',
        cueDe: 'Fuß kontrolliert und ohne Schwung wieder absetzen',
        durationMs: 1200,
      },
    ]),
  },
  'ex-figure-four-glute': {
    exerciseId: 'ex-figure-four-glute',
    slug: 'liegende-figur-4-dehnung',
    accentTone: 'stretch',
    frames: buildFrames('liegende-figur-4-dehnung', [
      {
        labelDe: 'Figur-4 Setup',
        breath: 'in',
        cueDe: 'Außenknöchel oberhalb des Knies ablegen, Fuß leicht flexen',
        durationMs: 1150,
      },
      {
        labelDe: 'Bein umfassen',
        breath: 'in',
        cueDe: 'Unteres Bein abheben und sanft um den Oberschenkel greifen',
        durationMs: 1200,
      },
      {
        labelDe: 'Tiefe Dehnung',
        breath: 'out',
        cueDe: 'Oberschenkel sanft heranziehen, Schultern schwer am Boden',
        durationMs: 1450,
      },
      {
        labelDe: 'Sanft lösen',
        breath: 'out',
        cueDe: 'Hände weich lösen und Fuß kontrolliert Richtung Matte',
        durationMs: 1200,
      },
    ]),
  },

  // ======================== YOGA (6) ========================
  'ex-downward-dog': {
    exerciseId: 'ex-downward-dog',
    slug: 'herabschauender-hund',
    accentTone: 'stretch',
    frames: buildFrames('herabschauender-hund', [
      {
        labelDe: 'Vierfüßler',
        breath: 'in',
        cueDe: 'Hände schulterbreit mit gespreizten Fingern, Zehen aufstellen',
        durationMs: 1100,
      },
      {
        labelDe: 'Hüfte heben',
        breath: 'out',
        cueDe: 'Knie lösen und Sitzbeinhöcker hoch nach hinten schieben',
        durationMs: 1100,
      },
      {
        labelDe: 'Langer Rücken',
        breath: 'in',
        cueDe: 'Wirbelsäule lang strecken, Brust weich zu den Oberschenkeln',
        durationMs: 1300,
      },
      {
        labelDe: 'Fersen treten',
        breath: 'out',
        cueDe: 'Fersen abwechselnd sanft Richtung Matte treten, Nacken frei',
        durationMs: 1350,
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
        cueDe: 'Vorderes Knie sanft nach vorn holen, hinteres Bein lang',
        durationMs: 1150,
      },
      {
        labelDe: 'Aufrechte Taube',
        breath: 'in',
        cueDe: 'Schienbein ablegen, Becken gerade ausrichten, Brust stolz',
        durationMs: 1250,
      },
      {
        labelDe: 'Auf Unterarme',
        breath: 'out',
        cueDe: 'Oberkörper ruhig auf die Unterarme senken, Hüfte bleibt gerade',
        durationMs: 1350,
      },
      {
        labelDe: 'Entspannt sinken',
        breath: 'out',
        cueDe: 'Stirn weich ablegen, lange Ausatmungen ins tiefe Gesäß',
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
        labelDe: 'Weiter Vierfüßler',
        breath: 'in',
        cueDe: 'Knie mattenbreit öffnen, große Zehen berühren sich',
        durationMs: 1100,
      },
      {
        labelDe: 'Zurücksinken',
        breath: 'out',
        cueDe: 'Gesäß langsam Richtung Fersen nach hinten gleiten lassen',
        durationMs: 1200,
      },
      {
        labelDe: 'Arme strecken',
        breath: 'in',
        cueDe: 'Fingerspitzen weit nach vorn schieben, Rücken ganz lang',
        durationMs: 1300,
      },
      {
        labelDe: 'Ruhehaltung',
        breath: 'out',
        cueDe: 'Stirn entspannt ablegen, tief in den unteren Rücken atmen',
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
        cueDe: 'Beine lang ablegen, Stirn kurz ruhig entspannen',
        durationMs: 1100,
      },
      {
        labelDe: 'Sphinx aufbauen',
        breath: 'in',
        cueDe: 'Ellenbogen unter die Schultern, Brustbein sanft heben',
        durationMs: 1200,
      },
      {
        labelDe: 'Brust weiten',
        breath: 'out',
        cueDe: 'Unterarme gedanklich zur Hüfte ziehen, Schultern tief',
        durationMs: 1300,
      },
      {
        labelDe: 'Sanfte Kobra',
        breath: 'in',
        cueDe: 'Hände unter Schultern, Herzraum weich öffnen, Gesäß locker',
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
        cueDe: 'In Rückenlage ein Knie weich Richtung Brust ziehen',
        durationMs: 1150,
      },
      {
        labelDe: 'Drehung starten',
        breath: 'out',
        cueDe: 'Knie langsam über den Körper zur Gegenseite führen',
        durationMs: 1200,
      },
      {
        labelDe: 'Weit öffnen',
        breath: 'in',
        cueDe: 'Beide Schulterblätter schwer in die Matte sinken lassen',
        durationMs: 1350,
      },
      {
        labelDe: 'Weich loslassen',
        breath: 'out',
        cueDe: 'Mit jedem Ausatmen tiefer entspannen und ruhig lösen',
        durationMs: 1450,
      },
    ]),
  },
  'ex-thread-the-needle': {
    exerciseId: 'ex-thread-the-needle',
    slug: 'nadeloehr-stretch',
    accentTone: 'stretch',
    frames: buildFrames('nadeloehr-stretch', [
      {
        labelDe: 'Brust öffnen',
        breath: 'in',
        cueDe: 'Aus dem Vierfüßler einen Arm weit zur Decke öffnen',
        durationMs: 1150,
      },
      {
        labelDe: 'Durchfädeln',
        breath: 'out',
        cueDe: 'Arm fließend unter dem Stützarm hindurch zur Seite schieben',
        durationMs: 1200,
      },
      {
        labelDe: 'Schulter ablegen',
        breath: 'out',
        cueDe: 'Schulter und Schläfe weich ablegen, Hüfte bleibt zentriert',
        durationMs: 1450,
      },
      {
        labelDe: 'Sanft aufrichten',
        breath: 'in',
        cueDe: 'Über die Stützhand ruhig lösen und Arm zurückführen',
        durationMs: 1150,
      },
    ]),
  },
  // ======================== ARDA MOBILITY ERWEITERUNG (+2 V3) ========================
  'ex-ankle-circles': {
    exerciseId: 'ex-ankle-circles',
    slug: 'fussgelenk-kreisen',
    accentTone: 'stretch',
    frames: buildFrames('fussgelenk-kreisen', [
      {
        labelDe: 'Zehen anziehen',
        breath: 'in',
        cueDe: 'Entspannt liegen, beide Füße kräftig zum Schienbein flexen',
        durationMs: 1100,
      },
      {
        labelDe: 'Kreisen rechts',
        breath: 'out',
        cueDe: '15 große Kreise aus dem Fußgelenk im Uhrzeigersinn',
        durationMs: 1200,
      },
      {
        labelDe: 'Kreisen links',
        breath: 'in',
        cueDe: '15 große Kreise sauber gegen den Uhrzeigersinn',
        durationMs: 1200,
      },
      {
        labelDe: 'Lang strecken',
        breath: 'out',
        cueDe: '15× im Wechsel Zehen maximal lang nach vorn ausstrecken',
        durationMs: 1150,
      },
    ]),
  },
  'ex-seated-pike-fold': {
    exerciseId: 'ex-seated-pike-fold',
    slug: 'sitzende-vorbeuge-beinbeuger',
    accentTone: 'stretch',
    frames: buildFrames('sitzende-vorbeuge-beinbeuger', [
      {
        labelDe: 'Aufrechter Sitz',
        breath: 'in',
        cueDe: 'Beine geschlossen durchstrecken, Zehen aktiv anziehen',
        durationMs: 1150,
      },
      {
        labelDe: 'Langer Vorbeuge-Start',
        breath: 'in',
        cueDe: 'Aus der Hüfte mit langem Rücken nach vorn greifen',
        durationMs: 1200,
      },
      {
        labelDe: 'Tiefe Vorbeuge',
        breath: 'out',
        cueDe: 'Knie gestreckt lassen, ruhig in die Beinrückseite atmen',
        durationMs: 1450,
      },
      {
        labelDe: 'Sanft lösen',
        breath: 'in',
        cueDe: 'Kontrolliert aufrichten und kurz weich nachspüren',
        durationMs: 1150,
      },
    ]),
  },
};

export const STOP_MOTION_EXERCISE_IDS = Object.keys(STOP_MOTION_MANIFEST);
