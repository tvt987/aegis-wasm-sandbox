import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  HYPERVISOR_ACTIVITY_PHASES,
  HYPERVISOR_ACTIVITY_PHASE_ORDER,
  advanceActivityDirector,
  clampDirectorDt,
  createInitialDirectorState,
  evaluateHypervisorChoreography,
  getActivityPhaseSpec,
  getNextActivityPhase,
  selectActivityPhase,
  toggleAutoCycle,
} from './hypervisorActivityDirector';

const WEB_ROOT = path.resolve(__dirname, '../..');

describe('Wave 21C Hypervisor Autonomous Robotics Activity Director', () => {
  it('defines all 4 ordered choreography phases with valid linked scenarios and bilingual readouts', () => {
    expect(HYPERVISOR_ACTIVITY_PHASE_ORDER).toEqual([
      'cold-start',
      'rogue-intercept',
      'fuel-throttle',
      'zero-escape',
    ]);

    for (let i = 0; i < HYPERVISOR_ACTIVITY_PHASE_ORDER.length; i++) {
      const id = HYPERVISOR_ACTIVITY_PHASE_ORDER[i];
      const spec = getActivityPhaseSpec(id);
      expect(spec.index).toBe(i);
      expect(spec.durationSec).toBeGreaterThan(2);
      expect(spec.readoutEn.length).toBeGreaterThan(8);
      expect(spec.readoutVi.length).toBeGreaterThan(8);
    }
  });

  it('cycles deterministically through all 4 phases and wraps around cleanly', () => {
    expect(getNextActivityPhase('cold-start')).toBe('rogue-intercept');
    expect(getNextActivityPhase('rogue-intercept')).toBe('fuel-throttle');
    expect(getNextActivityPhase('fuel-throttle')).toBe('zero-escape');
    expect(getNextActivityPhase('zero-escape')).toBe('cold-start');
  });

  it('clamps invalid, negative, and spike delta-times safely to [0, 0.05]', () => {
    expect(clampDirectorDt(Number.NaN)).toBe(0);
    expect(clampDirectorDt(-0.2)).toBe(0);
    expect(clampDirectorDt(0)).toBe(0);
    expect(clampDirectorDt(0.016)).toBeCloseTo(0.016, 5);
    expect(clampDirectorDt(1.5)).toBe(0.05);
  });

  it('advances phases automatically when autoCycle is enabled and stays pinned when disabled', () => {
    let state = createInitialDirectorState('cold-start', true);
    const phaseDuration = HYPERVISOR_ACTIVITY_PHASES['cold-start'].durationSec;
    const steps = Math.ceil(phaseDuration / 0.05) + 1;

    for (let i = 0; i < steps; i++) {
      state = advanceActivityDirector(state, 0.05);
    }
    expect(state.activePhase).toBe('rogue-intercept');
    expect(state.transitionCount).toBe(1);

    // Selecting a phase manually disables autoCycle and resets phaseElapsedSec
    state = selectActivityPhase(state, 'fuel-throttle');
    expect(state.activePhase).toBe('fuel-throttle');
    expect(state.autoCycle).toBe(false);
    expect(state.phaseElapsedSec).toBe(0);
    expect(state.transitionCount).toBe(2);

    // Advancing longer than duration while autoCycle is off keeps activePhase locked
    const throttleSteps =
      Math.ceil(HYPERVISOR_ACTIVITY_PHASES['fuel-throttle'].durationSec / 0.05) + 5;
    for (let i = 0; i < throttleSteps; i++) {
      state = advanceActivityDirector(state, 0.05);
    }
    expect(state.activePhase).toBe('fuel-throttle');

    // Re-enabling autoCycle immediately allows wrapping on the next step
    state = toggleAutoCycle(state, true);
    expect(state.autoCycle).toBe(true);
    state = advanceActivityDirector(state, 0.05);
    expect(state.activePhase).toBe('zero-escape');
  });

  it('drives distinct non-human robotics choreography across all 4 phases', () => {
    const cold = evaluateHypervisorChoreography('cold-start', 2.0, 2.0);
    const intercept = evaluateHypervisorChoreography('rogue-intercept', 2.5, 10.5);
    const throttle = evaluateHypervisorChoreography('fuel-throttle', 3.5, 20.0);
    const zeroEscape = evaluateHypervisorChoreography('zero-escape', 3.5, 30.0);

    // Phase 1: Interceptor Drone patrols along golden central WIT bus rail; trap cage stowed & shutter open
    expect(cold.coldStartBeamIntensity).toBeGreaterThan(0.8);
    expect(Math.abs(cold.interceptorPos.x)).toBeLessThan(0.2);
    expect(cold.trapCageDeploy).toBe(0);
    expect(cold.tetherBeamOpacity).toBe(0);
    expect(cold.blastShutterClosure).toBeLessThan(0.15);
    expect(cold.scannerScanFanOpacity).toBeGreaterThan(0.25);

    // Phase 2: Interceptor Drone snaps Electromagnetic Trap Cage over T08, fires Emerald Tether Beam,
    // Mechanical PROT_NONE Blast-Shutter slams shut, and WASI Scanner Arm locks onto T08
    expect(intercept.trapCageDeploy).toBeCloseTo(1.0, 4);
    expect(intercept.trapCageOpacity).toBeGreaterThan(0.2);
    expect(intercept.tetherBeamOpacity).toBeGreaterThan(0.8);
    expect(intercept.consoleLinkOpacity).toBeGreaterThan(0.8);
    expect(intercept.blastShutterClosure).toBeCloseTo(1.0, 4);
    expect(intercept.blastShutterAlertMix).toBeGreaterThan(0.8);
    expect(intercept.anomalyThreatIntensity).toBe(1.0);
    expect(intercept.scannerTargetPos.z).toBeGreaterThan(4.5);

    // Phase 3: T08 Trap Cage stays locked with emerald tether beam while Amber Fuel Clamp chokes T07
    // and Scanner Arm locks onto T07
    expect(throttle.trapCageDeploy).toBe(1.0);
    expect(throttle.tetherBeamOpacity).toBeGreaterThan(0.75);
    expect(throttle.fuelClampTightness).toBeGreaterThan(0.9);
    expect(throttle.fuelClampGlow).toBeGreaterThan(0.9);
    expect(throttle.consoleFuelLevel).toBeLessThan(0.2);
    expect(throttle.anomalyThreatIntensity).toBeLessThan(0.3);
    expect(throttle.scannerTargetPos.z).toBeCloseTo(1.85, 2);

    // Phase 4: Zero-Escape Emerald Crown rises, trap cage & blast-shutter retract cleanly, threat zeroed
    expect(zeroEscape.zeroEscapeCrownGlow).toBeGreaterThan(0.65);
    expect(zeroEscape.quarantineRingEmeraldMix).toBe(1.0);
    expect(zeroEscape.trapCageDeploy).toBe(0);
    expect(zeroEscape.blastShutterClosure).toBeLessThan(0.15);
    expect(zeroEscape.anomalyThreatIntensity).toBe(0);
    expect(zeroEscape.consoleFuelLevel).toBeGreaterThan(0.9);
  });

  it('enforces Wave 21C non-human robotics invariants: zero cartoon human geometry, zero PointLights, zero UI emojis', () => {
    const actorsSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/graphics/livingHypervisorActors.ts'),
      'utf-8',
    );
    const tourSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/engines/wasmGuidedTour.ts'),
      'utf-8',
    );
    const stageSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/components/HypervisorStage.tsx'),
      'utf-8',
    );
    const translationsSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/i18n/translations.ts'),
      'utf-8',
    );

    // Zero PointLights anywhere in Living World robotics builder
    expect(actorsSrc).not.toMatch(/\bPointLight\b/);

    // Zero cartoon human figure meshes or Runtime Systems Engineer labels
    expect(actorsSrc).not.toMatch(/\b(skinMat|hairMat|hairCrown|scleraMat|smileArc|operatorRoot)\b/);
    expect(tourSrc).not.toMatch(/engineer-desk|Runtime Systems Engineer|Runtime Engineer|Kỹ Sư Runtime/i);

    // Authentic Wave 21C robotics assemblies present
    expect(actorsSrc).toContain('autonomous-magnetic-containment-interceptor-drone');
    expect(actorsSrc).toContain('wasi-capability-gate-scanner-arm');
    expect(actorsSrc).toContain('t08-electromagnetic-trap-cage');
    expect(actorsSrc).toContain('t08-prot-none-blast-shutter');

    // Zero Unicode emojis or dingbats across Living World files
    const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    expect(emojiPattern.test(actorsSrc)).toBe(false);
    expect(emojiPattern.test(tourSrc)).toBe(false);
    expect(emojiPattern.test(stageSrc)).toBe(false);
    expect(emojiPattern.test(translationsSrc)).toBe(false);
  });
});
