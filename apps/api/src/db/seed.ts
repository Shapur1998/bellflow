import argon2 from 'argon2';
import { count } from 'drizzle-orm';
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

const STARTER_EXERCISES: SeedExercise[] = [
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
];

export async function ensureSeedData(db: BellFlowDb, config: AppConfig): Promise<{
  createdAccount: boolean;
}> {
  const now = Date.now();
  let createdAccount = false;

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

  const [exerciseCountRow] = await db.select({ value: count() }).from(exercises);
  if ((exerciseCountRow?.value ?? 0) === 0) {
    for (const ex of STARTER_EXERCISES) {
      await db.insert(exercises).values({
        id: ex.id,
        slug: ex.slug,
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
        createdAt: now,
      });

      await db.insert(profileExerciseWeights).values([
        {
          profileId: 'profile-a',
          exerciseId: ex.id,
          defaultWeightKg: ex.weightA.kg,
          isDoubleKb: Boolean(ex.weightA.doubleKb),
          notes: '',
          updatedAt: now,
        },
        {
          profileId: 'profile-b',
          exerciseId: ex.id,
          defaultWeightKg: ex.weightB.kg,
          isDoubleKb: Boolean(ex.weightB.doubleKb),
          notes: '',
          updatedAt: now,
        },
      ]);
    }
  }

  const [workoutCountRow] = await db.select({ value: count() }).from(workouts);
  if ((workoutCountRow?.value ?? 0) === 0) {
    // 1. 18 Min Ganzkörper Kettlebell + Mini-Stretch
    await db.insert(workouts).values({
      id: 'wk-fullbody-kb',
      title: 'Ganzkörper Kettlebell',
      description: '40/20 Intervall-Klassiker für Kraft & Puls — inkl. kurzem Hüft-Cooldown.',
      isPreset: true,
      isFavorite: true,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(workoutBlocks).values([
      {
        id: 'blk-fb-1',
        workoutId: 'wk-fullbody-kb',
        orderIndex: 0,
        title: 'Kettlebell Hauptblock',
        blockType: 'interval',
        rounds: 3,
        workSec: 40,
        restSec: 20,
        roundRestSec: 45,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
      },
      {
        id: 'blk-fb-2',
        workoutId: 'wk-fullbody-kb',
        orderIndex: 1,
        title: 'Cooldown Dehnen',
        blockType: 'hold',
        rounds: 1,
        workSec: 40,
        restSec: 10,
        roundRestSec: 0,
        switchSec: 6,
        unilateralMode: 'sequential_sides',
      },
    ]);
    await db.insert(workoutBlockExercises).values([
      { id: 'wbe-fb-1', blockId: 'blk-fb-1', orderIndex: 0, exerciseId: 'ex-kb-swing', notes: '' },
      { id: 'wbe-fb-2', blockId: 'blk-fb-1', orderIndex: 1, exerciseId: 'ex-goblet-squat', notes: '' },
      { id: 'wbe-fb-3', blockId: 'blk-fb-1', orderIndex: 2, exerciseId: 'ex-clean-press', notes: '' },
      { id: 'wbe-fb-4', blockId: 'blk-fb-1', orderIndex: 3, exerciseId: 'ex-gorilla-row', notes: '' },
      { id: 'wbe-fb-5', blockId: 'blk-fb-2', orderIndex: 0, exerciseId: 'ex-hip-flexor-stretch', notes: '' },
      { id: 'wbe-fb-6', blockId: 'blk-fb-2', orderIndex: 1, exerciseId: 'ex-childs-pose', notes: '' },
    ]);

    // 2. 12 Min Swing & Core Express
    await db.insert(workouts).values({
      id: 'wk-swing-express',
      title: 'Swing & Kraft Express',
      description: 'Wenn abends wenig Zeit ist: 35/25 kompakt ohne Ausreden.',
      isPreset: true,
      isFavorite: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(workoutBlocks).values({
      id: 'blk-se-1',
      workoutId: 'wk-swing-express',
      orderIndex: 0,
      title: 'Express Intervall',
      blockType: 'interval',
      rounds: 3,
      workSec: 35,
      restSec: 25,
      roundRestSec: 30,
      switchSec: 5,
      unilateralMode: 'alternate_rounds',
    });
    await db.insert(workoutBlockExercises).values([
      { id: 'wbe-se-1', blockId: 'blk-se-1', orderIndex: 0, exerciseId: 'ex-kb-halo', notes: '' },
      { id: 'wbe-se-2', blockId: 'blk-se-1', orderIndex: 1, exerciseId: 'ex-kb-swing', notes: '' },
      { id: 'wbe-se-3', blockId: 'blk-se-1', orderIndex: 2, exerciseId: 'ex-kb-deadlift', notes: '' },
      { id: 'wbe-se-4', blockId: 'blk-se-1', orderIndex: 3, exerciseId: 'ex-goblet-squat', notes: '' },
    ]);

    // 3. 10 Min Hüfte & Rücken Dehnen
    await db.insert(workouts).values({
      id: 'wk-hip-back-stretch',
      title: 'Hüfte & Rücken Flow',
      description: 'Ruhige 45s-Holds mit sanftem Seitenwechsel — perfekt nach dem Büro oder KB.',
      isPreset: true,
      isFavorite: true,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(workoutBlocks).values({
      id: 'blk-st-1',
      workoutId: 'wk-hip-back-stretch',
      orderIndex: 0,
      title: 'Mobility & Dehnen',
      blockType: 'hold',
      rounds: 1,
      workSec: 45,
      restSec: 10,
      roundRestSec: 0,
      switchSec: 6,
      unilateralMode: 'sequential_sides',
    });
    await db.insert(workoutBlockExercises).values([
      { id: 'wbe-st-1', blockId: 'blk-st-1', orderIndex: 0, exerciseId: 'ex-hip-flexor-stretch', notes: '' },
      { id: 'wbe-st-2', blockId: 'blk-st-1', orderIndex: 1, exerciseId: 'ex-worlds-greatest', notes: '' },
      { id: 'wbe-st-3', blockId: 'blk-st-1', orderIndex: 2, exerciseId: 'ex-downward-dog', notes: '' },
      { id: 'wbe-st-4', blockId: 'blk-st-1', orderIndex: 3, exerciseId: 'ex-pigeon', notes: '' },
      { id: 'wbe-st-5', blockId: 'blk-st-1', orderIndex: 4, exerciseId: 'ex-childs-pose', notes: '' },
    ]);

    // 4. 12 Min Partner-EMOM
    await db.insert(workouts).values({
      id: 'wk-partner-emom',
      title: 'Partner-EMOM 12 Min',
      description: 'Jede Minute startet eine Übung — ideal nebeneinander auf dem Galaxy Tab.',
      isPreset: true,
      isFavorite: false,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(workoutBlocks).values({
      id: 'blk-em-1',
      workoutId: 'wk-partner-emom',
      orderIndex: 0,
      title: 'EMOM 60s',
      blockType: 'emom',
      rounds: 4,
      workSec: 60,
      restSec: 0,
      roundRestSec: 0,
      switchSec: 0,
      unilateralMode: 'alternate_rounds',
    });
    await db.insert(workoutBlockExercises).values([
      { id: 'wbe-em-1', blockId: 'blk-em-1', orderIndex: 0, exerciseId: 'ex-kb-swing', notes: '' },
      { id: 'wbe-em-2', blockId: 'blk-em-1', orderIndex: 1, exerciseId: 'ex-goblet-squat', notes: '' },
      { id: 'wbe-em-3', blockId: 'blk-em-1', orderIndex: 2, exerciseId: 'ex-clean-press', notes: '' },
    ]);
  }

  return { createdAccount };
}
