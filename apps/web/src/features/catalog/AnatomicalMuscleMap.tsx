import { MUSCLE_LABELS_DE, type HeatmapLevel, type MuscleId } from '@bellflow/core';
import { back as backView, front as frontView, type BodyMap } from 'muscle-map';
import { useId, useMemo, useState } from 'react';

const STRUCTURAL_REGIONS = new Set([
  'head',
  'hands',
  'feet',
  'knees',
  'sternocleidomastoid',
  'deep-neck',
  'iliotibial-band',
  'toe-extensors',
]);

/**
 * Bidirectional mapping between BellFlow's 14 canonical MuscleIds and
 * Z-Anatomy / Humanome muscle-map SVG region IDs (front & back).
 */
export const MUSCLE_TO_REGIONS: Record<MuscleId, readonly string[]> = {
  glutes: ['gluteus-maximus', 'gluteus-medius'],
  hamstrings: ['biceps-femoris', 'semitendinosus', 'semimembranosus'],
  quads: ['rectus-femoris', 'vastus-lateralis', 'vastus-medialis', 'sartorius'],
  core: ['upper-abs', 'lower-abs', 'obliques', 'serratus-anterior'],
  lower_back: ['erector-spinae'],
  upper_back: ['upper-trapezius', 'infraspinatus', 'teres-minor', 'teres-major', 'middle-trapezius'],
  lats: ['latissimus-dorsi'],
  shoulders: ['front-deltoid', 'side-deltoid', 'rear-deltoid'],
  chest: ['upper-chest', 'mid-chest'],
  arms: [
    'biceps-long-head',
    'biceps-short-head',
    'brachialis',
    'coracobrachialis',
    'triceps-long-head',
    'triceps-lateral-head',
    'triceps-medial-head',
    'brachioradialis',
    'wrist-flexors',
    'wrist-extensors',
    'pronators',
  ],
  hip_flexors: ['iliopsoas', 'tensor-fasciae-latae'],
  adductors: ['main-adductors', 'gracilis'],
  calves: [
    'calf-medial-head',
    'calf-lateral-head',
    'soleus',
    'deep-calf',
    'tibialis-anterior',
    'fibularis',
    'achilles-tendon',
  ],
  thoracic: ['middle-trapezius', 'lower-trapezius'],
};

/**
 * Reverse lookup for interactive click-to-filter on the SVG figure.
 * Each clickable anatomical region resolves to its primary BellFlow MuscleId.
 */
const REGION_TO_PRIMARY_MUSCLE: Record<string, MuscleId> = {
  'gluteus-maximus': 'glutes',
  'gluteus-medius': 'glutes',
  'biceps-femoris': 'hamstrings',
  semitendinosus: 'hamstrings',
  semimembranosus: 'hamstrings',
  'rectus-femoris': 'quads',
  'vastus-lateralis': 'quads',
  'vastus-medialis': 'quads',
  sartorius: 'quads',
  'upper-abs': 'core',
  'lower-abs': 'core',
  obliques: 'core',
  'serratus-anterior': 'core',
  'erector-spinae': 'lower_back',
  'upper-trapezius': 'upper_back',
  infraspinatus: 'upper_back',
  'teres-minor': 'upper_back',
  'teres-major': 'upper_back',
  'middle-trapezius': 'thoracic',
  'lower-trapezius': 'thoracic',
  'latissimus-dorsi': 'lats',
  'front-deltoid': 'shoulders',
  'side-deltoid': 'shoulders',
  'rear-deltoid': 'shoulders',
  'upper-chest': 'chest',
  'mid-chest': 'chest',
  'biceps-long-head': 'arms',
  'biceps-short-head': 'arms',
  brachialis: 'arms',
  coracobrachialis: 'arms',
  'triceps-long-head': 'arms',
  'triceps-lateral-head': 'arms',
  'triceps-medial-head': 'arms',
  brachioradialis: 'arms',
  'wrist-flexors': 'arms',
  'wrist-extensors': 'arms',
  pronators: 'arms',
  iliopsoas: 'hip_flexors',
  'tensor-fasciae-latae': 'hip_flexors',
  'main-adductors': 'adductors',
  gracilis: 'adductors',
  'calf-medial-head': 'calves',
  'calf-lateral-head': 'calves',
  soleus: 'calves',
  'deep-calf': 'calves',
  'tibialis-anterior': 'calves',
  fibularis: 'calves',
  'achilles-tendon': 'calves',
};

export interface AnatomicalMuscleMapProps {
  /** Primary highlighted muscles (vibrant work or stretch gradient) */
  primaryMuscles?: string[];
  /** Secondary highlighted muscles (muted warm tint) */
  secondaryMuscles?: string[];
  /** Optional 7-day weekly muscle load heatmap (0=Frisch, 1=Leicht, 2=Aktiv, 3=Stark) */
  heatmapLevels?: Partial<Record<MuscleId, HeatmapLevel>>;
  /** Interactive catalog or heatmap filter selection */
  selectedMuscle?: MuscleId | null;
  /** Callback when a muscle is clicked in interactive mode */
  onSelectMuscle?: (muscle: MuscleId | null) => void;
  /** Optional counts per MuscleId for hover/tooltip feedback in catalog */
  muscleCounts?: Partial<Record<MuscleId, number>>;
  /** Accent palette: warm orange/amber for KB, teal/emerald for stretching & yoga */
  accentTone?: 'work' | 'stretch';
  /** Compact height variant */
  compact?: boolean;
  /** Show attribution credit line */
  showCredit?: boolean;
}

const HEATMAP_LEVEL_LABELS_DE: Record<HeatmapLevel, string> = {
  0: 'Frisch',
  1: 'Leicht belastet',
  2: 'Aktiv trainiert',
  3: 'Stark belastet',
};

export function AnatomicalMuscleMap({
  primaryMuscles = [],
  secondaryMuscles = [],
  heatmapLevels,
  selectedMuscle = null,
  onSelectMuscle,
  muscleCounts,
  accentTone = 'work',
  compact = false,
  showCredit = true,
}: AnatomicalMuscleMapProps) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const [hoveredMuscle, setHoveredMuscle] = useState<MuscleId | null>(null);
  const interactive = typeof onSelectMuscle === 'function';
  const isHeatmapMode = Boolean(heatmapLevels);

  const primaryRegionSet = useMemo(() => {
    const set = new Set<string>();
    const list = selectedMuscle ? [selectedMuscle] : primaryMuscles;
    for (const m of list) {
      const regions = MUSCLE_TO_REGIONS[m as MuscleId];
      if (regions) {
        for (const r of regions) set.add(r);
      }
    }
    return set;
  }, [primaryMuscles, selectedMuscle]);

  const secondaryRegionSet = useMemo(() => {
    if (selectedMuscle) return new Set<string>();
    const set = new Set<string>();
    for (const m of secondaryMuscles) {
      const regions = MUSCLE_TO_REGIONS[m as MuscleId];
      if (regions) {
        for (const r of regions) {
          if (!primaryRegionSet.has(r)) set.add(r);
        }
      }
    }
    return set;
  }, [secondaryMuscles, selectedMuscle, primaryRegionSet]);

  const hoveredRegionSet = useMemo(() => {
    if (!hoveredMuscle) return new Set<string>();
    return new Set(MUSCLE_TO_REGIONS[hoveredMuscle] ?? []);
  }, [hoveredMuscle]);

  const gradId = `bf-muscle-grad-${uid}`;
  const gradFrom = accentTone === 'stretch' ? 'var(--phase-stretch-from)' : 'var(--phase-work-from)';
  const gradTo = accentTone === 'stretch' ? 'var(--phase-stretch-to)' : 'var(--phase-work-to)';
  const secondaryFill =
    accentTone === 'stretch'
      ? 'var(--muscle-secondary-stretch-fill)'
      : 'var(--muscle-secondary-fill)';

  const handleRegionClick = (muscleId: MuscleId) => {
    if (!onSelectMuscle) return;
    if (selectedMuscle === muscleId) {
      setHoveredMuscle(null);
      onSelectMuscle(null);
    } else {
      onSelectMuscle(muscleId);
    }
  };

  const renderFigure = (view: BodyMap, label: string, viewKey: 'front' | 'back') => {
    const viewGradId = `${gradId}-${viewKey}`;
    const renderHalf = (sideKey: 'L' | 'R') =>
      view.regions.map((region) => {
        const isStructural = STRUCTURAL_REGIONS.has(region.id);
        const mappedMuscle = REGION_TO_PRIMARY_MUSCLE[region.id];

        if (isStructural || !mappedMuscle) {
          return (
            <path
              key={`${sideKey}-${region.id}`}
              d={region.d}
              fill="var(--muscle-body-fill)"
              stroke="var(--muscle-inactive-stroke)"
              strokeWidth={0.9}
              strokeLinejoin="round"
            />
          );
        }

        const isPrimary = primaryRegionSet.has(region.id);
        const isSecondary = secondaryRegionSet.has(region.id);
        const isHovered = interactive && hoveredRegionSet.has(region.id);
        const heatLevel: HeatmapLevel = heatmapLevels?.[mappedMuscle] ?? 0;

        let fill = 'var(--muscle-inactive-fill)';
        let stroke = 'var(--muscle-inactive-stroke)';
        let strokeWidth = 1.05;

        if (isHeatmapMode) {
          if (heatLevel === 3) {
            fill = 'var(--heatmap-level-3)';
            stroke = 'rgba(255,255,255,0.5)';
            strokeWidth = 1.25;
          } else if (heatLevel === 2) {
            fill = 'var(--heatmap-level-2)';
            stroke = 'rgba(255,255,255,0.32)';
            strokeWidth = 1.15;
          } else if (heatLevel === 1) {
            fill = 'var(--heatmap-level-1)';
            stroke = 'var(--muscle-body-stroke)';
            strokeWidth = 1.05;
          }
          if (selectedMuscle === mappedMuscle) {
            stroke = 'var(--text-primary)';
            strokeWidth = 1.8;
          } else if (isHovered) {
            stroke = gradFrom;
            strokeWidth = 1.5;
          }
        } else if (isPrimary) {
          fill = `url(#${viewGradId})`;
          stroke = 'rgba(255,255,255,0.45)';
          strokeWidth = 1.25;
        } else if (isHovered) {
          fill = 'var(--muscle-hover-fill)';
          stroke = gradFrom;
          strokeWidth = 1.25;
        } else if (isSecondary) {
          fill = secondaryFill;
          stroke = 'var(--muscle-body-stroke)';
          strokeWidth = 1.05;
        }

        const muscleLabel = MUSCLE_LABELS_DE[mappedMuscle] ?? mappedMuscle;
        const ariaTitle = isHeatmapMode
          ? `${muscleLabel} (${HEATMAP_LEVEL_LABELS_DE[heatLevel]})`
          : muscleLabel;

        return (
          <path
            key={`${sideKey}-${region.id}`}
            d={region.d}
            fill={fill}
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
            className={`bf-muscle-path ${interactive ? 'cursor-pointer' : ''}`}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive && sideKey === 'L' ? 0 : undefined}
            aria-label={interactive ? `${ariaTitle} auswählen` : ariaTitle}
            aria-pressed={interactive ? selectedMuscle === mappedMuscle : undefined}
            onMouseEnter={interactive ? () => setHoveredMuscle(mappedMuscle) : undefined}
            onMouseLeave={interactive ? () => setHoveredMuscle(null) : undefined}
            onFocus={interactive ? () => setHoveredMuscle(mappedMuscle) : undefined}
            onBlur={interactive ? () => setHoveredMuscle(null) : undefined}
            onClick={interactive ? () => handleRegionClick(mappedMuscle) : undefined}
            onKeyDown={
              interactive
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleRegionClick(mappedMuscle);
                    }
                  }
                : undefined
            }
          >
            <title>{ariaTitle}</title>
          </path>
        );
      });

    return (
      <div className="flex flex-col items-center flex-1 min-w-0">
        <svg
          viewBox={`0 0 ${view.width} ${view.height}`}
          className={`w-full select-none ${compact ? 'max-h-[235px] sm:max-h-[270px]' : 'max-h-[300px] sm:max-h-[350px]'}`}
          role="img"
          aria-label={`Anatomische Muskelkarte (${label})`}
        >
          <defs>
            <linearGradient id={viewGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={gradFrom} />
              <stop offset="100%" stopColor={gradTo} />
            </linearGradient>
          </defs>
          {/* Smooth unisex silhouette outline */}
          <path
            d={view.outline}
            fill="var(--muscle-body-fill)"
            stroke="var(--muscle-body-stroke)"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <g>{renderHalf('L')}</g>
          <g transform={`translate(${view.width} 0) scale(-1 1)`}>{renderHalf('R')}</g>
        </svg>
        <span className="micro-label mt-1.5 text-[10px]">{label}</span>
      </div>
    );
  };

  const activeInspectionMuscle = hoveredMuscle ?? selectedMuscle;

  return (
    <div className="w-full">
      {interactive && (
        <div className="flex items-center justify-between gap-2 min-h-[28px] mb-2">
          {activeInspectionMuscle ? (
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold"
              style={{
                background: 'var(--phase-work-soft)',
                color: 'var(--phase-work-from)',
              }}
            >
              <span>{MUSCLE_LABELS_DE[activeInspectionMuscle] ?? activeInspectionMuscle}</span>
              {isHeatmapMode ? (
                <span className="opacity-85">
                  · {HEATMAP_LEVEL_LABELS_DE[heatmapLevels?.[activeInspectionMuscle] ?? 0]}
                </span>
              ) : (
                muscleCounts?.[activeInspectionMuscle] !== undefined && (
                  <span className="font-mono-num opacity-85">
                    · {muscleCounts[activeInspectionMuscle]} Übungen
                  </span>
                )
              )}
            </span>
          ) : (
            <span className="text-xs text-[var(--text-muted)]">
              {isHeatmapMode
                ? 'Muskelgruppe antippen für 7-Tage-Status'
                : 'Muskelgruppe direkt antippen zum Filtern'}
            </span>
          )}

          {selectedMuscle && onSelectMuscle && (
            <button
              type="button"
              onClick={() => {
                setHoveredMuscle(null);
                onSelectMuscle(null);
              }}
              className="text-xs font-medium text-[var(--phase-work-from)] hover:underline cursor-pointer"
            >
              Filter lösen
            </button>
          )}
        </div>
      )}

      <div className="flex items-center justify-center gap-3 sm:gap-5 px-1">
        {renderFigure(frontView, 'Vorderseite', 'front')}
        {renderFigure(backView, 'Rückseite', 'back')}
      </div>

      {isHeatmapMode ? (
        <div className="flex flex-wrap items-center justify-center gap-3 mt-3 text-[11px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full border border-[var(--hairline-strong)]"
              style={{ background: 'var(--muscle-inactive-fill)' }}
            />
            Frisch
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: 'var(--heatmap-level-1)' }}
            />
            Leicht
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: 'var(--heatmap-level-2)' }}
            />
            Aktiv
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: 'var(--heatmap-level-3)' }}
            />
            Stark
          </span>
        </div>
      ) : (
        !interactive &&
        (primaryMuscles.length > 0 || secondaryMuscles.length > 0) && (
          <div className="flex flex-wrap items-center justify-center gap-3 mt-3 text-[11px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: `linear-gradient(135deg, ${gradFrom}, ${gradTo})` }}
              />
              Primärmuskeln
            </span>
            {secondaryMuscles.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: secondaryFill }} />
                Sekundär
              </span>
            )}
          </div>
        )
      )}

      {showCredit && (
        <p className="text-[10px] text-[var(--text-muted)] text-center mt-2.5 leading-tight">
          Anatomie: Humanome (Z-Anatomy / BodyParts3D, CC BY-SA 4.0)
        </p>
      )}
    </div>
  );
}
