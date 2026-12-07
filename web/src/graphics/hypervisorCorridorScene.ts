import * as THREE from 'three';
import type {
  CameraPreset,
  FleetVaultRuntimeState,
  LightingAtmosphere,
} from '../engine/types';
import {
  AtelierSoftboxPMREM,
  ClinicalDaylightPMREM,
  ObsidianLabPMREM,
  type StudioPmremRig,
} from './proceduralPmrem';
import {
  createArchitecturalConcretePbr,
  createBrushedMetalPbr,
  createCopperPcbPbr,
  createForgedCarbonPbr,
  createOpticalBreadboardPbr,
} from './proceduralPbrFoundry';
import {
  createAirlockGateShockwaveMaterial,
  createCorridorAtmosphereMaterial,
  createFuelPlasmaGaugeMaterial,
  createSectionCutawayMaterial,
  createVolumetricStreamlineMaterial,
  updateSectionCutawayUniforms,
} from './glslShaderLibrary';
import {
  StudioStageRuntime,
  dampValue,
  dampVector3,
  type RenderTier,
} from './studioStageRuntime';
import { projectWorldToViewport } from './spatialToolsOverlay';
import type { HypervisorActivityPhaseId } from '../engine/hypervisorActivityDirector';
import {
  advanceGuidedTourState,
  cancelGuidedTour,
  createIdleGuidedTourState,
  evaluateGuidedTourPose,
  startGuidedTour,
  type GuidedTourState,
  type GuidedTourStopId,
} from '../engines/wasmGuidedTour';
import {
  createLivingHypervisorActors,
  type LivingHypervisorActorsRig,
} from './livingHypervisorActors';

export interface ChamberCalloutPayload {
  readonly visible: boolean;
  readonly x: number;
  readonly y: number;
  readonly tenantId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
  readonly tone: 'isolated' | 'preempted' | 'trapped';
}

export interface CorridorCutawayVisibility {
  readonly showWestGantryLegs: boolean;
  readonly showEastGantryLegs: boolean;
  readonly showOverheadGantry: boolean;
  readonly showNorthCoreMonolith: boolean;
}

/**
 * Wave 22 Directional 360° Corridor Cutaway:
 * Keeps far-side gantry architecture and the Host Runtime Core Monolith visible as depth
 * framing while peeling away near-side legs, overhead arches/lightbars, or the rear monolith
 * whenever the camera orbits behind, beside, or high above the 2x4 Wasm corridor.
 */
export function computeCorridorCutawayVisibility(
  camX: number,
  camY: number,
  camZ: number,
): CorridorCutawayVisibility {
  return {
    showWestGantryLegs: camX > -5.4,
    showEastGantryLegs: camX < 5.4,
    showOverheadGantry: camY < 6.6 && Math.abs(camX) < 10.5,
    showNorthCoreMonolith: camZ > -7.2,
  };
}

function normalizeAngleDelta(fromRad: number, toRad: number): number {
  let delta = (toRad - fromRad) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

export interface HypervisorCorridorOptions {
  readonly container: HTMLElement;
  readonly initialFleet: readonly FleetVaultRuntimeState[];
  readonly initialSelectedTenantId: string;
  readonly initialPreset: CameraPreset;
  readonly initialAtmosphere: LightingAtmosphere;
  readonly initialCutaway: boolean;
  readonly initialActivityPhase?: HypervisorActivityPhaseId;
  readonly onSelectTenant: (tenantId: string) => void;
  readonly onHudTick: (fps: number, cpuMs: number, tier: RenderTier) => void;
  readonly onCalloutFrame: (payload: ChamberCalloutPayload) => void;
  readonly onTourStateChange?: (active: boolean, stopIndex: number) => void;
}

interface ChamberRig {
  readonly index: number;
  readonly tenantId: string;
  readonly bankSign: -1 | 1;
  readonly position: THREE.Vector3;
  readonly root: THREE.Group;
  readonly hitMesh: THREE.Mesh;
  readonly fuelRingMesh: THREE.Mesh;
  readonly fuelMat: THREE.ShaderMaterial;
  readonly guardVeilMesh: THREE.Mesh;
  readonly guardMat: THREE.ShaderMaterial;
  readonly escapeBeamMesh: THREE.Mesh;
  readonly selectionRingMesh: THREE.Mesh;
  readonly shroudMat: THREE.ShaderMaterial;
  guardCurrentY: number;
  guardTargetY: number;
  fuelRatio: number;
  activeWafers: number;
  tone: 'isolated' | 'preempted' | 'trapped';
  title: string;
  subtitle: string;
  badge: string;
}

const WAFERS_PER_CHAMBER = 12;
const CHAMBER_SLOTS: ReadonlyArray<{ x: number; z: number; bankSign: -1 | 1 }> = [
  // Left Bank (T01..T04)
  { x: -3.25, z: -5.55, bankSign: -1 },
  { x: -3.25, z: -1.85, bankSign: -1 },
  { x: -3.25, z: 1.85, bankSign: -1 },
  { x: -3.25, z: 5.55, bankSign: -1 },
  // Right Bank (T05..T08: T07 Rogue Spin-Loop & T08 OOB Escape Probe in foreground)
  { x: 3.25, z: -5.55, bankSign: 1 },
  { x: 3.25, z: -1.85, bankSign: 1 },
  { x: 3.25, z: 1.85, bankSign: 1 },
  { x: 3.25, z: 5.55, bankSign: 1 },
];

interface AtmosphereSpec {
  readonly bgHex: string;
  readonly fogHex: string;
  readonly fogDensity: number;
  readonly zenithHex: string;
  readonly midHex: string;
  readonly horizonHex: string;
  readonly lightbarHex: string;
  readonly lightbarIntensity: number;
  readonly keyColorHex: string;
  readonly keyIntensity: number;
  readonly fillColorHex: string;
  readonly fillIntensity: number;
  readonly hemiSkyHex: string;
  readonly hemiGroundHex: string;
  readonly hemiIntensity: number;
  readonly exposure: number;
  readonly envIntensity: number;
  readonly shroudBaseHex: string;
  readonly shroudSunHex: string;
  readonly shroudAmbHex: string;
}

const ATMOSPHERE_SPECS: Readonly<Record<LightingAtmosphere, AtmosphereSpec>> = {
  obsidian: {
    bgHex: '#0b1424',
    fogHex: '#101d33',
    fogDensity: 0.015,
    zenithHex: '#091120',
    midHex: '#13223b',
    horizonHex: '#1d3254',
    lightbarHex: '#60a5fa',
    lightbarIntensity: 0.85,
    keyColorHex: '#e6f2ff',
    keyIntensity: 2.4,
    fillColorHex: '#f59e0b',
    fillIntensity: 1.15,
    hemiSkyHex: '#7cb5ff',
    hemiGroundHex: '#162033',
    hemiIntensity: 0.88,
    exposure: 1.12,
    envIntensity: 1.15,
    shroudBaseHex: '#4b5d77',
    shroudSunHex: '#dbeafe',
    shroudAmbHex: '#849ec2',
  },
  cleanroom: {
    bgHex: '#dde7f2',
    fogHex: '#e4ecf5',
    fogDensity: 0.01,
    zenithHex: '#c4d7ec',
    midHex: '#e1ebf5',
    horizonHex: '#f1f5f9',
    lightbarHex: '#ffffff',
    lightbarIntensity: 0.95,
    keyColorHex: '#ffffff',
    keyIntensity: 2.85,
    fillColorHex: '#93c5fd',
    fillIntensity: 1.15,
    hemiSkyHex: '#ffffff',
    hemiGroundHex: '#94a3b8',
    hemiIntensity: 1.25,
    exposure: 1.06,
    envIntensity: 0.98,
    shroudBaseHex: '#8b9bb0',
    shroudSunHex: '#ffffff',
    shroudAmbHex: '#cbd5e1',
  },
  thermal: {
    bgHex: '#1b1411',
    fogHex: '#251a14',
    fogDensity: 0.016,
    zenithHex: '#16100d',
    midHex: '#2b1d15',
    horizonHex: '#452c1d',
    lightbarHex: '#fbbf24',
    lightbarIntensity: 0.9,
    keyColorHex: '#ffedd5',
    keyIntensity: 2.55,
    fillColorHex: '#60a5fa',
    fillIntensity: 0.95,
    hemiSkyHex: '#fed7aa',
    hemiGroundHex: '#1f1612',
    hemiIntensity: 0.88,
    exposure: 1.14,
    envIntensity: 1.1,
    shroudBaseHex: '#5d4d42',
    shroudSunHex: '#fde68a',
    shroudAmbHex: '#a38770',
  },
};

function createChamberFlangeGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.76, 0.0),
    new THREE.Vector2(1.16, 0.0),
    new THREE.Vector2(1.19, 0.05),
    new THREE.Vector2(1.19, 0.14),
    new THREE.Vector2(1.1, 0.19),
    new THREE.Vector2(1.1, 0.24),
    new THREE.Vector2(0.98, 0.28),
    new THREE.Vector2(0.86, 0.28),
    new THREE.Vector2(0.86, 0.18),
    new THREE.Vector2(0.76, 0.12),
  ];
  return new THREE.LatheGeometry(pts, 18);
}

function createWaferRingGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.24, -0.048),
    new THREE.Vector2(0.7, -0.048),
    new THREE.Vector2(0.76, -0.018),
    new THREE.Vector2(0.76, 0.018),
    new THREE.Vector2(0.7, 0.048),
    new THREE.Vector2(0.24, 0.048),
    new THREE.Vector2(0.21, 0.018),
    new THREE.Vector2(0.21, -0.018),
    new THREE.Vector2(0.24, -0.048),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

function createContactShadowTexture(): THREE.DataTexture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      const r = Math.hypot(nx, ny);
      const a = Math.max(0, Math.min(1, 1 - r));
      const smooth = a * a * (3 - 2 * a);
      const idx = (y * size + x) * 4;
      data[idx] = 4;
      data[idx + 1] = 8;
      data[idx + 2] = 16;
      data[idx + 3] = Math.round(smooth * 145);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.needsUpdate = true;
  return tex;
}

export class HypervisorCorridorController {
  private readonly runtime: StudioStageRuntime;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly onSelectTenant: (tenantId: string) => void;
  private readonly onCalloutFrame: (payload: ChamberCalloutPayload) => void;
  private readonly onTourStateChange?: (active: boolean, stopIndex: number) => void;

  private readonly pmremRigs: Record<LightingAtmosphere, StudioPmremRig>;
  private readonly atmosphereMat: THREE.ShaderMaterial;
  private readonly streamMaterials: THREE.ShaderMaterial[] = [];
  private readonly keyLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fog: THREE.FogExp2;

  private readonly chambers: ChamberRig[] = [];
  private readonly pickTargets: THREE.Mesh[] = [];
  private readonly waferInstancedMesh: THREE.InstancedMesh;
  private readonly guardCrownInstanced: THREE.InstancedMesh;
  private readonly guardRingInstanced: THREE.InstancedMesh;
  private readonly statusLedInstanced: THREE.InstancedMesh;
  private readonly busPacketInstancedMesh: THREE.InstancedMesh;
  private readonly busLines: THREE.LineSegments;
  private readonly busLineColors: Float32Array;
  private readonly coreBeaconMat: THREE.MeshStandardMaterial;
  private readonly coreGroup: THREE.Group;
  private readonly gantryWestLegsInstanced: THREE.InstancedMesh;
  private readonly gantryEastLegsInstanced: THREE.InstancedMesh;
  private readonly gantryOverheadArchInstanced: THREE.InstancedMesh;
  private readonly ceilingBarInst: THREE.InstancedMesh;
  private readonly livingActors: LivingHypervisorActorsRig;

  // Balanced asymmetric corridor camera framing ALL 8 bays + central copper trench + T08 foreground!
  private readonly lookCurrent = new THREE.Vector3(0.15, 1.35, -0.35);
  private readonly lookTarget = new THREE.Vector3(0.15, 1.35, -0.35);
  private readonly sphericalCurrent = new THREE.Spherical();
  private readonly sphericalTarget = new THREE.Spherical();
  private userHasOrbited = false;

  private activePreset: CameraPreset;
  private activeAtmosphere: LightingAtmosphere;
  private cutawayEnabled: boolean;
  private cutawayCurrentY = 3.65;
  private cutawayTargetY = 3.65;
  private orbitPaused = false;
  private activityPhase: HypervisorActivityPhaseId;
  private activityPhaseElapsedSec = 0;
  private selectedTenantId: string;
  private hoveredTenantId: string | null = null;
  private viewportW = 1024;
  private viewportH = 640;

  private dragMode: 'none' | 'orbit' | 'pan' = 'none';
  private activePointerId: number | null = null;
  private readonly activePointers = new Map<number, { x: number; y: number }>();
  private pinchStartDist = 0;
  private pinchStartRadius = 15.0;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastPtrX = 0;
  private lastPtrY = 0;
  private dragMovedPx = 0;

  // Pre-allocated scratch helpers (zero allocations in rAF!)
  private readonly scratchDummyPos = new THREE.Vector3();
  private readonly scratchDummyScale = new THREE.Vector3();
  private readonly scratchDummyQuat = new THREE.Quaternion();
  private readonly scratchDummyMat = new THREE.Matrix4();
  private readonly scratchColor = new THREE.Color();
  private readonly scratchCamOffset = new THREE.Vector3();
  private readonly scratchFinalCamPos = new THREE.Vector3();
  private readonly scratchDesiredCam = new THREE.Vector3();
  private readonly scratchDesiredSph = new THREE.Spherical();
  private readonly scratchPanRight = new THREE.Vector3();
  private readonly scratchPanForward = new THREE.Vector3();
  private readonly scratchCamForward = new THREE.Vector3();
  private readonly scratchUpAxis = new THREE.Vector3(0, 1, 0);
  private readonly scratchNdc = new THREE.Vector2();
  private readonly scratchRaycaster = new THREE.Raycaster();
  private readonly scratchProj = new THREE.Vector3();
  private tourState: GuidedTourState = createIdleGuidedTourState();
  private tourLastWallMs = 0;
  private readonly scratchTourPose: {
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
  } = {
    posX: 0,
    posY: 0,
    posZ: 0,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    stopIndex: 0,
    stopId: 'interceptor-console',
    glideProgress: 0,
    isDwelling: false,
  };

  private isDisposed = false;

  public constructor(options: HypervisorCorridorOptions) {
    this.onSelectTenant = options.onSelectTenant;
    this.onCalloutFrame = options.onCalloutFrame;
    this.onTourStateChange = options.onTourStateChange;
    this.activePreset = options.initialPreset;
    this.activeAtmosphere = options.initialAtmosphere;
    this.cutawayEnabled = options.initialCutaway;
    this.activityPhase = options.initialActivityPhase ?? 'cold-start';
    this.selectedTenantId = options.initialSelectedTenantId;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(ATMOSPHERE_SPECS.obsidian.bgHex);
    this.fog = new THREE.FogExp2(
      ATMOSPHERE_SPECS.obsidian.fogHex,
      ATMOSPHERE_SPECS.obsidian.fogDensity,
    );
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(40, 16 / 10, 0.25, 120);
    this.camera.position.set(-2.35, 6.25, 14.1);
    this.camera.lookAt(this.lookCurrent);
    this.scratchCamOffset.copy(this.camera.position).sub(this.lookCurrent);
    this.sphericalCurrent.setFromVector3(this.scratchCamOffset);
    this.sphericalTarget.copy(this.sphericalCurrent);

    this.runtime = new StudioStageRuntime({
      container: options.container,
      scene: this.scene,
      camera: this.camera,
      hasRaycast: true,
      enableDiscreteBloom: true,
      swiftshaderMinFrameIntervalMs: 145,
      swiftshaderMaxDpr: 1.0,
      onResize: (w, h) => {
        this.viewportW = w;
        this.viewportH = h;
      },
      onHudTick: options.onHudTick,
    });

    const reg = this.runtime.registry;

    this.pmremRigs = {
      obsidian: reg.track(new ObsidianLabPMREM(this.runtime.renderer)),
      cleanroom: reg.track(new ClinicalDaylightPMREM(this.runtime.renderer)),
      thermal: reg.track(new AtelierSoftboxPMREM(this.runtime.renderer)),
    };

    // Lighting rig: Directional key + fill + Hemisphere (ZERO PointLights for SW 60 FPS!)
    this.hemiLight = new THREE.HemisphereLight('#7cb5ff', '#162033', 0.88);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#e6f2ff', 2.4);
    this.keyLight.position.set(-8.5, 13.5, 9.0);
    this.keyLight.castShadow = true;
    const shadowSize = Math.min(1024, this.runtime.tierProfile.shadowMapSize);
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.keyLight.shadow.camera.near = 2.0;
    this.keyLight.shadow.camera.far = 34.0;
    this.keyLight.shadow.camera.left = -11.5;
    this.keyLight.shadow.camera.right = 11.5;
    this.keyLight.shadow.camera.top = 11.5;
    this.keyLight.shadow.camera.bottom = -11.5;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#f59e0b', 1.15);
    this.fillLight.position.set(11.0, 7.5, -6.5);
    this.scene.add(this.fillLight);

    // 1. Sculpted Corridor Atmosphere Backdrop Dome (Shader #5: CorridorAtmosphereGLSL)
    const domeGeo = reg.track(new THREE.SphereGeometry(42, 22, 14));
    this.atmosphereMat = reg.track(createCorridorAtmosphereMaterial());
    const domeMesh = new THREE.Mesh(domeGeo, this.atmosphereMat);
    domeMesh.name = 'corridor-atmosphere-dome';
    this.scene.add(domeMesh);

    // 2. Procedural PBR Material Foundry (29 live DataTextures, normalStrength <= 0.65, normalScale <= 0.25!)
    const titaniumPbr = createBrushedMetalPbr({ preset: 'brushed-titanium', size: 256, repeatX: 2, repeatY: 2, normalStrength: 0.52, registry: reg });
    const obsidianPbr = createBrushedMetalPbr({ preset: 'anodized-obsidian', size: 256, repeatX: 2, repeatY: 2, normalStrength: 0.52, registry: reg });
    const bronzePbr = createBrushedMetalPbr({ preset: 'fluted-bronze', size: 256, repeatX: 1, repeatY: 1, normalStrength: 0.55, registry: reg });
    const breadboardPbr = createOpticalBreadboardPbr({ size: 256, repeatX: 3, repeatY: 6, normalStrength: 0.58, registry: reg });
    const copperPcbPbr = createCopperPcbPbr({ solderMask: 'obsidian', size: 256, repeatX: 1, repeatY: 5, normalStrength: 0.56, registry: reg });
    const carbonPbr = createForgedCarbonPbr({ pattern: 'twill', size: 256, repeatX: 2, repeatY: 2, normalStrength: 0.5, registry: reg });
    const concretePbr = createArchitecturalConcretePbr({ size: 256, repeatX: 3, repeatY: 2, normalStrength: 0.48, registry: reg });

    const titaniumMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: titaniumPbr.map,
        normalMap: titaniumPbr.normalMap,
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughnessMap: titaniumPbr.roughnessMap,
        metalnessMap: titaniumPbr.metalnessMap,
        roughness: 0.34,
        metalness: 0.86,
      }),
    );

    const obsidianMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: obsidianPbr.map,
        normalMap: obsidianPbr.normalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: obsidianPbr.roughnessMap,
        metalnessMap: obsidianPbr.metalnessMap,
        roughness: 0.4,
        metalness: 0.78,
      }),
    );

    const bronzeMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: bronzePbr.map,
        normalMap: bronzePbr.normalMap,
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughnessMap: bronzePbr.roughnessMap,
        metalnessMap: bronzePbr.metalnessMap,
        roughness: 0.3,
        metalness: 0.88,
      }),
    );

    const deckMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: breadboardPbr.map,
        normalMap: breadboardPbr.normalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: breadboardPbr.roughnessMap,
        metalnessMap: breadboardPbr.metalnessMap,
        roughness: 0.46,
        metalness: 0.65,
      }),
    );

    const trenchPcbMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: copperPcbPbr.map,
        normalMap: copperPcbPbr.normalMap,
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughnessMap: copperPcbPbr.roughnessMap,
        metalnessMap: copperPcbPbr.metalnessMap,
        emissiveMap: copperPcbPbr.emissiveMap,
        emissive: new THREE.Color('#38bdf8'),
        emissiveIntensity: 0.9,
        roughness: 0.35,
        metalness: 0.62,
      }),
    );

    const carbonMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: carbonPbr.map,
        normalMap: carbonPbr.normalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: carbonPbr.roughnessMap,
        metalnessMap: carbonPbr.metalnessMap,
        roughness: 0.42,
        metalness: 0.45,
      }),
    );

    const concreteMat = reg.track(
      new THREE.MeshStandardMaterial({
        map: concretePbr.map,
        normalMap: concretePbr.normalMap,
        normalScale: new THREE.Vector2(0.2, 0.2),
        roughnessMap: concretePbr.roughnessMap,
        roughness: 0.72,
        metalness: 0.14,
      }),
    );

    const quartzGlassMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: '#dbeafe',
        roughness: 0.12,
        metalness: 0.18,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );

    const contactShadowTex = reg.track(createContactShadowTexture());
    const contactShadowMat = reg.track(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      }),
    );

    // 3. Asymmetric 2x4 Linear Hypervisor Reactor Corridor Deck & Recessed WIT Trench
    const deckGeoSide = reg.track(new THREE.BoxGeometry(5.2, 0.36, 19.6));
    const leftDeck = new THREE.Mesh(deckGeoSide, deckMat);
    leftDeck.position.set(-3.75, -0.18, -0.4);
    leftDeck.receiveShadow = true;
    this.scene.add(leftDeck);

    const rightDeck = new THREE.Mesh(deckGeoSide, deckMat);
    rightDeck.position.set(3.75, -0.18, -0.4);
    rightDeck.receiveShadow = true;
    this.scene.add(rightDeck);

    const outerCurbGeo = reg.track(new THREE.BoxGeometry(2.6, 0.46, 20.4));
    const leftCurb = new THREE.Mesh(outerCurbGeo, concreteMat);
    leftCurb.position.set(-7.6, 0.04, -0.4);
    leftCurb.receiveShadow = true;
    this.scene.add(leftCurb);

    const rightCurb = new THREE.Mesh(outerCurbGeo, concreteMat);
    rightCurb.position.set(7.6, 0.04, -0.4);
    rightCurb.receiveShadow = true;
    this.scene.add(rightCurb);

    // Recessed Central Copper-Fiber WIT Capability Host-Runtime Trench
    const trenchFloorGeo = reg.track(new THREE.BoxGeometry(2.3, 0.16, 19.6));
    const trenchFloor = new THREE.Mesh(trenchFloorGeo, trenchPcbMat);
    trenchFloor.position.set(0, -0.28, -0.4);
    trenchFloor.receiveShadow = true;
    this.scene.add(trenchFloor);

    const railGeo = reg.track(new THREE.BoxGeometry(0.16, 0.14, 19.4));
    const railInst = new THREE.InstancedMesh(railGeo, titaniumMat, 2);
    this.scratchDummyMat.makeTranslation(-1.18, 0.04, -0.4);
    railInst.setMatrixAt(0, this.scratchDummyMat);
    this.scratchDummyMat.makeTranslation(1.18, 0.04, -0.4);
    railInst.setMatrixAt(1, this.scratchDummyMat);
    railInst.instanceMatrix.needsUpdate = true;
    this.scene.add(railInst);

    const accentStripGeo = reg.track(new THREE.BoxGeometry(0.05, 0.05, 19.0));
    const accentStripMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#2563eb',
        emissiveIntensity: 1.4,
        roughness: 0.25,
        metalness: 0.4,
      }),
    );
    const stripInst = new THREE.InstancedMesh(accentStripGeo, accentStripMat, 2);
    this.scratchDummyMat.makeTranslation(-1.06, -0.02, -0.4);
    stripInst.setMatrixAt(0, this.scratchDummyMat);
    this.scratchDummyMat.makeTranslation(1.06, -0.02, -0.4);
    stripInst.setMatrixAt(1, this.scratchDummyMat);
    stripInst.instanceMatrix.needsUpdate = true;
    this.scene.add(stripInst);

    // Shader #4: VolumetricFieldGLSL optical streamline conduits inside central WIT trench
    const ribbonGeo = reg.track(new THREE.PlaneGeometry(18.2, 0.34, 1, 1));
    ribbonGeo.rotateX(-Math.PI / 2);
    ribbonGeo.rotateY(Math.PI / 2);

    const streamCobaltMat = reg.track(
      createVolumetricStreamlineMaterial({
        primaryColorHex: '#2563eb',
        accentColorHex: '#38bdf8',
        opacity: 0.92,
        flowSpeed: 1.05,
      }),
    );
    const streamAmberMat = reg.track(
      createVolumetricStreamlineMaterial({
        primaryColorHex: '#d97706',
        accentColorHex: '#fbbf24',
        opacity: 0.85,
        flowSpeed: 0.78,
      }),
    );
    this.streamMaterials.push(streamCobaltMat, streamAmberMat);

    const ribbonL = new THREE.Mesh(ribbonGeo, streamCobaltMat);
    ribbonL.position.set(-0.36, -0.14, -0.4);
    this.scene.add(ribbonL);

    const ribbonR = new THREE.Mesh(ribbonGeo, streamAmberMat);
    ribbonR.position.set(0.36, -0.14, -0.4);
    this.scene.add(ribbonR);

    // 4. Far-End Host Runtime Core Monolith (z = -9.8, anchors corridor vanishing point; auto-cutaway from rear 180°)
    const coreGroup = new THREE.Group();
    coreGroup.name = 'host-runtime-core-monolith';
    coreGroup.position.set(0, 0, -9.8);
    const corePlinth = new THREE.Mesh(reg.track(new THREE.BoxGeometry(4.4, 0.5, 2.2)), carbonMat);
    corePlinth.position.y = 0.25;
    corePlinth.castShadow = true;
    corePlinth.receiveShadow = true;
    coreGroup.add(corePlinth);

    const coreBody = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(1.15, 1.38, 4.1, 8)), obsidianMat);
    coreBody.position.y = 2.55;
    coreBody.castShadow = true;
    coreGroup.add(coreBody);

    const coreCap = new THREE.Mesh(reg.track(new THREE.CylinderGeometry(1.42, 1.25, 0.34, 8)), titaniumMat);
    coreCap.position.y = 4.72;
    coreGroup.add(coreCap);

    const coreCollarGeo = reg.track(new THREE.TorusGeometry(1.28, 0.075, 8, 22));
    coreCollarGeo.rotateX(Math.PI / 2);
    const coreCollarInst = new THREE.InstancedMesh(coreCollarGeo, bronzeMat, 3);
    for (let ci = 0; ci < 3; ci++) {
      this.scratchDummyMat.makeTranslation(0, 1.2 + ci * 1.2, 0);
      coreCollarInst.setMatrixAt(ci, this.scratchDummyMat);
    }
    coreCollarInst.instanceMatrix.needsUpdate = true;
    coreGroup.add(coreCollarInst);

    this.coreBeaconMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: '#60a5fa',
        emissive: '#2563eb',
        emissiveIntensity: 1.85,
        roughness: 0.2,
        metalness: 0.4,
      }),
    );
    const coreSpine = new THREE.Mesh(reg.track(new THREE.BoxGeometry(0.28, 3.6, 0.24)), this.coreBeaconMat);
    coreSpine.position.set(0, 2.45, 1.18);
    coreGroup.add(coreSpine);
    this.coreGroup = coreGroup;
    this.scene.add(coreGroup);

    // 5. Overhead Arched Titanium Gantry Ribs split into directional cutaway wings (West legs / East legs / Overhead arches)
    const gantryZStations = [-8.4, -4.4, -0.4, 3.6, 7.6];
    const westLegCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-6.8, 0.2, 0),
      new THREE.Vector3(-6.62, 2.7, 0),
      new THREE.Vector3(-6.4, 5.2, 0),
    ]);
    const eastLegCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(6.8, 0.2, 0),
      new THREE.Vector3(6.62, 2.7, 0),
      new THREE.Vector3(6.4, 5.2, 0),
    ]);
    const overheadArchCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-6.4, 5.2, 0),
      new THREE.Vector3(-3.6, 6.55, 0),
      new THREE.Vector3(0, 6.85, 0),
      new THREE.Vector3(3.6, 6.55, 0),
      new THREE.Vector3(6.4, 5.2, 0),
    ]);

    const westLegGeo = reg.track(new THREE.TubeGeometry(westLegCurve, 8, 0.15, 7, false));
    const eastLegGeo = reg.track(new THREE.TubeGeometry(eastLegCurve, 8, 0.15, 7, false));
    const overheadArchGeo = reg.track(new THREE.TubeGeometry(overheadArchCurve, 16, 0.15, 7, false));

    this.gantryWestLegsInstanced = new THREE.InstancedMesh(westLegGeo, titaniumMat, gantryZStations.length);
    this.gantryEastLegsInstanced = new THREE.InstancedMesh(eastLegGeo, titaniumMat, gantryZStations.length);
    this.gantryOverheadArchInstanced = new THREE.InstancedMesh(overheadArchGeo, titaniumMat, gantryZStations.length);
    this.gantryWestLegsInstanced.receiveShadow = true;
    this.gantryEastLegsInstanced.receiveShadow = true;
    this.gantryOverheadArchInstanced.receiveShadow = true;

    for (let i = 0; i < gantryZStations.length; i++) {
      this.scratchDummyMat.makeTranslation(0, 0, gantryZStations[i]);
      this.gantryWestLegsInstanced.setMatrixAt(i, this.scratchDummyMat);
      this.gantryEastLegsInstanced.setMatrixAt(i, this.scratchDummyMat);
      this.gantryOverheadArchInstanced.setMatrixAt(i, this.scratchDummyMat);
    }
    this.gantryWestLegsInstanced.instanceMatrix.needsUpdate = true;
    this.gantryEastLegsInstanced.instanceMatrix.needsUpdate = true;
    this.gantryOverheadArchInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(
      this.gantryWestLegsInstanced,
      this.gantryEastLegsInstanced,
      this.gantryOverheadArchInstanced,
    );

    const ceilingBarGeo = reg.track(new THREE.BoxGeometry(0.24, 0.08, 16.4));
    const ceilingBarMat = reg.track(new THREE.MeshBasicMaterial({ color: '#e0f2fe' }));
    this.ceilingBarInst = new THREE.InstancedMesh(ceilingBarGeo, ceilingBarMat, 2);
    this.scratchDummyMat.makeTranslation(-2.4, 6.45, -0.4);
    this.ceilingBarInst.setMatrixAt(0, this.scratchDummyMat);
    this.scratchDummyMat.makeTranslation(2.4, 6.45, -0.4);
    this.ceilingBarInst.setMatrixAt(1, this.scratchDummyMat);
    this.ceilingBarInst.instanceMatrix.needsUpdate = true;
    this.scene.add(this.ceilingBarInst);

    // 6. Build 8 Sculpted Flanged Quartz Memory-Isolation Chambers (<= 65 draw calls, ~38k tris!)
    const plinthGeo = reg.track(new THREE.CylinderGeometry(1.18, 1.32, 0.34, 8));
    const flangeGeo = reg.track(createChamberFlangeGeometry());
    const quartzGeo = reg.track(new THREE.CylinderGeometry(0.92, 0.92, 2.38, 20, 1, true));
    const spindleGeo = reg.track(new THREE.CylinderGeometry(0.14, 0.14, 2.52, 10));
    // Slimmer outer armor arc (0.74 PI) facing strictly outward so every chamber shows glowing wafers!
    const shroudGeo = reg.track(
      new THREE.CylinderGeometry(1.06, 1.06, 2.28, 18, 1, false, -Math.PI * 0.37, Math.PI * 0.74),
    );
    const fuelTorusGeo = reg.track(new THREE.TorusGeometry(1.12, 0.08, 10, 28));
    fuelTorusGeo.rotateX(Math.PI / 2);
    const guardVeilGeo = reg.track(new THREE.CylinderGeometry(1.0, 1.0, 0.92, 18, 1, true));
    const guardCrownGeo = reg.track(new THREE.CylinderGeometry(1.18, 1.06, 0.28, 8));
    const guardCapRingGeo = reg.track(new THREE.TorusGeometry(1.14, 0.055, 7, 18));
    guardCapRingGeo.rotateX(Math.PI / 2);
    const busStubGeo = reg.track(new THREE.BoxGeometry(2.15, 0.14, 0.32));
    const tieRodGeo = reg.track(new THREE.CylinderGeometry(0.036, 0.036, 2.48, 7));
    const hitProxyGeo = reg.track(new THREE.CylinderGeometry(1.32, 1.32, 3.6, 10));
    const hitProxyMat = reg.track(new THREE.MeshBasicMaterial({ visible: false }));
    const selectionRingGeo = reg.track(new THREE.RingGeometry(1.36, 1.54, 28));
    selectionRingGeo.rotateX(-Math.PI / 2);
    const contactDiscGeo = reg.track(new THREE.PlaneGeometry(3.2, 3.2));
    contactDiscGeo.rotateX(-Math.PI / 2);
    const escapeBeamGeo = reg.track(new THREE.CylinderGeometry(0.045, 0.085, 1.15, 8));
    const escapeBeamMat = reg.track(
      new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0.92 }),
    );
    const statusLedGeo = reg.track(new THREE.BoxGeometry(0.08, 0.09, 0.46));
    const statusLedMat = reg.track(
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    );

    // Batched InstancedMesh hardware across all 8 chambers
    const shadowDiscInstanced = new THREE.InstancedMesh(contactDiscGeo, contactShadowMat, 8);
    const plinthInstanced = new THREE.InstancedMesh(plinthGeo, carbonMat, 8);
    plinthInstanced.castShadow = true;
    plinthInstanced.receiveShadow = true;
    const busStubInstanced = new THREE.InstancedMesh(busStubGeo, bronzeMat, 8);
    busStubInstanced.castShadow = true;
    busStubInstanced.receiveShadow = true;
    const flangeInstanced = new THREE.InstancedMesh(flangeGeo, titaniumMat, 16);
    flangeInstanced.castShadow = true;
    flangeInstanced.receiveShadow = true;
    const spindleInstanced = new THREE.InstancedMesh(spindleGeo, obsidianMat, 8);
    const quartzInstanced = new THREE.InstancedMesh(quartzGeo, quartzGlassMat, 8);
    const tieRodInstanced = new THREE.InstancedMesh(tieRodGeo, titaniumMat, 24);
    const boltGeo = reg.track(new THREE.CylinderGeometry(0.036, 0.036, 0.09, 6));
    const boltInstanced = new THREE.InstancedMesh(boltGeo, bronzeMat, 8 * 16);
    this.guardCrownInstanced = new THREE.InstancedMesh(guardCrownGeo, obsidianMat, 8);
    this.guardCrownInstanced.castShadow = true;
    this.guardRingInstanced = new THREE.InstancedMesh(guardCapRingGeo, bronzeMat, 8);
    this.statusLedInstanced = new THREE.InstancedMesh(statusLedGeo, statusLedMat, 8);

    let boltCursor = 0;
    let flangeCursor = 0;
    let tieRodCursor = 0;

    // 1 InstancedMesh for ALL 96 64 KiB Linear Memory Wafer Rings across all 8 chambers
    const waferGeo = reg.track(createWaferRingGeometry());
    const waferMat = reg.track(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.24,
        metalness: 0.68,
        emissive: '#1e40af',
        emissiveIntensity: 0.44,
      }),
    );
    this.waferInstancedMesh = new THREE.InstancedMesh(
      waferGeo,
      waferMat,
      8 * WAFERS_PER_CHAMBER,
    );
    this.scene.add(this.waferInstancedMesh);

    const flipXQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
    const idQuat = new THREE.Quaternion();
    const unitScale = new THREE.Vector3(1, 1, 1);

    for (let i = 0; i < 8; i++) {
      const slot = CHAMBER_SLOTS[i];
      const fleetItem = options.initialFleet[i];
      const tenantId = fleetItem?.descriptor.tenantId ?? `tenant-0${i + 1}`;

      const root = new THREE.Group();
      root.position.set(slot.x, 0, slot.z);

      this.scratchDummyMat.makeTranslation(slot.x, 0.008, slot.z);
      shadowDiscInstanced.setMatrixAt(i, this.scratchDummyMat);

      this.scratchDummyMat.makeTranslation(slot.x, 0.17, slot.z);
      plinthInstanced.setMatrixAt(i, this.scratchDummyMat);

      this.scratchDummyMat.makeTranslation(slot.x - slot.bankSign * 1.15, 0.08, slot.z);
      busStubInstanced.setMatrixAt(i, this.scratchDummyMat);

      this.scratchDummyPos.set(slot.x, 0.34, slot.z);
      this.scratchDummyMat.compose(this.scratchDummyPos, idQuat, unitScale);
      flangeInstanced.setMatrixAt(flangeCursor++, this.scratchDummyMat);

      this.scratchDummyPos.set(slot.x, 2.94, slot.z);
      this.scratchDummyMat.compose(this.scratchDummyPos, flipXQuat, unitScale);
      flangeInstanced.setMatrixAt(flangeCursor++, this.scratchDummyMat);

      this.scratchDummyMat.makeTranslation(slot.x, 1.66, slot.z);
      spindleInstanced.setMatrixAt(i, this.scratchDummyMat);

      this.scratchDummyMat.makeTranslation(slot.x, 1.68, slot.z);
      quartzInstanced.setMatrixAt(i, this.scratchDummyMat);

      this.scratchDummyMat.makeTranslation(slot.x, 3.24, slot.z);
      this.guardCrownInstanced.setMatrixAt(i, this.scratchDummyMat);

      this.scratchDummyMat.makeTranslation(slot.x, 3.18, slot.z);
      this.guardRingInstanced.setMatrixAt(i, this.scratchDummyMat);

      this.scratchDummyMat.makeTranslation(slot.x - slot.bankSign * 1.15, 0.26, slot.z);
      this.statusLedInstanced.setMatrixAt(i, this.scratchDummyMat);

      for (let b = 0; b < 8; b++) {
        const ang = (b / 8) * Math.PI * 2 + Math.PI / 8;
        const bx = slot.x + Math.cos(ang) * 1.08;
        const bz = slot.z + Math.sin(ang) * 1.08;
        this.scratchDummyMat.makeTranslation(bx, 0.54, bz);
        boltInstanced.setMatrixAt(boltCursor++, this.scratchDummyMat);
        this.scratchDummyMat.makeTranslation(bx, 2.75, bz);
        boltInstanced.setMatrixAt(boltCursor++, this.scratchDummyMat);
      }

      for (let r = 0; r < 3; r++) {
        const ang = (r / 3) * Math.PI * 2 + (slot.bankSign > 0 ? 0.35 : -0.35);
        this.scratchDummyMat.makeTranslation(
          slot.x + Math.cos(ang) * 0.99,
          1.68,
          slot.z + Math.sin(ang) * 0.99,
        );
        tieRodInstanced.setMatrixAt(tieRodCursor++, this.scratchDummyMat);
      }

      // Outer sculpted titanium C-shroud using Shader #3: SectionCutawayGLSL
      const shroudMat = reg.track(
        createSectionCutawayMaterial({
          baseColorHex: ATMOSPHERE_SPECS.obsidian.shroudBaseHex,
          pocheColorHex: '#182233',
          rimColorHex: '#f59e0b',
          rimWidth: 0.16,
          cutHeight: 3.65,
          cutEnabled: false,
        }),
      );
      const shroud = new THREE.Mesh(shroudGeo, shroudMat);
      shroud.position.y = 1.68;
      // Rotate away from corridor center so front & inner quartz sides reveal stacked 64 KiB wafers!
      shroud.rotation.y = slot.bankSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      shroud.castShadow = true;
      root.add(shroud);

      // Shader #2: FuelPlasmaGaugeGLSL horizontal spinning fuel-metering gyro collar
      const fuelMat = reg.track(createFuelPlasmaGaugeMaterial());
      const fuelRingMesh = new THREE.Mesh(fuelTorusGeo, fuelMat);
      fuelRingMesh.position.y = 2.66;
      root.add(fuelRingMesh);

      // Shader #1: AirlockGateShockwaveGLSL Hardware PROT_NONE 4 GiB Crimson Guard Shutter
      const guardMat = reg.track(createAirlockGateShockwaveMaterial({ blocked: false, opacity: 0.88 }));
      const guardVeilMesh = new THREE.Mesh(guardVeilGeo, guardMat);
      guardVeilMesh.position.y = 2.52;
      root.add(guardVeilMesh);

      // Internal OOB/Spectre Escape-Probe vector beam (visible when trapped!)
      const escapeBeamMesh = new THREE.Mesh(escapeBeamGeo, escapeBeamMat);
      escapeBeamMesh.position.set(-slot.bankSign * 0.24, 2.24, 0.18);
      escapeBeamMesh.rotation.z = slot.bankSign * 0.42;
      escapeBeamMesh.visible = false;
      root.add(escapeBeamMesh);

      // Selection deck halo ring
      const selMat = reg.track(
        new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        }),
      );
      const selectionRingMesh = new THREE.Mesh(selectionRingGeo, selMat);
      selectionRingMesh.position.y = 0.02;
      selectionRingMesh.visible = tenantId === this.selectedTenantId;
      root.add(selectionRingMesh);

      const hitMesh = new THREE.Mesh(hitProxyGeo, hitProxyMat);
      hitMesh.position.y = 1.8;
      hitMesh.userData.tenantId = tenantId;
      root.add(hitMesh);
      this.pickTargets.push(hitMesh);

      this.scene.add(root);

      this.chambers.push({
        index: i,
        tenantId,
        bankSign: slot.bankSign,
        position: new THREE.Vector3(slot.x, 0, slot.z),
        root,
        hitMesh,
        fuelRingMesh,
        fuelMat,
        guardVeilMesh,
        guardMat,
        escapeBeamMesh,
        selectionRingMesh,
        shroudMat,
        guardCurrentY: 3.24,
        guardTargetY: 3.24,
        fuelRatio: 0.65,
        activeWafers: 6,
        tone: 'isolated',
        title: fleetItem?.descriptor.label ?? tenantId,
        subtitle: '',
        badge: 'ISOLATED',
      });
    }

    shadowDiscInstanced.instanceMatrix.needsUpdate = true;
    plinthInstanced.instanceMatrix.needsUpdate = true;
    busStubInstanced.instanceMatrix.needsUpdate = true;
    flangeInstanced.instanceMatrix.needsUpdate = true;
    spindleInstanced.instanceMatrix.needsUpdate = true;
    quartzInstanced.instanceMatrix.needsUpdate = true;
    tieRodInstanced.instanceMatrix.needsUpdate = true;
    boltInstanced.instanceMatrix.needsUpdate = true;
    this.guardCrownInstanced.instanceMatrix.needsUpdate = true;
    this.guardRingInstanced.instanceMatrix.needsUpdate = true;
    this.statusLedInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(
      shadowDiscInstanced,
      plinthInstanced,
      busStubInstanced,
      flangeInstanced,
      spindleInstanced,
      quartzInstanced,
      tieRodInstanced,
      boltInstanced,
      this.guardCrownInstanced,
      this.guardRingInstanced,
      this.statusLedInstanced,
    );

    // 7. 1 LineSegments for WIT Capability Bus Lateral Traces
    const lineVerts = new Float32Array(8 * 2 * 2 * 3);
    this.busLineColors = new Float32Array(8 * 2 * 2 * 3);
    for (let i = 0; i < 8; i++) {
      const s = CHAMBER_SLOTS[i];
      const base = i * 12;
      lineVerts[base + 0] = s.bankSign * 0.42;
      lineVerts[base + 1] = -0.1;
      lineVerts[base + 2] = -8.6;
      lineVerts[base + 3] = s.bankSign * 0.42;
      lineVerts[base + 4] = -0.1;
      lineVerts[base + 5] = s.z;
      lineVerts[base + 6] = s.bankSign * 0.42;
      lineVerts[base + 7] = -0.1;
      lineVerts[base + 8] = s.z;
      lineVerts[base + 9] = s.x - s.bankSign * 1.15;
      lineVerts[base + 10] = 0.16;
      lineVerts[base + 11] = s.z;
    }
    const lineGeo = reg.track(new THREE.BufferGeometry());
    lineGeo.setAttribute('position', new THREE.BufferAttribute(lineVerts, 3));
    lineGeo.setAttribute('color', new THREE.BufferAttribute(this.busLineColors, 3));
    const lineMat = reg.track(
      new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }),
    );
    this.busLines = new THREE.LineSegments(lineGeo, lineMat);
    this.scene.add(this.busLines);

    // 8. 1 InstancedMesh of 24 luminous WIT capability packets gliding along the central trench
    const packetGeo = reg.track(new THREE.BoxGeometry(0.14, 0.08, 0.44));
    const packetMat = reg.track(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    this.busPacketInstancedMesh = new THREE.InstancedMesh(packetGeo, packetMat, 24);
    this.scene.add(this.busPacketInstancedMesh);

    // 9. Wave 21C Context-Authentic Non-Human Robotics (Interceptor Drone + WASI Scanner Arm + PROT_NONE Blast-Shutter)
    this.livingActors = createLivingHypervisorActors(reg);
    this.scene.add(this.livingActors.root);

    this.applyAtmosphere(this.activeAtmosphere);
    this.syncStateToScene(options.initialFleet, this.selectedTenantId);
    this.applyCameraPreset(this.activePreset, true);
    this.setCutaway(this.cutawayEnabled);

    this.attachPointerEvents();
    this.runtime.start(this.onFrame);
  }

  public syncStateToScene(
    fleet: readonly FleetVaultRuntimeState[],
    selectedTenantId: string,
  ): void {
    if (this.isDisposed) return;
    const tenantChanged = selectedTenantId !== this.selectedTenantId;
    this.selectedTenantId = selectedTenantId;

    let waferCursor = 0;

    for (let i = 0; i < this.chambers.length; i++) {
      const rig = this.chambers[i];
      const item = fleet[i];
      if (!item) continue;

      const exec = item.execution;
      const mem = exec.memoryReport;
      const isTrapped = mem.guardBarrierFlared || exec.status === 'TrappedGuardPageOob';
      const isPreempted = exec.preempted || exec.status === 'PreemptedOutOfFuel';
      const tone: ChamberRig['tone'] = isTrapped
        ? 'trapped'
        : isPreempted
          ? 'preempted'
          : 'isolated';

      rig.tone = tone;
      rig.fuelRatio = exec.fuelLimit > 0 ? Math.max(0.06, exec.fuelRemaining / exec.fuelLimit) : 0.06;
      const pageFrac = mem.maxPages > 0 ? mem.currentPages / mem.maxPages : 0.25;
      rig.activeWafers = Math.max(3, Math.min(WAFERS_PER_CHAMBER, Math.round(3 + pageFrac * 9)));

      rig.title = `T0${i + 1} · ${item.descriptor.label}`;
      rig.subtitle = `${mem.currentPages}/${mem.maxPages}p (${Math.round(mem.allocatedBytes / 1024)} KiB) · Fuel ${Math.round(100 - exec.fuelUtilizationPercent)}%`;
      rig.badge = isTrapped
        ? 'PROT_NONE OOB TRAP · 0 B'
        : isPreempted
          ? 'OUT_OF_FUEL PREEMPT'
          : 'WASI 0.2 ISOLATED';

      rig.fuelMat.uniforms.uFuelRatio.value = rig.fuelRatio;
      rig.fuelMat.uniforms.uPreempted.value = isPreempted ? 1.0 : 0.0;
      rig.fuelMat.uniforms.uTrapped.value = isTrapped ? 1.0 : 0.0;

      rig.guardMat.uniforms.uBlocked.value = isTrapped ? 1.0 : 0.0;
      rig.guardMat.uniforms.uOpacity.value = isTrapped ? 0.94 : isPreempted ? 0.68 : 0.44;
      rig.guardTargetY = isTrapped ? 2.94 : 3.28;
      rig.escapeBeamMesh.visible = isTrapped;

      const ledColor = isTrapped ? '#ef4444' : isPreempted ? '#f59e0b' : '#38bdf8';
      this.scratchColor.set(ledColor);
      this.statusLedInstanced.setColorAt(i, this.scratchColor);

      const isSelected = rig.tenantId === selectedTenantId;
      rig.selectionRingMesh.visible = isSelected;
      (rig.selectionRingMesh.material as THREE.MeshBasicMaterial).color.set(ledColor);

      const colorBase = i * 12;
      for (let v = 0; v < 4; v++) {
        this.busLineColors[colorBase + v * 3 + 0] = this.scratchColor.r;
        this.busLineColors[colorBase + v * 3 + 1] = this.scratchColor.g;
        this.busLineColors[colorBase + v * 3 + 2] = this.scratchColor.b;
      }

      for (let w = 0; w < WAFERS_PER_CHAMBER; w++) {
        const idx = waferCursor++;
        const active = w < rig.activeWafers;
        const wy = 0.66 + w * 0.172;
        this.scratchDummyPos.set(rig.position.x, active ? wy : -20, rig.position.z);
        this.scratchDummyQuat.identity();
        const scale = active ? (isSelected ? 1.04 : 1.0) : 0.0001;
        this.scratchDummyScale.set(scale, scale, scale);
        this.scratchDummyMat.compose(
          this.scratchDummyPos,
          this.scratchDummyQuat,
          this.scratchDummyScale,
        );
        this.waferInstancedMesh.setMatrixAt(idx, this.scratchDummyMat);

        if (w === 0) {
          this.scratchColor.set('#e2e8f0');
        } else if (w === 1) {
          this.scratchColor.set('#67e8f9');
        } else if (isTrapped && w >= rig.activeWafers - 2) {
          this.scratchColor.set('#ef4444');
        } else if (isPreempted) {
          this.scratchColor.set('#f59e0b');
        } else {
          this.scratchColor.set('#2563eb');
        }
        this.waferInstancedMesh.setColorAt(idx, this.scratchColor);
      }
    }

    this.waferInstancedMesh.instanceMatrix.needsUpdate = true;
    if (this.waferInstancedMesh.instanceColor) {
      this.waferInstancedMesh.instanceColor.needsUpdate = true;
    }
    if (this.statusLedInstanced.instanceColor) {
      this.statusLedInstanced.instanceColor.needsUpdate = true;
    }
    const colorAttr = this.busLines.geometry.getAttribute('color') as THREE.BufferAttribute;
    colorAttr.needsUpdate = true;

    if (
      tenantChanged &&
      (this.activePreset === 'macro' || this.activePreset === 'tenant') &&
      !this.tourState.active
    ) {
      this.applyCameraPreset('macro', false);
    }

    this.runtime.invalidateShadows();
  }

  public applyAtmosphere(mode: LightingAtmosphere): void {
    if (this.isDisposed) return;
    this.activeAtmosphere = mode;
    const spec = ATMOSPHERE_SPECS[mode];

    this.pmremRigs[mode].applyToScene(this.scene, spec.envIntensity);

    (this.scene.background as THREE.Color).set(spec.bgHex);
    this.fog.color.set(spec.fogHex);
    this.fog.density = spec.fogDensity;

    const u = this.atmosphereMat.uniforms;
    (u.uZenithColor.value as THREE.Color).set(spec.zenithHex);
    (u.uMidColor.value as THREE.Color).set(spec.midHex);
    (u.uHorizonColor.value as THREE.Color).set(spec.horizonHex);
    (u.uLightbarColor.value as THREE.Color).set(spec.lightbarHex);
    u.uLightbarIntensity.value = spec.lightbarIntensity;

    this.keyLight.color.set(spec.keyColorHex);
    this.keyLight.intensity = spec.keyIntensity;
    this.fillLight.color.set(spec.fillColorHex);
    this.fillLight.intensity = spec.fillIntensity;
    this.hemiLight.color.set(spec.hemiSkyHex);
    this.hemiLight.groundColor.set(spec.hemiGroundHex);
    this.hemiLight.intensity = spec.hemiIntensity;
    this.runtime.renderer.toneMappingExposure = spec.exposure;

    for (const rig of this.chambers) {
      (rig.shroudMat.uniforms.uBaseColor.value as THREE.Color).set(spec.shroudBaseHex);
      (rig.shroudMat.uniforms.uSunColor.value as THREE.Color).set(spec.shroudSunHex);
      (rig.shroudMat.uniforms.uAmbientColor.value as THREE.Color).set(spec.shroudAmbHex);
    }

    this.runtime.invalidateShadows();
  }

  public setCutaway(enabled: boolean): void {
    this.cutawayEnabled = enabled;
    this.cutawayTargetY = enabled ? 1.18 : 3.65;
    for (const rig of this.chambers) {
      updateSectionCutawayUniforms(rig.shroudMat, this.cutawayCurrentY, enabled);
    }
    this.runtime.invalidateShadows();
  }

  public setOrbitPaused(paused: boolean): void {
    this.orbitPaused = paused;
    if (!paused) {
      this.tourLastWallMs = performance.now();
    }
  }

  public setActivityPhase(phase: HypervisorActivityPhaseId): void {
    if (this.isDisposed) return;
    if (phase !== this.activityPhase) {
      this.activityPhase = phase;
      this.activityPhaseElapsedSec = 0;
      this.runtime.invalidateShadows();
    }
  }

  public get isTourActive(): boolean {
    return this.tourState.active;
  }

  public startTour(startStopIndex = 0): void {
    if (this.isDisposed) return;
    this.userHasOrbited = false;
    this.tourLastWallMs = performance.now();
    this.tourState = startGuidedTour(
      [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      [this.lookCurrent.x, this.lookCurrent.y, this.lookCurrent.z],
      startStopIndex,
    );
    this.onTourStateChange?.(true, this.tourState.stopIndex);
  }

  public stopTour(): void {
    this.cancelTourSilently(true);
  }

  public toggleTour(): void {
    if (this.tourState.active) {
      this.stopTour();
    } else {
      this.startTour(0);
    }
  }

  public jumpToTourStop(stopIndex: number): void {
    this.startTour(stopIndex);
  }

  private cancelTourSilently(notify: boolean): void {
    if (!this.tourState.active) return;
    const prevStopIndex = this.tourState.stopIndex;
    this.lookTarget.copy(this.lookCurrent);
    this.scratchCamOffset.copy(this.camera.position).sub(this.lookCurrent);
    this.sphericalCurrent.setFromVector3(this.scratchCamOffset);
    this.sphericalCurrent.radius = Math.max(4.6, Math.min(26.5, this.sphericalCurrent.radius));
    this.sphericalCurrent.phi = Math.max(0.1, Math.min(1.46, this.sphericalCurrent.phi));
    this.sphericalTarget.copy(this.sphericalCurrent);
    this.userHasOrbited = true;
    this.tourState = cancelGuidedTour(this.tourState);
    if (notify) {
      this.onTourStateChange?.(false, prevStopIndex);
    }
  }

  private applyCorridorCutaway(): void {
    const cut = computeCorridorCutawayVisibility(
      this.camera.position.x,
      this.camera.position.y,
      this.camera.position.z,
    );
    this.gantryWestLegsInstanced.visible = cut.showWestGantryLegs;
    this.gantryEastLegsInstanced.visible = cut.showEastGantryLegs;
    this.gantryOverheadArchInstanced.visible = cut.showOverheadGantry;
    this.ceilingBarInst.visible = cut.showOverheadGantry;
    this.livingActors.setOverheadVisible(cut.showOverheadGantry);
    this.coreGroup.visible = cut.showNorthCoreMonolith;
  }

  public applyCameraPreset(preset: CameraPreset, snapImmediate = false): void {
    if (this.tourState.active) {
      this.cancelTourSilently(true);
    }
    this.activePreset = preset;
    this.userHasOrbited = false;

    if (preset === 'macro' || preset === 'tenant') {
      const rig =
        this.chambers.find((c) => c.tenantId === this.selectedTenantId) ?? this.chambers[7];
      const inwardX = -rig.bankSign * 3.35;
      this.scratchDesiredCam.set(rig.position.x + inwardX, 2.75, rig.position.z + 3.45);
      this.lookTarget.set(rig.position.x, 1.75, rig.position.z);
    } else if (preset === 'bus') {
      this.scratchDesiredCam.set(0.0, 1.85, 11.4);
      this.lookTarget.set(0.0, 1.12, -5.6);
    } else if (preset === 'topdown') {
      this.scratchDesiredCam.set(0.0, 17.2, 4.4);
      this.lookTarget.set(0.0, 0.7, -0.35);
    } else {
      // Unobstructed asymmetric 2x4 Linear Corridor Hero framing ALL 8 bays + copper WIT trench + T08!
      this.scratchDesiredCam.set(-2.35, 6.25, 14.1);
      this.lookTarget.set(0.15, 1.35, -0.35);
    }

    this.scratchCamOffset.copy(this.scratchDesiredCam).sub(this.lookTarget);
    this.scratchDesiredSph.setFromVector3(this.scratchCamOffset);
    this.scratchDesiredSph.radius = Math.max(4.6, Math.min(26.5, this.scratchDesiredSph.radius));
    this.scratchDesiredSph.phi = Math.max(0.1, Math.min(1.46, this.scratchDesiredSph.phi));

    if (snapImmediate) {
      this.lookCurrent.copy(this.lookTarget);
      this.sphericalCurrent.copy(this.scratchDesiredSph);
      this.sphericalTarget.copy(this.scratchDesiredSph);
      this.scratchCamOffset.setFromSpherical(this.sphericalCurrent);
      this.camera.position.copy(this.lookCurrent).add(this.scratchCamOffset);
      this.camera.position.y = Math.max(1.05, this.camera.position.y);
      this.camera.lookAt(this.lookCurrent);
      this.applyCorridorCutaway();
    } else {
      const shortestDelta = normalizeAngleDelta(
        this.sphericalCurrent.theta,
        this.scratchDesiredSph.theta,
      );
      this.sphericalTarget.set(
        this.scratchDesiredSph.radius,
        this.scratchDesiredSph.phi,
        this.sphericalCurrent.theta + shortestDelta,
      );
    }
  }

  public zoomBy(deltaFactor: number): void {
    if (this.tourState.active) {
      this.cancelTourSilently(true);
    }
    this.userHasOrbited = true;
    this.sphericalTarget.radius = Math.max(
      4.6,
      Math.min(26.5, this.sphericalTarget.radius * deltaFactor),
    );
  }

  public resetCamera(): void {
    this.applyCameraPreset('corridor', false);
  }

  private readonly onFrame = (dt: number, elapsedSec: number): void => {
    this.cutawayCurrentY = dampValue(this.cutawayCurrentY, this.cutawayTargetY, 8.0, dt);
    const shaderCutActive = this.cutawayEnabled || this.cutawayCurrentY < 3.55;
    let crownsMoved = false;

    for (let i = 0; i < this.chambers.length; i++) {
      const rig = this.chambers[i];
      updateSectionCutawayUniforms(rig.shroudMat, this.cutawayCurrentY, shaderCutActive);

      rig.fuelMat.uniforms.uTime.value = elapsedSec + i * 0.7;
      rig.guardMat.uniforms.uTime.value = elapsedSec + i * 0.5;
      rig.guardMat.uniforms.uImpactTime.value = elapsedSec * 1.15;

      // Spin fuel plasma gyro ring horizontally around Y axis (stays strictly level!)
      if (!this.orbitPaused) {
        const spinSpeed = rig.tone === 'preempted' ? 0.14 : rig.tone === 'trapped' ? 0.45 : 0.95;
        rig.fuelRingMesh.rotation.y += dt * spinSpeed;
      }

      const nextY = dampValue(rig.guardCurrentY, rig.guardTargetY, 7.5, dt);
      if (Math.abs(nextY - rig.guardCurrentY) > 1e-4) {
        rig.guardCurrentY = nextY;
        crownsMoved = true;
      }
      this.scratchDummyMat.makeTranslation(rig.position.x, rig.guardCurrentY, rig.position.z);
      this.guardCrownInstanced.setMatrixAt(i, this.scratchDummyMat);
      this.scratchDummyMat.makeTranslation(rig.position.x, rig.guardCurrentY - 0.06, rig.position.z);
      this.guardRingInstanced.setMatrixAt(i, this.scratchDummyMat);

      if (rig.escapeBeamMesh.visible) {
        const pulse = 0.82 + 0.24 * Math.sin(elapsedSec * 9.0);
        rig.escapeBeamMesh.scale.set(pulse, 1.0, pulse);
      }
    }

    if (crownsMoved) {
      this.guardCrownInstanced.instanceMatrix.needsUpdate = true;
      this.guardRingInstanced.instanceMatrix.needsUpdate = true;
    }

    for (const mat of this.streamMaterials) {
      mat.uniforms.uTime.value = elapsedSec;
    }
    this.coreBeaconMat.emissiveIntensity = 1.6 + 0.35 * Math.sin(elapsedSec * 2.4);

    if (!this.orbitPaused) {
      this.activityPhaseElapsedSec += dt;
    }
    this.livingActors.update(
      dt,
      elapsedSec,
      this.activityPhase,
      this.activityPhaseElapsedSec,
      this.orbitPaused,
    );

    for (let p = 0; p < 24; p++) {
      const lane = p % 2 === 0 ? -0.36 : 0.36;
      const speed = p % 2 === 0 ? 0.16 : 0.12;
      const phase = ((elapsedSec * speed + p / 24) % 1 + 1) % 1;
      const pz = -8.8 + phase * 17.2;
      this.scratchDummyPos.set(lane, -0.06, pz);
      this.scratchDummyQuat.identity();
      this.scratchDummyScale.set(1, 1, 1);
      this.scratchDummyMat.compose(
        this.scratchDummyPos,
        this.scratchDummyQuat,
        this.scratchDummyScale,
      );
      this.busPacketInstancedMesh.setMatrixAt(p, this.scratchDummyMat);

      if (p % 6 === 0) {
        this.scratchColor.set('#fbbf24');
      } else {
        this.scratchColor.set('#38bdf8');
      }
      this.busPacketInstancedMesh.setColorAt(p, this.scratchColor);
    }
    this.busPacketInstancedMesh.instanceMatrix.needsUpdate = true;
    if (this.busPacketInstancedMesh.instanceColor) {
      this.busPacketInstancedMesh.instanceColor.needsUpdate = true;
    }

    if (this.tourState.active) {
      if (!this.orbitPaused) {
        const isSw = this.runtime.renderTier === 'balanced-swiftshader';
        const capSec = isSw ? 1.5 : 0.05;
        const nowWallMs = performance.now();
        const rawWallDt =
          this.tourLastWallMs > 0 ? (nowWallMs - this.tourLastWallMs) * 0.001 : dt;
        this.tourLastWallMs = nowWallMs;
        const tourStepDt = Math.min(capSec, Math.max(0, isSw ? rawWallDt : dt));
        const step = advanceGuidedTourState(this.tourState, tourStepDt, capSec);
        this.tourState = step.state;
        if (step.stopChanged) {
          this.onTourStateChange?.(true, step.state.stopIndex);
        }
      }
      const pose = evaluateGuidedTourPose(this.tourState, this.scratchTourPose);
      this.lookCurrent.set(pose.targetX, pose.targetY, pose.targetZ);
      this.lookTarget.copy(this.lookCurrent);
      this.camera.position.set(pose.posX, pose.posY, pose.posZ);
      this.camera.lookAt(this.lookCurrent);
      this.scratchCamOffset.copy(this.camera.position).sub(this.lookCurrent);
      this.sphericalCurrent.setFromVector3(this.scratchCamOffset);
      this.sphericalTarget.copy(this.sphericalCurrent);
    } else {
      const orbitDamp = this.dragMode !== 'none' ? 12.8 : 6.4;
      dampVector3(this.lookCurrent, this.lookTarget, orbitDamp, dt);
      this.sphericalCurrent.radius = dampValue(
        this.sphericalCurrent.radius,
        this.sphericalTarget.radius,
        orbitDamp,
        dt,
      );
      this.sphericalCurrent.phi = dampValue(
        this.sphericalCurrent.phi,
        this.sphericalTarget.phi,
        orbitDamp,
        dt,
      );
      this.sphericalCurrent.theta = dampValue(
        this.sphericalCurrent.theta,
        this.sphericalTarget.theta,
        orbitDamp,
        dt,
      );

      const idleYaw =
        !this.orbitPaused && !this.userHasOrbited && this.activePreset === 'corridor'
          ? Math.sin(elapsedSec * 0.22) * 0.032
          : 0;

      this.scratchCamOffset.setFromSphericalCoords(
        this.sphericalCurrent.radius,
        this.sphericalCurrent.phi,
        this.sphericalCurrent.theta + idleYaw,
      );
      this.scratchFinalCamPos.copy(this.lookCurrent).add(this.scratchCamOffset);
      this.scratchFinalCamPos.y = Math.max(1.05, this.scratchFinalCamPos.y);
      this.camera.position.copy(this.scratchFinalCamPos);
      this.camera.lookAt(this.lookCurrent);
    }

    this.applyCorridorCutaway();

    // Project single active callout pin safely inside viewport bounds (never clips right edge!)
    const activeCalloutId = this.hoveredTenantId ?? this.selectedTenantId;
    const activeRig = this.chambers.find((c) => c.tenantId === activeCalloutId);
    if (activeRig && this.viewportW > 0 && this.viewportH > 0) {
      const proj = projectWorldToViewport(
        [activeRig.position.x, 3.55, activeRig.position.z],
        this.camera,
        this.viewportW,
        this.viewportH,
        this.scratchProj,
      );
      const cardW = 248;
      const cardH = 66;
      const rawX = proj.x > this.viewportW * 0.58 ? proj.x - cardW - 18 : proj.x + 16;
      const clampedX = Math.min(Math.max(rawX, 16), Math.max(16, this.viewportW - cardW - 16));
      const clampedY = Math.min(Math.max(proj.y - cardH - 8, 92), Math.max(92, this.viewportH - cardH - 56));
      this.onCalloutFrame({
        visible: proj.visible,
        x: clampedX,
        y: clampedY,
        tenantId: activeRig.tenantId,
        title: activeRig.title,
        subtitle: activeRig.subtitle,
        badge: activeRig.badge,
        tone: activeRig.tone,
      });
    }
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    const canvas = this.runtime.renderer.domElement;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.pinchStartDist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      this.pinchStartRadius = this.sphericalTarget.radius;
      this.dragMode = 'none';
      this.activePointerId = null;
      return;
    }

    const isPanButton = e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey);
    if (!isPanButton && e.button !== 0) return;

    this.dragMode = isPanButton ? 'pan' : 'orbit';
    this.activePointerId = e.pointerId;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.lastPtrX = e.clientX;
    this.lastPtrY = e.clientY;
    this.dragMovedPx = 0;
    canvas.style.cursor = 'grabbing';
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events without active OS pointer capture
    }
  };

  private lastHoverRaycastMs = 0;

  private readonly handlePointerMove = (e: PointerEvent): void => {
    const canvas = this.runtime.renderer.domElement;

    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size === 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        if (this.tourState.active) {
          this.cancelTourSilently(true);
        }
        this.userHasOrbited = true;
        const scale = this.pinchStartDist / dist;
        this.sphericalTarget.radius = Math.max(
          4.6,
          Math.min(26.5, this.pinchStartRadius * scale),
        );
        return;
      }
    }

    if (this.dragMode !== 'none' && (this.activePointerId === null || e.pointerId === this.activePointerId)) {
      const dx = e.clientX - this.lastPtrX;
      const dy = e.clientY - this.lastPtrY;
      this.lastPtrX = e.clientX;
      this.lastPtrY = e.clientY;
      this.dragMovedPx += Math.hypot(dx, dy);

      if (this.tourState.active && this.dragMovedPx > 4) {
        this.cancelTourSilently(true);
      }

      this.userHasOrbited = true;
      if (this.dragMode === 'orbit') {
        // Silky unrestricted 360° spherical orbit (natural CAD OrbitControls feel)
        this.sphericalTarget.theta -= dx * 0.0068;
        this.sphericalTarget.phi = Math.max(
          0.1,
          Math.min(1.46, this.sphericalTarget.phi - dy * 0.0056),
        );
      } else if (this.dragMode === 'pan') {
        const panScale = this.sphericalCurrent.radius * 0.00145;
        this.camera.getWorldDirection(this.scratchCamForward);
        this.scratchPanRight
          .crossVectors(this.scratchCamForward, this.scratchUpAxis)
          .normalize();
        this.scratchPanForward
          .crossVectors(this.scratchUpAxis, this.scratchPanRight)
          .normalize();

        this.lookTarget.addScaledVector(this.scratchPanRight, -dx * panScale);
        this.lookTarget.addScaledVector(this.scratchPanForward, dy * panScale * 0.85);
        this.lookTarget.y = Math.max(0.6, Math.min(4.4, this.lookTarget.y + dy * panScale * 0.25));
        this.lookTarget.x = Math.max(-6.5, Math.min(6.5, this.lookTarget.x));
        this.lookTarget.z = Math.max(-8.5, Math.min(8.5, this.lookTarget.z));
      }
      return;
    }

    const _nowH = performance.now();
    if (_nowH - this.lastHoverRaycastMs < 45) return;
    this.lastHoverRaycastMs = _nowH;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
    this.scratchNdc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.scratchRaycaster.setFromCamera(this.scratchNdc, this.camera);
    const hits = this.scratchRaycaster.intersectObjects(this.pickTargets, false);
    const hitId = hits.length > 0 ? String(hits[0].object.userData.tenantId ?? '') : null;
    this.hoveredTenantId = hitId || null;
    canvas.style.cursor = hitId ? 'pointer' : 'grab';
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    const canvas = this.runtime.renderer.domElement;
    this.activePointers.delete(e.pointerId);
    if (canvas.hasPointerCapture?.(e.pointerId)) {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    }

    const prevMode = this.dragMode;
    if (this.activePointerId === e.pointerId || this.activePointers.size === 0) {
      this.dragMode = 'none';
      this.activePointerId = null;
      canvas.style.cursor = this.hoveredTenantId ? 'pointer' : 'grab';
    }

    if (prevMode !== 'orbit') return;
    const totalMove = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
    if (totalMove < 7 && this.dragMovedPx < 9) {
      const rect = canvas.getBoundingClientRect();
      this.scratchNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      this.scratchRaycaster.setFromCamera(this.scratchNdc, this.camera);
      const hits = this.scratchRaycaster.intersectObjects(this.pickTargets, false);
      if (hits.length > 0) {
        const tenantId = String(hits[0].object.userData.tenantId ?? '');
        if (tenantId) {
          this.onSelectTenant(tenantId);
        }
      }
    }
  };

  private readonly handlePointerCancel = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    this.dragMode = 'none';
    this.activePointerId = null;
    this.runtime.renderer.domElement.style.cursor = 'grab';
  };

  private readonly handlePointerLeave = (): void => {
    if (this.dragMode === 'none') {
      this.hoveredTenantId = null;
    }
  };

  private readonly handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  // Rule 12: NEVER call e.preventDefault() on bare mouse wheel; zoom ONLY on Ctrl/Meta/Alt + Wheel
  private readonly handleWheel = (e: WheelEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.08 : 0.92;
      this.zoomBy(factor);
    }
  };

  private attachPointerEvents(): void {
    const canvas = this.runtime.renderer.domElement;
    canvas.style.cursor = 'grab';
    canvas.style.touchAction = 'none';
    canvas.style.userSelect = 'none';
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerCancel);
    canvas.addEventListener('pointerleave', this.handlePointerLeave);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    canvas.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    const canvas = this.runtime.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerCancel);
    canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    canvas.removeEventListener('contextmenu', this.handleContextMenu);
    canvas.removeEventListener('wheel', this.handleWheel);
    this.runtime.dispose();
  }
}
