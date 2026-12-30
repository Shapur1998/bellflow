import { describe, expect, it } from 'vitest';
import {
  computeTimerSnapshot,
  createWorkoutTimeline,
  formatClockMs,
  formatWeightLabel,
  loginInputSchema,
  type TimelineExercise,
} from './index.js';

const swing: TimelineExercise = {
  id: 'ex-swing',
  nameDe: 'Kettlebell Swing',
  shortCue: 'Hüfte explosiv strecken, Rücken neutral',
  category: 'kettlebell',
  isUnilateral: false,
  primaryMuscles: ['glutes', 'hamstrings'],
};

const hipFlexor: TimelineExercise = {
  id: 'ex-hip',
  nameDe: 'Hüftbeuger-Dehnung',
  shortCue: 'Becken aufrichten, ruhig tief ausatmen',
  category: 'stretching',
  isUnilateral: true,
  primaryMuscles: ['hip_flexors'],
};

const cleanPress: TimelineExercise = {
  id: 'ex-cp',
  nameDe: 'One-Arm Clean & Press',
  shortCue: 'Rumpf fest, sauber über Kopf drücken',
  category: 'kettlebell',
  isUnilateral: true,
  primaryMuscles: ['shoulders', 'core'],
};

describe('createWorkoutTimeline & computeTimerSnapshot', () => {
  it('builds a standard interval block with prep and round rest', () => {
    const timeline = createWorkoutTimeline(
      [
        {
          id: 'b1',
          title: 'KB Intervall',
          blockType: 'interval',
          rounds: 2,
          workSec: 40,
          restSec: 20,
          roundRestSec: 30,
          switchSec: 5,
          unilateralMode: 'alternate_rounds',
          exercises: [swing],
        },
      ],
      { prepSec: 5 },
    );

    expect(timeline.segments.map((s) => `${s.kind}:${s.durationMs / 1000}`)).toEqual([
      'prep:5',
      'work:40',
      'round_rest:30',
      'work:40',
    ]);
    expect(timeline.totalDurationMs).toBe(115_000);
  });

  it('handles sequential_sides unilateral stretching (left -> switch -> right)', () => {
    const timeline = createWorkoutTimeline(
      [
        {
          id: 'b-stretch',
          title: 'Dehnen',
          blockType: 'hold',
          rounds: 1,
          workSec: 45,
          restSec: 10,
          roundRestSec: 0,
          switchSec: 6,
          unilateralMode: 'sequential_sides',
          exercises: [hipFlexor],
        },
      ],
      { prepSec: 0 },
    );

    expect(timeline.segments.map((s) => `${s.kind}:${s.side ?? '-'}:${s.durationMs / 1000}`)).toEqual([
      'stretch:left:45',
      'switch:right:6',
      'stretch:right:45',
    ]);
    expect(timeline.totalDurationMs).toBe(96_000);
  });

  it('handles alternate_rounds unilateral kettlebell exercises', () => {
    const timeline = createWorkoutTimeline(
      [
        {
          id: 'b-kb',
          title: 'Unilateral KB',
          blockType: 'interval',
          rounds: 2,
          workSec: 30,
          restSec: 15,
          roundRestSec: 0,
          switchSec: 5,
          unilateralMode: 'alternate_rounds',
          exercises: [cleanPress],
        },
      ],
      { prepSec: 0 },
    );

    expect(timeline.segments.map((s) => `${s.kind}:${s.side ?? '-'}:${s.round}`)).toEqual([
      'work:left:1',
      'rest:-:1',
      'work:right:2',
    ]);
  });

  it('supports free timer mode without exercises and computes exact drift-free snapshots', () => {
    const timeline = createWorkoutTimeline(
      [
        {
          id: 'free-1',
          title: 'Freier Timer',
          blockType: 'free',
          rounds: 3,
          workSec: 40,
          restSec: 20,
          roundRestSec: 0,
          switchSec: 0,
          unilateralMode: 'alternate_rounds',
          exercises: [],
        },
      ],
      { prepSec: 5 },
    );

    // At 5.2s we are 0.2s into round 1 work (39.8s left -> displays 40s)
    const snap = computeTimerSnapshot(timeline, 5_200, 'running');
    expect(snap.status).toBe('running');
    expect(snap.segment?.kind).toBe('work');
    expect(snap.segment?.round).toBe(1);
    expect(snap.segmentRemainingSec).toBe(40);

    // Jumping past end returns finished cleanly
    const done = computeTimerSnapshot(timeline, 999_999, 'running');
    expect(done.status).toBe('finished');
    expect(done.totalRemainingMs).toBe(0);
    expect(done.overallProgress).toBe(1);
  });

  it('formats clocks and double kettlebell weights cleanly', () => {
    expect(formatClockMs(65_100)).toBe('01:06');
    expect(formatClockMs(0)).toBe('00:00');
    expect(formatWeightLabel(null, false)).toBe('Körpergewicht');
    expect(formatWeightLabel(16, false)).toBe('16 kg');
    expect(formatWeightLabel(12, true)).toBe('2×12 kg');
  });

  it('rejects unknown fields in strict auth schemas', () => {
    const res = loginInputSchema.safeParse({
      username: 'haushalt',
      password: 'secret',
      isAdmin: true,
    });
    expect(res.success).toBe(false);
  });
});
