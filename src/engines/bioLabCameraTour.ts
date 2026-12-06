export type BioLabTourStopId =
  | 'athlete_force_plate'
  | 'coach_console'
  | 'mocap_halo_heat'
  | 'full_performance_lab';

export interface BioLabTourCameraPose {
  readonly yaw: number;
  readonly pitch: number;
  readonly dist: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
}

export interface MutableCameraTourPose {
  yaw: number;
  pitch: number;
  dist: number;
  targetX: number;
  targetY: number;
  targetZ: number;
}

export interface BioLabTourStopSpec {
  readonly id: BioLabTourStopId;
  readonly index: number;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly shortEn: string;
  readonly shortVi: string;
  readonly accentHex: string;
  readonly durationSec: number;
  readonly glideSec: number;
  readonly yawSwayAmp: number;
  readonly pose: BioLabTourCameraPose;
}

export const TOUR_STOP_ORDER: readonly BioLabTourStopId[] = [
  'athlete_force_plate',
  'coach_console',
  'mocap_halo_heat',
  'full_performance_lab',
];

export const TOUR_STOP_SPECS: Readonly<Record<BioLabTourStopId, BioLabTourStopSpec>> = {
  athlete_force_plate: {
    id: 'athlete_force_plate',
    index: 0,
    labelEn: '3D Bio-Athlete & Force Plate',
    labelVi: 'VĐV 3D & Bàn Đo Lực Sàn',
    shortEn: 'Athlete & Plate',
    shortVi: 'VĐV & Bàn Lực',
    accentHex: '#a3e635',
    durationSec: 5.5,
    glideSec: 1.45,
    yawSwayAmp: 0.08,
    pose: {
      yaw: -0.42,
      pitch: 0.24,
      dist: 3.38,
      targetX: 0.02,
      targetY: 0.88,
      targetZ: 0.04,
    },
  },
  coach_console: {
    id: 'coach_console',
    index: 1,
    labelEn: 'Sports Science Coach & Biometric Console',
    labelVi: 'HLV Khoa Học & Trạm Sinh Trắc',
    shortEn: 'Coach & Console',
    shortVi: 'HLV & Trạm Đo',
    accentHex: '#10b981',
    durationSec: 5.5,
    glideSec: 1.5,
    yawSwayAmp: 0.06,
    pose: {
      yaw: 0.2,
      pitch: 0.13,
      dist: 2.78,
      targetX: -0.88,
      targetY: 1.16,
      targetZ: -0.64,
    },
  },
  mocap_halo_heat: {
    id: 'mocap_halo_heat',
    index: 2,
    labelEn: 'Motion-Capture Halo & Muscle Heat',
    labelVi: 'Vòng MoCap & Nhiệt Cơ 3D',
    shortEn: 'Halo & Muscle',
    shortVi: 'MoCap & Cơ 3D',
    accentHex: '#22d3ee',
    durationSec: 5.5,
    glideSec: 1.5,
    yawSwayAmp: 0.09,
    pose: {
      yaw: 0.44,
      pitch: 0.1,
      dist: 3.16,
      targetX: 0.1,
      targetY: 1.48,
      targetZ: -0.05,
    },
  },
  full_performance_lab: {
    id: 'full_performance_lab',
    index: 3,
    labelEn: 'Full Performance Lab',
    labelVi: 'Toàn Cảnh Lab Hiệu Suất',
    shortEn: 'Full Lab',
    shortVi: 'Toàn Cảnh Lab',
    accentHex: '#38bdf8',
    durationSec: 6.0,
    glideSec: 1.6,
    yawSwayAmp: 0.07,
    pose: {
      yaw: -0.26,
      pitch: 0.18,
      dist: 5.34,
      targetX: 0.24,
      targetY: 1.14,
      targetZ: -0.16,
    },
  },
};

export interface BioLabCameraTourState {
  readonly active: boolean;
  readonly stopIndex: number;
  readonly prevStopIndex: number;
  readonly stopElapsedSec: number;
  readonly loopCount: number;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function normalizeStopIndex(index: number): number {
  const len = TOUR_STOP_ORDER.length;
  if (!Number.isFinite(index)) return 0;
  const floored = Math.floor(index);
  return ((floored % len) + len) % len;
}

/**
 * C2-continuous quintic smootherstep easing for silk camera acceleration/deceleration.
 */
export function smootherstep01(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function getTourStopSpecByIndex(stopIndex: number): BioLabTourStopSpec {
  const safeIdx = normalizeStopIndex(stopIndex);
  return TOUR_STOP_SPECS[TOUR_STOP_ORDER[safeIdx]];
}

export function createCameraTourState(initialActive = false): BioLabCameraTourState {
  return {
    active: initialActive,
    stopIndex: 0,
    prevStopIndex: TOUR_STOP_ORDER.length - 1,
    stopElapsedSec: 0,
    loopCount: 0,
  };
}

export function startCameraTour(
  state?: BioLabCameraTourState,
  startStopIndex = 0,
): BioLabCameraTourState {
  const safeNext = normalizeStopIndex(startStopIndex);
  const prevIdx = state ? normalizeStopIndex(state.stopIndex) : TOUR_STOP_ORDER.length - 1;
  return {
    active: true,
    stopIndex: safeNext,
    prevStopIndex: prevIdx === safeNext ? TOUR_STOP_ORDER.length - 1 : prevIdx,
    stopElapsedSec: 0,
    loopCount: state?.loopCount ?? 0,
  };
}

export function stopCameraTour(state: BioLabCameraTourState): BioLabCameraTourState {
  if (!state.active) return state;
  return {
    ...state,
    active: false,
  };
}

export function toggleCameraTour(state: BioLabCameraTourState): BioLabCameraTourState {
  return state.active ? stopCameraTour(state) : startCameraTour(state, 0);
}

export function jumpCameraTourStop(
  state: BioLabCameraTourState,
  nextStopIndex: number,
): BioLabCameraTourState {
  const safeNext = normalizeStopIndex(nextStopIndex);
  return {
    ...state,
    active: true,
    prevStopIndex: normalizeStopIndex(state.stopIndex),
    stopIndex: safeNext,
    stopElapsedSec: 0,
  };
}

export function stepCameraTour(
  state: BioLabCameraTourState,
  dtSec: number,
): { readonly nextState: BioLabCameraTourState; readonly stopChanged: boolean } {
  if (!state.active) {
    return { nextState: state, stopChanged: false };
  }
  const safeDt = clamp(dtSec, 0, 0.25);
  if (safeDt <= 0) {
    return { nextState: state, stopChanged: false };
  }

  const currentSpec = getTourStopSpecByIndex(state.stopIndex);
  const nextElapsed = state.stopElapsedSec + safeDt;

  if (nextElapsed >= currentSpec.durationSec) {
    const nextIdx = (state.stopIndex + 1) % TOUR_STOP_ORDER.length;
    const wrapped = nextIdx === 0;
    return {
      nextState: {
        active: true,
        stopIndex: nextIdx,
        prevStopIndex: state.stopIndex,
        stopElapsedSec: nextElapsed - currentSpec.durationSec,
        loopCount: state.loopCount + (wrapped ? 1 : 0),
      },
      stopChanged: true,
    };
  }

  return {
    nextState: {
      ...state,
      stopElapsedSec: nextElapsed,
    },
    stopChanged: false,
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Evaluates smooth C2 interpolated camera coordinates for the active Tour stop.
 * Accepts an optional pre-allocated `out` object for zero per-frame GC allocations.
 */
export function evaluateCameraTourPose(
  state: BioLabCameraTourState,
  out: MutableCameraTourPose = {
    yaw: 0,
    pitch: 0,
    dist: 4,
    targetX: 0,
    targetY: 1,
    targetZ: 0,
  },
): MutableCameraTourPose {
  const prevSpec = getTourStopSpecByIndex(state.prevStopIndex);
  const curSpec = getTourStopSpecByIndex(state.stopIndex);

  const glideRatio = clamp(state.stopElapsedSec / Math.max(0.25, curSpec.glideSec), 0, 1);
  const blend = smootherstep01(glideRatio);

  // Subtle cinematic orbital drift once settled near the stop
  const holdNorm = clamp(
    (state.stopElapsedSec - curSpec.glideSec * 0.45) /
      Math.max(1, curSpec.durationSec - curSpec.glideSec * 0.45),
    0,
    1,
  );
  const yawSway = Math.sin(holdNorm * Math.PI) * curSpec.yawSwayAmp * blend;

  out.yaw = lerp(prevSpec.pose.yaw, curSpec.pose.yaw, blend) + yawSway;
  out.pitch = lerp(prevSpec.pose.pitch, curSpec.pose.pitch, blend);
  out.dist = lerp(prevSpec.pose.dist, curSpec.pose.dist, blend);
  out.targetX = lerp(prevSpec.pose.targetX, curSpec.pose.targetX, blend);
  out.targetY = lerp(prevSpec.pose.targetY, curSpec.pose.targetY, blend);
  out.targetZ = lerp(prevSpec.pose.targetZ, curSpec.pose.targetZ, blend);

  return out;
}
