import { useEffect, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { CameraPreset, FleetVaultRuntimeState } from '../engine/types';
import { formatFpsTelemetry } from '../engine/wave9Runtime';
import type { Translations } from '../i18n/translations';

interface VaultScene3DProps {
  fleet: FleetVaultRuntimeState[];
  selectedTenantId: string;
  cameraPreset: CameraPreset;
  orbitPaused: boolean;
  cameraResetToken: number;
  fpsPillRef?: RefObject<HTMLSpanElement | null>;
  onSelectTenant: (tenantId: string) => void;
  t: Translations['vault'];
}

interface VaultNodeRefs {
  tenantId: string;
  angle: number;
  group: THREE.Group;
  fuelRing: THREE.Mesh;
  fuelRingMat: THREE.MeshStandardMaterial;
  guardShield: THREE.Mesh;
  guardShieldMat: THREE.MeshStandardMaterial;
  guardPulseRing: THREE.Mesh;
  guardPulseMat: THREE.MeshBasicMaterial;
  busBridgeMat: THREE.MeshStandardMaterial;
  selectRing: THREE.Mesh;
  baseCapMat: THREE.MeshStandardMaterial;
}

const ORBIT_RADIUS = 4.65;

export default function VaultScene3D({
  fleet,
  selectedTenantId,
  cameraPreset,
  orbitPaused,
  cameraResetToken,
  fpsPillRef,
  onSelectTenant,
  t,
}: VaultScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const fleetRef = useRef(fleet);
  fleetRef.current = fleet;
  const selectedRef = useRef(selectedTenantId);
  selectedRef.current = selectedTenantId;
  const presetRef = useRef(cameraPreset);
  presetRef.current = cameraPreset;
  const pausedRef = useRef(orbitPaused);
  pausedRef.current = orbitPaused;
  const resetTokenRef = useRef(cameraResetToken);
  resetTokenRef.current = cameraResetToken;
  const fpsRefHolder = useRef(fpsPillRef);
  fpsRefHolder.current = fpsPillRef;

  useEffect(() => {
    const host = containerRef.current;
    if (!host) {
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = Math.max(host.clientWidth, 320);
    const height = Math.max(host.clientHeight, 300);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0xf4f7fb, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    // Safe DOM canvas mount via replaceChildren()
    host.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xf4f7fb, 18, 34);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 7.1, 11.4);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.minDistance = 4.2;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.target.set(0, 0.55, 0);

    // Industrial Porcelain Daylight Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.35);
    hemiLight.position.set(0, 14, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.25);
    keyLight.position.set(8, 13, 9);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.85);
    rimLight.position.set(-9, 7, -8);
    scene.add(rimLight);

    // Porcelain Architectural Drafting Floor
    const floorGroup = new THREE.Group();
    scene.add(floorGroup);

    const floorPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(7.4, 7.6, 0.16, 64),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.04,
      })
    );
    floorPlate.position.y = -0.14;
    floorGroup.add(floorPlate);

    const floorRim = new THREE.Mesh(
      new THREE.RingGeometry(7.28, 7.42, 64),
      new THREE.MeshBasicMaterial({ color: 0xcbd5e1, side: THREE.DoubleSide })
    );
    floorRim.rotation.x = -Math.PI / 2;
    floorRim.position.y = -0.055;
    floorGroup.add(floorRim);

    const orbitTrack = new THREE.Mesh(
      new THREE.RingGeometry(ORBIT_RADIUS - 0.05, ORBIT_RADIUS + 0.05, 96),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    orbitTrack.rotation.x = -Math.PI / 2;
    orbitTrack.position.y = -0.05;
    floorGroup.add(orbitTrack);

    const innerTrack = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.16, 64),
      new THREE.MeshBasicMaterial({ color: 0xbfdbfe, side: THREE.DoubleSide })
    );
    innerTrack.rotation.x = -Math.PI / 2;
    innerTrack.position.y = -0.05;
    floorGroup.add(innerTrack);

    // Central Host Runtime Bus (Machined Porcelain + Cobalt Core)
    const hostBusGroup = new THREE.Group();
    scene.add(hostBusGroup);

    const busPedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.42, 1.62, 0.36, 8),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.35,
        metalness: 0.22,
      })
    );
    busPedestal.position.y = 0.14;
    hostBusGroup.add(busPedestal);

    const busCore = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 1.18, 1.55, 8),
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.25,
        metalness: 0.18,
      })
    );
    busCore.position.y = 1.05;
    hostBusGroup.add(busCore);

    const busCrownRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.14, 0.075, 16, 48),
      new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        roughness: 0.22,
        metalness: 0.45,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.16,
      })
    );
    busCrownRing.rotation.x = Math.PI / 2;
    busCrownRing.position.y = 1.82;
    hostBusGroup.add(busCrownRing);

    const busLowerRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.24, 0.055, 12, 48),
      new THREE.MeshStandardMaterial({
        color: 0x059669,
        roughness: 0.28,
        metalness: 0.35,
        emissive: 0x059669,
        emissiveIntensity: 0.15,
      })
    );
    busLowerRing.rotation.x = Math.PI / 2;
    busLowerRing.position.y = 0.44;
    hostBusGroup.add(busLowerRing);

    const busSpindle = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        roughness: 0.2,
        metalness: 0.5,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.22,
      })
    );
    busSpindle.position.y = 2.38;
    hostBusGroup.add(busSpindle);

    // 8 Translucent Multi-Tenant Glass Memory Vaults
    const orbitalGroup = new THREE.Group();
    scene.add(orbitalGroup);

    const vaultNodes: VaultNodeRefs[] = [];
    const currentFleet = fleetRef.current;

    currentFleet.forEach((item, idx) => {
      const angle = (idx / currentFleet.length) * Math.PI * 2;
      const vx = Math.cos(angle) * ORBIT_RADIUS;
      const vz = Math.sin(angle) * ORBIT_RADIUS;

      // Radial Host Runtime Bus Bridge
      const bridgeLength = ORBIT_RADIUS - 2.1;
      const busBridgeMat = new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        roughness: 0.35,
        metalness: 0.3,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.12,
      });
      const bridge = new THREE.Mesh(
        new THREE.BoxGeometry(bridgeLength, 0.07, 0.14),
        busBridgeMat
      );
      const midR = 1.25 + bridgeLength / 2;
      bridge.position.set(Math.cos(angle) * midR, 0.06, Math.sin(angle) * midR);
      bridge.rotation.y = -angle;
      orbitalGroup.add(bridge);

      const vGroup = new THREE.Group();
      vGroup.position.set(vx, 0, vz);
      orbitalGroup.add(vGroup);

      // Porcelain Base Pedestal
      const baseCapMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.35,
        metalness: 0.16,
      });
      const vBase = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.94, 0.22, 24), baseCapMat);
      vBase.position.y = 0.08;
      vGroup.add(vBase);

      // Selection Reticle Ring
      const selectRing = new THREE.Mesh(
        new THREE.RingGeometry(1.06, 1.18, 32),
        new THREE.MeshBasicMaterial({
          color: 0x1d4ed8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.0,
        })
      );
      selectRing.rotation.x = -Math.PI / 2;
      selectRing.position.y = 0.02;
      vGroup.add(selectRing);

      // Translucent Glass Memory Vault Enclosure
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.36,
        roughness: 0.1,
        metalness: 0.05,
        reflectivity: 0.85,
        depthWrite: false,
      });
      const glassCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 2.05, 24, 1, false), glassMat);
      glassCyl.position.y = 1.22;
      vGroup.add(glassCyl);

      // Architectural Rim Wireframe Caps
      const topCap = new THREE.Mesh(
        new THREE.TorusGeometry(0.76, 0.028, 8, 32),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.45 })
      );
      topCap.rotation.x = Math.PI / 2;
      topCap.position.y = 2.24;
      vGroup.add(topCap);

      // 64 KiB Linear Memory Page Slabs inside the Glass Vault
      const slabCount = Math.min(7, Math.max(2, Math.ceil(item.descriptor.initialPages / 3) + 1));
      for (let s = 0; s < slabCount; s++) {
        const slabColor = s === 0 ? 0x1d4ed8 : s === 1 ? 0x059669 : 0x60a5fa;
        const slab = new THREE.Mesh(
          new THREE.CylinderGeometry(0.56, 0.56, 0.14, 18),
          new THREE.MeshStandardMaterial({
            color: slabColor,
            roughness: 0.25,
            metalness: 0.15,
            transparent: true,
            opacity: s === 0 ? 0.92 : 0.78,
          })
        );
        slab.position.y = 0.34 + s * 0.24;
        vGroup.add(slab);
      }

      // Draining Cobalt Fuel Ring
      const fuelRingMat = new THREE.MeshStandardMaterial({
        color: 0x1d4ed8,
        roughness: 0.2,
        metalness: 0.35,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.2,
      });
      const fuelRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.062, 12, 40),
        fuelRingMat
      );
      fuelRing.rotation.x = Math.PI / 2;
      fuelRing.position.y = 1.48;
      vGroup.add(fuelRing);

      // Crimson Guard-Page Containment Barrier (PROT_NONE)
      const guardShieldMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.25,
        metalness: 0.1,
        emissive: 0xdc2626,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const guardShield = new THREE.Mesh(
        new THREE.CylinderGeometry(1.12, 1.12, 2.34, 6, 1, true),
        guardShieldMat
      );
      guardShield.position.y = 1.25;
      vGroup.add(guardShield);

      // Crimson Expanding Shockwave Ring for OOB Traps
      const guardPulseMat = new THREE.MeshBasicMaterial({
        color: 0xdc2626,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
      });
      const guardPulseRing = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.24, 6), guardPulseMat);
      guardPulseRing.rotation.x = -Math.PI / 2;
      guardPulseRing.position.y = 1.2;
      vGroup.add(guardPulseRing);

      vaultNodes.push({
        tenantId: item.descriptor.tenantId,
        angle,
        group: vGroup,
        fuelRing,
        fuelRingMat,
        guardShield,
        guardShieldMat,
        guardPulseRing,
        guardPulseMat,
        busBridgeMat,
        selectRing,
        baseCapMat,
      });
    });

    // Camera transition state
    const desiredCamPos = new THREE.Vector3(0, 7.1, 11.4);
    const desiredTarget = new THREE.Vector3(0, 0.55, 0);
    let lastPreset = presetRef.current;
    let lastSelected = selectedRef.current;
    let lastResetToken = resetTokenRef.current;
    let lerpingCamera = false;

    const reducedMotionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let prefersReducedMotion = reducedMotionQuery?.matches ?? false;
    const onReducedMotionChange = (ev: MediaQueryListEvent) => {
      prefersReducedMotion = ev.matches;
    };
    reducedMotionQuery?.addEventListener('change', onReducedMotionChange);

    let isPageHidden = typeof document !== 'undefined' ? document.hidden : false;
    let isInViewport = true;
    let orbitYaw = 0;
    let simElapsed = 0;
    let lastFrameTime = performance.now();
    let fpsWindowStart = lastFrameTime;
    let fpsFrames = 0;
    let fpsFrameMsSum = 0;
    let rafId = 0;

    const shouldRunLoop = () => !isPageHidden && isInViewport;

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const animate = (now: number) => {
      if (!shouldRunLoop()) {
        rafId = 0;
        return;
      }
      rafId = window.requestAnimationFrame(animate);
      const rawMs = Math.max(0, now - lastFrameTime);
      const dt = Math.min(Math.max(0, (now - lastFrameTime) / 1000), 0.05);
      lastFrameTime = now;

      if (!pausedRef.current && !prefersReducedMotion) {
        orbitYaw += dt * 0.14;
        simElapsed += dt;
      }
      const elapsed = simElapsed;

      orbitalGroup.rotation.y = orbitYaw;
      busSpindle.rotation.y = prefersReducedMotion ? 0.4 : elapsed * 0.9;
      busSpindle.position.y = prefersReducedMotion ? 2.38 : 2.38 + Math.sin(elapsed * 2.1) * 0.08;

      const activeFleet = fleetRef.current;
      const selId = selectedRef.current;
      const activePreset = presetRef.current;

      // Sync each vault's visual fuel ring & crimson guard barrier from deterministic state
      vaultNodes.forEach((node) => {
        const state = activeFleet.find((f) => f.descriptor.tenantId === node.tenantId);
        if (!state) return;

        const { execution } = state;
        const isSelected = node.tenantId === selId;
        const isOobFlared = execution.memoryReport.guardBarrierFlared;
        const isPreempted = execution.preempted;

        // Selection reticle
        const selMat = node.selectRing.material as THREE.MeshBasicMaterial;
        selMat.opacity = isSelected ? 0.92 : 0.0;
        selMat.color.setHex(isOobFlared ? 0xdc2626 : isPreempted ? 0xd97706 : 0x1d4ed8);
        node.baseCapMat.color.setHex(isSelected ? 0xdbeafe : 0xe2e8f0);

        // Draining Cobalt Fuel Ring dynamics
        const remainRatio = Math.max(0.08, execution.fuelRemaining / Math.max(1, execution.fuelLimit));
        const pulseScale = prefersReducedMotion
          ? 1.0
          : 0.96 + 0.04 * Math.sin(elapsed * 2.8 + node.angle);
        node.fuelRing.scale.set(
          0.78 + remainRatio * 0.24 * pulseScale,
          0.78 + remainRatio * 0.24 * pulseScale,
          1
        );
        node.fuelRing.position.y = 0.52 + remainRatio * 1.42;
        node.fuelRing.rotation.z = prefersReducedMotion
          ? 0
          : elapsed * (isPreempted ? 0.2 : 0.85);

        if (isOobFlared) {
          node.fuelRingMat.color.setHex(0xdc2626);
          node.fuelRingMat.emissive.setHex(0xdc2626);
          node.fuelRingMat.emissiveIntensity = 0.45;
          node.busBridgeMat.color.setHex(0xdc2626);
          node.busBridgeMat.emissive.setHex(0xdc2626);
          node.busBridgeMat.emissiveIntensity = 0.35;
        } else if (isPreempted) {
          node.fuelRingMat.color.setHex(0xd97706);
          node.fuelRingMat.emissive.setHex(0xd97706);
          node.fuelRingMat.emissiveIntensity = 0.35;
          node.busBridgeMat.color.setHex(0xd97706);
          node.busBridgeMat.emissive.setHex(0xd97706);
          node.busBridgeMat.emissiveIntensity = 0.22;
        } else {
          node.fuelRingMat.color.setHex(0x1d4ed8);
          node.fuelRingMat.emissive.setHex(0x1d4ed8);
          node.fuelRingMat.emissiveIntensity = 0.18;
          node.busBridgeMat.color.setHex(isSelected ? 0x059669 : 0x1d4ed8);
          node.busBridgeMat.emissive.setHex(isSelected ? 0x059669 : 0x1d4ed8);
          node.busBridgeMat.emissiveIntensity = 0.12;
        }

        // Crimson PROT_NONE Guard-Page Barrier Flare
        if (isOobFlared) {
          if (prefersReducedMotion) {
            node.guardShieldMat.opacity = 0.38;
            node.guardPulseMat.opacity = 0.55;
            node.guardPulseRing.scale.set(1.18, 1.18, 1);
            node.guardPulseRing.position.y = 1.2;
          } else {
            const flareWave = (elapsed * 1.45) % 1;
            node.guardShieldMat.opacity = 0.32 + 0.2 * Math.sin(elapsed * 7.0);
            node.guardShield.rotation.y = -elapsed * 0.9;
            node.guardPulseMat.opacity = (1 - flareWave) * 0.85;
            const ringScale = 1 + flareWave * 0.55;
            node.guardPulseRing.scale.set(ringScale, ringScale, 1);
            node.guardPulseRing.position.y = 0.4 + flareWave * 1.75;
          }
        } else {
          node.guardShieldMat.opacity = 0.0;
          node.guardPulseMat.opacity = 0.0;
        }
      });

      // Smooth Frame-Rate-Independent Camera Preset Transition
      if (
        activePreset !== lastPreset ||
        (activePreset === 'tenant' && selId !== lastSelected) ||
        resetTokenRef.current !== lastResetToken
      ) {
        lastPreset = activePreset;
        lastSelected = selId;
        lastResetToken = resetTokenRef.current;
        lerpingCamera = true;
      }

      if (lerpingCamera || activePreset === 'tenant') {
        if (activePreset === 'vault') {
          desiredCamPos.set(0, 7.1, 11.4);
          desiredTarget.set(0, 0.55, 0);
        } else if (activePreset === 'topdown') {
          desiredCamPos.set(0, 14.4, 0.25);
          desiredTarget.set(0, 0, 0);
        } else {
          const focusNode = vaultNodes.find((n) => n.tenantId === selId) ?? vaultNodes[0];
          const worldPos = new THREE.Vector3();
          focusNode.group.getWorldPosition(worldPos);
          const dir = worldPos.clone().normalize();
          desiredTarget.set(worldPos.x, 1.1, worldPos.z);
          desiredCamPos.set(
            worldPos.x + dir.x * 3.8 + 0.6,
            3.25,
            worldPos.z + dir.z * 3.8 + 0.6
          );
        }

        const camAlpha = prefersReducedMotion ? 1 : 1 - Math.exp(-5.0 * dt);
        const targetAlpha = prefersReducedMotion ? 1 : 1 - Math.exp(-5.8 * dt);
        camera.position.lerp(desiredCamPos, camAlpha);
        controls.target.lerp(desiredTarget, targetAlpha);
        if (
          activePreset !== 'tenant' &&
          camera.position.distanceTo(desiredCamPos) < 0.06 &&
          controls.target.distanceTo(desiredTarget) < 0.06
        ) {
          lerpingCamera = false;
        }
      }

      controls.update();
      renderer?.render(scene, camera);

      // Throttled 500ms Live FPS / Frame-Time telemetry pill (zero 60Hz React re-renders)
      fpsFrames += 1;
      fpsFrameMsSum += rawMs;
      const elapsedWindow = now - fpsWindowStart;
      const pillEl = fpsRefHolder.current?.current;
      if (elapsedWindow >= 500 && pillEl) {
        const fps = (fpsFrames * 1000) / Math.max(elapsedWindow, 1);
        const avgMs = fpsFrameMsSum / Math.max(fpsFrames, 1);
        const mode = prefersReducedMotion ? 'reduced' : pausedRef.current ? 'paused' : 'live';
        pillEl.textContent = formatFpsTelemetry(fps, avgMs, mode);
        fpsWindowStart = now;
        fpsFrames = 0;
        fpsFrameMsSum = 0;
      }
    };

    const startLoop = () => {
      if (rafId !== 0 || !shouldRunLoop()) return;
      lastFrameTime = performance.now();
      fpsWindowStart = lastFrameTime;
      fpsFrames = 0;
      fpsFrameMsSum = 0;
      rafId = window.requestAnimationFrame(animate);
    };

    const handleVisibilityChange = () => {
      isPageHidden = document.hidden;
      if (isPageHidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isInViewport = entries.some(
                (entry) => entry.isIntersecting && entry.intersectionRatio >= 0.05
              );
              if (isInViewport) {
                startLoop();
              } else {
                stopLoop();
              }
            },
            { threshold: 0.05 }
          )
        : null;
    intersectionObserver?.observe(host);

    const handleUserPointerStart = () => {
      if (presetRef.current !== 'tenant') {
        lerpingCamera = false;
      }
    };
    controls.addEventListener('start', handleUserPointerStart);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 280);
        const h = Math.max(Math.floor(entry.contentRect.height), 260);
        renderer?.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer?.setSize(w, h);
      }
    });
    resizeObserver.observe(host);

    startLoop();

    return () => {
      stopLoop();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      intersectionObserver?.disconnect();
      reducedMotionQuery?.removeEventListener('change', onReducedMotionChange);
      controls.removeEventListener('start', handleUserPointerStart);
      resizeObserver.disconnect();

      // Complete WebGL GPU resource cleanup across the entire scene graph
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      const disposedTexs = new Set<THREE.Texture>();
      scene.traverse((obj) => {
        if (
          obj instanceof THREE.Mesh ||
          obj instanceof THREE.Line ||
          obj instanceof THREE.Points ||
          obj instanceof THREE.Sprite
        ) {
          if ('geometry' in obj && obj.geometry && !disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!mat || disposedMats.has(mat)) continue;
            disposedMats.add(mat);
            for (const val of Object.values(mat)) {
              if (val instanceof THREE.Texture && !disposedTexs.has(val)) {
                disposedTexs.add(val);
                val.dispose();
              }
            }
            mat.dispose();
          }
        }
      });

      controls.dispose();
      renderer?.renderLists?.dispose();
      renderer?.dispose();
      host.replaceChildren();
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div
        className="viewport-canvas-host"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
          background: '#f8fafc',
        }}
      >
        <div
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 11,
            fontWeight: 700,
            color: '#1d4ed8',
            marginBottom: 4,
            textAlign: 'center',
          }}
        >
          {t.fallbackTitle}
        </div>
        <div style={{ fontSize: 11, color: '#64748b', marginBottom: 8, textAlign: 'center' }}>
          {t.fallbackSub}
        </div>
        <svg
          viewBox="0 0 640 360"
          className="chart-svg"
          style={{ maxWidth: 620 }}
          role="img"
          aria-label={t.fallbackTitle}
        >
          <rect x="0" y="0" width="640" height="360" fill="#f8fafc" rx="8" />
          <circle cx="320" cy="180" r="126" fill="none" stroke="#cbd5e1" strokeDasharray="5 5" strokeWidth="1.5" />
          <circle cx="320" cy="180" r="52" fill="#eff6ff" stroke="#1d4ed8" strokeWidth="2" />
          <text x="320" y="176" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0f172a" fontFamily="monospace">
            WASI 0.2
          </text>
          <text x="320" y="191" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#1d4ed8" fontFamily="monospace">
            {t.hostBusLabel}
          </text>
          {fleet.map((item, idx) => {
            const angle = (idx / fleet.length) * Math.PI * 2 - Math.PI / 2;
            const cx = 320 + Math.cos(angle) * 126;
            const cy = 180 + Math.sin(angle) * 126;
            const flared = item.execution.memoryReport.guardBarrierFlared;
            const preempted = item.execution.preempted;
            const isSel = item.descriptor.tenantId === selectedTenantId;
            const strokeColor = flared ? '#dc2626' : preempted ? '#d97706' : '#1d4ed8';
            const fillColor = flared ? '#fef2f2' : preempted ? '#fffbeb' : '#ffffff';
            return (
              <g
                key={item.descriptor.tenantId}
                onClick={() => onSelectTenant(item.descriptor.tenantId)}
                style={{ cursor: 'pointer' }}
              >
                <line
                  x1="320"
                  y1="180"
                  x2={cx}
                  y2={cy}
                  stroke={strokeColor}
                  strokeWidth={isSel ? 2.5 : 1.4}
                  strokeOpacity="0.6"
                />
                {flared && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r="34"
                    fill="none"
                    stroke="#dc2626"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r="26"
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth={isSel ? 3 : 1.8}
                />
                <text x={cx} y={cy - 3} textAnchor="middle" fontSize="9" fontWeight="700" fill="#0f172a" fontFamily="monospace">
                  T0{idx + 1}
                </text>
                <text x={cx} y={cy + 9} textAnchor="middle" fontSize="8" fill={strokeColor} fontFamily="monospace">
                  {item.execution.memoryReport.currentPages}p
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  return <div ref={containerRef} className="viewport-canvas-host" />;
}
