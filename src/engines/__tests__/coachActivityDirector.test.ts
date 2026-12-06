import { describe, expect, it } from 'vitest';
import {
  COACH_PHASE_ORDER,
  COACH_PHASE_SPECS,
  createCoachDirectorState,
  evaluateCoachChoreography,
  getCoachPhaseSpec,
  getNextCoachPhaseId,
  selectCoachPhase,
  stepCoachDirector,
  toggleCoachAutoCycle,
} from '../coachActivityDirector';

describe('Wave 18 — Performance Lab Coach Activity Director', () => {
  it('defines all 4 distinct bilingual choreography phases in strict sequence', () => {
    expect(COACH_PHASE_ORDER).toEqual([
      'warmup_scan',
      'peak_sprint',
      'power_lift',
      'cool_recovery',
    ]);
    expect(COACH_PHASE_SPECS.warmup_scan.labelEn).toBe('Warmup Scan');
    expect(COACH_PHASE_SPECS.warmup_scan.labelVi).toBe('Khởi Động & Quét Khớp');
    expect(COACH_PHASE_SPECS.peak_sprint.labelEn).toBe('Peak Sprint');
    expect(COACH_PHASE_SPECS.peak_sprint.labelVi).toBe('Tăng Tốc VO2 Max');
    expect(COACH_PHASE_SPECS.power_lift.labelEn).toBe('Power Lift');
    expect(COACH_PHASE_SPECS.power_lift.labelVi).toBe('Đo Lực Đạp Sàn');
    expect(COACH_PHASE_SPECS.cool_recovery.labelEn).toBe('Cool Recovery');
    expect(COACH_PHASE_SPECS.cool_recovery.labelVi).toBe('Hồi Phục Nhịp Tim');
  });

  it('wraps getNextCoachPhaseId cleanly across all 4 phases', () => {
    expect(getNextCoachPhaseId('warmup_scan')).toBe('peak_sprint');
    expect(getNextCoachPhaseId('peak_sprint')).toBe('power_lift');
    expect(getNextCoachPhaseId('power_lift')).toBe('cool_recovery');
    expect(getNextCoachPhaseId('cool_recovery')).toBe('warmup_scan');
  });

  it('auto-cycles through all 4 phases and increments cycleCount on full revolution', () => {
    let state = createCoachDirectorState('warmup_scan', true);
    expect(state.phaseId).toBe('warmup_scan');
    expect(state.autoCycle).toBe(true);
    expect(state.cycleCount).toBe(0);

    const stepDuration = (sec: number) => {
      const steps = Math.ceil(sec / 0.2);
      for (let i = 0; i < steps; i++) {
        state = stepCoachDirector(state, 0.2);
      }
    };

    stepDuration(COACH_PHASE_SPECS.warmup_scan.durationSec + 0.1);
    expect(state.phaseId).toBe('peak_sprint');

    stepDuration(COACH_PHASE_SPECS.peak_sprint.durationSec + 0.1);
    expect(state.phaseId).toBe('power_lift');

    stepDuration(COACH_PHASE_SPECS.power_lift.durationSec + 0.1);
    expect(state.phaseId).toBe('cool_recovery');

    stepDuration(COACH_PHASE_SPECS.cool_recovery.durationSec + 0.1);
    expect(state.phaseId).toBe('warmup_scan');
    expect(state.cycleCount).toBe(1);
  });

  it('selects a phase manually, pauses auto-cycle by default, and toggles auto-cycle cleanly', () => {
    let state = createCoachDirectorState('warmup_scan', true);
    state = selectCoachPhase(state, 'power_lift');
    expect(state.phaseId).toBe('power_lift');
    expect(state.autoCycle).toBe(false);
    expect(state.phaseElapsedSec).toBe(0);

    // Stepping while autoCycle is false stays pinned to power_lift
    for (let i = 0; i < 60; i++) {
      state = stepCoachDirector(state, 0.25);
    }
    expect(state.phaseId).toBe('power_lift');

    state = toggleCoachAutoCycle(state);
    expect(state.autoCycle).toBe(true);
    state = toggleCoachAutoCycle(state);
    expect(state.autoCycle).toBe(false);
  });

  it('clamps non-finite or negative delta times safely', () => {
    const base = createCoachDirectorState('peak_sprint', true);
    expect(stepCoachDirector(base, -1)).toBe(base);
    expect(stepCoachDirector(base, Number.NaN)).toBe(base);
    const advanced = stepCoachDirector(base, 10);
    expect(advanced.phaseElapsedSec).toBeCloseTo(0.25, 4);
  });

  it('produces distinct kinematic choreography signatures for every phase', () => {
    const warmup = evaluateCoachChoreography(
      createCoachDirectorState('warmup_scan', true),
      1.5,
      0.5,
    );
    const sprint = evaluateCoachChoreography(
      createCoachDirectorState('peak_sprint', false),
      1.5,
      0.9,
    );
    const lift = evaluateCoachChoreography(
      createCoachDirectorState('power_lift', false),
      1.5,
      0.75,
    );
    const recovery = evaluateCoachChoreography(
      createCoachDirectorState('cool_recovery', false),
      1.5,
      0.2,
    );

    // Peak sprint raises coach right arm high & drives fastest pacing + arc intensity
    expect(sprint.rightArmPitch).toBeGreaterThan(warmup.rightArmPitch + 0.8);
    expect(sprint.pacingSpeed).toBeGreaterThan(warmup.pacingSpeed * 2.5);
    expect(sprint.arcIntensity).toBeGreaterThan(recovery.arcIntensity * 2.0);
    expect(sprint.accentHex).toBe('#22d3ee');

    // Power lift expands amber force-plate rings widest & shifts coach head toward console
    expect(lift.ringExpandScale).toBeGreaterThan(warmup.ringExpandScale);
    expect(lift.accentHex).toBe('#f59e0b');
    expect(lift.headYaw).toBeLessThan(warmup.headYaw);
    expect(getCoachPhaseSpec('power_lift').recommendedModality).toBe('barbell_squat');

    // Warmup & Cool Recovery activate floor calibration/recovery scan sweeps
    expect(warmup.spec.scanSweepActive).toBe(true);
    expect(recovery.spec.scanSweepActive).toBe(true);
    expect(sprint.spec.scanSweepActive).toBe(false);
    expect(recovery.accentHex).toBe('#34d399');
  });
});
