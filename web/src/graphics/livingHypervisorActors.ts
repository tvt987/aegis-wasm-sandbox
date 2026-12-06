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

const OPERATOR_BASE_POS = new THREE.Vector3(-1.26, 0.08, 4.18);
const CONSOLE_BASE_POS = new THREE.Vector3(-1.46, 0.08, 3.12);
const CAGE_CENTER = new THREE.Vector3(0.48, 1.78, 2.35);
const T08_ORIGIN = new THREE.Vector3(3.25, 2.15, 5.55);
const T07_CENTER = new THREE.Vector3(3.25, 2.02, 1.85);
const CONSOLE_EMITTER = new THREE.Vector3(-1.02, 1.48, 3.05);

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

function orientBeamBetween(
  mesh: THREE.Mesh,
  start: THREE.Vector3,
  end: THREE.Vector3,
  upAxis: THREE.Vector3,
  scratchDir: THREE.Vector3,
  scratchMid: THREE.Vector3,
  scratchQuat: THREE.Quaternion,
): void {
  scratchDir.subVectors(end, start);
  const len = Math.max(0.01, scratchDir.length());
  scratchMid.addVectors(start, end).multiplyScalar(0.5);
  mesh.position.copy(scratchMid);
  scratchDir.multiplyScalar(1 / len);
  scratchQuat.setFromUnitVectors(upAxis, scratchDir);
  mesh.quaternion.copy(scratchQuat);
  mesh.scale.set(1, len, 1);
}

export interface LivingHypervisorActorsRig {
  readonly root: THREE.Group;
  update(
    dt: number,
    elapsedSec: number,
    phase: HypervisorActivityPhaseId,
    phaseElapsedSec: number,
    motionPaused: boolean,
  ): void;
}

/**
 * Wave 18 Living World 3D Actors for the Aegis Wasm Hypervisor Isolation Corridor:
 * - Sculpted 3D Security Hypervisor Operator (open bright smiling face, 3D eyes/catchlights,
 *   arched brows, cyan AR glasses, back-tilted hair NEVER covering face, dark graphite jacket
 *   with emerald shoulder insignia) at an illuminated WASI Capability & Fuel Meter Console.
 * - Sleek crimson triangular Rogue Payload Intruder Drone intercepted & locked inside a
 *   translucent Emerald Containment Barrier Cube with pulsing red-to-emerald quarantine rings.
 * - Amber instruction-fuel limiter clamps, cyan Cold-Start micro-VM launch beams,
 *   memory-guard rail pulses, and an overhead Emerald Zero-Escape Isolation Integrity Crown.
 *
 * Performance & safety invariants:
 * - ZERO PointLights (pure emissive + scene HemisphereLight/DirectionalLight + PMREM).
 * - ZERO per-frame allocations inside update().
 * - 100% DisposableRegistry tracked geometries, materials, and DataTextures.
 */
export function createLivingHypervisorActors(
  registry: DisposableRegistry,
): LivingHypervisorActorsRig {
  const root = new THREE.Group();
  root.name = 'living-hypervisor-actors-root';

  // Shared materials (tracked for full cleanup on dispose)
  const darkMetalMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#182234',
      roughness: 0.38,
      metalness: 0.78,
    }),
  );
  const titaniumTrimMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#94a3b8',
      roughness: 0.3,
      metalness: 0.85,
    }),
  );
  const skinMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#f5c9a8',
      emissive: '#3d2214',
      emissiveIntensity: 0.22,
      roughness: 0.56,
      metalness: 0.04,
    }),
  );
  const hairMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#1b1e2b',
      roughness: 0.54,
      metalness: 0.14,
    }),
  );
  const jacketMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#1e2b3f',
      roughness: 0.46,
      metalness: 0.26,
    }),
  );
  const trouserMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#172133',
      roughness: 0.62,
      metalness: 0.14,
    }),
  );
  const bootMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.48,
      metalness: 0.35,
    }),
  );
  const collarMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#dbeafe',
      emissive: '#1e3a8a',
      emissiveIntensity: 0.2,
      roughness: 0.5,
      metalness: 0.1,
    }),
  );
  const emeraldInsigniaMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#10b981',
      emissiveIntensity: 1.35,
      roughness: 0.24,
      metalness: 0.45,
    }),
  );
  const cyanGlowMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.35,
    }),
  );
  const scleraMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#e2e8f0',
      emissiveIntensity: 0.32,
      roughness: 0.2,
      metalness: 0.0,
    }),
  );
  const irisMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#101d35',
      roughness: 0.18,
      metalness: 0.12,
    }),
  );
  const catchlightMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
    }),
  );
  const browMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#231b1a',
      roughness: 0.65,
      metalness: 0.05,
    }),
  );
  const smileMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#c96259',
      emissive: '#591c1c',
      emissiveIntensity: 0.18,
      roughness: 0.45,
      metalness: 0.02,
    }),
  );
  const arLensMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.25,
      roughness: 0.1,
      metalness: 0.25,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  const arRimMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#67e8f9',
    }),
  );

  // ===========================================================================
  // 1. SECURITY GATE DECK PAD (grounds Operator + WASI Capability Console cleanly)
  // ===========================================================================
  const deckPadGroup = new THREE.Group();
  deckPadGroup.position.set(-1.44, 0.04, 3.66);
  const padBase = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.12, 0.08, 2.18)),
    darkMetalMat,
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
    registry.track(new THREE.BoxGeometry(0.06, 0.09, 2.12)),
    padEdgeMat,
  );
  padStripFront.position.set(0.55, 0.005, 0);
  deckPadGroup.add(padStripFront);

  const padStripBack = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.08, 0.09, 0.05)),
    padEdgeMat,
  );
  padStripBack.position.set(0, 0.005, 1.07);
  deckPadGroup.add(padStripBack);
  root.add(deckPadGroup);

  // ===========================================================================
  // 2. SCULPTED 3D SECURITY HYPERVISOR OPERATOR
  // ===========================================================================
  const operatorRoot = new THREE.Group();
  operatorRoot.name = 'security-hypervisor-operator';
  operatorRoot.position.copy(OPERATOR_BASE_POS);
  // Subtle angle toward Hero Camera + Containment Bay for clear 3/4-frontal smiling view
  operatorRoot.rotation.y = 0.22;

  const bootGeo = registry.track(new THREE.BoxGeometry(0.145, 0.13, 0.25));
  const bootTrimGeo = registry.track(new THREE.BoxGeometry(0.152, 0.03, 0.26));
  const legGeo = registry.track(new THREE.CylinderGeometry(0.072, 0.062, 0.82, 10));
  const kneePadGeo = registry.track(new THREE.BoxGeometry(0.11, 0.12, 0.06));

  for (const side of [-1, 1] as const) {
    const legX = side * 0.122;
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(legX, 0.065, 0.035);
    boot.castShadow = true;
    operatorRoot.add(boot);

    const bootTrim = new THREE.Mesh(bootTrimGeo, cyanGlowMat);
    bootTrim.position.set(legX, 0.03, 0.035);
    operatorRoot.add(bootTrim);

    const leg = new THREE.Mesh(legGeo, trouserMat);
    leg.position.set(legX, 0.53, 0);
    leg.castShadow = true;
    operatorRoot.add(leg);

    const kneePad = new THREE.Mesh(kneePadGeo, darkMetalMat);
    kneePad.position.set(legX, 0.52, 0.06);
    operatorRoot.add(kneePad);
  }

  // Pelvis & Tactical Belt
  const pelvis = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.195, 0.185, 0.14, 12)),
    trouserMat,
  );
  pelvis.scale.set(1.12, 1.0, 0.72);
  pelvis.position.y = 0.96;
  operatorRoot.add(pelvis);

  const belt = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.205, 0.205, 0.065, 12)),
    bootMat,
  );
  belt.scale.set(1.12, 1.0, 0.75);
  belt.position.y = 1.01;
  operatorRoot.add(belt);

  const beltBuckle = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.085, 0.055, 0.04)),
    titaniumTrimMat,
  );
  beltBuckle.position.set(0, 1.01, 0.155);
  operatorRoot.add(beltBuckle);

  // Upper Torso Pivot (breathing + natural torso turn)
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 1.03, 0);
  operatorRoot.add(torsoPivot);

  const jacketCore = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.245, 0.195, 0.56, 12)),
    jacketMat,
  );
  jacketCore.scale.set(1.14, 1.0, 0.7);
  jacketCore.position.y = 0.28;
  jacketCore.castShadow = true;
  torsoPivot.add(jacketCore);

  // Inner light-ice tech collar framing the face & neck cleanly
  const techCollar = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.115, 0.145, 0.1, 12)),
    collarMat,
  );
  techCollar.position.y = 0.55;
  torsoPivot.add(techCollar);

  // Front vertical emerald zipper accent + metallic security crest
  const chestZip = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.024, 0.44, 0.025)),
    emeraldInsigniaMat,
  );
  chestZip.position.set(0, 0.29, 0.165);
  torsoPivot.add(chestZip);

  const chestBadge = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.088, 0.052, 0.024)),
    cyanGlowMat,
  );
  chestBadge.position.set(0.115, 0.4, 0.162);
  torsoPivot.add(chestBadge);

  // Sculpted Emerald Shoulder Insignia on BOTH shoulders
  const pauldronGeo = registry.track(new THREE.BoxGeometry(0.14, 0.065, 0.18));
  const chevronGeo = registry.track(new THREE.BoxGeometry(0.148, 0.032, 0.095));
  for (const side of [-1, 1] as const) {
    const pauldron = new THREE.Mesh(pauldronGeo, darkMetalMat);
    pauldron.position.set(side * 0.268, 0.525, 0.0);
    pauldron.rotation.z = -side * 0.18;
    torsoPivot.add(pauldron);

    const chevron = new THREE.Mesh(chevronGeo, emeraldInsigniaMat);
    chevron.position.set(side * 0.278, 0.545, 0.015);
    chevron.rotation.z = -side * 0.18;
    torsoPivot.add(chevron);
  }

  // Articulated Arms (Right Arm = -X toward Console; Left Arm = +X toward Containment Cube)
  const upperArmGeo = registry.track(new THREE.CylinderGeometry(0.058, 0.05, 0.28, 10));
  const forearmGeo = registry.track(new THREE.CylinderGeometry(0.05, 0.044, 0.26, 10));
  const cuffGeo = registry.track(new THREE.CylinderGeometry(0.052, 0.052, 0.042, 10));
  const handGeo = registry.track(new THREE.SphereGeometry(0.048, 10, 8));

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.295, 0.495, 0.01);
  torsoPivot.add(rightArmPivot);

  const rightUpper = new THREE.Mesh(upperArmGeo, jacketMat);
  rightUpper.position.y = -0.14;
  rightUpper.castShadow = true;
  rightArmPivot.add(rightUpper);

  const rightForearmGroup = new THREE.Group();
  rightForearmGroup.position.set(0, -0.27, 0);
  rightForearmGroup.rotation.x = -0.58;
  rightForearmGroup.rotation.z = -0.18;
  rightArmPivot.add(rightForearmGroup);

  const rightFore = new THREE.Mesh(forearmGeo, jacketMat);
  rightFore.position.y = -0.13;
  rightForearmGroup.add(rightFore);

  const rightCuff = new THREE.Mesh(cuffGeo, emeraldInsigniaMat);
  rightCuff.position.y = -0.24;
  rightForearmGroup.add(rightCuff);

  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.scale.set(0.95, 1.12, 0.8);
  rightHand.position.y = -0.295;
  rightForearmGroup.add(rightHand);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.295, 0.495, 0.01);
  torsoPivot.add(leftArmPivot);

  const leftUpper = new THREE.Mesh(upperArmGeo, jacketMat);
  leftUpper.position.y = -0.14;
  leftUpper.castShadow = true;
  leftArmPivot.add(leftUpper);

  const leftForearmGroup = new THREE.Group();
  leftForearmGroup.position.set(0, -0.27, 0);
  leftForearmGroup.rotation.x = -0.45;
  leftArmPivot.add(leftForearmGroup);

  const leftFore = new THREE.Mesh(forearmGeo, jacketMat);
  leftFore.position.y = -0.13;
  leftForearmGroup.add(leftFore);

  const leftWristHoloMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.4,
    }),
  );
  const leftCuff = new THREE.Mesh(cuffGeo, leftWristHoloMat);
  leftCuff.position.y = -0.24;
  leftForearmGroup.add(leftCuff);

  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.scale.set(0.95, 1.12, 0.8);
  leftHand.position.y = -0.295;
  leftForearmGroup.add(leftHand);

  // Expressive Sculpted Human Head (+Z front face 100% OPEN, BRIGHT, SMILING)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.6, 0.0);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.066, 0.078, 0.14, 10)),
    skinMat,
  );
  neck.position.y = 0.05;
  headPivot.add(neck);

  const headOval = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.178, 18, 14)),
    skinMat,
  );
  headOval.scale.set(0.94, 1.08, 0.96);
  headOval.position.set(0, 0.225, 0);
  headOval.castShadow = true;
  headPivot.add(headOval);

  // Ears
  const earGeo = registry.track(new THREE.SphereGeometry(0.032, 8, 8));
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.55, 1.1, 0.72);
    ear.position.set(side * 0.162, 0.22, -0.01);
    headPivot.add(ear);
  }

  // CRITICAL: Back-tilted hair cap (thetaLength = 0.45*PI <= 0.5*PI, rotation.x = -0.58, z = -0.05)
  // NEVER touches or shadows forehead, eyebrows, eyes, AR glasses, nose, or smiling mouth!
  const hairCrown = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.188, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45)),
    hairMat,
  );
  hairCrown.scale.set(0.97, 1.05, 1.0);
  hairCrown.rotation.x = -0.58;
  hairCrown.position.set(0, 0.268, -0.048);
  headPivot.add(hairCrown);

  // Sleek high-forehead top crest strictly ABOVE forehead (y = 0.382 > 0.33) for crisp front silhouette
  const hairTopCrest = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.145, 14, 10)),
    hairMat,
  );
  hairTopCrest.scale.set(1.06, 0.42, 0.88);
  hairTopCrest.position.set(0, 0.39, -0.005);
  hairTopCrest.rotation.x = -0.18;
  headPivot.add(hairTopCrest);

  const hairBackNape = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.168, 14, 10)),
    hairMat,
  );
  hairBackNape.scale.set(0.96, 0.92, 0.65);
  hairBackNape.position.set(0, 0.205, -0.094);
  headPivot.add(hairBackNape);

  const hairSideGeo = registry.track(new THREE.SphereGeometry(0.06, 8, 8));
  for (const side of [-1, 1] as const) {
    const hairSide = new THREE.Mesh(hairSideGeo, hairMat);
    hairSide.scale.set(0.58, 1.28, 0.9);
    hairSide.position.set(side * 0.152, 0.278, -0.036);
    headPivot.add(hairSide);
  }

  // Distinct 3D Eyes: white sclera + dark iris + bright white catchlight + arched eyebrows
  const scleraGeo = registry.track(new THREE.SphereGeometry(0.025, 10, 8));
  const irisGeo = registry.track(new THREE.SphereGeometry(0.0155, 10, 8));
  const catchlightGeo = registry.track(new THREE.SphereGeometry(0.006, 6, 6));
  const browGeo = registry.track(new THREE.TorusGeometry(0.027, 0.0065, 6, 10, Math.PI * 0.72));

  for (const side of [-1, 1] as const) {
    const ex = side * 0.058;
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.12, 0.92, 0.52);
    sclera.position.set(ex, 0.238, 0.156);
    headPivot.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.scale.set(1.0, 1.0, 0.55);
    iris.position.set(ex, 0.238, 0.167);
    headPivot.add(iris);

    const catchlight = new THREE.Mesh(catchlightGeo, catchlightMat);
    catchlight.position.set(ex + 0.006, 0.245, 0.175);
    headPivot.add(catchlight);

    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(ex, 0.264, 0.16);
    brow.rotation.z = Math.PI * 0.14;
    headPivot.add(brow);
  }

  // Sculpted Nose & Friendly Upturned Smiling Mouth
  const nose = new THREE.Mesh(registry.track(new THREE.SphereGeometry(0.017, 8, 8)), skinMat);
  nose.scale.set(0.84, 1.12, 0.95);
  nose.position.set(0, 0.2, 0.175);
  headPivot.add(nose);

  const smileArc = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.036, 0.0075, 6, 12, Math.PI * 0.78)),
    smileMat,
  );
  smileArc.position.set(0, 0.168, 0.158);
  smileArc.rotation.z = Math.PI + Math.PI * 0.11;
  headPivot.add(smileArc);

  const smileHighlight = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.042, 0.009, 0.008)),
    catchlightMat,
  );
  smileHighlight.position.set(0, 0.146, 0.164);
  headPivot.add(smileHighlight);

  // Sleek Translucent Cyan AR Visor Glasses (eyes clearly visible right through lenses!)
  const arLensGeo = registry.track(new THREE.BoxGeometry(0.072, 0.042, 0.008));
  const arRimTopGeo = registry.track(new THREE.BoxGeometry(0.076, 0.009, 0.012));
  const arRimBotGeo = registry.track(new THREE.BoxGeometry(0.072, 0.006, 0.01));
  const arTempleGeo = registry.track(new THREE.BoxGeometry(0.01, 0.01, 0.16));

  for (const side of [-1, 1] as const) {
    const lens = new THREE.Mesh(arLensGeo, arLensMat);
    lens.position.set(side * 0.062, 0.24, 0.185);
    headPivot.add(lens);

    const rimTop = new THREE.Mesh(arRimTopGeo, arRimMat);
    rimTop.position.set(side * 0.062, 0.262, 0.187);
    headPivot.add(rimTop);

    const rimBot = new THREE.Mesh(arRimBotGeo, arRimMat);
    rimBot.position.set(side * 0.062, 0.219, 0.186);
    headPivot.add(rimBot);

    const temple = new THREE.Mesh(arTempleGeo, arRimMat);
    temple.position.set(side * 0.128, 0.254, 0.095);
    temple.rotation.y = side * 0.18;
    headPivot.add(temple);
  }
  const arBridge = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.04, 0.009, 0.012)),
    arRimMat,
  );
  arBridge.position.set(0, 0.256, 0.188);
  headPivot.add(arBridge);

  root.add(operatorRoot);

  // ===========================================================================
  // 3. ILLUMINATED WASI CAPABILITY & FUEL METER CONSOLE
  // ===========================================================================
  const consoleGroup = new THREE.Group();
  consoleGroup.name = 'wasi-capability-fuel-console';
  consoleGroup.position.copy(CONSOLE_BASE_POS);
  consoleGroup.rotation.y = 0.4;

  const pedestal = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.84, 0.96, 0.48)),
    darkMetalMat,
  );
  pedestal.position.y = 0.48;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  consoleGroup.add(pedestal);

  const consoleDesk = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.12, 0.1, 0.62)),
    titaniumTrimMat,
  );
  consoleDesk.position.set(0, 0.99, 0.06);
  consoleDesk.rotation.x = 0.14;
  consoleDesk.castShadow = true;
  consoleGroup.add(consoleDesk);

  // Glowing tactical key-pad + lock button on console surface
  const keypadGlow = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.68, 0.025, 0.22)),
    cyanGlowMat,
  );
  keypadGlow.position.set(-0.08, 1.05, 0.15);
  keypadGlow.rotation.x = 0.14;
  consoleGroup.add(keypadGlow);

  const lockPadMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#34d399',
      emissive: '#10b981',
      emissiveIntensity: 1.5,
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

  // Tilted Wide Telemetry Display Frame + Live 3D Fuel Bars + 10-Bit WASI Capability Matrix
  const displayGroup = new THREE.Group();
  displayGroup.position.set(0, 1.38, -0.14);
  displayGroup.rotation.x = -0.22;
  consoleGroup.add(displayGroup);

  const displayFrame = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.14, 0.62, 0.06)),
    darkMetalMat,
  );
  displayGroup.add(displayFrame);

  const screenTex = createConsoleScreenTexture(registry);
  const screenMat = registry.track(
    new THREE.MeshBasicMaterial({
      map: screenTex,
    }),
  );
  const screenPlane = new THREE.Mesh(registry.track(new THREE.PlaneGeometry(1.04, 0.52)), screenMat);
  screenPlane.position.z = 0.033;
  displayGroup.add(screenPlane);

  // 6 Animated 3D Fuel Meter Bars on Left Half of Display
  const fuelBarGeo = registry.track(new THREE.BoxGeometry(0.055, 0.32, 0.02));
  const fuelBarMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
    }),
  );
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
  // 4. ROGUE PAYLOAD INTRUDER DRONE VS. EMERALD CONTAINMENT BARRIER CUBE
  // ===========================================================================
  const containmentGroup = new THREE.Group();
  containmentGroup.name = 'wasm-containment-cube';
  containmentGroup.position.copy(CAGE_CENTER);

  // Translucent Emerald Containment Barrier Cube
  const cageShellMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#10b981',
      emissive: '#059669',
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const cageBoxGeo = registry.track(new THREE.BoxGeometry(1.66, 1.66, 1.66));
  const cageShellMesh = new THREE.Mesh(cageBoxGeo, cageShellMat);
  containmentGroup.add(cageShellMesh);

  const cageEdgesGeo = registry.track(new THREE.EdgesGeometry(cageBoxGeo));
  const cageEdgesMat = registry.track(
    new THREE.LineBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.96,
    }),
  );
  const cageWireframe = new THREE.LineSegments(cageEdgesGeo, cageEdgesMat);
  containmentGroup.add(cageWireframe);

  // 8 Sculpted Corner Lock Nodes (1 InstancedMesh = 1 draw call!)
  const cornerNodeGeo = registry.track(new THREE.BoxGeometry(0.16, 0.16, 0.16));
  const cornerNodeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#6ee7b7',
      emissive: '#10b981',
      emissiveIntensity: 1.25,
      roughness: 0.24,
      metalness: 0.72,
    }),
  );
  const cornerNodes = new THREE.InstancedMesh(cornerNodeGeo, cornerNodeMat, 8);
  const initMat = new THREE.Matrix4();
  let cIdx = 0;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        initMat.makeTranslation(sx * 0.83, sy * 0.83, sz * 0.83);
        cornerNodes.setMatrixAt(cIdx++, initMat);
      }
    }
  }
  cornerNodes.instanceMatrix.needsUpdate = true;
  containmentGroup.add(cornerNodes);

  // Pulsing Red-to-Emerald Quarantine Rings orbiting the Containment Cube
  const outerQuarantineMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#10b981',
      emissive: '#10b981',
      emissiveIntensity: 1.65,
      roughness: 0.2,
      metalness: 0.5,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const outerQuarantineRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.38, 0.044, 8, 32)),
    outerQuarantineMat,
  );
  outerQuarantineRing.rotation.x = Math.PI * 0.42;
  containmentGroup.add(outerQuarantineRing);

  const innerQuarantineMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#f87171',
      emissive: '#ef4444',
      emissiveIntensity: 1.6,
      roughness: 0.22,
      metalness: 0.5,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const innerQuarantineRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.18, 0.036, 8, 28)),
    innerQuarantineMat,
  );
  innerQuarantineRing.rotation.y = Math.PI * 0.35;
  innerQuarantineRing.rotation.x = -Math.PI * 0.28;
  containmentGroup.add(innerQuarantineRing);

  // Amber Instruction-Fuel Limiter Clamp Rings around the Containment Cube
  const fuelClampMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#fbbf24',
      emissive: '#f59e0b',
      emissiveIntensity: 1.45,
      roughness: 0.25,
      metalness: 0.7,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const fuelClampUpper = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.06, 0.058, 8, 24)),
    fuelClampMat,
  );
  fuelClampUpper.rotation.x = Math.PI / 2;
  fuelClampUpper.position.y = 0.58;
  containmentGroup.add(fuelClampUpper);

  const fuelClampLower = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.06, 0.058, 8, 24)),
    fuelClampMat,
  );
  fuelClampLower.rotation.x = Math.PI / 2;
  fuelClampLower.position.y = -0.58;
  containmentGroup.add(fuelClampLower);

  root.add(containmentGroup);

  // Twin Amber Fuel-Throttle Ring hovering around T07 (Rogue Spin-Loop chamber)
  const t07ClampRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(1.34, 0.068, 8, 28)),
    fuelClampMat,
  );
  t07ClampRing.rotation.x = Math.PI / 2;
  t07ClampRing.position.copy(T07_CENTER);
  root.add(t07ClampRing);

  // Sleek Crimson Triangular Rogue-Syscall Probe Drone
  const droneGroup = new THREE.Group();
  droneGroup.name = 'rogue-payload-intruder-drone';
  droneGroup.position.set(1.55, 2.18, 4.18);

  const droneArmorMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#4c0a16',
      emissive: '#991b1b',
      emissiveIntensity: 0.55,
      roughness: 0.28,
      metalness: 0.82,
    }),
  );
  const droneCoreMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: '#ff4d6d',
      emissive: '#ff1e38',
      emissiveIntensity: 2.1,
      roughness: 0.16,
      metalness: 0.3,
    }),
  );
  const droneThrusterMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#ff5e3a',
      transparent: true,
      opacity: 0.9,
    }),
  );

  // Triangular Stealth Delta Fuselage
  const hullGeo = registry.track(new THREE.ConeGeometry(0.42, 1.12, 3));
  hullGeo.rotateX(Math.PI / 2);
  const droneHull = new THREE.Mesh(hullGeo, droneArmorMat);
  droneHull.scale.set(1.22, 0.42, 1.0);
  droneHull.castShadow = true;
  droneGroup.add(droneHull);

  // Glowing Crimson Edge Wings
  const wingGeo = registry.track(new THREE.BoxGeometry(0.96, 0.045, 0.28));
  const droneWings = new THREE.Mesh(wingGeo, droneCoreMat);
  droneWings.position.set(0, 0.01, -0.18);
  droneGroup.add(droneWings);

  // Spinning Crimson Syscall Probe Eye Core
  const droneEye = new THREE.Mesh(
    registry.track(new THREE.OctahedronGeometry(0.16, 0)),
    droneCoreMat,
  );
  droneEye.position.set(0, 0.12, 0.08);
  droneGroup.add(droneEye);

  // Twin Rear Thruster Plumes
  const thrusterGeo = registry.track(new THREE.ConeGeometry(0.088, 0.34, 8));
  thrusterGeo.rotateX(-Math.PI / 2);
  const thrusterL = new THREE.Mesh(thrusterGeo, droneThrusterMat);
  thrusterL.position.set(-0.18, 0.0, -0.66);
  droneGroup.add(thrusterL);

  const thrusterR = new THREE.Mesh(thrusterGeo, droneThrusterMat);
  thrusterR.position.set(0.18, 0.0, -0.66);
  droneGroup.add(thrusterR);

  root.add(droneGroup);

  // Interception Tether Beam (Console Emitter -> Containment Cube) + Breach Origin Beam (T08 -> Cube)
  const beamUnitGeo = registry.track(new THREE.CylinderGeometry(0.032, 0.032, 1.0, 8));
  const consoleTetherMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#34d399',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }),
  );
  const consoleTetherBeam = new THREE.Mesh(beamUnitGeo, consoleTetherMat);
  root.add(consoleTetherBeam);

  const breachBeamMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: '#ff3b30',
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    }),
  );
  const breachOriginBeam = new THREE.Mesh(beamUnitGeo, breachBeamMat);
  root.add(breachOriginBeam);

  const upAxis = new THREE.Vector3(0, 1, 0);
  const initDir = new THREE.Vector3();
  const initMid = new THREE.Vector3();
  const initQuat = new THREE.Quaternion();
  orientBeamBetween(
    consoleTetherBeam,
    CONSOLE_EMITTER,
    CAGE_CENTER,
    upAxis,
    initDir,
    initMid,
    initQuat,
  );
  orientBeamBetween(
    breachOriginBeam,
    T08_ORIGIN,
    CAGE_CENTER,
    upAxis,
    initDir,
    initMid,
    initQuat,
  );

  // ===========================================================================
  // 5. COLD-START MICRO-VM LAUNCH BEAMS, MEMORY-GUARD RAIL PULSES & ZERO-ESCAPE CROWN
  // ===========================================================================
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

  // 8 Vertical Pod Cold-Start Spin-Up Halo Rings (1 InstancedMesh across all 8 Wasm chambers!)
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

  // 16 Memory-Guard Rail Pulses sweeping down trench & outer guard lines (1 InstancedMesh!)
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

  // Emerald Zero-Escape Isolation Integrity Crown above Containment Bay + Overhead Gantry Accents
  const crownGroup = new THREE.Group();
  crownGroup.name = 'zero-escape-integrity-crown';
  crownGroup.position.set(CAGE_CENTER.x, 3.55, CAGE_CENTER.z);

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
    registry.track(new THREE.TorusGeometry(1.28, 0.048, 8, 8)),
    crownMat,
  );
  crownOuterRing.rotation.x = Math.PI / 2;
  crownGroup.add(crownOuterRing);

  const crownInnerHex = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.84, 0.036, 8, 6)),
    crownMat,
  );
  crownInnerHex.rotation.x = Math.PI / 2;
  crownInnerHex.position.y = 0.14;
  crownGroup.add(crownInnerHex);

  const spireGeo = registry.track(new THREE.ConeGeometry(0.068, 0.34, 4));
  const spireInstanced = new THREE.InstancedMesh(spireGeo, crownMat, 8);
  for (let s = 0; s < 8; s++) {
    const ang = (s / 8) * Math.PI * 2;
    initMat.makeTranslation(Math.cos(ang) * 1.24, 0.18, Math.sin(ang) * 1.24);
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
  const scratchMat = new THREE.Matrix4();
  const scratchPos = new THREE.Vector3();
  const scratchScale = new THREE.Vector3(1, 1, 1);
  const scratchQuat = new THREE.Quaternion();
  const colorCrimson = new THREE.Color('#ff3b30');
  const colorEmerald = new THREE.Color('#10b981');
  const colorAmber = new THREE.Color('#fbbf24');
  const colorCyan = new THREE.Color('#38bdf8');
  const scratchMixedColor = new THREE.Color();

  // Smoothed interpolated live actor state for buttery phase transitions
  let smoothDroneX = 1.55;
  let smoothDroneY = 2.18;
  let smoothDroneZ = 4.18;
  let smoothCageScale = 0.88;
  let smoothCageOpacity = 0.12;
  let smoothFuelClamp = 0.12;
  let smoothCrownGlow = 0.18;
  let smoothHeadYaw = 0;
  let smoothHeadPitch = 0;
  let smoothRightArm = -0.58;
  let smoothLeftArmPitch = -0.14;
  let smoothLeftArmRoll = 0.08;
  let smoothTorsoYaw = 0;

  let simTimeSec = 0;

  return {
    root,
    update(dt, elapsedSec, phase, phaseElapsedSec, motionPaused) {
      const safeDt = Math.min(0.05, Math.max(0, dt));
      if (!motionPaused) {
        simTimeSec += safeDt;
      }
      const animT = motionPaused ? simTimeSec : elapsedSec;
      const pose = evaluateHypervisorChoreography(phase, phaseElapsedSec, animT);

      // 1. Smoothly damp Security Hypervisor Operator kinematics
      smoothHeadYaw = dampValue(smoothHeadYaw, pose.operatorHeadYaw, 7.5, safeDt);
      smoothHeadPitch = dampValue(smoothHeadPitch, pose.operatorHeadPitch, 7.5, safeDt);
      smoothRightArm = dampValue(smoothRightArm, pose.operatorRightArmPitch, 8.0, safeDt);
      smoothLeftArmPitch = dampValue(smoothLeftArmPitch, pose.operatorLeftArmPitch, 8.0, safeDt);
      smoothLeftArmRoll = dampValue(smoothLeftArmRoll, pose.operatorLeftArmRoll, 8.0, safeDt);
      smoothTorsoYaw = dampValue(smoothTorsoYaw, pose.operatorTorsoYaw, 6.5, safeDt);

      torsoPivot.position.y = 1.03 + pose.operatorBreathY;
      torsoPivot.rotation.y = smoothTorsoYaw;
      headPivot.rotation.y = smoothHeadYaw;
      headPivot.rotation.x = smoothHeadPitch;
      rightArmPivot.rotation.x = smoothRightArm;
      leftArmPivot.rotation.x = smoothLeftArmPitch;
      leftArmPivot.rotation.z = smoothLeftArmRoll;

      // Highlight Operator wrist holo emitter & console lock pad according to phase
      if (phase === 'rogue-intercept') {
        leftWristHoloMat.color.copy(colorEmerald);
        leftWristHoloMat.emissive.copy(colorEmerald);
        leftWristHoloMat.emissiveIntensity = 1.9;
        lockPadMat.color.copy(colorCrimson);
        lockPadMat.emissive.copy(colorCrimson);
        padEdgeMat.color.copy(colorEmerald);
        padEdgeMat.emissive.copy(colorEmerald);
      } else if (phase === 'fuel-throttle') {
        leftWristHoloMat.color.copy(colorAmber);
        leftWristHoloMat.emissive.copy(colorAmber);
        leftWristHoloMat.emissiveIntensity = 1.75;
        lockPadMat.color.copy(colorAmber);
        lockPadMat.emissive.copy(colorAmber);
        padEdgeMat.color.copy(colorAmber);
        padEdgeMat.emissive.copy(colorAmber);
      } else if (phase === 'zero-escape') {
        leftWristHoloMat.color.copy(colorEmerald);
        leftWristHoloMat.emissive.copy(colorEmerald);
        leftWristHoloMat.emissiveIntensity = 1.8;
        lockPadMat.color.copy(colorEmerald);
        lockPadMat.emissive.copy(colorEmerald);
        padEdgeMat.color.copy(colorEmerald);
        padEdgeMat.emissive.copy(colorEmerald);
      } else {
        leftWristHoloMat.color.copy(colorCyan);
        leftWristHoloMat.emissive.copy(colorCyan);
        leftWristHoloMat.emissiveIntensity = 1.4;
        lockPadMat.color.copy(colorCyan);
        lockPadMat.emissive.copy(colorCyan);
        padEdgeMat.color.copy(colorCyan);
        padEdgeMat.emissive.copy(colorCyan);
      }

      // 2. Animate Illuminated WASI Capability & Fuel Meter Console
      for (let b = 0; b < fuelBars.length; b++) {
        const wave = 0.82 + 0.18 * Math.sin(animT * 3.4 + b * 0.72);
        const hRatio = Math.max(0.08, Math.min(1.0, pose.consoleFuelLevel * wave));
        fuelBars[b].scale.y = hRatio;
        fuelBars[b].position.y = -0.18 + hRatio * 0.16;
      }
      if (phase === 'fuel-throttle') {
        fuelBarMat.color.copy(colorAmber);
        consoleHoloMat.color.copy(colorAmber);
      } else if (phase === 'rogue-intercept') {
        fuelBarMat.color.copy(colorCrimson).lerp(colorEmerald, pose.quarantineRingEmeraldMix);
        consoleHoloMat.color.copy(colorEmerald);
      } else if (phase === 'zero-escape') {
        fuelBarMat.color.copy(colorEmerald);
        consoleHoloMat.color.copy(colorEmerald);
      } else {
        fuelBarMat.color.copy(colorCyan);
        consoleHoloMat.color.copy(colorCyan);
      }
      if (!motionPaused) {
        consoleHoloRing.rotation.z += safeDt * 1.4;
      }

      // 3. Animate Crimson Rogue Payload Intruder Drone + Emerald Containment Barrier Cube
      smoothDroneX = dampValue(smoothDroneX, pose.dronePos.x, 26.0, safeDt);
      smoothDroneY = dampValue(smoothDroneY, pose.dronePos.y, 26.0, safeDt);
      smoothDroneZ = dampValue(smoothDroneZ, pose.dronePos.z, 26.0, safeDt);
      droneGroup.position.set(smoothDroneX, smoothDroneY, smoothDroneZ);
      droneGroup.rotation.set(pose.dronePitchX, pose.droneRotY, pose.droneBankZ);

      if (!motionPaused) {
        droneEye.rotation.y += safeDt * (1.2 + pose.droneThreatIntensity * 5.2);
        droneEye.rotation.x += safeDt * 1.8;
      }
      droneCoreMat.emissiveIntensity = 0.35 + pose.droneThreatIntensity * 2.1;
      droneArmorMat.emissiveIntensity = 0.12 + pose.droneThreatIntensity * 0.72;
      droneThrusterMat.opacity = pose.droneThrusterGlow;
      const thrustLen = 0.25 + pose.droneThrusterGlow * 0.95;
      thrusterL.scale.set(1, 1, thrustLen);
      thrusterR.scale.set(1, 1, thrustLen);

      // Emerald Containment Barrier Cube & Pulsing Red-to-Emerald Quarantine Rings
      smoothCageScale = dampValue(smoothCageScale, pose.cageScale, 7.5, safeDt);
      smoothCageOpacity = dampValue(smoothCageOpacity, pose.cageOpacity, 7.5, safeDt);
      cageShellMesh.scale.setScalar(smoothCageScale);
      cageWireframe.scale.setScalar(smoothCageScale);
      cornerNodes.scale.setScalar(smoothCageScale);
      cageShellMat.opacity = smoothCageOpacity;
      cageShellMat.emissiveIntensity = 0.45 + pose.cageEdgeGlow * 0.9;
      cageEdgesMat.opacity = 0.48 + pose.cageEdgeGlow * 0.5;

      if (!motionPaused) {
        outerQuarantineRing.rotation.z += safeDt * pose.quarantineRingSpeed;
        innerQuarantineRing.rotation.z -= safeDt * pose.quarantineRingSpeed * 1.35;
      }
      scratchMixedColor.copy(colorCrimson).lerp(colorEmerald, pose.quarantineRingEmeraldMix);
      outerQuarantineMat.color.copy(scratchMixedColor);
      outerQuarantineMat.emissive.copy(scratchMixedColor);
      outerQuarantineMat.emissiveIntensity = 1.0 + pose.cageEdgeGlow * 0.95;

      scratchMixedColor.copy(colorEmerald).lerp(colorCrimson, 1 - pose.quarantineRingEmeraldMix);
      innerQuarantineMat.color.copy(scratchMixedColor);
      innerQuarantineMat.emissive.copy(scratchMixedColor);
      innerQuarantineMat.emissiveIntensity = 0.9 + pose.droneThreatIntensity * 1.1;

      consoleTetherMat.opacity = pose.consoleTetherOpacity;
      consoleTetherBeam.visible = pose.consoleTetherOpacity > 0.04;
      breachBeamMat.opacity = pose.breachBeamOpacity;
      breachOriginBeam.visible = pose.breachBeamOpacity > 0.04;

      // 4. Amber Instruction-Fuel Limiter Clamp Rings (Cube + T07 Chamber)
      smoothFuelClamp = dampValue(smoothFuelClamp, pose.fuelClampTightness, 7.0, safeDt);
      const clampRadiusScale = 1.24 - smoothFuelClamp * 0.44;
      const clampSpreadY = 0.72 - smoothFuelClamp * 0.46;
      fuelClampUpper.scale.setScalar(clampRadiusScale);
      fuelClampLower.scale.setScalar(clampRadiusScale);
      fuelClampUpper.position.y = clampSpreadY;
      fuelClampLower.position.y = -clampSpreadY;
      fuelClampMat.emissiveIntensity = 0.35 + pose.fuelClampGlow * 1.65;
      fuelClampMat.opacity = 0.25 + pose.fuelClampGlow * 0.72;

      const t07Scale = 1.18 - smoothFuelClamp * 0.22;
      t07ClampRing.scale.setScalar(t07Scale);
      t07ClampRing.position.y = 2.02 + Math.sin(animT * 3.0) * 0.14 * pose.fuelClampGlow;
      t07ClampRing.visible = pose.fuelClampGlow > 0.28;

      // 5. Cold-Start Micro-VM Launch Beams & Pod Spin-Up Halos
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
        const ringScale = pose.coldStartBeamIntensity > 0.12 ? 0.96 + 0.08 * Math.sin(liftProg * Math.PI) : 0.0001;
        scratchPos.set(slot.x, hy, slot.z);
        scratchQuat.identity();
        scratchScale.set(ringScale, ringScale, ringScale);
        scratchMat.compose(scratchPos, scratchQuat, scratchScale);
        podHaloInstanced.setMatrixAt(c, scratchMat);
      }
      podHaloInstanced.instanceMatrix.needsUpdate = true;

      // 6. Memory-Guard Rail Pulses along Central Trench & Outer Guard Lines
      railPulseMat.color.set(pose.railColorHex);
      for (let r = 0; r < 16; r++) {
        const lane = r % 4;
        const rx = lane === 0 ? -1.18 : lane === 1 ? 1.18 : lane === 2 ? -5.35 : 5.35;
        const ry = lane < 2 ? 0.14 : 0.12;
        const slotInLane = Math.floor(r / 4);
        const railPhase = ((animT * pose.railPulseSpeed * 0.12 + slotInLane * 0.25 + lane * 0.07) % 1 + 1) % 1;
        const rz = -9.0 + railPhase * 17.6;
        scratchMat.makeTranslation(rx, ry, rz);
        railPulseInstanced.setMatrixAt(r, scratchMat);
      }
      railPulseInstanced.instanceMatrix.needsUpdate = true;

      // 7. Emerald Zero-Escape Isolation Integrity Crown & Overhead Corridor Illumination
      smoothCrownGlow = dampValue(smoothCrownGlow, pose.zeroEscapeCrownGlow, 6.5, safeDt);
      crownGroup.position.y = 3.55 + pose.zeroEscapeCrownLift;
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
