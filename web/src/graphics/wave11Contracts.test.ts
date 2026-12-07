import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  AIRLOCK_GATE_SHOCKWAVE_FRAGMENT_SHADER,
  CORRIDOR_ATMOSPHERE_FRAGMENT_SHADER,
  FUEL_PLASMA_GAUGE_FRAGMENT_SHADER,
  SECTION_CUTAWAY_FRAGMENT_SHADER,
  VOLUMETRIC_FIELD_FRAGMENT_SHADER,
  createAirlockGateShockwaveMaterial,
  createCorridorAtmosphereMaterial,
  createFuelPlasmaGaugeMaterial,
  createSectionCutawayMaterial,
  createVolumetricStreamlineMaterial,
} from './glslShaderLibrary';
import {
  DisposableRegistry,
  createArchitecturalConcretePbr,
  createBrushedMetalPbr,
  createCopperPcbPbr,
  createForgedCarbonPbr,
  createOpticalBreadboardPbr,
} from './proceduralPbrFoundry';
import { clampDeltaTime, dampFactor, dampValue } from './studioStageRuntime';
import { computeCorridorCutawayVisibility } from './hypervisorCorridorScene';

const WEB_ROOT = path.resolve(__dirname, '../..');

describe('Wave 11 Custom GLSL Shaders & PBR Foundry Contracts', () => {
  it('registers all 5 distinct custom GLSL shaders with tvtCustomShader telemetry tags', () => {
    const mats = [
      createAirlockGateShockwaveMaterial(),
      createFuelPlasmaGaugeMaterial(),
      createSectionCutawayMaterial(),
      createVolumetricStreamlineMaterial(),
      createCorridorAtmosphereMaterial(),
    ];
    const tags = new Set(mats.map((m) => String(m.userData.tvtCustomShader)));
    expect(tags.size).toBe(5);
    expect(tags.has('AirlockGateShockwaveGLSL')).toBe(true);
    expect(tags.has('FuelPlasmaGaugeGLSL')).toBe(true);
    expect(tags.has('SectionCutawayGLSL')).toBe(true);
    expect(tags.has('VolumetricFieldGLSL:streamline-ribbon')).toBe(true);
    expect(tags.has('CorridorAtmosphereGLSL')).toBe(true);
    for (const m of mats) m.dispose();
  });

  it('verifies AirlockGateShockwaveGLSL exposes uImpactUv, uImpactTime, and uBlocked uniforms', () => {
    expect(AIRLOCK_GATE_SHOCKWAVE_FRAGMENT_SHADER).toContain('uniform vec2 uImpactUv;');
    expect(AIRLOCK_GATE_SHOCKWAVE_FRAGMENT_SHADER).toContain('uniform float uImpactTime;');
    expect(AIRLOCK_GATE_SHOCKWAVE_FRAGMENT_SHADER).toContain('uniform float uBlocked;');
    expect(AIRLOCK_GATE_SHOCKWAVE_FRAGMENT_SHADER).toContain('hexEdge');
  });

  it('verifies FuelPlasmaGaugeGLSL, SectionCutawayGLSL, VolumetricFieldGLSL, and CorridorAtmosphereGLSL shader invariants', () => {
    expect(FUEL_PLASMA_GAUGE_FRAGMENT_SHADER).toContain('uniform float uFuelRatio;');
    expect(FUEL_PLASMA_GAUGE_FRAGMENT_SHADER).toContain('uniform float uPreempted;');
    expect(SECTION_CUTAWAY_FRAGMENT_SHADER).toContain('uniform vec4 uClipPlane;');
    expect(SECTION_CUTAWAY_FRAGMENT_SHADER).toContain('discard;');
    expect(VOLUMETRIC_FIELD_FRAGMENT_SHADER).toContain('uniform float uFlowSpeed;');
    expect(CORRIDOR_ATMOSPHERE_FRAGMENT_SHADER).toContain('uLightbarIntensity');
  });

  it('generates >= 24 unique deterministic PBR DataTextures and disposes all via DisposableRegistry', () => {
    const reg = new DisposableRegistry();
    createBrushedMetalPbr({ preset: 'brushed-titanium', size: 128, registry: reg });
    createBrushedMetalPbr({ preset: 'anodized-obsidian', size: 128, registry: reg });
    createBrushedMetalPbr({ preset: 'fluted-bronze', size: 128, registry: reg });
    createOpticalBreadboardPbr({ size: 128, registry: reg });
    createCopperPcbPbr({ size: 128, registry: reg });
    createForgedCarbonPbr({ size: 128, registry: reg });
    createArchitecturalConcretePbr({ size: 128, registry: reg });
    expect(reg.textureCount).toBeGreaterThanOrEqual(24);
    reg.disposeAll();
    expect(reg.textureCount).toBe(0);
    expect(reg.count).toBe(0);
  });

  it('clamps delta time and computes framerate-independent damping safely', () => {
    expect(clampDeltaTime(-0.5)).toBe(0);
    expect(clampDeltaTime(Number.NaN)).toBe(0);
    expect(clampDeltaTime(0.016)).toBeCloseTo(0.016, 4);
    expect(clampDeltaTime(0.9)).toBe(0.05);
    expect(dampFactor(8, 0.016)).toBeGreaterThan(0);
    expect(dampFactor(8, 0.016)).toBeLessThan(1);
    expect(dampValue(0, 10, 8, 0.016)).toBeGreaterThan(1);
  });
});

describe('Wave 11 Field-Hardening Rules 5, 10, 11, 12 Static Verification', () => {
  it('enforces Rule 5: base "./" and Windows backslash path normalization in vite.config.ts', () => {
    const viteCfg = fs.readFileSync(path.join(WEB_ROOT, 'vite.config.ts'), 'utf-8');
    expect(viteCfg).toContain("base: './'");
    expect(viteCfg).toContain("split('\\\\').join('/')");
    expect(viteCfg).toContain('workbench-deep');
  });

  it('enforces Rule 10: preserveDrawingBuffer: false and shadowMap.autoUpdate disabled on SwiftShader', () => {
    const runtimeSrc = fs.readFileSync(path.join(WEB_ROOT, 'src/graphics/studioStageRuntime.ts'), 'utf-8');
    expect(runtimeSrc).toContain('preserveDrawingBuffer: false');
    expect(runtimeSrc).toContain("shadowMap.autoUpdate = this.activeTier === 'high-gpu'");
    expect(runtimeSrc).toContain('fenceSync');
  });

  it('enforces Rule 11: zero backdrop-filter / backdrop-blur in obsidian.css', () => {
    const css = fs.readFileSync(path.join(WEB_ROOT, 'src/styles/obsidian.css'), 'utf-8');
    expect(css).not.toMatch(/backdrop-filter\s*:/i);
    expect(css).not.toMatch(/backdrop-blur/i);
  });

  it('enforces Rule 12: overflow-x: clip only, zero overscroll-behavior: contain, zero global smooth scroll', () => {
    const css = fs.readFileSync(path.join(WEB_ROOT, 'src/styles/obsidian.css'), 'utf-8');
    expect(css).toContain('overflow-x: clip;');
    expect(css).not.toMatch(/overscroll-behavior\s*:\s*contain/i);
    expect(css).not.toMatch(/scroll-behavior\s*:\s*smooth/i);
  });

  it('enforces Rule 12: 3D canvas wheel handler gates preventDefault strictly behind Ctrl/Meta/Alt modifiers', () => {
    const sceneSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/graphics/hypervisorCorridorScene.ts'),
      'utf-8',
    );
    expect(sceneSrc).toContain('if (e.ctrlKey || e.metaKey || e.altKey)');
    expect(sceneSrc).toContain('e.preventDefault();');
  });

  it('enforces strict OWASP CSP in index.html with zero unsafe-eval and zero external CDNs', () => {
    const html = fs.readFileSync(path.join(WEB_ROOT, 'index.html'), 'utf-8');
    expect(html).toContain('Content-Security-Policy');
    expect(html).not.toContain('unsafe-eval');
    expect(html).not.toMatch(/unpkg\.com|jsdelivr\.net|cdnjs\.cloudflare|localhost:5087/i);
  });

  it('enforces zero React setState inside rAF in HypervisorStage.tsx', () => {
    const stageSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/components/HypervisorStage.tsx'),
      'utf-8',
    );
    expect(stageSrc).toContain('fpsRef.current.textContent');
    expect(stageSrc).toContain('calloutRef.current');
    expect(stageSrc).not.toContain('useState');
  });
});

describe('Wave 22 360° Directional Corridor Cutaway & Silky CAD Camera Contracts', () => {
  it('computes unobstructed directional cutaway flags across Hero, Flanks, Rear 180°, and Top-Down views', () => {
    // Default Hero view keeps full arched cathedral & far-end core monolith visible
    const hero = computeCorridorCutawayVisibility(-2.35, 6.25, 14.1);
    expect(hero.showWestGantryLegs).toBe(true);
    expect(hero.showEastGantryLegs).toBe(true);
    expect(hero.showOverheadGantry).toBe(true);
    expect(hero.showNorthCoreMonolith).toBe(true);

    // East flank orbit hides near east legs while preserving west backdrop
    const eastFlank = computeCorridorCutawayVisibility(12.4, 4.8, 0.2);
    expect(eastFlank.showEastGantryLegs).toBe(false);
    expect(eastFlank.showWestGantryLegs).toBe(true);
    expect(eastFlank.showOverheadGantry).toBe(false);
    expect(eastFlank.showNorthCoreMonolith).toBe(true);

    // West flank orbit hides near west legs while preserving east backdrop
    const westFlank = computeCorridorCutawayVisibility(-12.4, 4.8, 0.2);
    expect(westFlank.showWestGantryLegs).toBe(false);
    expect(westFlank.showEastGantryLegs).toBe(true);
    expect(westFlank.showOverheadGantry).toBe(false);

    // Rear 180° north orbit peels away the 4.9m Host Runtime Core Monolith
    const rear = computeCorridorCutawayVisibility(0.2, 5.4, -14.2);
    expect(rear.showNorthCoreMonolith).toBe(false);
    expect(rear.showWestGantryLegs).toBe(true);
    expect(rear.showEastGantryLegs).toBe(true);

    // Top-Down preset hides overhead gantry arches, ceiling lightbars, and crown bars
    const topDown = computeCorridorCutawayVisibility(0.0, 17.2, 4.4);
    expect(topDown.showOverheadGantry).toBe(false);
    expect(topDown.showNorthCoreMonolith).toBe(true);
  });

  it('wires unrestricted 360° spherical orbit, pan, pinch-zoom, pointer capture, and touch-action: none', () => {
    const sceneSrc = fs.readFileSync(
      path.join(WEB_ROOT, 'src/graphics/hypervisorCorridorScene.ts'),
      'utf-8',
    );
    const cssSrc = fs.readFileSync(path.join(WEB_ROOT, 'src/styles/obsidian.css'), 'utf-8');
    expect(sceneSrc).toContain('new THREE.Spherical()');
    expect(sceneSrc).toContain('setPointerCapture');
    expect(sceneSrc).toContain('contextmenu');
    expect(sceneSrc).toContain('pinchStartDist');
    expect(sceneSrc).toContain('applyCorridorCutaway');
    expect(sceneSrc).not.toContain('Math.max(-1.25, Math.min(1.25');
    expect(cssSrc).toContain('touch-action: none');
  });
});
