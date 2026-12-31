export type BreathCue = 'in' | 'out' | 'hold';
export type MotionMode = 'stopmotion' | 'kinematic';

export interface MotionPhaseMeta {
  index: number;
  labelDe: string;
  breath: BreathCue;
  cueDe: string;
  durationMs: number;
}

export interface StopMotionFrame extends MotionPhaseMeta {
  src: string;
}

export interface StopMotionExerciseSpec {
  exerciseId: string;
  slug: string;
  accentTone: 'work' | 'stretch';
  frames: StopMotionFrame[];
}

export interface KinematicExerciseMeta {
  exerciseId: string;
  accentTone: 'work' | 'stretch';
  phases: MotionPhaseMeta[];
}
