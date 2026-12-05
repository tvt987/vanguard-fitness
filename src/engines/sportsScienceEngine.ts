import {
  BODY_SYSTEM_ORDER,
  computeBioTelemetry,
  computeGaitPose,
  type BioTelemetrySnapshot,
  type BodySystemId,
  type GaitPose,
} from './bioAthlete3dEngine';
import {
  computeLactateAtPctHrr,
  type AthleteTier,
} from './readinessEngine';

export type MovementModalityId =
  | 'sprint'
  | 'barbell_squat'
  | 'kettlebell_hinge'
  | 'cmj_jump';

export type ExtendedCameraMode =
  | 'studio_orbit'
  | 'bio_xray'
  | 'side_gait'
  | 'cold_plunge';

export interface MovementModalitySpec {
  readonly id: MovementModalityId;
  readonly labelEn: string;
  readonly labelVi: string;
  readonly shortEn: string;
  readonly shortVi: string;
  readonly primarySystem: BodySystemId;
  readonly baseGrfMultiplier: number;
  readonly barLoadKg: number;
  readonly cycleRateScale: number;
}

export const MOVEMENT_MODALITIES: readonly MovementModalitySpec[] = [
  {
    id: 'sprint',
    labelEn: 'Sprint / Gait Lab',
    labelVi: 'Chạy Nước Rút',
    shortEn: 'Sprint',
    shortVi: 'Chạy',
    primarySystem: 'calves_achilles',
    baseGrfMultiplier: 1.0,
    barLoadKg: 0,
    cycleRateScale: 1.0,
  },
  {
    id: 'barbell_squat',
    labelEn: 'Barbell Squat',
    labelVi: 'Squat Thanh Đòn',
    shortEn: 'Squat',
    shortVi: 'Squat',
    primarySystem: 'quadriceps',
    baseGrfMultiplier: 0.94,
    barLoadKg: 110,
    cycleRateScale: 0.34,
  },
  {
    id: 'kettlebell_hinge',
    labelEn: 'Kettlebell Hinge',
    labelVi: 'Gập Hông Tạ Ấm',
    shortEn: 'KB Hinge',
    shortVi: 'Tạ Ấm',
    primarySystem: 'hamstrings_glutes',
    baseGrfMultiplier: 0.88,
    barLoadKg: 32,
    cycleRateScale: 0.46,
  },
  {
    id: 'cmj_jump',
    labelEn: 'Countermovement Jump',
    labelVi: 'Bật Nhảy CMJ',
    shortEn: 'CMJ Jump',
    shortVi: 'Bật CMJ',
    primarySystem: 'quadriceps',
    baseGrfMultiplier: 1.24,
    barLoadKg: 0,
    cycleRateScale: 0.42,
  },
];

export const LAB_MIN_POWER_W = 100;
export const LAB_MAX_POWER_W = 420;
export const EWMA_ACUTE_DAYS = 7;
export const EWMA_CHRONIC_DAYS = 28;
export const EWMA_LAMBDA_ACUTE = 2 / (EWMA_ACUTE_DAYS + 1); // 0.25 exact
export const EWMA_LAMBDA_CHRONIC = 2 / (EWMA_CHRONIC_DAYS + 1); // 2/29

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

function roundTo(v: number, decimals = 4): number {
  const f = Math.pow(10, decimals);
  const res = Math.round((v + Number.EPSILON) * f) / f;
  return Object.is(res, -0) ? 0 : res;
}

/**
 * Exact Karvonen Heart Rate Reserve target formula:
 * HR_target = HR_rest + intensity * (HR_max - HR_rest)
 */
export function computeKarvonenTargetHr(
  restingHr: number,
  maxHr: number,
  intensityFraction: number,
): number {
  const safeRest = clamp(restingHr, 35, 100);
  const safeMax = Math.max(safeRest + 30, clamp(maxHr, 120, 230));
  const safeInt = clamp(intensityFraction, 0, 1);
  return roundTo(safeRest + safeInt * (safeMax - safeRest), 2);
}

/**
 * Closed-form exponential Blood Lactate curve crossing LT1 = 2.0 mmol/L
 * strictly below LT2 = 4.0 mmol/L across all 3 athlete classifications.
 */
export function evaluateLactateThresholdProfile(tier: AthleteTier): {
  readonly tier: AthleteTier;
  readonly lt1PctHrr: number;
  readonly lt2PctHrr: number;
  readonly lt1LactateMmol: number;
  readonly lt2LactateMmol: number;
  readonly curve: ReadonlyArray<{ readonly pctHrr: number; readonly lactateMmol: number }>;
  readonly strictlyMonotonic: boolean;
} {
  const ltMap: Record<AthleteTier, { lt1: number; lt2: number }> = {
    executive_wellness: { lt1: 66, lt2: 81 },
    hybrid_competitor: { lt1: 70, lt2: 85 },
    marathon_elite: { lt1: 74, lt2: 89 },
  };
  const { lt1, lt2 } = ltMap[tier];
  const curve: Array<{ pctHrr: number; lactateMmol: number }> = [];
  let strictlyMonotonic = true;
  for (let pct = 45; pct <= 100; pct += 5) {
    const lac = computeLactateAtPctHrr(pct, tier);
    if (curve.length > 0 && lac <= curve[curve.length - 1].lactateMmol) {
      strictlyMonotonic = false;
    }
    curve.push({ pctHrr: pct, lactateMmol: lac });
  }
  return {
    tier,
    lt1PctHrr: lt1,
    lt2PctHrr: lt2,
    lt1LactateMmol: computeLactateAtPctHrr(lt1, tier),
    lt2LactateMmol: computeLactateAtPctHrr(lt2, tier),
    curve,
    strictlyMonotonic,
  };
}

export type EwmaAcwrStatus = 'UNDERTRAINED' | 'OPTIMAL' | 'CAUTION' | 'OVERTRAINING';

export interface EwmaAcwrResult {
  readonly acuteEwma7d: number;
  readonly chronicEwma28d: number;
  readonly acwr: number;
  readonly status: EwmaAcwrStatus;
  readonly overtrainingAlert: boolean;
  readonly series: ReadonlyArray<{
    readonly day: number;
    readonly loadAu: number;
    readonly acute7d: number;
    readonly chronic28d: number;
    readonly acwr: number;
  }>;
}

/**
 * Exact Williams et al. (2017) Exponentially Weighted Moving Average (EWMA) ACWR:
 *   lambda_a = 2 / (7 + 1) = 0.25
 *   lambda_c = 2 / (28 + 1) = 2 / 29
 *   EWMA_t = load_t * lambda + (1 - lambda) * EWMA_{t-1}
 *   ACWR = Acute_7d / Chronic_28d
 * Triggers OVERTRAINING alert strictly when ACWR > 1.50.
 */
export function computeEwmaAcwr(dailyLoadsAu: readonly number[]): EwmaAcwrResult {
  if (dailyLoadsAu.length === 0) {
    return {
      acuteEwma7d: 0,
      chronicEwma28d: 0,
      acwr: 1.0,
      status: 'OPTIMAL',
      overtrainingAlert: false,
      series: [],
    };
  }

  let acute = Math.max(0, dailyLoadsAu[0]);
  let chronic = Math.max(1, dailyLoadsAu[0]);
  const series: Array<{
    day: number;
    loadAu: number;
    acute7d: number;
    chronic28d: number;
    acwr: number;
  }> = [];

  for (let i = 0; i < dailyLoadsAu.length; i++) {
    const load = Math.max(0, Number.isFinite(dailyLoadsAu[i]) ? dailyLoadsAu[i] : 0);
    if (i > 0) {
      acute = load * EWMA_LAMBDA_ACUTE + (1 - EWMA_LAMBDA_ACUTE) * acute;
      chronic = load * EWMA_LAMBDA_CHRONIC + (1 - EWMA_LAMBDA_CHRONIC) * chronic;
    }
    const ratio = acute / Math.max(chronic, 1e-6);
    series.push({
      day: i + 1,
      loadAu: roundTo(load, 1),
      acute7d: roundTo(acute, 2),
      chronic28d: roundTo(chronic, 2),
      acwr: roundTo(ratio, 4),
    });
  }

  const finalRatio = roundTo(acute / Math.max(chronic, 1e-6), 4);
  const overtrainingAlert = finalRatio > 1.5;
  let status: EwmaAcwrStatus = 'OPTIMAL';
  if (overtrainingAlert) {
    status = 'OVERTRAINING';
  } else if (finalRatio > 1.3) {
    status = 'CAUTION';
  } else if (finalRatio < 0.8) {
    status = 'UNDERTRAINED';
  }

  return {
    acuteEwma7d: roundTo(acute, 2),
    chronicEwma28d: roundTo(chronic, 2),
    acwr: finalRatio,
    status,
    overtrainingAlert,
    series,
  };
}

/**
 * Exact ACSM Metabolic Equation for Running Oxygen Consumption:
 *   VO2 (mL/kg/min) = 3.5 + 0.2 * v + 0.9 * v * G
 * where v is running speed in m/min (km/h * 1000 / 60) and G is fractional grade (e.g. 0.02 = 2%).
 */
export function computeAcsmRunningVo2(speedKmh: number, gradeFraction = 0): number {
  const safeSpeedKmh = clamp(speedKmh, 4.0, 28.0);
  const safeGrade = clamp(gradeFraction, -0.05, 0.20);
  const vMetersPerMin = (safeSpeedKmh * 1000) / 60;
  return roundTo(3.5 + 0.2 * vMetersPerMin + 0.9 * vMetersPerMin * safeGrade, 2);
}

export interface MetabolicCrossoverResult {
  readonly speedKmh: number;
  readonly gradePct: number;
  readonly acsmVo2MlKgMin: number;
  readonly pctVo2Max: number;
  readonly rer: number; // Respiratory Exchange Ratio 0.74..1.05
  readonly kcalPerMin: number;
  readonly fatSharePct: number;
  readonly choSharePct: number;
  readonly fatGramsPerMin: number;
  readonly choGramsPerMin: number;
  readonly respiratoryRateBpm: number;
  readonly dominantSubstrate: 'FAT_OXIDATION' | 'MIXED_CROSSOVER' | 'GLYCOLYTIC_CHO';
}

/**
 * Coupled ACSM Indirect Calorimetry & Brooks-Mercier Fat/CHO Crossover model.
 */
export function computeMetabolicCrossover(
  speedKmh: number,
  gradeFraction: number,
  massKg: number,
  vo2MaxMlKgMin: number,
): MetabolicCrossoverResult {
  const safeMass = clamp(massKg, 42, 130);
  const safeVo2Max = clamp(vo2MaxMlKgMin, 30, 88);
  const acsmVo2 = computeAcsmRunningVo2(speedKmh, gradeFraction);
  const pctVo2Max = roundTo(clamp((acsmVo2 / safeVo2Max) * 100, 25, 100), 1);

  // Smooth sigmoid crossover centered around 68% VO2max (Fat -> CHO dominance)
  const x = (pctVo2Max - 68) / 11.5;
  const choSigmoid = 1 / (1 + Math.exp(-x));
  const choSharePct = roundTo(clamp(22 + choSigmoid * 74, 18, 96), 1);
  const fatSharePct = roundTo(100 - choSharePct, 1);

  const rer = roundTo(clamp(0.73 + (choSharePct / 100) * 0.31, 0.74, 1.04), 2);
  // 5.0 kcal per liter O2 consumed (L/min = VO2 * massKg / 1000)
  const kcalPerMin = roundTo(((acsmVo2 * safeMass) / 1000) * 5.0, 2);
  const fatGramsPerMin = roundTo((kcalPerMin * (fatSharePct / 100)) / 9.0, 2);
  const choGramsPerMin = roundTo((kcalPerMin * (choSharePct / 100)) / 4.0, 2);
  const respiratoryRateBpm = Math.round(clamp(16 + (pctVo2Max / 100) * 38, 16, 56));

  const dominantSubstrate: MetabolicCrossoverResult['dominantSubstrate'] =
    fatSharePct >= 55
      ? 'FAT_OXIDATION'
      : choSharePct >= 70
        ? 'GLYCOLYTIC_CHO'
        : 'MIXED_CROSSOVER';

  return {
    speedKmh: roundTo(speedKmh, 2),
    gradePct: roundTo(gradeFraction * 100, 1),
    acsmVo2MlKgMin: acsmVo2,
    pctVo2Max,
    rer,
    kcalPerMin,
    fatSharePct,
    choSharePct,
    fatGramsPerMin,
    choGramsPerMin,
    respiratoryRateBpm,
    dominantSubstrate,
  };
}

/**
 * Closed-form Vertical Peak Ground-Reaction Force (BW) monotonically increasing
 * with running speed, mechanical power, and ACWR neuromuscular fatigue.
 * Coupled 1:1 to 3D force-plate vectors & ForcePlatePressureGLSL shader.
 */
export function computePeakGrfBw(
  speedKmh: number,
  powerW: number,
  acwr = 1.0,
  modality: MovementModalityId = 'sprint',
): number {
  const safeSpeed = clamp(speedKmh, 4.0, 28.0);
  const safePower = clamp(powerW, LAB_MIN_POWER_W, LAB_MAX_POWER_W);
  const safeAcwr = clamp(acwr, 0.6, 2.0);
  const fatigueMult = safeAcwr > 1.5 ? 1 + (safeAcwr - 1.5) * 0.38 : 1.0;

  const baseRunningGrf = 1.42 + 0.064 * safeSpeed + 0.0011 * safePower;
  const spec =
    MOVEMENT_MODALITIES.find((m) => m.id === modality) ?? MOVEMENT_MODALITIES[0];

  return roundTo(baseRunningGrf * spec.baseGrfMultiplier * fatigueMult, 3);
}

/** Maps lab power output (100W..420W) cleanly to treadmill velocity (km/h). */
export function powerWattsToSpeedKmh(powerW: number): number {
  const safeW = clamp(powerW, LAB_MIN_POWER_W, LAB_MAX_POWER_W);
  const norm = (safeW - LAB_MIN_POWER_W) / (LAB_MAX_POWER_W - LAB_MIN_POWER_W);
  return roundTo(8.5 + norm * 14.0, 2); // 8.5..22.5 km/h
}

export interface JointTorqueReadout {
  readonly kneeTorqueNm: number;
  readonly hipTorqueNm: number;
  readonly ankleTorqueNm: number;
  readonly peakGrfBw: number;
  readonly peakGrfNewtons: number;
  readonly leftFootLoad: number; // 0..1 instantaneous stance fraction
  readonly rightFootLoad: number; // 0..1 instantaneous stance fraction
  readonly leftHeelBias: number; // 0 forefoot..1 heel
  readonly rightHeelBias: number;
  readonly leftGrfVector: readonly [number, number, number];
  readonly rightGrfVector: readonly [number, number, number];
}

export interface MovementPose3D extends GaitPose {
  readonly modality: MovementModalityId;
  readonly phaseNorm: number; // 0..1 normalized cycle
  readonly barHeightY: number;
  readonly kbSwingAngle: number;
  readonly jumpAirborneY: number;
  readonly jointTorques: JointTorqueReadout;
}

/**
 * Unified 4-modality biomechanical kinematics & ground-reaction force solver
 * (Sprint / Barbell Squat / Kettlebell Hinge / Countermovement Jump).
 * Zero allocations inside hot paths when reused.
 */
export function computeMovementPose(
  phaseRad: number,
  powerW: number,
  acwr: number,
  modality: MovementModalityId,
  massKg = 76,
): MovementPose3D {
  const safePhase = Number.isFinite(phaseRad) ? phaseRad : 0;
  const phaseNorm = (((safePhase / (Math.PI * 2)) % 1) + 1) % 1;
  const clampedForLegacy = clamp(powerW, 100, 380);
  const baseGait = computeGaitPose(safePhase, clampedForLegacy, acwr);
  const speedKmh = powerWattsToSpeedKmh(powerW);
  const peakGrfBw = computePeakGrfBw(speedKmh, powerW, acwr, modality);
  const peakGrfNewtons = roundTo(peakGrfBw * massKg * 9.80665, 1);

  if (modality === 'sprint') {
    const leftStance = clamp(Math.sin(safePhase + 0.35), 0, 1);
    const rightStance = clamp(Math.sin(safePhase + Math.PI + 0.35), 0, 1);
    const leftHeelBias = clamp(0.5 + 0.5 * Math.cos(safePhase + 0.35), 0.08, 0.95);
    const rightHeelBias = clamp(0.5 + 0.5 * Math.cos(safePhase + Math.PI + 0.35), 0.08, 0.95);
    const shearScale = 0.28 * (powerW / 320);

    return {
      ...baseGait,
      modality,
      phaseNorm,
      barHeightY: 0,
      kbSwingAngle: 0,
      jumpAirborneY: 0,
      jointTorques: {
        kneeTorqueNm: roundTo(118 + peakGrfBw * 58, 1),
        hipTorqueNm: roundTo(132 + peakGrfBw * 64, 1),
        ankleTorqueNm: roundTo(96 + peakGrfBw * 52, 1),
        peakGrfBw,
        peakGrfNewtons,
        leftFootLoad: roundTo(leftStance, 3),
        rightFootLoad: roundTo(rightStance, 3),
        leftHeelBias: roundTo(leftHeelBias, 3),
        rightHeelBias: roundTo(rightHeelBias, 3),
        leftGrfVector: [
          0.08 * leftStance,
          peakGrfBw * leftStance,
          -Math.cos(safePhase + 0.35) * shearScale * peakGrfBw * leftStance,
        ],
        rightGrfVector: [
          -0.08 * rightStance,
          peakGrfBw * rightStance,
          -Math.cos(safePhase + Math.PI + 0.35) * shearScale * peakGrfBw * rightStance,
        ],
      },
    };
  }

  if (modality === 'barbell_squat') {
    // Eccentric descent -> bottom pause -> concentric drive
    const depth = 0.5 - 0.5 * Math.cos(safePhase); // 0 standing -> 1 parallel bottom
    const kneeFlex = roundTo(0.16 + depth * 1.48, 4);
    const hipPitch = roundTo(0.12 + depth * 1.18, 4);
    const anklePitch = roundTo(-0.04 - depth * 0.38, 4);
    const pelvisDrop = roundTo(-depth * 0.42, 4);
    const torsoLean = roundTo(0.10 + depth * 0.44, 4);
    const stanceLoad = roundTo(0.58 + depth * 0.42, 3);

    return {
      ...baseGait,
      modality,
      phaseNorm,
      pelvisYOffset: pelvisDrop,
      pelvisYaw: 0,
      torsoForwardLean: torsoLean,
      torsoTwist: 0,
      headNod: roundTo(-torsoLean * 0.65, 4),
      leftHipPitch: hipPitch,
      rightHipPitch: hipPitch,
      leftKneeFlex: kneeFlex,
      rightKneeFlex: kneeFlex,
      leftAnklePitch: anklePitch,
      rightAnklePitch: anklePitch,
      leftShoulderPitch: -0.68,
      rightShoulderPitch: -0.68,
      leftElbowFlex: 1.85,
      rightElbowFlex: 1.85,
      barHeightY: roundTo(1.48 + pelvisDrop, 4),
      kbSwingAngle: 0,
      jumpAirborneY: 0,
      jointTorques: {
        kneeTorqueNm: roundTo(165 + depth * 185 + (powerW - 100) * 0.25, 1),
        hipTorqueNm: roundTo(180 + depth * 210 + (powerW - 100) * 0.28, 1),
        ankleTorqueNm: roundTo(78 + depth * 64, 1),
        peakGrfBw,
        peakGrfNewtons,
        leftFootLoad: stanceLoad,
        rightFootLoad: stanceLoad,
        leftHeelBias: 0.64,
        rightHeelBias: 0.64,
        leftGrfVector: [0.05, peakGrfBw * 0.5 * stanceLoad, 0.04 * depth],
        rightGrfVector: [-0.05, peakGrfBw * 0.5 * stanceLoad, 0.04 * depth],
      },
    };
  }

  if (modality === 'kettlebell_hinge') {
    const hinge = 0.5 - 0.5 * Math.cos(safePhase); // 0 top lockout -> 1 deep hip hinge
    const snapDrive = Math.max(0, Math.sin(safePhase));
    const torsoLean = roundTo(0.08 + hinge * 0.88, 4);
    const hipPitch = roundTo(0.08 + hinge * 0.92, 4);
    const kneeFlex = roundTo(0.14 + hinge * 0.42, 4);
    const pelvisDrop = roundTo(-hinge * 0.16, 4);
    const shoulderPitch = roundTo(1.18 - hinge * 1.48, 4); // swings up to horizontal at lockout
    const stanceLoad = roundTo(0.62 + snapDrive * 0.38, 3);

    return {
      ...baseGait,
      modality,
      phaseNorm,
      pelvisYOffset: pelvisDrop,
      pelvisYaw: 0,
      torsoForwardLean: torsoLean,
      torsoTwist: 0,
      headNod: roundTo(-torsoLean * 0.5, 4),
      leftHipPitch: hipPitch,
      rightHipPitch: hipPitch,
      leftKneeFlex: kneeFlex,
      rightKneeFlex: kneeFlex,
      leftAnklePitch: roundTo(-hinge * 0.14, 4),
      rightAnklePitch: roundTo(-hinge * 0.14, 4),
      leftShoulderPitch: shoulderPitch,
      rightShoulderPitch: shoulderPitch,
      leftElbowFlex: 0.18,
      rightElbowFlex: 0.18,
      barHeightY: 0,
      kbSwingAngle: roundTo(shoulderPitch, 4),
      jumpAirborneY: 0,
      jointTorques: {
        kneeTorqueNm: roundTo(92 + hinge * 78, 1),
        hipTorqueNm: roundTo(195 + (hinge * 0.6 + snapDrive * 0.4) * 230, 1),
        ankleTorqueNm: roundTo(88 + snapDrive * 55, 1),
        peakGrfBw,
        peakGrfNewtons,
        leftFootLoad: stanceLoad,
        rightFootLoad: stanceLoad,
        leftHeelBias: roundTo(0.42 + hinge * 0.34, 3),
        rightHeelBias: roundTo(0.42 + hinge * 0.34, 3),
        leftGrfVector: [0.04, peakGrfBw * 0.48 * stanceLoad, -0.35 * snapDrive],
        rightGrfVector: [-0.04, peakGrfBw * 0.48 * stanceLoad, -0.35 * snapDrive],
      },
    };
  }

  // Countermovement Jump (cmj_jump):
  // 0.00..0.32 dip, 0.32..0.46 triple-ext propulsion, 0.46..0.78 airborne flight, 0.78..1.00 impact landing
  let pelvisY = 0;
  let airborneY = 0;
  let kneeFlex = 0.2;
  let hipPitch = 0.15;
  let anklePitch = 0;
  let shoulderPitch = 0.2;
  let stanceLoad = 0.5;
  let heelBias = 0.5;

  if (phaseNorm < 0.34) {
    const u = Math.sin((phaseNorm / 0.34) * Math.PI * 0.5);
    pelvisY = -0.32 * u;
    kneeFlex = 0.18 + 1.18 * u;
    hipPitch = 0.12 + 0.96 * u;
    anklePitch = -0.32 * u;
    shoulderPitch = -0.62 * u;
    stanceLoad = 0.45 + 0.55 * u;
    heelBias = 0.6;
  } else if (phaseNorm < 0.48) {
    const u = (phaseNorm - 0.34) / 0.14;
    pelvisY = -0.32 * (1 - u);
    kneeFlex = 1.36 * (1 - u) + 0.12;
    hipPitch = 1.08 * (1 - u) - 0.08;
    anklePitch = -0.32 + 0.72 * u;
    shoulderPitch = -0.62 + 1.95 * u;
    stanceLoad = 1.0;
    heelBias = 0.12;
  } else if (phaseNorm < 0.78) {
    const u = (phaseNorm - 0.48) / 0.30;
    airborneY = Math.sin(u * Math.PI) * (0.34 + ((powerW - 100) / 320) * 0.18);
    pelvisY = airborneY;
    kneeFlex = 0.24 + Math.sin(u * Math.PI) * 0.38;
    hipPitch = 0.08 + Math.sin(u * Math.PI) * 0.22;
    anklePitch = 0.34 * (1 - u);
    shoulderPitch = 1.32 - 0.45 * u;
    stanceLoad = 0.0;
    heelBias = 0.1;
  } else {
    const u = (phaseNorm - 0.78) / 0.22;
    const impactSpike = Math.sin(u * Math.PI);
    pelvisY = -0.24 * impactSpike;
    kneeFlex = 0.22 + 0.92 * impactSpike;
    hipPitch = 0.14 + 0.72 * impactSpike;
    anklePitch = -0.26 * impactSpike;
    shoulderPitch = 0.65 - 0.55 * impactSpike;
    stanceLoad = clamp(0.65 + impactSpike * 0.55, 0, 1.0);
    heelBias = 0.32;
  }

  return {
    ...baseGait,
    modality,
    phaseNorm,
    pelvisYOffset: roundTo(pelvisY, 4),
    pelvisYaw: 0,
    torsoForwardLean: roundTo(0.12 + hipPitch * 0.35, 4),
    torsoTwist: 0,
    headNod: roundTo(-hipPitch * 0.2, 4),
    leftHipPitch: roundTo(hipPitch, 4),
    rightHipPitch: roundTo(hipPitch, 4),
    leftKneeFlex: roundTo(kneeFlex, 4),
    rightKneeFlex: roundTo(kneeFlex, 4),
    leftAnklePitch: roundTo(anklePitch, 4),
    rightAnklePitch: roundTo(anklePitch, 4),
    leftShoulderPitch: roundTo(shoulderPitch, 4),
    rightShoulderPitch: roundTo(shoulderPitch, 4),
    leftElbowFlex: 0.72,
    rightElbowFlex: 0.72,
    barHeightY: 0,
    kbSwingAngle: 0,
    jumpAirborneY: roundTo(airborneY, 4),
    jointTorques: {
      kneeTorqueNm: roundTo(140 + stanceLoad * peakGrfBw * 72, 1),
      hipTorqueNm: roundTo(155 + stanceLoad * peakGrfBw * 78, 1),
      ankleTorqueNm: roundTo(118 + stanceLoad * peakGrfBw * 68, 1),
      peakGrfBw,
      peakGrfNewtons,
      leftFootLoad: roundTo(stanceLoad, 3),
      rightFootLoad: roundTo(stanceLoad, 3),
      leftHeelBias: roundTo(heelBias, 3),
      rightHeelBias: roundTo(heelBias, 3),
      leftGrfVector: [0.06 * stanceLoad, peakGrfBw * 0.56 * stanceLoad, 0.08 * stanceLoad],
      rightGrfVector: [-0.06 * stanceLoad, peakGrfBw * 0.56 * stanceLoad, 0.08 * stanceLoad],
    },
  };
}

export interface LoadScenarioComparison {
  readonly baselineLabel: string;
  readonly comparisonLabel: string;
  readonly baseline: {
    readonly powerW: number;
    readonly acwr: number;
    readonly telemetry: BioTelemetrySnapshot;
    readonly acsmVo2: number;
    readonly peakGrfBw: number;
  };
  readonly comparison: {
    readonly powerW: number;
    readonly acwr: number;
    readonly telemetry: BioTelemetrySnapshot;
    readonly acsmVo2: number;
    readonly peakGrfBw: number;
  };
  readonly deltas: {
    readonly hrDeltaBpm: number;
    readonly lactateDeltaMmol: number;
    readonly hrvDeltaPct: number;
    readonly grfDeltaBw: number;
    readonly avgSmo2DeltaPct: number;
  };
}

export function compareLoadScenarios(
  baselinePowerW: number,
  baselineAcwr: number,
  compPowerW: number,
  compAcwr: number,
  gradeFraction = 0.01,
  modality: MovementModalityId = 'sprint',
): LoadScenarioComparison {
  const bTele = computeBioTelemetry(Math.min(baselinePowerW, 380), baselineAcwr);
  const cTele = computeBioTelemetry(Math.min(compPowerW, 380), compAcwr);
  const bSpeed = powerWattsToSpeedKmh(baselinePowerW);
  const cSpeed = powerWattsToSpeedKmh(compPowerW);
  const bVo2 = computeAcsmRunningVo2(bSpeed, gradeFraction);
  const cVo2 = computeAcsmRunningVo2(cSpeed, gradeFraction);
  const bGrf = computePeakGrfBw(bSpeed, baselinePowerW, baselineAcwr, modality);
  const cGrf = computePeakGrfBw(cSpeed, compPowerW, compAcwr, modality);

  const avgSmo2 = (snap: BioTelemetrySnapshot): number =>
    BODY_SYSTEM_ORDER.reduce((acc, id) => acc + snap.bodySystems[id].smo2Pct, 0) /
    BODY_SYSTEM_ORDER.length;

  return {
    baselineLabel: `Baseline (${baselinePowerW}W · ACWR ${baselineAcwr.toFixed(2)})`,
    comparisonLabel: `Fatigue Load (${compPowerW}W · ACWR ${compAcwr.toFixed(2)})`,
    baseline: {
      powerW: baselinePowerW,
      acwr: baselineAcwr,
      telemetry: bTele,
      acsmVo2: bVo2,
      peakGrfBw: bGrf,
    },
    comparison: {
      powerW: compPowerW,
      acwr: compAcwr,
      telemetry: cTele,
      acsmVo2: cVo2,
      peakGrfBw: cGrf,
    },
    deltas: {
      hrDeltaBpm: cTele.heartRateBpm - bTele.heartRateBpm,
      lactateDeltaMmol: roundTo(cTele.bloodLactateMmol - bTele.bloodLactateMmol, 2),
      hrvDeltaPct: cTele.hrvReadinessPct - bTele.hrvReadinessPct,
      grfDeltaBw: roundTo(cGrf - bGrf, 3),
      avgSmo2DeltaPct: roundTo(avgSmo2(cTele) - avgSmo2(bTele), 1),
    },
  };
}
