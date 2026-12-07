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
    readoutEn: '0.4ms CoW · DRONE PATROL ARMED',
    readoutVi: '0.4ms CoW · DRONE TUẦN TRA SẴN SÀNG',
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
    readoutEn: 'DRONE CAGE ON T08 · 0 B ESCAPE',
    readoutVi: 'KHÓA LỒNG TỪ T08 · 0 B THOÁT',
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
    readoutEn: 'T08 CAGED · T07 FUEL CLAMP 0%',
    readoutVi: 'GIỮ BẪY T08 · CẮT GAS T07 0%',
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
    readoutEn: 'ZERO-ESCAPE · WASI SCAN SIGNED',
    readoutVi: 'CÁCH LY TUYỆT ĐỐI · ĐÃ QUÉT WASI',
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
  // Primary Non-Human Actor: Autonomous Magnetic Containment Interceptor Drone (gliding along WIT bus rail)
  readonly interceptorPos: Vec3Sample;
  readonly interceptorYaw: number;
  readonly interceptorPitch: number;
  readonly interceptorBankZ: number;
  readonly interceptorHexSpinSpeed: number;
  readonly interceptorThrusterGlow: number;
  readonly tetherBeamOpacity: number;
  readonly consoleLinkOpacity: number;
  // Deployable Electromagnetic Trap Cage snapped over T08
  readonly trapCageDeploy: number; // 0 = retracted standby, 1 = snapped over T08
  readonly trapCageOpacity: number;
  readonly trapCageEdgeGlow: number;
  readonly quarantineRingSpeed: number;
  readonly quarantineRingEmeraldMix: number; // 0 = crimson alert, 1 = pure emerald lock
  readonly anomalyThreatIntensity: number; // trapped OOB escape core inside T08
  // Secondary Non-Human Actor: Articulated WASI Capability-Gate Scanner Arm
  readonly scannerYaw: number;
  readonly scannerShoulderPitch: number;
  readonly scannerElbowPitch: number;
  readonly scannerTargetPos: Vec3Sample;
  readonly scannerLaserOpacity: number;
  readonly scannerScanFanOpacity: number;
  // Mechanical PROT_NONE Blast-Shutter & Guard-Page Lock Collar around T08
  readonly blastShutterClosure: number; // 0 = retracted open, 1 = snapped shut on T08
  readonly blastShutterAlertMix: number; // 0 = emerald/cyan standby, 1 = crimson-emerald guard lock
  // Amber Fuel-Throttle Clamp Assembly (T07 + T08 Trap Cage) & WASI Console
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

// World anchor coordinates matching hypervisorCorridorScene.ts & livingHypervisorActors.ts
const SCANNER_BASE_X = -1.38;
const SCANNER_BASE_Z = 4.26;
const T08_X = 3.25;
const T08_Z = 5.55;
const T07_X = 3.25;
const T07_Z = 1.85;

function computeTurretYaw(targetX: number, targetZ: number): number {
  return Math.atan2(targetX - SCANNER_BASE_X, targetZ - SCANNER_BASE_Z);
}

/**
 * Pure deterministic choreographer mapping active phase + elapsed time into
 * smooth kinematics for the Autonomous Magnetic Containment Interceptor Drone,
 * Articulated WASI Capability-Gate Scanner Arm, Mechanical PROT_NONE Blast-Shutter,
 * and T08 Electromagnetic Trap Cage.
 */
export function evaluateHypervisorChoreography(
  phase: HypervisorActivityPhaseId,
  phaseElapsedSec: number,
  totalElapsedSec: number,
): HypervisorActorPoseSnapshot {
  const spec = HYPERVISOR_ACTIVITY_PHASES[phase];
  const progress = clamp01(phaseElapsedSec / spec.durationSec);
  const t = Number.isFinite(totalElapsedSec) ? totalElapsedSec : 0;

  if (phase === 'cold-start') {
    // Autonomous Interceptor Drone patrols smoothly along the golden central WIT bus rail
    // while the Articulated WASI Scanner Arm sweeps its cyan laser fan across the 2x4 bays.
    const patrolZ = 2.65 + Math.sin(t * 0.62) * 1.55;
    const sweepZ = 1.6 + Math.sin(t * 0.78) * 3.45;
    const sweepTargetX = 2.85;
    const sweepTargetY = 1.98 + Math.cos(t * 1.1) * 0.24;

    return {
      phase,
      phaseProgress: progress,
      interceptorPos: {
        x: Math.sin(t * 0.45) * 0.12,
        y: 2.08 + Math.sin(t * 1.9) * 0.08,
        z: patrolZ,
      },
      interceptorYaw: Math.sin(t * 0.72) * 0.36,
      interceptorPitch: Math.cos(t * 0.62) * 0.08,
      interceptorBankZ: -Math.cos(t * 0.45) * 0.09,
      interceptorHexSpinSpeed: 1.65,
      interceptorThrusterGlow: 0.72 + 0.14 * Math.sin(t * 5.2),
      tetherBeamOpacity: 0.0,
      consoleLinkOpacity: 0.36 + 0.1 * Math.sin(t * 3.0),
      trapCageDeploy: 0.0,
      trapCageOpacity: 0.0,
      trapCageEdgeGlow: 0.2,
      quarantineRingSpeed: 0.65,
      quarantineRingEmeraldMix: 0.92,
      anomalyThreatIntensity: 0.0,
      scannerYaw: computeTurretYaw(sweepTargetX, sweepZ),
      scannerShoulderPitch: -0.24 + Math.sin(t * 0.8) * 0.05,
      scannerElbowPitch: 1.08 + Math.cos(t * 0.9) * 0.06,
      scannerTargetPos: { x: sweepTargetX, y: sweepTargetY, z: sweepZ },
      scannerLaserOpacity: 0.74,
      scannerScanFanOpacity: 0.34,
      blastShutterClosure: 0.06,
      blastShutterAlertMix: 0.0,
      fuelClampTightness: 0.12,
      fuelClampGlow: 0.18,
      consoleFuelLevel: 0.86 + 0.08 * Math.sin(t * 1.8),
      coldStartBeamIntensity: 0.96,
      coldStartWaveSpeed: 2.35,
      railPulseSpeed: 2.1,
      railColorHex: '#38bdf8',
      zeroEscapeCrownGlow: 0.16,
      zeroEscapeCrownLift: 0.0,
    };
  }

  if (phase === 'rogue-intercept') {
    // Interceptor Drone locks onto the golden WIT bus rail opposite T08, snaps its
    // Electromagnetic Trap Cage directly over T08, fires a blazing Emerald Containment Tether Beam,
    // while the Mechanical PROT_NONE Blast-Shutter slams shut & WASI Scanner Arm locks on T08!
    const snapIn = smoothstep(0.0, 0.18, phaseElapsedSec);
    const ringPulse = 0.5 + 0.5 * Math.sin(t * 5.4);
    const droneX = 0.36 + Math.sin(t * 2.1) * 0.05;
    const droneY = 2.48 + Math.cos(t * 2.4) * 0.06;
    const droneZ = 4.35 + Math.sin(t * 1.5) * 0.06;
    const aimToT08Yaw = Math.atan2(T08_X - droneX, T08_Z - droneZ);
    const t08CollarX = T08_X - 1.08;
    const t08CollarY = 2.42;
    const t08CollarZ = T08_Z - 0.32;

    return {
      phase,
      phaseProgress: progress,
      interceptorPos: { x: droneX, y: droneY, z: droneZ },
      interceptorYaw: aimToT08Yaw,
      interceptorPitch: 0.12 + Math.sin(t * 4.0) * 0.03,
      interceptorBankZ: -0.1 + Math.sin(t * 3.5) * 0.04,
      interceptorHexSpinSpeed: 3.45,
      interceptorThrusterGlow: 0.96,
      tetherBeamOpacity: 0.88 + 0.1 * ringPulse,
      consoleLinkOpacity: 0.92,
      trapCageDeploy: 0.84 + 0.16 * snapIn,
      trapCageOpacity: 0.28 + 0.08 * ringPulse,
      trapCageEdgeGlow: 1.0,
      quarantineRingSpeed: 2.85,
      quarantineRingEmeraldMix: 0.36 + 0.58 * ringPulse,
      anomalyThreatIntensity: 1.0,
      scannerYaw: computeTurretYaw(t08CollarX, t08CollarZ),
      scannerShoulderPitch: -0.18,
      scannerElbowPitch: 0.94,
      scannerTargetPos: { x: t08CollarX, y: t08CollarY, z: t08CollarZ },
      scannerLaserOpacity: 0.96,
      scannerScanFanOpacity: 0.14,
      blastShutterClosure: 0.86 + 0.14 * snapIn,
      blastShutterAlertMix: 0.86 + 0.14 * ringPulse,
      fuelClampTightness: 0.34,
      fuelClampGlow: 0.42,
      consoleFuelLevel: 0.56 + 0.14 * Math.sin(t * 5.0),
      coldStartBeamIntensity: 0.22,
      coldStartWaveSpeed: 1.1,
      railPulseSpeed: 2.8,
      railColorHex: ringPulse > 0.45 ? '#10b981' : '#f87171',
      zeroEscapeCrownGlow: 0.42,
      zeroEscapeCrownLift: 0.1,
    };
  }

  if (phase === 'fuel-throttle') {
    // Interceptor Drone holds T08's Electromagnetic Trap Cage locked via its Emerald Tether Beam
    // while Amber Fuel-Throttle Clamps contract tightly around T07 & T08 and Scanner Arm locks T07!
    const clampEase = smoothstep(0.0, 0.45, phaseElapsedSec);
    const fuelRemaining = Math.max(0.06, 0.78 * (1 - clampEase) + 0.06);
    const droneX = 0.34 + Math.sin(t * 1.6) * 0.04;
    const droneY = 2.42 + Math.cos(t * 1.9) * 0.05;
    const droneZ = 3.52 + Math.sin(t * 1.2) * 0.05;
    const aimToT08Yaw = Math.atan2(T08_X - droneX, T08_Z - droneZ);
    const t07CollarX = T07_X - 1.08;
    const t07CollarY = 2.04;
    const t07CollarZ = T07_Z;

    return {
      phase,
      phaseProgress: progress,
      interceptorPos: { x: droneX, y: droneY, z: droneZ },
      interceptorYaw: aimToT08Yaw,
      interceptorPitch: 0.08,
      interceptorBankZ: -0.06,
      interceptorHexSpinSpeed: 2.35,
      interceptorThrusterGlow: 0.82,
      tetherBeamOpacity: 0.84,
      consoleLinkOpacity: 0.78,
      trapCageDeploy: 1.0,
      trapCageOpacity: 0.24,
      trapCageEdgeGlow: 0.82,
      quarantineRingSpeed: Math.max(0.55, 1.9 * (1 - clampEase * 0.65)),
      quarantineRingEmeraldMix: 0.72,
      anomalyThreatIntensity: Math.max(0.1, 0.72 * (1 - clampEase * 0.82)),
      scannerYaw: computeTurretYaw(t07CollarX, t07CollarZ),
      scannerShoulderPitch: -0.26,
      scannerElbowPitch: 1.04,
      scannerTargetPos: { x: t07CollarX, y: t07CollarY, z: t07CollarZ },
      scannerLaserOpacity: 0.92,
      scannerScanFanOpacity: 0.16,
      blastShutterClosure: 0.96,
      blastShutterAlertMix: Math.max(0.32, 0.78 * (1 - clampEase * 0.5)),
      fuelClampTightness: 0.35 + 0.65 * clampEase,
      fuelClampGlow: 0.98,
      consoleFuelLevel: fuelRemaining,
      coldStartBeamIntensity: 0.2,
      coldStartWaveSpeed: 0.75,
      railPulseSpeed: 1.4,
      railColorHex: '#fbbf24',
      zeroEscapeCrownGlow: 0.28,
      zeroEscapeCrownLift: 0.08,
    };
  }

  // Phase 4: 'zero-escape' — Emerald Isolation Integrity Crown illuminates the corridor,
  // Interceptor Drone glides serenely on centerline, Blast-Shutter opens to emerald armed standby,
  // and WASI Scanner Arm conducts panoramic emerald audit verification across all 8 chambers.
  const crownRise = smoothstep(0.0, 0.45, phaseElapsedSec);
  const auditSweepZ = 1.4 + Math.sin(t * 0.72) * 3.6;

  return {
    phase,
    phaseProgress: progress,
    interceptorPos: {
      x: 0.0,
      y: 2.48 + Math.sin(t * 1.45) * 0.06,
      z: 2.15 + Math.cos(t * 0.55) * 0.65,
    },
    interceptorYaw: Math.sin(t * 0.65) * 0.26,
    interceptorPitch: 0.02,
    interceptorBankZ: Math.sin(t * 0.65) * 0.05,
    interceptorHexSpinSpeed: 1.5,
    interceptorThrusterGlow: 0.78,
    tetherBeamOpacity: 0.0,
    consoleLinkOpacity: 0.58,
    trapCageDeploy: 0.0,
    trapCageOpacity: 0.0,
    trapCageEdgeGlow: 0.45,
    quarantineRingSpeed: 0.85,
    quarantineRingEmeraldMix: 1.0,
    anomalyThreatIntensity: 0.0,
    scannerYaw: computeTurretYaw(2.85, auditSweepZ),
    scannerShoulderPitch: -0.22 + Math.sin(t * 0.75) * 0.04,
    scannerElbowPitch: 1.02 + Math.cos(t * 0.85) * 0.05,
    scannerTargetPos: { x: 2.85, y: 2.12, z: auditSweepZ },
    scannerLaserOpacity: 0.82,
    scannerScanFanOpacity: 0.38,
    blastShutterClosure: 0.05,
    blastShutterAlertMix: 0.0,
    fuelClampTightness: 0.16,
    fuelClampGlow: 0.18,
    consoleFuelLevel: 0.96,
    coldStartBeamIntensity: 0.45,
    coldStartWaveSpeed: 1.25,
    railPulseSpeed: 1.55,
    railColorHex: '#34d399',
    zeroEscapeCrownGlow: 0.85 + 0.15 * Math.sin(t * 2.8),
    zeroEscapeCrownLift: 0.24 * crownRise + Math.sin(t * 1.9) * 0.06,
  };
}
