import type { KinematicExerciseMeta, MotionPhaseMeta } from './types';

export interface Vec2 {
  x: number;
  y: number;
}

export type GroundStyle = 'floor' | 'mat';
export type BellLayer = 'betweenArms' | 'inFrontOfTorso' | 'onNearArm';
export type BellAnchor = 'bothMid' | 'nearHand' | 'farHand';
export type BellGripStyle = 'handle' | 'horns';

export interface BellKeyframeSpec {
  anchor: BellAnchor;
  gripStyle: BellGripStyle;
  offsetDist: number;
  /** Angle in degrees from grip anchor to bell center (0 = +x, 90 = +y down, -90 = -y up) */
  hangAngleDeg: number;
  layer: BellLayer;
}

export interface LegSolveConfig {
  mode: 'ik' | 'fk' | 'sweep';
  thighLen: number;
  shinLen: number;
  /** +1 = clockwise bend from hip->ankle vector in SVG coords, -1 = counter-clockwise */
  bendSign: 1 | -1;
}

export interface ArmSolveConfig {
  mode: 'ik' | 'fk';
  upperArmLen: number;
  forearmLen: number;
  bendSign: 1 | -1;
}

export interface PoseKeyframe {
  /** Hip joints (pelvis) */
  hipN: Vec2;
  hipF: Vec2;
  /** Shoulder joints */
  shoulderN: Vec2;
  shoulderF: Vec2;
  /** Neck & head */
  neck: Vec2;
  head: Vec2;
  /** Gaze direction angle in degrees (0 = right, 90 = down, -90 = up, 180 = left) */
  gazeAngleDeg: number;
  /** Arms */
  elbowN: Vec2;
  handN: Vec2;
  elbowF: Vec2;
  handF: Vec2;
  /** Legs */
  kneeN: Vec2;
  ankleN: Vec2;
  toeN: Vec2;
  kneeF: Vec2;
  ankleF: Vec2;
  toeF: Vec2;
  /** Optional kettlebell configuration at this keyframe */
  bell?: BellKeyframeSpec;
}

export type JointKey =
  | 'hipN'
  | 'shoulderN'
  | 'kneeN'
  | 'elbowN'
  | 'ankleN'
  | 'handN';

export interface KinematicExerciseRig {
  meta: KinematicExerciseMeta;
  titleDe: string;
  groundStyle: GroundStyle;
  groundY: number;
  /** Torso silhouette proportions for side vs 3/4 view */
  torsoProfile: {
    chestHalfW: number;
    waistHalfW: number;
    hipHalfW: number;
  };
  /** Limb solver config to preserve consistent bone lengths during tweening */
  legN: LegSolveConfig;
  legF: LegSolveConfig;
  armN: ArmSolveConfig;
  armF: ArmSolveConfig;
  /** Subtle SVG path showing kettlebell trajectory or stretch flow */
  trajectoryPath: string;
  /** Optional plumb/alignment reference line (e.g. TGU vertical bell stack) */
  alignmentLine?: { x1: number; y1: number; x2: number; y2: number };
  /** Show subtle gaze sightline toward kettlebell (e.g. TGU "Blick zur Kugel") */
  showGazeSightline?: boolean;
  /** Head perspective style for placing the gaze indicator cleanly */
  headPerspective?: 'profile' | 'threeQuarter';
  /** Key biomechanical pivot joints to highlight subtly */
  highlightJoints: readonly JointKey[];
  /** Exactly 4 biomechanically proportioned keyframes (progress 0.0, 0.25, 0.5, 0.75) */
  keyframes: readonly [PoseKeyframe, PoseKeyframe, PoseKeyframe, PoseKeyframe];
}

export interface SampledBellPose {
  gripPos: Vec2;
  bellCenter: Vec2;
  hangAngleDeg: number;
  gripStyle: BellGripStyle;
  layer: BellLayer;
}

export interface SampledKinematicPose {
  exerciseId: string;
  titleDe: string;
  accentTone: 'work' | 'stretch';
  phaseIndex: number;
  phase: MotionPhaseMeta;
  groundStyle: GroundStyle;
  groundY: number;
  torsoProfile: KinematicExerciseRig['torsoProfile'];
  trajectoryPath: string;
  alignmentLine?: { x1: number; y1: number; x2: number; y2: number };
  showGazeSightline: boolean;
  headPerspective: 'profile' | 'threeQuarter';
  highlightJoints: readonly JointKey[];
  /** 14 primary anatomical joints + feet + gaze */
  hipN: Vec2;
  hipF: Vec2;
  shoulderN: Vec2;
  shoulderF: Vec2;
  neck: Vec2;
  head: Vec2;
  gazeAngleDeg: number;
  elbowN: Vec2;
  handN: Vec2;
  elbowF: Vec2;
  handF: Vec2;
  kneeN: Vec2;
  ankleN: Vec2;
  toeN: Vec2;
  kneeF: Vec2;
  ankleF: Vec2;
  toeF: Vec2;
  /** Estimated center of mass X for ground shadow tracking */
  shadowX: number;
  shadowRadiusX: number;
  bell: SampledBellPose | null;
}

// =============================================================================
// Mathematical helpers (bone-length-preserving polar FK + analytical 2-bone IK)
// =============================================================================

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function midVec(a: Vec2, b: Vec2): Vec2 {
  return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
}

function subVec(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

function addVec(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

function distVec(a: Vec2, b: Vec2): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function angleRad(from: Vec2, to: Vec2): number {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

function lerpAngleRad(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function lerpAngleDeg(a: number, b: number, t: number): number {
  let diff = ((b - a + 180) % 360) - 180;
  if (diff < -180) diff += 360;
  return a + diff * t;
}

function polarPoint(origin: Vec2, rad: number, len: number): Vec2 {
  return {
    x: origin.x + Math.cos(rad) * len,
    y: origin.y + Math.sin(rad) * len,
  };
}

/**
 * Analytical 2-bone IK solver: preserves exact bone lengths (l1, l2) while
 * keeping end-effector pinned to target C (e.g. grounded feet or planted hands).
 */
function solveTwoBoneIK(
  a: Vec2,
  c: Vec2,
  l1: number,
  l2: number,
  bendSign: 1 | -1,
): Vec2 {
  const dx = c.x - a.x;
  const dy = c.y - a.y;
  const rawDist = Math.hypot(dx, dy);
  const minDist = Math.abs(l1 - l2) + 0.5;
  const maxDist = l1 + l2 - 0.35;
  const d = Math.max(minDist, Math.min(maxDist, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosAlpha = Math.max(
    -1,
    Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)),
  );
  const alpha = Math.acos(cosAlpha);
  const angle = baseAngle + bendSign * alpha;

  return {
    x: a.x + Math.cos(angle) * l1,
    y: a.y + Math.sin(angle) * l1,
  };
}

/**
 * Smooth cosine ease-in-out with a brief athletic dwell at each key posture
 * so keyframe form registers clearly while scrubbing remains responsive.
 */
function easeWithDwell(t: number, dwell = 0.08): number {
  if (t <= dwell) return 0;
  if (t >= 1 - dwell * 0.5) return 1;
  const norm = (t - dwell) / (1 - dwell * 1.5);
  return 0.5 - 0.5 * Math.cos(Math.PI * norm);
}

/**
 * Polar forward-kinematic interpolation of a 2-segment chain (root -> mid -> tip).
 * Preserves segment lengths smoothly across circular swings and overhead presses.
 */
function interpolateChainFK(
  root: Vec2,
  rootA: Vec2,
  midA: Vec2,
  tipA: Vec2,
  rootB: Vec2,
  midB: Vec2,
  tipB: Vec2,
  t: number,
): { mid: Vec2; tip: Vec2 } {
  const ang1A = angleRad(rootA, midA);
  const ang1B = angleRad(rootB, midB);
  const len1 = lerp(distVec(rootA, midA), distVec(rootB, midB), t);
  const mid = polarPoint(root, lerpAngleRad(ang1A, ang1B, t), len1);

  const ang2A = angleRad(midA, tipA);
  const ang2B = angleRad(midB, tipB);
  const len2 = lerp(distVec(midA, tipA), distVec(midB, tipB), t);
  const tip = polarPoint(mid, lerpAngleRad(ang2A, ang2B, t), len2);

  return { mid, tip };
}

// =============================================================================
// 5 PROTOTYPE EXERCISE RIGS (Exact IDs matching apps/api/src/db/seed.ts)
// =============================================================================

const RIGS: Record<string, KinematicExerciseRig> = {
  // ---------------------------------------------------------------------------
  // 1. KETTLEBELL SWING — Side view facing right (Setup -> Hinge -> Drive -> Float)
  // ---------------------------------------------------------------------------
  'ex-kb-swing': {
    meta: {
      exerciseId: 'ex-kb-swing',
      accentTone: 'work',
      phases: [
        {
          index: 0,
          labelDe: 'Setup',
          breath: 'in',
          cueDe: 'Kugel eine Fußlänge vor dir, Rücken neutral & Lat aktiv.',
          durationMs: 950,
        },
        {
          index: 1,
          labelDe: 'Hinge',
          breath: 'in',
          cueDe: 'Hüfte tief nach hinten, Kugel hoch zwischen die Beine ziehen.',
          durationMs: 850,
        },
        {
          index: 2,
          labelDe: 'Hüft-Impuls',
          breath: 'out',
          cueDe: 'Hüfte explosiv strecken, Gesäß & Bauch fest anspannen.',
          durationMs: 750,
        },
        {
          index: 3,
          labelDe: 'Float',
          breath: 'hold',
          cueDe: 'Kugel schwebt auf Brusthöhe — stehender Plank, Arme locker.',
          durationMs: 900,
        },
      ],
    },
    titleDe: 'Kettlebell Swing',
    groundStyle: 'floor',
    groundY: 238,
    torsoProfile: { chestHalfW: 11.5, waistHalfW: 8.5, hipHalfW: 10.5 },
    legN: { mode: 'ik', thighLen: 42, shinLen: 38, bendSign: -1 },
    legF: { mode: 'ik', thighLen: 42, shinLen: 38, bendSign: -1 },
    armN: { mode: 'fk', upperArmLen: 34, forearmLen: 32, bendSign: 1 },
    armF: { mode: 'fk', upperArmLen: 34, forearmLen: 32, bendSign: 1 },
    trajectoryPath: 'M 122 214 Q 194 236 242 152 Q 254 124 244 98',
    highlightJoints: ['hipN', 'shoulderN'],
    keyframes: [
      // Phase 0: Setup (athletic hike stance reaching forward to bell resting on floor)
      {
        hipN: { x: 118, y: 174 },
        hipF: { x: 113, y: 172 },
        shoulderN: { x: 165, y: 154 },
        shoulderF: { x: 160, y: 152 },
        neck: { x: 173, y: 148 },
        head: { x: 184, y: 141 },
        gazeAngleDeg: 36,
        elbowN: { x: 186, y: 181 },
        handN: { x: 206, y: 207 },
        elbowF: { x: 181, y: 179 },
        handF: { x: 201, y: 205 },
        kneeN: { x: 154, y: 193 },
        ankleN: { x: 158, y: 230 },
        toeN: { x: 176, y: 236 },
        kneeF: { x: 147, y: 191 },
        ankleF: { x: 150, y: 228 },
        toeF: { x: 168, y: 234 },
        bell: {
          anchor: 'bothMid',
          gripStyle: 'handle',
          offsetDist: 19,
          hangAngleDeg: 64,
          layer: 'betweenArms',
        },
      },
      // Phase 1: Hinge (deep athletic hip-hinge, bell hiked high between thighs)
      {
        hipN: { x: 115, y: 163 },
        hipF: { x: 110, y: 161 },
        shoulderN: { x: 163, y: 145 },
        shoulderF: { x: 158, y: 143 },
        neck: { x: 172, y: 141 },
        head: { x: 184, y: 136 },
        gazeAngleDeg: 26,
        elbowN: { x: 150, y: 176 },
        handN: { x: 134, y: 203 },
        elbowF: { x: 145, y: 174 },
        handF: { x: 129, y: 201 },
        kneeN: { x: 152, y: 192 },
        ankleN: { x: 158, y: 230 },
        toeN: { x: 176, y: 236 },
        kneeF: { x: 145, y: 190 },
        ankleF: { x: 150, y: 228 },
        toeF: { x: 168, y: 234 },
        bell: {
          anchor: 'bothMid',
          gripStyle: 'handle',
          offsetDist: 17,
          hangAngleDeg: 138,
          layer: 'betweenArms',
        },
      },
      // Phase 2: Hüft-Impuls (explosive hip snap launching bell forward)
      {
        hipN: { x: 151, y: 152 },
        hipF: { x: 145, y: 150 },
        shoulderN: { x: 165, y: 103 },
        shoulderF: { x: 159, y: 101 },
        neck: { x: 168, y: 94 },
        head: { x: 171, y: 82 },
        gazeAngleDeg: 6,
        elbowN: { x: 192, y: 124 },
        handN: { x: 217, y: 144 },
        elbowF: { x: 186, y: 122 },
        handF: { x: 211, y: 142 },
        kneeN: { x: 162, y: 192 },
        ankleN: { x: 158, y: 230 },
        toeN: { x: 176, y: 236 },
        kneeF: { x: 154, y: 190 },
        ankleF: { x: 150, y: 228 },
        toeF: { x: 168, y: 234 },
        bell: {
          anchor: 'bothMid',
          gripStyle: 'handle',
          offsetDist: 17,
          hangAngleDeg: 38,
          layer: 'betweenArms',
        },
      },
      // Phase 3: Float (tall standing plank, arms parallel to floor, bell weightless)
      {
        hipN: { x: 157, y: 150 },
        hipF: { x: 151, y: 148 },
        shoulderN: { x: 156, y: 99 },
        shoulderF: { x: 150, y: 97 },
        neck: { x: 156, y: 90 },
        head: { x: 157, y: 78 },
        gazeAngleDeg: 0,
        elbowN: { x: 190, y: 100 },
        handN: { x: 222, y: 99 },
        elbowF: { x: 184, y: 98 },
        handF: { x: 216, y: 97 },
        kneeN: { x: 160, y: 192 },
        ankleN: { x: 158, y: 230 },
        toeN: { x: 176, y: 236 },
        kneeF: { x: 152, y: 190 },
        ankleF: { x: 150, y: 228 },
        toeF: { x: 168, y: 234 },
        bell: {
          anchor: 'bothMid',
          gripStyle: 'handle',
          offsetDist: 17,
          hangAngleDeg: 3,
          layer: 'betweenArms',
        },
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 2. GOBLET SQUAT — 3/4 front-side view (Rack -> Absenken -> Tiefe Hocke -> Aufstehen)
  // ---------------------------------------------------------------------------
  'ex-goblet-squat': {
    meta: {
      exerciseId: 'ex-goblet-squat',
      accentTone: 'work',
      phases: [
        {
          index: 0,
          labelDe: 'Rack',
          breath: 'in',
          cueDe: 'Kugel eng an den Hörnern vor der Brust, Ellbogen nach unten.',
          durationMs: 1000,
        },
        {
          index: 1,
          labelDe: 'Absenken',
          breath: 'in',
          cueDe: 'Kontrolliert nach hinten-unten setzen, Brust bleibt stolz.',
          durationMs: 1100,
        },
        {
          index: 2,
          labelDe: 'Tiefe Hocke',
          breath: 'hold',
          cueDe: 'Ellbogen innen an den Knien, Fersen fest am Boden.',
          durationMs: 1050,
        },
        {
          index: 3,
          labelDe: 'Aufstehen',
          breath: 'out',
          cueDe: 'Über den ganzen Fuß kraftvoll hochdrücken, Hüfte strecken.',
          durationMs: 950,
        },
      ],
    },
    titleDe: 'Goblet Squat',
    groundStyle: 'floor',
    groundY: 238,
    torsoProfile: { chestHalfW: 14, waistHalfW: 10.5, hipHalfW: 12.5 },
    legN: { mode: 'ik', thighLen: 42, shinLen: 38, bendSign: -1 },
    legF: { mode: 'ik', thighLen: 42, shinLen: 38, bendSign: -1 },
    armN: { mode: 'fk', upperArmLen: 31, forearmLen: 26, bendSign: 1 },
    armF: { mode: 'fk', upperArmLen: 31, forearmLen: 26, bendSign: 1 },
    trajectoryPath: 'M 184 114 L 184 186',
    alignmentLine: { x1: 184, y1: 112, x2: 184, y2: 236 },
    highlightJoints: ['hipN', 'kneeN'],
    keyframes: [
      // Phase 0: Rack (tall upright stance, bell held by horns at sternum)
      {
        hipN: { x: 154, y: 153 },
        hipF: { x: 182, y: 151 },
        shoulderN: { x: 153, y: 103 },
        shoulderF: { x: 185, y: 101 },
        neck: { x: 169, y: 93 },
        head: { x: 171, y: 81 },
        gazeAngleDeg: 8,
        elbowN: { x: 161, y: 133 },
        handN: { x: 176, y: 116 },
        elbowF: { x: 196, y: 130 },
        handF: { x: 192, y: 115 },
        kneeN: { x: 152, y: 194 },
        ankleN: { x: 146, y: 232 },
        toeN: { x: 163, y: 238 },
        kneeF: { x: 192, y: 191 },
        ankleF: { x: 192, y: 229 },
        toeF: { x: 209, y: 235 },
        bell: {
          anchor: 'bothMid',
          gripStyle: 'horns',
          offsetDist: 14,
          hangAngleDeg: 90,
          layer: 'inFrontOfTorso',
        },
      },
      // Phase 1: Absenken (controlled descent, knees tracking outward)
      {
        hipN: { x: 142, y: 181 },
        hipF: { x: 169, y: 179 },
        shoulderN: { x: 152, y: 132 },
        shoulderF: { x: 184, y: 130 },
        neck: { x: 168, y: 122 },
        head: { x: 172, y: 110 },
        gazeAngleDeg: 10,
        elbowN: { x: 160, y: 162 },
        handN: { x: 176, y: 145 },
        elbowF: { x: 195, y: 159 },
        handF: { x: 192, y: 144 },
        kneeN: { x: 170, y: 199 },
        ankleN: { x: 146, y: 232 },
        toeN: { x: 163, y: 238 },
        kneeF: { x: 203, y: 197 },
        ankleF: { x: 192, y: 229 },
        toeF: { x: 209, y: 235 },
        bell: {
          anchor: 'bothMid',
          gripStyle: 'horns',
          offsetDist: 14,
          hangAngleDeg: 90,
          layer: 'inFrontOfTorso',
        },
      },
      // Phase 2: Tiefe Hocke (deep below-parallel goblet squat, proud chest)
      {
        hipN: { x: 137, y: 205 },
        hipF: { x: 164, y: 203 },
        shoulderN: { x: 150, y: 156 },
        shoulderF: { x: 182, y: 154 },
        neck: { x: 166, y: 146 },
        head: { x: 170, y: 134 },
        gazeAngleDeg: 10,
        elbowN: { x: 161, y: 186 },
        handN: { x: 176, y: 169 },
        elbowF: { x: 194, y: 183 },
        handF: { x: 192, y: 168 },
        kneeN: { x: 174, y: 202 },
        ankleN: { x: 146, y: 232 },
        toeN: { x: 163, y: 238 },
        kneeF: { x: 205, y: 200 },
        ankleF: { x: 192, y: 229 },
        toeF: { x: 209, y: 235 },
        bell: {
          anchor: 'bothMid',
          gripStyle: 'horns',
          offsetDist: 14,
          hangAngleDeg: 90,
          layer: 'inFrontOfTorso',
        },
      },
      // Phase 3: Aufstehen (strong mid-upper ascent driving through heels)
      {
        hipN: { x: 148, y: 166 },
        hipF: { x: 176, y: 164 },
        shoulderN: { x: 153, y: 116 },
        shoulderF: { x: 185, y: 114 },
        neck: { x: 169, y: 106 },
        head: { x: 171, y: 94 },
        gazeAngleDeg: 6,
        elbowN: { x: 161, y: 146 },
        handN: { x: 176, y: 129 },
        elbowF: { x: 196, y: 143 },
        handF: { x: 192, y: 128 },
        kneeN: { x: 164, y: 197 },
        ankleN: { x: 146, y: 232 },
        toeN: { x: 163, y: 238 },
        kneeF: { x: 200, y: 194 },
        ankleF: { x: 192, y: 229 },
        toeF: { x: 209, y: 235 },
        bell: {
          anchor: 'bothMid',
          gripStyle: 'horns',
          offsetDist: 14,
          hangAngleDeg: 90,
          layer: 'inFrontOfTorso',
        },
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 3. ONE-ARM CLEAN & PRESS — 3/4 front view (Hinge & Zug -> Rack -> Press -> Lockout)
  // ---------------------------------------------------------------------------
  'ex-clean-press': {
    meta: {
      exerciseId: 'ex-clean-press',
      accentTone: 'work',
      phases: [
        {
          index: 0,
          labelDe: 'Hinge & Zug',
          breath: 'in',
          cueDe: 'Hüfte nach hinten, Kugel eng am Körper hochziehen.',
          durationMs: 950,
        },
        {
          index: 1,
          labelDe: 'Rack-Position',
          breath: 'in',
          cueDe: 'Unterarm senkrecht, Handgelenk gerade, Rumpf fest.',
          durationMs: 1000,
        },
        {
          index: 2,
          labelDe: 'Überkopf-Press',
          breath: 'out',
          cueDe: 'Gesäß & Bauch fest, Kugel kraftvoll nach oben drücken.',
          durationMs: 950,
        },
        {
          index: 3,
          labelDe: 'Lockout',
          breath: 'hold',
          cueDe: 'Arm gestreckt neben dem Ohr, Schulter aktiv stabil.',
          durationMs: 1000,
        },
      ],
    },
    titleDe: 'One-Arm Clean & Press',
    groundStyle: 'floor',
    groundY: 238,
    torsoProfile: { chestHalfW: 15, waistHalfW: 11.5, hipHalfW: 13 },
    legN: { mode: 'ik', thighLen: 42, shinLen: 38, bendSign: 1 },
    legF: { mode: 'ik', thighLen: 42, shinLen: 38, bendSign: -1 },
    armN: { mode: 'fk', upperArmLen: 32, forearmLen: 30, bendSign: 1 },
    armF: { mode: 'fk', upperArmLen: 32, forearmLen: 30, bendSign: -1 },
    // Classic unilateral kettlebell J-curve trajectory from clean pull -> rack -> overhead lockout
    trajectoryPath: 'M 166 196 C 172 154 166 126 164 108 C 146 92 142 74 157 38',
    headPerspective: 'threeQuarter',
    highlightJoints: ['shoulderN', 'elbowN'],
    keyframes: [
      // Phase 0: Hinge & Zug (athletic pull close to midline, free arm counterbalancing)
      {
        hipN: { x: 164, y: 167 },
        hipF: { x: 194, y: 166 },
        shoulderN: { x: 159, y: 120 },
        shoulderF: { x: 193, y: 119 },
        neck: { x: 176, y: 111 },
        head: { x: 176, y: 99 },
        gazeAngleDeg: 145,
        elbowN: { x: 154, y: 152 },
        handN: { x: 166, y: 180 },
        elbowF: { x: 215, y: 141 },
        handF: { x: 232, y: 165 },
        kneeN: { x: 152, y: 196 },
        ankleN: { x: 158, y: 230 },
        toeN: { x: 148, y: 236 },
        kneeF: { x: 210, y: 195 },
        ankleF: { x: 204, y: 229 },
        toeF: { x: 214, y: 235 },
        bell: {
          anchor: 'nearHand',
          gripStyle: 'handle',
          offsetDist: 16,
          hangAngleDeg: 90,
          layer: 'onNearArm',
        },
      },
      // Phase 1: Rack-Position (tall standing core brace, elbow tucked to ribs, straight wrist)
      {
        hipN: { x: 164, y: 152 },
        hipF: { x: 196, y: 151 },
        shoulderN: { x: 161, y: 102 },
        shoulderF: { x: 197, y: 101 },
        neck: { x: 179, y: 92 },
        head: { x: 179, y: 80 },
        gazeAngleDeg: 165,
        elbowN: { x: 157, y: 134 },
        handN: { x: 170, y: 107 },
        elbowF: { x: 214, y: 127 },
        handF: { x: 235, y: 143 },
        kneeN: { x: 159, y: 192 },
        ankleN: { x: 158, y: 230 },
        toeN: { x: 148, y: 236 },
        kneeF: { x: 202, y: 191 },
        ankleF: { x: 204, y: 229 },
        toeF: { x: 214, y: 235 },
        bell: {
          anchor: 'nearHand',
          gripStyle: 'handle',
          offsetDist: 13,
          hangAngleDeg: 148,
          layer: 'onNearArm',
        },
      },
      // Phase 2: Überkopf-Press (driving upward cleanly with vertical forearm)
      {
        hipN: { x: 164, y: 152 },
        hipF: { x: 196, y: 151 },
        shoulderN: { x: 161, y: 101 },
        shoulderF: { x: 197, y: 102 },
        neck: { x: 179, y: 92 },
        head: { x: 179, y: 80 },
        gazeAngleDeg: 170,
        elbowN: { x: 135, y: 96 },
        handN: { x: 148, y: 68 },
        elbowF: { x: 218, y: 126 },
        handF: { x: 241, y: 137 },
        kneeN: { x: 159, y: 192 },
        ankleN: { x: 158, y: 230 },
        toeN: { x: 148, y: 236 },
        kneeF: { x: 202, y: 191 },
        ankleF: { x: 204, y: 229 },
        toeF: { x: 214, y: 235 },
        bell: {
          anchor: 'nearHand',
          gripStyle: 'handle',
          offsetDist: 13,
          hangAngleDeg: 158,
          layer: 'onNearArm',
        },
      },
      // Phase 3: Lockout (bicep by ear, wrist-elbow-shoulder stacked vertically)
      {
        hipN: { x: 164, y: 152 },
        hipF: { x: 196, y: 151 },
        shoulderN: { x: 161, y: 100 },
        shoulderF: { x: 197, y: 102 },
        neck: { x: 179, y: 92 },
        head: { x: 179, y: 80 },
        gazeAngleDeg: 175,
        elbowN: { x: 160, y: 68 },
        handN: { x: 161, y: 38 },
        elbowF: { x: 220, y: 124 },
        handF: { x: 243, y: 134 },
        kneeN: { x: 159, y: 192 },
        ankleN: { x: 158, y: 230 },
        toeN: { x: 148, y: 236 },
        kneeF: { x: 202, y: 191 },
        ankleF: { x: 204, y: 229 },
        toeF: { x: 214, y: 235 },
        bell: {
          anchor: 'nearHand',
          gripStyle: 'handle',
          offsetDist: 13,
          hangAngleDeg: 164,
          layer: 'onNearArm',
        },
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 4. HERABSCHAUENDER HUND — Side view on yoga mat (Vierfüßler -> Hüfte -> Rücken -> Fersen)
  // ---------------------------------------------------------------------------
  'ex-downward-dog': {
    meta: {
      exerciseId: 'ex-downward-dog',
      accentTone: 'stretch',
      phases: [
        {
          index: 0,
          labelDe: 'Vierfüßler',
          breath: 'in',
          cueDe: 'Hände unter den Schultern, Knie unter der Hüfte, Zehen aufstellen.',
          durationMs: 1100,
        },
        {
          index: 1,
          labelDe: 'Hüfte heben',
          breath: 'out',
          cueDe: 'Sitzbeinhöcker hoch zur Decke schieben, Knie noch leicht weich.',
          durationMs: 1150,
        },
        {
          index: 2,
          labelDe: 'Rücken strecken',
          breath: 'in',
          cueDe: 'Hände schieben die Matte weg — lange gerade Linie bis zur Hüfte.',
          durationMs: 1200,
        },
        {
          index: 3,
          labelDe: 'Fersen sanft senken',
          breath: 'out',
          cueDe: 'Fersen sanft Richtung Matte schmelzen, Nacken entspannt locker.',
          durationMs: 1300,
        },
      ],
    },
    titleDe: 'Herabschauender Hund',
    groundStyle: 'mat',
    groundY: 234,
    torsoProfile: { chestHalfW: 11, waistHalfW: 8.2, hipHalfW: 10 },
    legN: { mode: 'ik', thighLen: 46, shinLen: 44, bendSign: -1 },
    legF: { mode: 'ik', thighLen: 46, shinLen: 44, bendSign: -1 },
    armN: { mode: 'ik', upperArmLen: 32, forearmLen: 30, bendSign: 1 },
    armF: { mode: 'ik', upperArmLen: 32, forearmLen: 30, bendSign: 1 },
    // Delicate stretch-flow arc highlighting lengthening along back body
    trajectoryPath: 'M 250 220 L 169 135 L 116 218',
    highlightJoints: ['hipN', 'shoulderN', 'ankleN'],
    keyframes: [
      // Phase 0: Vierfüßler (tabletop on mat, hands under shoulders, knees under hips)
      {
        hipN: { x: 182, y: 182 },
        hipF: { x: 176, y: 180 },
        shoulderN: { x: 238, y: 172 },
        shoulderF: { x: 232, y: 170 },
        neck: { x: 247, y: 170 },
        head: { x: 259, y: 169 },
        gazeAngleDeg: 68,
        elbowN: { x: 244, y: 202 },
        handN: { x: 250, y: 232 },
        elbowF: { x: 238, y: 200 },
        handF: { x: 244, y: 230 },
        kneeN: { x: 178, y: 228 },
        ankleN: { x: 136, y: 223 },
        toeN: { x: 132, y: 234 },
        kneeF: { x: 172, y: 226 },
        ankleF: { x: 130, y: 221 },
        toeF: { x: 126, y: 232 },
      },
      // Phase 1: Hüfte heben (knees hovering, hips rising up & back, heels lifted)
      {
        hipN: { x: 172, y: 147 },
        hipF: { x: 166, y: 145 },
        shoulderN: { x: 211, y: 186 },
        shoulderF: { x: 205, y: 184 },
        neck: { x: 217, y: 194 },
        head: { x: 225, y: 203 },
        gazeAngleDeg: 142,
        elbowN: { x: 231, y: 209 },
        handN: { x: 250, y: 232 },
        elbowF: { x: 225, y: 207 },
        handF: { x: 244, y: 230 },
        kneeN: { x: 161, y: 191 },
        ankleN: { x: 129, y: 217 },
        toeN: { x: 132, y: 234 },
        kneeF: { x: 155, y: 189 },
        ankleF: { x: 123, y: 215 },
        toeF: { x: 126, y: 232 },
      },
      // Phase 2: Rücken strecken (crisp straight hand-shoulder-hip diagonal line, heels high)
      {
        hipN: { x: 173, y: 142 },
        hipF: { x: 167, y: 140 },
        shoulderN: { x: 212, y: 184 },
        shoulderF: { x: 206, y: 182 },
        neck: { x: 218, y: 191 },
        head: { x: 226, y: 201 },
        gazeAngleDeg: 152,
        elbowN: { x: 231, y: 208 },
        handN: { x: 250, y: 232 },
        elbowF: { x: 225, y: 206 },
        handF: { x: 244, y: 230 },
        kneeN: { x: 152, y: 183 },
        ankleN: { x: 128, y: 216 },
        toeN: { x: 132, y: 234 },
        kneeF: { x: 146, y: 181 },
        ankleF: { x: 122, y: 214 },
        toeF: { x: 126, y: 232 },
      },
      // Phase 3: Fersen sanft senken (long spine, heels melting softly down toward mat)
      {
        hipN: { x: 169, y: 148 },
        hipF: { x: 163, y: 146 },
        shoulderN: { x: 209, y: 188 },
        shoulderF: { x: 203, y: 186 },
        neck: { x: 215, y: 195 },
        head: { x: 223, y: 205 },
        gazeAngleDeg: 156,
        elbowN: { x: 230, y: 210 },
        handN: { x: 250, y: 232 },
        elbowF: { x: 224, y: 208 },
        handF: { x: 244, y: 230 },
        kneeN: { x: 147, y: 188 },
        ankleN: { x: 122, y: 227 },
        toeN: { x: 134, y: 234 },
        kneeF: { x: 141, y: 186 },
        ankleF: { x: 116, y: 225 },
        toeF: { x: 128, y: 232 },
      },
    ],
  },

  // ---------------------------------------------------------------------------
  // 5. HALF TURKISH GET-UP — Side-3/4 floor view on mat (Press -> Ellbogen -> Brücke -> Bein durch)
  // ---------------------------------------------------------------------------
  'ex-kb-turkish-getup': {
    meta: {
      exerciseId: 'ex-kb-turkish-getup',
      accentTone: 'work',
      phases: [
        {
          index: 0,
          labelDe: 'Press am Boden',
          breath: 'out',
          cueDe: 'Arm mit Kugel senkrecht, gleichseitiges Bein aufgestellt, Blick zur Kugel.',
          durationMs: 1150,
        },
        {
          index: 1,
          labelDe: 'Auf den Ellbogen',
          breath: 'out',
          cueDe: 'Über den freien Ellbogen aufrichten, Brust stolz — Arm bleibt senkrecht.',
          durationMs: 1150,
        },
        {
          index: 2,
          labelDe: 'Hohe Brücke',
          breath: 'out',
          cueDe: 'Auf die freie Hand stützen und Hüfte hoch in die Brücke drücken.',
          durationMs: 1150,
        },
        {
          index: 3,
          labelDe: 'Bein durchziehen',
          breath: 'in',
          cueDe: 'Gestrecktes Bein sauber unter die Hüfte ins Knie ziehen, Blick bleibt oben.',
          durationMs: 1200,
        },
      ],
    },
    titleDe: 'Half Turkish Get-Up',
    groundStyle: 'mat',
    groundY: 234,
    torsoProfile: { chestHalfW: 12, waistHalfW: 9, hipHalfW: 11 },
    legN: { mode: 'ik', thighLen: 44, shinLen: 42, bendSign: -1 },
    legF: { mode: 'sweep', thighLen: 44, shinLen: 42, bendSign: -1 },
    armN: { mode: 'fk', upperArmLen: 32, forearmLen: 30, bendSign: 1 },
    armF: { mode: 'fk', upperArmLen: 32, forearmLen: 30, bendSign: -1 },
    // Vertical ascending column of the locked kettlebell
    trajectoryPath: 'M 118 158 C 128 134 132 108 136 86',
    alignmentLine: { x1: 134, y1: 70, x2: 134, y2: 234 },
    showGazeSightline: true,
    highlightJoints: ['shoulderN', 'hipN'],
    keyframes: [
      // Phase 0: Press am Boden (supine on mat, near leg bent, KB arm strictly vertical)
      {
        hipN: { x: 174, y: 222 },
        hipF: { x: 170, y: 226 },
        shoulderN: { x: 122, y: 220 },
        shoulderF: { x: 118, y: 225 },
        neck: { x: 108, y: 224 },
        head: { x: 95, y: 222 },
        gazeAngleDeg: -75,
        elbowN: { x: 122, y: 188 },
        handN: { x: 122, y: 158 },
        elbowF: { x: 102, y: 230 },
        handF: { x: 78, y: 232 },
        kneeN: { x: 206, y: 192 },
        ankleN: { x: 224, y: 229 },
        toeN: { x: 240, y: 233 },
        kneeF: { x: 214, y: 227 },
        ankleF: { x: 256, y: 229 },
        toeF: { x: 264, y: 217 },
        bell: {
          anchor: 'nearHand',
          gripStyle: 'handle',
          offsetDist: 12,
          hangAngleDeg: 158,
          layer: 'onNearArm',
        },
      },
      // Phase 1: Auf den Ellbogen (rolled onto far elbow, proud chest, KB arm strictly vertical)
      {
        hipN: { x: 176, y: 222 },
        hipF: { x: 172, y: 226 },
        shoulderN: { x: 134, y: 191 },
        shoulderF: { x: 126, y: 198 },
        neck: { x: 124, y: 184 },
        head: { x: 114, y: 174 },
        gazeAngleDeg: -77,
        elbowN: { x: 134, y: 159 },
        handN: { x: 134, y: 129 },
        elbowF: { x: 120, y: 230 },
        handF: { x: 92, y: 232 },
        kneeN: { x: 207, y: 192 },
        ankleN: { x: 224, y: 229 },
        toeN: { x: 240, y: 233 },
        kneeF: { x: 216, y: 227 },
        ankleF: { x: 258, y: 229 },
        toeF: { x: 266, y: 217 },
        bell: {
          anchor: 'nearHand',
          gripStyle: 'handle',
          offsetDist: 12,
          hangAngleDeg: 158,
          layer: 'onNearArm',
        },
      },
      // Phase 2: Hohe Brücke (tall far hand support, hips bridged high off mat, KB arm vertical)
      {
        hipN: { x: 182, y: 184 },
        hipF: { x: 176, y: 189 },
        shoulderN: { x: 134, y: 162 },
        shoulderF: { x: 124, y: 172 },
        neck: { x: 126, y: 153 },
        head: { x: 118, y: 142 },
        gazeAngleDeg: -82,
        elbowN: { x: 134, y: 130 },
        handN: { x: 134, y: 100 },
        elbowF: { x: 116, y: 202 },
        handF: { x: 108, y: 232 },
        kneeN: { x: 223, y: 187 },
        ankleN: { x: 224, y: 229 },
        toeN: { x: 240, y: 233 },
        kneeF: { x: 216, y: 209 },
        ankleF: { x: 254, y: 228 },
        toeF: { x: 262, y: 216 },
        bell: {
          anchor: 'nearHand',
          gripStyle: 'handle',
          offsetDist: 12,
          hangAngleDeg: 158,
          layer: 'onNearArm',
        },
      },
      // Phase 3: Bein durchziehen (far leg swept cleanly underneath to kneel, gaze locked on bell)
      {
        hipN: { x: 178, y: 180 },
        hipF: { x: 170, y: 185 },
        shoulderN: { x: 138, y: 153 },
        shoulderF: { x: 124, y: 171 },
        neck: { x: 132, y: 144 },
        head: { x: 126, y: 132 },
        gazeAngleDeg: -88,
        elbowN: { x: 138, y: 121 },
        handN: { x: 138, y: 91 },
        elbowF: { x: 118, y: 202 },
        handF: { x: 112, y: 232 },
        kneeN: { x: 220, y: 187 },
        ankleN: { x: 224, y: 229 },
        toeN: { x: 240, y: 233 },
        kneeF: { x: 160, y: 228 },
        ankleF: { x: 124, y: 229 },
        toeF: { x: 116, y: 233 },
        bell: {
          anchor: 'nearHand',
          gripStyle: 'handle',
          offsetDist: 12,
          hangAngleDeg: 158,
          layer: 'onNearArm',
        },
      },
    ],
  },
};

export const KINEMATIC_EXERCISES: Record<string, KinematicExerciseMeta> = Object.fromEntries(
  Object.entries(RIGS).map(([id, rig]) => [id, rig.meta]),
);

export function hasKinematicMotion(exerciseId: string): boolean {
  return Object.prototype.hasOwnProperty.call(RIGS, exerciseId);
}

export function getActivePhaseIndex(progress: number): number {
  const wrapped = ((progress % 1) + 1) % 1;
  return Math.floor(wrapped * 4) % 4;
}

/**
 * Evaluates the articulated 14-joint kinematic pose at normalized loop progress [0, 1).
 * Uses polar forward kinematics for torso/head/free limbs and analytical 2-bone IK
 * for grounded legs/hands so bone lengths remain anatomically consistent without foot-skate.
 */
export function sampleKinematicPose(
  exerciseId: string,
  progress: number,
): SampledKinematicPose | null {
  const rig = RIGS[exerciseId];
  if (!rig) return null;

  const wrapped = ((progress % 1) + 1) % 1;
  const scaled = wrapped * 4;
  const idxA = Math.floor(scaled) % 4;
  const idxB = (idxA + 1) % 4;
  const localT = scaled - Math.floor(scaled);
  const u = easeWithDwell(localT);

  const kfA = rig.keyframes[idxA] ?? rig.keyframes[0];
  const kfB = rig.keyframes[idxB] ?? rig.keyframes[0];
  const phase = rig.meta.phases[idxA] ?? rig.meta.phases[0];
  if (!phase) return null;

  // 1. Pelvis root & polar spine interpolation (preserves constant torso length across hinges/rolls)
  const hipMidA = midVec(kfA.hipN, kfA.hipF);
  const hipMidB = midVec(kfB.hipN, kfB.hipF);
  const hipMid = lerpVec(hipMidA, hipMidB, u);

  const hipN = addVec(hipMid, lerpVec(subVec(kfA.hipN, hipMidA), subVec(kfB.hipN, hipMidB), u));
  const hipF = addVec(hipMid, lerpVec(subVec(kfA.hipF, hipMidA), subVec(kfB.hipF, hipMidB), u));

  const shoulderMidA = midVec(kfA.shoulderN, kfA.shoulderF);
  const shoulderMidB = midVec(kfB.shoulderN, kfB.shoulderF);
  const spineAng = lerpAngleRad(
    angleRad(hipMidA, shoulderMidA),
    angleRad(hipMidB, shoulderMidB),
    u,
  );
  const spineLen = lerp(distVec(hipMidA, shoulderMidA), distVec(hipMidB, shoulderMidB), u);
  const shoulderMid = polarPoint(hipMid, spineAng, spineLen);

  const shoulderN = addVec(
    shoulderMid,
    lerpVec(subVec(kfA.shoulderN, shoulderMidA), subVec(kfB.shoulderN, shoulderMidB), u),
  );
  const shoulderF = addVec(
    shoulderMid,
    lerpVec(subVec(kfA.shoulderF, shoulderMidA), subVec(kfB.shoulderF, shoulderMidB), u),
  );

  // 2. Neck & Head via polar FK from shoulderMid
  const neckAng = lerpAngleRad(angleRad(shoulderMidA, kfA.neck), angleRad(shoulderMidB, kfB.neck), u);
  const neckLen = lerp(distVec(shoulderMidA, kfA.neck), distVec(shoulderMidB, kfB.neck), u);
  const neck = polarPoint(shoulderMid, neckAng, neckLen);

  const headAng = lerpAngleRad(angleRad(kfA.neck, kfA.head), angleRad(kfB.neck, kfB.head), u);
  const headLen = lerp(distVec(kfA.neck, kfA.head), distVec(kfB.neck, kfB.head), u);
  const head = polarPoint(neck, headAng, headLen);
  const gazeAngleDeg = lerpAngleDeg(kfA.gazeAngleDeg, kfB.gazeAngleDeg, u);

  // 3. Arms (IK for mat-anchored hands, polar FK for swinging/pressing arms)
  let elbowN: Vec2;
  let handN: Vec2;
  if (rig.armN.mode === 'ik') {
    handN = lerpVec(kfA.handN, kfB.handN, u);
    elbowN = solveTwoBoneIK(
      shoulderN,
      handN,
      rig.armN.upperArmLen,
      rig.armN.forearmLen,
      rig.armN.bendSign,
    );
  } else {
    const res = interpolateChainFK(
      shoulderN,
      kfA.shoulderN,
      kfA.elbowN,
      kfA.handN,
      kfB.shoulderN,
      kfB.elbowN,
      kfB.handN,
      u,
    );
    elbowN = res.mid;
    handN = res.tip;
  }

  let elbowF: Vec2;
  let handF: Vec2;
  if (rig.armF.mode === 'ik') {
    handF = lerpVec(kfA.handF, kfB.handF, u);
    elbowF = solveTwoBoneIK(
      shoulderF,
      handF,
      rig.armF.upperArmLen,
      rig.armF.forearmLen,
      rig.armF.bendSign,
    );
  } else {
    const res = interpolateChainFK(
      shoulderF,
      kfA.shoulderF,
      kfA.elbowF,
      kfA.handF,
      kfB.shoulderF,
      kfB.elbowF,
      kfB.handF,
      u,
    );
    elbowF = res.mid;
    handF = res.tip;
  }

  // 4. Legs (IK for grounded feet, polar FK for sweeping leg in Half TGU)
  let kneeN: Vec2;
  let ankleN: Vec2;
  let toeN: Vec2;
  if (rig.legN.mode === 'ik') {
    ankleN = lerpVec(kfA.ankleN, kfB.ankleN, u);
    toeN = lerpVec(kfA.toeN, kfB.toeN, u);
    kneeN = solveTwoBoneIK(
      hipN,
      ankleN,
      rig.legN.thighLen,
      rig.legN.shinLen,
      rig.legN.bendSign,
    );
  } else {
    const res = interpolateChainFK(
      hipN,
      kfA.hipN,
      kfA.kneeN,
      kfA.ankleN,
      kfB.hipN,
      kfB.kneeN,
      kfB.ankleN,
      u,
    );
    kneeN = res.mid;
    ankleN = res.tip;
    const footAng = lerpAngleRad(angleRad(kfA.ankleN, kfA.toeN), angleRad(kfB.ankleN, kfB.toeN), u);
    const footLen = lerp(distVec(kfA.ankleN, kfA.toeN), distVec(kfB.ankleN, kfB.toeN), u);
    toeN = polarPoint(ankleN, footAng, footLen);
  }

  let kneeF: Vec2;
  let ankleF: Vec2;
  let toeF: Vec2;
  if (rig.legF.mode === 'ik') {
    ankleF = lerpVec(kfA.ankleF, kfB.ankleF, u);
    toeF = lerpVec(kfA.toeF, kfB.toeF, u);
    kneeF = solveTwoBoneIK(
      hipF,
      ankleF,
      rig.legF.thighLen,
      rig.legF.shinLen,
      rig.legF.bendSign,
    );
  } else if (rig.legF.mode === 'sweep') {
    // 3D perspective floor-sweep (e.g. Half TGU leg sweep under hips):
    // glides knee & foot smoothly across the mat plane without dipping below groundY.
    const floorCap = rig.groundY - 4;
    const rawKnee = lerpVec(kfA.kneeF, kfB.kneeF, u);
    const rawAnkle = lerpVec(kfA.ankleF, kfB.ankleF, u);
    const rawToe = lerpVec(kfA.toeF, kfB.toeF, u);
    // Keep knee within natural thigh reach while never piercing the mat
    const thighDir = angleRad(hipF, rawKnee);
    const thighDist = Math.min(rig.legF.thighLen, distVec(hipF, rawKnee));
    const clampedKnee = polarPoint(hipF, thighDir, thighDist);
    kneeF = { x: clampedKnee.x, y: Math.min(floorCap, clampedKnee.y) };
    ankleF = { x: rawAnkle.x, y: Math.min(floorCap, rawAnkle.y) };
    toeF = { x: rawToe.x, y: Math.min(rig.groundY - 1, rawToe.y) };
  } else {
    const res = interpolateChainFK(
      hipF,
      kfA.hipF,
      kfA.kneeF,
      kfA.ankleF,
      kfB.hipF,
      kfB.kneeF,
      kfB.ankleF,
      u,
    );
    kneeF = res.mid;
    ankleF = res.tip;
    const footAng = lerpAngleRad(angleRad(kfA.ankleF, kfA.toeF), angleRad(kfB.ankleF, kfB.toeF), u);
    const footLen = lerp(distVec(kfA.ankleF, kfA.toeF), distVec(kfB.ankleF, kfB.toeF), u);
    toeF = polarPoint(ankleF, footAng, footLen);
  }

  // 5. Kettlebell prop locked dynamically onto gripping hand(s)
  let bell: SampledBellPose | null = null;
  if (kfA.bell && kfB.bell) {
    const gripPos =
      kfA.bell.anchor === 'bothMid'
        ? midVec(handN, handF)
        : kfA.bell.anchor === 'nearHand'
          ? handN
          : handF;
    const hangAngleDeg = lerpAngleDeg(kfA.bell.hangAngleDeg, kfB.bell.hangAngleDeg, u);
    const offsetDist = lerp(kfA.bell.offsetDist, kfB.bell.offsetDist, u);
    const rad = hangAngleDeg * DEG_TO_RAD;
    const bellCenter = {
      x: gripPos.x + Math.cos(rad) * offsetDist,
      y: gripPos.y + Math.sin(rad) * offsetDist,
    };
    bell = {
      gripPos,
      bellCenter,
      hangAngleDeg,
      gripStyle: kfA.bell.gripStyle,
      layer: kfA.bell.layer,
    };
  }

  // 6. Dynamic ground shadow under center of mass
  const comX = hipMid.x * 0.42 + shoulderMid.x * 0.28 + (ankleN.x + ankleF.x) * 0.15;
  const horizontalSpread = Math.abs(Math.max(handN.x, ankleN.x, shoulderN.x) - Math.min(handF.x, ankleF.x, head.x));
  const shadowRadiusX = Math.max(36, Math.min(96, horizontalSpread * 0.48));

  return {
    exerciseId,
    titleDe: rig.titleDe,
    accentTone: rig.meta.accentTone,
    phaseIndex: idxA,
    phase,
    groundStyle: rig.groundStyle,
    groundY: rig.groundY,
    torsoProfile: rig.torsoProfile,
    trajectoryPath: rig.trajectoryPath,
    alignmentLine: rig.alignmentLine,
    showGazeSightline: Boolean(rig.showGazeSightline),
    headPerspective: rig.headPerspective ?? 'profile',
    highlightJoints: rig.highlightJoints,
    hipN,
    hipF,
    shoulderN,
    shoulderF,
    neck,
    head,
    gazeAngleDeg,
    elbowN,
    handN,
    elbowF,
    handF,
    kneeN,
    ankleN,
    toeN,
    kneeF,
    ankleF,
    toeF,
    shadowX: comX,
    shadowRadiusX,
    bell,
  };
}

export { RAD_TO_DEG };
