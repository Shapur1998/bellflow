import { useId } from 'react';
import {
  sampleKinematicPose,
  type JointKey,
  type SampledBellPose,
  type SampledKinematicPose,
  type Vec2,
} from './kinematicPoses';

export interface KinematicSvgStageProps {
  exerciseId: string;
  /** Normalized loop progress in [0, 1), where 0.0=phase0, 0.25=phase1, 0.5=phase2, 0.75=phase3 */
  progress: number;
  accentTone?: 'work' | 'stretch';
  className?: string;
}

const DEG_TO_RAD = Math.PI / 180;

function fmt(n: number): string {
  return n.toFixed(1);
}

/**
 * Generates a sculptural tapered organic limb capsule connecting (p1, r1) to (p2, r2)
 * with subtle anatomical muscle fullness along the mid-belly and rounded joint caps.
 */
function taperedLimbPath(
  p1: Vec2,
  p2: Vec2,
  r1: number,
  r2: number,
  midBulge = 0.8,
): string {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) {
    const r = Math.max(r1, r2);
    return `M ${fmt(p1.x - r)} ${fmt(p1.y)} A ${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(p1.x + r)} ${fmt(p1.y)} A ${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(p1.x - r)} ${fmt(p1.y)} Z`;
  }

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const a1x = p1.x + nx * r1;
  const a1y = p1.y + ny * r1;
  const a2x = p1.x - nx * r1;
  const a2y = p1.y - ny * r1;

  const b1x = p2.x + nx * r2;
  const b1y = p2.y + ny * r2;
  const b2x = p2.x - nx * r2;
  const b2y = p2.y - ny * r2;

  const midX = p1.x + dx * 0.44;
  const midY = p1.y + dy * 0.44;
  const midR = (r1 * 0.58 + r2 * 0.42) + midBulge;

  const c1x = midX + nx * midR;
  const c1y = midY + ny * midR;
  const c2x = midX - nx * (midR - midBulge * 0.35);
  const c2y = midY - ny * (midR - midBulge * 0.35);

  return [
    `M ${fmt(a1x)} ${fmt(a1y)}`,
    `Q ${fmt(c1x)} ${fmt(c1y)} ${fmt(b1x)} ${fmt(b1y)}`,
    `A ${fmt(r2)} ${fmt(r2)} 0 0 1 ${fmt(b2x)} ${fmt(b2y)}`,
    `Q ${fmt(c2x)} ${fmt(c2y)} ${fmt(a2x)} ${fmt(a2y)}`,
    `A ${fmt(r1)} ${fmt(r1)} 0 0 1 ${fmt(a1x)} ${fmt(a1y)}`,
    'Z',
  ].join(' ');
}

/**
 * Generates a sleek anatomical foot wedge from ankle to toe with rounded heel & sole.
 */
function footPath(ankle: Vec2, toe: Vec2): string {
  const dx = toe.x - ankle.x;
  const dy = toe.y - ankle.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return '';

  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  // Heel sits slightly behind ankle along -u
  const heelX = ankle.x - ux * 5.2;
  const heelY = ankle.y - uy * 5.2;
  const rHeel = 4.2;
  const rToe = 2.7;

  return [
    `M ${fmt(heelX + nx * rHeel)} ${fmt(heelY + ny * rHeel)}`,
    `L ${fmt(toe.x + nx * rToe)} ${fmt(toe.y + ny * rToe)}`,
    `A ${fmt(rToe)} ${fmt(rToe)} 0 0 1 ${fmt(toe.x - nx * rToe)} ${fmt(toe.y - ny * rToe)}`,
    `L ${fmt(heelX - nx * rHeel)} ${fmt(heelY - ny * rHeel)}`,
    `A ${fmt(rHeel)} ${fmt(rHeel)} 0 0 1 ${fmt(heelX + nx * rHeel)} ${fmt(heelY + ny * rHeel)}`,
    'Z',
  ].join(' ');
}

/**
 * Generates a sculpted athletic torso contour from pelvis to ribcage/shoulders,
 * smoothly blending 3/4 shoulder breadth with anatomical waist taper.
 */
function sculptedTorsoPath(pose: SampledKinematicPose): string {
  const hipMid: Vec2 = {
    x: (pose.hipN.x + pose.hipF.x) * 0.5,
    y: (pose.hipN.y + pose.hipF.y) * 0.5,
  };
  const shMid: Vec2 = {
    x: (pose.shoulderN.x + pose.shoulderF.x) * 0.5,
    y: (pose.shoulderN.y + pose.shoulderF.y) * 0.5,
  };

  const dx = shMid.x - hipMid.x;
  const dy = shMid.y - hipMid.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  // Expand shoulder/hip width gracefully when shoulders separate in 3/4 front view
  const shoulderSpan = Math.hypot(
    pose.shoulderN.x - pose.shoulderF.x,
    pose.shoulderN.y - pose.shoulderF.y,
  );
  const hipSpan = Math.hypot(pose.hipN.x - pose.hipF.x, pose.hipN.y - pose.hipF.y);

  const chestW = Math.max(pose.torsoProfile.chestHalfW, shoulderSpan * 0.56 + 4.5);
  const waistW = Math.max(pose.torsoProfile.waistHalfW, hipSpan * 0.42 + 4.0);
  const hipW = Math.max(pose.torsoProfile.hipHalfW, hipSpan * 0.52 + 4.5);

  const topCap: Vec2 = { x: shMid.x + ux * 4.5, y: shMid.y + uy * 4.5 };
  const botCap: Vec2 = { x: hipMid.x - ux * 5.5, y: hipMid.y - uy * 5.5 };

  const shL: Vec2 = { x: shMid.x + nx * chestW, y: shMid.y + ny * chestW };
  const shR: Vec2 = { x: shMid.x - nx * chestW, y: shMid.y - ny * chestW };

  const waistPos: Vec2 = { x: hipMid.x + dx * 0.36, y: hipMid.y + dy * 0.36 };
  const waistL: Vec2 = { x: waistPos.x + nx * waistW, y: waistPos.y + ny * waistW };
  const waistR: Vec2 = { x: waistPos.x - nx * waistW, y: waistPos.y - ny * waistW };

  const hipL: Vec2 = { x: hipMid.x + nx * hipW, y: hipMid.y + ny * hipW };
  const hipR: Vec2 = { x: hipMid.x - nx * hipW, y: hipMid.y - ny * hipW };

  return [
    `M ${fmt(topCap.x)} ${fmt(topCap.y)}`,
    `Q ${fmt(shL.x + ux * 3)} ${fmt(shL.y + uy * 3)} ${fmt(shL.x)} ${fmt(shL.y)}`,
    `Q ${fmt(waistL.x)} ${fmt(waistL.y)} ${fmt(hipL.x)} ${fmt(hipL.y)}`,
    `Q ${fmt(hipL.x - ux * 4)} ${fmt(hipL.y - uy * 4)} ${fmt(botCap.x)} ${fmt(botCap.y)}`,
    `Q ${fmt(hipR.x - ux * 4)} ${fmt(hipR.y - uy * 4)} ${fmt(hipR.x)} ${fmt(hipR.y)}`,
    `Q ${fmt(waistR.x)} ${fmt(waistR.y)} ${fmt(shR.x)} ${fmt(shR.y)}`,
    `Q ${fmt(shR.x + ux * 3)} ${fmt(shR.y + uy * 3)} ${fmt(topCap.x)} ${fmt(topCap.y)}`,
    'Z',
  ].join(' ');
}

function getJointCoord(pose: SampledKinematicPose, key: JointKey): Vec2 {
  switch (key) {
    case 'hipN':
      return pose.hipN;
    case 'shoulderN':
      return pose.shoulderN;
    case 'kneeN':
      return pose.kneeN;
    case 'elbowN':
      return pose.elbowN;
    case 'ankleN':
      return pose.ankleN;
    case 'handN':
      return pose.handN;
  }
}

/**
 * Renders the stylized matte BellFlow kettlebell prop locked cleanly onto the gripping hand(s).
 * Local origin (0, 0) = grip point on handle; bell body sits along +Y at offsetDist.
 */
function renderKettlebell(
  bell: SampledBellPose,
  kbBodyGradId: string,
  kbRimGradId: string,
) {
  const rotationDeg = bell.hangAngleDeg - 90;
  const bodyY = Math.max(12, Math.hypot(bell.bellCenter.x - bell.gripPos.x, bell.bellCenter.y - bell.gripPos.y));
  const isHorns = bell.gripStyle === 'horns';

  return (
    <g
      transform={`translate(${fmt(bell.gripPos.x)} ${fmt(bell.gripPos.y)}) rotate(${fmt(rotationDeg)})`}
    >
      {/* Arched handle */}
      {isHorns ? (
        <path
          d={`M -7.5 ${fmt(bodyY - 6)} C -9.5 ${fmt(bodyY - 14)} -8 -5 0 -5 C 8 -5 9.5 ${fmt(bodyY - 14)} 7.5 ${fmt(bodyY - 6)}`}
          fill="none"
          stroke="var(--text-primary)"
          strokeOpacity={0.78}
          strokeWidth={3.2}
          strokeLinecap="round"
        />
      ) : (
        <path
          d={`M -7.5 ${fmt(bodyY - 5)} C -9.5 ${fmt(bodyY - 13)} -8.5 0 -5.2 0 L 5.2 0 C 8.5 0 9.5 ${fmt(bodyY - 13)} 7.5 ${fmt(bodyY - 5)}`}
          fill="none"
          stroke="var(--text-primary)"
          strokeOpacity={0.82}
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Sculpted flat-bottom kettlebell body */}
      <path
        d={[
          `M -8.6 ${fmt(bodyY - 7.5)}`,
          `C -13.2 ${fmt(bodyY - 4.5)} -13.5 ${fmt(bodyY + 5.8)} -7.2 ${fmt(bodyY + 9.6)}`,
          `L 7.2 ${fmt(bodyY + 9.6)}`,
          `C 13.5 ${fmt(bodyY + 5.8)} 13.2 ${fmt(bodyY - 4.5)} 8.6 ${fmt(bodyY - 7.5)}`,
          `Q 0 ${fmt(bodyY - 9.4)} -8.6 ${fmt(bodyY - 7.5)}`,
          'Z',
        ].join(' ')}
        fill={`url(#${kbBodyGradId})`}
        stroke={`url(#${kbRimGradId})`}
        strokeWidth={1.3}
        strokeLinejoin="round"
      />

      {/* Subtle matte specular crescent & Atelier collar accent */}
      <path
        d={`M -6.8 ${fmt(bodyY - 4.2)} Q -8.8 ${fmt(bodyY + 0.8)} -5.6 ${fmt(bodyY + 5.2)}`}
        fill="none"
        stroke="rgba(255, 255, 255, 0.34)"
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <circle
        cx={0}
        cy={bodyY + 0.6}
        r={2.1}
        fill="var(--text-primary)"
        fillOpacity={0.22}
      />
    </g>
  );
}

export function KinematicSvgStage({
  exerciseId,
  progress,
  accentTone,
  className = '',
}: KinematicSvgStageProps) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  const pose = sampleKinematicPose(exerciseId, progress);
  if (!pose) {
    return null;
  }

  const effectiveTone = accentTone ?? pose.accentTone;
  const accentFrom =
    effectiveTone === 'stretch' ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
  const accentTo =
    effectiveTone === 'stretch' ? 'var(--phase-stretch-to)' : 'var(--phase-work-to)';
  const accentGlow =
    effectiveTone === 'stretch' ? 'var(--phase-stretch-glow)' : 'var(--phase-work-glow)';

  const glowId = `bf-kin-glow-${uid}`;
  const accentGradId = `bf-kin-accent-${uid}`;
  const kbBodyGradId = `bf-kin-kb-body-${uid}`;
  const kbRimGradId = `bf-kin-kb-rim-${uid}`;
  const matGradId = `bf-kin-mat-${uid}`;

  // Compute gaze indicator point on front contour of head (profile vs 3/4 front)
  const gazeRad = pose.gazeAngleDeg * DEG_TO_RAD;
  const headR = 11.4;
  const isThreeQuarterHead = pose.headPerspective === 'threeQuarter';
  const gazeDotRadius = isThreeQuarterHead ? headR * 0.45 : headR - 2.4;
  const gazeDot: Vec2 = {
    x: pose.head.x + Math.cos(gazeRad) * gazeDotRadius,
    y: pose.head.y + Math.sin(gazeRad) * gazeDotRadius,
  };
  const browTip: Vec2 = {
    x: pose.head.x + Math.cos(gazeRad) * (isThreeQuarterHead ? headR * 0.72 : headR + 2.2),
    y: pose.head.y + Math.sin(gazeRad) * (isThreeQuarterHead ? headR * 0.72 : headR + 2.2),
  };

  // Spine centerline hint (subtle neutral-spine indicator)
  const hipMid: Vec2 = {
    x: (pose.hipN.x + pose.hipF.x) * 0.5,
    y: (pose.hipN.y + pose.hipF.y) * 0.5,
  };
  const shMid: Vec2 = {
    x: (pose.shoulderN.x + pose.shoulderF.x) * 0.5,
    y: (pose.shoulderN.y + pose.shoulderF.y) * 0.5,
  };

  const nearLimbFill = 'var(--muscle-body-fill)';
  const nearLimbStroke = 'var(--text-secondary)';
  const farLimbFill = 'var(--muscle-inactive-fill)';
  const farLimbStroke = 'var(--muscle-inactive-stroke)';

  const renderArm = (
    shoulder: Vec2,
    elbow: Vec2,
    hand: Vec2,
    isNear: boolean,
  ) => (
    <g opacity={isNear ? 1 : 0.52}>
      <path
        d={taperedLimbPath(shoulder, elbow, 6.8, 5.2, 0.7)}
        fill={isNear ? nearLimbFill : farLimbFill}
        stroke={isNear ? nearLimbStroke : farLimbStroke}
        strokeOpacity={isNear ? 0.55 : 0.8}
        strokeWidth={isNear ? 1.4 : 1.1}
        strokeLinejoin="round"
      />
      <path
        d={taperedLimbPath(elbow, hand, 5.0, 3.6, 0.5)}
        fill={isNear ? nearLimbFill : farLimbFill}
        stroke={isNear ? nearLimbStroke : farLimbStroke}
        strokeOpacity={isNear ? 0.55 : 0.8}
        strokeWidth={isNear ? 1.4 : 1.1}
        strokeLinejoin="round"
      />
      <circle
        cx={hand.x}
        cy={hand.y}
        r={4.2}
        fill={isNear ? nearLimbFill : farLimbFill}
        stroke={isNear ? nearLimbStroke : farLimbStroke}
        strokeOpacity={isNear ? 0.62 : 0.75}
        strokeWidth={isNear ? 1.35 : 1.0}
      />
    </g>
  );

  const renderLeg = (
    hip: Vec2,
    knee: Vec2,
    ankle: Vec2,
    toe: Vec2,
    isNear: boolean,
  ) => (
    <g opacity={isNear ? 1 : 0.52}>
      <path
        d={taperedLimbPath(hip, knee, 9.6, 6.8, 1.1)}
        fill={isNear ? nearLimbFill : farLimbFill}
        stroke={isNear ? nearLimbStroke : farLimbStroke}
        strokeOpacity={isNear ? 0.55 : 0.8}
        strokeWidth={isNear ? 1.45 : 1.1}
        strokeLinejoin="round"
      />
      <path
        d={taperedLimbPath(knee, ankle, 6.4, 4.2, 0.85)}
        fill={isNear ? nearLimbFill : farLimbFill}
        stroke={isNear ? nearLimbStroke : farLimbStroke}
        strokeOpacity={isNear ? 0.55 : 0.8}
        strokeWidth={isNear ? 1.45 : 1.1}
        strokeLinejoin="round"
      />
      <path
        d={footPath(ankle, toe)}
        fill={isNear ? nearLimbFill : farLimbFill}
        stroke={isNear ? nearLimbStroke : farLimbStroke}
        strokeOpacity={isNear ? 0.6 : 0.75}
        strokeWidth={isNear ? 1.35 : 1.0}
        strokeLinejoin="round"
      />
    </g>
  );

  const renderHeadAndTorso = () => (
    <g>
      {/* Sculpted torso base */}
      <path
        d={sculptedTorsoPath(pose)}
        fill="var(--muscle-body-fill)"
        stroke="var(--text-secondary)"
        strokeOpacity={0.56}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      {/* Subtle tonal shading layer for crisp Light + Dark silhouette contrast */}
      <path
        d={sculptedTorsoPath(pose)}
        fill="var(--text-primary)"
        fillOpacity={0.065}
        stroke="none"
      />
      {/* Subtle neutral-spine reference filament */}
      <line
        x1={hipMid.x}
        y1={hipMid.y}
        x2={shMid.x}
        y2={shMid.y}
        stroke={`url(#${accentGradId})`}
        strokeWidth={2}
        strokeLinecap="round"
        strokeOpacity={0.38}
      />

      {/* Tapered neck */}
      <path
        d={taperedLimbPath(shMid, pose.neck, 5.2, 4.4, 0)}
        fill="var(--muscle-body-fill)"
        stroke="var(--text-secondary)"
        strokeOpacity={0.5}
        strokeWidth={1.3}
      />
      <path
        d={taperedLimbPath(pose.neck, pose.head, 4.4, 4.8, 0)}
        fill="var(--muscle-body-fill)"
        stroke="none"
      />

      {/* Sculpted head */}
      <circle
        cx={pose.head.x}
        cy={pose.head.y}
        r={headR}
        fill="var(--muscle-body-fill)"
        stroke="var(--text-secondary)"
        strokeOpacity={0.62}
        strokeWidth={1.5}
      />
      <circle
        cx={pose.head.x}
        cy={pose.head.y}
        r={headR}
        fill="var(--text-primary)"
        fillOpacity={0.055}
      />

      {/* Directional brow/face notch & crisp gaze dot */}
      <line
        x1={gazeDot.x}
        y1={gazeDot.y}
        x2={browTip.x}
        y2={browTip.y}
        stroke={accentFrom}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeOpacity={0.82}
      />
      <circle
        cx={gazeDot.x}
        cy={gazeDot.y}
        r={2.1}
        fill={accentFrom}
      />
    </g>
  );

  return (
    <svg
      viewBox="0 0 360 280"
      className={`w-full h-full select-none ${className}`}
      role="img"
      aria-label={`${pose.titleDe} — Phase ${pose.phaseIndex + 1}: ${pose.phase.labelDe}`}
    >
      <defs>
        <radialGradient id={glowId} cx="50%" cy="48%" r="48%">
          <stop offset="0%" stopColor={accentGlow} stopOpacity="0.95" />
          <stop offset="68%" stopColor={accentGlow} stopOpacity="0.22" />
          <stop offset="100%" stopColor={accentGlow} stopOpacity="0" />
        </radialGradient>

        <linearGradient id={accentGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={accentFrom} />
          <stop offset="100%" stopColor={accentTo} />
        </linearGradient>

        <linearGradient id={kbBodyGradId} x1="15%" y1="10%" x2="88%" y2="92%">
          <stop offset="0%" stopColor="var(--phase-work-to)" />
          <stop offset="52%" stopColor="var(--phase-work-from)" />
          <stop offset="100%" stopColor="var(--phase-prep-from)" />
        </linearGradient>

        <linearGradient id={kbRimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--text-primary)" stopOpacity="0.34" />
          <stop offset="100%" stopColor="var(--text-primary)" stopOpacity="0.16" />
        </linearGradient>

        <linearGradient id={matGradId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="var(--surface-subtle)" />
          <stop offset="50%" stopColor={accentFrom} stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--surface-subtle)" />
        </linearGradient>
      </defs>

      {/* 1. Ambient Atelier radial studio wash */}
      <ellipse
        cx={180}
        cy={148}
        rx={136}
        ry={102}
        fill={`url(#${glowId})`}
      />

      {/* 2. Subtle architectural floor horizon ticks */}
      <line
        x1={32}
        y1={pose.groundY}
        x2={328}
        y2={pose.groundY}
        stroke="var(--hairline-strong)"
        strokeWidth={1.1}
        strokeLinecap="round"
      />
      {pose.groundStyle === 'mat' && (
        <g>
          <rect
            x={54}
            y={pose.groundY - 1}
            width={252}
            height={7}
            rx={3.5}
            fill={`url(#${matGradId})`}
            stroke="var(--hairline-strong)"
            strokeWidth={0.9}
          />
        </g>
      )}

      {/* 3. Dynamic elliptical contact shadow tracking center of mass */}
      <ellipse
        cx={pose.shadowX}
        cy={pose.groundY + (pose.groundStyle === 'mat' ? 1.5 : 2)}
        rx={pose.shadowRadiusX}
        ry={4.8}
        fill="var(--text-primary)"
        fillOpacity={0.095}
      />

      {/* 4. Optional vertical plumb alignment line & dashed motion trajectory arc */}
      {pose.alignmentLine && (
        <line
          x1={pose.alignmentLine.x1}
          y1={pose.alignmentLine.y1}
          x2={pose.alignmentLine.x2}
          y2={pose.alignmentLine.y2}
          stroke="var(--text-muted)"
          strokeOpacity={0.28}
          strokeWidth={1}
          strokeDasharray="2.5 4.5"
        />
      )}
      <path
        d={pose.trajectoryPath}
        fill="none"
        stroke={`url(#${accentGradId})`}
        strokeWidth={1.75}
        strokeDasharray="4 4.5"
        strokeLinecap="round"
        strokeOpacity={0.58}
      />

      {/* Subtle gaze sightline ("Blick zur Kugel") for Half Turkish Get-Up */}
      {pose.showGazeSightline && pose.bell && (
        <line
          x1={browTip.x}
          y1={browTip.y}
          x2={pose.bell.bellCenter.x}
          y2={pose.bell.bellCenter.y}
          stroke={accentFrom}
          strokeWidth={1.1}
          strokeDasharray="2.5 3.5"
          strokeOpacity={0.42}
        />
      )}

      {/* 5. Depth-layered Far-Side Limbs (behind torso) */}
      {renderLeg(pose.hipF, pose.kneeF, pose.ankleF, pose.toeF, false)}
      {renderArm(pose.shoulderF, pose.elbowF, pose.handF, false)}

      {/* 6. Kettlebell (between arms layer — e.g. Kettlebell Swing) */}
      {pose.bell?.layer === 'betweenArms' &&
        renderKettlebell(pose.bell, kbBodyGradId, kbRimGradId)}

      {/* 7. Sculpted Torso, Neck & Head */}
      {renderHeadAndTorso()}

      {/* 8. Kettlebell (in front of torso, behind near arm — e.g. Goblet Squat horns) */}
      {pose.bell?.layer === 'inFrontOfTorso' &&
        renderKettlebell(pose.bell, kbBodyGradId, kbRimGradId)}

      {/* 9. Crisp Near-Side Limbs (foreground) */}
      {renderLeg(pose.hipN, pose.kneeN, pose.ankleN, pose.toeN, true)}
      {renderArm(pose.shoulderN, pose.elbowN, pose.handN, true)}

      {/* 10. Kettlebell (on near arm — e.g. Clean & Press / Half Turkish Get-Up) */}
      {pose.bell?.layer === 'onNearArm' && (
        <g>
          {renderKettlebell(pose.bell, kbBodyGradId, kbRimGradId)}
          {/* Gripping hand knuckles layered cleanly over the handle bar */}
          <circle
            cx={pose.handN.x}
            cy={pose.handN.y}
            r={4.2}
            fill={nearLimbFill}
            stroke={nearLimbStroke}
            strokeOpacity={0.65}
            strokeWidth={1.35}
          />
        </g>
      )}

      {/* 11. Subtle biomechanical pivot indicators on primary working joints */}
      {pose.highlightJoints.map((jointKey) => {
        const pt = getJointCoord(pose, jointKey);
        return (
          <g key={jointKey}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={4.2}
              fill={accentFrom}
              fillOpacity={0.18}
            />
            <circle
              cx={pt.x}
              cy={pt.y}
              r={1.9}
              fill={accentFrom}
              fillOpacity={0.85}
            />
          </g>
        );
      })}
    </svg>
  );
}
