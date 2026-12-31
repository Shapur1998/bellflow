import type {
  MotionPhaseMeta,
  StopMotionExerciseSpec,
  StopMotionFrame,
} from './types';

export type { MotionPhaseMeta, StopMotionExerciseSpec, StopMotionFrame };

function buildFrames(
  slug: string,
  phases: Omit<MotionPhaseMeta, 'index'>[],
): StopMotionFrame[] {
  return phases.map((phase, index) => ({
    index,
    ...phase,
    src: `/exercises/${slug}/frame-${index + 1}.webp`,
  }));
}

export const STOP_MOTION_MANIFEST: Record<string, StopMotionExerciseSpec> = {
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
    ]),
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
        labelDe: 'Fersen sanft senken',
        breath: 'out',
        cueDe: 'Ruhig atmen, Nacken locker lassen',
        durationMs: 1400,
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
};

export const STOP_MOTION_EXERCISE_IDS = Object.keys(STOP_MOTION_MANIFEST);
