import type { HypervisorActivityPhaseId } from '../engine/hypervisorActivityDirector';

export type GuidedTourStopId =
  | 'interceptor-console'
  | 'isolation-pods'
  | 'wasi-gate'
  | 'corridor-overview';

export type Vec3Tuple = readonly [number, number, number];

export interface GuidedTourStop {
  readonly id: GuidedTourStopId;
  readonly index: number;
  readonly position: Vec3Tuple;
  readonly target: Vec3Tuple;
  readonly transitionSec: number;
  readonly dwellSec: number;
  readonly linkedPhase: HypervisorActivityPhaseId;
  readonly titleEn: string;
  readonly titleVi: string;
  readonly shortEn: string;
  readonly shortVi: string;
}

export const WASM_GUIDED_TOUR_STOPS: readonly GuidedTourStop[] = [
  {
    id: 'interceptor-console',
    index: 0,
    // Unobstructed 3/4 cinematic hero framing Autonomous Containment Interceptor Drone, WASI Console, Scanner Arm & T08 Trap Cage
    position: [-0.25, 3.85, 10.95],
    target: [0.88, 1.85, 4.42],
    transitionSec: 0.95,
    dwellSec: 5.5,
    linkedPhase: 'rogue-intercept',
    titleEn: '01 Containment Interceptor Drone & WASI Console',
    titleVi: '01 Drone Đánh Chặn Cách Ly & Trạm WASI',
    shortEn: '01 · Interceptor Drone & Console',
    shortVi: '01 · Drone Cách Ly & Trạm WASI',
  },
  {
    id: 'isolation-pods',
    index: 1,
    // Close sweep across right-bank quartz linear-memory isolation chambers (T07/T08), PROT_NONE Blast-Shutter & fuel plasma gyros
    position: [-0.42, 3.12, 8.72],
    target: [2.85, 1.72, 3.38],
    transitionSec: 1.55,
    dwellSec: 5.5,
    linkedPhase: 'fuel-throttle',
    titleEn: '02 Wasm Isolation Pods & PROT_NONE Shutter',
    titleVi: '02 Buồng Cách Ly Wasm & Van Chắn PROT_NONE',
    shortEn: '02 · Isolation Pods & Shutter',
    shortVi: '02 · Buồng Wasm & Van Chắn',
  },
  {
    id: 'wasi-gate',
    index: 2,
    // Low-angle vista down the central copper-fiber WIT capability trench, Scanner Arm rail & core monolith
    position: [-0.08, 2.38, 9.85],
    target: [0.12, 1.38, -2.75],
    transitionSec: 1.65,
    dwellSec: 5.5,
    linkedPhase: 'cold-start',
    titleEn: '03 WASI Capability Scanner & WIT Bus Rail',
    titleVi: '03 Tay Quét Quyền WASI & Trục WIT Bus',
    shortEn: '03 · WASI Scanner & WIT Bus',
    shortVi: '03 · Tay Quét WASI & Trục WIT',
  },
  {
    id: 'corridor-overview',
    index: 3,
    // Full asymmetric 2x4 edge hypervisor corridor overview with Zero-Escape Emerald Integrity Crown
    position: [-2.42, 6.32, 14.22],
    target: [0.15, 1.38, -0.35],
    transitionSec: 1.75,
    dwellSec: 6.0,
    linkedPhase: 'zero-escape',
    titleEn: '04 Full Edge Hypervisor Corridor Overview',
    titleVi: '04 Toàn Cảnh Hành Lang Hypervisor Biên',
    shortEn: '04 · Hypervisor Overview',
    shortVi: '04 · Toàn Cảnh Hành Lang',
  },
] as const;

export interface GuidedTourPoseSample {
  readonly posX: number;
  readonly posY: number;
  readonly posZ: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
  readonly stopIndex: number;
  readonly stopId: GuidedTourStopId;
  readonly glideProgress: number;
  readonly isDwelling: boolean;
}

export interface GuidedTourState {
  readonly active: boolean;
  readonly stopIndex: number;
  readonly elapsedInStopSec: number;
  readonly fromPosition: Vec3Tuple;
  readonly fromTarget: Vec3Tuple;
}

export interface SphericalOffset {
  readonly radius: number;
  readonly theta: number;
  readonly phi: number;
}

/**
 * C2-continuous quintic smootherstep (Perlin):
 * f(0)=0, f(1)=1, f'(0)=f'(1)=0, f''(0)=f''(1)=0 — zero acceleration jerk!
 */
export function c2Smoothstep(rawT: number): number {
  if (!Number.isFinite(rawT) || rawT <= 0) return 0;
  if (rawT >= 1) return 1;
  return rawT * rawT * rawT * (rawT * (rawT * 6 - 15) + 10);
}

/**
 * Shortest signed angular delta in [-PI, PI] for smooth azimuth interpolation.
 */
export function shortestAngleDelta(fromRad: number, toRad: number): number {
  const twoPi = Math.PI * 2;
  let delta = ((toRad - fromRad) % twoPi + twoPi) % twoPi;
  if (delta > Math.PI) delta -= twoPi;
  return delta;
}

export function cartesianToSphericalOffset(
  pos: Vec3Tuple,
  target: Vec3Tuple,
): SphericalOffset {
  const dx = pos[0] - target[0];
  const dy = pos[1] - target[1];
  const dz = pos[2] - target[2];
  const radius = Math.max(0.001, Math.hypot(dx, dy, dz));
  const theta = Math.atan2(dx, dz);
  const cosPhi = Math.max(-0.999, Math.min(0.999, dy / radius));
  const phi = Math.acos(cosPhi);
  return { radius, theta, phi };
}

export function createIdleGuidedTourState(
  fallbackPos: Vec3Tuple = WASM_GUIDED_TOUR_STOPS[3].position,
  fallbackTarget: Vec3Tuple = WASM_GUIDED_TOUR_STOPS[3].target,
): GuidedTourState {
  return {
    active: false,
    stopIndex: 0,
    elapsedInStopSec: 0,
    fromPosition: fallbackPos,
    fromTarget: fallbackTarget,
  };
}

export function startGuidedTour(
  currentPos: Vec3Tuple,
  currentTarget: Vec3Tuple,
  startStopIndex = 0,
): GuidedTourState {
  const safeIndex =
    ((Math.floor(startStopIndex) % WASM_GUIDED_TOUR_STOPS.length) +
      WASM_GUIDED_TOUR_STOPS.length) %
    WASM_GUIDED_TOUR_STOPS.length;
  return {
    active: true,
    stopIndex: safeIndex,
    elapsedInStopSec: 0,
    fromPosition: [currentPos[0], currentPos[1], currentPos[2]],
    fromTarget: [currentTarget[0], currentTarget[1], currentTarget[2]],
  };
}

export function cancelGuidedTour(state: GuidedTourState): GuidedTourState {
  if (!state.active) return state;
  return {
    ...state,
    active: false,
  };
}

export function jumpToGuidedTourStop(
  currentPos: Vec3Tuple,
  currentTarget: Vec3Tuple,
  stopIndex: number,
): GuidedTourState {
  return startGuidedTour(currentPos, currentTarget, stopIndex);
}

export interface GuidedTourAdvanceResult {
  readonly state: GuidedTourState;
  readonly stopChanged: boolean;
  readonly activeStop: GuidedTourStop;
}

export function advanceGuidedTourState(
  state: GuidedTourState,
  rawDtSec: number,
  maxDtSec = 0.05,
): GuidedTourAdvanceResult {
  const currentStop = WASM_GUIDED_TOUR_STOPS[state.stopIndex] ?? WASM_GUIDED_TOUR_STOPS[0];
  if (!state.active) {
    return { state, stopChanged: false, activeStop: currentStop };
  }

  const safeCap = Number.isFinite(maxDtSec) && maxDtSec > 0 ? Math.min(maxDtSec, 1.5) : 0.05;
  const dt = Number.isFinite(rawDtSec) && rawDtSec > 0 ? Math.min(rawDtSec, safeCap) : 0;
  if (dt <= 0) {
    return { state, stopChanged: false, activeStop: currentStop };
  }

  const nextElapsed = state.elapsedInStopSec + dt;
  const totalStopSec = currentStop.transitionSec + currentStop.dwellSec;

  if (nextElapsed >= totalStopSec) {
    const nextIdx = (state.stopIndex + 1) % WASM_GUIDED_TOUR_STOPS.length;
    const nextStop = WASM_GUIDED_TOUR_STOPS[nextIdx];
    return {
      state: {
        active: true,
        stopIndex: nextIdx,
        elapsedInStopSec: nextElapsed - totalStopSec,
        fromPosition: currentStop.position,
        fromTarget: currentStop.target,
      },
      stopChanged: true,
      activeStop: nextStop,
    };
  }

  return {
    state: {
      ...state,
      elapsedInStopSec: nextElapsed,
    },
    stopChanged: false,
    activeStop: currentStop,
  };
}

/**
 * Evaluates smooth C2 smoothstep spherical camera offset + look target glide.
 * Writes directly into a mutable output object when provided to guarantee zero GC allocations in rAF!
 */
export function evaluateGuidedTourPose(
  state: GuidedTourState,
  out?: {
    posX: number;
    posY: number;
    posZ: number;
    targetX: number;
    targetY: number;
    targetZ: number;
    stopIndex: number;
    stopId: GuidedTourStopId;
    glideProgress: number;
    isDwelling: boolean;
  },
): GuidedTourPoseSample {
  const stop = WASM_GUIDED_TOUR_STOPS[state.stopIndex] ?? WASM_GUIDED_TOUR_STOPS[0];
  const rawU = stop.transitionSec > 0 ? state.elapsedInStopSec / stop.transitionSec : 1;
  const u = c2Smoothstep(rawU);
  const isDwelling = state.elapsedInStopSec >= stop.transitionSec;
  const dwellElapsed = Math.max(0, state.elapsedInStopSec - stop.transitionSec);

  // Smooth C2 interpolation of look target
  const tx = state.fromTarget[0] + (stop.target[0] - state.fromTarget[0]) * u;
  const ty = state.fromTarget[1] + (stop.target[1] - state.fromTarget[1]) * u;
  const tz = state.fromTarget[2] + (stop.target[2] - state.fromTarget[2]) * u;

  // Smooth C2 spherical-offset glide around interpolated target so the camera arcs naturally
  const fromSph = cartesianToSphericalOffset(state.fromPosition, state.fromTarget);
  const toSph = cartesianToSphericalOffset(stop.position, stop.target);

  const radius = fromSph.radius + (toSph.radius - fromSph.radius) * u;
  const dTheta = shortestAngleDelta(fromSph.theta, toSph.theta);
  const dwellYaw = isDwelling ? Math.sin(dwellElapsed * 0.55) * 0.042 : 0;
  const theta = fromSph.theta + dTheta * u + dwellYaw;
  const phi = fromSph.phi + (toSph.phi - fromSph.phi) * u;

  const sinPhi = Math.sin(phi);
  const px = tx + radius * sinPhi * Math.sin(theta);
  const py = Math.max(1.2, ty + radius * Math.cos(phi));
  const pz = tz + radius * sinPhi * Math.cos(theta);

  if (out) {
    out.posX = px;
    out.posY = py;
    out.posZ = pz;
    out.targetX = tx;
    out.targetY = ty;
    out.targetZ = tz;
    out.stopIndex = stop.index;
    out.stopId = stop.id;
    out.glideProgress = u;
    out.isDwelling = isDwelling;
    return out;
  }

  return {
    posX: px,
    posY: py,
    posZ: pz,
    targetX: tx,
    targetY: ty,
    targetZ: tz,
    stopIndex: stop.index,
    stopId: stop.id,
    glideProgress: u,
    isDwelling,
  };
}
