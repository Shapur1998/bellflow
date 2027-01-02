import argon2 from 'argon2';
import { count, eq } from 'drizzle-orm';
import type { AppConfig } from '../config.js';
import type { BellFlowDb } from './index.js';
import {
  authAccounts,
  exercises,
  profileExerciseWeights,
  profiles,
  workoutBlockExercises,
  workoutBlocks,
  workouts,
} from './schema.js';

export const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

interface SeedExercise {
  id: string;
  slug: string;
  nameDe: string;
  shortCue: string;
  category: 'kettlebell' | 'stretching' | 'yoga' | 'warmup';
  difficulty: 'easy' | 'medium' | 'hard';
  isUnilateral: boolean;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  whyGood: string;
  instructions: {
    steps: string[];
    breathing: string;
    commonMistakes: string[];
  };
  weightA: { kg: number | null; doubleKb?: boolean };
  weightB: { kg: number | null; doubleKb?: boolean };
}

interface SeedWorkoutBlock {
  id: string;
  orderIndex: number;
  title: string;
  blockType: 'interval' | 'emom' | 'hold' | 'free';
  rounds: number;
  workSec: number;
  restSec: number;
  roundRestSec: number;
  switchSec: number;
  unilateralMode: 'sequential_sides' | 'alternate_rounds';
  exercises: Array<{ id: string; exerciseId: string; notes?: string }>;
}

interface SeedWorkout {
  id: string;
  title: string;
  description: string;
  isFavorite: boolean;
  blocks: SeedWorkoutBlock[];
}

export const STARTER_EXERCISES: SeedExercise[] = [
  // ======================== KETTLEBELL (19) ========================
  {
    id: 'ex-kb-swing',
    slug: 'kettlebell-swing',
    nameDe: 'Kettlebell Swing',
    shortCue: 'Hüfte explosiv strecken, Rücken neutral',
    category: 'kettlebell',
    difficulty: 'medium',
    isUnilateral: false,
    primaryMuscles: ['glutes', 'hamstrings'],
    secondaryMuscles: ['core', 'lower_back', 'shoulders'],
    whyGood: 'Der König für Hüftkraft, Ausdauer und eine starke hintere Muskelkette.',
    instructions: {
      steps: [
        'Schulterbreiter Stand, Kettlebell eine Fußlänge vor dir.',
        'Hüfte nach hinten schieben (Hinge), Rücken lang, Kugel zwischen die Beine ziehen.',
        'Hüfte explosiv strecken, Gesäß und Bauch fest anspannen — Arme bleiben locker.',
      ],
      breathing: 'Beim Rückschwung einatmen, im Hüftimpuls kraftvoll ausatmen.',
      commonMistakes: ['Kniebeuge statt Hüftbeuge', 'Mit den Armen hochziehen', 'Ins Hohlkreuz fallen'],
    },
    weightA: { kg: 16 },
    weightB: { kg: 12 },
  },
  {
    id: 'ex-goblet-squat',
    slug: 'goblet-squat',
    nameDe: 'Goblet Squat',
    shortCue: 'Brust stolz, Knie aktiv nach außen',
    category: 'kettlebell',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['quads', 'glutes'],
    secondaryMuscles: ['core', 'upper_back'],
    whyGood: 'Stärkt Beine und Rumpf und verbessert gleichzeitig deine tiefe Kniebeugen-Mobilität.',
    instructions: {
      steps: [
        'Kettlebell eng an den Hörnern vor der Brust halten, Ellenbogen nach unten.',
        'Kontrolliert tief zwischen die Fersen absenken, Brust bleibt aufrecht.',
        'Über den ganzen Fuß kräftig nach oben drücken.',
      ],
      breathing: 'Vor dem Absinken tief in den Bauch einatmen, beim Aufstehen ausatmen.',
      commonMistakes: ['Fersen heben ab', 'Knie kippen nach innen', 'Oberkörper fällt nach vorn'],
    },
    weightA: { kg: 16 },
    weightB: { kg: 10 },
  },
  {
    id: 'ex-clean-press',
    slug: 'one-arm-clean-and-press',
    nameDe: 'One-Arm Clean & Press',
    shortCue: 'Rack stabil, sauber über Kopf drücken',
    category: 'kettlebell',
    difficulty: 'medium',
    isUnilateral: true,
    primaryMuscles: ['shoulders', 'core'],
    secondaryMuscles: ['glutes', 'arms', 'upper_back'],
    whyGood: 'Einseitige Überkopfkraft mit maximaler Rumpfstabilität.',
    instructions: {
      steps: [
        'Kugel sauber in die Rack-Position vor der Schulter bringen (Handgelenk gerade).',
        'Gesäß und Bauch fest anspannen, Kettlebell senkrecht über Kopf drücken.',
        'Kontrolliert zurück ins Rack absenken.',
      ],
      breathing: 'Beim Drücken kräftig ausatmen, beim Absenken einatmen.',
      commonMistakes: ['Ins Hohlkreuz ausweichen', 'Handgelenk abknicken', 'Schulter zum Ohr ziehen'],
    },
    weightA: { kg: 12 },
    weightB: { kg: 8 },
  },
  {
    id: 'ex-gorilla-row',
    slug: 'gorilla-row',
    nameDe: 'Gorilla Row',
    shortCue: 'Rücken flach, Ellenbogen eng zur Hüfte',
    category: 'kettlebell',
    difficulty: 'medium',
    isUnilateral: false,
    primaryMuscles: ['upper_back', 'lats'],
    secondaryMuscles: ['core', 'hamstrings', 'arms'],
    whyGood: 'Kräftigt den oberen Rücken und entlastet verspannte Schreibtisch-Schultern.',
    instructions: {
      steps: [
        'Breiter Stand, Hüfte tief nach hinten, gerader Rücken.',
        'Kettlebell eng am Körper Richtung Hüfte ziehen, Schulterblatt aktiv nach hinten.',
        'Kontrolliert absetzen und fließend Seiten wechseln.',
      ],
      breathing: 'Beim Zug ausatmen, beim Absenken einatmen.',
      commonMistakes: ['Rücken rundet ein', 'Rumpf rotiert stark mit'],
    },
    weightA: { kg: 12, doubleKb: true },
    weightB: { kg: 8, doubleKb: true },
  },
  {
    id: 'ex-kb-deadlift',
    slug: 'kettlebell-deadlift',
    nameDe: 'Kettlebell Kreuzheben',
    shortCue: 'Schultern zurück, Hüfte sauber nach hinten',
    category: 'kettlebell',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['hamstrings', 'glutes'],
    secondaryMuscles: ['lower_back', 'core'],
    whyGood: 'Sicherer Kraftaufbau für den gesamten Rücken und eine saubere Hüftbeuge.',
    instructions: {
      steps: [
        'Kettlebell direkt zwischen den Knöcheln positionieren.',
        'Hüfte zurückschieben, Schienbeine fast senkrecht, Lat anspannen.',
        'Boden mit den Füßen wegdrücken und aufrecht stehen.',
      ],
      breathing: 'Unten einatmen und Spannung aufbauen, beim Aufrichten ausatmen.',
      commonMistakes: ['Rundrücken beim Anheben', 'Zu weit vor den Füßen greifen'],
    },
    weightA: { kg: 20 },
    weightB: { kg: 14 },
  },
  {
    id: 'ex-kb-single-arm-swing',
    slug: 'einarmiger-kettlebell-swing',
    nameDe: 'Einarmiger Kettlebell Swing',
    shortCue: 'Schultern gerade halten, Hüfte schnellt',
    category: 'kettlebell',
    difficulty: 'medium',
    isUnilateral: true,
    primaryMuscles: ['glutes', 'hamstrings'],
    secondaryMuscles: ['core', 'arms', 'lower_back'],
    whyGood: 'Trainiert Anti-Rotation im Core, Griffkraft und explosive Hüftstreckung zugleich.',
    instructions: {
      steps: [
        'Kugel einarmig greifen, Schultern bleiben auf einer Höhe parallel zum Boden.',
        'Kräftigen Hüft-Hinge ausführen, freier Arm schwingt zur Balance mit.',
        'Hüfte explosiv strecken und Kugel auf Brusthöhe aufschweben lassen.',
      ],
      breathing: 'Im Rückschwung einatmen, beim Hüft-Snap scharf ausatmen.',
      commonMistakes: ['Schulter dreht nach vorn auf', 'Kugel zu tief zwischen den Knien'],
    },
    weightA: { kg: 16 },
    weightB: { kg: 10 },
  },
  {
    id: 'ex-kb-rack-lunge',
    slug: 'rack-reverse-lunge',
    nameDe: 'Rack Reverse Lunge',
    shortCue: 'Aufrecht bleiben, kontrolliert tief setzen',
    category: 'kettlebell',
    difficulty: 'medium',
    isUnilateral: true,
    primaryMuscles: ['quads', 'glutes'],
    secondaryMuscles: ['core', 'hamstrings', 'calves'],
    whyGood: 'Kräftigt jedes Bein ausgeglichen, schont die Knie und fordert die Rumpfspannung.',
    instructions: {
      steps: [
        'Kettlebell eng in die Rack-Position legen, Bauch fest.',
        'Einen großen kontrollierten Schritt nach hinten setzen, hinteres Knie sanft Richtung Boden.',
        'Über das vordere Bein kraftvoll in den Stand zurückdrücken.',
      ],
      breathing: 'Beim Zurücksteigen einatmen, beim Hochdrücken ausatmen.',
      commonMistakes: ['Zu kurzer Schritt nach hinten', 'Vorderes Knie kippt nach innen'],
    },
    weightA: { kg: 14 },
    weightB: { kg: 10 },
  },
  {
    id: 'ex-kb-single-leg-rdl',
    slug: 'einbeiniges-kreuzheben',
    nameDe: 'Einbeiniges Kreuzheben (RDL)',
    shortCue: 'Becken gerade, hinteres Bein lang strecken',
    category: 'kettlebell',
    difficulty: 'hard',
    isUnilateral: true,
    primaryMuscles: ['hamstrings', 'glutes'],
    secondaryMuscles: ['core', 'lower_back', 'calves'],
    whyGood: 'Perfekt für Balance, stabile Sprunggelenke und eine verletzungsresistente Beinrückseite.',
    instructions: {
      steps: [
        'Kettlebell in der Hand gegenüber dem Standbein halten, Standknie minimal gebeugt.',
        'Oberkörper und hinteres Bein wie eine Waage parallel nach vorn neigen.',
        'Gesäß anspannen und sauber in den aufrechten Stand zurückführen.',
      ],
      breathing: 'Beim Absenken ruhig einatmen, beim Aufrichten ausatmen.',
      commonMistakes: ['Hüfte dreht seitlich auf', 'Rücken wird rund'],
    },
    weightA: { kg: 14 },
    weightB: { kg: 10 },
  },
  {
    id: 'ex-kb-floor-press',
    slug: 'kettlebell-floor-press',
    nameDe: 'Kettlebell Floor Press',
    shortCue: 'Ellenbogen 45 Grad, sauber hochdrücken',
    category: 'kettlebell',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['chest', 'arms'],
    secondaryMuscles: ['shoulders', 'core'],
    whyGood: 'Schulterschonende Druckkraft für Brust und Trizeps — sicher vom Boden ohne Bank.',
    instructions: {
      steps: [
        'In Rückenlage auf die Matte rollen, Beine angewinkelt oder lang, Schulterblätter stabil.',
        'Kugel kontrolliert senkrecht über die Brust drücken, Handgelenk bleibt gerade.',
        'Oberarm sanft bis zum Bodenkontakt im 45°-Winkel absenken.',
      ],
      breathing: 'Beim Drücken ausatmen, beim kontrollierten Absenken einatmen.',
      commonMistakes: ['Ellenbogen auf 90° abspreizen', 'Oberarm unkontrolliert fallen lassen'],
    },
    weightA: { kg: 16 },
    weightB: { kg: 10 },
  },
  {
    id: 'ex-kb-turkish-getup',
    slug: 'half-turkish-get-up',
    nameDe: 'Half Turkish Get-Up',
    shortCue: 'Blick zur Kugel, Arm bleibt senkrecht',
    category: 'kettlebell',
    difficulty: 'hard',
    isUnilateral: true,
    primaryMuscles: ['core', 'shoulders'],
    secondaryMuscles: ['glutes', 'arms', 'upper_back'],
    whyGood: 'Das ultimative Ganzkörper-Stabilitätstraining für gesunde Schultern und Rumpfkontrolle.',
    instructions: {
      steps: [
        'In Rückenlage ein Bein aufstellen, gleichseitigen Arm mit Kugel senkrecht nach oben strecken.',
        'Über den freien Ellenbogen auf die Hand aufrichten und Hüfte hoch in die Brücke drücken.',
        'Stufe für Stufe kontrolliert zurück in die Rückenlage abrollen.',
      ],
      breathing: 'Ruhige, kontrollierte Bauchatmung — bei jedem Übergang kurz ausatmen.',
      commonMistakes: ['Arm über Kopf knickt ein', 'Mit Schwung hochreißen statt kontrolliert rollen'],
    },
    weightA: { kg: 12 },
    weightB: { kg: 8 },
  },
  {
    id: 'ex-kb-thruster',
    slug: 'kettlebell-thruster',
    nameDe: 'Kettlebell Thruster',
    shortCue: 'Tief beugen, Schwung direkt nach oben',
    category: 'kettlebell',
    difficulty: 'hard',
    isUnilateral: true,
    primaryMuscles: ['quads', 'shoulders'],
    secondaryMuscles: ['glutes', 'core', 'arms'],
    whyGood: 'Kombiniert Kniebeuge und Überkopfdrücken zu einem intensiven Stoffwechsel-Booster.',
    instructions: {
      steps: [
        'Kettlebell im Rack halten, tief in eine saubere Kniebeuge absenken.',
        'Explosiv aufstehen und den Beinimpuls nutzen, um die Kugel über Kopf zu drücken.',
        'Kontrolliert ins Rack zurückführen und fließend in die nächste Beuge gehen.',
      ],
      breathing: 'Beim Beugen einatmen, beim kraftvollen Hochdrücken ausatmen.',
      commonMistakes: ['Zu früh aus den Armen drücken', 'Knie fallen beim Aufstehen nach innen'],
    },
    weightA: { kg: 12 },
    weightB: { kg: 8 },
  },
  {
    id: 'ex-kb-suitcase-march',
    slug: 'suitcase-march',
    nameDe: 'Suitcase March (Core Carry)',
    shortCue: 'Körper kerzengerade, Knie langsam heben',
    category: 'kettlebell',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['core', 'arms'],
    secondaryMuscles: ['shoulders', 'glutes', 'hip_flexors'],
    whyGood: 'Stärkt die tiefe seitliche Bauchmuskulatur und Griffkraft selbst auf kleinstem Raum.',
    instructions: {
      steps: [
        'Kettlebell seitlich wie einen schweren Koffer halten, Schultern waagerecht.',
        'Rumpf fest anspannen, ohne zur Seite wegzukippen.',
        'Abwechselnd langsam ein Knie bis auf Hüfthöhe anheben und kontrolliert absetzen.',
      ],
      breathing: 'Gleichmäßig unter leichter Bauchspannung weiteratmen.',
      commonMistakes: ['Zur belasteten Seite kippen', 'Zu hastig marschieren'],
    },
    weightA: { kg: 20 },
    weightB: { kg: 12 },
  },
  {
    id: 'ex-kb-figure-eight',
    slug: 'kettlebell-figure-eight',
    nameDe: 'Kettlebell Figure-8',
    shortCue: 'Rücken stabil, Kugel fließend übergeben',
    category: 'kettlebell',
    difficulty: 'medium',
    isUnilateral: false,
    primaryMuscles: ['core', 'glutes'],
    secondaryMuscles: ['hamstrings', 'arms', 'adductors'],
    whyGood: 'Dynamische Koordination für Rumpf, Hüfte und Griffwechsel ohne Pause.',
    instructions: {
      steps: [
        'Etwas weiter als schulterbreit stehen, Hüfte leicht nach hinten gebeugt.',
        'Kettlebell in einer liegenden Acht von vorn nach hinten zwischen den Beinen übergeben.',
        'Rumpf bleibt stabil, Übergabe erfolgt sauber hinter dem Oberschenkel.',
      ],
      breathing: 'Rhythmisch bei jedem Richtungswechsel ausatmen.',
      commonMistakes: ['Rücken rundet ab', 'Zu aufrecht stehen ohne Hüftspannung'],
    },
    weightA: { kg: 12 },
    weightB: { kg: 8 },
  },
  {
    id: 'ex-kb-high-pull',
    slug: 'kettlebell-high-pull',
    nameDe: 'Kettlebell High Pull',
    shortCue: 'Hüftimpuls nutzen, Ellenbogen hoch zurück',
    category: 'kettlebell',
    difficulty: 'medium',
    isUnilateral: true,
    primaryMuscles: ['upper_back', 'shoulders', 'glutes'],
    secondaryMuscles: ['hamstrings', 'core', 'arms'],
    whyGood: 'Explosiver Kraftzug für oberen Rücken, hintere Schultern und eine dynamische Hüftstreckung.',
    instructions: {
      steps: [
        'Einarmiger Swing-Start: Kugel kraftvoll zwischen die Beine ziehen und Hüfte explosiv strecken.',
        'Auf Brusthöhe den Ellenbogen aktiv hoch und nach hinten ziehen, Schulter bleibt tief.',
        'Arm nach vorn ausschwingen lassen und fließend in den nächsten Hüft-Hinge übergehen.',
      ],
      breathing: 'Beim Rückschwung einatmen, beim explosiven Hüft- und Ellenbogenzug scharf ausatmen.',
      commonMistakes: ['Schulter zum Ohr hochziehen', 'Kugel nur aus dem Arm statt aus der Hüfte reißen'],
    },
    weightA: { kg: 14 },
    weightB: { kg: 10 },
  },
  {
    id: 'ex-kb-sumo-deadlift',
    slug: 'sumo-kreuzheben',
    nameDe: 'Sumo Kreuzheben',
    shortCue: 'Weiter Stand, Knie außen, Brust stolz',
    category: 'kettlebell',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['glutes', 'adductors'],
    secondaryMuscles: ['quads', 'hamstrings', 'core'],
    whyGood: 'Trifft Gesäß und Innenschenkel besonders intensiv und entlastet durch den aufrechteren Rücken die Lendenwirbelsäule.',
    instructions: {
      steps: [
        'Deutlich weiter als schulterbreit stehen, Fußspitzen etwa 30° nach außen drehen, Kugel mittig zwischen den Fersen.',
        'Hüfte tief nach hinten schieben, Knie aktiv über die Fußspitzen nach außen drücken, Rücken lang.',
        'Füße kräftig in den Boden stemmen, aufrecht strecken und Gesäß oben fest anspannen.',
      ],
      breathing: 'Unten tief einatmen und Spannung aufbauen, beim Aufrichten kräftig ausatmen.',
      commonMistakes: ['Knie kippen nach innen', 'Hüfte schießt schneller hoch als die Schultern'],
    },
    weightA: { kg: 20 },
    weightB: { kg: 14 },
  },
  {
    id: 'ex-kb-split-squat',
    slug: 'kettlebell-split-squat',
    nameDe: 'Kettlebell Split Squat',
    shortCue: 'Stationärer Ausfallschritt, senkrecht tief',
    category: 'kettlebell',
    difficulty: 'medium',
    isUnilateral: true,
    primaryMuscles: ['quads', 'glutes'],
    secondaryMuscles: ['core', 'hamstrings', 'calves'],
    whyGood: 'Gezielter einseitiger Bein- und Gesäßaufbau ohne Schrittwechsel — stabil, kniefreundlich und maximal effektiv.',
    instructions: {
      steps: [
        'Kettlebell eng vor der Brust halten (Goblet-Griff), großen stabilen Ausfallschritt auf der Stelle einnehmen.',
        'Hinteres Knie kontrolliert senkrecht Richtung Boden absenken, Oberkörper bleibt aufrecht.',
        'Über den vorderen ganzen Fuß kraftvoll nach oben drücken, ohne das vordere Knie nach innen kippen zu lassen.',
      ],
      breathing: 'Beim Absenken ruhig einatmen, beim Hochdrücken ausatmen.',
      commonMistakes: ['Zu schmaler Stand wie auf einem Drahtseil', 'Oberkörper kippt nach vorn'],
    },
    weightA: { kg: 16 },
    weightB: { kg: 10 },
  },
  {
    id: 'ex-kb-russian-twist',
    slug: 'kettlebell-russian-twist',
    nameDe: 'Kettlebell Russian Twist',
    shortCue: 'Brust stolz, sauber aus dem Rumpf drehen',
    category: 'kettlebell',
    difficulty: 'medium',
    isUnilateral: false,
    primaryMuscles: ['core'],
    secondaryMuscles: ['hip_flexors', 'shoulders', 'arms'],
    whyGood: 'Trainiert schräge Bauchmuskeln und Rotationskontrolle intensiv direkt auf der Matte.',
    instructions: {
      steps: [
        'Auf der Matte sitzen, Rücken lang und leicht zurücklehnen, Fersen am Boden oder leicht angehoben.',
        'Kettlebell mit beiden Händen vor dem Brustbein halten, Bauch fest anspannen.',
        'Oberkörper und Schultern kontrolliert von Seite zu Seite drehen — Blick folgt der Kugel.',
      ],
      breathing: 'Bei jeder Drehung zur Seite rhythmisch ausatmen, über die Mitte kurz einatmen.',
      commonMistakes: ['Rücken rund einfallen lassen', 'Nur die Arme schwenken statt die Brust zu drehen'],
    },
    weightA: { kg: 10 },
    weightB: { kg: 6 },
  },
  {
    id: 'ex-kb-windmill',
    slug: 'kettlebell-windmill',
    nameDe: 'Kettlebell Windmill',
    shortCue: 'Blick zur Kugel, Hüfte seitlich ausschieben',
    category: 'kettlebell',
    difficulty: 'hard',
    isUnilateral: true,
    primaryMuscles: ['core', 'shoulders'],
    secondaryMuscles: ['hamstrings', 'glutes', 'thoracic'],
    whyGood: 'Vereint schräge Rumpfkraft, Überkopf-Schulterstabilität und tiefe Hüft- sowie Beinrückseiten-Mobilität.',
    instructions: {
      steps: [
        'Kettlebell über Kopf sicher fixieren, beide Füße etwa 45° von der beladenen Seite wegdrehen.',
        'Blick fest an der Kugel lassen, Hüfte zur beladenen Seite ausschieben und freie Hand innen am vorderen Bein entlangführen.',
        'Über Gesäß und seitlichen Core kraftvoll in den aufrechten Stand zurückführen — Arm bleibt stets senkrecht.',
      ],
      breathing: 'Beim kontrollierten Absenken einatmen, beim Aufrichten kraftvoll ausatmen.',
      commonMistakes: ['Blick von der Kugel abwenden', 'Oberen Arm abknicken oder nach vorn fallen lassen'],
    },
    weightA: { kg: 12 },
    weightB: { kg: 8 },
  },
  {
    id: 'ex-kb-snatch',
    slug: 'kettlebell-snatch',
    nameDe: 'Kettlebell Snatch',
    shortCue: 'Explosiver Hüft-Snap, oben weich durchstechen',
    category: 'kettlebell',
    difficulty: 'hard',
    isUnilateral: true,
    primaryMuscles: ['glutes', 'shoulders', 'upper_back'],
    secondaryMuscles: ['hamstrings', 'core', 'arms'],
    whyGood: 'Die Königsdisziplin für Ganzkörper-Schnellkraft, Kondition und dynamische Überkopfstabilität.',
    instructions: {
      steps: [
        'Kugel kraftvoll zwischen die Beine schwingen und Hüfte explosiv strecken.',
        'Kugel eng am Körper über den High-Pull nach oben ziehen und kurz vor dem Scheitelpunkt die Hand nach oben durch den Griff stechen.',
        'Oben im stabilen Lockout kurz fixieren, dann kontrolliert über das Rack zurück in den Rückschwung abkippen.',
      ],
      breathing: 'Im Rückschwung einatmen, beim explosiven Hüft-Snap und Lockout scharf ausatmen.',
      commonMistakes: ['Kugel im weiten Bogen schlagen lassen', 'Hart auf den Unterarm knallen statt durchzustechen'],
    },
    weightA: { kg: 14 },
    weightB: { kg: 8 },
  },

  // ======================== WARM-UP & MOBILITY (4) ========================
  {
    id: 'ex-kb-halo',
    slug: 'kettlebell-halo',
    nameDe: 'Kettlebell Halo',
    shortCue: 'Rippen unten, eng um den Kopf kreisen',
    category: 'warmup',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['shoulders', 'thoracic'],
    secondaryMuscles: ['core', 'upper_back'],
    whyGood: 'Mobilisiert Schultern und Brustwirbelsäule optimal vor jedem KB-Block.',
    instructions: {
      steps: [
        'Kettlebell kopfüber an den Hörnern vor dem Kinn halten.',
        'Langsam und kontrolliert eng um den Kopf kreisen, Kopf bleibt still.',
        'Nach jeder Umdrehung Richtung wechseln.',
      ],
      breathing: 'Ruhig und gleichmäßig weiteratmen.',
      commonMistakes: ['Kopf weicht der Kugel aus', 'Rippenbogen klappt auf'],
    },
    weightA: { kg: 10 },
    weightB: { kg: 6 },
  },
  {
    id: 'ex-kb-prying-goblet',
    slug: 'prying-goblet-squat',
    nameDe: 'Prying Goblet Squat',
    shortCue: 'Tief sitzen, Ellenbogen öffnen die Knie',
    category: 'warmup',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['adductors', 'quads'],
    secondaryMuscles: ['glutes', 'hip_flexors', 'thoracic'],
    whyGood: 'Öffnet Hüfte, Innenschenkel und Sprunggelenke ideal vor Kniebeugen und Swings.',
    instructions: {
      steps: [
        'Leichte Kettlebell vor der Brust halten und tief in die Hocke sinken.',
        'Ellenbogen innen an die Knie legen und sanft nach außen drücken.',
        'Gewicht langsam von Fuß zu Fuß verlagern, Brust bleibt stolz aufgerichtet.',
      ],
      breathing: 'Tief in den Bauch atmen und in der tiefen Hocke entspannen.',
      commonMistakes: ['Fersen heben stark ab', 'Rücken sackt rund zusammen'],
    },
    weightA: { kg: 10 },
    weightB: { kg: 6 },
  },
  {
    id: 'ex-cat-cow',
    slug: 'katze-kuh-mobilisation',
    nameDe: 'Katze-Kuh Mobilisation',
    shortCue: 'Wirbel für Wirbel fließend bewegen',
    category: 'warmup',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['thoracic', 'lower_back'],
    secondaryMuscles: ['core', 'shoulders'],
    whyGood: 'Macht die gesamte Wirbelsäule geschmeidig und löst Morgen- oder Bürosteifheit.',
    instructions: {
      steps: [
        'Vierfüßlerstand: Hände unter den Schultern, Knie unter der Hüfte.',
        'Beim Einatmen Brustbein weiten und Rücken sanft in ein leichtes Hohlkreuz sinken lassen.',
        'Beim Ausatmen Hände in die Matte schieben und Rücken rund zur Decke wölben.',
      ],
      breathing: 'Bewegung strikt im Takt der ruhigen Nasenatmung führen.',
      commonMistakes: ['Zu schnell durchhetzen', 'Nacken überstrecken'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-thoracic-open-book',
    slug: 'brustwirbel-open-book',
    nameDe: 'Brustwirbel Open Book',
    shortCue: 'Knie am Boden, Brust weit aufdrehen',
    category: 'warmup',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['thoracic', 'chest'],
    secondaryMuscles: ['shoulders', 'upper_back'],
    whyGood: 'Verbessert die Rotation der Brustwirbelsäule — perfekt vor Überkopfdrücken.',
    instructions: {
      steps: [
        'Seitlage mit im 90°-Winkel angewinkelten Knien, Arme vorn gestreckt aufeinander.',
        'Oberen Arm im weiten Bogen über den Körper zur Gegenseite öffnen.',
        'Knie bleiben stabil am Boden, Blick folgt der öffnenden Hand.',
      ],
      breathing: 'Beim Öffnen tief und lang ausatmen.',
      commonMistakes: ['Oberes Knie hebt vom Boden ab'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },

  // ======================== STRETCHING (9) ========================
  {
    id: 'ex-hip-flexor-stretch',
    slug: 'hueftbeuger-dehnung',
    nameDe: 'Hüftbeuger-Dehnung',
    shortCue: 'Becken kippen, Gesäß hinten leicht aktiv',
    category: 'stretching',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['hip_flexors'],
    secondaryMuscles: ['quads', 'core'],
    whyGood: 'Öffnet verkürzte Hüftbeuger nach Swings und langem Sitzen.',
    instructions: {
      steps: [
        'Halbkniestand, hinteres Knie weich auf der Matte.',
        'Schambein leicht nach vorn aufrichten (Gesäß hinten sanft anspannen).',
        'Sanft nach vorn schieben bis zur angenehmen Dehnung in der Leiste.',
      ],
      breathing: 'Tief einatmen, mit jedem langen Ausatmen weicher einsinken.',
      commonMistakes: ['Ins Hohlkreuz kippen statt Becken aufzurichten'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-worlds-greatest',
    slug: 'weltbeste-dehnung',
    nameDe: 'Weltbeste Dehnung',
    shortCue: 'Hüfte tief, Brust weit zur Decke öffnen',
    category: 'stretching',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['hip_flexors', 'thoracic'],
    secondaryMuscles: ['hamstrings', 'glutes', 'shoulders'],
    whyGood: 'Mobilisiert Hüfte, Beinrückseite und Brustwirbelsäule in einer einzigen fließenden Position.',
    instructions: {
      steps: [
        'Tiefer Ausfallschritt, beide Hände innen neben dem vorderen Fuß.',
        'Inneren Ellenbogen Richtung Boden senken, dann denselben Arm weit zur Decke aufdrehen.',
        'Blick folgt entspannt der oberen Hand.',
      ],
      breathing: 'Beim Aufdrehen tief ausatmen, beim Absenken einatmen.',
      commonMistakes: ['Hinteres Bein knickt schlaff ein', 'Schulter nach oben ziehen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-hamstring-fold',
    slug: 'halbe-vorbeuge-beinbeuger',
    nameDe: 'Halbe Vorbeuge (Beinbeuger)',
    shortCue: 'Rücken lang, Brust sanft zum Schienbein',
    category: 'stretching',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['hamstrings', 'calves'],
    secondaryMuscles: ['lower_back', 'glutes'],
    whyGood: 'Löst Spannung in der gesamten Beinrückseite nach Kreuzheben und Swings.',
    instructions: {
      steps: [
        'Aus dem Halbkniestand das vordere Bein strecken, Ferse aufstellen, Zehen locker hoch.',
        'Mit langem geradem Rücken aus der Hüfte sanft nach vorn neigen.',
        'Dehnung an der Rückseite des Oberschenkels ruhig halten.',
      ],
      breathing: 'Langsam einatmen, beim Ausatmen Millimeter für Millimeter weicher werden.',
      commonMistakes: ['Rücken krümmen um tiefer zu kommen', 'Knie schmerzhaft durchdrücken'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-90-90-hip',
    slug: '90-90-hueft-mobilisation',
    nameDe: '90/90 Hüft-Dehnung',
    shortCue: 'Brust stolz, sanft über vorderes Bein',
    category: 'stretching',
    difficulty: 'medium',
    isUnilateral: true,
    primaryMuscles: ['glutes', 'hip_flexors'],
    secondaryMuscles: ['adductors', 'lower_back'],
    whyGood: 'Trainiert Innen- und Außenrotation der Hüfte gleichzeitig für tiefe, schmerzfreie Squats.',
    instructions: {
      steps: [
        'Auf der Matte sitzen: vorderes und hinteres Bein jeweils im 90°-Winkel ablegen.',
        'Wirbelsäule aufrichten und mit langem Rücken leicht über das vordere Schienbein neigen.',
        'Dehnung im äußeren Gesäß ruhig halten und entspannt atmen.',
      ],
      breathing: 'Ruhig durch die Nase ein- und lang durch den Mund ausatmen.',
      commonMistakes: ['Oberkörper rund einfallen lassen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-chest-opener',
    slug: 'brust-und-schulteroefner',
    nameDe: 'Brust- & Schulteröffner',
    shortCue: 'Arm flach ablegen, Schulter sanft öffnen',
    category: 'stretching',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['chest', 'shoulders'],
    secondaryMuscles: ['thoracic', 'arms'],
    whyGood: 'Dehnt verkürzte Brustmuskeln und vordere Schultern nach Schreibtischarbeit und Presses.',
    instructions: {
      steps: [
        'In Bauchlage einen Arm im 90°-Winkel seitlich auf Schulterhöhe ablegen.',
        'Mit der anderen Hand sanft vom Boden abdrücken und den Körper leicht zur Gegenseite rollen.',
        'Angenehme Dehnung in Brust und vorderer Schulter ruhig halten.',
      ],
      breathing: 'Tief in den Brustkorb einatmen, beim Ausatmen loslassen.',
      commonMistakes: ['Zu stark aufdrehen bis es in der Schulter sticht'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-adductor-rockback',
    slug: 'adduktoren-rockback',
    nameDe: 'Adduktoren Rockback',
    shortCue: 'Fuß flach, Gesäß ruhig nach hinten',
    category: 'stretching',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['adductors'],
    secondaryMuscles: ['hip_flexors', 'hamstrings'],
    whyGood: 'Löst Verspannungen der Oberschenkel-Innenseite und verbessert deinen Stand bei Squats.',
    instructions: {
      steps: [
        'Aus dem Vierfüßlerstand ein Bein gestreckt zur Seite ausstellen, Fuß flach am Boden.',
        'Rücken neutral halten und Gesäß langsam Richtung hintere Ferse schieben.',
        'In der angenehmen Dehnung halten oder sanft vor und zurück wippen.',
      ],
      breathing: 'Gleichmäßig und tief in die Hüfte atmen.',
      commonMistakes: ['Unteren Rücken stark einrunden'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-straddle-fold',
    slug: 'graetsch-vorbeuge',
    nameDe: 'Grätsch-Vorbeuge',
    shortCue: 'Beine weit, langer Rücken sanft nach vorn',
    category: 'stretching',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['adductors', 'hamstrings'],
    secondaryMuscles: ['lower_back', 'calves'],
    whyGood: 'Öffnet Oberschenkel-Innenseiten und Beinrückseiten wohltuend nach Squats, Sumo-Kreuzheben und Swings.',
    instructions: {
      steps: [
        'Aufrecht auf der Matte sitzen und beide Beine weit in eine angenehme Grätsche öffnen, Zehen zeigen locker nach oben.',
        'Wirbelsäule lang aufrichten und Hände vor dem Becken auf die Matte setzen.',
        'Aus der Hüfte mit geradem Rücken langsam nach vorn wandern und die Dehnung ruhig halten.',
      ],
      breathing: 'Beim Einatmen den Rücken verlängern, beim langen Ausatmen Millimeter für Millimeter weicher einsinken.',
      commonMistakes: ['Füße nach innen kippen lassen', 'Rundrücken erzwingen statt aus der Hüfte zu beugen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-kneeling-quad-stretch',
    slug: 'kniende-quadrizeps-dehnung',
    nameDe: 'Kniende Quadrizeps-Dehnung',
    shortCue: 'Becken stabil, Ferse sanft zum Gesäß',
    category: 'stretching',
    difficulty: 'medium',
    isUnilateral: true,
    primaryMuscles: ['quads', 'hip_flexors'],
    secondaryMuscles: ['core'],
    whyGood: 'Dehnt die gesamte Oberschenkel-Vorderseite und entlastet Knie sowie Hüfte nach intensiven Bein-Sessions.',
    instructions: {
      steps: [
        'Aus dem tiefen Halbkniestand auf der Matte das hintere Knie weich ablegen und vordere Hand auf dem Oberschenkel abstützen.',
        'Hinteres Knie beugen, Fuß anheben und mit der gleichseitigen oder gegenüberliegenden Hand sanft am Fußrücken greifen.',
        'Becken leicht aufgerichtet halten, Brust stolz und Ferse kontrolliert Richtung Gesäß führen.',
      ],
      breathing: 'Ruhig einatmen, mit jedem Ausatmen die Spannung im vorderen Oberschenkel loslassen.',
      commonMistakes: ['Stark ins Hohlkreuz kippen', 'Mit Schwung am Fuß reißen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-figure-four-glute',
    slug: 'liegende-figur-4-dehnung',
    nameDe: 'Liegende Figur-4 Gesäß-Dehnung',
    shortCue: 'Kopf schwer, Oberschenkel sanft heranziehen',
    category: 'stretching',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['glutes'],
    secondaryMuscles: ['hamstrings', 'lower_back', 'hip_flexors'],
    whyGood: 'Knieschonende, tiefenwirksame Entlastung für Gesäß und Piriformis ganz entspannt aus der Rückenlage.',
    instructions: {
      steps: [
        'In Rückenlage beide Beine anstellen, dann den rechten Außenknöchel oberhalb des linken Knies ablegen.',
        'Mit beiden Händen durch das entstandene Dreieck um die Rückseite des linken Oberschenkels greifen.',
        'Oberschenkel sanft Richtung Brust ziehen, während Schultern, Kopf und Kreuzbein entspannt auf der Matte liegen.',
      ],
      breathing: 'Langsam durch die Nase ein- und tief in die gedehnte Gesäßhälfte ausatmen.',
      commonMistakes: ['Kopf und Schultern verkrampft von der Matte abheben', 'Gekreuzten Fuß schlaff hängen lassen statt leicht zu flexen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-deep-squat-hold',
    slug: 'tiefe-hocke-hold',
    nameDe: 'Tiefe Hocke (Squat Hold)',
    shortCue: 'Fersen flach, Rücken gerade, Gewicht weich verlagern',
    category: 'stretching',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['hip_flexors', 'calves'],
    secondaryMuscles: ['adductors', 'glutes', 'lower_back'],
    whyGood: 'Öffnet Sprunggelenke, Achillessehne und tiefe Hüfte gleichzeitig — das beste Fundament für freie Beweglichkeit.',
    instructions: {
      steps: [
        'Etwas weiter als schulterbreit hinstellen, Zehen leicht nach außen drehen und tief in die Hocke sinken.',
        'Füße komplett flach am Boden halten (falls die Fersen abheben, locker vorn festhalten) und Wirbelsäule stolz aufrichten.',
        'Ellenbogen sanft innen an die Knie legen und ab und zu ruhig etwas Gewicht aufs rechte und linke Bein verlagern.',
      ],
      breathing: 'Langsam und tief in den Bauch atmen, Schultern locker fallen lassen.',
      commonMistakes: ['Fersen dauerhaft abheben lassen', 'Oberkörper stark einrunden statt lang zu bleiben'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-shin-ankle-sit',
    slug: 'fersensitz-schienbein-dehnung',
    nameDe: 'Fersensitz (Schienbein & Sprunggelenk)',
    shortCue: 'Füße parallel flach, ruhig nach hinten neigen',
    category: 'stretching',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['calves', 'quads'],
    secondaryMuscles: ['hip_flexors'],
    whyGood: 'Dehnt vordere Schienbeinmuskulatur und Sprunggelenke — super wohltuend für Kniegesundheit und Läufer.',
    instructions: {
      steps: [
        'Auf die Matte knien und das Gesäß kontrolliert auf den Fersen ablegen.',
        'Darauf achten, dass die Fußrücken gerade und parallel nebeneinander flach liegen — Füße nicht überkreuzen.',
        'Aufrecht sitzen bleiben oder bei Bedarf sanft leicht nach hinten neigen bzw. leicht von links nach rechts wiegen.',
      ],
      breathing: 'Entspannt und gleichmäßig atmen, nicht in den Sprunggelenken verkrampfen.',
      commonMistakes: ['Füße hinten übereinander kreuzen', 'Zu ruckartig nach hinten lehnen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-toe-sit-stretch',
    slug: 'zehensitz-fusssohlen-dehnung',
    nameDe: 'Zehensitz (Fußsohle & Zehen)',
    shortCue: 'Zehen aufstellen, Gewicht ruhig auf die Fersen',
    category: 'stretching',
    difficulty: 'medium',
    isUnilateral: false,
    primaryMuscles: ['calves'],
    secondaryMuscles: ['quads'],
    whyGood: 'Dehnt Fußsohlen, Plantarfaszie, Bänder und Zehengelenke — stärkt das Fundament ab dem ersten Schritt.',
    instructions: {
      steps: [
        'Aus dem Vierfüßler alle Zehen aktiv auf der Matte aufstellen, sodass die Fersen senkrecht nach oben zeigen.',
        'Hände zurück zu den Knien wandern und das Körpergewicht langsam aufrecht auf die aufgestellten Fersen verlagern.',
        'Wenn der Druck nach einiger Zeit zu intensiv wird, kurz für 1–2 Sekunden nach vorn entlasten und wieder hineinsetzen.',
      ],
      breathing: 'Ruhig ausatmen und den Zug unter der Fußsohle weich zulassen.',
      commonMistakes: ['Kleinen Zeh vergessen mit aufzustellen', 'Zähne zusammenbeißen statt kurz Druck rauszunehmen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-ankle-circles',
    slug: 'fussgelenk-kreisen',
    nameDe: 'Liegendes Fußgelenk-Kreisen',
    shortCue: 'Große Kreise: 15× rechts, 15× links, 15× Flex/Point',
    category: 'stretching',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['calves'],
    secondaryMuscles: ['hamstrings'],
    whyGood: 'Mobilisiert beide Sprunggelenke über den vollen Bewegungsradius ganz ohne Körperlast — ideal auch morgens oder abends.',
    instructions: {
      steps: [
        'Entspannt auf den Rücken legen, Beine lang ausstrecken und Hände locker auf dem Bauch oder neben dem Körper ablegen.',
        'Beide Füße sauber über die volle Range of Motion 15× in eine Richtung und 15× in die Gegenrichtung kreisen.',
        'Anschließend 15× kraftvoll die Zehen maximal zum Schienbein anziehen und komplett lang nach vorn ausstrecken.',
      ],
      breathing: 'Ruhig und fließend im eigenen Tempo weiteratmen.',
      commonMistakes: ['Nur winzige schnelle Kreise statt voller Bewegung', 'Ganze Beine mitdrehen statt aus dem Fußgelenk zu arbeiten'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-seated-pike-fold',
    slug: 'sitzende-vorbeuge-beinbeuger',
    nameDe: 'Sitzende Vorbeuge (Beinbeuger)',
    shortCue: 'Knie gestreckt zusammen, Zehen anziehen, ruhig vorlehnen',
    category: 'stretching',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['hamstrings'],
    secondaryMuscles: ['calves', 'lower_back'],
    whyGood: 'Essentielle Dehnung für die komplette Beinrückseite und Waden — schafft spürbar mehr Länge in der hinteren Kette.',
    instructions: {
      steps: [
        'Aufrecht auf die Matte setzen, beide Beine komplett durchgestreckt und geschlossen nach vorn legen.',
        'Knie gestreckt halten (nicht anwinkeln) und beide Zehenspitzen aktiv Richtung Schienbein anziehen.',
        'Oberkörper langsam und kontrolliert nach vorn Richtung Füße lehnen und entspannt in der Dehnung atmen.',
      ],
      breathing: 'Mit jedem ruhigen Ausatmen ein kleines Stück weicher nach vorn sinken.',
      commonMistakes: ['Knie hoch anwinkeln, um weiter vorzukommen', 'Hektisch nachfedern statt ruhig zu halten'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-frog-stretch',
    slug: 'frosch-dehnung',
    nameDe: 'Frosch-Dehnung (Leiste & Adduktoren)',
    shortCue: 'Rücken gerade, Fußinnenseiten flach, Hüfte zurückschieben',
    category: 'stretching',
    difficulty: 'medium',
    isUnilateral: false,
    primaryMuscles: ['adductors'],
    secondaryMuscles: ['hip_flexors', 'glutes'],
    whyGood: 'Öffnet tiefe Leiste, Oberschenkelinnenseiten und Hüftgelenk intensiv — perfekt für tiefe Squats und Hüftfreiheit.',
    instructions: {
      steps: [
        'Auf alle Viere gehen, Knie so weit wie angenehm auseinanderschieben und Unterschenkel parallel ausrichten.',
        'Füße nach außen drehen, sodass die Fußinnenseiten wie bei einem Innenseitenpass flach am Boden liegen.',
        'Auf die Unterarme sinken, Wirbelsäule gerade halten und die Hüfte sanft Richtung Fersen nach hinten drücken (bei starker Spannung kurz lösen).',
      ],
      breathing: 'Lange tiefe Ausatmungen direkt in die Leiste schicken, nie verkrampfen.',
      commonMistakes: ['Ins Hohlkreuz durchhängen', 'Füße hinten zusammenführen statt parallel mit flacher Innenseite'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-gate-pose-stretch',
    slug: 'kniende-seitbeuge-adduktoren',
    nameDe: 'Kniende Seitbeuge (Adduktoren)',
    shortCue: 'Bein seitlich strecken, Hüfte vorn, zum Bein neigen',
    category: 'stretching',
    difficulty: 'medium',
    isUnilateral: true,
    primaryMuscles: ['adductors', 'hamstrings'],
    secondaryMuscles: ['lats', 'core', 'hip_flexors'],
    whyGood: 'Verbindet Adduktoren- und Beinrückseiten-Dehnung mit einer tiefen seitlichen Öffnung von Rumpf und Flanke.',
    instructions: {
      steps: [
        'In den Kniestand kommen und ein Bein komplett durchgestreckt zur Seite ausstellen; der Fuß zeigt parallel nach vorn.',
        'Hüfte aktiv nach vorn ausgerichtet und stabil im Core halten (Gesäß nicht nach hinten absetzen).',
        'Oberkörper langsam zur Seite des gestreckten Beins neigen und den Gegenarm weit über Kopf ziehen, um die Dehnung zu vertiefen.',
      ],
      breathing: 'Weit in die gedehnte Flanke ein- und weich in die Innenseite ausatmen.',
      commonMistakes: ['Hüfte nach hinten ausweichen lassen', 'Ausgestrecktes Bein im Knie einknicken'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-90-90-hip-lift',
    slug: '90-90-hueft-lift',
    nameDe: '90/90 Hüft-Lift (Aktiv)',
    shortCue: 'Aufrecht im 90/90-Sitz, hinteres Bein 15× aktiv anheben',
    category: 'stretching',
    difficulty: 'medium',
    isUnilateral: true,
    primaryMuscles: ['glutes', 'hip_flexors'],
    secondaryMuscles: ['adductors', 'core'],
    whyGood: 'Stärkt die aktive Hüft-Innenrotation und Gesäßmuskulatur direkt aus der Endposition — echter Gamechanger für steife Hüften.',
    instructions: {
      steps: [
        'Im 90/90-Sitz aufrecht hinsetzen (vorderes und hinteres Bein je 90° angewinkelt) und seitlich stabil mit der Hand abstützen.',
        'Spannung in Hüfte und seitlichem Gesäß aufbauen und das hintere Knie/Bein kontrolliert einige Zentimeter vom Boden anheben.',
        'Sauber 15 Wiederholungen pro Seite ausführen — auch wenige Millimeter Lift trainieren genau die richtige Muskulatur.',
      ],
      breathing: 'Beim Anheben gezielt ausatmen, beim kontrollierten Absenken einatmen.',
      commonMistakes: ['Mit dem Oberkörper wild zur Seite wegkippen statt aus der Hüfte zu heben', 'Mit Schwung reißen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-couch-stretch-wall',
    slug: 'couch-stretch-wand',
    nameDe: 'Couch Stretch an der Wand',
    shortCue: 'Knie an die Wand, langsam aufrichten, Brust stolz',
    category: 'stretching',
    difficulty: 'medium',
    isUnilateral: true,
    primaryMuscles: ['quads', 'hip_flexors'],
    secondaryMuscles: ['glutes', 'core'],
    whyGood: 'Ardas Alltime-Favorite und Medizin für die Knie: öffnet tiefen Hüftbeuger und gesamten vorderen Oberschenkel.',
    instructions: {
      steps: [
        'Direkt vor einer Wand knien, ein Knie ganz nah an die Wand schieben und das Schienbein senkrecht an der Wand nach oben anlegen.',
        'Das andere Bein stabil vorn aufstellen und den Oberkörper erst nur so weit aufrichten, wie die Dehnung gut kontrollierbar bleibt.',
        'Schrittweise stolz aufrichten (Endziel: Schultern nähern sich der Wand), Gesäß leicht anspannen und ruhig mindestens 30–45s halten.',
      ],
      breathing: 'Sehr ruhig und langsam ausatmen — vorsichtig herantasten und nie in Schmerz erzwingen.',
      commonMistakes: ['Zu schnell ins Hohlkreuz aufrichten', 'Atem anhalten statt weich loszulassen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },

  // ======================== YOGA (6) ========================
  {
    id: 'ex-downward-dog',
    slug: 'herabschauender-hund',
    nameDe: 'Herabschauender Hund',
    shortCue: 'Hände schieben, Rücken lang, Fersen weich',
    category: 'yoga',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['hamstrings', 'calves'],
    secondaryMuscles: ['shoulders', 'upper_back'],
    whyGood: 'Streckt die gesamte Körperrückseite und beruhigt den Puls nach dem Training.',
    instructions: {
      steps: [
        'Hände schulterbreit fest in die Matte drücken, Finger weit gespreizt.',
        'Sitzbeinhöcker hoch zur Decke schieben, Knie bei Bedarf leicht gebeugt lassen.',
        'Nacken locker lassen, Fersen abwechselnd sanft Richtung Boden bewegen.',
      ],
      breathing: 'Langsam durch die Nase ein- und doppelt so lang ausatmen.',
      commonMistakes: ['Rücken rund für gestreckte Beine', 'Gewicht zu weit nach vorn'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-pigeon',
    slug: 'taube-pigeon-stretch',
    nameDe: 'Taube (Pigeon Stretch)',
    shortCue: 'Hüfte gerade halten, Schultern loslassen',
    category: 'yoga',
    difficulty: 'medium',
    isUnilateral: true,
    primaryMuscles: ['glutes', 'hip_flexors'],
    secondaryMuscles: ['lower_back', 'adductors'],
    whyGood: 'Intensive, wohltuende Entlastung für tiefes Gesäß und unteren Rücken nach Kettlebell-Sessions.',
    instructions: {
      steps: [
        'Vorderes Knie angewinkelt ablegen, hinteres Bein lang nach hinten ausstrecken.',
        'Becken möglichst parallel zur Matte ausrichten.',
        'Auf den Unterarmen oder gestreckten Armen entspannt verweilen.',
      ],
      breathing: 'Lange ruhige Ausatmungen direkt in die Dehnung schicken.',
      commonMistakes: ['Seitlich auf die Gesäßhälfte wegkippen', 'Ziehen im vorderen Knie'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-childs-pose',
    slug: 'kindeshaltung',
    nameDe: 'Kindeshaltung',
    shortCue: 'Gesäß zu Fersen, tief in den Rücken atmen',
    category: 'yoga',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['lower_back', 'lats'],
    secondaryMuscles: ['shoulders', 'glutes'],
    whyGood: 'Perfekter ruhiger Abschluss zum Runterfahren von Rücken, Schultern und Nervensystem.',
    instructions: {
      steps: [
        'Knie mattenbreit öffnen, große Zehen berühren sich.',
        'Gesäß Richtung Fersen sinken lassen, Arme lang nach vorn strecken.',
        'Stirn entspannt ablegen und Schultern weich werden lassen.',
      ],
      breathing: 'Tief in die seitlichen Rippen und den unteren Rücken atmen.',
      commonMistakes: ['Schultern verkrampfen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-cobra-sphinx',
    slug: 'sphinx-und-sanfte-kobra',
    nameDe: 'Sphinx & Sanfte Kobra',
    shortCue: 'Brust nach vorn ziehen, Schultern tief',
    category: 'yoga',
    difficulty: 'easy',
    isUnilateral: false,
    primaryMuscles: ['thoracic', 'chest'],
    secondaryMuscles: ['core', 'lower_back', 'shoulders'],
    whyGood: 'Sanfte Rückbeuge als Gegenbewegung zum Sitzen — öffnet Bauch, Brust und Schultern.',
    instructions: {
      steps: [
        'In Bauchlage Unterarme parallel aufstellen, Ellenbogen direkt unter den Schultern.',
        'Unterarme gedanklich Richtung Hüfte ziehen, um das Brustbein sanft nach vorn zu heben.',
        'Gesäß locker lassen, Blick ruhig geradeaus.',
      ],
      breathing: 'Langsam und weit in den oberen Brustkorb atmen.',
      commonMistakes: ['In die Schultern einsinken', 'Kopf in den Nacken legen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-supine-twist',
    slug: 'liegender-wirbelsaeulen-twist',
    nameDe: 'Liegender Wirbelsäulen-Twist',
    shortCue: 'Schultern schwer am Boden, Knie sinken',
    category: 'yoga',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['lower_back', 'thoracic'],
    secondaryMuscles: ['glutes', 'chest', 'core'],
    whyGood: 'Entlastet die Lendenwirbelsäule und entspannt den gesamten Rücken am Abend.',
    instructions: {
      steps: [
        'In Rückenlage ein Knie zur Brust ziehen und sanft über den Körper zur Gegenseite ablegen.',
        'Beide Schulterblätter entspannt Richtung Matte sinken lassen, Arme weit geöffnet.',
        'Blick locker zur Gegenhand drehen und weich loslassen.',
      ],
      breathing: 'Mit jedem Ausatmen etwas tiefer in die Drehung entspannen.',
      commonMistakes: ['Gegenschulter hebt stark ab', 'Knie mit Gewalt nach unten drücken'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
  {
    id: 'ex-thread-the-needle',
    slug: 'nadeloehr-stretch',
    nameDe: 'Nadelöhr-Stretch (Schulter & BWS)',
    shortCue: 'Arm tief durchfädeln, Schulter weich ablegen',
    category: 'yoga',
    difficulty: 'easy',
    isUnilateral: true,
    primaryMuscles: ['shoulders', 'thoracic'],
    secondaryMuscles: ['upper_back', 'lats'],
    whyGood: 'Löst Verspannungen zwischen den Schulterblättern und mobilisiert die Brustwirbelsäule wunderbar sanft.',
    instructions: {
      steps: [
        'Im Vierfüßlerstand auf der Matte starten, Hüfte bleibt stabil über den Knien.',
        'Einen Arm kurz weit zur Decke öffnen, dann fließend unter dem Stützarm hindurch zur Gegenseite fädeln.',
        'Schulter und Schläfe entspannt auf der Matte ablegen, die freie Hand stützt sanft vor dem Gesicht oder streckt nach vorn.',
      ],
      breathing: 'Beim Durchfädeln und Ablegen lang ausatmen und tief zwischen die Schulterblätter einatmen.',
      commonMistakes: ['Hüfte seitlich stark ausweichen lassen', 'Gewicht unangenehm auf den Nacken statt auf die Schulter bringen'],
    },
    weightA: { kg: null },
    weightB: { kg: null },
  },
];

export const PRESET_WORKOUTS: SeedWorkout[] = [
  {
    id: 'wk-fullbody-kb',
    title: 'Ganzkörper Kettlebell',
    description: '40/20 Intervall-Klassiker für Kraft & Puls — inkl. kurzem Hüft-Cooldown.',
    isFavorite: true,
    blocks: [
      {
        id: 'blk-fb-1',
        orderIndex: 0,
        title: 'Kettlebell Hauptblock',
        blockType: 'interval',
        rounds: 3,
        workSec: 40,
        restSec: 20,
        roundRestSec: 45,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-fb-1', exerciseId: 'ex-kb-swing' },
          { id: 'wbe-fb-2', exerciseId: 'ex-goblet-squat' },
          { id: 'wbe-fb-3', exerciseId: 'ex-clean-press' },
          { id: 'wbe-fb-4', exerciseId: 'ex-gorilla-row' },
        ],
      },
      {
        id: 'blk-fb-2',
        orderIndex: 1,
        title: 'Cooldown Dehnen',
        blockType: 'hold',
        rounds: 1,
        workSec: 40,
        restSec: 10,
        roundRestSec: 0,
        switchSec: 6,
        unilateralMode: 'sequential_sides',
        exercises: [
          { id: 'wbe-fb-5', exerciseId: 'ex-hip-flexor-stretch' },
          { id: 'wbe-fb-6', exerciseId: 'ex-childs-pose' },
        ],
      },
    ],
  },
  {
    id: 'wk-swing-express',
    title: 'Swing & Kraft Express',
    description: 'Wenn abends wenig Zeit ist: 35/25 kompakt ohne Ausreden.',
    isFavorite: false,
    blocks: [
      {
        id: 'blk-se-1',
        orderIndex: 0,
        title: 'Express Intervall',
        blockType: 'interval',
        rounds: 3,
        workSec: 35,
        restSec: 25,
        roundRestSec: 30,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-se-1', exerciseId: 'ex-kb-halo' },
          { id: 'wbe-se-2', exerciseId: 'ex-kb-swing' },
          { id: 'wbe-se-3', exerciseId: 'ex-kb-deadlift' },
          { id: 'wbe-se-4', exerciseId: 'ex-goblet-squat' },
        ],
      },
    ],
  },
  {
    id: 'wk-hip-back-stretch',
    title: 'Hüfte & Rücken Flow',
    description: 'Ruhige 45s-Holds mit sanftem Seitenwechsel — perfekt nach dem Büro oder KB.',
    isFavorite: true,
    blocks: [
      {
        id: 'blk-st-1',
        orderIndex: 0,
        title: 'Mobility & Dehnen',
        blockType: 'hold',
        rounds: 1,
        workSec: 45,
        restSec: 10,
        roundRestSec: 0,
        switchSec: 6,
        unilateralMode: 'sequential_sides',
        exercises: [
          { id: 'wbe-st-1', exerciseId: 'ex-hip-flexor-stretch' },
          { id: 'wbe-st-2', exerciseId: 'ex-worlds-greatest' },
          { id: 'wbe-st-3', exerciseId: 'ex-downward-dog' },
          { id: 'wbe-st-4', exerciseId: 'ex-pigeon' },
          { id: 'wbe-st-5', exerciseId: 'ex-childs-pose' },
        ],
      },
    ],
  },
  {
    id: 'wk-partner-emom',
    title: 'Partner-EMOM 12 Min',
    description: 'Jede Minute startet eine Übung — ideal nebeneinander auf dem Galaxy Tab.',
    isFavorite: false,
    blocks: [
      {
        id: 'blk-em-1',
        orderIndex: 0,
        title: 'EMOM 60s',
        blockType: 'emom',
        rounds: 4,
        workSec: 60,
        restSec: 0,
        roundRestSec: 0,
        switchSec: 0,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-em-1', exerciseId: 'ex-kb-swing', notes: 'Ziel: 15 Wdh.' },
          { id: 'wbe-em-2', exerciseId: 'ex-goblet-squat', notes: 'Ziel: 10–12 Wdh.' },
          { id: 'wbe-em-3', exerciseId: 'ex-clean-press', notes: 'Ziel: 6–8 Wdh.' },
        ],
      },
    ],
  },
  {
    id: 'wk-core-power-kb',
    title: 'Rumpf, Kraft & Stabilität',
    description: 'Warm-up + einseitige Kettlebell-Übungen für Core, Beine & gesunde Schultern.',
    isFavorite: false,
    blocks: [
      {
        id: 'blk-cp-1',
        orderIndex: 0,
        title: 'Mobility Warm-up',
        blockType: 'hold',
        rounds: 1,
        workSec: 35,
        restSec: 10,
        roundRestSec: 0,
        switchSec: 5,
        unilateralMode: 'sequential_sides',
        exercises: [
          { id: 'wbe-cp-1', exerciseId: 'ex-kb-halo' },
          { id: 'wbe-cp-2', exerciseId: 'ex-kb-prying-goblet' },
        ],
      },
      {
        id: 'blk-cp-2',
        orderIndex: 1,
        title: 'Unilateral Kraftblock',
        blockType: 'interval',
        rounds: 4,
        workSec: 40,
        restSec: 20,
        roundRestSec: 40,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-cp-3', exerciseId: 'ex-kb-single-arm-swing' },
          { id: 'wbe-cp-4', exerciseId: 'ex-kb-floor-press' },
          { id: 'wbe-cp-5', exerciseId: 'ex-kb-rack-lunge' },
          { id: 'wbe-cp-6', exerciseId: 'ex-kb-suitcase-march' },
        ],
      },
    ],
  },
  {
    id: 'wk-yoga-evening',
    title: 'Abend-Yoga & Entspannung',
    description: '12 Min fließender Yoga- & Rücken-Flow zum Runterfahren nach einem langen Tag.',
    isFavorite: true,
    blocks: [
      {
        id: 'blk-ye-1',
        orderIndex: 0,
        title: 'Abend-Flow',
        blockType: 'hold',
        rounds: 1,
        workSec: 45,
        restSec: 10,
        roundRestSec: 0,
        switchSec: 6,
        unilateralMode: 'sequential_sides',
        exercises: [
          { id: 'wbe-ye-1', exerciseId: 'ex-cat-cow' },
          { id: 'wbe-ye-2', exerciseId: 'ex-downward-dog' },
          { id: 'wbe-ye-3', exerciseId: 'ex-cobra-sphinx' },
          { id: 'wbe-ye-4', exerciseId: 'ex-pigeon' },
          { id: 'wbe-ye-5', exerciseId: 'ex-supine-twist' },
          { id: 'wbe-ye-6', exerciseId: 'ex-childs-pose' },
        ],
      },
    ],
  },
  {
    id: 'wk-beine-brenner',
    title: 'Beine-Brenner (Quads & Kraft)',
    description:
      'Kompromissloses Bein-Workout: tiefe Kniebeugen, Lunges, einbeiniges Kreuzheben & Squat-EMOM — brennt garantiert.',
    isFavorite: false,
    blocks: [
      {
        id: 'blk-bb-1',
        orderIndex: 0,
        title: 'Hüft- & Bein-Aktivierung',
        blockType: 'interval',
        rounds: 2,
        workSec: 30,
        restSec: 10,
        roundRestSec: 20,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-bb-1', exerciseId: 'ex-kb-prying-goblet', notes: 'Tief öffnen' },
          { id: 'wbe-bb-2', exerciseId: 'ex-kb-deadlift', notes: 'Spannung aufbauen' },
        ],
      },
      {
        id: 'blk-bb-2',
        orderIndex: 1,
        title: 'Bein-Kracher 45/15',
        blockType: 'interval',
        rounds: 4,
        workSec: 45,
        restSec: 15,
        roundRestSec: 45,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-bb-3', exerciseId: 'ex-goblet-squat', notes: 'Konstantes Tempo' },
          { id: 'wbe-bb-4', exerciseId: 'ex-kb-rack-lunge', notes: 'Tief & sauber' },
          { id: 'wbe-bb-5', exerciseId: 'ex-kb-single-leg-rdl', notes: 'Saubere Waage' },
          { id: 'wbe-bb-6', exerciseId: 'ex-kb-thruster', notes: 'Explosiv hoch!' },
        ],
      },
      {
        id: 'blk-bb-3',
        orderIndex: 2,
        title: 'Squat-EMOM Finisher',
        blockType: 'emom',
        rounds: 3,
        workSec: 60,
        restSec: 0,
        roundRestSec: 0,
        switchSec: 0,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-bb-7', exerciseId: 'ex-goblet-squat', notes: 'Ziel: 15–18 Wdh./Min' },
        ],
      },
    ],
  },
  {
    id: 'wk-booty-glute-kracher',
    title: 'Booty & Hüft-Kracher',
    description:
      'Maximale Gesäß- & Beinrückseiten-Power: schwere Hinges, explosive Swings & brennender Booty-Finisher.',
    isFavorite: false,
    blocks: [
      {
        id: 'blk-bg-1',
        orderIndex: 0,
        title: 'Gesäß-Power 45/15',
        blockType: 'interval',
        rounds: 4,
        workSec: 45,
        restSec: 15,
        roundRestSec: 40,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-bg-1', exerciseId: 'ex-kb-swing', notes: 'Maximaler Hüft-Snap!' },
          { id: 'wbe-bg-2', exerciseId: 'ex-kb-deadlift', notes: 'Schwer & kontrolliert' },
          { id: 'wbe-bg-3', exerciseId: 'ex-kb-rack-lunge', notes: 'Über Ferse drücken' },
          { id: 'wbe-bg-4', exerciseId: 'ex-kb-single-leg-rdl', notes: 'Gesäß voll anspannen' },
        ],
      },
      {
        id: 'blk-bg-2',
        orderIndex: 1,
        title: 'Booty-Finisher 40/15',
        blockType: 'interval',
        rounds: 3,
        workSec: 40,
        restSec: 15,
        roundRestSec: 30,
        switchSec: 5,
        unilateralMode: 'sequential_sides',
        exercises: [
          { id: 'wbe-bg-5', exerciseId: 'ex-kb-single-arm-swing', notes: 'Vollgas L + R' },
          { id: 'wbe-bg-6', exerciseId: 'ex-kb-figure-eight', notes: 'Tiefe Hüfte halten' },
        ],
      },
    ],
  },
  {
    id: 'wk-oberkoerper-power',
    title: 'Oberkörper Push & Pull',
    description:
      'Starker Rücken, volle Schultern & stabile Brust — Druck und Zug im knallharten 45/15-Wechsel plus Ruder-EMOM.',
    isFavorite: false,
    blocks: [
      {
        id: 'blk-ok-1',
        orderIndex: 0,
        title: 'Schulter- & Brust-Aktivierung',
        blockType: 'interval',
        rounds: 2,
        workSec: 30,
        restSec: 10,
        roundRestSec: 20,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-ok-1', exerciseId: 'ex-kb-halo', notes: 'Eng um Kopf kreisen' },
          { id: 'wbe-ok-2', exerciseId: 'ex-thoracic-open-book', notes: 'Brust weit öffnen' },
        ],
      },
      {
        id: 'blk-ok-2',
        orderIndex: 1,
        title: 'Push & Pull 45/15',
        blockType: 'interval',
        rounds: 4,
        workSec: 45,
        restSec: 15,
        roundRestSec: 45,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-ok-3', exerciseId: 'ex-clean-press', notes: 'Sauber über Kopf' },
          { id: 'wbe-ok-4', exerciseId: 'ex-gorilla-row', notes: 'Explosiv zur Hüfte' },
          { id: 'wbe-ok-5', exerciseId: 'ex-kb-floor-press', notes: 'Kraftvoll drücken' },
          { id: 'wbe-ok-6', exerciseId: 'ex-kb-turkish-getup', notes: 'Arm senkrecht halten' },
        ],
      },
      {
        id: 'blk-ok-3',
        orderIndex: 2,
        title: 'Rücken-EMOM Finisher',
        blockType: 'emom',
        rounds: 4,
        workSec: 60,
        restSec: 0,
        roundRestSec: 0,
        switchSec: 0,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-ok-7', exerciseId: 'ex-gorilla-row', notes: 'Ziel: 16–20 Wechselzüge' },
        ],
      },
    ],
  },
  {
    id: 'wk-arme-schultern-pump',
    title: 'Arme & Schultern Pump',
    description:
      'Brennende Schultern, starker Griff & Trizeps-Pump — einseitige Überkopf-, Druck- & Burnout-Kombi.',
    isFavorite: false,
    blocks: [
      {
        id: 'blk-as-1',
        orderIndex: 0,
        title: 'Arm- & Schulter-Zirkel 40/15',
        blockType: 'interval',
        rounds: 3,
        workSec: 40,
        restSec: 15,
        roundRestSec: 40,
        switchSec: 5,
        unilateralMode: 'sequential_sides',
        exercises: [
          { id: 'wbe-as-1', exerciseId: 'ex-clean-press', notes: 'Press-Fokus L + R' },
          { id: 'wbe-as-2', exerciseId: 'ex-kb-floor-press', notes: 'Trizeps-Lockout L + R' },
          { id: 'wbe-as-3', exerciseId: 'ex-kb-halo', notes: 'Ohne Pause kreisen' },
          { id: 'wbe-as-4', exerciseId: 'ex-kb-suitcase-march', notes: 'Griffkraft brennt!' },
        ],
      },
      {
        id: 'blk-as-2',
        orderIndex: 1,
        title: 'Schulter-Burnout 35/15',
        blockType: 'interval',
        rounds: 3,
        workSec: 35,
        restSec: 15,
        roundRestSec: 25,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-as-5', exerciseId: 'ex-kb-thruster', notes: 'Alles raus!' },
          { id: 'wbe-as-6', exerciseId: 'ex-gorilla-row', notes: 'Hohes Tempo' },
        ],
      },
    ],
  },
  {
    id: 'wk-bauch-core-stahl',
    title: 'Bauch & Core aus Stahl',
    description:
      'Anti-Rotation, tiefe Bauchspannung & Griffkraft — knallhartes Rumpf-Workout komplett ohne langweilige Crunches.',
    isFavorite: false,
    blocks: [
      {
        id: 'blk-bc-1',
        orderIndex: 0,
        title: 'Core-Kracher 45/15',
        blockType: 'interval',
        rounds: 4,
        workSec: 45,
        restSec: 15,
        roundRestSec: 35,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-bc-1', exerciseId: 'ex-kb-turkish-getup', notes: 'Langsam & maximal stabil' },
          { id: 'wbe-bc-2', exerciseId: 'ex-kb-suitcase-march', notes: 'Nicht wegkippen!' },
          { id: 'wbe-bc-3', exerciseId: 'ex-kb-single-arm-swing', notes: 'Bauch gegen Rotation' },
          { id: 'wbe-bc-4', exerciseId: 'ex-kb-figure-eight', notes: 'Rumpf fest wie ein Brett' },
        ],
      },
      {
        id: 'blk-bc-2',
        orderIndex: 1,
        title: 'Core-Carry Finisher 35/15',
        blockType: 'interval',
        rounds: 3,
        workSec: 35,
        restSec: 15,
        roundRestSec: 25,
        switchSec: 5,
        unilateralMode: 'sequential_sides',
        exercises: [
          { id: 'wbe-bc-5', exerciseId: 'ex-kb-suitcase-march', notes: 'Schwer tragen L + R' },
          { id: 'wbe-bc-6', exerciseId: 'ex-kb-halo', notes: 'Rippen fest unten halten' },
        ],
      },
    ],
  },
  {
    id: 'wk-schwitz-kracher-hiit',
    title: 'Schwitz-Kracher HIIT',
    description:
      'Maximale Herzfrequenz & Schweißgarantie: 45/15 Vollgas-Zirkel plus gnadenloser 10-Minuten-EMOM-Finisher.',
    isFavorite: true,
    blocks: [
      {
        id: 'blk-sk-1',
        orderIndex: 0,
        title: 'Vollgas-Zirkel 45/15',
        blockType: 'interval',
        rounds: 4,
        workSec: 45,
        restSec: 15,
        roundRestSec: 45,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-sk-1', exerciseId: 'ex-kb-swing', notes: 'Explosiv & schnell' },
          { id: 'wbe-sk-2', exerciseId: 'ex-kb-thruster', notes: 'Keine Pause oben!' },
          { id: 'wbe-sk-3', exerciseId: 'ex-gorilla-row', notes: 'Kraftvoll ziehen' },
          { id: 'wbe-sk-4', exerciseId: 'ex-kb-figure-eight', notes: 'Dauerbewegung!' },
        ],
      },
      {
        id: 'blk-sk-2',
        orderIndex: 1,
        title: '10-Min Schwitz-EMOM',
        blockType: 'emom',
        rounds: 5,
        workSec: 60,
        restSec: 0,
        roundRestSec: 0,
        switchSec: 0,
        unilateralMode: 'alternate_rounds',
        exercises: [
          { id: 'wbe-sk-5', exerciseId: 'ex-kb-swing', notes: '20 Swings — Rest Pause' },
          { id: 'wbe-sk-6', exerciseId: 'ex-goblet-squat', notes: '14 Squats — Rest Pause' },
        ],
      },
    ],
  },
  {
    id: 'wk-arda-mobility-25',
    title: 'Ardas 25-Min Mobility Routine',
    description:
      '1:1 nachgebaut aus Ardas 25-Minuten-Video: alle 15 Übungen für Füße, Hüfte, Rücken, Waden & Wand-Finisher — ganz ohne Video.',
    isFavorite: true,
    blocks: [
      {
        id: 'blk-am-1',
        orderIndex: 0,
        title: 'Füße, Knöchel & Basis',
        blockType: 'hold',
        rounds: 1,
        workSec: 60,
        restSec: 10,
        roundRestSec: 0,
        switchSec: 6,
        unilateralMode: 'sequential_sides',
        exercises: [
          { id: 'wbe-am-1', exerciseId: 'ex-deep-squat-hold', notes: '60s · Gewicht sanft L/R verlagern' },
          { id: 'wbe-am-2', exerciseId: 'ex-90-90-hip', notes: '60s · Knie im Wechsel zum Boden' },
          { id: 'wbe-am-3', exerciseId: 'ex-shin-ankle-sit', notes: '60s · Füße parallel, leicht nach hinten' },
          { id: 'wbe-am-4', exerciseId: 'ex-toe-sit-stretch', notes: '60s · Bei viel Druck kurz 1–2s lösen' },
          { id: 'wbe-am-5', exerciseId: 'ex-ankle-circles', notes: '15× rechts, 15× links, 15× Flex/Point' },
          { id: 'wbe-am-6', exerciseId: 'ex-seated-pike-fold', notes: '60s · Knie gestreckt, Zehen anziehen' },
          { id: 'wbe-am-7', exerciseId: 'ex-frog-stretch', notes: '60s · Fußinnenseiten flach, Hüfte zurück' },
        ],
      },
      {
        id: 'blk-am-2',
        orderIndex: 1,
        title: 'Tiefe Hüft-Öffnung (L + R)',
        blockType: 'hold',
        rounds: 1,
        workSec: 60,
        restSec: 12,
        roundRestSec: 0,
        switchSec: 8,
        unilateralMode: 'sequential_sides',
        exercises: [
          { id: 'wbe-am-8', exerciseId: 'ex-pigeon', notes: '60s je Seite · Komplett loslassen' },
          { id: 'wbe-am-9', exerciseId: 'ex-hip-flexor-stretch', notes: '60s je Seite · Oberkörper aufrecht' },
          { id: 'wbe-am-10', exerciseId: 'ex-gate-pose-stretch', notes: '60s je Seite · Hüfte vorn, Fuß parallel' },
        ],
      },
      {
        id: 'blk-am-3',
        orderIndex: 2,
        title: 'Wirbelsäule & Waden-Reset',
        blockType: 'hold',
        rounds: 1,
        workSec: 60,
        restSec: 10,
        roundRestSec: 0,
        switchSec: 6,
        unilateralMode: 'sequential_sides',
        exercises: [
          { id: 'wbe-am-11', exerciseId: 'ex-supine-twist', notes: 'Langsam rotieren, je 1–2s halten' },
          { id: 'wbe-am-12', exerciseId: 'ex-cat-cow', notes: '60s · Katzenbuckel & Hängebrücke (2–3s)' },
          { id: 'wbe-am-13', exerciseId: 'ex-downward-dog', notes: '30s linke Wade, dann 30s rechte Wade' },
        ],
      },
      {
        id: 'blk-am-4',
        orderIndex: 3,
        title: 'Aktive Hüfte & Wand-Finisher',
        blockType: 'hold',
        rounds: 1,
        workSec: 45,
        restSec: 12,
        roundRestSec: 0,
        switchSec: 10,
        unilateralMode: 'sequential_sides',
        exercises: [
          { id: 'wbe-am-14', exerciseId: 'ex-90-90-hip-lift', notes: '15 Wdh. je Seite · Hinteres Bein heben' },
          { id: 'wbe-am-15', exerciseId: 'ex-couch-stretch-wall', notes: 'Ardas Favorit · Knie an die Wand (45s/Seite)' },
        ],
      },
    ],
  },
];

export async function ensureSeedData(db: BellFlowDb, config: AppConfig): Promise<{
  createdAccount: boolean;
  addedExercises: number;
  addedWorkouts: number;
}> {
  const now = Date.now();
  let createdAccount = false;
  let addedExercises = 0;
  let addedWorkouts = 0;

  // 1. Seed default household profiles only on a fresh database (never overwrite user names/prefs)
  const [profileCountRow] = await db.select({ value: count() }).from(profiles);
  if ((profileCountRow?.value ?? 0) === 0) {
    await db.insert(profiles).values([
      {
        id: 'profile-a',
        slug: 'profil-a',
        displayName: config.profileAName,
        themePreference: 'dark',
        audioMode: 'tones',
        createdAt: now,
      },
      {
        id: 'profile-b',
        slug: 'profil-b',
        displayName: config.profileBName,
        themePreference: 'light',
        audioMode: 'tones',
        createdAt: now,
      },
    ]);
  }

  // 2. Seed household login account only if none exists (never overwrite user passwords!)
  const [accountCountRow] = await db.select({ value: count() }).from(authAccounts);
  if ((accountCountRow?.value ?? 0) === 0) {
    const passwordHash = await argon2.hash(config.initialPassword, ARGON2_OPTIONS);
    await db.insert(authAccounts).values({
      id: 'household-main',
      username: config.householdUser.toLowerCase(),
      passwordHash,
      createdAt: now,
      updatedAt: now,
    });
    createdAccount = true;
  }

  // Determine existing profile IDs so default weights are only inserted for present profiles
  const existingProfiles = await db.select({ id: profiles.id }).from(profiles);
  const existingProfileIds = new Set(existingProfiles.map((p) => p.id));

  // 3. Idempotently insert any missing curated starter exercises + default weights
  const existingExerciseRows = await db
    .select({ id: exercises.id, slug: exercises.slug })
    .from(exercises);
  const existingExerciseIds = new Set(existingExerciseRows.map((e) => e.id));
  const existingExerciseSlugs = new Set(existingExerciseRows.map((e) => e.slug));

  for (let i = 0; i < STARTER_EXERCISES.length; i++) {
    const ex = STARTER_EXERCISES[i]!;
    let exercisePresent = existingExerciseIds.has(ex.id);
    if (!exercisePresent) {
      // Avoid unique slug collision if a user's custom exercise happened to use the exact slug
      const safeSlug = existingExerciseSlugs.has(ex.slug) ? `${ex.slug}-starter` : ex.slug;
      await db
        .insert(exercises)
        .values({
          id: ex.id,
          slug: safeSlug,
          nameDe: ex.nameDe,
          shortCue: ex.shortCue,
          category: ex.category,
          difficulty: ex.difficulty,
          isUnilateral: ex.isUnilateral,
          primaryMusclesJson: JSON.stringify(ex.primaryMuscles),
          secondaryMusclesJson: JSON.stringify(ex.secondaryMuscles),
          whyGood: ex.whyGood,
          instructionsJson: JSON.stringify(ex.instructions),
          mediaUrl: null,
          isCustom: false,
          createdAt: now + i,
        })
        .onConflictDoNothing();
      existingExerciseSlugs.add(safeSlug);
      const [verified] = await db
        .select({ id: exercises.id })
        .from(exercises)
        .where(eq(exercises.id, ex.id))
        .limit(1);
      if (verified) {
        exercisePresent = true;
        existingExerciseIds.add(ex.id);
        addedExercises += 1;
      }
    }

    if (!exercisePresent) {
      continue;
    }

    // Backfill default weights only if not already set for this (profile, exercise) pair
    const defaultWeightPairs: Array<{
      profileId: string;
      kg: number | null;
      doubleKb: boolean;
    }> = [];
    if (existingProfileIds.has('profile-a')) {
      defaultWeightPairs.push({
        profileId: 'profile-a',
        kg: ex.weightA.kg,
        doubleKb: Boolean(ex.weightA.doubleKb),
      });
    }
    if (existingProfileIds.has('profile-b')) {
      defaultWeightPairs.push({
        profileId: 'profile-b',
        kg: ex.weightB.kg,
        doubleKb: Boolean(ex.weightB.doubleKb),
      });
    }

    for (const pair of defaultWeightPairs) {
      await db
        .insert(profileExerciseWeights)
        .values({
          profileId: pair.profileId,
          exerciseId: ex.id,
          defaultWeightKg: pair.kg,
          isDoubleKb: pair.doubleKb,
          notes: '',
          updatedAt: now,
        })
        .onConflictDoNothing({
          target: [profileExerciseWeights.profileId, profileExerciseWeights.exerciseId],
        });
    }
  }

  // 4. Idempotently insert any missing curated preset workouts
  for (let wIdx = 0; wIdx < PRESET_WORKOUTS.length; wIdx++) {
    const wk = PRESET_WORKOUTS[wIdx]!;
    const [existingWorkout] = await db
      .select({ id: workouts.id })
      .from(workouts)
      .where(eq(workouts.id, wk.id))
      .limit(1);

    if (!existingWorkout) {
      await db.insert(workouts).values({
        id: wk.id,
        title: wk.title,
        description: wk.description,
        isPreset: true,
        isFavorite: wk.isFavorite,
        createdAt: now + wIdx,
        updatedAt: now + wIdx,
      });

      for (const blk of wk.blocks) {
        await db.insert(workoutBlocks).values({
          id: blk.id,
          workoutId: wk.id,
          orderIndex: blk.orderIndex,
          title: blk.title,
          blockType: blk.blockType,
          rounds: blk.rounds,
          workSec: blk.workSec,
          restSec: blk.restSec,
          roundRestSec: blk.roundRestSec,
          switchSec: blk.switchSec,
          unilateralMode: blk.unilateralMode,
        });

        for (let eIdx = 0; eIdx < blk.exercises.length; eIdx++) {
          const item = blk.exercises[eIdx]!;
          await db.insert(workoutBlockExercises).values({
            id: item.id,
            blockId: blk.id,
            orderIndex: eIdx,
            exerciseId: item.exerciseId,
            notes: item.notes ?? '',
          });
        }
      }

      addedWorkouts += 1;
    } else {
      // Non-destructively backfill EMOM target-rep hints on existing preset block items if empty
      for (const blk of wk.blocks) {
        for (const item of blk.exercises) {
          if (item.notes) {
            const [existingWbe] = await db
              .select({ id: workoutBlockExercises.id, notes: workoutBlockExercises.notes })
              .from(workoutBlockExercises)
              .where(eq(workoutBlockExercises.id, item.id))
              .limit(1);
            if (existingWbe && !existingWbe.notes) {
              await db
                .update(workoutBlockExercises)
                .set({ notes: item.notes })
                .where(eq(workoutBlockExercises.id, item.id));
            }
          }
        }
      }
    }
  }

  return { createdAccount, addedExercises, addedWorkouts };
}
