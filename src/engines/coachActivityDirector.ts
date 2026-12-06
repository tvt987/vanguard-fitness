import type { BodySystemId } from './bioAthlete3dEngine';
import type { MovementModalityId } from './sportsScienceEngine';

export type CoachPhaseId =
  | 'warmup_scan'
  | 'peak_sprint'
  | 'power_lift'
  | 'cool_recovery';

export type CoachPosePreset =
  | 'tablet_scan'
  | 'sprint_timing'
  | 'console_check'
  | 'approval_recovery';

export interface CoachPhaseSpec {
  readonly id: CoachPhaseId;
  readonly stepNumber: number;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly cueEn: string;
  readonly cueVi: string;
  readonly coachActionEn: string;
  readonly coachActionVi: string;
  readonly accentHex: string;
  readonly secondaryHex: string;
  readonly durationSec: number;
  readonly recommendedPowerW: number;
  readonly recommendedAcwr: number;
  readonly recommendedModality: MovementModalityId;
  readonly recommendedSystem: BodySystemId;
  readonly posePreset: CoachPosePreset;
  readonly coachHeadYaw: number;
  readonly coachHeadPitch: number;
  readonly coachTorsoLean: number;
  readonly coachLeftArmPitch: number;
  readonly coachRightArmPitch: number;
  readonly coachRightElbowFlex: number;
  readonly pacingSpeed: number;
  readonly arcIntensity: number;
  readonly ringPulseRate: number;
  readonly ringExpandScale: number;
  readonly haloSpinSpeed: number;
  readonly droneOrbitSpeed: number;
  readonly droneAltitude: number;
  readonly scanSweepActive: boolean;
}

export const COACH_PHASE_ORDER: readonly CoachPhaseId[] = [
  'warmup_scan',
  'peak_sprint',
  'power_lift',
  'cool_recovery',
];

export const COACH_PHASE_SPECS: Readonly<Record<CoachPhaseId, CoachPhaseSpec>> = {
  warmup_scan: {
    id: 'warmup_scan',
    stepNumber: 1,
    labelEn: 'Warmup Scan',
    labelVi: 'Khởi Động & Quét Khớp',
    cueEn: 'Baseline Joint Calibration',
    cueVi: 'Quét Chuẩn Khớp & Tư Thế',
    coachActionEn: 'Scanning posture alignment on biomechanics tablet',
    coachActionVi: 'HLV quét cân bằng khớp qua bảng sinh cơ học',
    accentHex: '#10b981',
    secondaryHex: '#34d399',
    durationSec: 8.5,
    recommendedPowerW: 215,
    recommendedAcwr: 1.02,
    recommendedModality: 'sprint',
    recommendedSystem: 'cardiopulmonary',
    posePreset: 'tablet_scan',
    coachHeadYaw: 0.34,
    coachHeadPitch: 0.08,
    coachTorsoLean: 0.04,
    coachLeftArmPitch: 0.94,
    coachRightArmPitch: 0.72,
    coachRightElbowFlex: 1.18,
    pacingSpeed: 0.75,
    arcIntensity: 0.72,
    ringPulseRate: 1.35,
    ringExpandScale: 1.06,
    haloSpinSpeed: 0.48,
    droneOrbitSpeed: 0.44,
    droneAltitude: 1.84,
    scanSweepActive: true,
  },
  peak_sprint: {
    id: 'peak_sprint',
    stepNumber: 2,
    labelEn: 'Peak Sprint',
    labelVi: 'Tăng Tốc VO2 Max',
    cueEn: 'VO2 Max Split Interval',
    cueVi: 'Nước Rút Đỉnh VO2 Max',
    coachActionEn: 'Raising stopwatch arm & driving peak sprint cadence',
    coachActionVi: 'HLV nâng tay bấm giờ & thúc nhịp nước rút',
    accentHex: '#22d3ee',
    secondaryHex: '#a3e635',
    durationSec: 8.5,
    recommendedPowerW: 365,
    recommendedAcwr: 1.18,
    recommendedModality: 'sprint',
    recommendedSystem: 'calves_achilles',
    posePreset: 'sprint_timing',
    coachHeadYaw: 0.44,
    coachHeadPitch: -0.05,
    coachTorsoLean: 0.11,
    coachLeftArmPitch: 0.88,
    coachRightArmPitch: 2.16,
    coachRightElbowFlex: 0.84,
    pacingSpeed: 2.75,
    arcIntensity: 1.42,
    ringPulseRate: 3.15,
    ringExpandScale: 1.22,
    haloSpinSpeed: 1.72,
    droneOrbitSpeed: 1.28,
    droneAltitude: 1.98,
    scanSweepActive: false,
  },
  power_lift: {
    id: 'power_lift',
    stepNumber: 3,
    labelEn: 'Power Lift',
    labelVi: 'Đo Lực Đạp Sàn',
    cueEn: 'Force-Plate Peak Load',
    cueVi: 'Đo Lực Đạp Sàn Tối Đa',
    coachActionEn: 'Checking force-plate curve on telemetry console',
    coachActionVi: 'HLV kiểm tra biểu đồ lực đạp sàn trên trạm đo',
    accentHex: '#f59e0b',
    secondaryHex: '#fb923c',
    durationSec: 8.5,
    recommendedPowerW: 310,
    recommendedAcwr: 1.14,
    recommendedModality: 'barbell_squat',
    recommendedSystem: 'quadriceps',
    posePreset: 'console_check',
    coachHeadYaw: -0.26,
    coachHeadPitch: 0.05,
    coachTorsoLean: 0.07,
    coachLeftArmPitch: 0.76,
    coachRightArmPitch: 1.26,
    coachRightElbowFlex: 0.62,
    pacingSpeed: 0.45,
    arcIntensity: 1.04,
    ringPulseRate: 2.15,
    ringExpandScale: 1.44,
    haloSpinSpeed: 0.88,
    droneOrbitSpeed: 0.64,
    droneAltitude: 1.74,
    scanSweepActive: false,
  },
  cool_recovery: {
    id: 'cool_recovery',
    stepNumber: 4,
    labelEn: 'Cool Recovery',
    labelVi: 'Hồi Phục Nhịp Tim',
    cueEn: 'HRV Parasympathetic Aura',
    cueVi: 'Hồi Phục Nhịp Tim & Lưu PR',
    coachActionEn: 'Giving approval nod & logging new PR benchmark',
    coachActionVi: 'HLV gật đầu tán thưởng & lưu kỷ lục PR mới',
    accentHex: '#34d399',
    secondaryHex: '#38bdf8',
    durationSec: 8.5,
    recommendedPowerW: 140,
    recommendedAcwr: 0.94,
    recommendedModality: 'sprint',
    recommendedSystem: 'cardiopulmonary',
    posePreset: 'approval_recovery',
    coachHeadYaw: 0.30,
    coachHeadPitch: 0.02,
    coachTorsoLean: 0.02,
    coachLeftArmPitch: 0.90,
    coachRightArmPitch: 1.48,
    coachRightElbowFlex: 1.12,
    pacingSpeed: 0.32,
    arcIntensity: 0.62,
    ringPulseRate: 0.78,
    ringExpandScale: 1.14,
    haloSpinSpeed: 0.32,
    droneOrbitSpeed: 0.36,
    droneAltitude: 1.66,
    scanSweepActive: true,
  },
};

export interface CoachDirectorState {
  readonly phaseId: CoachPhaseId;
  readonly phaseElapsedSec: number;
  readonly autoCycle: boolean;
  readonly cycleCount: number;
  readonly transitionProgress: number; // 0..1 smooth entry curve
}

export interface CoachChoreographyFrame {
  readonly phaseId: CoachPhaseId;
  readonly spec: CoachPhaseSpec;
  readonly progressNorm: number; // 0..1 progress inside active phase
  readonly headYaw: number;
  readonly headPitch: number;
  readonly torsoLean: number;
  readonly torsoTwist: number;
  readonly breathScale: number;
  readonly leftArmPitch: number;
  readonly leftElbowFlex: number;
  readonly rightArmPitch: number;
  readonly rightElbowFlex: number;
  readonly rightArmRoll: number;
  readonly pacingSpeed: number;
  readonly arcIntensity: number;
  readonly ringPulse: number;
  readonly ringExpandScale: number;
  readonly haloSpinSpeed: number;
  readonly droneOrbitSpeed: number;
  readonly droneAltitude: number;
  readonly scanSweepPhase: number; // 0..1 floor calibration sweep
  readonly tabletGlowIntensity: number;
  readonly consolePulseIntensity: number;
  readonly accentHex: string;
  readonly secondaryHex: string;
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

export function getCoachPhaseSpec(phaseId: CoachPhaseId): CoachPhaseSpec {
  return COACH_PHASE_SPECS[phaseId] ?? COACH_PHASE_SPECS.warmup_scan;
}

export function getNextCoachPhaseId(current: CoachPhaseId): CoachPhaseId {
  const idx = COACH_PHASE_ORDER.indexOf(current);
  if (idx < 0) return COACH_PHASE_ORDER[0];
  return COACH_PHASE_ORDER[(idx + 1) % COACH_PHASE_ORDER.length];
}

export function createCoachDirectorState(
  initialPhase: CoachPhaseId = 'warmup_scan',
  autoCycle = true,
): CoachDirectorState {
  return {
    phaseId: initialPhase,
    phaseElapsedSec: 0,
    autoCycle,
    cycleCount: 0,
    transitionProgress: 0,
  };
}

export function selectCoachPhase(
  state: CoachDirectorState,
  nextPhaseId: CoachPhaseId,
  keepAutoCycle = false,
): CoachDirectorState {
  const safePhase = COACH_PHASE_SPECS[nextPhaseId] ? nextPhaseId : 'warmup_scan';
  return {
    ...state,
    phaseId: safePhase,
    phaseElapsedSec: 0,
    autoCycle: keepAutoCycle ? state.autoCycle : false,
    transitionProgress: 0,
  };
}

export function toggleCoachAutoCycle(state: CoachDirectorState): CoachDirectorState {
  return {
    ...state,
    autoCycle: !state.autoCycle,
  };
}

export function stepCoachDirector(
  state: CoachDirectorState,
  dtSec: number,
): CoachDirectorState {
  const safeDt = clamp(dtSec, 0, 0.25);
  if (safeDt <= 0) {
    return state;
  }

  const spec = getCoachPhaseSpec(state.phaseId);
  const nextElapsed = state.phaseElapsedSec + safeDt;
  const nextTransition = clamp(state.transitionProgress + safeDt * 2.4, 0, 1);

  if (state.autoCycle && nextElapsed >= spec.durationSec) {
    const nextPhase = getNextCoachPhaseId(state.phaseId);
    const wrapped = nextPhase === COACH_PHASE_ORDER[0];
    return {
      phaseId: nextPhase,
      phaseElapsedSec: nextElapsed - spec.durationSec,
      autoCycle: true,
      cycleCount: state.cycleCount + (wrapped ? 1 : 0),
      transitionProgress: 0,
    };
  }

  return {
    ...state,
    phaseElapsedSec: state.autoCycle
      ? nextElapsed
      : nextElapsed % Math.max(spec.durationSec, 1),
    transitionProgress: nextTransition,
  };
}

export function evaluateCoachChoreography(
  state: CoachDirectorState,
  elapsedSec: number,
  athleteIntensityNorm = 0.5,
): CoachChoreographyFrame {
  const safeTime = Number.isFinite(elapsedSec) ? elapsedSec : 0;
  const intensity = clamp(athleteIntensityNorm, 0, 1);
  const spec = getCoachPhaseSpec(state.phaseId);
  const progressNorm = clamp(state.phaseElapsedSec / Math.max(spec.durationSec, 0.1), 0, 1);

  let headYawOffset = Math.sin(safeTime * 1.15) * 0.08;
  let headPitchOffset = Math.sin(safeTime * 1.65) * 0.04;
  let torsoTwist = 0.04 * Math.sin(safeTime * 0.9);
  let leftElbowFlex = 1.08;
  let rightArmWave = 0;
  let rightArmRoll = -0.14;
  let consolePulse = 0.72;
  let tabletGlow = 0.92;

  if (spec.posePreset === 'tablet_scan') {
    headYawOffset = Math.sin(safeTime * 1.35) * 0.16;
    headPitchOffset = 0.06 + Math.sin(safeTime * 2.1) * 0.05;
    rightArmWave = Math.sin(safeTime * 3.2) * 0.08;
    rightArmRoll = -0.24;
    tabletGlow = 1.25 + 0.25 * Math.sin(safeTime * 3.4);
    consolePulse = 0.88;
  } else if (spec.posePreset === 'sprint_timing') {
    headYawOffset = Math.sin(safeTime * 2.4) * 0.10;
    headPitchOffset = Math.sin(safeTime * 4.2) * 0.05;
    torsoTwist = 0.12 + Math.sin(safeTime * 3.8) * 0.05;
    rightArmWave = Math.sin(safeTime * 5.2) * 0.16;
    rightArmRoll = -0.34;
    tabletGlow = 1.05;
    consolePulse = 1.35 + 0.3 * Math.sin(safeTime * 6.0);
  } else if (spec.posePreset === 'console_check') {
    headYawOffset = Math.sin(safeTime * 1.1) * 0.22;
    headPitchOffset = Math.sin(safeTime * 1.9) * 0.06;
    torsoTwist = -0.18 + Math.sin(safeTime * 1.1) * 0.06;
    rightArmWave = Math.sin(safeTime * 2.4) * 0.09;
    rightArmRoll = -0.38;
    leftElbowFlex = 0.96;
    tabletGlow = 0.85;
    consolePulse = 1.48 + 0.35 * Math.sin(safeTime * 4.2);
  } else {
    // approval_recovery: warm approving nod + encouraging wave/thumbs-up
    headYawOffset = Math.sin(safeTime * 0.95) * 0.12;
    headPitchOffset = Math.sin(safeTime * 3.0) * 0.11;
    torsoTwist = 0.06 * Math.sin(safeTime * 0.8);
    rightArmWave = Math.sin(safeTime * 2.8) * 0.14;
    rightArmRoll = -0.26;
    tabletGlow = 1.18 + 0.18 * Math.sin(safeTime * 2.0);
    consolePulse = 0.95;
  }

  const breathScale = 1 + Math.sin(safeTime * 2.1) * 0.018;
  const ringPulse = 0.5 + 0.5 * Math.sin(safeTime * spec.ringPulseRate * Math.PI);
  const scanSweepPhase = spec.scanSweepActive
    ? ((safeTime * 0.42) % 1 + 1) % 1
    : 0;

  return {
    phaseId: state.phaseId,
    spec,
    progressNorm,
    headYaw: spec.coachHeadYaw + headYawOffset,
    headPitch: spec.coachHeadPitch + headPitchOffset,
    torsoLean: spec.coachTorsoLean + Math.sin(safeTime * 1.7) * 0.015,
    torsoTwist,
    breathScale,
    leftArmPitch: spec.coachLeftArmPitch + Math.sin(safeTime * 1.4) * 0.03,
    leftElbowFlex,
    rightArmPitch: spec.coachRightArmPitch + rightArmWave,
    rightElbowFlex: spec.coachRightElbowFlex,
    rightArmRoll,
    pacingSpeed: spec.pacingSpeed * (0.85 + intensity * 0.35),
    arcIntensity: spec.arcIntensity * (0.82 + intensity * 0.32),
    ringPulse,
    ringExpandScale: spec.ringExpandScale + ringPulse * 0.16,
    haloSpinSpeed: spec.haloSpinSpeed,
    droneOrbitSpeed: spec.droneOrbitSpeed,
    droneAltitude: spec.droneAltitude + Math.sin(safeTime * 2.2) * 0.055,
    scanSweepPhase,
    tabletGlowIntensity: tabletGlow,
    consolePulseIntensity: consolePulse,
    accentHex: spec.accentHex,
    secondaryHex: spec.secondaryHex,
  };
}
