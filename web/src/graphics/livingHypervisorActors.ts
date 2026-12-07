import * as THREE from 'three';
import {
  evaluateHypervisorChoreography,
  type HypervisorActivityPhaseId,
} from '../engine/hypervisorActivityDirector';
import type { DisposableRegistry } from './proceduralPbrFoundry';
import { dampValue } from './studioStageRuntime';

const CHAMBER_POSITIONS: ReadonlyArray<{ readonly x: number; readonly z: number }> = [
  { x: -3.25, z: -5.55 },
  { x: -3.25, z: -1.85 },
  { x: -3.25, z: 1.85 },
  { x: -3.25, z: 5.55 },
  { x: 3.25, z: -5.55 },
  { x: 3.25, z: -1.85 },
  { x: 3.25, z: 1.85 },
  { x: 3.25, z: 5.55 },
];

const GANTRY_Z_STATIONS: readonly number[] = [-8.4, -4.4, -0.4, 3.6, 7.6];

const CONSOLE_BASE_POS = new THREE.Vector3(-1.52, 0.08, 2.98);
const CONSOLE_EMITTER = new THREE.Vector3(-1.12, 1.54, 3.04);
const SCANNER_BASE_POS = new THREE.Vector3(-1.38, 0.08, 4.26);
const T08_CAGE_CENTER = new THREE.Vector3(3.25, 1.92, 5.55);
const T08_CAGE_RECEIVER = new THREE.Vector3(3.25, 3.36, 5.55);
const T08_SHUTTER_CENTER = new THREE.Vector3(3.25, 2.42, 5.55);
const T07_CENTER = new THREE.Vector3(3.25, 1.98, 1.85);
const CROWN_CENTER = new THREE.Vector3(0.0, 4.05, 2.15);

function createConsoleScreenTexture(registry: DisposableRegistry): THREE.DataTexture {
  const w = 128;
  const h = 64;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const isBorder = x <= 2 || x >= w - 3 || y <= 2 || y >= h - 3;
      const isHeader = y >= h - 10 && y < h - 3;
      const isGridX = x % 16 === 0;
      const isGridY = y % 12 === 0;
      const isDivider = Math.abs(x - 64) <= 1 && y > 4 && y < h - 11;

      if (isBorder) {
        data[idx] = 56;
        data[idx + 1] = 189;
        data[idx + 2] = 248;
        data[idx + 3] = 255;
      } else if (isHeader) {
        data[idx] = 16;
        data[idx + 1] = 185;
        data[idx + 2] = 129;
        data[idx + 3] = 235;
      } else if (isDivider) {
        data[idx] = 52;
        data[idx + 1] = 211;
        data[idx + 2] = 153;
        data[idx + 3] = 190;
      } else if (isGridX || isGridY) {
        data[idx] = 24;
        data[idx + 1] = 68;
        data[idx + 2] = 112;
        data[idx + 3] = 255;
      } else {
        data[idx] = 7;
        data[idx + 1] = 18;
        data[idx + 2] = 36;
        data[idx + 3] = 255;
      }
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return registry.track(tex);
}

function orientCylinderBetween(
  mesh: THREE.Mesh,
  start: THREE.Vector3,
  end: THREE.Vector3,
  upAxis: THREE.Vector3,
  scratchDir: THREE.Vector3,
  scratchMid: THREE.Vector3,
  scratchQuat: THREE.Quaternion,
  radiusScale = 1.0,
): void {
  scratchDir.subVectors(end, start);
  const len = Math.max(0.01, scratchDir.length());
  scratchMid.addVectors(start, end).multiplyScalar(0.5);
  mesh.position.copy(scratchMid);
  scratchDir.multiplyScalar(1 / len);
  scratchQuat.setFromUnitVectors(upAxis, scratchDir);
  mesh.quaternion.copy(scratchQuat);
  mesh.scale.set(radiusScale, len, radiusScale);
}

export interface LivingHypervisorActorsRig {
  readonly root: THREE.Group;
  setOverheadVisible(visible: boolean): void;
  update(
    dt: number,
    elapsedSec: number,
    phase: HypervisorActivityPhaseId,
    phaseElapsedSec: number,
    motionPaused: boolean,
  ): void;
}

/**
 * Wave 21C Context-Authentic Non-Human Interactive Robotics for the Aegis Wasm
 * Hypervisor Isolation Corridor (ZERO human figures):
 *
 * 1. Primary Non-Human Actor — Autonomous Magnetic Containment Interceptor Drone:
 *    Obsidian-and-emerald hex-ring security drone gliding cleanly along the golden
 *    central WIT bus rail, snapping its deployable Electromagnetic Trap Cage directly
 *    over T08 during Rogue Intercept & Fuel Throttle while firing a blazing emerald
 *    containment tether beam with streaming magnetic lock pulses.
 *
 * 2. Secondary Non-Human Actor — Articulated WASI Capability-Gate Scanner Arm &
 *    Mechanical PROT_NONE Blast-Shutter:
 *    Pedestal-mounted 3-axis titanium/obsidian precision laser scanner arm beside the
 *    illuminated WASI Console, sweeping an optical capability scan fan across the 2x4
 *    isolation bays and locking onto T08/T07 while T08's 6-jaw mechanical PROT_NONE
 *    blast-shutter collar snaps shut with luminous emerald/crimson guard plasma.
 *
 * Performance & safety invariants:
 * - ZERO PointLights (pure emissive PBR + scene Hemisphere/Directional + PMREM).
 * - ZERO per-frame allocations inside update().
 * - 100% DisposableRegistry tracked geometries, materials, and DataTextures.
 */
export function createLivingHypervisorActors(
  registry: DisposableRegistry,
): LivingHypervisorActorsRig {
  const root = new THREE.Group();
  root.name = 'living-hypervisor-robotics-root';

  // Shared industrial robotics materials (tracked for full GPU disposal)
  const obsidianHullMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#141e30',
      roughness: 0.34,
      metalness: 0.84,
    }),
  );
  const darkArmorMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#1e2c42',
      roughness: 0.4,
      metalness: 0.78,
    }),
  );
  const titaniumMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const bronzeActuatorMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#c88a36',
      roughness: 0.3,
      metalness: 0.86,
    }),
  );
  const emeraldCoreMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#10b981',
      emissiveIntensity: 1.65,
      roughness: 0.2,
      metalness: 0.45,
    }),
  );
  const cyanOpticMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.5,
      roughness: 0.18,
      metalness: 0.35,
    }),
  );

  // ===========================================================================
  // 1. SECURITY GATE DECK PAD & ILLUMINATED WASI CAPABILITY / FUEL CONSOLE
  // ===========================================================================
  const deckPadGroup = new THREE.Group();
  deckPadGroup.position.set(-1.46, 0.04, 3.62);
  const padBase = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.16, 0.08, 2.32)),
    obsidianHullMat,
  );
  padBase.receiveShadow = true;
  deckPadGroup.add(padBase);

  const padEdgeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0284c7',
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.4,
    }),
  );
  const padStripFront = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.06, 0.09, 2.26)),
    padEdgeMat,
  );
  padStripFront.position.set(0.57, 0.005, 0);
  deckPadGroup.add(padStripFront);

  const padStripBack = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.12, 0.09, 0.05)),
    padEdgeMat,
  );
  padStripBack.position.set(0, 0.005, 1.14);
  deckPadGroup.add(padStripBack);
  root.add(deckPadGroup);

  const consoleGroup = new THREE.Group();
  consoleGroup.name = 'wasi-capability-fuel-console';
  consoleGroup.position.copy(CONSOLE_BASE_POS);
  consoleGroup.rotation.y = 0.44;

  const consolePedestal = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.84, 0.96, 0.48)),
    obsidianHullMat,
  );
  consolePedestal.position.y = 0.48;
  consolePedestal.castShadow = true;
  consolePedestal.receiveShadow = true;
  consoleGroup.add(consolePedestal);

  const consoleDesk = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.12, 0.1, 0.62)),
    titaniumMat,
  );
  consoleDesk.position.set(0, 0.99, 0.06);
  consoleDesk.rotation.x = 0.14;
  consoleDesk.castShadow = true;
  consoleGroup.add(consoleDesk);

  const keypadGlow = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.68, 0.025, 0.22)),
    cyanOpticMat,
  );
  keypadGlow.position.set(-0.08, 1.05, 0.15);
  keypadGlow.rotation.x = 0.14;
  consoleGroup.add(keypadGlow);

  const lockPadMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#10b981',
      emissiveIntensity: 1.55,
      roughness: 0.2,
      metalness: 0.3,
    }),
  );
  const lockPad = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.18, 0.035, 0.16)),
    lockPadMat,
  );
  lockPad.position.set(0.39, 1.055, 0.15);
  lockPad.rotation.x = 0.14;
  consoleGroup.add(lockPad);

  const displayGroup = new THREE.Group();
  displayGroup.position.set(0, 1.38, -0.14);
  displayGroup.rotation.x = -0.22;
  consoleGroup.add(displayGroup);

  const displayFrame = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.14, 0.62, 0.06)),
    obsidianHullMat,
  );
  displayGroup.add(displayFrame);

  const screenTex = createConsoleScreenTexture(registry);
  const screenMat = registry.track(new THREE.MeshBasicMaterial({ map: screenTex }));
  const screenPlane = new THREE.Mesh(registry.track(new THREE.PlaneGeometry(1.04, 0.52)), screenMat);
  screenPlane.position.z = 0.033;
  displayGroup.add(screenPlane);

  // 6 Animated 3D Fuel Meter Bars on Left Half of Display
  const fuelBarGeo = registry.track(new THREE.BoxGeometry(0.055, 0.32, 0.02));
  const fuelBarMat = registry.track(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const fuelBars: THREE.Mesh[] = [];
  for (let b = 0; b < 6; b++) {
    const bar = new THREE.Mesh(fuelBarGeo, fuelBarMat);
    bar.position.set(-0.42 + b * 0.075, -0.02, 0.046);
    displayGroup.add(bar);
    fuelBars.push(bar);
  }

  // 10-Bit WASI Capability Bitmap LEDs on Right Half (6 Emerald Safe + 4 Crimson Hard-Blocked)
  const capLedGeo = registry.track(new THREE.BoxGeometry(0.064, 0.088, 0.02));
  const capSafeMat = registry.track(new THREE.MeshBasicMaterial({ color: '#34d399' }));
  const capBlockMat = registry.track(new THREE.MeshBasicMaterial({ color: '#f87171' }));
  for (let bit = 0; bit < 10; bit++) {
    const row = bit < 5 ? 0 : 1;
    const col = bit % 5;
    const isBlocked = bit >= 6;
    const led = new THREE.Mesh(capLedGeo, isBlocked ? capBlockMat : capSafeMat);
    led.position.set(0.09 + col * 0.092, 0.07 - row * 0.14, 0.046);
    displayGroup.add(led);
  }

  // Holographic Overhead Fuel Gauge Halo spinning above the Console
  const consoleHoloMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.72,
    }),
  );
  const consoleHoloRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.32, 0.018, 6, 24)),
    consoleHoloMat,
  );
  consoleHoloRing.position.set(0, 1.88, -0.06);
  consoleHoloRing.rotation.x = Math.PI * 0.36;
  consoleGroup.add(consoleHoloRing);

  root.add(consoleGroup);

  // ===========================================================================
  // 2. SECONDARY NON-HUMAN ACTOR: ARTICULATED WASI CAPABILITY-GATE SCANNER ARM
  // ===========================================================================
  const scannerBaseGroup = new THREE.Group();
  scannerBaseGroup.name = 'wasi-capability-gate-scanner-arm';
  scannerBaseGroup.position.copy(SCANNER_BASE_POS);

  const scannerPlinth = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.31, 0.38, 0.42, 8)),
    obsidianHullMat,
  );
  scannerPlinth.position.y = 0.21;
  scannerPlinth.castShadow = true;
  scannerPlinth.receiveShadow = true;
  scannerBaseGroup.add(scannerPlinth);

  const scannerFlange = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 8)),
    titaniumMat,
  );
  scannerFlange.position.y = 0.45;
  scannerBaseGroup.add(scannerFlange);

  const scannerAccentMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.75,
      roughness: 0.18,
      metalness: 0.35,
    }),
  );
  const scannerBaseRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.33, 0.024, 8, 20)),
    scannerAccentMat,
  );
  scannerBaseRing.rotation.x = Math.PI / 2;
  scannerBaseRing.position.y = 0.49;
  scannerBaseGroup.add(scannerBaseRing);

  // Rotary Azimuth Turret
  const scannerYawPivot = new THREE.Group();
  scannerYawPivot.position.set(0, 0.52, 0);
  scannerBaseGroup.add(scannerYawPivot);

  const turretDrum = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.22, 0.26, 0.22, 12)),
    darkArmorMat,
  );
  turretDrum.position.y = 0.11;
  scannerYawPivot.add(turretDrum);

  const clevisCheekGeo = registry.track(new THREE.BoxGeometry(0.06, 0.28, 0.22));
  const servoCapGeo = registry.track(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10));
  servoCapGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    const cheek = new THREE.Mesh(clevisCheekGeo, titaniumMat);
    cheek.position.set(side * 0.145, 0.24, 0);
    scannerYawPivot.add(cheek);

    const cap = new THREE.Mesh(servoCapGeo, bronzeActuatorMat);
    cap.position.set(side * 0.19, 0.28, 0);
    scannerYawPivot.add(cap);
  }

  // Lower Articulated Twin-Strut Boom
  const scannerLowerPivot = new THREE.Group();
  scannerLowerPivot.position.set(0, 0.28, 0);
  scannerYawPivot.add(scannerLowerPivot);

  const lowerStrutGeo = registry.track(new THREE.BoxGeometry(0.055, 0.86, 0.1));
  for (const side of [-1, 1] as const) {
    const strut = new THREE.Mesh(lowerStrutGeo, obsidianHullMat);
    strut.position.set(side * 0.088, 0.43, 0);
    scannerLowerPivot.add(strut);
  }
  const hydraulicPiston = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.034, 0.044, 0.72, 10)),
    bronzeActuatorMat,
  );
  hydraulicPiston.position.set(0, 0.42, -0.02);
  scannerLowerPivot.add(hydraulicPiston);

  const elbowDrumGeo = registry.track(new THREE.CylinderGeometry(0.105, 0.105, 0.26, 12));
  elbowDrumGeo.rotateZ(Math.PI / 2);
  const elbowDrum = new THREE.Mesh(elbowDrumGeo, titaniumMat);
  elbowDrum.position.set(0, 0.86, 0);
  scannerLowerPivot.add(elbowDrum);

  const elbowGlowGeo = registry.track(new THREE.TorusGeometry(0.112, 0.018, 8, 18));
  elbowGlowGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1] as const) {
    const elbowRing = new THREE.Mesh(elbowGlowGeo, scannerAccentMat);
    elbowRing.position.set(side * 0.135, 0.86, 0);
    scannerLowerPivot.add(elbowRing);
  }

  // Upper Precision Forearm Boom
  const scannerForearmPivot = new THREE.Group();
  scannerForearmPivot.position.set(0, 0.86, 0);
  scannerLowerPivot.add(scannerForearmPivot);

  const forearmSpine = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.11, 0.72, 0.13)),
    titaniumMat,
  );
  forearmSpine.position.set(0, 0.36, 0);
  scannerForearmPivot.add(forearmSpine);

  const conduitGeo = registry.track(new THREE.CylinderGeometry(0.016, 0.016, 0.68, 6));
  for (const side of [-1, 1] as const) {
    const conduit = new THREE.Mesh(conduitGeo, bronzeActuatorMat);
    conduit.position.set(side * 0.072, 0.36, 0.035);
    scannerForearmPivot.add(conduit);
  }

  // Precision WASI Capability Laser Scanner Head
  const scannerHeadGroup = new THREE.Group();
  scannerHeadGroup.position.set(0, 0.74, 0);
  scannerForearmPivot.add(scannerHeadGroup);

  const headHousing = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.26, 0.18, 0.34)),
    obsidianHullMat,
  );
  scannerHeadGroup.add(headHousing);

  const headHood = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.28, 0.055, 0.38)),
    titaniumMat,
  );
  headHood.position.set(0, 0.095, 0.02);
  scannerHeadGroup.add(headHood);

  const headLensBarrelGeo = registry.track(new THREE.CylinderGeometry(0.068, 0.078, 0.11, 12));
  headLensBarrelGeo.rotateX(Math.PI / 2);
  const headLensBarrel = new THREE.Mesh(headLensBarrelGeo, darkArmorMat);
  headLensBarrel.position.set(0, -0.005, 0.18);
  scannerHeadGroup.add(headLensBarrel);

  const headLensCoreGeo = registry.track(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 12));
  headLensCoreGeo.rotateX(Math.PI / 2);
  const headLensCore = new THREE.Mesh(headLensCoreGeo, scannerAccentMat);
  headLensCore.position.set(0, -0.005, 0.22);
  scannerHeadGroup.add(headLensCore);

  const sideVaneGeo = registry.track(new THREE.BoxGeometry(0.03, 0.12, 0.24));
  for (const side of [-1, 1] as const) {
    const vane = new THREE.Mesh(sideVaneGeo, scannerAccentMat);
    vane.position.set(side * 0.145, -0.01, 0.06);
    scannerHeadGroup.add(vane);
  }

  const scannerLensTip = new THREE.Object3D();
  scannerLensTip.position.set(0, -0.005, 0.24);
  scannerHeadGroup.add(scannerLensTip);

  root.add(scannerBaseGroup);

  // Scanner Arm Precision Laser Beam, Translucent Scan Fan & Target Lock Reticle
  const unitBeamGeo = registry.track(new THREE.CylinderGeometry(0.036, 0.036, 1.0, 8));
  const scannerLaserMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
  );
  const scannerLaserBeam = new THREE.Mesh(unitBeamGeo, scannerLaserMat);
  root.add(scannerLaserBeam);

  const scanFanGeo = registry.track(new THREE.ConeGeometry(0.42, 1.0, 4, 1, true));
  scanFanGeo.rotateX(Math.PI);
  const scannerScanFanMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );
  const scannerScanFan = new THREE.Mesh(scanFanGeo, scannerScanFanMat);
  root.add(scannerScanFan);

  const scannerReticleMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );
  const scannerReticleRing = new THREE.Mesh(
    registry.track(new THREE.RingGeometry(0.15, 0.24, 18)),
    scannerReticleMat,
  );
  root.add(scannerReticleRing);

  // ===========================================================================
  // 3. PRIMARY NON-HUMAN ACTOR: AUTONOMOUS MAGNETIC CONTAINMENT INTERCEPTOR DRONE
  //    (Obsidian-and-emerald hex-ring security drone gliding along WIT bus rail)
  // ===========================================================================
  const interceptorGroup = new THREE.Group();
  interceptorGroup.name = 'autonomous-magnetic-containment-interceptor-drone';
  interceptorGroup.position.set(0.0, 2.08, 2.65);

  // Machined Obsidian Beveled Hexagonal Core Chassis
  const droneUpperHull = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.34, 0.5, 0.14, 6)),
    obsidianHullMat,
  );
  droneUpperHull.position.y = 0.07;
  interceptorGroup.add(droneUpperHull);

  const droneLowerHull = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.5, 0.3, 0.14, 6)),
    darkArmorMat,
  );
  droneLowerHull.position.y = -0.07;
  interceptorGroup.add(droneLowerHull);

  const droneDorsalCrown = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.22, 0.31, 0.075, 6)),
    titaniumMat,
  );
  droneDorsalCrown.position.y = 0.175;
  interceptorGroup.add(droneDorsalCrown);

  const droneCrestMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#10b981',
      emissiveIntensity: 1.85,
      roughness: 0.16,
      metalness: 0.4,
    }),
  );
  const droneDorsalCrest = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.195, 0.024, 8, 6)),
    droneCrestMat,
  );
  droneDorsalCrest.rotation.x = Math.PI / 2;
  droneDorsalCrest.position.y = 0.22;
  interceptorGroup.add(droneDorsalCrest);

  // Outer Obsidian-and-Emerald Hex-Ring Magnetic Containment Halo (Counter-Rotating)
  const interceptorOuterHex = new THREE.Group();
  interceptorOuterHex.name = 'interceptor-outer-hex-ring';

  const outerHexArmorGeo = registry.track(new THREE.TorusGeometry(0.84, 0.064, 8, 6));
  outerHexArmorGeo.rotateX(Math.PI / 2);
  const outerHexArmor = new THREE.Mesh(outerHexArmorGeo, obsidianHullMat);
  outerHexArmor.scale.set(1.0, 0.64, 1.0);
  interceptorOuterHex.add(outerHexArmor);

  const outerHexCoilGeo = registry.track(new THREE.TorusGeometry(0.75, 0.034, 8, 6));
  outerHexCoilGeo.rotateX(Math.PI / 2);
  const outerHexCoil = new THREE.Mesh(outerHexCoilGeo, droneCrestMat);
  interceptorOuterHex.add(outerHexCoil);

  // 6 Radial Magnetic Emitter Pylons + 6 Emerald Node Tips (2 InstancedMeshes = 2 draw calls!)
  const initMat = new THREE.Matrix4();
  const initPos = new THREE.Vector3();
  const initQuat = new THREE.Quaternion();
  const initScale = new THREE.Vector3(1, 1, 1);
  const yAxis = new THREE.Vector3(0, 1, 0);

  const pylonArmGeo = registry.track(new THREE.BoxGeometry(0.072, 0.055, 0.38));
  const pylonInst = new THREE.InstancedMesh(pylonArmGeo, titaniumMat, 6);
  const pylonTipGeo = registry.track(new THREE.BoxGeometry(0.095, 0.075, 0.095));
  const pylonTipInst = new THREE.InstancedMesh(pylonTipGeo, droneCrestMat, 6);
  for (let p = 0; p < 6; p++) {
    const ang = (p / 6) * Math.PI * 2;
    initPos.set(Math.sin(ang) * 0.62, 0.0, Math.cos(ang) * 0.62);
    initQuat.setFromAxisAngle(yAxis, ang);
    initMat.compose(initPos, initQuat, initScale);
    pylonInst.setMatrixAt(p, initMat);

    initPos.set(Math.sin(ang) * 0.85, 0.015, Math.cos(ang) * 0.85);
    initMat.compose(initPos, initQuat, initScale);
    pylonTipInst.setMatrixAt(p, initMat);
  }
  pylonInst.instanceMatrix.needsUpdate = true;
  pylonTipInst.instanceMatrix.needsUpdate = true;
  interceptorOuterHex.add(pylonInst, pylonTipInst);
  interceptorGroup.add(interceptorOuterHex);

  // Inner High-Speed Counter-Rotating Emerald Magnetic Stabilizer Ring
  const interceptorInnerGyro = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.61, 0.022, 8, 24)),
    droneCrestMat,
  );
  interceptorInnerGyro.rotation.x = Math.PI * 0.44;
  interceptorGroup.add(interceptorInnerGyro);

  // 4 Canted Ducted Mag-Lev Vector Thruster Nacelles (2 InstancedMeshes!)
  const thrusterPodGeo = registry.track(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 10));
  const thrusterPodInst = new THREE.InstancedMesh(thrusterPodGeo, darkArmorMat, 4);
  const thrusterRingGeo = registry.track(new THREE.TorusGeometry(0.102, 0.022, 6, 14));
  thrusterRingGeo.rotateX(Math.PI / 2);
  const droneThrusterMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.9,
    }),
  );
  const thrusterRingInst = new THREE.InstancedMesh(thrusterRingGeo, droneThrusterMat, 4);
  const thrusterOffsets: ReadonlyArray<readonly [number, number]> = [
    [-0.45, -0.38],
    [0.45, -0.38],
    [-0.45, 0.38],
    [0.45, 0.38],
  ];
  for (let i = 0; i < thrusterOffsets.length; i++) {
    const [tx, tz] = thrusterOffsets[i];
    initMat.makeTranslation(tx, -0.09, tz);
    thrusterPodInst.setMatrixAt(i, initMat);
    initMat.makeTranslation(tx, -0.155, tz);
    thrusterRingInst.setMatrixAt(i, initMat);
  }
  thrusterPodInst.instanceMatrix.needsUpdate = true;
  thrusterRingInst.instanceMatrix.needsUpdate = true;
  interceptorGroup.add(thrusterPodInst, thrusterRingInst);

  // Forward Optical LiDAR Visor & Twin Magnetic Containment Fork Prongs (+Z forward)
  const noseCowl = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.36, 0.12, 0.22)),
    obsidianHullMat,
  );
  noseCowl.position.set(0, 0.02, 0.44);
  interceptorGroup.add(noseCowl);

  const noseVisor = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.3, 0.055, 0.06)),
    cyanOpticMat,
  );
  noseVisor.position.set(0, 0.025, 0.54);
  interceptorGroup.add(noseVisor);

  const prongGeo = registry.track(new THREE.BoxGeometry(0.055, 0.05, 0.34));
  const prongTipGeo = registry.track(new THREE.BoxGeometry(0.065, 0.06, 0.07));
  for (const side of [-1, 1] as const) {
    const prong = new THREE.Mesh(prongGeo, titaniumMat);
    prong.position.set(side * 0.22, -0.01, 0.62);
    interceptorGroup.add(prong);

    const prongTip = new THREE.Mesh(prongTipGeo, droneCrestMat);
    prongTip.position.set(side * 0.22, -0.01, 0.8);
    interceptorGroup.add(prongTip);
  }

  // Ventral Fluted-Bronze Magnetic Containment Tether Projector Bell
  const emitterBell = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.18, 0.095, 0.17, 8)),
    bronzeActuatorMat,
  );
  emitterBell.position.set(0, -0.19, 0.08);
  interceptorGroup.add(emitterBell);

  const emitterLens = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.082, 10, 8)),
    droneCrestMat,
  );
  emitterLens.position.set(0, -0.26, 0.1);
  interceptorGroup.add(emitterLens);

  const interceptorEmitterTip = new THREE.Object3D();
  interceptorEmitterTip.position.set(0, -0.24, 0.22);
  interceptorGroup.add(interceptorEmitterTip);

  root.add(interceptorGroup);

  // Blazing Dual-Layer Emerald Containment Tether Beam (Interceptor Drone -> T08 Trap Cage)
  const tetherCoreMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#a7f3d0',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }),
  );
  const tetherBeamCore = new THREE.Mesh(unitBeamGeo, tetherCoreMat);
  root.add(tetherBeamCore);

  const tetherSheathGeo = registry.track(new THREE.CylinderGeometry(0.105, 0.105, 1.0, 8, 1, true));
  const tetherSheathMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );
  const tetherBeamSheath = new THREE.Mesh(tetherSheathGeo, tetherSheathMat);
  root.add(tetherBeamSheath);

  // 3 Animated Magnetic Energy Pulse Rings streaming along the Emerald Tether Beam
  const tetherPulseGeo = registry.track(new THREE.TorusGeometry(0.155, 0.026, 6, 18));
  tetherPulseGeo.rotateX(Math.PI / 2);
  const tetherPulseMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }),
  );
  const tetherPulseRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(tetherPulseGeo, tetherPulseMat);
    root.add(ring);
    tetherPulseRings.push(ring);
  }

  // Telemetry Sync Beam (WASI Console -> Interceptor Drone)
  const consoleLinkMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }),
  );
  const consoleLinkBeam = new THREE.Mesh(unitBeamGeo, consoleLinkMat);
  root.add(consoleLinkBeam);

  // ===========================================================================
  // 4. DEPLOYABLE ELECTROMAGNETIC TRAP CAGE (Snaps directly over T08!)
  // ===========================================================================
  const trapCageGroup = new THREE.Group();
  trapCageGroup.name = 't08-electromagnetic-trap-cage';
  trapCageGroup.position.copy(T08_CAGE_CENTER);

  const trapCageGeo = registry.track(new THREE.CylinderGeometry(1.48, 1.48, 2.74, 6, 1, true));
  const trapCageShellMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  );
  const trapCageShell = new THREE.Mesh(trapCageGeo, trapCageShellMat);
  trapCageGroup.add(trapCageShell);

  const trapCageEdgesGeo = registry.track(new THREE.EdgesGeometry(trapCageGeo));
  const trapCageEdgesMat = registry.track(
    new THREE.LineBasicMaterial({
      color: '#6ee7b7',
      transparent: true,
      opacity: 0.0,
    }),
  );
  const trapCageWireframe = new THREE.LineSegments(trapCageEdgesGeo, trapCageEdgesMat);
  trapCageGroup.add(trapCageWireframe);

  // 6 Vertical Luminous Emerald Field Rails + 12 Hex Corner Lock Nodes + 3 Horizontal Hex Rings (3 InstancedMeshes!)
  const cagePylonGeo = registry.track(new THREE.BoxGeometry(0.068, 2.82, 0.068));
  const cageRailMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.94,
    }),
  );
  const cagePylons = new THREE.InstancedMesh(cagePylonGeo, cageRailMat, 6);
  const cageNodeGeo = registry.track(new THREE.BoxGeometry(0.16, 0.16, 0.16));
  const cageNodeMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#a7f3d0',
    }),
  );
  const cageCornerNodes = new THREE.InstancedMesh(cageNodeGeo, cageNodeMat, 12);
  for (let h = 0; h < 6; h++) {
    const ang = (h / 6) * Math.PI * 2 + Math.PI / 6;
    const hx = Math.cos(ang) * 1.49;
    const hz = Math.sin(ang) * 1.49;
    initPos.set(hx, 0, hz);
    initQuat.setFromAxisAngle(yAxis, -ang);
    initMat.compose(initPos, initQuat, initScale);
    cagePylons.setMatrixAt(h, initMat);

    initPos.set(hx, 1.39, hz);
    initMat.compose(initPos, initQuat, initScale);
    cageCornerNodes.setMatrixAt(h * 2, initMat);

    initPos.set(hx, -1.39, hz);
    initMat.compose(initPos, initQuat, initScale);
    cageCornerNodes.setMatrixAt(h * 2 + 1, initMat);
  }
  cagePylons.instanceMatrix.needsUpdate = true;
  cageCornerNodes.instanceMatrix.needsUpdate = true;

  const cageHexRingGeo = registry.track(new THREE.TorusGeometry(1.49, 0.044, 6, 6));
  cageHexRingGeo.rotateX(Math.PI / 2);
  const cageHexRings = new THREE.InstancedMesh(cageHexRingGeo, cageRailMat, 3);
  const cageRingYs = [-1.36, 0.08, 1.38];
  for (let r = 0; r < cageRingYs.length; r++) {
    initMat.makeTranslation(0, cageRingYs[r], 0);
    cageHexRings.setMatrixAt(r, initMat);
  }
  cageHexRings.instanceMatrix.needsUpdate = true;
  trapCageGroup.add(cagePylons, cageCornerNodes, cageHexRings);

  // Top Magnetic Anchor Receiver Hub on T08 Trap Cage (receives Interceptor Drone tether beam)
  const trapReceiverHub = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.72, 0.06, 6, 6)),
    emeraldCoreMat,
  );
  trapReceiverHub.rotation.x = Math.PI / 2;
  trapReceiverHub.position.y = 1.46;
  trapCageGroup.add(trapReceiverHub);

  // Pulsing Crimson-to-Emerald Quarantine Lock Rings encircling T08
  const outerQuarantineMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#10b981',
      transparent: true,
      opacity: 0.92,
    }),
  );
  const outerQuarantineRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.62, 0.052, 6, 24)),
    outerQuarantineMat,
  );
  outerQuarantineRing.rotation.x = Math.PI / 2;
  outerQuarantineRing.position.y = 0.82;
  trapCageGroup.add(outerQuarantineRing);

  const innerQuarantineMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#f87171',
      transparent: true,
      opacity: 0.9,
    }),
  );
  const innerQuarantineRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.58, 0.044, 6, 24)),
    innerQuarantineMat,
  );
  innerQuarantineRing.rotation.x = Math.PI / 2;
  innerQuarantineRing.position.y = -0.58;
  trapCageGroup.add(innerQuarantineRing);

  // Trapped Internal OOB Escape Anomaly Core strictly inside T08 (cannot breach PROT_NONE!)
  const anomalyCoreMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#ff3b5c',
      transparent: true,
      opacity: 0.0,
    }),
  );
  const trappedAnomalyCore = new THREE.Mesh(
    registry.track(new THREE.OctahedronGeometry(0.28, 0)),
    anomalyCoreMat,
  );
  trappedAnomalyCore.position.set(0, 0.46, 0);
  trapCageGroup.add(trappedAnomalyCore);

  root.add(trapCageGroup);

  // ===========================================================================
  // 5. MECHANICAL PROT_NONE BLAST-SHUTTER & GUARD-PAGE LOCK COLLAR ON T08
  // ===========================================================================
  const blastShutterGroup = new THREE.Group();
  blastShutterGroup.name = 't08-prot-none-blast-shutter';
  blastShutterGroup.position.copy(T08_SHUTTER_CENTER);

  // Continuous Brushed-Titanium Outer Actuator Rail Ring anchoring all 6 hydraulic pistons
  const shutterOuterRail = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.42, 0.055, 8, 24)),
    titaniumMat,
  );
  shutterOuterRail.rotation.x = Math.PI / 2;
  blastShutterGroup.add(shutterOuterRail);

  const shutterJawGeo = registry.track(new THREE.BoxGeometry(0.68, 0.28, 0.16));
  const blastShutterJaws = new THREE.InstancedMesh(shutterJawGeo, darkArmorMat, 6);

  const shutterLockStripGeo = registry.track(new THREE.BoxGeometry(0.6, 0.095, 0.2));
  const shutterLockMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#34d399',
    }),
  );
  const blastShutterLocks = new THREE.InstancedMesh(shutterLockStripGeo, shutterLockMat, 6);

  const shutterPistonGeo = registry.track(new THREE.BoxGeometry(0.12, 0.12, 0.34));
  const blastShutterPistons = new THREE.InstancedMesh(shutterPistonGeo, bronzeActuatorMat, 6);

  const shutterCollarRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.16, 0.048, 6, 24)),
    shutterLockMat,
  );
  shutterCollarRing.rotation.x = Math.PI / 2;
  blastShutterGroup.add(blastShutterJaws, blastShutterLocks, blastShutterPistons, shutterCollarRing);
  root.add(blastShutterGroup);

  // ===========================================================================
  // 6. AMBER FUEL-THROTTLE CLAMPS (T07 + T08), COLD-START BEAMS & ZERO-ESCAPE CROWN
  // ===========================================================================
  const fuelClampMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 1.55,
      roughness: 0.24,
      metalness: 0.7,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const t07ClampUpper = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.34, 0.065, 8, 28)),
    fuelClampMat,
  );
  t07ClampUpper.rotation.x = Math.PI / 2;
  t07ClampUpper.position.set(T07_CENTER.x, T07_CENTER.y + 0.54, T07_CENTER.z);
  root.add(t07ClampUpper);

  const t07ClampLower = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.34, 0.065, 8, 28)),
    fuelClampMat,
  );
  t07ClampLower.rotation.x = Math.PI / 2;
  t07ClampLower.position.set(T07_CENTER.x, T07_CENTER.y - 0.54, T07_CENTER.z);
  root.add(t07ClampLower);

  const t08FuelCollar = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.48, 0.055, 8, 24)),
    fuelClampMat,
  );
  t08FuelCollar.rotation.x = Math.PI / 2;
  t08FuelCollar.position.set(T08_CAGE_CENTER.x, T08_CAGE_CENTER.y, T08_CAGE_CENTER.z);
  root.add(t08FuelCollar);

  // 4 Sweeping Cyan Corridor Cold-Start Arch Halos
  const launchArchGeo = registry.track(new THREE.TorusGeometry(1.92, 0.038, 8, 28, Math.PI));
  const launchArchMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  const launchArches: THREE.Mesh[] = [];
  for (let a = 0; a < 4; a++) {
    const arch = new THREE.Mesh(launchArchGeo, launchArchMat);
    arch.position.set(0, 0.12, -8.0 + a * 4.0);
    root.add(arch);
    launchArches.push(arch);
  }

  // 8 Vertical Pod Cold-Start Spin-Up Halo Rings (1 InstancedMesh across all 8 chambers!)
  const podHaloGeo = registry.track(new THREE.TorusGeometry(1.24, 0.035, 8, 24));
  podHaloGeo.rotateX(Math.PI / 2);
  const podHaloMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  const podHaloInstanced = new THREE.InstancedMesh(podHaloGeo, podHaloMat, 8);
  root.add(podHaloInstanced);

  // 16 Memory-Guard Rail Pulses sweeping down central trench & outer deck guard lines
  const railPulseGeo = registry.track(new THREE.BoxGeometry(0.085, 0.055, 1.24));
  const railPulseMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.92,
    }),
  );
  const railPulseInstanced = new THREE.InstancedMesh(railPulseGeo, railPulseMat, 16);
  root.add(railPulseInstanced);

  // Emerald Zero-Escape Isolation Integrity Crown above Corridor Centerline
  const crownGroup = new THREE.Group();
  crownGroup.name = 'zero-escape-integrity-crown';
  crownGroup.position.copy(CROWN_CENTER);

  const crownMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#10b981',
      emissiveIntensity: 1.7,
      roughness: 0.18,
      metalness: 0.45,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const crownOuterRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.36, 0.048, 8, 8)),
    crownMat,
  );
  crownOuterRing.rotation.x = Math.PI / 2;
  crownGroup.add(crownOuterRing);

  const crownInnerHex = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.88, 0.036, 8, 6)),
    crownMat,
  );
  crownInnerHex.rotation.x = Math.PI / 2;
  crownInnerHex.position.y = 0.14;
  crownGroup.add(crownInnerHex);

  const spireGeo = registry.track(new THREE.ConeGeometry(0.068, 0.34, 4));
  const spireInstanced = new THREE.InstancedMesh(spireGeo, crownMat, 8);
  for (let s = 0; s < 8; s++) {
    const ang = (s / 8) * Math.PI * 2;
    initMat.makeTranslation(Math.cos(ang) * 1.32, 0.18, Math.sin(ang) * 1.32);
    spireInstanced.setMatrixAt(s, initMat);
  }
  spireInstanced.instanceMatrix.needsUpdate = true;
  crownGroup.add(spireInstanced);
  root.add(crownGroup);

  // Overhead Gantry Emerald Integrity Bars (1 InstancedMesh = 1 draw call!)
  const gantryCrownBarGeo = registry.track(new THREE.BoxGeometry(5.6, 0.075, 0.12));
  const gantryCrownBarMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.18,
    }),
  );
  const gantryCrownBars = new THREE.InstancedMesh(
    gantryCrownBarGeo,
    gantryCrownBarMat,
    GANTRY_Z_STATIONS.length,
  );
  for (let g = 0; g < GANTRY_Z_STATIONS.length; g++) {
    initMat.makeTranslation(0, 6.46, GANTRY_Z_STATIONS[g]);
    gantryCrownBars.setMatrixAt(g, initMat);
  }
  gantryCrownBars.instanceMatrix.needsUpdate = true;
  root.add(gantryCrownBars);

  // ===========================================================================
  // PRE-ALLOCATED ANIMATION SCRATCH STATE (ZERO ALLOCATIONS IN update()!)
  // ===========================================================================
  const upAxis = new THREE.Vector3(0, 1, 0);
  const scratchMat = new THREE.Matrix4();
  const scratchPos = new THREE.Vector3();
  const scratchScale = new THREE.Vector3(1, 1, 1);
  const scratchQuat = new THREE.Quaternion();
  const scratchDir = new THREE.Vector3();
  const scratchMid = new THREE.Vector3();
  const scratchDroneEmitter = new THREE.Vector3();
  const scratchDroneCenter = new THREE.Vector3();
  const scratchScannerTip = new THREE.Vector3();
  const scratchScanTarget = new THREE.Vector3();
  const scratchScanFanEnd = new THREE.Vector3();

  const colorCrimson = new THREE.Color('#ff3b30');
  const colorEmerald = new THREE.Color('#10b981');
  const colorAmber = new THREE.Color('#fbbf24');
  const colorCyan = new THREE.Color('#38bdf8');
  const scratchMixedColor = new THREE.Color();

  // Smoothed damped kinematics state for crisp, fluid transitions
  let smoothDroneX = 0.0;
  let smoothDroneY = 2.08;
  let smoothDroneZ = 2.65;
  let smoothDroneYaw = 0.0;
  let smoothCageDeploy = 0.0;
  let smoothCageOpacity = 0.0;
  let smoothShutterClosure = 0.06;
  let smoothScannerYaw = 1.45;
  let smoothScannerShoulder = -0.24;
  let smoothScannerElbow = 1.08;
  let smoothScanX = 2.85;
  let smoothScanY = 2.0;
  let smoothScanZ = 2.0;
  let smoothFuelClamp = 0.12;
  let smoothCrownGlow = 0.16;

  let simTimeSec = 0;

  return {
    root,
    setOverheadVisible(visible: boolean) {
      gantryCrownBars.visible = visible;
    },
    update(dt, elapsedSec, phase, phaseElapsedSec, motionPaused) {
      const safeDt = Math.min(0.05, Math.max(0, dt));
      if (!motionPaused) {
        simTimeSec += safeDt;
      }
      const animT = motionPaused ? simTimeSec : elapsedSec;
      const pose = evaluateHypervisorChoreography(phase, phaseElapsedSec, animT);

      // 1. Update Illuminated WASI Console & Deck Pad Phase Accents
      if (phase === 'rogue-intercept') {
        lockPadMat.color.copy(colorCrimson);
        lockPadMat.emissive.copy(colorCrimson);
        padEdgeMat.color.copy(colorEmerald);
        padEdgeMat.emissive.copy(colorEmerald);
        fuelBarMat.color.copy(colorCrimson).lerp(colorEmerald, pose.quarantineRingEmeraldMix);
        consoleHoloMat.color.copy(colorEmerald);
        scannerAccentMat.color.copy(colorCrimson).lerp(colorEmerald, pose.quarantineRingEmeraldMix);
        scannerAccentMat.emissive.copy(scannerAccentMat.color);
        scannerLaserMat.color.copy(scannerAccentMat.color);
        scannerScanFanMat.color.copy(colorEmerald);
        scannerReticleMat.color.copy(colorCrimson);
      } else if (phase === 'fuel-throttle') {
        lockPadMat.color.copy(colorAmber);
        lockPadMat.emissive.copy(colorAmber);
        padEdgeMat.color.copy(colorAmber);
        padEdgeMat.emissive.copy(colorAmber);
        fuelBarMat.color.copy(colorAmber);
        consoleHoloMat.color.copy(colorAmber);
        scannerAccentMat.color.copy(colorAmber);
        scannerAccentMat.emissive.copy(colorAmber);
        scannerLaserMat.color.copy(colorAmber);
        scannerScanFanMat.color.copy(colorAmber);
        scannerReticleMat.color.copy(colorAmber);
      } else if (phase === 'zero-escape') {
        lockPadMat.color.copy(colorEmerald);
        lockPadMat.emissive.copy(colorEmerald);
        padEdgeMat.color.copy(colorEmerald);
        padEdgeMat.emissive.copy(colorEmerald);
        fuelBarMat.color.copy(colorEmerald);
        consoleHoloMat.color.copy(colorEmerald);
        scannerAccentMat.color.copy(colorEmerald);
        scannerAccentMat.emissive.copy(colorEmerald);
        scannerLaserMat.color.copy(colorEmerald);
        scannerScanFanMat.color.copy(colorEmerald);
        scannerReticleMat.color.copy(colorEmerald);
      } else {
        lockPadMat.color.copy(colorCyan);
        lockPadMat.emissive.copy(colorCyan);
        padEdgeMat.color.copy(colorCyan);
        padEdgeMat.emissive.copy(colorCyan);
        fuelBarMat.color.copy(colorCyan);
        consoleHoloMat.color.copy(colorCyan);
        scannerAccentMat.color.copy(colorCyan);
        scannerAccentMat.emissive.copy(colorCyan);
        scannerLaserMat.color.copy(colorCyan);
        scannerScanFanMat.color.copy(colorCyan);
        scannerReticleMat.color.copy(colorCyan);
      }

      for (let b = 0; b < fuelBars.length; b++) {
        const wave = 0.82 + 0.18 * Math.sin(animT * 3.4 + b * 0.72);
        const hRatio = Math.max(0.08, Math.min(1.0, pose.consoleFuelLevel * wave));
        fuelBars[b].scale.y = hRatio;
        fuelBars[b].position.y = -0.18 + hRatio * 0.16;
      }
      if (!motionPaused) {
        consoleHoloRing.rotation.z += safeDt * 1.4;
      }

      // 2. Primary Non-Human Actor: Autonomous Magnetic Containment Interceptor Drone
      smoothDroneX = dampValue(smoothDroneX, pose.interceptorPos.x, 10.5, safeDt);
      smoothDroneY = dampValue(smoothDroneY, pose.interceptorPos.y, 10.5, safeDt);
      smoothDroneZ = dampValue(smoothDroneZ, pose.interceptorPos.z, 10.5, safeDt);
      smoothDroneYaw = dampValue(smoothDroneYaw, pose.interceptorYaw, 9.5, safeDt);

      interceptorGroup.position.set(smoothDroneX, smoothDroneY, smoothDroneZ);
      interceptorGroup.rotation.set(pose.interceptorPitch, smoothDroneYaw, pose.interceptorBankZ);
      if (!motionPaused) {
        interceptorOuterHex.rotation.y += safeDt * pose.interceptorHexSpinSpeed * 0.65;
        interceptorInnerGyro.rotation.z -= safeDt * pose.interceptorHexSpinSpeed * 1.45;
      }
      droneCrestMat.emissiveIntensity = 1.25 + pose.interceptorThrusterGlow * 0.95;
      droneThrusterMat.opacity = 0.55 + pose.interceptorThrusterGlow * 0.42;

      interceptorEmitterTip.updateWorldMatrix(true, false);
      interceptorEmitterTip.getWorldPosition(scratchDroneEmitter);
      scratchDroneCenter.set(smoothDroneX, smoothDroneY, smoothDroneZ);

      // Emerald Containment Tether Beam & Streaming Magnetic Lock Pulse Rings (Drone -> T08 Cage)
      const tetherVisible = pose.tetherBeamOpacity > 0.04;
      tetherBeamCore.visible = tetherVisible;
      tetherBeamSheath.visible = tetherVisible;
      tetherCoreMat.opacity = pose.tetherBeamOpacity;
      tetherSheathMat.opacity = pose.tetherBeamOpacity * 0.42;
      tetherPulseMat.opacity = pose.tetherBeamOpacity * 0.95;

      if (tetherVisible) {
        orientCylinderBetween(
          tetherBeamCore,
          scratchDroneEmitter,
          T08_CAGE_RECEIVER,
          upAxis,
          scratchDir,
          scratchMid,
          scratchQuat,
          1.05,
        );
        orientCylinderBetween(
          tetherBeamSheath,
          scratchDroneEmitter,
          T08_CAGE_RECEIVER,
          upAxis,
          scratchDir,
          scratchMid,
          scratchQuat,
          1.0 + 0.16 * Math.sin(animT * 9.0),
        );

        scratchDir.subVectors(T08_CAGE_RECEIVER, scratchDroneEmitter);
        const beamLen = Math.max(0.01, scratchDir.length());
        scratchDir.multiplyScalar(1 / beamLen);
        scratchQuat.setFromUnitVectors(upAxis, scratchDir);

        for (let r = 0; r < tetherPulseRings.length; r++) {
          const pulseFrac = ((animT * 1.35 + r / tetherPulseRings.length) % 1 + 1) % 1;
          tetherPulseRings[r].visible = true;
          tetherPulseRings[r].position
            .copy(scratchDroneEmitter)
            .addScaledVector(scratchDir, beamLen * pulseFrac);
          tetherPulseRings[r].quaternion.copy(scratchQuat);
          const ringScale = 0.72 + 0.42 * Math.sin(pulseFrac * Math.PI);
          tetherPulseRings[r].scale.setScalar(ringScale);
        }
      } else {
        for (let r = 0; r < tetherPulseRings.length; r++) {
          tetherPulseRings[r].visible = false;
        }
      }

      // WASI Console Telemetry Sync Beam -> Interceptor Drone
      const linkVisible = pose.consoleLinkOpacity > 0.05;
      consoleLinkBeam.visible = linkVisible;
      consoleLinkMat.opacity = pose.consoleLinkOpacity * 0.65;
      consoleLinkMat.color.copy(phase === 'fuel-throttle' ? colorAmber : colorEmerald);
      if (linkVisible) {
        orientCylinderBetween(
          consoleLinkBeam,
          CONSOLE_EMITTER,
          scratchDroneCenter,
          upAxis,
          scratchDir,
          scratchMid,
          scratchQuat,
          0.65,
        );
      }

      // 3. Secondary Non-Human Actor: Articulated WASI Capability-Gate Scanner Arm
      smoothScannerYaw = dampValue(smoothScannerYaw, pose.scannerYaw, 8.5, safeDt);
      smoothScannerShoulder = dampValue(smoothScannerShoulder, pose.scannerShoulderPitch, 8.5, safeDt);
      smoothScannerElbow = dampValue(smoothScannerElbow, pose.scannerElbowPitch, 8.5, safeDt);
      smoothScanX = dampValue(smoothScanX, pose.scannerTargetPos.x, 10.0, safeDt);
      smoothScanY = dampValue(smoothScanY, pose.scannerTargetPos.y, 10.0, safeDt);
      smoothScanZ = dampValue(smoothScanZ, pose.scannerTargetPos.z, 10.0, safeDt);

      scannerYawPivot.rotation.y = smoothScannerYaw;
      scannerLowerPivot.rotation.x = smoothScannerShoulder;
      scannerForearmPivot.rotation.x = smoothScannerElbow;
      // Keep optical head level-to-target along forearm tip
      scannerHeadGroup.rotation.x = -(smoothScannerShoulder + smoothScannerElbow) * 0.85;

      scannerLensTip.updateWorldMatrix(true, false);
      scannerLensTip.getWorldPosition(scratchScannerTip);
      scratchScanTarget.set(smoothScanX, smoothScanY, smoothScanZ);

      const laserVisible = pose.scannerLaserOpacity > 0.04;
      scannerLaserBeam.visible = laserVisible;
      scannerLaserMat.opacity = pose.scannerLaserOpacity * 0.92;
      scannerReticleRing.visible = laserVisible;
      scannerReticleMat.opacity = pose.scannerLaserOpacity * 0.95;

      if (laserVisible) {
        orientCylinderBetween(
          scannerLaserBeam,
          scratchScannerTip,
          scratchScanTarget,
          upAxis,
          scratchDir,
          scratchMid,
          scratchQuat,
          1.05,
        );
        scannerReticleRing.position.copy(scratchScanTarget);
        scannerReticleRing.lookAt(scratchScannerTip);
        const reticlePulse = 0.88 + 0.22 * Math.sin(animT * 6.5);
        scannerReticleRing.scale.setScalar(reticlePulse);
      }

      const fanVisible = pose.scannerScanFanOpacity > 0.04;
      scannerScanFan.visible = fanVisible;
      scannerScanFanMat.opacity = pose.scannerScanFanOpacity * 0.55;
      if (fanVisible) {
        scratchScanFanEnd.lerpVectors(scratchScannerTip, scratchScanTarget, 0.72);
        orientCylinderBetween(
          scannerScanFan,
          scratchScannerTip,
          scratchScanFanEnd,
          upAxis,
          scratchDir,
          scratchMid,
          scratchQuat,
          1.0,
        );
        scannerScanFan.scale.x = 1.65;
        scannerScanFan.scale.z = 0.14;
      }

      // 4. Deployable Electromagnetic Trap Cage Over T08
      smoothCageDeploy = dampValue(smoothCageDeploy, pose.trapCageDeploy, 14.0, safeDt);
      smoothCageOpacity = dampValue(smoothCageOpacity, pose.trapCageOpacity, 12.0, safeDt);
      const cageActive = smoothCageDeploy > 0.04;
      trapCageGroup.visible = cageActive;
      if (cageActive) {
        const xyScale = 0.84 + smoothCageDeploy * 0.16;
        trapCageGroup.scale.set(xyScale, Math.max(0.12, smoothCageDeploy), xyScale);
        trapCageGroup.position.y = T08_CAGE_CENTER.y + (1 - smoothCageDeploy) * 0.85;
        trapCageShellMat.opacity = Math.min(0.28, smoothCageOpacity * 0.92);
        trapCageEdgesMat.opacity = smoothCageDeploy * (0.62 + pose.trapCageEdgeGlow * 0.38);

        if (!motionPaused) {
          outerQuarantineRing.rotation.z += safeDt * pose.quarantineRingSpeed;
          innerQuarantineRing.rotation.z -= safeDt * pose.quarantineRingSpeed * 1.35;
          trapReceiverHub.rotation.z += safeDt * 1.6;
        }
        scratchMixedColor.copy(colorCrimson).lerp(colorEmerald, pose.quarantineRingEmeraldMix);
        outerQuarantineMat.color.copy(scratchMixedColor);

        scratchMixedColor.copy(colorEmerald).lerp(colorCrimson, 1 - pose.quarantineRingEmeraldMix);
        innerQuarantineMat.color.copy(scratchMixedColor);

        trappedAnomalyCore.visible = pose.anomalyThreatIntensity > 0.06;
        anomalyCoreMat.opacity = pose.anomalyThreatIntensity * 0.95;
        if (!motionPaused && trappedAnomalyCore.visible) {
          trappedAnomalyCore.rotation.y += safeDt * 5.2;
          trappedAnomalyCore.rotation.x += safeDt * 3.8;
        }
        const anomalyScale = 0.55 + pose.anomalyThreatIntensity * 0.65;
        trappedAnomalyCore.scale.setScalar(anomalyScale);
      }

      // 5. Mechanical PROT_NONE Blast-Shutter & Guard-Page Lock Collar on T08
      smoothShutterClosure = dampValue(smoothShutterClosure, pose.blastShutterClosure, 12.5, safeDt);
      const jawRadius = 1.28 - smoothShutterClosure * 0.21;
      const lockRadius = jawRadius;
      const pistonRadius = (jawRadius + 1.42) * 0.5;

      if (phase === 'fuel-throttle') {
        scratchMixedColor.copy(colorEmerald).lerp(colorAmber, 0.72);
      } else {
        scratchMixedColor.copy(colorEmerald).lerp(colorCrimson, pose.blastShutterAlertMix);
      }
      shutterLockMat.color.copy(scratchMixedColor);

      for (let j = 0; j < 6; j++) {
        const ang = (j / 6) * Math.PI * 2 + Math.PI / 6;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        scratchQuat.setFromAxisAngle(upAxis, -ang + Math.PI / 2);

        scratchPos.set(cosA * jawRadius, 0, sinA * jawRadius);
        scratchScale.set(1, 1, 1);
        scratchMat.compose(scratchPos, scratchQuat, scratchScale);
        blastShutterJaws.setMatrixAt(j, scratchMat);

        scratchPos.set(cosA * lockRadius, 0, sinA * lockRadius);
        scratchMat.compose(scratchPos, scratchQuat, scratchScale);
        blastShutterLocks.setMatrixAt(j, scratchMat);

        scratchPos.set(cosA * pistonRadius, 0, sinA * pistonRadius);
        scratchMat.compose(scratchPos, scratchQuat, scratchScale);
        blastShutterPistons.setMatrixAt(j, scratchMat);
      }
      blastShutterJaws.instanceMatrix.needsUpdate = true;
      blastShutterLocks.instanceMatrix.needsUpdate = true;
      blastShutterPistons.instanceMatrix.needsUpdate = true;
      shutterCollarRing.scale.setScalar(1.04 - smoothShutterClosure * 0.12);

      // 6. Amber Instruction-Fuel Limiter Clamps (T07 + T08)
      smoothFuelClamp = dampValue(smoothFuelClamp, pose.fuelClampTightness, 7.5, safeDt);
      const clampVisible = pose.fuelClampGlow > 0.24;
      t07ClampUpper.visible = clampVisible;
      t07ClampLower.visible = clampVisible;
      t08FuelCollar.visible = clampVisible && cageActive;

      const t07Scale = 1.18 - smoothFuelClamp * 0.24;
      const t07Spread = 0.68 - smoothFuelClamp * 0.36;
      t07ClampUpper.scale.setScalar(t07Scale);
      t07ClampLower.scale.setScalar(t07Scale);
      t07ClampUpper.position.y = T07_CENTER.y + t07Spread;
      t07ClampLower.position.y = T07_CENTER.y - t07Spread;
      t08FuelCollar.scale.setScalar(1.08 - smoothFuelClamp * 0.14);
      fuelClampMat.emissiveIntensity = 0.35 + pose.fuelClampGlow * 1.65;
      fuelClampMat.opacity = 0.25 + pose.fuelClampGlow * 0.72;

      // 7. Cold-Start Micro-VM Launch Beams & Pod Spin-Up Halos
      launchArchMat.opacity = pose.coldStartBeamIntensity * 0.75;
      podHaloMat.opacity = pose.coldStartBeamIntensity * 0.82;
      if (phase === 'zero-escape') {
        launchArchMat.color.copy(colorEmerald);
        podHaloMat.color.copy(colorEmerald);
      } else {
        launchArchMat.color.copy(colorCyan);
        podHaloMat.color.copy(colorCyan);
      }
      for (let a = 0; a < launchArches.length; a++) {
        const zProgress = ((animT * pose.coldStartWaveSpeed * 0.14 + a * 0.25) % 1 + 1) % 1;
        launchArches[a].position.z = -8.6 + zProgress * 16.4;
        launchArches[a].visible = pose.coldStartBeamIntensity > 0.12;
      }

      for (let c = 0; c < CHAMBER_POSITIONS.length; c++) {
        const slot = CHAMBER_POSITIONS[c];
        const liftProg = ((animT * pose.coldStartWaveSpeed * 0.36 + c * 0.125) % 1 + 1) % 1;
        const hy = 0.45 + liftProg * 2.52;
        const ringScale =
          pose.coldStartBeamIntensity > 0.12 ? 0.96 + 0.08 * Math.sin(liftProg * Math.PI) : 0.0001;
        scratchPos.set(slot.x, hy, slot.z);
        scratchQuat.identity();
        scratchScale.set(ringScale, ringScale, ringScale);
        scratchMat.compose(scratchPos, scratchQuat, scratchScale);
        podHaloInstanced.setMatrixAt(c, scratchMat);
      }
      podHaloInstanced.instanceMatrix.needsUpdate = true;

      // 8. Memory-Guard Rail Pulses along Central Trench & Outer Guard Lines
      railPulseMat.color.set(pose.railColorHex);
      for (let r = 0; r < 16; r++) {
        const lane = r % 4;
        const rx = lane === 0 ? -1.18 : lane === 1 ? 1.18 : lane === 2 ? -5.35 : 5.35;
        const ry = lane < 2 ? 0.14 : 0.12;
        const slotInLane = Math.floor(r / 4);
        const railPhase =
          ((animT * pose.railPulseSpeed * 0.12 + slotInLane * 0.25 + lane * 0.07) % 1 + 1) % 1;
        const rz = -9.0 + railPhase * 17.6;
        scratchMat.makeTranslation(rx, ry, rz);
        railPulseInstanced.setMatrixAt(r, scratchMat);
      }
      railPulseInstanced.instanceMatrix.needsUpdate = true;

      // 9. Emerald Zero-Escape Isolation Integrity Crown & Overhead Corridor Illumination
      smoothCrownGlow = dampValue(smoothCrownGlow, pose.zeroEscapeCrownGlow, 6.5, safeDt);
      crownGroup.position.y = CROWN_CENTER.y + pose.zeroEscapeCrownLift;
      if (!motionPaused) {
        crownOuterRing.rotation.z += safeDt * 0.65;
        crownInnerHex.rotation.z -= safeDt * 1.15;
        spireInstanced.rotation.y += safeDt * 0.45;
      }
      const crownScale = 0.72 + smoothCrownGlow * 0.36;
      crownGroup.scale.setScalar(crownScale);
      crownMat.opacity = 0.22 + smoothCrownGlow * 0.76;
      crownMat.emissiveIntensity = 0.5 + smoothCrownGlow * 1.9;
      gantryCrownBarMat.opacity = 0.08 + smoothCrownGlow * 0.78;
    },
  };
}
