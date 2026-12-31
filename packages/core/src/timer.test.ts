import { describe, expect, it } from 'vitest';
import {
  computeTimerSnapshot,
  createExerciseInputSchema,
  createTimerState,
  createWorkoutInputSchema,
  createWorkoutLogInputSchema,
  createWorkoutTimeline,
  detectTimerEvents,
  formatClockMs,
  formatWeightLabel,
  getTimerSnapshotAt,
  jumpToSegmentState,
  loggedWeightEntrySchema,
  loginInputSchema,
  partnerStyleSchema,
  pauseTimerState,
  resetTimerState,
  seekTimerState,
  startTimerState,
  updateWeightInputSchema,
  updateWorkoutInputSchema,
  updateWorkoutLogInputSchema,
  workoutBlockExerciseInputSchema,
  workoutBlockInputSchema,
  workoutLogDtoSchema,
  workoutLogParticipantDtoSchema,
  workoutLogParticipantInputSchema,
  workoutLogSummarySchema,
  type TimelineExercise,
} from './index.js';

const swing: TimelineExercise = {
  id: 'ex-swing',
  nameDe: 'Kettlebell Swing',
  shortCue: 'Hüfte explosiv strecken, Rücken neutral',
  category: 'kettlebell',
  isUnilateral: false,
  primaryMuscles: ['glutes', 'hamstrings'],
  targetReps: '15 Wdh.',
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
  targetReps: '8 pro Seite',
};

const gobletSquat: TimelineExercise = {
  id: 'ex-goblet',
  nameDe: 'Goblet Squat',
  shortCue: 'Brust stolz, Knie aktiv nach außen',
  category: 'kettlebell',
  isUnilateral: false,
  primaryMuscles: ['quads', 'glutes'],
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
    expect(timeline.segments[1]?.targetReps).toBe('15 Wdh.');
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
    expect(timeline.segments[0]?.label).toBe('Halten · Links');
    expect(timeline.segments[0]?.nextLabel).toBe('Hüftbeuger-Dehnung (Rechts)');
    expect(timeline.segments[2]?.nextLabel).toBe('Geschafft');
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
    expect(timeline.segments[0]?.label).toBe('Arbeit · Links');
    expect(timeline.segments[1]?.nextLabel).toBe('One-Arm Clean & Press (Rechts)');
  });

  it('handles EMOM blocks with alternate_rounds and sequential_sides cleanly', () => {
    const altTimeline = createWorkoutTimeline(
      [
        {
          id: 'emom-alt',
          title: 'EMOM 60s',
          blockType: 'emom',
          rounds: 2,
          workSec: 60,
          restSec: 0,
          roundRestSec: 0,
          switchSec: 0,
          unilateralMode: 'alternate_rounds',
          exercises: [swing, cleanPress],
        },
      ],
      { prepSec: 0 },
    );

    expect(
      altTimeline.segments.map((s) => `${s.label}:${s.side ?? '-'}:${s.durationMs / 1000}`),
    ).toEqual([
      'EMOM:-:60',
      'EMOM · Links:left:60',
      'EMOM:-:60',
      'EMOM · Rechts:right:60',
    ]);
    expect(altTimeline.totalDurationMs).toBe(240_000);

    const seqTimeline = createWorkoutTimeline(
      [
        {
          id: 'emom-seq',
          title: 'EMOM Split',
          blockType: 'emom',
          rounds: 1,
          workSec: 60,
          restSec: 0,
          roundRestSec: 0,
          switchSec: 6,
          unilateralMode: 'sequential_sides',
          exercises: [cleanPress],
        },
      ],
      { prepSec: 0 },
    );

    expect(
      seqTimeline.segments.map((s) => `${s.kind}:${s.side ?? '-'}:${s.durationMs / 1000}`),
    ).toEqual(['work:left:27', 'switch:right:6', 'work:right:27']);
    expect(seqTimeline.totalDurationMs).toBe(60_000);
  });

  it('builds multi-block timelines with block transitions and accurate metadata', () => {
    const timeline = createWorkoutTimeline(
      [
        {
          id: 'b-main',
          title: 'Hauptblock',
          blockType: 'interval',
          rounds: 1,
          workSec: 40,
          restSec: 20,
          roundRestSec: 0,
          switchSec: 5,
          unilateralMode: 'alternate_rounds',
          exercises: [swing, gobletSquat],
        },
        {
          id: 'b-cool',
          title: 'Cooldown',
          blockType: 'hold',
          rounds: 1,
          workSec: 30,
          restSec: 10,
          roundRestSec: 0,
          switchSec: 5,
          unilateralMode: 'sequential_sides',
          exercises: [hipFlexor],
        },
      ],
      { prepSec: 5, blockTransitionSec: 12 },
    );

    expect(timeline.segments.map((s) => `${s.blockIndex}:${s.kind}:${s.label}`)).toEqual([
      '0:prep:Bereit machen',
      '0:work:Arbeit',
      '0:rest:Pause',
      '0:work:Arbeit',
      '1:round_rest:Block-Wechsel',
      '1:stretch:Halten · Links',
      '1:switch:Seitenwechsel',
      '1:stretch:Halten · Rechts',
    ]);
    expect(timeline.segments.every((s) => s.totalBlocks === 2)).toBe(true);
    expect(timeline.segments[4]?.nextLabel).toBe('Hüftbeuger-Dehnung (Links)');
  });

  it('handles empty or invalid blocks safely without throwing', () => {
    const empty = createWorkoutTimeline([]);
    expect(empty.segments).toEqual([]);
    expect(empty.totalDurationMs).toBe(0);

    const snap = computeTimerSnapshot(empty, 5000, 'running');
    expect(snap.status).toBe('finished');
    expect(snap.segment).toBeNull();

    const zeroRounds = createWorkoutTimeline([
      {
        id: 'bad',
        title: 'Bad',
        blockType: 'interval',
        rounds: 0,
        workSec: 40,
        restSec: 20,
        roundRestSec: 0,
        switchSec: 0,
        unilateralMode: 'alternate_rounds',
        exercises: [swing],
      },
    ]);
    expect(zeroRounds.segments).toEqual([]);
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

    const snap = computeTimerSnapshot(timeline, 5_200, 'running');
    expect(snap.status).toBe('running');
    expect(snap.segment?.kind).toBe('work');
    expect(snap.segment?.round).toBe(1);
    expect(snap.segmentRemainingSec).toBe(40);

    // Negative elapsedMs clamps cleanly to 0
    const neg = computeTimerSnapshot(timeline, -1200, 'running');
    expect(neg.elapsedMs).toBe(0);
    expect(neg.segmentIndex).toBe(0);

    // Jumping past end returns finished cleanly
    const done = computeTimerSnapshot(timeline, 999_999, 'running');
    expect(done.status).toBe('finished');
    expect(done.totalRemainingMs).toBe(0);
    expect(done.overallProgress).toBe(1);
  });
});

describe('Timestamp-based Timer State Machine & Transition Events', () => {
  const timeline = createWorkoutTimeline(
    [
      {
        id: 'b1',
        title: 'Intervall',
        blockType: 'interval',
        rounds: 2,
        workSec: 10,
        restSec: 5,
        roundRestSec: 0,
        switchSec: 0,
        unilateralMode: 'alternate_rounds',
        exercises: [swing],
      },
    ],
    { prepSec: 5 },
  );
  // Segments: [0] prep 0..5000, [1] work 5000..15000, [2] rest 15000..20000, [3] work 20000..30000

  it('maintains zero drift across start, long pause, resume, background tab jump, and restart', () => {
    let state = createTimerState();
    expect(getTimerSnapshotAt(state, timeline, 1000).status).toBe('idle');

    // Start at t=10_000
    state = startTimerState(state, timeline, 10_000);
    // Advance 6.5s -> 1.5s into work segment 1
    let snap = getTimerSnapshotAt(state, timeline, 16_500);
    expect(snap.segmentIndex).toBe(1);
    expect(snap.elapsedMs).toBe(6_500);
    expect(snap.segmentRemainingSec).toBe(9);

    // Pause at t=16_500, wait 5 minutes (300_000ms) while paused
    state = pauseTimerState(state, timeline, 16_500);
    expect(state.status).toBe('paused');
    expect(getTimerSnapshotAt(state, timeline, 316_500).elapsedMs).toBe(6_500);

    // Resume at t=316_500
    state = startTimerState(state, timeline, 316_500);
    // Simulate background tab sleep for 15s (316_500 + 15_000 = 331_500 -> elapsed 21_500, seg 3!)
    snap = getTimerSnapshotAt(state, timeline, 331_500);
    expect(snap.segmentIndex).toBe(3);
    expect(snap.segment?.round).toBe(2);
    expect(snap.elapsedMs).toBe(21_500);

    // Advance past end -> finished
    snap = getTimerSnapshotAt(state, timeline, 400_000);
    expect(snap.status).toBe('finished');
    expect(snap.elapsedMs).toBe(30_000);

    // Restart from finished
    state = startTimerState(
      { status: 'finished', accumulatedMs: 30_000, startedAtMs: null },
      timeline,
      500_000,
    );
    snap = getTimerSnapshotAt(state, timeline, 500_200);
    expect(snap.status).toBe('running');
    expect(snap.segmentIndex).toBe(0);
    expect(snap.elapsedMs).toBe(200);
  });

  it('supports seeking, jumping between segments, and resetting', () => {
    let state = startTimerState(createTimerState(), timeline, 1_000);
    state = jumpToSegmentState(state, timeline, 2, 2_000);
    expect(getTimerSnapshotAt(state, timeline, 2_000).segmentIndex).toBe(2);
    expect(getTimerSnapshotAt(state, timeline, 2_000).elapsedMs).toBe(15_000);

    // Out-of-bounds segment index clamps cleanly
    state = jumpToSegmentState(state, timeline, 99, 2_500);
    expect(getTimerSnapshotAt(state, timeline, 2_500).segmentIndex).toBe(3);

    // Seek to middle of segment 1 while paused
    state = pauseTimerState(state, timeline, 2_500);
    state = seekTimerState(state, timeline, 8_000, 3_000);
    expect(getTimerSnapshotAt(state, timeline, 3_000).status).toBe('paused');
    expect(getTimerSnapshotAt(state, timeline, 3_000).elapsedMs).toBe(8_000);

    state = resetTimerState();
    expect(getTimerSnapshotAt(state, timeline, 4_000).status).toBe('idle');
    expect(getTimerSnapshotAt(state, timeline, 4_000).elapsedMs).toBe(0);
  });

  it('detects phase changes, 3-2-1 ticks, pause/resume silence, and finish cleanly', () => {
    const idleSnap = computeTimerSnapshot(timeline, 0, 'idle');
    const runStart = computeTimerSnapshot(timeline, 100, 'running');
    expect(detectTimerEvents(idleSnap, runStart, -1)).toEqual({
      phaseChanged: true,
      finishedNow: false,
      countdownTick: null,
    });

    // At 2.2s into 5s prep (2.8s remaining -> tick 3)
    const tick3 = computeTimerSnapshot(timeline, 2_200, 'running');
    expect(detectTimerEvents(runStart, tick3, 0)).toEqual({
      phaseChanged: false,
      finishedNow: false,
      countdownTick: 3,
    });

    // Same second 2.6s -> no duplicate tick
    const tick3Again = computeTimerSnapshot(timeline, 2_600, 'running');
    expect(detectTimerEvents(tick3, tick3Again, 0).countdownTick).toBeNull();

    // Pause and resume in same segment does NOT re-trigger phaseChanged
    const pausedSnap = computeTimerSnapshot(timeline, 6_000, 'paused');
    const resumedSnap = computeTimerSnapshot(timeline, 6_050, 'running');
    expect(detectTimerEvents(pausedSnap, resumedSnap, 1).phaseChanged).toBe(false);

    // Finish event triggers once when transitioning from running -> finished
    const beforeEnd = computeTimerSnapshot(timeline, 29_500, 'running');
    const finished = computeTimerSnapshot(timeline, 30_000, 'running');
    expect(detectTimerEvents(beforeEnd, finished, 3)).toEqual({
      phaseChanged: false,
      finishedNow: true,
      countdownTick: null,
    });
    expect(detectTimerEvents(finished, finished, 3).finishedNow).toBe(false);
    // Initial mount / reset / empty timeline (prev === null or paused) must NOT fire finishedNow
    expect(detectTimerEvents(null, finished, -1).finishedNow).toBe(false);
    expect(detectTimerEvents(pausedSnap, finished, 1).finishedNow).toBe(false);
  });
});

describe('Formatting & Strict Schemas', () => {
  it('formats clocks and double kettlebell weights cleanly', () => {
    expect(formatClockMs(65_100)).toBe('01:06');
    expect(formatClockMs(0)).toBe('00:00');
    expect(formatWeightLabel(null, false)).toBe('Körpergewicht');
    expect(formatWeightLabel(16, false)).toBe('16 kg');
    expect(formatWeightLabel(12, true)).toBe('2×12 kg');
  });

  it('rejects unknown fields and unsafe URLs in strict schemas', () => {
    expect(
      loginInputSchema.safeParse({
        username: 'haushalt',
        password: 'secret',
        isAdmin: true,
      }).success,
    ).toBe(false);

    expect(
      updateWeightInputSchema.safeParse({
        defaultWeightKg: 16,
        isDoubleKb: true,
      }).success,
    ).toBe(true);

    // Reject javascript: or http: mediaUrl
    const badUrl = createExerciseInputSchema.safeParse({
      nameDe: 'Test Übung',
      shortCue: 'Kurz und klar bleiben',
      category: 'kettlebell',
      difficulty: 'medium',
      isUnilateral: false,
      primaryMuscles: ['glutes'],
      secondaryMuscles: ['core'],
      whyGood: 'Gute Hüftkraft.',
      instructions: {
        steps: ['Aufstellen'],
        breathing: 'Ausatmen beim Strecken.',
        commonMistakes: ['Rundrücken'],
      },
      mediaUrl: 'javascript:alert(1)',
    });
    expect(badUrl.success).toBe(false);

    const goodExercise = createExerciseInputSchema.safeParse({
      nameDe: 'Kettlebell Windmill',
      shortCue: 'Blick zur Kugel, Hüfte seitlich schieben',
      category: 'kettlebell',
      difficulty: 'hard',
      isUnilateral: true,
      primaryMuscles: ['core', 'shoulders'],
      secondaryMuscles: ['hamstrings', 'glutes'],
      whyGood: 'Stärkt schräge Bauchmuskeln und Schulterstabilität.',
      instructions: {
        steps: ['Kugel gestreckt über Kopf halten', 'Hüfte kontrolliert zur Seite schieben'],
        breathing: 'Ruhig einatmen beim Absenken, ausatmen beim Aufrichten.',
        commonMistakes: ['Blick von der Kugel lösen'],
      },
      mediaUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    });
    expect(goodExercise.success).toBe(true);
  });

  it('validates workout builder CRUD and workout log schemas strictly with clean defaults', () => {
    const validWorkout = createWorkoutInputSchema.parse({
      title: '  Feierabend Zirkel  ',
      blocks: [
        {
          title: 'Hauptblock',
          blockType: 'circuit',
          rounds: 3,
          workSec: 40,
          restSec: 20,
          roundRestSec: 45,
          switchSec: 5,
          unilateralMode: 'alternate_rounds',
          exercises: [{ exerciseId: 'ex-swing' }],
        },
      ],
    });
    expect(validWorkout.title).toBe('Feierabend Zirkel');
    expect(validWorkout.description).toBe('');
    expect(validWorkout.isFavorite).toBe(false);
    expect(validWorkout.blocks[0]?.exercises[0]?.notes).toBe('');

    expect(
      createWorkoutInputSchema.safeParse({
        title: 'Test',
        blocks: [],
      }).success,
    ).toBe(false);

    expect(
      workoutBlockExerciseInputSchema.safeParse({
        exerciseId: 'ex-swing',
        extra: 1,
      }).success,
    ).toBe(false);

    expect(
      workoutBlockInputSchema.safeParse({
        title: 'Too short work',
        blockType: 'interval',
        rounds: 1,
        workSec: 3,
        restSec: 10,
        roundRestSec: 0,
        switchSec: 5,
        unilateralMode: 'alternate_rounds',
        exercises: [],
      }).success,
    ).toBe(false);

    expect(updateWorkoutInputSchema.safeParse({ isFavorite: true }).success).toBe(true);
    expect(updateWorkoutInputSchema.safeParse({ isFavorite: true, unknown: 1 }).success).toBe(
      false,
    );

    expect(partnerStyleSchema.safeParse('ygig').success).toBe(true);
    expect(partnerStyleSchema.safeParse('solo').success).toBe(false);
    expect(loggedWeightEntrySchema.safeParse({ kg: 16, isDoubleKb: false }).success).toBe(true);
    expect(loggedWeightEntrySchema.safeParse({ kg: 1, isDoubleKb: false }).success).toBe(false);

    const parsedLog = createWorkoutLogInputSchema.parse({
      title: 'Abend-Session',
      mode: 'partner',
      startedAt: 1_700_000_000_000,
      finishedAt: 1_700_001_200_000,
      durationSec: 1200,
      participants: [{ profileId: 'p1' }, { profileId: 'p2', perceivedEffort: 4 }],
    });
    expect(parsedLog.notes).toBe('');
    expect(parsedLog.summary).toEqual({
      exerciseIds: [],
      primaryMuscles: [],
      blockCount: 1,
      totalRounds: 1,
    });
    expect(parsedLog.participants[0]?.weights).toEqual({});

    expect(
      workoutLogParticipantInputSchema.safeParse({
        profileId: 'p1',
        perceivedEffort: 6,
      }).success,
    ).toBe(false);

    expect(
      workoutLogSummarySchema.safeParse({
        partnerStyle: 'ygig',
        exerciseIds: ['ex-swing'],
      }).success,
    ).toBe(true);

    expect(
      updateWorkoutLogInputSchema.safeParse({
        notes: 'Starkes Tempo!',
      }).success,
    ).toBe(true);

    expect(
      updateWorkoutLogInputSchema.safeParse({
        notes: 'Bad',
        mode: 'solo',
      }).success,
    ).toBe(false);

    const dtoCheck = workoutLogDtoSchema.safeParse({
      id: 'log-12345678',
      workoutId: null,
      title: 'Abend-Session',
      mode: 'partner',
      startedAt: 1_700_000_000_000,
      finishedAt: 1_700_001_200_000,
      durationSec: 1200,
      summary: {
        exerciseIds: ['ex-swing'],
        primaryMuscles: ['glutes'],
        blockCount: 1,
        totalRounds: 3,
        partnerStyle: 'ygig',
      },
      notes: 'Gut geschwitzt',
      participants: [
        workoutLogParticipantDtoSchema.parse({
          profileId: 'p1',
          displayName: 'Alex',
          weights: { 'ex-swing': { kg: 16, isDoubleKb: false } },
          perceivedEffort: 4,
        }),
      ],
    });
    expect(dtoCheck.success).toBe(true);
  });
});

describe('Partner YGIG Mode in createWorkoutTimeline', () => {
  const ygigPartners = [
    { id: 'p0', name: 'Alex' },
    { id: 'p1', name: 'Sam' },
  ];

  it('keeps activePartnerIndex and activePartnerName null when YGIG is disabled or incomplete', () => {
    const disabled = createWorkoutTimeline(
      [
        {
          id: 'b1',
          title: 'Intervall',
          blockType: 'interval',
          rounds: 1,
          workSec: 30,
          restSec: 15,
          roundRestSec: 0,
          switchSec: 5,
          unilateralMode: 'alternate_rounds',
          exercises: [swing],
        },
      ],
      {
        prepSec: 5,
        partnerYgig: { enabled: false, partners: ygigPartners },
      },
    );
    expect(disabled.segments).toHaveLength(2);
    expect(disabled.segments.every((s) => s.activePartnerIndex === null)).toBe(true);
    expect(disabled.segments.every((s) => s.activePartnerName === null)).toBe(true);

    const singlePartner = createWorkoutTimeline(
      [
        {
          id: 'b1',
          title: 'Intervall',
          blockType: 'interval',
          rounds: 1,
          workSec: 30,
          restSec: 15,
          roundRestSec: 0,
          switchSec: 5,
          unilateralMode: 'alternate_rounds',
          exercises: [swing],
        },
      ],
      {
        prepSec: 0,
        partnerYgig: { enabled: true, partners: [{ id: 'p0', name: 'Alex' }] },
      },
    );
    expect(singlePartner.segments).toHaveLength(1);
    expect(singlePartner.segments[0]?.activePartnerIndex).toBeNull();
  });

  it('expands interval blocks with Partner 0 -> Partner-Wechsel handoff -> Partner 1 and partner nextLabels', () => {
    const timeline = createWorkoutTimeline(
      [
        {
          id: 'b-int',
          title: 'YGIG Intervall',
          blockType: 'interval',
          rounds: 2,
          workSec: 30,
          restSec: 15,
          roundRestSec: 25,
          switchSec: 5,
          unilateralMode: 'alternate_rounds',
          exercises: [swing, gobletSquat],
        },
      ],
      {
        prepSec: 5,
        partnerYgig: { enabled: true, partners: ygigPartners, handoffSec: 8 },
      },
    );

    expect(
      timeline.segments.map(
        (s) =>
          `${s.kind}:${s.label}:${s.durationMs / 1000}:${s.activePartnerIndex ?? '-'}:${s.activePartnerName ?? '-'}`,
      ),
    ).toEqual([
      'prep:Bereit machen:5:-:-',
      'work:Arbeit:30:0:Alex',
      'rest:Partner-Wechsel:8:1:Sam',
      'work:Arbeit:30:1:Sam',
      'rest:Pause:15:-:-',
      'work:Arbeit:30:0:Alex',
      'rest:Partner-Wechsel:8:1:Sam',
      'work:Arbeit:30:1:Sam',
      'round_rest:Rundenpause:25:-:-',
      'work:Arbeit:30:0:Alex',
      'rest:Partner-Wechsel:8:1:Sam',
      'work:Arbeit:30:1:Sam',
      'rest:Pause:15:-:-',
      'work:Arbeit:30:0:Alex',
      'rest:Partner-Wechsel:8:1:Sam',
      'work:Arbeit:30:1:Sam',
    ]);

    expect(timeline.segments[0]?.nextLabel).toBe('Kettlebell Swing · Alex');
    expect(timeline.segments[1]?.nextLabel).toBe('Kettlebell Swing · Sam');
    expect(timeline.segments[2]?.exercise?.id).toBe('ex-swing');
    expect(timeline.segments[2]?.nextLabel).toBe('Kettlebell Swing · Sam');
    expect(timeline.segments[3]?.nextLabel).toBe('Goblet Squat · Alex');
    expect(timeline.segments[15]?.nextLabel).toBe('Geschafft');
  });

  it('defaults handoffSec to block.restSec (or 10s when restSec is 0) and expands free blocks', () => {
    const timeline = createWorkoutTimeline(
      [
        {
          id: 'free-ygig',
          title: 'Freier Timer',
          blockType: 'free',
          rounds: 1,
          workSec: 20,
          restSec: 0,
          roundRestSec: 0,
          switchSec: 0,
          unilateralMode: 'alternate_rounds',
          exercises: [],
        },
      ],
      {
        prepSec: 0,
        partnerYgig: { enabled: true, partners: ygigPartners },
      },
    );

    expect(
      timeline.segments.map((s) => `${s.kind}:${s.label}:${s.durationMs / 1000}:${s.activePartnerName}`),
    ).toEqual([
      'work:Arbeit:20:Alex',
      'rest:Partner-Wechsel:10:Sam',
      'work:Arbeit:20:Sam',
    ]);
    expect(timeline.segments[0]?.nextLabel).toBe('Freier Timer · Runde 1/1 · Sam');
  });

  it('handles YGIG unilateral sequential_sides and alternate_rounds cleanly', () => {
    const seqTimeline = createWorkoutTimeline(
      [
        {
          id: 'b-uni-seq',
          title: 'Unilateral Seq',
          blockType: 'interval',
          rounds: 1,
          workSec: 25,
          restSec: 12,
          roundRestSec: 0,
          switchSec: 5,
          unilateralMode: 'sequential_sides',
          exercises: [cleanPress],
        },
      ],
      {
        prepSec: 0,
        partnerYgig: { enabled: true, partners: ygigPartners },
      },
    );

    expect(
      seqTimeline.segments.map(
        (s) => `${s.kind}:${s.side ?? '-'}:${s.durationMs / 1000}:${s.activePartnerName ?? '-'}`,
      ),
    ).toEqual([
      'work:left:25:Alex',
      'switch:right:5:Alex',
      'work:right:25:Alex',
      'rest:-:12:Sam',
      'work:left:25:Sam',
      'switch:right:5:Sam',
      'work:right:25:Sam',
    ]);
    expect(seqTimeline.segments[0]?.nextLabel).toBe('One-Arm Clean & Press (Rechts) · Alex');
    expect(seqTimeline.segments[2]?.nextLabel).toBe('One-Arm Clean & Press (Links) · Sam');
    expect(seqTimeline.segments[3]?.label).toBe('Partner-Wechsel');

    const altTimeline = createWorkoutTimeline(
      [
        {
          id: 'b-uni-alt',
          title: 'Unilateral Alt',
          blockType: 'interval',
          rounds: 2,
          workSec: 20,
          restSec: 10,
          roundRestSec: 0,
          switchSec: 0,
          unilateralMode: 'alternate_rounds',
          exercises: [cleanPress],
        },
      ],
      {
        prepSec: 0,
        partnerYgig: { enabled: true, partners: ygigPartners, handoffSec: 6 },
      },
    );

    expect(
      altTimeline.segments.map(
        (s) => `${s.kind}:${s.side ?? '-'}:r${s.round}:${s.activePartnerName ?? '-'}`,
      ),
    ).toEqual([
      'work:left:r1:Alex',
      'rest:-:r1:Sam',
      'work:left:r1:Sam',
      'rest:-:r1:-',
      'work:right:r2:Alex',
      'rest:-:r2:Sam',
      'work:right:r2:Sam',
    ]);
  });

  it('alternates full EMOM minute slots between Partner 0 and Partner 1 in YGIG mode', () => {
    const emomTimeline = createWorkoutTimeline(
      [
        {
          id: 'b-emom',
          title: 'YGIG EMOM',
          blockType: 'emom',
          rounds: 2,
          workSec: 60,
          restSec: 0,
          roundRestSec: 0,
          switchSec: 0,
          unilateralMode: 'alternate_rounds',
          exercises: [swing, cleanPress],
        },
      ],
      {
        prepSec: 0,
        partnerYgig: { enabled: true, partners: ygigPartners },
      },
    );

    expect(
      emomTimeline.segments.map(
        (s) =>
          `${s.exercise?.id}:${s.side ?? '-'}:r${s.round}:${s.durationMs / 1000}:${s.activePartnerIndex}:${s.activePartnerName}`,
      ),
    ).toEqual([
      'ex-swing:-:r1:60:0:Alex',
      'ex-swing:-:r1:60:1:Sam',
      'ex-cp:left:r1:60:0:Alex',
      'ex-cp:left:r1:60:1:Sam',
      'ex-swing:-:r2:60:0:Alex',
      'ex-swing:-:r2:60:1:Sam',
      'ex-cp:right:r2:60:0:Alex',
      'ex-cp:right:r2:60:1:Sam',
    ]);
    expect(emomTimeline.totalDurationMs).toBe(480_000);
    expect(emomTimeline.segments[1]?.nextLabel).toBe('One-Arm Clean & Press (Links) · Alex');
  });

  it('keeps hold blocks and all-stretching/yoga blocks simultaneous even when YGIG is enabled', () => {
    const timeline = createWorkoutTimeline(
      [
        {
          id: 'b-main',
          title: 'Kraft',
          blockType: 'interval',
          rounds: 1,
          workSec: 30,
          restSec: 10,
          roundRestSec: 0,
          switchSec: 0,
          unilateralMode: 'alternate_rounds',
          exercises: [swing],
        },
        {
          id: 'b-hold',
          title: 'Cooldown Hold',
          blockType: 'hold',
          rounds: 1,
          workSec: 40,
          restSec: 10,
          roundRestSec: 0,
          switchSec: 5,
          unilateralMode: 'sequential_sides',
          exercises: [hipFlexor],
        },
        {
          id: 'b-stretch-interval',
          title: 'Yoga Flow',
          blockType: 'interval',
          rounds: 1,
          workSec: 35,
          restSec: 10,
          roundRestSec: 0,
          switchSec: 5,
          unilateralMode: 'alternate_rounds',
          exercises: [
            {
              id: 'yo-1',
              nameDe: 'Herabschauender Hund',
              shortCue: 'Fersen sanft Richtung Boden',
              category: 'yoga',
              isUnilateral: false,
              primaryMuscles: ['hamstrings'],
            },
          ],
        },
      ],
      {
        prepSec: 0,
        blockTransitionSec: 10,
        partnerYgig: { enabled: true, partners: ygigPartners, handoffSec: 8 },
      },
    );

    expect(
      timeline.segments.map(
        (s) => `${s.blockIndex}:${s.kind}:${s.label}:${s.activePartnerName ?? '-'}`,
      ),
    ).toEqual([
      '0:work:Arbeit:Alex',
      '0:rest:Partner-Wechsel:Sam',
      '0:work:Arbeit:Sam',
      '1:round_rest:Block-Wechsel:-',
      '1:stretch:Halten · Links:-',
      '1:switch:Seitenwechsel:-',
      '1:stretch:Halten · Rechts:-',
      '2:round_rest:Block-Wechsel:-',
      '2:stretch:Halten & Atmen:-',
    ]);
    expect(timeline.segments[2]?.nextLabel).toBe('Hüftbeuger-Dehnung (Links)');
  });
});
