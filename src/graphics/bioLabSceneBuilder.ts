import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createArchitecturalConcretePbr,
  createArchitecturalWoodPbr,
  createBrushedMetalPbr,
  createForgedCarbonPbr,
  type DisposableRegistry,
} from './proceduralPbrFoundry';
import {
  createCausticWaterMaterial,
  createVolumetricFieldMaterial,
} from './glslShaderLibrary';
import {
  createForcePlatePressureMaterial,
  createSubsurfaceDermalMaterial,
} from './bioLabShaders';
import {
  buildLivingPerformanceActors,
  type LivingPerformanceActorsHandles,
} from './livingPerformanceActors';
import {
  createCoachDirectorState,
  evaluateCoachChoreography,
  type CoachChoreographyFrame,
} from '../engines/coachActivityDirector';
import type {
  BioTelemetrySnapshot,
  BodySystemId,
} from '../engines/bioAthlete3dEngine';
import type {
  ExtendedCameraMode,
  MovementModalityId,
  MovementPose3D,
} from '../engines/sportsScienceEngine';
import type { StageScratchPool } from './studioStageRuntime';

export interface BioLabSceneHandles {
  readonly scene: THREE.Scene;
  readonly keyLight: THREE.DirectionalLight;
  readonly rimLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly forcePlateMat: THREE.ShaderMaterial;
  readonly causticWaterMat: THREE.ShaderMaterial;
  readonly bioShellMat: THREE.ShaderMaterial;
  readonly torqueHaloMat: THREE.ShaderMaterial;
  readonly muscleShaders: Record<BodySystemId, THREE.ShaderMaterial>;
  readonly heartShader: THREE.ShaderMaterial;
  readonly lungShader: THREE.ShaderMaterial;
  readonly zoneRingMat: THREE.MeshStandardMaterial;
  readonly pickables: THREE.Object3D[];
  readonly systemAnchors: Record<BodySystemId, THREE.Object3D>;
  readonly livingActors: LivingPerformanceActorsHandles;
  readonly updateTheme: (dark: boolean) => void;
  readonly updateFrame: (params: {
    readonly dt: number;
    readonly elapsedSec: number;
    readonly pose: MovementPose3D;
    readonly telemetry: BioTelemetrySnapshot;
    readonly selectedSystem: BodySystemId;
    readonly cameraMode: ExtendedCameraMode;
    readonly modality: MovementModalityId;
    readonly dark: boolean;
    readonly scratch: StageScratchPool;
    readonly choreography?: CoachChoreographyFrame;
  }) => void;
}

function makeLatheSegment(
  profile: ReadonlyArray<readonly [number, number]>,
  radialSegments = 16,
): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  geo.computeVertexNormals();
  return geo;
}

function makeFascicleTube(
  points: ReadonlyArray<readonly [number, number, number]>,
  radius: number,
  tubularSegments = 10,
  radialSegments = 8,
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}

/**
 * Generates an anatomically tapered fusiform muscle belly along a 3D spline:
 * slender tendon origin -> sculpted organic fullness -> slender tendon insertion,
 * with longitudinal UVs (u along fiber, v circumferential) for zero corrugation.
 */
function makeTaperedMuscleBelly(
  points: ReadonlyArray<readonly [number, number, number]>,
  maxRadius: number,
  tubularSegments = 12,
  radialSegments = 8,
  depthFlatten = 0.72,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  );
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const u = i / tubularSegments;
    curve.getPointAt(u, p);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const taper = 0.22 + 0.78 * Math.pow(Math.sin(u * Math.PI), 0.74);
    const r = maxRadius * taper;

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta) * depthFlatten;

      positions.push(
        p.x + r * (cosT * N.x + sinT * B.x),
        p.y + r * (cosT * N.y + sinT * B.y),
        p.z + r * (cosT * N.z + sinT * B.z),
      );
      uvs.push(u, v);
    }
  }

  const stride = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createTelemetryMonitorTexture(registry: DisposableRegistry): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#07111e';
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 24; x < 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 38);
      ctx.lineTo(x, 212);
      ctx.stroke();
    }
    for (let y = 44; y < 216; y += 28) {
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(496, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#0e2239';
    ctx.fillRect(0, 0, 512, 34);
    ctx.fillStyle = '#a3e635';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('VANGUARD BIO-LAB  |  ECG + VO2 TELEMETRY', 18, 22);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('240W · Z3', 416, 22);

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 18; x <= 494; x += 2) {
      const local = (x - 18) % 112;
      let y = 104;
      if (local > 24 && local < 36) y -= Math.sin(((local - 24) / 12) * Math.PI) * 9;
      else if (local >= 42 && local < 48) y += 10;
      else if (local >= 48 && local < 56) y -= 46;
      else if (local >= 56 && local < 62) y += 16;
      else if (local >= 72 && local < 94) y -= Math.sin(((local - 72) / 22) * Math.PI) * 14;
      if (x === 18) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let x = 18; x <= 494; x += 4) {
      const t = (x - 18) / 476;
      const y = 184 - 38 * (1 - Math.exp(-t * 3.4)) + Math.sin(t * 18) * 3;
      if (x === 18) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = '#0c1b2e';
    ctx.fillRect(0, 214, 512, 42);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('HR 154 bpm   SmO2 63%   VO2 54.5   GRF 2.62 BW', 18, 240);

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 252);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return registry.track(tex);
}

function createCryoChillerTexture(registry: DisposableRegistry): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#061523';
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, 250, 90);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('SWISS CRYO CHILLER', 18, 28);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('4.8°C', 18, 72);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('ACTIVE', 164, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return registry.track(tex);
}

function mergeNormalized(
  geos: THREE.BufferGeometry[],
  registry: DisposableRegistry,
): THREE.BufferGeometry {
  const normalized = geos.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g.clone();
    if (!ng.getAttribute('normal')) {
      ng.computeVertexNormals();
    }
    if (!ng.getAttribute('uv')) {
      const count = ng.getAttribute('position').count;
      ng.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    g.dispose();
    return ng;
  });
  const merged = mergeGeometries(normalized, false);
  for (const ng of normalized) {
    ng.dispose();
  }
  if (!merged) {
    throw new Error('Failed to merge procedural geometries');
  }
  return registry.track(merged);
}

function tagPickable(
  obj: THREE.Object3D,
  systemId: BodySystemId,
  pickables: THREE.Object3D[],
): void {
  obj.userData.bodySystem = systemId;
  pickables.push(obj);
}

export function buildObsidianBioLabScene(
  registry: DisposableRegistry,
  shadowMapSize: number,
  initialDark = true,
): BioLabSceneHandles {
  const scene = new THREE.Scene();
  const darkBg = new THREE.Color('#09101c');
  const lightBg = new THREE.Color('#e6ebf1');
  scene.background = initialDark ? darkBg.clone() : lightBg.clone();
  const fog = new THREE.FogExp2(initialDark ? '#09101c' : '#dde4ec', 0.036);
  scene.fog = fog;

  // ---------------------------------------------------------------------------
  // 1. Lighting Rig (ZERO extra PointLights — SwiftShader #245 compliant!)
  // ---------------------------------------------------------------------------
  const hemiLight = new THREE.HemisphereLight(
    initialDark ? 0xc8e0ff : 0xffffff,
    initialDark ? 0x162235 : 0x9aa6b5,
    initialDark ? 1.15 : 1.38,
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff5e8, initialDark ? 2.65 : 2.15);
  keyLight.position.set(3.4, 5.8, 4.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
  keyLight.shadow.camera.near = 1.0;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -4.2;
  keyLight.shadow.camera.right = 4.2;
  keyLight.shadow.camera.top = 3.8;
  keyLight.shadow.camera.bottom = -3.8;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x52c8ff, initialDark ? 1.65 : 0.85);
  rimLight.position.set(-4.4, 3.2, -3.4);
  scene.add(rimLight);

  const warmFill = new THREE.DirectionalLight(0xffc688, initialDark ? 0.92 : 0.45);
  warmFill.position.set(4.2, 2.4, -2.6);
  scene.add(warmFill);

  // ---------------------------------------------------------------------------
  // 2. Procedural PBR Stacks (19 unique GPU textures, 0 external CDNs)
  // ---------------------------------------------------------------------------
  const obsidianMetalPbr = createBrushedMetalPbr({
    preset: 'anodized-obsidian',
    size: 256,
    repeatX: 2,
    repeatY: 2,
    registry,
  });
  const titaniumPbr = createBrushedMetalPbr({
    preset: 'brushed-titanium',
    size: 256,
    repeatX: 2,
    repeatY: 2,
    registry,
  });
  const walnutPbr = createArchitecturalWoodPbr({
    preset: 'walnut-slat',
    size: 256,
    planks: 4,
    repeatX: 1,
    repeatY: 2,
    registry,
  });
  const carbonPbr = createForgedCarbonPbr({
    pattern: 'twill',
    size: 256,
    repeatX: 3,
    repeatY: 3,
    registry,
  });
  const concretePbr = createArchitecturalConcretePbr({
    size: 256,
    repeatX: 4,
    repeatY: 4,
    registry,
  });

  // Shared Standard PBR materials (ZERO clearcoat MeshPhysicalMaterial! Bounded normalScale <= 0.22!)
  const floorMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: initialDark ? 0x242e3f : 0xd0d7e0,
      map: concretePbr.map,
      normalMap: concretePbr.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: concretePbr.roughnessMap,
      roughness: 0.58,
      metalness: 0.22,
    }),
  );

  const bayWallMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: initialDark ? 0x1c2638 : 0xc5ceda,
      map: obsidianMetalPbr.map,
      normalMap: obsidianMetalPbr.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughnessMap: obsidianMetalPbr.roughnessMap,
      metalnessMap: obsidianMetalPbr.metalnessMap,
      roughness: 0.50,
      metalness: 0.54,
    }),
  );

  const walnutMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xd4a072,
      map: walnutPbr.map,
      normalMap: walnutPbr.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: walnutPbr.roughnessMap,
      roughness: 0.48,
      metalness: 0.08,
    }),
  );

  const titaniumMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xdce5f0,
      map: titaniumPbr.map,
      normalMap: titaniumPbr.normalMap,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughnessMap: titaniumPbr.roughnessMap,
      metalnessMap: titaniumPbr.metalnessMap,
      roughness: 0.28,
      metalness: 0.84,
    }),
  );

  // Satin Ceramic-Titanium Anatomical Core Material (ZERO glossy black Playmobil plastic!)
  const athleteBodyMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x7a8ca6,
      map: titaniumPbr.map,
      normalMap: titaniumPbr.normalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughnessMap: titaniumPbr.roughnessMap,
      metalnessMap: titaniumPbr.metalnessMap,
      roughness: 0.56,
      metalness: 0.42,
    }),
  );

  const shoeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x3b495e,
      map: carbonPbr.map,
      normalMap: carbonPbr.normalMap,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughnessMap: carbonPbr.roughnessMap,
      roughness: 0.44,
      metalness: 0.32,
    }),
  );

  const carbonMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x2d3a4e,
      map: carbonPbr.map,
      normalMap: carbonPbr.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughnessMap: carbonPbr.roughnessMap,
      metalnessMap: carbonPbr.metalnessMap,
      roughness: 0.38,
      metalness: 0.44,
    }),
  );

  const basaltMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x293445,
      map: concretePbr.map,
      normalMap: concretePbr.normalMap,
      normalScale: new THREE.Vector2(0.20, 0.20),
      roughnessMap: concretePbr.roughnessMap,
      roughness: 0.44,
      metalness: 0.26,
    }),
  );

  const telemetryScreenTex = createTelemetryMonitorTexture(registry);
  const telemetryScreenMat = registry.track(
    new THREE.MeshBasicMaterial({ map: telemetryScreenTex }),
  );
  const cryoChillerTex = createCryoChillerTexture(registry);
  const cryoScreenMat = registry.track(
    new THREE.MeshBasicMaterial({ map: cryoChillerTex }),
  );

  const glassPartitionMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x70c4eb,
      roughness: 0.14,
      metalness: 0.22,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  );

  const zoneRingMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.45,
      roughness: 0.22,
      metalness: 0.25,
    }),
  );

  const ledWarmMat = registry.track(new THREE.MeshBasicMaterial({ color: 0xe8c599 }));
  const ledCyanMat = registry.track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const viconRingMat = registry.track(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));

  // ---------------------------------------------------------------------------
  // 3. Enclosed Zurich Olympic Obsidian Biomechanics Lab Architecture
  // ---------------------------------------------------------------------------
  const labGroup = new THREE.Group();
  scene.add(labGroup);

  const floorMesh = new THREE.Mesh(
    registry.track(new THREE.CircleGeometry(10.5, 32)),
    floorMat,
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = -0.14;
  floorMesh.receiveShadow = true;
  labGroup.add(floorMesh);

  // Curved obsidian architectural bay wall enclosing the entire background
  const bayArcMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: initialDark ? 0x182233 : 0xcbd4df,
      map: obsidianMetalPbr.map,
      normalMap: obsidianMetalPbr.normalMap,
      roughnessMap: obsidianMetalPbr.roughnessMap,
      metalnessMap: obsidianMetalPbr.metalnessMap,
      roughness: 0.52,
      metalness: 0.50,
      side: THREE.BackSide,
    }),
  );
  const bayArc = new THREE.Mesh(
    registry.track(
      new THREE.CylinderGeometry(5.6, 5.6, 4.2, 28, 1, true, Math.PI * 0.25, Math.PI * 1.48),
    ),
    bayArcMat,
  );
  bayArc.position.set(0, 1.96, -0.35);
  bayArc.receiveShadow = true;
  labGroup.add(bayArc);

  // Merged Obsidian Structural Architecture (ceiling coffer + circular treadmill plinth -> 1 draw call!)
  const ceilingGeo = new THREE.RingGeometry(2.4, 5.65, 28);
  ceilingGeo.rotateX(Math.PI / 2);
  ceilingGeo.translate(0, 3.65, -0.35);
  const plinthGeo = new THREE.CylinderGeometry(1.72, 1.88, 0.14, 36);
  plinthGeo.translate(0, -0.07, 0);
  const archObsidianMesh = new THREE.Mesh(
    mergeNormalized([ceilingGeo, plinthGeo], registry),
    bayWallMat,
  );
  archObsidianMesh.receiveShadow = true;
  labGroup.add(archObsidianMesh);

  // Warm Slatted Acoustic Walnut Backdrop Wall (InstancedMesh: 44 slats wrapping seamlessly behind Cryo Bay!)
  const slatGeo = registry.track(new THREE.BoxGeometry(0.095, 3.55, 0.11));
  const slatCount = 44;
  const walnutSlats = new THREE.InstancedMesh(slatGeo, walnutMat, slatCount);
  walnutSlats.receiveShadow = true;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < slatCount; i++) {
    const t = i / (slatCount - 1);
    const angle = -0.84 + t * 2.08;
    const radius = 4.6;
    dummy.position.set(Math.sin(angle) * radius, 1.64, -0.42 - Math.cos(angle) * radius);
    dummy.rotation.set(0, -angle, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    walnutSlats.setMatrixAt(i, dummy.matrix);
  }
  walnutSlats.instanceMatrix.needsUpdate = true;
  labGroup.add(walnutSlats);

  // Merged Warm Linear Cove + Overhead Diffuser Ring (1 draw call!)
  const warmLightParts: THREE.BufferGeometry[] = [];
  const topCoveG = new THREE.TorusGeometry(4.48, 0.02, 5, 32, 2.08);
  topCoveG.rotateX(Math.PI / 2);
  topCoveG.rotateY(-(Math.PI - 0.84));
  topCoveG.translate(0, 3.38, -0.42);
  warmLightParts.push(topCoveG);

  const overheadLedRing = new THREE.TorusGeometry(2.38, 0.02, 5, 34);
  overheadLedRing.rotateX(Math.PI / 2);
  overheadLedRing.translate(0, 2.74, 0);
  warmLightParts.push(overheadLedRing);

  labGroup.add(new THREE.Mesh(mergeNormalized(warmLightParts, registry), ledWarmMat));

  // Overhead Vicon Optical Motion-Capture Camera Truss Ring at y = 2.66m (CLEARLY VISIBLE in Hero Shot!)
  const trussUpperG = new THREE.TorusGeometry(2.58, 0.042, 8, 36);
  trussUpperG.rotateX(Math.PI / 2);
  trussUpperG.translate(0, 2.72, 0);

  const outerBezelG = new THREE.TorusGeometry(1.72, 0.026, 8, 40);
  outerBezelG.rotateX(Math.PI / 2);
  outerBezelG.translate(0, 0.005, 0);

  // Side-mounted sleek telemetry console frame (at x = -1.32, z = 0.24 — ZERO sightline occlusion!)
  const consoleFrameG = new THREE.BoxGeometry(0.46, 0.28, 0.04);
  consoleFrameG.rotateY(0.95);
  consoleFrameG.rotateZ(-0.18);
  consoleFrameG.translate(-1.32, 1.12, 0.24);

  labGroup.add(
    new THREE.Mesh(
      mergeNormalized([trussUpperG, outerBezelG, consoleFrameG], registry),
      titaniumMat,
    ),
  );

  // Merged Carbon Lower Vicon Ring + Side Stanchion Post (1 draw call!)
  const trussLowerG = new THREE.TorusGeometry(2.58, 0.028, 6, 36);
  trussLowerG.rotateX(Math.PI / 2);
  trussLowerG.translate(0, 2.54, 0);
  const stanchionG = makeFascicleTube(
    [
      [-1.48, -0.02, 0.34],
      [-1.44, 0.65, 0.30],
      [-1.34, 1.06, 0.24],
    ],
    0.032,
    10,
    8,
  );
  labGroup.add(
    new THREE.Mesh(mergeNormalized([trussLowerG, stanchionG], registry), carbonMat),
  );

  // Instanced Truss Webbing Posts (1 draw call!)
  const trussPosts = new THREE.InstancedMesh(
    registry.track(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6)),
    titaniumMat,
    16,
  );
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 2.58, 2.63, Math.sin(a) * 2.58);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    trussPosts.setMatrixAt(i, dummy.matrix);
  }
  trussPosts.instanceMatrix.needsUpdate = true;
  labGroup.add(trussPosts);

  // 8 Vicon Optical Motion-Capture Cameras + Glowing Cyan IR Strobe Rings at y = 2.48m (2 draw calls!)
  const viconBodies = new THREE.InstancedMesh(
    registry.track(new THREE.BoxGeometry(0.16, 0.11, 0.2)),
    carbonMat,
    8,
  );
  const viconRings = new THREE.InstancedMesh(
    registry.track(new THREE.TorusGeometry(0.044, 0.009, 6, 14)),
    viconRingMat,
    8,
  );
  const lookTarget = new THREE.Vector3(0, 1.05, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    dummy.position.set(Math.cos(a) * 2.48, 2.48, Math.sin(a) * 2.48);
    dummy.lookAt(lookTarget);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    viconBodies.setMatrixAt(i, dummy.matrix);

    dummy.translateZ(0.105);
    dummy.updateMatrix();
    viconRings.setMatrixAt(i, dummy.matrix);
  }
  viconBodies.instanceMatrix.needsUpdate = true;
  viconRings.instanceMatrix.needsUpdate = true;
  labGroup.add(viconBodies, viconRings);

  // Left-Rear Glass-Walled VO2 Metabolic Telemetry Bay (x = -2.65, z = -1.65)
  const vo2Bay = new THREE.Group();
  vo2Bay.position.set(-2.65, -0.14, -1.65);
  vo2Bay.rotation.y = 0.44;
  labGroup.add(vo2Bay);

  const glassPane = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(1.9, 2.65, 0.04)),
    glassPartitionMat,
  );
  glassPane.position.set(0, 1.35, 0.58);
  vo2Bay.add(glassPane);

  const boxUnitGeo = registry.track(new THREE.BoxGeometry(1, 1, 1));
  const mullions = new THREE.InstancedMesh(boxUnitGeo, titaniumMat, 4);
  const mullionSpecs: Array<[number, number, number, number, number, number]> = [
    [-0.95, 1.35, 0.58, 0.05, 2.7, 0.06],
    [0.95, 1.35, 0.58, 0.05, 2.7, 0.06],
    [0, 2.7, 0.58, 1.95, 0.05, 0.06],
    [0, 0.03, 0.58, 1.95, 0.06, 0.06],
  ];
  mullionSpecs.forEach(([x, y, z, sx, sy, sz], idx) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mullions.setMatrixAt(idx, dummy.matrix);
  });
  mullions.instanceMatrix.needsUpdate = true;
  vo2Bay.add(mullions);

  const cartBody = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.76, 1.18, 0.56)),
    carbonMat,
  );
  cartBody.position.set(0, 0.62, -0.1);
  vo2Bay.add(cartBody);

  const cartScreen = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.62, 0.36)),
    telemetryScreenMat,
  );
  cartScreen.position.set(0, 1.44, -0.02);
  cartScreen.rotation.x = -0.18;
  vo2Bay.add(cartScreen);

  // ---------------------------------------------------------------------------
  // 4. 4.8 C Illuminated Basalt Cold-Plunge Recovery Basin (CausticWaterGLSL!)
  // ---------------------------------------------------------------------------
  const plungeGroup = new THREE.Group();
  plungeGroup.position.set(2.38, -0.14, -0.56);
  plungeGroup.rotation.y = -0.34;
  labGroup.add(plungeGroup);

  const plungeWalls = new THREE.InstancedMesh(boxUnitGeo, basaltMat, 6);
  plungeWalls.receiveShadow = true;
  const pSpecs: Array<[number, number, number, number, number, number]> = [
    [0, 0.36, -1.04, 1.66, 0.72, 0.16],
    [0, 0.36, 1.04, 1.66, 0.72, 0.16],
    [-0.75, 0.36, 0, 0.16, 0.72, 1.92],
    [0.75, 0.36, 0, 0.16, 0.72, 1.92],
    [0, 0.08, 0, 1.42, 0.16, 1.96],
    [0.32, 0.47, -1.42, 0.62, 0.94, 0.44],
  ];
  pSpecs.forEach(([x, y, z, sx, sy, sz], idx) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    plungeWalls.setMatrixAt(idx, dummy.matrix);
  });
  plungeWalls.instanceMatrix.needsUpdate = true;
  plungeGroup.add(plungeWalls);

  // Glowing cyan underwater coping LEDs (1 draw call!) + crisp 4.8°C Chiller LCD Display
  const ledCyanParts: THREE.BufferGeometry[] = [];
  const backLed = new THREE.BoxGeometry(1.36, 0.024, 0.024);
  backLed.translate(0, 0.68, -0.94);
  const frontLed = new THREE.BoxGeometry(1.36, 0.024, 0.024);
  frontLed.translate(0, 0.68, 0.94);
  ledCyanParts.push(backLed, frontLed);
  plungeGroup.add(new THREE.Mesh(mergeNormalized(ledCyanParts, registry), ledCyanMat));

  const chillerScreen = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.46, 0.17)),
    cryoScreenMat,
  );
  chillerScreen.position.set(0.32, 0.78, -1.19);
  plungeGroup.add(chillerScreen);

  const plungeStep = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.46, 0.22, 1.42)),
    walnutMat,
  );
  plungeStep.position.set(-1.05, 0.11, 0.1);
  plungeStep.receiveShadow = true;
  plungeGroup.add(plungeStep);

  const causticWaterMat = registry.track(
    createCausticWaterMaterial({
      scale: 2.1,
      poolDeepHex: '#06334a',
      poolShallowHex: '#0c6b8a',
      causticColorHex: '#7ef3ff',
      causticIntensity: 1.4,
    }),
  );
  (causticWaterMat.uniforms.uHorizonColor.value as THREE.Color).set('#2299c8');
  (causticWaterMat.uniforms.uSunColor.value as THREE.Color).set('#b8f3ff');
  (causticWaterMat.uniforms.uSunDirection.value as THREE.Vector3)
    .set(0.38, 0.84, 0.39)
    .normalize();

  const waterPlane = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(1.36, 1.92, 8, 10)),
    causticWaterMat,
  );
  waterPlane.rotation.x = -Math.PI / 2;
  waterPlane.position.set(0, 0.64, 0);
  plungeGroup.add(waterPlane);

  const plungeRail = new THREE.Mesh(
    registry.track(
      makeFascicleTube(
        [
          [-0.75, 0.72, 0.68],
          [-0.75, 1.24, 0.62],
          [-0.75, 1.26, 0.12],
          [-0.75, 0.72, 0.06],
        ],
        0.022,
        14,
        8,
      ),
    ),
    titaniumMat,
  );
  plungeGroup.add(plungeRail);

  // ---------------------------------------------------------------------------
  // 5. Force-Plate Gait Treadmill (ForcePlatePressureGLSL + Batched Halos)
  // ---------------------------------------------------------------------------
  const treadmillGroup = new THREE.Group();
  labGroup.add(treadmillGroup);

  const zoneHaloG = new THREE.TorusGeometry(1.61, 0.016, 6, 42);
  zoneHaloG.rotateX(Math.PI / 2);
  zoneHaloG.translate(0, 0.01, 0);

  const baseCoveG = new THREE.TorusGeometry(4.48, 0.018, 6, 40, 1.64);
  baseCoveG.rotateX(Math.PI / 2);
  baseCoveG.rotateY(-(Math.PI - 0.82));
  baseCoveG.translate(0, -0.09, -0.42);
  treadmillGroup.add(
    new THREE.Mesh(mergeNormalized([zoneHaloG, baseCoveG], registry), zoneRingMat),
  );

  // Crisp ECG + VO2 Telemetry Monitor Screen mounted flush inside side console bezel
  const sideScreenMesh = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.42, 0.24)),
    telemetryScreenMat,
  );
  sideScreenMesh.position.set(-1.30, 1.12, 0.258);
  sideScreenMesh.rotation.set(0, 0.95, -0.18);
  sideScreenMesh.rotation.order = 'ZYX';
  treadmillGroup.add(sideScreenMesh);

  // 36 Engraved Protractor Ticks (InstancedMesh, 1 draw call!)
  const ticksInstanced = new THREE.InstancedMesh(
    registry.track(new THREE.BoxGeometry(0.014, 0.006, 0.1)),
    titaniumMat,
    36,
  );
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    dummy.position.set(Math.sin(a) * 1.48, 0.006, Math.cos(a) * 1.48);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(isMajor ? 1.25 : 0.7, 1, isMajor ? 1.2 : 0.55);
    dummy.updateMatrix();
    ticksInstanced.setMatrixAt(i, dummy.matrix);
  }
  ticksInstanced.instanceMatrix.needsUpdate = true;
  treadmillGroup.add(ticksInstanced);

  const forcePlateMat = registry.track(createForcePlatePressureMaterial());
  const forcePlateMesh = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(1.04, 2.34, 1, 1)),
    forcePlateMat,
  );
  forcePlateMesh.rotation.x = -Math.PI / 2;
  forcePlateMesh.position.y = 0.012;
  treadmillGroup.add(forcePlateMesh);

  const beltMarkerCount = 14;
  const beltMarkers = new THREE.InstancedMesh(
    registry.track(new THREE.BoxGeometry(0.06, 0.008, 0.025)),
    zoneRingMat,
    beltMarkerCount,
  );
  treadmillGroup.add(beltMarkers);

  // ---------------------------------------------------------------------------
  // 6. 3D Ground-Reaction Force (GRF) Vectors (2 high-visibility merged arrows!)
  // ---------------------------------------------------------------------------
  const arrowBaseG = new THREE.CylinderGeometry(0.042, 0.052, 0.018, 12);
  arrowBaseG.translate(0, 0.01, 0);
  const arrowShaftG = new THREE.CylinderGeometry(0.018, 0.024, 0.84, 10);
  arrowShaftG.translate(0, 0.43, 0);
  const arrowHeadG = new THREE.ConeGeometry(0.056, 0.16, 12);
  arrowHeadG.translate(0, 0.93, 0);
  const grfArrowGeo = mergeNormalized([arrowBaseG, arrowShaftG, arrowHeadG], registry);
  const grfMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0xbef264,
      transparent: true,
      opacity: 0.95,
    }),
  );
  const leftGrfArrow = new THREE.Mesh(grfArrowGeo, grfMat);
  const rightGrfArrow = new THREE.Mesh(grfArrowGeo, grfMat);
  treadmillGroup.add(leftGrfArrow, rightGrfArrow);

  // ---------------------------------------------------------------------------
  // 7. SCULPTED ARTICULATED ANATOMICAL BIO-KINETIC ATHLETE (19k-23k total tris!)
  // ---------------------------------------------------------------------------
  const pickables: THREE.Object3D[] = [];

  const muscleShaders: Record<BodySystemId, THREE.ShaderMaterial> = {
    cardiopulmonary: registry.track(createSubsurfaceDermalMaterial({ zoneColorHex: '#10b981' })),
    core: registry.track(createSubsurfaceDermalMaterial({ zoneColorHex: '#10b981' })),
    quadriceps: registry.track(createSubsurfaceDermalMaterial({ zoneColorHex: '#10b981' })),
    hamstrings_glutes: registry.track(createSubsurfaceDermalMaterial({ zoneColorHex: '#10b981' })),
    calves_achilles: registry.track(createSubsurfaceDermalMaterial({ zoneColorHex: '#10b981' })),
  };

  const heartShader = registry.track(
    createSubsurfaceDermalMaterial({
      zoneColorHex: '#dc2626',
      smo2: 0.42,
      lactate: 4.5,
      activation: 0.82,
    }),
  );
  const lungShader = registry.track(
    createSubsurfaceDermalMaterial({
      zoneColorHex: '#0284c7',
      smo2: 0.78,
      lactate: 1.4,
      activation: 0.52,
    }),
  );

  // Precision Translucent Bio-Mechanical Fresnel Shell (VolumetricFieldGLSL)
  const bioShellMat = registry.track(
    createVolumetricFieldMaterial({
      mode: 'fresnel-barrier',
      primaryColorHex: '#4a6887',
      accentColorHex: '#38bdf8',
      opacity: 0.58,
      additive: false,
    }),
  );

  const torqueHaloMat = registry.track(
    createVolumetricFieldMaterial({
      mode: 'streamline-ribbon',
      primaryColorHex: '#10b981',
      accentColorHex: '#a3e635',
      opacity: 0.88,
      additive: true,
    }),
  );

  const visorMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x0f253d,
      roughness: 0.18,
      metalness: 0.78,
      emissive: 0x0284c7,
      emissiveIntensity: 0.28,
    }),
  );

  const athleteRoot = new THREE.Group();
  scene.add(athleteRoot);

  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.99, 0);
  athleteRoot.add(pelvisGroup);

  // Continuous Translucent Fresnel Pelvis Contour (bridges torso -> hips seamlessly, ZERO black diaper!)
  const pelvisShell = new THREE.Mesh(
    registry.track(
      makeLatheSegment(
        [
          [0.082, -0.095],
          [0.128, -0.042],
          [0.142, 0.018],
          [0.124, 0.072],
          [0.114, 0.105],
        ],
        18,
      ),
    ),
    bioShellMat,
  );
  pelvisShell.scale.set(1.16, 1.0, 0.76);
  tagPickable(pelvisShell, 'core', pickables);
  pelvisGroup.add(pelvisShell);

  // Slender internal Satin Ceramic-Titanium Iliac Core (tucked cleanly inside pelvisShell)
  const pelvisCore = new THREE.Mesh(
    registry.track(
      makeLatheSegment(
        [
          [0.048, -0.082],
          [0.092, -0.032],
          [0.102, 0.018],
          [0.086, 0.072],
          [0.068, 0.095],
        ],
        14,
      ),
    ),
    athleteBodyMat,
  );
  pelvisCore.scale.set(1.06, 1.0, 0.62);
  pelvisCore.castShadow = true;
  tagPickable(pelvisCore, 'core', pickables);
  pelvisGroup.add(pelvisCore);

  // Recessed smoothly contoured Gluteus Maximus bellies inside pelvisShell
  const gluteGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-0.066, 0.066]) {
    const gg = makeLatheSegment(
      [
        [0.012, -0.072],
        [0.052, -0.028],
        [0.058, 0.016],
        [0.042, 0.058],
        [0.010, 0.074],
      ],
      12,
    );
    gg.scale(0.92, 1.04, 0.56);
    gg.translate(sx, -0.010, -0.048);
    gluteGeos.push(gg);
  }
  const glutesMesh = new THREE.Mesh(
    mergeNormalized(gluteGeos, registry),
    muscleShaders.hamstrings_glutes,
  );
  tagPickable(glutesMesh, 'hamstrings_glutes', pickables);
  pelvisGroup.add(glutesMesh);

  // Torso group
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.08, 0);
  pelvisGroup.add(torsoGroup);

  const torsoShell = new THREE.Mesh(
    registry.track(
      makeLatheSegment(
        [
          [0.112, 0.0],
          [0.128, 0.09],
          [0.146, 0.21],
          [0.178, 0.33],
          [0.198, 0.43],
          [0.174, 0.49],
          [0.102, 0.53],
          [0.056, 0.55],
        ],
        20,
      ),
    ),
    bioShellMat,
  );
  torsoShell.scale.set(1.16, 1.0, 0.78);
  tagPickable(torsoShell, 'cardiopulmonary', pickables);
  torsoGroup.add(torsoShell);

  // Slender internal Satin Ceramic-Titanium Thoracic Armature (recessed cleanly behind muscles, hidden in Bio-XRay!)
  const torsoInnerCore = new THREE.Mesh(
    registry.track(
      makeLatheSegment(
        [
          [0.068, 0.01],
          [0.086, 0.12],
          [0.112, 0.30],
          [0.126, 0.42],
          [0.104, 0.48],
          [0.052, 0.53],
        ],
        14,
      ),
    ),
    athleteBodyMat,
  );
  torsoInnerCore.scale.set(1.04, 1.0, 0.58);
  torsoInnerCore.castShadow = true;
  torsoGroup.add(torsoInnerCore);

  // Recessed Fusiform Pectoralis Major Muscle Fans (tucked smoothly INSIDE torsoShell — ZERO bulging hoses!)
  const pecGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    pecGeos.push(
      makeTaperedMuscleBelly(
        [
          [sx * 0.024, 0.392, 0.092],
          [sx * 0.088, 0.404, 0.092],
          [sx * 0.148, 0.414, 0.056],
          [sx * 0.184, 0.426, 0.012],
        ],
        0.022,
        11,
        8,
        0.56,
      ),
      makeTaperedMuscleBelly(
        [
          [sx * 0.026, 0.342, 0.090],
          [sx * 0.094, 0.362, 0.088],
          [sx * 0.152, 0.386, 0.052],
          [sx * 0.184, 0.412, 0.010],
        ],
        0.023,
        11,
        8,
        0.56,
      ),
    );
  }
  const pecMesh = new THREE.Mesh(
    mergeNormalized(pecGeos, registry),
    muscleShaders.cardiopulmonary,
  );
  tagPickable(pecMesh, 'cardiopulmonary', pickables);
  torsoGroup.add(pecMesh);

  // Recessed Continuous Fusiform Core: Tapered Rectus Abdominis + Oblique & Latissimus Sweeps (ZERO flat ab tiles!)
  const coreGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    coreGeos.push(
      makeTaperedMuscleBelly(
        [
          [sx * 0.036, 0.048, 0.072],
          [sx * 0.042, 0.145, 0.082],
          [sx * 0.044, 0.242, 0.086],
          [sx * 0.038, 0.312, 0.084],
        ],
        0.024,
        12,
        8,
        0.52,
      ),
      makeTaperedMuscleBelly(
        [
          [sx * 0.096, 0.052, 0.034],
          [sx * 0.122, 0.155, 0.042],
          [sx * 0.136, 0.258, 0.020],
        ],
        0.019,
        10,
        7,
        0.58,
      ),
      makeTaperedMuscleBelly(
        [
          [sx * 0.048, 0.14, -0.068],
          [sx * 0.114, 0.28, -0.074],
          [sx * 0.168, 0.39, -0.038],
        ],
        0.024,
        10,
        7,
        0.58,
      ),
    );
  }
  const coreMesh = new THREE.Mesh(mergeNormalized(coreGeos, registry), muscleShaders.core);
  tagPickable(coreMesh, 'core', pickables);
  torsoGroup.add(coreMesh);

  const sternumCore = new THREE.Mesh(
    registry.track(new THREE.CircleGeometry(0.024, 16)),
    zoneRingMat,
  );
  sternumCore.position.set(0, 0.365, 0.112);
  tagPickable(sternumCore, 'cardiopulmonary', pickables);
  torsoGroup.add(sternumCore);

  // --- INTERNAL BIO-XRAY CARDIOPULMONARY & SKELETAL ASSEMBLY ---
  const internalOrgans = new THREE.Group();
  torsoGroup.add(internalOrgans);

  const heartGroup = new THREE.Group();
  heartGroup.position.set(0.028, 0.355, 0.018);
  internalOrgans.add(heartGroup);

  const heartBodyG = makeLatheSegment(
    [
      [0.005, -0.056],
      [0.035, -0.024],
      [0.052, 0.012],
      [0.042, 0.045],
      [0.016, 0.058],
    ],
    14,
  );
  heartBodyG.rotateZ(0.24);
  const aortaG = new THREE.TorusGeometry(0.030, 0.010, 8, 16, Math.PI * 1.15);
  aortaG.translate(-0.006, 0.054, -0.004);
  const heartMesh = new THREE.Mesh(
    mergeNormalized([heartBodyG, aortaG], registry),
    heartShader,
  );
  tagPickable(heartMesh, 'cardiopulmonary', pickables);
  heartGroup.add(heartMesh);

  const lungsGroup = new THREE.Group();
  lungsGroup.position.set(0, 0.362, -0.01);
  internalOrgans.add(lungsGroup);

  const lungGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-0.092, 0.092]) {
    const lg = makeLatheSegment(
      [
        [0.018, -0.092],
        [0.054, -0.052],
        [0.060, 0.01],
        [0.042, 0.072],
        [0.014, 0.096],
      ],
      14,
    );
    lg.scale(0.92, 1.0, 0.70);
    lg.rotateZ(sx > 0 ? 0.1 : -0.1);
    lg.translate(sx, 0, 0);
    lungGeos.push(lg);
  }
  const lungsMesh = new THREE.Mesh(mergeNormalized(lungGeos, registry), lungShader);
  tagPickable(lungsMesh, 'cardiopulmonary', pickables);
  lungsGroup.add(lungsMesh);

  // Merged Titanium Spine + Thoracic Ribcage + Sternum Bezel (1 draw call!)
  const skeletonGeos: THREE.BufferGeometry[] = [];
  for (let v = 0; v < 12; v++) {
    const vg = new THREE.CylinderGeometry(0.018, 0.020, 0.018, 8);
    vg.translate(0, 0.02 + v * 0.045, -0.058 - Math.sin((v / 11) * Math.PI) * 0.020);
    skeletonGeos.push(vg);
  }
  for (let r = 0; r < 6; r++) {
    const t = r / 5;
    const sc = 0.82 + Math.sin(t * Math.PI) * 0.20;
    const rg = new THREE.TorusGeometry(0.124, 0.0055, 6, 18, Math.PI * 1.45);
    rg.scale(sc * 1.10, sc * 0.68, 1);
    rg.rotateX(Math.PI / 2);
    rg.rotateY(Math.PI * 0.22);
    rg.translate(0, 0.23 + r * 0.045, 0.004);
    skeletonGeos.push(rg);
  }
  const sRingG = new THREE.TorusGeometry(0.032, 0.0055, 6, 16);
  sRingG.translate(0, 0.365, 0.110);
  skeletonGeos.push(sRingG);
  internalOrgans.add(new THREE.Mesh(mergeNormalized(skeletonGeos, registry), titaniumMat));

  // Arterial Flow Photons (InstancedMesh: 24 beads = 1 draw call!)
  const arterialCurves: THREE.CatmullRomCurve3[] = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.03, 0.41, 0.015),
      new THREE.Vector3(0.01, 0.25, -0.022),
      new THREE.Vector3(0.06, 0.04, -0.01),
      new THREE.Vector3(0.10, -0.10, 0.0),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.03, 0.41, 0.015),
      new THREE.Vector3(-0.01, 0.24, -0.022),
      new THREE.Vector3(-0.06, 0.04, -0.01),
      new THREE.Vector3(-0.10, -0.10, 0.0),
    ]),
  ];
  const photonMat = registry.track(new THREE.MeshBasicMaterial({ color: 0xa3e635 }));
  const arterialPhotons = new THREE.InstancedMesh(
    registry.track(new THREE.SphereGeometry(0.009, 6, 6)),
    photonMat,
    24,
  );
  internalOrgans.add(arterialPhotons);

  // --- SCULPTED SATIN-TITANIUM AERODYNAMIC CRANIUM & FLUSH SAPPHIRE VISOR ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.545, 0.008);
  torsoGroup.add(headGroup);

  const neckG = makeLatheSegment(
    [
      [0.056, -0.01],
      [0.048, 0.035],
      [0.044, 0.078],
    ],
    14,
  );
  const headG = makeLatheSegment(
    [
      [0.034, 0.068],
      [0.064, 0.098],
      [0.084, 0.145],
      [0.092, 0.198],
      [0.084, 0.246],
      [0.050, 0.278],
      [0.004, 0.290],
    ],
    20,
  );
  headG.scale(0.86, 1.0, 1.08);
  const headMesh = new THREE.Mesh(mergeNormalized([neckG, headG], registry), athleteBodyMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Flush wrap-around curved smoked-sapphire optic visor (sits 100% flush in brow contour from front & side!)
  const visorMesh = new THREE.Mesh(
    registry.track(
      new THREE.CylinderGeometry(0.081, 0.077, 0.032, 20, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
    ),
    visorMat,
  );
  visorMesh.scale.set(0.95, 1.0, 1.04);
  visorMesh.position.set(0, 0.184, 0.008);
  headGroup.add(visorMesh);

  const visorStrip = new THREE.Mesh(
    registry.track(
      new THREE.CylinderGeometry(0.0825, 0.0825, 0.004, 20, 1, true, -Math.PI * 0.28, Math.PI * 0.56),
    ),
    zoneRingMat,
  );
  visorStrip.scale.set(0.95, 1.0, 1.04);
  visorStrip.position.set(0, 0.184, 0.009);
  headGroup.add(visorStrip);

  // --- SCULPTED TRANSLUCENT FRESNEL ARMS + RECESSED FUSIFORM DELTOID/BICEP MUSCLES ---
  const upperArmShellGeo = registry.track(
    makeLatheSegment(
      [
        [0.038, -0.275],
        [0.048, -0.195],
        [0.056, -0.11],
        [0.064, -0.032],
        [0.056, 0.024],
        [0.018, 0.052],
      ],
      14,
    ),
  );
  const upperArmCoreGeo = registry.track(
    makeLatheSegment(
      [
        [0.022, -0.265],
        [0.026, -0.13],
        [0.034, -0.02],
        [0.016, 0.03],
      ],
      10,
    ),
  );
  const forearmShellGeo = registry.track(
    makeLatheSegment(
      [
        [0.027, -0.248],
        [0.034, -0.165],
        [0.046, -0.075],
        [0.048, -0.018],
        [0.035, 0.018],
      ],
      14,
    ),
  );
  const forearmCoreG = makeLatheSegment(
    [
      [0.017, -0.242],
      [0.022, -0.11],
      [0.026, -0.015],
    ],
    10,
  );
  const handG = new THREE.SphereGeometry(0.034, 12, 10);
  handG.scale(0.84, 1.15, 0.62);
  handG.translate(0, -0.274, 0.008);
  const forearmCoreHandGeo = mergeNormalized([forearmCoreG, handG], registry);
  const jointCollarGeo = registry.track(new THREE.TorusGeometry(0.048, 0.007, 6, 16));

  const buildArm = (side: 1 | -1) => {
    const shoulderGroup = new THREE.Group();
    shoulderGroup.position.set(side * 0.222, 0.464, 0);
    torsoGroup.add(shoulderGroup);

    const upperArmShell = new THREE.Mesh(upperArmShellGeo, bioShellMat);
    upperArmShell.castShadow = true;
    shoulderGroup.add(upperArmShell);

    const upperArmCore = new THREE.Mesh(upperArmCoreGeo, athleteBodyMat);
    shoulderGroup.add(upperArmCore);

    const shoulderRing = new THREE.Mesh(jointCollarGeo, titaniumMat);
    shoulderRing.scale.setScalar(0.92);
    shoulderRing.rotation.y = Math.PI / 2;
    shoulderRing.position.set(-side * 0.018, 0.005, 0);
    shoulderGroup.add(shoulderRing);

    // Recessed tapered fusiform Deltoid + Bicep belly inside translucent upperArmShell
    const armMuscleGeo = mergeNormalized(
      [
        makeTaperedMuscleBelly(
          [
            [side * 0.008, 0.032, 0.004],
            [side * 0.022, -0.042, 0.012],
            [side * 0.012, -0.125, 0.014],
          ],
          0.024,
          10,
          7,
          0.68,
        ),
        makeTaperedMuscleBelly(
          [
            [side * 0.004, -0.072, 0.016],
            [side * 0.006, -0.155, 0.022],
            [side * 0.002, -0.242, 0.012],
          ],
          0.021,
          10,
          7,
          0.68,
        ),
      ],
      registry,
    );
    const armMuscleMesh = new THREE.Mesh(armMuscleGeo, muscleShaders.cardiopulmonary);
    tagPickable(armMuscleMesh, 'cardiopulmonary', pickables);
    shoulderGroup.add(armMuscleMesh);

    const elbowGroup = new THREE.Group();
    elbowGroup.position.set(0, -0.275, 0);
    shoulderGroup.add(elbowGroup);

    const elbowRing = new THREE.Mesh(jointCollarGeo, titaniumMat);
    elbowRing.scale.setScalar(0.74);
    elbowRing.rotation.x = Math.PI / 2;
    elbowGroup.add(elbowRing);

    const forearmShell = new THREE.Mesh(forearmShellGeo, bioShellMat);
    forearmShell.castShadow = true;
    elbowGroup.add(forearmShell);

    const forearmCore = new THREE.Mesh(forearmCoreHandGeo, athleteBodyMat);
    forearmCore.castShadow = true;
    elbowGroup.add(forearmCore);

    const wristSensor = new THREE.Mesh(
      registry.track(new THREE.TorusGeometry(0.030, 0.006, 6, 14)),
      zoneRingMat,
    );
    wristSensor.rotation.x = Math.PI / 2;
    wristSensor.position.y = -0.22;
    elbowGroup.add(wristSensor);

    return { shoulderGroup, elbowGroup };
  };

  const leftArm = buildArm(1);
  const rightArm = buildArm(-1);

  // --- SCULPTED TRANSLUCENT LEGS + RECESSED FUSIFORM QUADS/HAMSTRINGS/CALVES ---
  const thighShellGeo = registry.track(
    makeLatheSegment(
      [
        [0.056, -0.43],
        [0.068, -0.32],
        [0.089, -0.18],
        [0.098, -0.07],
        [0.084, 0.02],
        [0.032, 0.06],
      ],
      16,
    ),
  );
  const shinShellGeo = registry.track(
    makeLatheSegment(
      [
        [0.036, -0.42],
        [0.044, -0.32],
        [0.064, -0.18],
        [0.062, -0.08],
        [0.052, 0.0],
        [0.026, 0.03],
      ],
      16,
    ),
  );
  const femurCoreGeo = registry.track(new THREE.CylinderGeometry(0.022, 0.019, 0.39, 8));
  const tibiaCoreGeo = registry.track(new THREE.CylinderGeometry(0.017, 0.014, 0.38, 8));
  const torqueHaloGeo = registry.track(new THREE.TorusGeometry(0.105, 0.010, 6, 22));

  const shoeShape = new THREE.Shape();
  shoeShape.moveTo(-0.048, -0.07);
  shoeShape.lineTo(0.048, -0.07);
  shoeShape.quadraticCurveTo(0.056, 0.08, 0.042, 0.175);
  shoeShape.quadraticCurveTo(0, 0.21, -0.042, 0.175);
  shoeShape.quadraticCurveTo(-0.056, 0.08, -0.048, -0.07);
  const shoeGeo = registry.track(
    new THREE.ExtrudeGeometry(shoeShape, {
      depth: 0.054,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.010,
      bevelSegments: 2,
    }),
  );
  shoeGeo.rotateX(Math.PI / 2);

  const buildLeg = (side: 1 | -1) => {
    const hipGroup = new THREE.Group();
    hipGroup.position.set(side * 0.11, -0.055, 0);
    pelvisGroup.add(hipGroup);

    const thighShell = new THREE.Mesh(thighShellGeo, bioShellMat);
    thighShell.castShadow = true;
    tagPickable(thighShell, 'quadriceps', pickables);
    hipGroup.add(thighShell);

    const femurCore = new THREE.Mesh(femurCoreGeo, athleteBodyMat);
    femurCore.position.y = -0.22;
    hipGroup.add(femurCore);

    // Recessed fusiform Rectus Femoris + Vastus Lateralis bellies tucked INSIDE thighShell
    const quadGeo = mergeNormalized(
      [
        makeTaperedMuscleBelly(
          [
            [0, -0.035, 0.036],
            [side * 0.010, -0.185, 0.046],
            [side * 0.004, -0.365, 0.030],
          ],
          0.032,
          12,
          8,
          0.66,
        ),
        makeTaperedMuscleBelly(
          [
            [side * 0.032, -0.065, 0.014],
            [side * 0.046, -0.205, 0.018],
            [side * 0.026, -0.360, 0.014],
          ],
          0.025,
          10,
          7,
          0.68,
        ),
      ],
      registry,
    );
    const quadMesh = new THREE.Mesh(quadGeo, muscleShaders.quadriceps);
    tagPickable(quadMesh, 'quadriceps', pickables);
    hipGroup.add(quadMesh);

    const hamMesh = new THREE.Mesh(
      registry.track(
        makeTaperedMuscleBelly(
          [
            [side * 0.004, -0.045, -0.036],
            [side * 0.010, -0.205, -0.044],
            [side * 0.006, -0.365, -0.030],
          ],
          0.030,
          12,
          8,
          0.68,
        ),
      ),
      muscleShaders.hamstrings_glutes,
    );
    tagPickable(hamMesh, 'hamstrings_glutes', pickables);
    hipGroup.add(hamMesh);

    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(0, -0.435, 0);
    hipGroup.add(kneeGroup);

    const kneeRing = new THREE.Mesh(jointCollarGeo, titaniumMat);
    kneeRing.scale.setScalar(1.06);
    kneeRing.rotation.x = Math.PI / 2;
    kneeGroup.add(kneeRing);

    const kneeHalo = new THREE.Mesh(torqueHaloGeo, torqueHaloMat);
    kneeHalo.rotation.x = Math.PI / 2;
    kneeGroup.add(kneeHalo);

    const shinShell = new THREE.Mesh(shinShellGeo, bioShellMat);
    shinShell.castShadow = true;
    tagPickable(shinShell, 'calves_achilles', pickables);
    kneeGroup.add(shinShell);

    const tibiaCore = new THREE.Mesh(tibiaCoreGeo, athleteBodyMat);
    tibiaCore.position.y = -0.21;
    kneeGroup.add(tibiaCore);

    const calfMesh = new THREE.Mesh(
      registry.track(
        makeTaperedMuscleBelly(
          [
            [0, -0.042, -0.024],
            [side * 0.008, -0.155, -0.036],
            [0, -0.295, -0.022],
            [0, -0.405, -0.016],
          ],
          0.028,
          12,
          8,
          0.70,
        ),
      ),
      muscleShaders.calves_achilles,
    );
    tagPickable(calfMesh, 'calves_achilles', pickables);
    kneeGroup.add(calfMesh);

    const ankleGroup = new THREE.Group();
    ankleGroup.position.set(0, -0.425, 0);
    kneeGroup.add(ankleGroup);

    const ankleHalo = new THREE.Mesh(torqueHaloGeo, torqueHaloMat);
    ankleHalo.scale.setScalar(0.74);
    ankleHalo.rotation.x = Math.PI / 2;
    ankleGroup.add(ankleHalo);

    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(0, -0.018, 0.02);
    shoe.castShadow = true;
    tagPickable(shoe, 'calves_achilles', pickables);
    ankleGroup.add(shoe);

    return { hipGroup, kneeGroup, ankleGroup, kneeHalo, ankleHalo, shoe };
  };

  const leftLeg = buildLeg(1);
  const rightLeg = buildLeg(-1);

  // ---------------------------------------------------------------------------
  // 8. Olympic Modality Apparatus (Precision Obsidian+Titanium Barbell & Kettlebell!)
  // ---------------------------------------------------------------------------
  const barbellGroup = new THREE.Group();
  barbellGroup.position.set(0, 0.50, -0.06);
  barbellGroup.visible = false;
  torsoGroup.add(barbellGroup);

  const barShaftG = new THREE.CylinderGeometry(0.015, 0.015, 2.04, 12);
  barShaftG.rotateZ(Math.PI / 2);
  const hubGeos: THREE.BufferGeometry[] = [barShaftG];
  for (const px of [-0.74, 0.74]) {
    const hub = new THREE.CylinderGeometry(0.068, 0.068, 0.11, 18);
    hub.rotateZ(Math.PI / 2);
    hub.translate(px, 0, 0);
    hubGeos.push(hub);
  }
  barbellGroup.add(new THREE.Mesh(mergeNormalized(hubGeos, registry), titaniumMat));

  const plateInstanced = new THREE.InstancedMesh(
    registry.track(new THREE.CylinderGeometry(0.185, 0.185, 0.036, 24)),
    carbonMat,
    4,
  );
  [-0.71, -0.76, 0.71, 0.76].forEach((px, idx) => {
    dummy.position.set(px, 0, 0);
    dummy.rotation.set(0, 0, Math.PI / 2);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    plateInstanced.setMatrixAt(idx, dummy.matrix);
  });
  plateInstanced.instanceMatrix.needsUpdate = true;
  barbellGroup.add(plateInstanced);

  const stripeMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    }),
  );
  const stripeGeos: THREE.BufferGeometry[] = [];
  for (const px of [-0.78, 0.78]) {
    const sr = new THREE.TorusGeometry(0.145, 0.01, 8, 24);
    sr.rotateY(Math.PI / 2);
    sr.translate(px, 0, 0);
    stripeGeos.push(sr);
  }
  barbellGroup.add(new THREE.Mesh(mergeNormalized(stripeGeos, registry), stripeMat));

  const kettlebellGroup = new THREE.Group();
  kettlebellGroup.visible = false;
  pelvisGroup.add(kettlebellGroup);

  const kbBell = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.112, 16, 14)),
    carbonMat,
  );
  kbBell.position.y = -0.12;
  kettlebellGroup.add(kbBell);

  const kbHandle = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.072, 0.018, 8, 18, Math.PI)),
    titaniumMat,
  );
  kbHandle.position.y = -0.02;
  kettlebellGroup.add(kbHandle);

  // Anchor nodes for 3D-to-2D callouts
  const anchorCardio = new THREE.Object3D();
  anchorCardio.position.set(0, 0.38, 0.14);
  torsoGroup.add(anchorCardio);

  const anchorCore = new THREE.Object3D();
  anchorCore.position.set(0, 0.14, 0.12);
  torsoGroup.add(anchorCore);

  const anchorQuads = new THREE.Object3D();
  anchorQuads.position.set(0.04, -0.22, 0.1);
  leftLeg.hipGroup.add(anchorQuads);

  const anchorHams = new THREE.Object3D();
  anchorHams.position.set(-0.04, -0.22, -0.1);
  rightLeg.hipGroup.add(anchorHams);

  const anchorCalves = new THREE.Object3D();
  anchorCalves.position.set(0.02, -0.22, -0.08);
  leftLeg.kneeGroup.add(anchorCalves);

  const systemAnchors: Record<BodySystemId, THREE.Object3D> = {
    cardiopulmonary: anchorCardio,
    core: anchorCore,
    quadriceps: anchorQuads,
    hamstrings_glutes: anchorHams,
    calves_achilles: anchorCalves,
  };

  // ---------------------------------------------------------------------------
  // 9. Wave 18 Living World Actors (Biomechanics Coach, Telemetry Stand,
  //    MoCap Joint Arcs, Force-Plate Rings, Pacing Chevrons, VO2 Halo & Drone)
  // ---------------------------------------------------------------------------
  const livingActors = buildLivingPerformanceActors(registry);
  scene.add(livingActors.rootGroup);
  const fallbackDirectorState = createCoachDirectorState('warmup_scan', true);

  const tmpMatrix = new THREE.Matrix4();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3(1, 1, 1);
  const upAxis = new THREE.Vector3(0, 1, 0);
  const grfDir = new THREE.Vector3();
  const leftShoeWorld = new THREE.Vector3();
  const rightShoeWorld = new THREE.Vector3();
  let beltTravel = 0;

  const updateTheme = (dark: boolean) => {
    (scene.background as THREE.Color).copy(dark ? darkBg : lightBg);
    fog.color.set(dark ? '#09101c' : '#dde4ec');
    floorMat.color.setHex(dark ? 0x242e3f : 0xd0d7e0);
    bayWallMat.color.setHex(dark ? 0x1c2638 : 0xc5ceda);
    bayArcMat.color.setHex(dark ? 0x182233 : 0xcbd4df);
    hemiLight.color.setHex(dark ? 0xc8e0ff : 0xffffff);
    hemiLight.groundColor.setHex(dark ? 0x162235 : 0x9aa6b5);
    hemiLight.intensity = dark ? 1.15 : 1.38;
    keyLight.intensity = dark ? 2.65 : 2.15;
    rimLight.intensity = dark ? 1.65 : 0.85;
    forcePlateMat.uniforms.uIsDark.value = dark ? 1.0 : 0.0;
  };

  const updateFrame: BioLabSceneHandles['updateFrame'] = ({
    dt,
    elapsedSec,
    pose,
    telemetry,
    selectedSystem,
    cameraMode,
    modality,
    dark,
    scratch,
    choreography,
  }) => {
    const isXray = cameraMode === 'bio_xray';
    const zoneCol = scratch.colorA.set(telemetry.zoneColorHex);

    pelvisGroup.position.set(0, 0.99 + pose.pelvisYOffset, 0);
    pelvisGroup.rotation.set(0, pose.pelvisYaw, 0);
    torsoGroup.rotation.set(pose.torsoForwardLean, pose.torsoTwist, 0);
    headGroup.rotation.set(pose.headNod, 0, 0);

    leftLeg.hipGroup.rotation.set(-pose.leftHipPitch, 0, 0);
    rightLeg.hipGroup.rotation.set(-pose.rightHipPitch, 0, 0);
    leftLeg.kneeGroup.rotation.set(pose.leftKneeFlex, 0, 0);
    rightLeg.kneeGroup.rotation.set(pose.rightKneeFlex, 0, 0);
    leftLeg.ankleGroup.rotation.set(pose.leftAnklePitch, 0, 0);
    rightLeg.ankleGroup.rotation.set(pose.rightAnklePitch, 0, 0);

    leftArm.shoulderGroup.rotation.set(-pose.leftShoulderPitch, 0, 0.14);
    rightArm.shoulderGroup.rotation.set(-pose.rightShoulderPitch, 0, -0.14);
    leftArm.elbowGroup.rotation.set(-pose.leftElbowFlex, 0, 0);
    rightArm.elbowGroup.rotation.set(-pose.rightElbowFlex, 0, 0);

    barbellGroup.visible = modality === 'barbell_squat';
    kettlebellGroup.visible = modality === 'kettlebell_hinge';
    if (kettlebellGroup.visible) {
      const swingR = 0.56;
      const ang = pose.kbSwingAngle;
      kettlebellGroup.position.set(0, 0.16 - Math.cos(ang) * swingR, 0.16 + Math.sin(ang) * swingR);
      kettlebellGroup.rotation.set(-ang * 0.85, 0, 0);
    }

    heartGroup.scale.setScalar(pose.heartPulseScale);
    lungsGroup.scale.set(
      pose.lungExpansionScale,
      1 + (pose.lungExpansionScale - 1) * 0.55,
      pose.lungExpansionScale,
    );

    bioShellMat.uniforms.uTime.value = elapsedSec;
    bioShellMat.uniforms.uOpacity.value = isXray ? 0.24 : 0.62;
    (bioShellMat.uniforms.uAccentColor.value as THREE.Color).copy(
      isXray ? scratch.colorB.set('#38bdf8') : zoneCol,
    );
    torsoInnerCore.visible = !isXray;

    const flowSpeed = 0.5 + telemetry.intensityNorm * 1.1;
    for (let i = 0; i < 24; i++) {
      const cIdx = i < 12 ? 0 : 1;
      const localIdx = i % 12;
      const u = (localIdx / 12 + elapsedSec * flowSpeed) % 1;
      arterialCurves[cIdx].getPoint(u, scratch.vec3A);
      tmpScale.setScalar(isXray ? 1.15 : 0.65);
      tmpMatrix.compose(scratch.vec3A, tmpQuat.identity(), tmpScale);
      arterialPhotons.setMatrixAt(i, tmpMatrix);
    }
    arterialPhotons.instanceMatrix.needsUpdate = true;

    const pulseNorm = Math.max(0, Math.min(1, (pose.heartPulseScale - 1.0) * 4.2));
    const systems: BodySystemId[] = [
      'cardiopulmonary',
      'core',
      'quadriceps',
      'hamstrings_glutes',
      'calves_achilles',
    ];
    for (const id of systems) {
      const sys = telemetry.bodySystems[id];
      const sh = muscleShaders[id];
      sh.uniforms.uTime.value = elapsedSec;
      sh.uniforms.uSmo2.value = sys.smo2Pct / 100;
      sh.uniforms.uLactate.value = telemetry.bloodLactateMmol;
      sh.uniforms.uActivation.value = sys.activation;
      sh.uniforms.uPulsePhase.value = id === 'cardiopulmonary' ? pulseNorm : pulseNorm * 0.35;
      sh.uniforms.uStressAlert.value = sys.stressAlert ? 1.0 : 0.0;
      sh.uniforms.uSelected.value = selectedSystem === id ? 1.0 : 0.0;
      sh.uniforms.uXrayBlend.value = isXray ? 1.0 : 0.0;
      (sh.uniforms.uZoneColor.value as THREE.Color).set(sys.hexColor);
    }

    heartShader.uniforms.uTime.value = elapsedSec;
    heartShader.uniforms.uPulsePhase.value = pulseNorm;
    heartShader.uniforms.uActivation.value = Math.min(1, 0.55 + telemetry.intensityNorm * 0.45);
    heartShader.uniforms.uXrayBlend.value = isXray ? 1.0 : 0.35;

    lungShader.uniforms.uTime.value = elapsedSec;
    lungShader.uniforms.uPulsePhase.value = Math.abs(pose.lungExpansionScale - 1.0) * 8.0;
    lungShader.uniforms.uXrayBlend.value = isXray ? 1.0 : 0.35;

    torqueHaloMat.uniforms.uTime.value = elapsedSec;
    const danger = telemetry.jointWarningActive;
    (torqueHaloMat.uniforms.uPrimaryColor.value as THREE.Color).set(
      danger ? '#ef4444' : telemetry.zoneColorHex,
    );
    (torqueHaloMat.uniforms.uAccentColor.value as THREE.Color).set(
      danger ? '#fb923c' : '#a3e635',
    );
    const kneeScale = 0.85 + Math.min(0.42, pose.jointTorques.kneeTorqueNm / 620);
    const ankleScale = 0.72 + Math.min(0.38, pose.jointTorques.ankleTorqueNm / 420);
    leftLeg.kneeHalo.scale.setScalar(kneeScale);
    rightLeg.kneeHalo.scale.setScalar(kneeScale);
    leftLeg.ankleHalo.scale.setScalar(ankleScale);
    rightLeg.ankleHalo.scale.setScalar(ankleScale);

    zoneRingMat.color.copy(zoneCol);
    zoneRingMat.emissive.copy(zoneCol);
    grfMat.color.set(danger ? '#ef4444' : '#a3e635');

    const beltSpeed = modality === 'sprint' ? (pose.groundSpeedKmh / 3.6) * 0.42 : 0;
    beltTravel = (beltTravel + dt * beltSpeed) % 1;

    for (let i = 0; i < beltMarkerCount; i++) {
      const sideX = i % 2 === 0 ? -0.56 : 0.56;
      const frac = ((Math.floor(i / 2) / (beltMarkerCount / 2)) + beltTravel) % 1;
      const zPos = 1.1 - frac * 2.2;
      scratch.vec3B.set(sideX, 0.016, zPos);
      tmpScale.set(1, 1, 1);
      tmpMatrix.compose(scratch.vec3B, tmpQuat.identity(), tmpScale);
      beltMarkers.setMatrixAt(i, tmpMatrix);
    }
    beltMarkers.instanceMatrix.needsUpdate = true;

    athleteRoot.updateMatrixWorld(true);
    leftLeg.shoe.getWorldPosition(leftShoeWorld);
    rightLeg.shoe.getWorldPosition(rightShoeWorld);

    const clampUv = (v: number) => Math.max(0.12, Math.min(0.88, v));
    forcePlateMat.uniforms.uTime.value = elapsedSec;
    (forcePlateMat.uniforms.uLeftFootUv.value as THREE.Vector2).set(
      clampUv(0.5 + leftShoeWorld.x / 1.04),
      clampUv(0.5 - leftShoeWorld.z / 2.34),
    );
    (forcePlateMat.uniforms.uRightFootUv.value as THREE.Vector2).set(
      clampUv(0.5 + rightShoeWorld.x / 1.04),
      clampUv(0.5 - rightShoeWorld.z / 2.34),
    );
    forcePlateMat.uniforms.uLeftLoad.value = pose.jointTorques.leftFootLoad;
    forcePlateMat.uniforms.uRightLoad.value = pose.jointTorques.rightFootLoad;
    forcePlateMat.uniforms.uLeftHeelBias.value = pose.jointTorques.leftHeelBias;
    forcePlateMat.uniforms.uRightHeelBias.value = pose.jointTorques.rightHeelBias;
    forcePlateMat.uniforms.uGrfBw.value = pose.jointTorques.peakGrfBw;
    forcePlateMat.uniforms.uBeltOffset.value = beltTravel;
    forcePlateMat.uniforms.uIsDark.value = dark ? 1.0 : 0.0;
    (forcePlateMat.uniforms.uZoneColor.value as THREE.Color).copy(zoneCol);

    const updateArrow = (
      arrow: THREE.Mesh,
      footWorld: THREE.Vector3,
      vec: readonly [number, number, number],
      load: number,
    ) => {
      if (load < 0.05) {
        arrow.visible = false;
        return;
      }
      arrow.visible = true;
      arrow.position.set(footWorld.x, 0.02, footWorld.z + 0.04);
      const mag = Math.hypot(vec[0], vec[1], vec[2]);
      const len = Math.max(0.56, Math.min(1.28, 0.28 + mag * 0.36));
      grfDir.set(vec[0], Math.max(0.18, vec[1]), vec[2]).normalize();
      arrow.quaternion.setFromUnitVectors(upAxis, grfDir);
      arrow.scale.set(1, len, 1);
    };

    updateArrow(
      leftGrfArrow,
      leftShoeWorld,
      pose.jointTorques.leftGrfVector,
      pose.jointTorques.leftFootLoad,
    );
    updateArrow(
      rightGrfArrow,
      rightShoeWorld,
      pose.jointTorques.rightGrfVector,
      pose.jointTorques.rightFootLoad,
    );

    causticWaterMat.uniforms.uTime.value = elapsedSec;

    const activeChoreography =
      choreography ??
      evaluateCoachChoreography(fallbackDirectorState, elapsedSec, telemetry.intensityNorm);
    livingActors.updateFrame({
      dt,
      elapsedSec,
      choreography: activeChoreography,
      athleteIntensityNorm: telemetry.intensityNorm,
      peakGrfBw: pose.jointTorques.peakGrfBw,
      dark,
    });
  };

  return {
    scene,
    keyLight,
    rimLight,
    hemiLight,
    forcePlateMat,
    causticWaterMat,
    bioShellMat,
    torqueHaloMat,
    muscleShaders,
    heartShader,
    lungShader,
    zoneRingMat,
    pickables,
    systemAnchors,
    livingActors,
    updateTheme,
    updateFrame,
  };
}
