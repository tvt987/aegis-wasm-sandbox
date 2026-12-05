import * as THREE from 'three';

// ---------------------------------------------------------------------------
// 1. AirlockGateShockwaveGLSL (Squadron 11F Shared Frontier Shader #2)
// Hexagonal optical containment curtain with directional impact ripple
// (uImpactUv, uImpactTime, uBlocked) flaring molten crimson on blocked OOB
// breach / emerald-cobalt laser-scan pass on clean isolation.
// ---------------------------------------------------------------------------

export const AIRLOCK_GATE_SHOCKWAVE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const AIRLOCK_GATE_SHOCKWAVE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uImpactUv;
  uniform float uImpactTime;
  uniform float uBlocked;
  uniform float uOpacity;
  uniform vec3 uSafeColor;
  uniform vec3 uBlockedColor;
  uniform vec3 uHotCoreColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  float hexEdge(vec2 p) {
    vec2 r = vec2(1.0, 1.7320508);
    vec2 h = r * 0.5;
    vec2 a = mod(p, r) - h;
    vec2 b = mod(p - h, r) - h;
    vec2 gv = dot(a, a) < dot(b, b) ? a : b;
    float d = max(abs(gv.x), dot(abs(gv), normalize(r)));
    return smoothstep(0.41, 0.49, d);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.2);

    vec2 hexP = vec2(vUv.x * 16.0, vUv.y * 8.0);
    float hexLine = hexEdge(hexP);

    float distImpact = length((vUv - uImpactUv) * vec2(1.6, 1.0));
    float ringPhase = fract(uImpactTime * 0.65);
    float shockBand = exp(-pow((distImpact - ringPhase * 1.15) * 9.0, 2.0));
    float impactCore = exp(-distImpact * distImpact * 14.0) * (0.65 + 0.35 * sin(uTime * 10.0));

    float scanLine = exp(-pow(fract(vUv.y - uTime * 0.38) - 0.5, 2.0) * 90.0);

    vec3 baseCol = mix(uSafeColor, uBlockedColor, uBlocked);
    vec3 highlightCol = mix(vec3(0.45, 0.96, 0.85), uHotCoreColor, uBlocked);

    float energy =
      0.36 +
      hexLine * (0.58 + 0.65 * uBlocked) +
      fresnel * 0.85 +
      scanLine * (0.75 * (1.0 - uBlocked * 0.5)) +
      (shockBand * 1.35 + impactCore * 1.15) * uBlocked;

    vec3 col = mix(
      baseCol,
      highlightCol,
      clamp(fresnel * 0.45 + shockBand * uBlocked * 0.75 + impactCore * uBlocked * 0.6, 0.0, 1.0)
    ) * energy;

    float alpha = clamp(
      (0.20 + hexLine * 0.28 + fresnel * 0.42 + scanLine * 0.22 + (shockBand * 0.52 + impactCore * 0.4) * uBlocked) * uOpacity,
      0.06,
      0.94
    );

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface AirlockGateShockwaveOptions {
  readonly blocked?: boolean;
  readonly opacity?: number;
  readonly safeColorHex?: string;
  readonly blockedColorHex?: string;
  readonly hotCoreColorHex?: string;
}

export function createAirlockGateShockwaveMaterial(
  options: AirlockGateShockwaveOptions = {},
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: AIRLOCK_GATE_SHOCKWAVE_VERTEX_SHADER,
    fragmentShader: AIRLOCK_GATE_SHOCKWAVE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uImpactUv: { value: new THREE.Vector2(0.5, 0.5) },
      uImpactTime: { value: 0 },
      uBlocked: { value: options.blocked ? 1.0 : 0.0 },
      uOpacity: { value: options.opacity ?? 0.88 },
      uSafeColor: { value: new THREE.Color(options.safeColorHex ?? '#10b981') },
      uBlockedColor: { value: new THREE.Color(options.blockedColorHex ?? '#dc2626') },
      uHotCoreColor: { value: new THREE.Color(options.hotCoreColorHex ?? '#ff9e44') },
    },
  });
  mat.userData.tvtCustomShader = 'AirlockGateShockwaveGLSL';
  return mat;
}

// ---------------------------------------------------------------------------
// 2. FuelPlasmaGaugeGLSL
// Live toroidal fuel-metering plasma gyro ring: renders angular charge arc
// matching fuelRemaining/fuelLimit with flowing sapphire plasma filaments
// and tungsten-amber preemption flare when fuel exhausts.
// ---------------------------------------------------------------------------

export const FUEL_PLASMA_GAUGE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const FUEL_PLASMA_GAUGE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uFuelRatio;
  uniform float uPreempted;
  uniform float uTrapped;
  uniform vec3 uCobaltColor;
  uniform vec3 uAmberColor;
  uniform vec3 uCrimsonColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - abs(dot(N, V)), 2.0);

    float arc = fract(vUv.x);
    float chargedMask = step(arc, clamp(uFuelRatio, 0.06, 1.0));
    float tickMarks = smoothstep(0.84, 0.96, abs(sin(vUv.x * 3.14159265 * 24.0)));

    float filament1 = 0.5 + 0.5 * sin(vUv.x * 37.699 + vUv.y * 12.566 - uTime * 4.4);
    float filament2 = 0.5 + 0.5 * cos(vUv.x * 25.132 - vUv.y * 18.849 + uTime * 3.1);
    float plasma = pow(filament1 * 0.6 + filament2 * 0.4, 1.4);

    vec3 activeCol = mix(uCobaltColor, uAmberColor, uPreempted);
    activeCol = mix(activeCol, uCrimsonColor, uTrapped);

    vec3 dimRail = vec3(0.08, 0.13, 0.22);
    float pulse = 0.8 + 0.2 * sin(uTime * (3.5 + uPreempted * 5.0));

    vec3 litArc = activeCol * (1.08 + plasma * 1.15 + fresnel * 0.75) * pulse;
    litArc += vec3(0.95, 0.97, 1.0) * tickMarks * 0.28;

    vec3 finalCol = mix(dimRail + activeCol * 0.2, litArc, max(chargedMask, max(uPreempted, uTrapped) * 0.85));
    float alpha = mix(0.45, 0.96, max(chargedMask, max(uPreempted, uTrapped) * 0.85));

    gl_FragColor = vec4(finalCol, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createFuelPlasmaGaugeMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: FUEL_PLASMA_GAUGE_VERTEX_SHADER,
    fragmentShader: FUEL_PLASMA_GAUGE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uFuelRatio: { value: 0.65 },
      uPreempted: { value: 0.0 },
      uTrapped: { value: 0.0 },
      uCobaltColor: { value: new THREE.Color('#38bdf8') },
      uAmberColor: { value: new THREE.Color('#f59e0b') },
      uCrimsonColor: { value: new THREE.Color('#ef4444') },
    },
  });
  mat.userData.tvtCustomShader = 'FuelPlasmaGaugeGLSL';
  return mat;
}

// ---------------------------------------------------------------------------
// 3. SectionCutawayGLSL
// Smooth architectural solid-poche cutaway with tungsten-amber beveled cut rim
// applied to chamber outer titanium shrouds during Cutaway / Macro inspection.
// ---------------------------------------------------------------------------

export const SECTION_CUTAWAY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const SECTION_CUTAWAY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec4 uClipPlane;
  uniform float uCutEnabled;
  uniform float uRimWidth;
  uniform vec3 uBaseColor;
  uniform vec3 uPocheColor;
  uniform vec3 uRimColor;
  uniform vec3 uSunDirection;
  uniform vec3 uSunColor;
  uniform vec3 uAmbientColor;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    float clipDist = dot(vWorldPos, uClipPlane.xyz) + uClipPlane.w;
    if (uCutEnabled > 0.5 && clipDist < 0.0) {
      discard;
    }

    vec3 N = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDirection);

    float rimMask = uCutEnabled > 0.5 ? (1.0 - smoothstep(0.0, max(uRimWidth, 0.02), clipDist)) : 0.0;

    vec3 col = vec3(0.0);
    if (!gl_FrontFacing && uCutEnabled > 0.5) {
      float hatch = 0.92 + 0.08 * sin((vWorldPos.x + vWorldPos.z + vWorldPos.y) * 18.0);
      vec3 poche = uPocheColor * hatch;
      col = mix(poche, uRimColor * 1.35, rimMask * 0.92);
    } else {
      float diff = max(dot(N, L), 0.0);
      vec3 H = normalize(V + L);
      float spec = pow(max(dot(N, H), 0.0), 42.0) * 0.34;
      float hemi = 0.5 + 0.5 * N.y;
      float panelLine = smoothstep(0.95, 1.0, abs(sin(vUv.y * 18.8495)));

      vec3 surf = uBaseColor * (0.94 + 0.06 * panelLine);
      vec3 lit = surf * (uAmbientColor * (0.52 + 0.48 * hemi) + uSunColor * diff * 0.92) + uSunColor * spec;
      col = mix(lit, uRimColor * 1.45, rimMask);
    }

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface SectionCutawayOptions {
  readonly baseColorHex?: string;
  readonly pocheColorHex?: string;
  readonly rimColorHex?: string;
  readonly rimWidth?: number;
  readonly cutHeight?: number;
  readonly cutEnabled?: boolean;
}

export function createSectionCutawayMaterial(
  options: SectionCutawayOptions = {},
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: SECTION_CUTAWAY_VERTEX_SHADER,
    fragmentShader: SECTION_CUTAWAY_FRAGMENT_SHADER,
    uniforms: {
      uClipPlane: { value: new THREE.Vector4(0, -1, 0, options.cutHeight ?? 100) },
      uCutEnabled: { value: options.cutEnabled ? 1.0 : 0.0 },
      uRimWidth: { value: options.rimWidth ?? 0.16 },
      uBaseColor: { value: new THREE.Color(options.baseColorHex ?? '#495a73') },
      uPocheColor: { value: new THREE.Color(options.pocheColorHex ?? '#182233') },
      uRimColor: { value: new THREE.Color(options.rimColorHex ?? '#f59e0b') },
      uSunDirection: { value: new THREE.Vector3(-0.45, 0.72, 0.52).normalize() },
      uSunColor: { value: new THREE.Color('#dbeafe') },
      uAmbientColor: { value: new THREE.Color('#869ec2') },
    },
  });
  mat.userData.tvtCustomShader = 'SectionCutawayGLSL';
  return mat;
}

export function updateSectionCutawayUniforms(
  mat: THREE.ShaderMaterial,
  cutHeight: number,
  enabled: boolean,
): void {
  const plane = mat.uniforms.uClipPlane.value as THREE.Vector4;
  plane.set(0, -1, 0, cutHeight);
  mat.uniforms.uCutEnabled.value = enabled ? 1.0 : 0.0;
}

// ---------------------------------------------------------------------------
// 4. VolumetricFieldGLSL
// Optical streamline-ribbon shader powering the central WIT Capability Bus
// copper-fiber conduits & directional escape-probe laser trajectories.
// ---------------------------------------------------------------------------

export const VOLUMETRIC_FIELD_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const VOLUMETRIC_FIELD_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uPrimaryColor;
  uniform vec3 uAccentColor;
  uniform float uOpacity;
  uniform float uFlowSpeed;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  void main() {
    float flow1 = fract(vUv.x * 4.0 - uTime * uFlowSpeed);
    float head1 = smoothstep(0.0, 0.72, flow1) * smoothstep(1.0, 0.82, flow1);
    float flow2 = fract(vUv.x * 7.0 - uTime * uFlowSpeed * 1.45 + 0.37);
    float head2 = smoothstep(0.0, 0.65, flow2) * smoothstep(1.0, 0.8, flow2);
    float edgeTaper = sin(vUv.y * 3.14159265);

    float pulse = clamp(head1 * 0.75 + head2 * 0.45, 0.0, 1.2);
    vec3 col = mix(uPrimaryColor, uAccentColor, clamp(pulse, 0.0, 1.0)) * (0.88 + pulse * 1.45);
    float alpha = clamp(edgeTaper * (0.34 + pulse * 0.66) * uOpacity, 0.0, 0.95);

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createVolumetricStreamlineMaterial(options: {
  readonly primaryColorHex?: string;
  readonly accentColorHex?: string;
  readonly opacity?: number;
  readonly flowSpeed?: number;
} = {}): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: VOLUMETRIC_FIELD_VERTEX_SHADER,
    fragmentShader: VOLUMETRIC_FIELD_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPrimaryColor: { value: new THREE.Color(options.primaryColorHex ?? '#2563eb') },
      uAccentColor: { value: new THREE.Color(options.accentColorHex ?? '#f59e0b') },
      uOpacity: { value: options.opacity ?? 0.9 },
      uFlowSpeed: { value: options.flowSpeed ?? 1.15 },
    },
  });
  mat.userData.tvtCustomShader = 'VolumetricFieldGLSL:streamline-ribbon';
  return mat;
}

// ---------------------------------------------------------------------------
// 5. CorridorAtmosphereGLSL
// Sculpted architectural reactor-bay backdrop dome with overhead studio linear
// lightbar bounce & horizon depth gradient (eliminates pitch-black voids).
// ---------------------------------------------------------------------------

export const CORRIDOR_ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const CORRIDOR_ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uLightbarColor;
  uniform float uLightbarIntensity;

  varying vec3 vWorldDir;

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = clamp(dir.y, -1.0, 1.0);

    vec3 col;
    if (y >= 0.0) {
      vec3 lowMid = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.34, y));
      col = mix(lowMid, uZenithColor, smoothstep(0.24, 0.88, y));
    } else {
      col = mix(uHorizonColor, uZenithColor * 0.65, smoothstep(0.0, 0.65, -y));
    }

    float bayL = exp(-pow((dir.x + 0.24) * 9.5, 2.0)) * smoothstep(0.22, 0.72, y);
    float bayR = exp(-pow((dir.x - 0.24) * 9.5, 2.0)) * smoothstep(0.22, 0.72, y);
    float corridorGlow = exp(-abs(dir.y - 0.06) * 8.0) * (0.45 + 0.55 * exp(-pow(dir.x * 2.2, 2.0)));

    col += uLightbarColor * (bayL + bayR) * uLightbarIntensity * 0.55;
    col += uLightbarColor * corridorGlow * uLightbarIntensity * 0.16;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createCorridorAtmosphereMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: CORRIDOR_ATMOSPHERE_VERTEX_SHADER,
    fragmentShader: CORRIDOR_ATMOSPHERE_FRAGMENT_SHADER,
    uniforms: {
      uZenithColor: { value: new THREE.Color('#091120') },
      uMidColor: { value: new THREE.Color('#132138') },
      uHorizonColor: { value: new THREE.Color('#1c3050') },
      uLightbarColor: { value: new THREE.Color('#60a5fa') },
      uLightbarIntensity: { value: 0.75 },
    },
  });
  mat.userData.tvtCustomShader = 'CorridorAtmosphereGLSL';
  return mat;
}
