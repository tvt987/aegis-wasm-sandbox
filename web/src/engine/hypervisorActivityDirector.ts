export type HypervisorActivityPhaseId =
  | 'cold-start'
  | 'rogue-intercept'
  | 'fuel-throttle'
  | 'zero-escape';

export type HypervisorActivityTone = 'cobalt' | 'crimson' | 'amber' | 'emerald';

export type HypervisorScenarioSync = 'normal' | 'rogue-loop' | 'oob-escape';

export interface HypervisorActivityPhaseSpec {
  readonly id: HypervisorActivityPhaseId;
  readonly index: number;
  readonly durationSec: number;
  readonly accentHex: string;
  readonly railHex: string;
  readonly tone: HypervisorActivityTone;
  readonly linkedScenario: HypervisorScenarioSync;
  readonly linkedTenantId: string;
  readonly readoutEn: string;
  readonly readoutVi: string;
}

export const HYPERVISOR_ACTIVITY_PHASE_ORDER: readonly HypervisorActivityPhaseId[] = [
  'cold-start',
  'rogue-intercept',
  'fuel-throttle',
  'zero-escape',
] as const;

export const HYPERVISOR_ACTIVITY_PHASES: Readonly<
  Record<HypervisorActivityPhaseId, HypervisorActivityPhaseSpec>
> = {
  'cold-start': {
    id: 'cold-start',
    index: 0,
    durationSec: 14.0,
    accentHex: '#38bdf8',
    railHex: '#38bdf8',
    tone: 'cobalt',
    linkedScenario: 'normal',
    linkedTenantId: 'tenant-01-auth-jwt',
    readoutEn: '0.4ms CoW LAUNCH · 8 PODS ARMED',
    readoutVi: 'KHỞI ĐỘNG 0.4ms · 8 BUỒNG SẴN SÀNG',
  },
  'rogue-intercept': {
    id: 'rogue-intercept',
    index: 1,
    durationSec: 14.0,
    accentHex: '#10b981',
    railHex: '#f87171',
    tone: 'crimson',
    linkedScenario: 'oob-escape',
    linkedTenantId: 'tenant-08-oob-probe',
    readoutEn: 'SYSCALL PROBE TRAPPED · 0 B ESCAPE',
    readoutVi: 'BẮT GỌN PAYLOAD ĐỘC · 0 B THOÁT',
  },
  'fuel-throttle': {
    id: 'fuel-throttle',
    index: 2,
    durationSec: 14.0,
    accentHex: '#fbbf24',
    railHex: '#fbbf24',
    tone: 'amber',
    linkedScenario: 'rogue-loop',
    linkedTenantId: 'tenant-07-rogue-cpu',
    readoutEn: 'FUEL CLAMP 0% BLEED · EPOCH PREEMPT',
    readoutVi: 'CẮT NHIÊN LIỆU CPU · 0% TRÀN HOST',
  },
  'zero-escape': {
    id: 'zero-escape',
    index: 3,
    durationSec: 14.0,
    accentHex: '#34d399',
    railHex: '#34d399',
    tone: 'emerald',
    linkedScenario: 'normal',
    linkedTenantId: 'tenant-01-auth-jwt',
    readoutEn: 'ZERO-ESCAPE VERIFIED · AUDIT SIGNED',
    readoutVi: 'CÁCH LY TUYỆT ĐỐI · ĐÃ KÝ KIỂM TOÁN',
  },
};

export interface HypervisorDirectorState {
  readonly activePhase: HypervisorActivityPhaseId;
  readonly autoCycle: boolean;
  readonly phaseElapsedSec: number;
  readonly totalElapsedSec: number;
  readonly transitionCount: number;
}

export interface Vec3Sample {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface HypervisorActorPoseSnapshot {
  readonly phase: HypervisorActivityPhaseId;
  readonly phaseProgress: number;
  // Rogue Payload Intruder Drone
  readonly dronePos: Vec3Sample;
  readonly droneRotY: number;
  readonly droneBankZ: number;
  readonly dronePitchX: number;
  readonly droneThrusterGlow: number;
  readonly droneThreatIntensity: number;
  // Emerald Containment Barrier Cube & Quarantine Rings
  readonly cageOpacity: number;
  readonly cageScale: number;
  readonly cageEdgeGlow: number;
  readonly quarantineRingSpeed: number;
  readonly quarantineRingEmeraldMix: number; // 0 = crimson alert, 1 = emerald locked
  readonly consoleTetherOpacity: number;
  readonly breachBeamOpacity: number;
  // Amber Fuel-Throttle Clamp Assembly
  readonly fuelClampTightness: number; // 0 = open standby, 1 = tightly clamped
  readonly fuelClampGlow: number;
  readonly consoleFuelLevel: number; // 0..1 bar height
  // Corridor Cold-Start Beams, Memory-Guard Rails & Zero-Escape Crown
  readonly coldStartBeamIntensity: number;
  readonly coldStartWaveSpeed: number;
  readonly railPulseSpeed: number;
  readonly railColorHex: string;
  readonly zeroEscapeCrownGlow: number;
  readonly zeroEscapeCrownLift: number;
  // Sculpted 3D Security Hypervisor Operator kinematics
  readonly operatorHeadYaw: number;
  readonly operatorHeadPitch: number;
  readonly operatorRightArmPitch: number;
  readonly operatorLeftArmPitch: number;
  readonly operatorLeftArmRoll: number;
  readonly operatorTorsoYaw: number;
  readonly operatorBreathY: number;
}

export function clampDirectorDt(rawDtSec: number, maxDtSec = 0.05): number {
  if (!Number.isFinite(rawDtSec) || rawDtSec <= 0) {
    return 0;
  }
  return rawDtSec > maxDtSec ? maxDtSec : rawDtSec;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function getActivityPhaseSpec(
  phaseId: HypervisorActivityPhaseId,
): HypervisorActivityPhaseSpec {
  return HYPERVISOR_ACTIVITY_PHASES[phaseId];
}

export function getNextActivityPhase(
  current: HypervisorActivityPhaseId,
): HypervisorActivityPhaseId {
  const idx = HYPERVISOR_ACTIVITY_PHASE_ORDER.indexOf(current);
  const nextIdx = (idx + 1) % HYPERVISOR_ACTIVITY_PHASE_ORDER.length;
  return HYPERVISOR_ACTIVITY_PHASE_ORDER[nextIdx];
}

export function createInitialDirectorState(
  initialPhase: HypervisorActivityPhaseId = 'cold-start',
  autoCycle = true,
): HypervisorDirectorState {
  return {
    activePhase: initialPhase,
    autoCycle,
    phaseElapsedSec: 0,
    totalElapsedSec: 0,
    transitionCount: 0,
  };
}

export function selectActivityPhase(
  state: HypervisorDirectorState,
  phaseId: HypervisorActivityPhaseId,
): HypervisorDirectorState {
  return {
    activePhase: phaseId,
    autoCycle: false,
    phaseElapsedSec: 0,
    totalElapsedSec: state.totalElapsedSec,
    transitionCount: state.transitionCount + 1,
  };
}

export function toggleAutoCycle(
  state: HypervisorDirectorState,
  explicitValue?: boolean,
): HypervisorDirectorState {
  const nextAuto = explicitValue ?? !state.autoCycle;
  return {
    ...state,
    autoCycle: nextAuto,
  };
}

export function advanceActivityDirector(
  state: HypervisorDirectorState,
  rawDtSec: number,
): HypervisorDirectorState {
  const dt = clampDirectorDt(rawDtSec, 0.05);
  if (dt <= 0) return state;

  const nextTotal = state.totalElapsedSec + dt;
  const nextElapsed = state.phaseElapsedSec + dt;
  const spec = HYPERVISOR_ACTIVITY_PHASES[state.activePhase];

  if (state.autoCycle && nextElapsed >= spec.durationSec) {
    return {
      activePhase: getNextActivityPhase(state.activePhase),
      autoCycle: true,
      phaseElapsedSec: nextElapsed - spec.durationSec,
      totalElapsedSec: nextTotal,
      transitionCount: state.transitionCount + 1,
    };
  }

  return {
    ...state,
    phaseElapsedSec: nextElapsed,
    totalElapsedSec: nextTotal,
  };
}

// Anchor constants matching hypervisorCorridorScene.ts geometry
const CAGE_CENTER_X = 0.48;
const CAGE_CENTER_Y = 1.78;
const CAGE_CENTER_Z = 2.35;

/**
 * Pure deterministic choreographer mapping active phase + elapsed time
 * into smooth target transforms for all Living World 3D actors.
 */
export function evaluateHypervisorChoreography(
  phase: HypervisorActivityPhaseId,
  phaseElapsedSec: number,
  totalElapsedSec: number,
): HypervisorActorPoseSnapshot {
  const spec = HYPERVISOR_ACTIVITY_PHASES[phase];
  const progress = clamp01(phaseElapsedSec / spec.durationSec);
  const t = Number.isFinite(totalElapsedSec) ? totalElapsedSec : 0;
  const breath = Math.sin(t * 2.15) * 0.018;

  if (phase === 'cold-start') {
    // Clean cyan tenant spin-up: rogue probe lurks far-right near T08 boundary while
    // operator calmly monitors the illuminated WASI fuel console and cyan beams sweep corridor.
    const orbitAng = t * 1.1;
    return {
      phase,
      phaseProgress: progress,
      dronePos: {
        x: 1.55 + Math.cos(orbitAng) * 0.22,
        y: 2.18 + Math.sin(t * 2.4) * 0.1,
        z: 4.18 + Math.sin(orbitAng) * 0.24,
      },
      droneRotY: -0.95 + Math.sin(t * 0.9) * 0.22,
      droneBankZ: Math.sin(t * 1.4) * 0.14,
      dronePitchX: 0.08,
      droneThrusterGlow: 0.48 + 0.18 * Math.sin(t * 6.0),
      droneThreatIntensity: 0.35,
      cageOpacity: 0.11,
      cageScale: 0.88,
      cageEdgeGlow: 0.48,
      quarantineRingSpeed: 0.55,
      quarantineRingEmeraldMix: 0.85,
      consoleTetherOpacity: 0.18,
      breachBeamOpacity: 0.0,
      fuelClampTightness: 0.12,
      fuelClampGlow: 0.22,
      consoleFuelLevel: 0.84 + 0.08 * Math.sin(t * 1.8),
      coldStartBeamIntensity: 0.96,
      coldStartWaveSpeed: 2.35,
      railPulseSpeed: 2.1,
      railColorHex: '#38bdf8',
      zeroEscapeCrownGlow: 0.18,
      zeroEscapeCrownLift: 0.0,
      operatorHeadYaw: -0.06 + Math.sin(t * 0.85) * 0.2,
      operatorHeadPitch: -0.05 + Math.sin(t * 1.1) * 0.03,
      operatorRightArmPitch: -0.58 + Math.sin(t * 3.8) * 0.06,
      operatorLeftArmPitch: -0.14 + Math.sin(t * 1.5) * 0.04,
      operatorLeftArmRoll: 0.08,
      operatorTorsoYaw: -0.04 + Math.sin(t * 0.6) * 0.04,
      operatorBreathY: breath,
    };
  }

  if (phase === 'rogue-intercept') {
    // Crimson rogue-syscall probe darts aggressively from T08 toward corridor core,
    // gets slammed & locked squarely inside the glowing translucent Emerald Containment Cube!
    const snapIn = smoothstep(0.0, 0.1, phaseElapsedSec);
    const struggleX = Math.sin(t * 8.5) * 0.08 * snapIn;
    const struggleY = Math.cos(t * 7.2) * 0.07 * snapIn;
    const struggleZ = Math.sin(t * 6.4) * 0.08 * snapIn;
    const startX = 0.96;
    const startY = 1.92;
    const startZ = 2.95;

    const ringPulse = 0.5 + 0.5 * Math.sin(t * 5.2);
    return {
      phase,
      phaseProgress: progress,
      dronePos: {
        x: startX + (CAGE_CENTER_X - startX) * snapIn + struggleX,
        y: startY + (CAGE_CENTER_Y - startY) * snapIn + struggleY,
        z: startZ + (CAGE_CENTER_Z - startZ) * snapIn + struggleZ,
      },
      droneRotY: -2.05 + Math.sin(t * 5.8) * 0.35,
      droneBankZ: Math.sin(t * 9.0) * 0.32,
      dronePitchX: Math.cos(t * 7.5) * 0.2,
      droneThrusterGlow: 0.96,
      droneThreatIntensity: 1.0,
      cageOpacity: 0.3 + 0.08 * ringPulse,
      cageScale: 1.08 + 0.03 * Math.sin(t * 6.5),
      cageEdgeGlow: 1.0,
      quarantineRingSpeed: 2.65,
      quarantineRingEmeraldMix: 0.32 + 0.62 * ringPulse,
      consoleTetherOpacity: 0.94,
      breachBeamOpacity: 0.88,
      fuelClampTightness: 0.32,
      fuelClampGlow: 0.36,
      consoleFuelLevel: 0.58 + 0.14 * Math.sin(t * 5.0),
      coldStartBeamIntensity: 0.24,
      coldStartWaveSpeed: 1.1,
      railPulseSpeed: 2.8,
      railColorHex: ringPulse > 0.45 ? '#10b981' : '#f87171',
      zeroEscapeCrownGlow: 0.46,
      zeroEscapeCrownLift: 0.12,
      // Operator looks attentively across toward the trapped drone & raises left command arm!
      operatorHeadYaw: 0.26 + Math.sin(t * 1.4) * 0.06,
      operatorHeadPitch: 0.02,
      operatorRightArmPitch: -0.74 + Math.sin(t * 5.2) * 0.05,
      operatorLeftArmPitch: -0.96 + Math.sin(t * 2.6) * 0.07,
      operatorLeftArmRoll: 0.34,
      operatorTorsoYaw: 0.14,
      operatorBreathY: breath * 1.2,
    };
  }

  if (phase === 'fuel-throttle') {
    // Amber instruction-fuel limiter clamps runaway loop smoothly to zero with zero host bleed.
    const clampEase = smoothstep(0.0, 0.45, phaseElapsedSec);
    const dampedJitter = (1 - clampEase * 0.88) * 0.09;
    const fuelRemaining = Math.max(0.06, 0.78 * (1 - clampEase) + 0.06);

    return {
      phase,
      phaseProgress: progress,
      dronePos: {
        x: CAGE_CENTER_X + Math.sin(t * 4.5) * dampedJitter,
        y: CAGE_CENTER_Y - 0.08 * clampEase + Math.cos(t * 3.8) * dampedJitter,
        z: CAGE_CENTER_Z + Math.sin(t * 3.2) * dampedJitter,
      },
      droneRotY: -1.45 + (1 - clampEase) * Math.sin(t * 4.0) * 0.3,
      droneBankZ: (1 - clampEase) * 0.22 * Math.sin(t * 5.0),
      dronePitchX: 0.16 * clampEase,
      droneThrusterGlow: Math.max(0.05, 0.72 * (1 - clampEase)),
      droneThreatIntensity: Math.max(0.18, 0.85 * (1 - clampEase * 0.75)),
      cageOpacity: 0.22,
      cageScale: 0.98,
      cageEdgeGlow: 0.74,
      quarantineRingSpeed: Math.max(0.35, 1.8 * (1 - clampEase * 0.75)),
      quarantineRingEmeraldMix: 0.62,
      consoleTetherOpacity: 0.68,
      breachBeamOpacity: 0.12 * (1 - clampEase),
      fuelClampTightness: 0.35 + 0.65 * clampEase,
      fuelClampGlow: 0.98,
      consoleFuelLevel: fuelRemaining,
      coldStartBeamIntensity: 0.22,
      coldStartWaveSpeed: 0.75,
      railPulseSpeed: 1.4,
      railColorHex: '#fbbf24',
      zeroEscapeCrownGlow: 0.3,
      zeroEscapeCrownLift: 0.08,
      operatorHeadYaw: -0.16 + Math.sin(t * 0.9) * 0.08,
      operatorHeadPitch: -0.08 + Math.sin(t * 1.4) * 0.03,
      operatorRightArmPitch: -0.78 + Math.sin(t * 2.2) * 0.04,
      operatorLeftArmPitch: -0.54 + Math.sin(t * 1.8) * 0.04,
      operatorLeftArmRoll: 0.14,
      operatorTorsoYaw: -0.08,
      operatorBreathY: breath,
    };
  }

  // Phase 4: 'zero-escape' — Emerald isolation integrity crown illuminates corridor & console
  // as the Security Operator turns warmly toward camera & signs off the zero-leak audit!
  const crownRise = smoothstep(0.0, 0.45, phaseElapsedSec);
  return {
    phase,
    phaseProgress: progress,
    dronePos: {
      x: CAGE_CENTER_X,
      y: CAGE_CENTER_Y - 0.12 + Math.sin(t * 1.5) * 0.03,
      z: CAGE_CENTER_Z,
    },
    droneRotY: -0.65 + t * 0.28,
    droneBankZ: 0.0,
    dronePitchX: 0.18,
    droneThrusterGlow: 0.04,
    droneThreatIntensity: 0.06,
    cageOpacity: 0.22,
    cageScale: 0.98,
    cageEdgeGlow: 0.95,
    quarantineRingSpeed: 0.75,
    quarantineRingEmeraldMix: 1.0,
    consoleTetherOpacity: 0.45,
    breachBeamOpacity: 0.0,
    fuelClampTightness: 0.2,
    fuelClampGlow: 0.18,
    consoleFuelLevel: 0.96,
    coldStartBeamIntensity: 0.45,
    coldStartWaveSpeed: 1.25,
    railPulseSpeed: 1.55,
    railColorHex: '#34d399',
    zeroEscapeCrownGlow: 0.85 + 0.15 * Math.sin(t * 2.8),
    zeroEscapeCrownLift: 0.24 * crownRise + Math.sin(t * 1.9) * 0.06,
    // Confident open sign-off facing camera/corridor!
    operatorHeadYaw: -0.04 + Math.sin(t * 1.1) * 0.1,
    operatorHeadPitch: 0.04 + Math.sin(t * 2.1) * 0.035,
    operatorRightArmPitch: -0.62 + Math.sin(t * 2.0) * 0.04,
    operatorLeftArmPitch: -1.18 + Math.sin(t * 2.8) * 0.08,
    operatorLeftArmRoll: -0.18,
    operatorTorsoYaw: -0.02,
    operatorBreathY: breath,
  };
}
