/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import {
  MOVEMENT_MODALITIES,
  compareLoadScenarios,
  computeAcsmRunningVo2,
  computeEwmaAcwr,
  computeKarvonenTargetHr,
  computeMetabolicCrossover,
  computeMovementPose,
  computePeakGrfBw,
  evaluateLactateThresholdProfile,
  powerWattsToSpeedKmh,
  type MovementModalityId,
} from '../sportsScienceEngine';
import {
  evaluateBiomechanicsTwin,
  evaluateOptimisticSessionLock,
  resolveApiMode,
} from '../apiClient';
import { computeLactateAtPctHrr, type AthleteTier } from '../readinessEngine';
import {
  createForcePlatePressureMaterial,
  createSubsurfaceDermalMaterial,
} from '../../graphics/bioLabShaders';
import {
  createCausticWaterMaterial,
  createVolumetricFieldMaterial,
} from '../../graphics/glslShaderLibrary';

interface GoldenVectorsSchema {
  schemaVersion: string;
  system: string;
  tolerance: number;
  karvonenHrr: Array<{
    id: string;
    restingHr: number;
    maxHr: number;
    intensity: number;
    expectedTargetHr: number;
  }>;
  lactateThresholds: Array<{
    id: string;
    tier: AthleteTier;
    expectedLt1PctHrr: number;
    expectedLt2PctHrr: number;
    expectedLt1Mmol: number;
    expectedLt2Mmol: number;
    samplePct50: number;
    samplePct95: number;
  }>;
  ewmaAcwr: Array<{
    id: string;
    dailyLoadsAu: number[];
    expectedAcute7d: number;
    expectedChronic28d: number;
    expectedAcwr: number;
    expectedStatus: string;
    expectedOvertrainingAlert: boolean;
  }>;
  acsmVo2AndGrf: Array<{
    id: string;
    speedKmh: number;
    gradeFraction: number;
    powerW: number;
    acwr: number;
    modality: MovementModalityId;
    expectedVo2MlKgMin: number;
    expectedPeakGrfBw: number;
  }>;
}

const GOLDEN_MODULES = import.meta.glob<string>('../../../tests/golden_vectors.json', {
  query: '?raw',
  eager: true,
  import: 'default',
});
const GOLDEN: GoldenVectorsSchema = JSON.parse(Object.values(GOLDEN_MODULES)[0] ?? '{}');

describe('Vanguard v6.0 — Shared tests/golden_vectors.json Cross-Language Parity', () => {
  it('loads valid golden_vectors.json schema for vanguard-fitness', () => {
    expect(GOLDEN.system).toBe('vanguard-fitness');
    expect(GOLDEN.karvonenHrr.length).toBeGreaterThanOrEqual(4);
    expect(GOLDEN.lactateThresholds.length).toBe(3);
    expect(GOLDEN.ewmaAcwr.length).toBeGreaterThanOrEqual(5);
    expect(GOLDEN.acsmVo2AndGrf.length).toBeGreaterThanOrEqual(5);
  });

  it.each(GOLDEN.karvonenHrr)(
    'verifies Karvonen HRR closed-form equation [$id]',
    (vec) => {
      const actual = computeKarvonenTargetHr(vec.restingHr, vec.maxHr, vec.intensity);
      expect(Math.abs(actual - vec.expectedTargetHr)).toBeLessThanOrEqual(GOLDEN.tolerance);
    },
  );

  it.each(GOLDEN.lactateThresholds)(
    'verifies monotonic exponential Blood Lactate crossing LT1 < LT2 [$id]',
    (vec) => {
      const profile = evaluateLactateThresholdProfile(vec.tier);
      expect(profile.strictlyMonotonic).toBe(true);
      expect(profile.lt1PctHrr).toBe(vec.expectedLt1PctHrr);
      expect(profile.lt2PctHrr).toBe(vec.expectedLt2PctHrr);
      expect(profile.lt1PctHrr).toBeLessThan(profile.lt2PctHrr);
      expect(profile.lt1LactateMmol).toBeCloseTo(vec.expectedLt1Mmol, 2);
      expect(profile.lt2LactateMmol).toBeCloseTo(vec.expectedLt2Mmol, 2);
      expect(computeLactateAtPctHrr(50, vec.tier)).toBeCloseTo(vec.samplePct50, 2);
      expect(computeLactateAtPctHrr(95, vec.tier)).toBeCloseTo(vec.samplePct95, 2);
    },
  );

  it.each(GOLDEN.ewmaAcwr)(
    'verifies Williams EWMA ACWR (7d/28d) & >1.50 OVERTRAINING gate [$id]',
    (vec) => {
      const res = computeEwmaAcwr(vec.dailyLoadsAu);
      expect(Math.abs(res.acuteEwma7d - vec.expectedAcute7d)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(res.chronicEwma28d - vec.expectedChronic28d)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(res.acwr - vec.expectedAcwr)).toBeLessThanOrEqual(GOLDEN.tolerance);
      expect(res.status).toBe(vec.expectedStatus);
      expect(res.overtrainingAlert).toBe(vec.expectedOvertrainingAlert);
      expect(res.overtrainingAlert).toBe(res.acwr > 1.5);
    },
  );

  it.each(GOLDEN.acsmVo2AndGrf)(
    'verifies ACSM running VO2 & vertical peak GRF (BW) [$id]',
    (vec) => {
      const vo2 = computeAcsmRunningVo2(vec.speedKmh, vec.gradeFraction);
      const grf = computePeakGrfBw(vec.speedKmh, vec.powerW, vec.acwr, vec.modality);
      expect(Math.abs(vo2 - vec.expectedVo2MlKgMin)).toBeLessThanOrEqual(0.02);
      expect(Math.abs(grf - vec.expectedPeakGrfBw)).toBeLessThanOrEqual(0.002);
    },
  );

  it('enforces strict VO2 and peak GRF monotonicity as running velocity & power climb', () => {
    const speeds = [8.5, 11.5, 14.5, 18.0, 21.5];
    const powers = [100, 180, 260, 340, 420];
    let prevVo2 = 0;
    let prevGrf = 0;
    for (let i = 0; i < speeds.length; i++) {
      const vo2 = computeAcsmRunningVo2(speeds[i], 0.01);
      const grf = computePeakGrfBw(speeds[i], powers[i], 1.0, 'sprint');
      expect(vo2).toBeGreaterThan(prevVo2);
      expect(grf).toBeGreaterThan(prevGrf);
      prevVo2 = vo2;
      prevGrf = grf;
    }
  });

  it('shifts ACSM Fat/CHO crossover cleanly from fat oxidation to glycolytic CHO at high intensity', () => {
    const easy = computeMetabolicCrossover(9.0, 0.0, 76, 62);
    const hard = computeMetabolicCrossover(18.5, 0.02, 76, 62);
    expect(easy.fatSharePct + easy.choSharePct).toBeCloseTo(100, 1);
    expect(hard.fatSharePct + hard.choSharePct).toBeCloseTo(100, 1);
    expect(hard.choSharePct).toBeGreaterThan(easy.choSharePct + 25);
    expect(hard.kcalPerMin).toBeGreaterThan(easy.kcalPerMin);
    expect(hard.respiratoryRateBpm).toBeGreaterThan(easy.respiratoryRateBpm);
  });

  it('solves all 4 biomechanical movement modalities with bounded joint torques & 3D GRF vectors', () => {
    expect(MOVEMENT_MODALITIES.map((m) => m.id)).toEqual([
      'sprint',
      'barbell_squat',
      'kettlebell_hinge',
      'cmj_jump',
    ]);
    for (const mod of MOVEMENT_MODALITIES) {
      const pose = computeMovementPose(Math.PI * 0.65, 280, 1.05, mod.id, 76);
      expect(pose.modality).toBe(mod.id);
      expect(pose.jointTorques.peakGrfBw).toBeGreaterThan(1.5);
      expect(pose.jointTorques.peakGrfNewtons).toBeGreaterThan(1000);
      expect(pose.jointTorques.kneeTorqueNm).toBeGreaterThan(50);
      expect(pose.jointTorques.hipTorqueNm).toBeGreaterThan(50);
      expect(pose.jointTorques.leftGrfVector).toHaveLength(3);
      expect(pose.jointTorques.rightGrfVector).toHaveLength(3);
    }
  });

  it('produces airborne vertical elevation during Countermovement Jump flight phase', () => {
    const flightPose = computeMovementPose(0.62 * Math.PI * 2, 320, 1.0, 'cmj_jump', 76);
    expect(flightPose.jumpAirborneY).toBeGreaterThan(0.2);
    expect(flightPose.jointTorques.leftFootLoad).toBe(0);
    expect(flightPose.jointTorques.rightFootLoad).toBe(0);
  });

  it('computes A/B fatigue load comparator deltas cleanly between baseline and ACWR 1.65 overload', () => {
    const comp = compareLoadScenarios(220, 1.02, 360, 1.65, 0.01, 'sprint');
    expect(comp.deltas.hrDeltaBpm).toBeGreaterThan(15);
    expect(comp.deltas.lactateDeltaMmol).toBeGreaterThan(2.5);
    expect(comp.deltas.hrvDeltaPct).toBeLessThan(-40);
    expect(comp.deltas.grfDeltaBw).toBeGreaterThan(0.4);
    expect(comp.deltas.avgSmo2DeltaPct).toBeLessThan(-10);
  });

  it('defaults apiClient to deterministic-twin with zero failed HTTP calls and exact 409 lock semantics', async () => {
    expect(resolveApiMode()).toBe('deterministic-twin');
    const evalRes = await evaluateBiomechanicsTwin({
      restingHr: 52,
      maxHr: 188,
      intensityFraction: 0.65,
      speedKmh: 12.0,
      gradeFraction: 0.02,
      powerW: 240,
      dailyLoadsAu: Array(28).fill(400),
      modality: 'sprint',
    });
    expect(evalRes.mode).toBe('deterministic-twin');
    expect(evalRes.karvonenTargetHr).toBeCloseTo(140.4, 2);
    expect(evalRes.acsmVo2MlKgMin).toBeCloseTo(47.1, 2);
    expect(evalRes.ewmaAcwr).toBeCloseTo(1.0, 3);
    expect(evalRes.ewmaOvertrainingAlert).toBe(false);

    const okLock = evaluateOptimisticSessionLock({
      classId: 'mon-0630-hiit',
      capacity: 14,
      enrolled: 12,
      allowWaitlist: false,
      alreadyBooked: false,
      idempotencyKey: 'key-ok-1',
    });
    expect(okLock.status).toBe(201);

    const conflictLock = evaluateOptimisticSessionLock({
      classId: 'mon-0630-hiit',
      capacity: 14,
      enrolled: 14,
      allowWaitlist: false,
      alreadyBooked: false,
      idempotencyKey: 'key-409-1',
    });
    expect(conflictLock.status).toBe(409);

    const dupLock = evaluateOptimisticSessionLock({
      classId: 'mon-0630-hiit',
      capacity: 14,
      enrolled: 10,
      allowWaitlist: true,
      alreadyBooked: true,
      idempotencyKey: 'key-dup-1',
    });
    expect(dupLock.status).toBe(409);
  });

  it('maps lab power 100W..420W monotonically to running speed 8.5..22.5 km/h', () => {
    expect(powerWattsToSpeedKmh(100)).toBe(8.5);
    expect(powerWattsToSpeedKmh(420)).toBe(22.5);
    expect(powerWattsToSpeedKmh(260)).toBeGreaterThan(14.0);
  });

  it('registers all 4 custom WebGL2 GLSL shader tags with tonemapping & colorspace includes', () => {
    const mats = [
      createSubsurfaceDermalMaterial(),
      createForcePlatePressureMaterial(),
      createVolumetricFieldMaterial({ mode: 'fresnel-barrier' }),
      createCausticWaterMaterial(),
    ];
    const tags = new Set(mats.map((m) => String(m.userData.tvtCustomShader)));
    expect(tags.size).toBe(4);
    for (const m of mats) {
      expect(m.fragmentShader).toContain('#include <tonemapping_fragment>');
      expect(m.fragmentShader).toContain('#include <colorspace_fragment>');
      m.dispose();
    }
  });
});
