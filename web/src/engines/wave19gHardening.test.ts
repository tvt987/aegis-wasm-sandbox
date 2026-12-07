import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { detectRenderTier } from '../graphics/studioStageRuntime';
import {
  WASM_GUIDED_TOUR_STOPS,
  advanceGuidedTourState,
  c2Smoothstep,
  cancelGuidedTour,
  cartesianToSphericalOffset,
  createIdleGuidedTourState,
  evaluateGuidedTourPose,
  shortestAngleDelta,
  startGuidedTour,
} from './wasmGuidedTour';
import { WasmAudioFoleyEngine } from './wasmAudioFoley';

const WEB_ROOT = path.resolve(__dirname, '../..');
const FORBIDDEN_EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

function createMockAudioParam(initial = 0) {
  return {
    value: initial,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  };
}

function createMockAudioContext() {
  const createdOscillators: Array<{
    type: OscillatorType;
    frequency: ReturnType<typeof createMockAudioParam>;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    onended: (() => void) | null;
  }> = [];
  const createdBufferSources: Array<{
    buffer: unknown;
    loop: boolean;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];

  const ctx = {
    state: 'running' as AudioContextState,
    currentTime: 1.0,
    sampleRate: 44100,
    destination: {} as AudioNode,
    createGain: vi.fn(() => ({
      gain: createMockAudioParam(1),
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
    createOscillator: vi.fn(() => {
      const osc = {
        type: 'sine' as OscillatorType,
        frequency: createMockAudioParam(440),
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null as (() => void) | null,
      };
      createdOscillators.push(osc);
      return osc;
    }),
    createBiquadFilter: vi.fn(() => ({
      type: 'lowpass' as BiquadFilterType,
      frequency: createMockAudioParam(350),
      Q: createMockAudioParam(1),
      connect: vi.fn(),
      disconnect: vi.fn(),
    })),
    createBuffer: vi.fn((_ch: number, len: number) => ({
      getChannelData: () => new Float32Array(len),
    })),
    createBufferSource: vi.fn(() => {
      const src = {
        buffer: null as unknown,
        loop: false,
        connect: vi.fn(),
        disconnect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      createdBufferSources.push(src);
      return src;
    }),
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    suspend: vi.fn(async () => {
      ctx.state = 'suspended';
    }),
    close: vi.fn(async () => {
      ctx.state = 'closed';
    }),
  };

  return { ctx, createdOscillators, createdBufferSources };
}

describe('Wave 19G Zero-Lag Hardening: Bundle Hygiene, Shadow Clamping & React Transitions', () => {
  it('enforces lean T=0 modulePreload exclusion and preload-helper placement in vite.config.ts', () => {
    const viteCfg = fs.readFileSync(path.join(WEB_ROOT, 'vite.config.ts'), 'utf-8');
    expect(viteCfg).toContain('modulePreload');
    expect(viteCfg).toContain('resolveDependencies');
    expect(viteCfg).toContain('ProjectDocsDrawer');
    expect(viteCfg).toContain('workbench-deep');
    expect(viteCfg).toContain('graphics-aaa');
    expect(viteCfg).toContain('three-postprocessing');
    expect(viteCfg).toContain('vite/preload-helper');
    expect(viteCfg).toContain("return 'vendor-react'");
    expect(viteCfg).toContain("return 'engine-core'");
  });

  it('clamps shadow maps to <= 1024 on discrete GPU and 512 BasicShadowMap on SwiftShader, with lazy discrete-only bloom', () => {
    const runtimeSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/graphics/studioStageRuntime.ts'),
      'utf-8',
    );
    const sceneSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/graphics/hypervisorCorridorScene.ts'),
      'utf-8',
    );

    expect(runtimeSrc).not.toContain('2048');
    expect(sceneSrc).not.toContain('2048');
    expect(runtimeSrc).toContain('THREE.BasicShadowMap');
    expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/EffectComposer.js')");
    expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/UnrealBloomPass.js')");
    expect(runtimeSrc).toContain("import('three/examples/jsm/postprocessing/OutputPass.js')");
    expect(runtimeSrc).not.toMatch(/^import\s+.*EffectComposer/m);
    expect(sceneSrc).not.toMatch(/\bPointLight\b/);

    const swProfile = detectRenderTier(null);
    expect(swProfile.tier).toBe('balanced-swiftshader');
    expect(swProfile.shadowMapSize).toBe(512);

    const mockDiscreteGl = {
      RENDERER: 1,
      VENDOR: 2,
      getExtension: () => ({
        UNMASKED_RENDERER_WEBGL: 101,
        UNMASKED_VENDOR_WEBGL: 102,
      }),
      getParameter: (param: number) =>
        param === 101 ? 'NVIDIA GeForce RTX 4080' : 'NVIDIA Corporation',
    } as unknown as WebGL2RenderingContext;
    const hwProfile = detectRenderTier(mockDiscreteGl);
    expect(hwProfile.tier).toBe('high-gpu');
    expect(hwProfile.shadowMapSize).toBeLessThanOrEqual(1024);
  });

  it('wraps non-urgent Wasm computations in useDeferredValue and startTransition across App.tsx and WorkbenchDeep.tsx', () => {
    const appSrc = fs.readFileSync(path.join(WEB_ROOT, 'src/App.tsx'), 'utf-8');
    const wbSrc = fs.readFileSync(path.join(WEB_ROOT, 'src/components/WorkbenchDeep.tsx'), 'utf-8');
    const stageSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/components/HypervisorStage.tsx'),
      'utf-8',
    );
    const cssSrc = fs.readFileSync(path.join(WEB_ROOT, 'src/styles/obsidian.css'), 'utf-8');

    expect(appSrc).toContain('useDeferredValue');
    expect(appSrc).toContain('startTransition');
    expect(wbSrc).toContain('useDeferredValue');
    expect(wbSrc).toContain('startTransition');
    expect(stageSrc).toContain('data-testid="guided-tour-btn"');
    expect(stageSrc).toContain('data-testid="sound-foley-btn"');
    expect(stageSrc).not.toContain('useState');
    expect(cssSrc).not.toMatch(/backdrop-filter\s*:/i);
    expect(FORBIDDEN_EMOJI.test(stageSrc)).toBe(false);
    expect(FORBIDDEN_EMOJI.test(appSrc)).toBe(false);
  });
});

describe('Wave 19G 4-Stop Guided Cinematic Camera Tour (C2 Smoothstep)', () => {
  it('defines 4 bespoke hypervisor stops with bilingual titles, non-human Stop 01 focus, and zero emojis', () => {
    expect(WASM_GUIDED_TOUR_STOPS).toHaveLength(4);
    expect(WASM_GUIDED_TOUR_STOPS[0].id).toBe('interceptor-console');
    expect(WASM_GUIDED_TOUR_STOPS[0].titleEn).toContain('Containment Interceptor Drone');
    expect(WASM_GUIDED_TOUR_STOPS[0].titleEn).toContain('WASI Console');
    expect(WASM_GUIDED_TOUR_STOPS[0].titleEn).not.toMatch(/Engineer|Operator/i);
    expect(WASM_GUIDED_TOUR_STOPS[0].titleVi).not.toMatch(/Kỹ Sư/i);
    const ids = new Set(WASM_GUIDED_TOUR_STOPS.map((s) => s.id));
    expect(ids.size).toBe(4);
    for (let i = 0; i < WASM_GUIDED_TOUR_STOPS.length; i++) {
      const stop = WASM_GUIDED_TOUR_STOPS[i];
      expect(stop.index).toBe(i);
      expect(stop.transitionSec).toBeGreaterThan(0.5);
      expect(stop.dwellSec).toBeGreaterThan(2.0);
      expect(FORBIDDEN_EMOJI.test(stop.titleEn)).toBe(false);
      expect(FORBIDDEN_EMOJI.test(stop.titleVi)).toBe(false);
    }
  });

  it('evaluates C2-continuous quintic smootherstep with zero boundary velocity and acceleration', () => {
    expect(c2Smoothstep(-0.5)).toBe(0);
    expect(c2Smoothstep(0)).toBe(0);
    expect(c2Smoothstep(0.5)).toBeCloseTo(0.5, 6);
    expect(c2Smoothstep(1)).toBe(1);
    expect(c2Smoothstep(2.0)).toBe(1);
    expect(c2Smoothstep(Number.NaN)).toBe(0);

    const eps = 0.001;
    const slopeStart = (c2Smoothstep(eps) - c2Smoothstep(0)) / eps;
    const slopeEnd = (c2Smoothstep(1) - c2Smoothstep(1 - eps)) / eps;
    expect(Math.abs(slopeStart)).toBeLessThan(1e-5);
    expect(Math.abs(slopeEnd)).toBeLessThan(1e-5);

    let prev = 0;
    for (let step = 1; step <= 20; step++) {
      const val = c2Smoothstep(step / 20);
      expect(val).toBeGreaterThanOrEqual(prev);
      prev = val;
    }
  });

  it('computes shortest angular delta across +/-PI boundary and smooth spherical glides', () => {
    expect(shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1)).toBeCloseTo(0.2, 5);
    expect(shortestAngleDelta(-Math.PI + 0.1, Math.PI - 0.1)).toBeCloseTo(-0.2, 5);

    const sph = cartesianToSphericalOffset([0, 3, 4], [0, 0, 0]);
    expect(sph.radius).toBeCloseTo(5, 5);
    expect(sph.theta).toBeCloseTo(0, 5);

    const idle = createIdleGuidedTourState();
    expect(idle.active).toBe(false);

    let tour = startGuidedTour([-2.35, 6.25, 14.1], [0.15, 1.35, -0.35], 0);
    expect(tour.active).toBe(true);
    expect(tour.stopIndex).toBe(0);

    const scratch = {
      posX: 0,
      posY: 0,
      posZ: 0,
      targetX: 0,
      targetY: 0,
      targetZ: 0,
      stopIndex: 0,
      stopId: 'interceptor-console' as const,
      glideProgress: 0,
      isDwelling: false,
    };

    const startSample = evaluateGuidedTourPose(tour, scratch);
    expect(startSample).toBe(scratch);
    expect(startSample.posX).toBeCloseTo(-2.35, 3);
    expect(startSample.posY).toBeCloseTo(6.25, 3);
    expect(startSample.posZ).toBeCloseTo(14.1, 3);

    const stop0 = WASM_GUIDED_TOUR_STOPS[0];
    const transitionSteps = Math.ceil(stop0.transitionSec / 0.05);
    for (let i = 0; i < transitionSteps; i++) {
      tour = advanceGuidedTourState(tour, 0.05).state;
    }
    const arrived = evaluateGuidedTourPose(tour, scratch);
    expect(arrived.glideProgress).toBe(1);
    expect(arrived.isDwelling).toBe(true);
    expect(arrived.targetX).toBeCloseTo(stop0.target[0], 3);
    expect(arrived.targetY).toBeCloseTo(stop0.target[1], 3);
    expect(arrived.targetZ).toBeCloseTo(stop0.target[2], 3);

    let sawChange = false;
    const dwellSteps = Math.ceil((stop0.dwellSec + 0.5) / 0.05);
    for (let i = 0; i < dwellSteps; i++) {
      const res = advanceGuidedTourState(tour, 0.05);
      tour = res.state;
      if (res.stopChanged) {
        sawChange = true;
        expect(res.activeStop.index).toBe(1);
        break;
      }
    }
    expect(sawChange).toBe(true);
    expect(tour.stopIndex).toBe(1);

    const cancelled = cancelGuidedTour(tour);
    expect(cancelled.active).toBe(false);
    const afterCancel = advanceGuidedTourState(cancelled, 0.05);
    expect(afterCancel.state.elapsedInStopSec).toBe(cancelled.elapsedInStopSec);
  });
});

describe('Wave 19G Opt-In Procedural Web Audio Hypervisor Foley', () => {
  it('stays muted by default with ZERO AudioContext created until explicit user toggle', () => {
    const mock = createMockAudioContext();
    const factory = vi.fn(() => mock.ctx as never);

    const engine = new WasmAudioFoleyEngine({
      audioContextFactory: factory,
      attachLifecycleListeners: false,
    });

    expect(engine.isEnabled).toBe(false);
    expect(engine.isAudible).toBe(false);
    expect(engine.getStatus().contextCreated).toBe(false);
    expect(factory).not.toHaveBeenCalled();

    engine.triggerPhaseCue('cold-start');
    engine.triggerPhaseCue('rogue-intercept');
    engine.playCapabilityPing();
    expect(factory).not.toHaveBeenCalled();

    expect(engine.toggle()).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(engine.isAudible).toBe(true);
    expect(mock.createdBufferSources).toHaveLength(1);
    expect(mock.createdBufferSources[0].loop).toBe(true);
    expect(mock.createdBufferSources[0].start).toHaveBeenCalledTimes(1);

    const oscBefore = mock.createdOscillators.length;
    engine.triggerPhaseCue('cold-start');
    engine.triggerPhaseCue('rogue-intercept');
    engine.triggerPhaseCue('fuel-throttle');
    engine.triggerPhaseCue('zero-escape');
    expect(mock.createdOscillators.length).toBeGreaterThan(oscBefore + 8);

    engine.setExternalPause(true);
    expect(engine.isAudible).toBe(false);
    expect(mock.ctx.suspend).toHaveBeenCalled();

    engine.setExternalPause(false);
    expect(engine.isAudible).toBe(true);
    expect(mock.ctx.resume).toHaveBeenCalled();

    engine.dispose();
    expect(engine.getStatus().disposed).toBe(true);
    expect(engine.isAudible).toBe(false);
    expect(mock.ctx.close).toHaveBeenCalledTimes(1);
  });

  it('auto-silences on tvt:pause-bg-webgl event and handles missing AudioContext safely as no-op', () => {
    const foleyNoApi = new WasmAudioFoleyEngine({
      audioContextFactory: () => null,
      attachLifecycleListeners: false,
    });
    expect(foleyNoApi.setEnabled(true)).toBe(false);
    expect(foleyNoApi.isAudible).toBe(false);
    expect(() => foleyNoApi.triggerPhaseCue('rogue-intercept')).not.toThrow();
    expect(() => foleyNoApi.dispose()).not.toThrow();

    const audioSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/engines/wasmAudioFoley.ts'),
      'utf-8',
    );
    expect(audioSrc).toContain("addEventListener('tvt:pause-bg-webgl'");
    expect(audioSrc).toContain("addEventListener('visibilitychange'");
    expect(audioSrc).toContain('document.hidden');
    expect(audioSrc).not.toMatch(/https?:\/\//i);
    expect(FORBIDDEN_EMOJI.test(audioSrc)).toBe(false);
  });
});
