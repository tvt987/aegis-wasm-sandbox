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

describe('Wave 18 Hypervisor Living World Activity Director', () => {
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
    const throttleSteps = Math.ceil(HYPERVISOR_ACTIVITY_PHASES['fuel-throttle'].durationSec / 0.05) + 5;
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

  it('drives distinct actor poses across all 4 Living World phases', () => {
    const cold = evaluateHypervisorChoreography('cold-start', 2.0, 2.0);
    const intercept = evaluateHypervisorChoreography('rogue-intercept', 2.5, 10.5);
    const throttle = evaluateHypervisorChoreography('fuel-throttle', 3.5, 20.0);
    const zeroEscape = evaluateHypervisorChoreography('zero-escape', 3.5, 30.0);

    // Phase 1: Strong cyan cold-start launch beams; rogue drone still near T08 boundary
    expect(cold.coldStartBeamIntensity).toBeGreaterThan(0.8);
    expect(cold.dronePos.x).toBeGreaterThan(1.1);
    expect(cold.breachBeamOpacity).toBe(0);

    // Phase 2: Rogue drone slammed inside Emerald Containment Cube + high containment glow
    expect(intercept.dronePos.x).toBeLessThan(0.8);
    expect(intercept.cageOpacity).toBeGreaterThan(cold.cageOpacity);
    expect(intercept.consoleTetherOpacity).toBeGreaterThan(0.8);
    expect(intercept.breachBeamOpacity).toBeGreaterThan(0.7);
    expect(intercept.operatorLeftArmPitch).toBeLessThan(-0.7);

    // Phase 3: Amber fuel clamp contracts tightly & chokes drone thrusters down
    expect(throttle.fuelClampTightness).toBeGreaterThan(0.9);
    expect(throttle.fuelClampGlow).toBeGreaterThan(0.9);
    expect(throttle.consoleFuelLevel).toBeLessThan(0.2);
    expect(throttle.droneThrusterGlow).toBeLessThan(0.15);

    // Phase 4: Zero-Escape Emerald Crown rises to full brilliance & drone threat neutralized
    expect(zeroEscape.zeroEscapeCrownGlow).toBeGreaterThan(0.65);
    expect(zeroEscape.quarantineRingEmeraldMix).toBe(1.0);
    expect(zeroEscape.droneThreatIntensity).toBeLessThan(0.1);
    expect(zeroEscape.consoleFuelLevel).toBeGreaterThan(0.9);
  });

  it('enforces Wave 18 architectural craft invariants: zero PointLights, back-tilted hair, zero UI emojis', () => {
    const actorsSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/graphics/livingHypervisorActors.ts'),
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

    // Zero PointLights anywhere in Living World actor builder
    expect(actorsSrc).not.toMatch(/\bPointLight\b/);
    // Hair cap tilted backward with thetaLength <= 0.5 * PI
    expect(actorsSrc).toContain('Math.PI * 0.45');
    expect(actorsSrc).toContain('hairCrown.rotation.x = -0.58');
    // Zero Unicode emojis or dingbats across Living World files
    const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    expect(emojiPattern.test(actorsSrc)).toBe(false);
    expect(emojiPattern.test(stageSrc)).toBe(false);
    expect(emojiPattern.test(translationsSrc)).toBe(false);
  });
});
