import { useEffect, useRef } from 'react';
import type {
  FleetVaultRuntimeState,
  LightingAtmosphere,
} from '../engine/types';
import {
  HypervisorCorridorController,
  type ChamberCalloutPayload,
} from '../graphics/hypervisorCorridorScene';
import type { RenderTier } from '../graphics/studioStageRuntime';
import type { PrimaryCameraPreset, Translations } from '../i18n/translations';

export interface HypervisorStageProps {
  fleet: readonly FleetVaultRuntimeState[];
  selectedTenantId: string;
  scenario: 'normal' | 'rogue-loop' | 'oob-escape';
  cameraPreset: PrimaryCameraPreset;
  atmosphere: LightingAtmosphere;
  cutawayEnabled: boolean;
  orbitPaused: boolean;
  cameraResetToken: number;
  onSelectTenant: (tenantId: string) => void;
  onSelectScenario: (scenario: 'normal' | 'rogue-loop' | 'oob-escape') => void;
  onCameraPresetChange: (preset: PrimaryCameraPreset) => void;
  onAtmosphereChange: (mode: LightingAtmosphere) => void;
  onToggleCutaway: () => void;
  onToggleOrbitPaused: () => void;
  t: Translations;
}

const CAMERA_PRESETS: readonly PrimaryCameraPreset[] = [
  'corridor',
  'macro',
  'bus',
  'topdown',
];

const LIGHTING_MODES: readonly LightingAtmosphere[] = [
  'obsidian',
  'cleanroom',
  'thermal',
];

export default function HypervisorStage({
  fleet,
  selectedTenantId,
  scenario,
  cameraPreset,
  atmosphere,
  cutawayEnabled,
  orbitPaused,
  cameraResetToken,
  onSelectTenant,
  onSelectScenario,
  onCameraPresetChange,
  onAtmosphereChange,
  onToggleCutaway,
  onToggleOrbitPaused,
  t,
}: HypervisorStageProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<HypervisorCorridorController | null>(null);

  // Rule 9: Direct DOM refs mutated inside rAF — ZERO React setState in rAF!
  const fpsRef = useRef<HTMLDivElement | null>(null);
  const calloutRef = useRef<HTMLDivElement | null>(null);
  const calloutBadgeRef = useRef<HTMLDivElement | null>(null);
  const calloutTitleRef = useRef<HTMLDivElement | null>(null);
  const calloutSubRef = useRef<HTMLDivElement | null>(null);

  const onSelectTenantRef = useRef(onSelectTenant);
  onSelectTenantRef.current = onSelectTenant;

  // Mount ONE persistent Three.js stage lifecycle
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const handleHudTick = (fps: number, cpuMs: number, tier: RenderTier) => {
      if (fpsRef.current) {
        const suffix = tier === 'balanced-swiftshader' ? 'SW' : 'GPU';
        fpsRef.current.textContent = `${Math.min(60, fps)} FPS · ${cpuMs.toFixed(1)}ms | ${suffix}`;
      }
    };

    const handleCalloutFrame = (payload: ChamberCalloutPayload) => {
      const box = calloutRef.current;
      if (!box) return;
      if (!payload.visible) {
        box.style.opacity = '0';
        return;
      }
      box.style.opacity = '1';
      box.dataset.tone = payload.tone;
      box.style.transform = `translate3d(${Math.round(payload.x)}px, ${Math.round(payload.y)}px, 0)`;
      if (calloutBadgeRef.current && calloutBadgeRef.current.textContent !== payload.badge) {
        calloutBadgeRef.current.textContent = payload.badge;
      }
      if (calloutTitleRef.current && calloutTitleRef.current.textContent !== payload.title) {
        calloutTitleRef.current.textContent = payload.title;
      }
      if (calloutSubRef.current && calloutSubRef.current.textContent !== payload.subtitle) {
        calloutSubRef.current.textContent = payload.subtitle;
      }
    };

    const ctrl = new HypervisorCorridorController({
      container: host,
      initialFleet: fleet,
      initialSelectedTenantId: selectedTenantId,
      initialPreset: cameraPreset,
      initialAtmosphere: atmosphere,
      initialCutaway: cutawayEnabled,
      onSelectTenant: (tid) => onSelectTenantRef.current(tid),
      onHudTick: handleHudTick,
      onCalloutFrame: handleCalloutFrame,
    });
    controllerRef.current = ctrl;

    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
    // Intentionally mount once; incremental updates flow through dedicated sync effects
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    controllerRef.current?.syncStateToScene(fleet, selectedTenantId);
  }, [fleet, selectedTenantId]);

  useEffect(() => {
    controllerRef.current?.applyCameraPreset(cameraPreset, false);
  }, [cameraPreset]);

  useEffect(() => {
    controllerRef.current?.applyAtmosphere(atmosphere);
  }, [atmosphere]);

  useEffect(() => {
    controllerRef.current?.setCutaway(cutawayEnabled);
  }, [cutawayEnabled]);

  useEffect(() => {
    controllerRef.current?.setOrbitPaused(orbitPaused);
  }, [orbitPaused]);

  useEffect(() => {
    if (cameraResetToken > 0) {
      controllerRef.current?.resetCamera();
    }
  }, [cameraResetToken]);

  const activeModeStatus = `${t.stage.lightingLabels[atmosphere].toUpperCase()} · ${t.stage.cameraLabels[cameraPreset].toUpperCase()}${cutawayEnabled ? ' · CUTAWAY' : ''}`;

  return (
    <section className="stage-shell" aria-label="3D WASI Hypervisor Isolation Corridor">
      <div ref={hostRef} className="stage-canvas-host" />

      {/* Top HUD Bar: Camera Presets, Lighting Atmospheres, Cutaway, Zoom, Live FPS */}
      <div className="stage-hud-top">
        <div className="hud-toolbar-stack">
          <div className="hud-group" role="group" aria-label="Camera views">
            {CAMERA_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`hud-btn ${cameraPreset === preset ? 'active' : ''}`}
                onClick={() => onCameraPresetChange(preset)}
              >
                {t.stage.cameraLabels[preset]}
              </button>
            ))}
          </div>

          <div className="hud-group" role="group" aria-label="Lighting studio">
            {LIGHTING_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                className={`hud-btn ${atmosphere === mode ? 'active' : ''}`}
                onClick={() => onAtmosphereChange(mode)}
              >
                {t.stage.lightingLabels[mode]}
              </button>
            ))}
          </div>

          <div className="hud-group" role="group" aria-label="Cutaway and zoom controls">
            <button
              type="button"
              className={`hud-btn ${cutawayEnabled ? 'cutaway-active' : ''}`}
              onClick={onToggleCutaway}
            >
              {cutawayEnabled ? t.stage.cutawayOn : t.stage.cutawayOff}
            </button>
            <button
              type="button"
              className="hud-btn"
              onClick={() => controllerRef.current?.zoomBy(0.84)}
              aria-label="Zoom in 3D view"
            >
              {t.stage.zoomIn}
            </button>
            <button
              type="button"
              className="hud-btn"
              onClick={() => controllerRef.current?.zoomBy(1.18)}
              aria-label="Zoom out 3D view"
            >
              {t.stage.zoomOut}
            </button>
            <button
              type="button"
              className="hud-btn"
              onClick={() => {
                onCameraPresetChange('corridor');
                controllerRef.current?.resetCamera();
              }}
            >
              {t.stage.zoomReset}
            </button>
            <button
              type="button"
              className="hud-btn"
              onClick={onToggleOrbitPaused}
            >
              {orbitPaused ? t.stage.orbitResume : t.stage.orbitPause}
            </button>
          </div>
        </div>

        <div className="hud-status-cluster">
          <div ref={fpsRef} className="hud-fps-pill">
            60 FPS · 1.4ms | SW
          </div>
          <div className="hud-mode-pill">{activeModeStatus}</div>
        </div>
      </div>

      {/* Single Hover/Selected 3D Callout Pin (direct DOM mutation — ZERO rAF setState!) */}
      <div
        ref={calloutRef}
        className="stage-callout-pin"
        data-tone="isolated"
        style={{ opacity: 0 }}
        aria-hidden="true"
      >
        <div ref={calloutBadgeRef} className="callout-badge">
          WASI 0.2 ISOLATED
        </div>
        <div ref={calloutTitleRef} className="callout-title">
          T08 · OOB Escape Probe
        </div>
        <div ref={calloutSubRef} className="callout-sub">
          4/16p (256 KiB) · PROT_NONE ARMED
        </div>
      </div>

      {/* Bottom HUD Bar: Live Fault-Injection Scenarios + Rule 12 Scroll-Safe Zoom Hint */}
      <div className="stage-hud-bottom">
        <div className="hud-scenario-bar" role="group" aria-label="Fault injection presets">
          <button
            type="button"
            className={`hud-scenario-btn ${scenario === 'normal' ? 'active-healthy' : ''}`}
            onClick={() => onSelectScenario('normal')}
          >
            {t.stage.scenarioHealthy}
          </button>
          <button
            type="button"
            className={`hud-scenario-btn ${scenario === 'rogue-loop' ? 'active-rogue' : ''}`}
            onClick={() => onSelectScenario('rogue-loop')}
          >
            {t.stage.scenarioRogue}
          </button>
          <button
            type="button"
            className={`hud-scenario-btn ${scenario === 'oob-escape' ? 'active-oob' : ''}`}
            onClick={() => onSelectScenario('oob-escape')}
          >
            {t.stage.scenarioOob}
          </button>
        </div>

        <div className="hud-zoom-hint">{t.stage.zoomHint}</div>
      </div>
    </section>
  );
}
