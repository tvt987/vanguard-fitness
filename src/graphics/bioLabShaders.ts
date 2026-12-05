import * as THREE from 'three';

// ---------------------------------------------------------------------------
// 1. SubsurfaceDermalTissueGLSL
// Rich deep biomedical Burley wrap-diffuse + anisotropic GGX fascicle specular
// + Beer-Lambert hemoglobin/myoglobin depth transmittance + live SmO2 / blood
// lactate metabolic glow wave (calibrated for ACESFilmic — zero pastel blowout!).
// ---------------------------------------------------------------------------

export const SUBSURFACE_DERMAL_VERTEX_SHADER = /* glsl */ `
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

export const SUBSURFACE_DERMAL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSmo2;          // 0.25..0.85 normalized muscle O2 saturation
  uniform float uLactate;       // 0.8..10.0 mmol/L blood lactate
  uniform float uActivation;    // 0.0..1.0 EMG recruitment intensity
  uniform float uPulsePhase;    // Cardiac/respiratory pulse scalar 0..1
  uniform float uStressAlert;   // 0.0 normal, 1.0 ACWR > 1.50 crimson warning
  uniform float uSelected;      // 0.0 normal, 1.0 active raycast highlight
  uniform float uXrayBlend;     // 0.0 studio shell, 1.0 Bio-XRay intensity boost
  uniform vec3 uKeyLightDir;
  uniform vec3 uRimLightDir;
  uniform vec3 uZoneColor;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec2 vUv;

  // Deep saturated biomedical SmO2 -> Lactate thermal gradient (ACES-calibrated)
  vec3 metabolicColor(float loadIdx) {
    float t = clamp(loadIdx, 0.0, 1.0);
    vec3 cCyan = vec3(0.01, 0.42, 0.56);
    vec3 cEmerald = vec3(0.02, 0.54, 0.34);
    vec3 cAmber = vec3(0.76, 0.36, 0.03);
    vec3 cCrimson = vec3(0.74, 0.04, 0.09);
    if (t < 0.36) return mix(cCyan, cEmerald, t / 0.36);
    if (t < 0.70) return mix(cEmerald, cAmber, (t - 0.36) / 0.34);
    return mix(cAmber, cCrimson, (t - 0.70) / 0.30);
  }

  float ggxSpec(vec3 N, vec3 V, vec3 L, float rough) {
    vec3 H = normalize(V + L);
    float ndh = max(dot(N, H), 0.0);
    float a = rough * rough;
    float a2 = a * a;
    float d = ndh * ndh * (a2 - 1.0) + 1.0;
    return a2 / (3.14159265 * d * d + 1e-4);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uKeyLightDir);
    vec3 Lrim = normalize(uRimLightDir);

    // Silky longitudinal anatomical muscle fascicle striations (along fiber axis, ZERO corrugated ribs!)
    float striation = 0.5 + 0.5 * sin(vUv.y * 38.0 + sin(vUv.x * 6.0) * 0.45);
    float microBundle = 0.5 + 0.5 * sin(vUv.y * 14.0);
    float groove = smoothstep(0.12, 0.88, striation * 0.55 + microBundle * 0.45);
    float fiberMask = 0.78 + 0.22 * groove;

    // Burley wrap-diffuse scattering for smooth organic anatomical volume
    float ndl = dot(N, L);
    float wrapDiff = clamp((ndl + 0.44) / 1.44, 0.0, 1.0);
    float rimWrap = clamp(dot(N, Lrim) * 0.5 + 0.5, 0.0, 1.0);

    // Beer-Lambert hemoglobin / myoglobin optical depth transmittance
    float ndv = max(dot(N, V), 0.001);
    float opticalDepth = mix(0.45, 1.45, 1.0 - ndv);
    float oxygenLoad = clamp((0.84 - uSmo2) / 0.56, 0.0, 1.0);
    float lactateFactor = clamp((uLactate - 1.0) / 6.5, 0.0, 1.0);
    float metabolicIdx = clamp(uActivation * 0.52 + oxygenLoad * 0.24 + lactateFactor * 0.24, 0.0, 1.0);

    vec3 tissueBase = mix(vec3(0.03, 0.08, 0.11), vec3(0.14, 0.03, 0.05), lactateFactor);
    vec3 absorptionCoeff = mix(vec3(0.75, 0.28, 0.24), vec3(0.22, 0.78, 0.88), oxygenLoad);
    vec3 beerLambert = exp(-absorptionCoeff * opticalDepth * 1.05);

    // Traveling neuromuscular EMG excitation pulse smoothly propagating along muscle length
    float waveSpeed = 2.2 + uActivation * 3.2;
    float emgWave = 0.5 + 0.5 * sin(vUv.x * 10.0 - uTime * waveSpeed + vWorldPos.y * 2.4);
    float emgBand = smoothstep(0.60, 0.98, emgWave);

    vec3 bioColor = metabolicColor(metabolicIdx);
    bioColor = mix(bioColor, uZoneColor * 0.62, 0.22);

    // ACWR > 1.50 deep surgical ruby-crimson stress alert
    if (uStressAlert > 0.5) {
      float alertPulse = 0.62 + 0.38 * sin(uTime * 7.5);
      bioColor = mix(bioColor, vec3(0.86, 0.04, 0.08), 0.82 * alertPulse);
    }

    float specKey = ggxSpec(N, V, L, 0.30) * 0.14;
    float specRim = ggxSpec(N, V, Lrim, 0.36) * 0.12;
    float fresnel = pow(1.0 - ndv, 2.8);

    // Controlled HDR budget (keeps rich saturated emerald/cyan/amber/crimson under ACES!)
    vec3 diffuseLit =
      tissueBase * (0.32 + wrapDiff * 0.68) +
      bioColor * beerLambert * (0.28 + 0.56 * wrapDiff + 0.18 * rimWrap);
    vec3 emissiveGlow =
      bioColor * (0.14 + uActivation * 0.34 + emgBand * 0.24 + uPulsePhase * 0.18 + uXrayBlend * 0.22);

    vec3 color = (diffuseLit + emissiveGlow) * fiberMask;
    color += vec3(0.76, 0.90, 1.0) * (specKey + specRim) + bioColor * fresnel * (0.48 + 0.42 * uXrayBlend);

    // Crisp lime-emerald edge outline when user raycast-picks this muscle system
    if (uSelected > 0.5) {
      float selPulse = 0.72 + 0.28 * sin(uTime * 4.5);
      color += mix(vec3(0.54, 0.84, 0.18), bioColor, 0.4) * (0.12 + fresnel * 0.85) * selPulse;
    }

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export interface SubsurfaceDermalOptions {
  readonly zoneColorHex?: string;
  readonly smo2?: number;
  readonly lactate?: number;
  readonly activation?: number;
}

export function createSubsurfaceDermalMaterial(
  options: SubsurfaceDermalOptions = {},
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: SUBSURFACE_DERMAL_VERTEX_SHADER,
    fragmentShader: SUBSURFACE_DERMAL_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uSmo2: { value: options.smo2 ?? 0.64 },
      uLactate: { value: options.lactate ?? 2.4 },
      uActivation: { value: options.activation ?? 0.55 },
      uPulsePhase: { value: 0.0 },
      uStressAlert: { value: 0.0 },
      uSelected: { value: 0.0 },
      uXrayBlend: { value: 0.0 },
      uKeyLightDir: { value: new THREE.Vector3(0.48, 0.76, 0.44).normalize() },
      uRimLightDir: { value: new THREE.Vector3(-0.62, 0.45, -0.64).normalize() },
      uZoneColor: { value: new THREE.Color(options.zoneColorHex ?? '#10b981') },
    },
  });
  mat.userData.tvtCustomShader = 'SubsurfaceDermalTissueGLSL';
  return mat;
}

// ---------------------------------------------------------------------------
// 2. ForcePlatePressureGLSL
// Instrumented dual-zone Olympic biomechanical force-plate surface shader:
// renders live bilateral plantar pressure heatmaps (heel + metatarsal + hallux
// Gaussian footprints), engraved biomechanical protractor coordinate reticle,
// Center-of-Pressure (CoP) telemetry dot, and GRF shockwave rings.
// ---------------------------------------------------------------------------

export const FORCE_PLATE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const FORCE_PLATE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uLeftFootUv;
  uniform vec2 uRightFootUv;
  uniform float uLeftLoad;
  uniform float uRightLoad;
  uniform float uLeftHeelBias;
  uniform float uRightHeelBias;
  uniform float uGrfBw;
  uniform float uBeltOffset;
  uniform float uIsDark;
  uniform vec3 uZoneColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float plantarPressure(vec2 uv, vec2 center, float load, float heelBias) {
    if (load <= 0.01) return 0.0;
    vec2 d = (uv - center) * vec2(2.6, 1.25);

    vec2 heelPos = d - vec2(0.0, -0.075);
    float heel = exp(-dot(heelPos * vec2(4.4, 3.6), heelPos * vec2(4.4, 3.6))) * (0.45 + 0.65 * heelBias);

    vec2 archPos = d - vec2(0.018, -0.01);
    float arch = exp(-dot(archPos * vec2(6.5, 4.2), archPos * vec2(6.5, 4.2))) * 0.42;

    vec2 metaPos = d - vec2(0.0, 0.055);
    float meta = exp(-dot(metaPos * vec2(3.6, 4.2), metaPos * vec2(3.6, 4.2))) * (1.05 - 0.52 * heelBias);

    vec2 toePos = d - vec2(-0.02, 0.11);
    float toe = exp(-dot(toePos * vec2(6.2, 6.2), toePos * vec2(6.2, 6.2))) * (0.72 - 0.45 * heelBias);

    return clamp((heel + arch + meta + toe) * load, 0.0, 1.45);
  }

  vec3 pressureHeatmap(float p) {
    float t = clamp(p, 0.0, 1.0);
    vec3 c0 = vec3(0.04, 0.24, 0.48);
    vec3 c1 = vec3(0.04, 0.78, 0.72);
    vec3 c2 = vec3(0.64, 0.90, 0.21);
    vec3 c3 = vec3(0.98, 0.60, 0.10);
    vec3 c4 = vec3(0.98, 0.14, 0.22);
    if (t < 0.25) return mix(c0, c1, t / 0.25);
    if (t < 0.52) return mix(c1, c2, (t - 0.25) / 0.27);
    if (t < 0.78) return mix(c2, c3, (t - 0.52) / 0.26);
    return mix(c3, c4, (t - 0.78) / 0.22);
  }

  void main() {
    vec2 centered = vUv - vec2(0.5);

    vec3 deckBase = mix(vec3(0.14, 0.17, 0.21), vec3(0.035, 0.052, 0.078), uIsDark);

    vec2 gridUv = fract(vec2(vUv.x * 12.0, fract(vUv.y + uBeltOffset) * 24.0));
    float gridLine = step(0.955, gridUv.x) + step(0.955, gridUv.y);
    float centerSeam = 1.0 - smoothstep(0.0, 0.008, abs(centered.x));

    float rad = length(centered * vec2(1.0, 2.2));
    float ring1 = 1.0 - smoothstep(0.0, 0.009, abs(rad - 0.28));
    float ring2 = 1.0 - smoothstep(0.0, 0.009, abs(rad - 0.44));
    float crossHair = (1.0 - smoothstep(0.0, 0.006, abs(centered.y))) * step(rad, 0.46);

    vec3 gridTint = mix(vec3(0.28, 0.36, 0.46), uZoneColor * 0.55 + vec3(0.14, 0.22, 0.30), 0.55);
    vec3 col = deckBase + gridTint * clamp(gridLine * 0.16 + (ring1 + ring2) * 0.28 + crossHair * 0.18, 0.0, 0.6);
    col += uZoneColor * centerSeam * 0.32;

    float pL = plantarPressure(vUv, uLeftFootUv, uLeftLoad, uLeftHeelBias);
    float pR = plantarPressure(vUv, uRightFootUv, uRightLoad, uRightHeelBias);
    float pTotal = clamp((pL + pR) * (0.72 + (uGrfBw - 1.5) * 0.22), 0.0, 1.2);

    if (pTotal > 0.03) {
      vec3 heat = pressureHeatmap(pTotal);
      float isoContour = smoothstep(0.84, 0.98, abs(sin(pTotal * 22.0)));
      float alpha = smoothstep(0.03, 0.24, pTotal);
      col = mix(col, heat * (1.05 + isoContour * 0.38), clamp(alpha * 0.92, 0.0, 0.96));
    }

    float dL = length((vUv - uLeftFootUv) * vec2(1.0, 2.1));
    float dR = length((vUv - uRightFootUv) * vec2(1.0, 2.1));
    float waveL = exp(-pow((dL - (0.08 + (1.0 - uLeftLoad) * 0.22)) * 22.0, 2.0)) * uLeftLoad * 0.65;
    float waveR = exp(-pow((dR - (0.08 + (1.0 - uRightLoad) * 0.22)) * 22.0, 2.0)) * uRightLoad * 0.65;
    col += uZoneColor * (waveL + waveR) * 0.85;

    float totalLoad = max(uLeftLoad + uRightLoad, 0.001);
    vec2 copUv = (uLeftFootUv * uLeftLoad + uRightFootUv * uRightLoad) / totalLoad;
    float copDist = length((vUv - copUv) * vec2(1.0, 2.1));
    float copDot = smoothstep(0.032, 0.008, copDist) * clamp(totalLoad, 0.0, 1.0);
    col += vec3(0.95, 1.0, 0.92) * copDot * 0.9;

    float edgeGlow = smoothstep(0.45, 0.5, abs(centered.x)) + smoothstep(0.47, 0.5, abs(centered.y));
    col += uZoneColor * clamp(edgeGlow, 0.0, 1.0) * 0.42;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createForcePlatePressureMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: FORCE_PLATE_VERTEX_SHADER,
    fragmentShader: FORCE_PLATE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uLeftFootUv: { value: new THREE.Vector2(0.36, 0.52) },
      uRightFootUv: { value: new THREE.Vector2(0.64, 0.48) },
      uLeftLoad: { value: 0.82 },
      uRightLoad: { value: 0.25 },
      uLeftHeelBias: { value: 0.6 },
      uRightHeelBias: { value: 0.2 },
      uGrfBw: { value: 2.6 },
      uBeltOffset: { value: 0.0 },
      uIsDark: { value: 1.0 },
      uZoneColor: { value: new THREE.Color('#10b981') },
    },
  });
  mat.userData.tvtCustomShader = 'ForcePlatePressureGLSL';
  return mat;
}
