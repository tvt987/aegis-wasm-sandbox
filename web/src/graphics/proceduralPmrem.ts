import * as THREE from 'three';

interface EnvPanelSpec {
  readonly position: readonly [number, number, number];
  readonly lookAt: readonly [number, number, number];
  readonly size: readonly [number, number];
  readonly colorHex: string;
  readonly intensity: number;
}

function buildPmremFromStudioScene(
  pmrem: THREE.PMREMGenerator,
  zenithHex: string,
  horizonHex: string,
  groundHex: string,
  panels: readonly EnvPanelSpec[],
  sigma = 0.025,
): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();
  const disposables: Array<{ dispose(): void }> = [];

  const domeGeo = new THREE.SphereGeometry(48, 28, 18);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(zenithHex) },
      uHorizon: { value: new THREE.Color(horizonHex) },
      uGround: { value: new THREE.Color(groundHex) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      varying vec3 vWorldDir;
      void main() {
        float h = vWorldDir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(uHorizon * 0.72, uGround, pow(clamp(-h, 0.0, 1.0), 0.45));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  envScene.add(dome);
  disposables.push(domeGeo, domeMat);

  const planeGeo = new THREE.PlaneGeometry(1, 1);
  disposables.push(planeGeo);

  for (const spec of panels) {
    const col = new THREE.Color(spec.colorHex).multiplyScalar(spec.intensity);
    const panelMat = new THREE.MeshBasicMaterial({
      color: col,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(planeGeo, panelMat);
    mesh.position.set(spec.position[0], spec.position[1], spec.position[2]);
    mesh.scale.set(spec.size[0], spec.size[1], 1);
    mesh.lookAt(spec.lookAt[0], spec.lookAt[1], spec.lookAt[2]);
    envScene.add(mesh);
    disposables.push(panelMat);
  }

  const target = pmrem.fromScene(envScene, sigma);
  for (const item of disposables) {
    item.dispose();
  }
  return target;
}

export interface StudioPmremRig {
  readonly texture: THREE.Texture;
  applyToScene(scene: THREE.Scene, intensity?: number): void;
  dispose(): void;
}

class SinglePresetPMREM implements StudioPmremRig {
  private readonly target: THREE.WebGLRenderTarget;
  private readonly defaultIntensity: number;
  private isDisposed = false;

  public constructor(target: THREE.WebGLRenderTarget, defaultIntensity: number) {
    this.target = target;
    this.defaultIntensity = defaultIntensity;
  }

  public get texture(): THREE.Texture {
    return this.target.texture;
  }

  /**
   * Rule 10 dirty-checked environment assignment: never rebinds scene.environment
   * unless the texture reference actually changed.
   */
  public applyToScene(scene: THREE.Scene, intensity = this.defaultIntensity): void {
    if (this.isDisposed) return;
    if (scene.environment !== this.target.texture) {
      scene.environment = this.target.texture;
    }
    scene.environmentIntensity = intensity;
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.target.dispose();
  }
}

/**
 * Controlled high-contrast overhead laboratory lightbars + anodized titanium specular kicks.
 * Signature Dark #1 palette for AegisWasm Linear Hypervisor Reactor Corridor.
 */
export class ObsidianLabPMREM extends SinglePresetPMREM {
  public constructor(renderer: THREE.WebGLRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const target = buildPmremFromStudioScene(
      pmrem,
      '#0b1426',
      '#182844',
      '#09101d',
      [
        // Precision overhead linear LED bays framing the 2x4 corridor
        { position: [-6.5, 22, 0], lookAt: [-6.5, 0, 0], size: [3.8, 30], colorHex: '#e0f2fe', intensity: 5.2 },
        { position: [6.5, 22, 0], lookAt: [6.5, 0, 0], size: [3.8, 30], colorHex: '#bae6fd', intensity: 4.8 },
        // Cool electric-cobalt corridor rim strip
        { position: [-20, 8, -10], lookAt: [0, 2, 0], size: [20, 5.2], colorHex: '#38bdf8', intensity: 3.1 },
        // Tungsten-amber architectural warm counter-kicker
        { position: [20, 6.5, 11], lookAt: [0, 2, 0], size: [16, 4.5], colorHex: '#f59e0b', intensity: 2.5 },
        // Soft overhead neutral diffuser fill so titanium surfaces read sculpted, never muddy
        { position: [0, 18, 14], lookAt: [0, 1, 0], size: [22, 8], colorHex: '#cbd5e1', intensity: 1.85 },
      ],
      0.02,
    );
    pmrem.dispose();
    super(target, 1.12);
  }
}

/**
 * Crisp ceramic-slate cleanroom daylight skylight coffer + high-clarity laboratory fill.
 */
export class ClinicalDaylightPMREM extends SinglePresetPMREM {
  public constructor(renderer: THREE.WebGLRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const target = buildPmremFromStudioScene(
      pmrem,
      '#cad8e8',
      '#ebf1f7',
      '#b6bec9',
      [
        { position: [0, 24, 0], lookAt: [0, 0, 0], size: [28, 28], colorHex: '#ffffff', intensity: 3.1 },
        { position: [22, 12, 8], lookAt: [0, 2, 0], size: [16, 10], colorHex: '#f8fafc', intensity: 2.7 },
        { position: [-22, 10, -8], lookAt: [0, 2, 0], size: [16, 10], colorHex: '#dbeafe', intensity: 1.9 },
      ],
      0.036,
    );
    pmrem.dispose();
    super(target, 0.96);
  }
}

/**
 * Warm tungsten-amber horological inspection studio softboxes for thermal/fuel audit mode.
 */
export class AtelierSoftboxPMREM extends SinglePresetPMREM {
  public constructor(renderer: THREE.WebGLRenderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const target = buildPmremFromStudioScene(
      pmrem,
      '#1f1916',
      '#31251d',
      '#120f0d',
      [
        { position: [0, 22, 2], lookAt: [0, 0, 0], size: [26, 7.5], colorHex: '#ffedd5', intensity: 4.8 },
        { position: [18, 10, 12], lookAt: [0, 2, 0], size: [12, 16], colorHex: '#fbbf24', intensity: 3.8 },
        { position: [-19, 9, -11], lookAt: [0, 2, 0], size: [10, 15], colorHex: '#93c5fd', intensity: 2.6 },
        { position: [0, -14, 10], lookAt: [0, 0, 0], size: [24, 14], colorHex: '#6b4f38', intensity: 0.85 },
      ],
      0.025,
    );
    pmrem.dispose();
    super(target, 1.08);
  }
}
