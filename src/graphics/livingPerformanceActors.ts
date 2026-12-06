import * as THREE from 'three';
import type { DisposableRegistry } from './proceduralPbrFoundry';
import type { CoachChoreographyFrame, CoachPhaseId } from '../engines/coachActivityDirector';

export interface LivingPerformanceActorsHandles {
  readonly rootGroup: THREE.Group;
  readonly updateFrame: (params: {
    readonly dt: number;
    readonly elapsedSec: number;
    readonly choreography: CoachChoreographyFrame;
    readonly athleteIntensityNorm: number;
    readonly peakGrfBw: number;
    readonly dark: boolean;
  }) => void;
}

function createCoachTabletTexture(registry: DisposableRegistry): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#071322';
    ctx.fillRect(0, 0, 256, 176);

    ctx.fillStyle = '#0f2740';
    ctx.fillRect(0, 0, 256, 26);
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('BIOMECH COACH | LIVE', 10, 17);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('VICON 240Hz', 172, 17);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 16; x < 244; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 34);
      ctx.lineTo(x, 128);
      ctx.stroke();
    }
    for (let y = 42; y < 130; y += 22) {
      ctx.beginPath();
      ctx.moveTo(12, y);
      ctx.lineTo(244, y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 14; x <= 242; x += 4) {
      const t = (x - 14) / 228;
      const y = 84 - Math.sin(t * Math.PI * 3.5) * 26 - Math.cos(t * Math.PI * 7) * 7;
      if (x === 14) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    const bars = [0.76, 0.92, 0.68, 0.84, 0.62];
    bars.forEach((val, idx) => {
      const bx = 18 + idx * 46;
      const bh = Math.round(val * 26);
      ctx.fillStyle = idx === 1 ? '#a3e635' : '#10b981';
      ctx.fillRect(bx, 162 - bh, 28, bh);
    });

    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 252, 172);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return registry.track(tex);
}

function createTelemetryStandTexture(
  registry: DisposableRegistry,
  phase: CoachPhaseId,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const palette: Record<
      CoachPhaseId,
      { header: string; accent: string; sub: string; title: string; metrics: string }
    > = {
      warmup_scan: {
        header: 'MOCAP CALIBRATION | SCAN',
        accent: '#10b981',
        sub: '#34d399',
        title: 'JOINT ALIGNMENT 98.4%',
        metrics: 'SYMMETRY 99%   CAD 168   VO2 44.2',
      },
      peak_sprint: {
        header: 'VO2 MAX SPRINT | ACTIVE',
        accent: '#22d3ee',
        sub: '#a3e635',
        title: 'PEAK SPLIT 365W | Z5',
        metrics: 'CAD 192 spm   GRF 3.24 BW   VO2 64.8',
      },
      power_lift: {
        header: 'FORCE-PLATE PEAK LOAD',
        accent: '#f59e0b',
        sub: '#fb923c',
        title: 'BARBELL LOAD | 310W',
        metrics: 'KNEE 342 Nm   HIP 388 Nm   GRF 2.98 BW',
      },
      cool_recovery: {
        header: 'HRV RECOVERY | PR LOG',
        accent: '#34d399',
        sub: '#38bdf8',
        title: 'PARASYMPATHETIC DROP',
        metrics: 'HR -28 bpm/m   HRV 94 ms   PR VERIFIED',
      },
    };
    const p = palette[phase];

    ctx.fillStyle = '#07101d';
    ctx.fillRect(0, 0, 512, 320);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 24; x < 500; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, 48);
      ctx.lineTo(x, 260);
      ctx.stroke();
    }
    for (let y = 56; y < 260; y += 34) {
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(496, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#0e1f35';
    ctx.fillRect(0, 0, 512, 42);
    ctx.fillStyle = p.accent;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(p.header, 18, 27);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('LIVE 3D', 432, 26);

    // Wireframe biomechanics skeleton
    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(88, 92, 14, 0, Math.PI * 2);
    ctx.moveTo(88, 106);
    ctx.lineTo(88, 166);
    ctx.moveTo(60, 126);
    ctx.lineTo(88, 118);
    ctx.lineTo(118, 132);
    ctx.moveTo(88, 166);
    ctx.lineTo(66, 218);
    ctx.lineTo(58, 244);
    ctx.moveTo(88, 166);
    ctx.lineTo(112, 208);
    ctx.lineTo(124, 242);
    ctx.stroke();

    const joints = [
      [88, 118],
      [88, 166],
      [66, 218],
      [112, 208],
      [58, 244],
      [124, 242],
    ];
    ctx.fillStyle = p.sub;
    for (const [jx, jy] of joints) {
      ctx.beginPath();
      ctx.arc(jx, jy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(p.title, 162, 82);

    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let x = 162; x <= 488; x += 4) {
      const t = (x - 162) / 326;
      const amp = phase === 'peak_sprint' ? 38 : phase === 'power_lift' ? 44 : 24;
      const freq = phase === 'peak_sprint' ? 18 : phase === 'power_lift' ? 8 : 11;
      const y = 152 - Math.abs(Math.sin(t * freq)) * amp;
      if (x === 162) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = p.sub;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let x = 162; x <= 488; x += 5) {
      const t = (x - 162) / 326;
      const y = 224 - 28 * (0.45 + 0.45 * Math.sin(t * 7.5 + 0.6));
      if (x === 162) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = '#0c1b2e';
    ctx.fillRect(0, 268, 512, 52);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(p.metrics, 18, 299);

    ctx.strokeStyle = p.accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 316);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return registry.track(tex);
}

function makeChevronShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.075, -0.028);
  s.lineTo(0, 0.042);
  s.lineTo(0.075, -0.028);
  s.lineTo(0.052, -0.048);
  s.lineTo(0, 0.002);
  s.lineTo(-0.052, -0.048);
  s.closePath();
  return s;
}

function makeSneakerGeometry(registry: DisposableRegistry): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.044, -0.068);
  shape.lineTo(0.044, -0.068);
  shape.quadraticCurveTo(0.052, 0.06, 0.038, 0.145);
  shape.quadraticCurveTo(0, 0.175, -0.038, 0.145);
  shape.quadraticCurveTo(-0.052, 0.06, -0.044, -0.068);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.011,
    bevelSize: 0.009,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  return registry.track(geo);
}

/**
 * Wave 18 Living World Builder for Vanguard Fitness Bio-Athlete Performance Lab.
 * ZERO PointLights, 100% DisposableRegistry-tracked, zero per-frame allocations.
 */
export function buildLivingPerformanceActors(
  registry: DisposableRegistry,
): LivingPerformanceActorsHandles {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'LivingPerformanceActorsRoot';

  // ---------------------------------------------------------------------------
  // Shared PBR and Emissive Materials (ZERO PointLights)
  // ---------------------------------------------------------------------------
  const skinMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xe3b18e,
      roughness: 0.64,
      metalness: 0.03,
    }),
  );
  const hairMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x1d1714,
      roughness: 0.76,
      metalness: 0.06,
    }),
  );
  const scleraMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.24,
      metalness: 0.02,
    }),
  );
  const irisMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.16,
      metalness: 0.12,
    }),
  );
  const catchlightMat = registry.track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const browMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x261d18,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  const smileMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xb45c54,
      roughness: 0.48,
      metalness: 0.04,
    }),
  );
  const jacketObsidianMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x1c2536,
      roughness: 0.54,
      metalness: 0.20,
    }),
  );
  const jacketCrimsonMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.22,
      roughness: 0.44,
      metalness: 0.14,
    }),
  );
  const joggersMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x151d2b,
      roughness: 0.66,
      metalness: 0.10,
    }),
  );
  const sneakerWhiteMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.45,
      metalness: 0.08,
    }),
  );
  const titaniumHardwareMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.28,
      metalness: 0.82,
    }),
  );
  const carbonStandMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x1d283a,
      roughness: 0.42,
      metalness: 0.48,
    }),
  );
  const dynamicAccentEmissiveMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.5,
      roughness: 0.22,
      metalness: 0.2,
    }),
  );
  const dynamicSecondaryEmissiveMat = registry.track(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x34d399,
      emissiveIntensity: 1.35,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );

  // ---------------------------------------------------------------------------
  // 1. SCULPTED 3D SPORTS BIOMECHANICS COACH (Open Smiling Face, Athletic Rig)
  // Positioned cleanly on left plinth with full sightline to Athlete and Stand!
  // ---------------------------------------------------------------------------
  const coachRoot = new THREE.Group();
  coachRoot.name = 'SportsBiomechanicsCoach';
  coachRoot.position.set(-1.04, 0.0, -0.42);
  coachRoot.rotation.y = 0.42;
  rootGroup.add(coachRoot);

  // Tapered athletic legs, knee joints & contoured running trainers
  const thighGeo = registry.track(new THREE.CylinderGeometry(0.082, 0.062, 0.42, 14));
  const kneeCapGeo = registry.track(new THREE.SphereGeometry(0.059, 10, 8));
  const shinGeo = registry.track(new THREE.CylinderGeometry(0.060, 0.043, 0.41, 14));
  const trainerGeo = makeSneakerGeometry(registry);
  const trainerSoleGeo = registry.track(new THREE.BoxGeometry(0.098, 0.018, 0.22));

  const legSpecs: ReadonlyArray<{
    x: number;
    z: number;
    yaw: number;
    thighTilt: number;
    shinTilt: number;
  }> = [
    { x: 0.108, z: 0.048, yaw: 0.10, thighTilt: -0.05, shinTilt: 0.05 },
    { x: -0.108, z: -0.045, yaw: -0.14, thighTilt: 0.04, shinTilt: -0.04 },
  ];
  for (const ls of legSpecs) {
    const legGroup = new THREE.Group();
    legGroup.position.set(ls.x, 0, ls.z);
    legGroup.rotation.y = ls.yaw;
    coachRoot.add(legGroup);

    const sole = new THREE.Mesh(trainerSoleGeo, sneakerWhiteMat);
    sole.position.set(0, 0.009, 0.035);
    sole.castShadow = true;
    legGroup.add(sole);

    const shoeUpper = new THREE.Mesh(trainerGeo, jacketObsidianMat);
    shoeUpper.position.set(0, 0.068, 0.0);
    shoeUpper.castShadow = true;
    legGroup.add(shoeUpper);

    const shoeAccent = new THREE.Mesh(
      registry.track(new THREE.BoxGeometry(0.094, 0.014, 0.11)),
      jacketCrimsonMat,
    );
    shoeAccent.position.set(0, 0.044, 0.032);
    legGroup.add(shoeAccent);

    const shin = new THREE.Mesh(shinGeo, joggersMat);
    shin.position.set(0, 0.28, 0.005);
    shin.rotation.x = ls.shinTilt;
    shin.castShadow = true;
    legGroup.add(shin);

    const knee = new THREE.Mesh(kneeCapGeo, joggersMat);
    knee.position.set(0, 0.485, 0.012);
    legGroup.add(knee);

    const thigh = new THREE.Mesh(thighGeo, joggersMat);
    thigh.position.set(0, 0.69, 0.0);
    thigh.rotation.x = ls.thighTilt;
    thigh.castShadow = true;
    legGroup.add(thigh);

    const legStripe = new THREE.Mesh(
      registry.track(new THREE.BoxGeometry(0.011, 0.72, 0.016)),
      jacketCrimsonMat,
    );
    legStripe.position.set(ls.x > 0 ? 0.068 : -0.068, 0.49, 0.0);
    legGroup.add(legStripe);
  }

  // Sculpted Athletic Pelvis / Hips blending smoothly into joggers
  const pelvisMesh = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.142, 0.156, 0.15, 18)),
    joggersMat,
  );
  pelvisMesh.scale.set(1.10, 1.0, 0.74);
  pelvisMesh.position.set(0, 0.925, 0);
  pelvisMesh.castShadow = true;
  coachRoot.add(pelvisMesh);

  // Articulated Torso Group (Obsidian and Crimson Athletic Track Jacket)
  const coachTorso = new THREE.Group();
  coachTorso.position.set(0, 0.975, 0);
  coachRoot.add(coachTorso);

  const jacketProfile = [
    new THREE.Vector2(0.136, 0.0),
    new THREE.Vector2(0.152, 0.14),
    new THREE.Vector2(0.174, 0.30),
    new THREE.Vector2(0.194, 0.415),
    new THREE.Vector2(0.162, 0.470),
    new THREE.Vector2(0.070, 0.495),
  ];
  const torsoMesh = new THREE.Mesh(
    registry.track(new THREE.LatheGeometry(jacketProfile, 20)),
    jacketObsidianMat,
  );
  torsoMesh.scale.set(1.12, 1.0, 0.74);
  torsoMesh.castShadow = true;
  coachTorso.add(torsoMesh);

  // Athletic stand-up track jacket collar
  const collarMesh = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.066, 0.074, 0.058, 16, 1, true)),
    jacketObsidianMat,
  );
  collarMesh.position.set(0, 0.498, 0);
  coachTorso.add(collarMesh);

  const collarRim = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.066, 0.008, 6, 18)),
    jacketCrimsonMat,
  );
  collarRim.rotation.x = Math.PI / 2;
  collarRim.position.set(0, 0.525, 0);
  coachTorso.add(collarRim);

  // Front silver track-jacket zipper line + crimson chest & shoulder racing bands
  const zipperMesh = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.011, 0.44, 0.012)),
    titaniumHardwareMat,
  );
  zipperMesh.position.set(0, 0.25, 0.133);
  coachTorso.add(zipperMesh);

  const chestStripe = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.34, 0.032, 0.014)),
    jacketCrimsonMat,
  );
  chestStripe.position.set(0, 0.375, 0.132);
  coachTorso.add(chestStripe);

  for (const sx of [-1, 1]) {
    const shoulderTrim = new THREE.Mesh(
      registry.track(new THREE.BoxGeometry(0.088, 0.022, 0.095)),
      jacketCrimsonMat,
    );
    shoulderTrim.position.set(sx * 0.15, 0.452, 0.01);
    shoulderTrim.rotation.z = -sx * 0.20;
    coachTorso.add(shoulderTrim);
  }

  // Stopwatch Lanyard around neck + Brushed Titanium Chronograph Pendant
  for (const sx of [-1, 1]) {
    const strap = new THREE.Mesh(
      registry.track(new THREE.CylinderGeometry(0.005, 0.005, 0.23, 6)),
      jacketCrimsonMat,
    );
    strap.position.set(sx * 0.034, 0.385, 0.135);
    strap.rotation.z = sx * 0.26;
    strap.rotation.x = -0.14;
    coachTorso.add(strap);
  }
  const lanyardStopwatch = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 16)),
    titaniumHardwareMat,
  );
  lanyardStopwatch.rotation.x = Math.PI / 2;
  lanyardStopwatch.position.set(0, 0.265, 0.144);
  coachTorso.add(lanyardStopwatch);

  const stopwatchGlowFace = new THREE.Mesh(
    registry.track(new THREE.CircleGeometry(0.018, 14)),
    dynamicAccentEmissiveMat,
  );
  stopwatchGlowFace.position.set(0, 0.265, 0.151);
  coachTorso.add(stopwatchGlowFace);

  // ---------------------------------------------------------------------------
  // SCULPTED EXPRESSIVE COACH HEAD (OPEN BRIGHT FACE, BACK-TILTED HAIR)
  // ---------------------------------------------------------------------------
  const coachHead = new THREE.Group();
  coachHead.position.set(0, 0.492, 0.008);
  coachTorso.add(coachHead);

  // Athletic neck seated naturally inside collar
  const neckMesh = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.044, 0.050, 0.074, 14)),
    skinMat,
  );
  neckMesh.position.set(0, 0.036, 0);
  coachHead.add(neckMesh);

  // Cranium ovoid + sculpted softer jawline contour
  const headSkull = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.098, 22, 18)),
    skinMat,
  );
  headSkull.scale.set(0.94, 1.07, 0.98);
  headSkull.position.set(0, 0.152, 0);
  headSkull.castShadow = true;
  coachHead.add(headSkull);

  const jawContour = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.068, 16, 12)),
    skinMat,
  );
  jawContour.scale.set(0.98, 0.88, 0.96);
  jawContour.position.set(0, 0.104, 0.016);
  coachHead.add(jawContour);

  // Ears
  const earGeo = registry.track(new THREE.SphereGeometry(0.019, 10, 8));
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.48, 1.05, 0.68);
    ear.position.set(sx * 0.090, 0.148, -0.006);
    coachHead.add(ear);
  }

  // Sculpted Hair Cap - STRICTLY TILTED BACKWARD (thetaLength = 0.48*PI, rotation.x = -0.56)
  // Leaves forehead, eyebrows, eyes, nose and smiling mouth 100% open & bright!
  const hairCap = new THREE.Mesh(
    registry.track(
      new THREE.SphereGeometry(0.104, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
    ),
    hairMat,
  );
  hairCap.scale.set(0.96, 1.05, 1.01);
  hairCap.position.set(0, 0.160, -0.014);
  hairCap.rotation.x = -0.56;
  coachHead.add(hairCap);

  // Athletic swept-back crown crest (above forehead and tilted back)
  const hairCrest = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.066, 14, 10)),
    hairMat,
  );
  hairCrest.scale.set(1.08, 0.50, 1.14);
  hairCrest.position.set(0, 0.240, -0.016);
  hairCrest.rotation.x = -0.34;
  coachHead.add(hairCrest);

  // Back-nape hair volume strictly behind ear plane
  const hairBack = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.080, 14, 10)),
    hairMat,
  );
  hairBack.scale.set(0.98, 0.94, 0.64);
  hairBack.position.set(0, 0.144, -0.056);
  coachHead.add(hairBack);

  // Clean athletic side-temple taper strictly behind eye plane (z = -0.018)
  const sideHairGeo = registry.track(new THREE.BoxGeometry(0.018, 0.056, 0.044));
  for (const sx of [-1, 1]) {
    const sideHair = new THREE.Mesh(sideHairGeo, hairMat);
    sideHair.position.set(sx * 0.086, 0.174, -0.022);
    coachHead.add(sideHair);
  }

  // 3D Expressive Eyes (White Sclera + Dark Iris + Bright Catchlight) on +Z face
  const scleraGeo = registry.track(new THREE.SphereGeometry(0.0132, 12, 10));
  const irisGeo = registry.track(new THREE.SphereGeometry(0.0080, 10, 8));
  const catchlightGeo = registry.track(new THREE.SphereGeometry(0.0028, 6, 6));
  const browGeo = registry.track(
    new THREE.TorusGeometry(0.018, 0.0030, 6, 12, Math.PI * 0.56),
  );

  for (const sx of [-1, 1]) {
    const ex = sx * 0.031;
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.06, 0.90, 0.66);
    sclera.position.set(ex, 0.158, 0.086);
    coachHead.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.scale.set(1.0, 1.0, 0.50);
    iris.position.set(ex, 0.158, 0.094);
    coachHead.add(iris);

    const catchlight = new THREE.Mesh(catchlightGeo, catchlightMat);
    catchlight.position.set(ex + 0.0032, 0.161, 0.099);
    coachHead.add(catchlight);

    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(ex, 0.167, 0.088);
    brow.rotation.z = Math.PI * 0.22;
    coachHead.add(brow);
  }

  // Sculpted Human Nose
  const noseMesh = new THREE.Mesh(
    registry.track(new THREE.CapsuleGeometry(0.0068, 0.015, 6, 8)),
    skinMat,
  );
  noseMesh.position.set(0, 0.139, 0.096);
  noseMesh.rotation.x = -0.22;
  coachHead.add(noseMesh);

  // Warm Expressive Upward Smile + Bright Teeth Gleam (classic golden-ratio spacing)
  const smileArc = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.019, 0.0036, 6, 14, Math.PI * 0.62)),
    smileMat,
  );
  smileArc.position.set(0, 0.126, 0.089);
  smileArc.rotation.z = Math.PI * 1.19;
  coachHead.add(smileArc);

  const smileTeeth = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.017, 0.0022, 5, 10, Math.PI * 0.50)),
    scleraMat,
  );
  smileTeeth.position.set(0, 0.127, 0.090);
  smileTeeth.rotation.z = Math.PI * 1.25;
  coachHead.add(smileTeeth);

  // ---------------------------------------------------------------------------
  // COACH ARTICULATED ARMS + SEAMLESS DELTOID CAPS + GLOWING TABLET + CHRONO
  // ---------------------------------------------------------------------------
  const shoulderCapGeo = registry.track(new THREE.SphereGeometry(0.058, 12, 10));
  const elbowCapGeo = registry.track(new THREE.SphereGeometry(0.041, 10, 8));
  const upperArmGeo = registry.track(new THREE.CylinderGeometry(0.050, 0.041, 0.265, 12));
  const forearmGeo = registry.track(new THREE.CylinderGeometry(0.040, 0.032, 0.245, 12));
  const handGeo = registry.track(new THREE.SphereGeometry(0.034, 10, 8));
  const sleeveStripeGeo = registry.track(new THREE.TorusGeometry(0.045, 0.0055, 6, 14));

  // Left Arm (Holds Glowing Biomechanics Tablet comfortably across chest midline!)
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(0.202, 0.432, 0.0);
  coachTorso.add(leftShoulder);

  const leftDeltoid = new THREE.Mesh(shoulderCapGeo, jacketObsidianMat);
  leftDeltoid.castShadow = true;
  leftShoulder.add(leftDeltoid);

  const leftUpper = new THREE.Mesh(upperArmGeo, jacketObsidianMat);
  leftUpper.position.set(0, -0.132, 0);
  leftUpper.castShadow = true;
  leftShoulder.add(leftUpper);

  const leftBand = new THREE.Mesh(sleeveStripeGeo, jacketCrimsonMat);
  leftBand.rotation.x = Math.PI / 2;
  leftBand.position.set(0, -0.088, 0);
  leftShoulder.add(leftBand);

  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.262, 0);
  leftShoulder.add(leftElbow);

  leftElbow.add(new THREE.Mesh(elbowCapGeo, jacketObsidianMat));

  const leftForearm = new THREE.Mesh(forearmGeo, jacketObsidianMat);
  leftForearm.position.set(0, -0.122, 0);
  leftForearm.castShadow = true;
  leftElbow.add(leftForearm);

  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.scale.set(0.9, 1.05, 0.72);
  leftHand.position.set(0, -0.258, 0.01);
  leftElbow.add(leftHand);

  // Glowing Biomechanics Tablet tucked cleanly in Coach left hand in front of torso
  const tabletGroup = new THREE.Group();
  tabletGroup.position.set(-0.045, -0.275, 0.068);
  tabletGroup.rotation.set(0.42, -0.12, 0.04);
  leftElbow.add(tabletGroup);

  const tabletFrame = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.22, 0.15, 0.014)),
    titaniumHardwareMat,
  );
  tabletFrame.castShadow = true;
  tabletGroup.add(tabletFrame);

  const tabletTex = createCoachTabletTexture(registry);
  const tabletScreenMat = registry.track(
    new THREE.MeshBasicMaterial({ map: tabletTex, color: 0xffffff }),
  );
  const tabletScreen = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.196, 0.128)),
    tabletScreenMat,
  );
  tabletScreen.position.set(0, 0, 0.0085);
  tabletGroup.add(tabletScreen);

  const tabletGlowBezel = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.228, 0.158, 0.008)),
    dynamicAccentEmissiveMat,
  );
  tabletGlowBezel.position.set(0, 0, -0.002);
  tabletGroup.add(tabletGlowBezel);

  // Right Arm (Timing Stopwatch Raise / Coaching Cue Gesture / Console Check)
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(-0.202, 0.432, 0.0);
  coachTorso.add(rightShoulder);

  const rightDeltoid = new THREE.Mesh(shoulderCapGeo, jacketObsidianMat);
  rightDeltoid.castShadow = true;
  rightShoulder.add(rightDeltoid);

  const rightUpper = new THREE.Mesh(upperArmGeo, jacketObsidianMat);
  rightUpper.position.set(0, -0.132, 0);
  rightUpper.castShadow = true;
  rightShoulder.add(rightUpper);

  const rightBand = new THREE.Mesh(sleeveStripeGeo, jacketCrimsonMat);
  rightBand.rotation.x = Math.PI / 2;
  rightBand.position.set(0, -0.088, 0);
  rightShoulder.add(rightBand);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0, -0.262, 0);
  rightShoulder.add(rightElbow);

  rightElbow.add(new THREE.Mesh(elbowCapGeo, jacketObsidianMat));

  const rightForearm = new THREE.Mesh(forearmGeo, jacketObsidianMat);
  rightForearm.position.set(0, -0.122, 0);
  rightForearm.castShadow = true;
  rightElbow.add(rightForearm);

  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.scale.set(0.9, 1.05, 0.72);
  rightHand.position.set(0, -0.258, 0.01);
  rightElbow.add(rightHand);

  // Handheld Coach Digital Split Stopwatch in right hand
  const handStopwatch = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.028, 0.028, 0.015, 16)),
    titaniumHardwareMat,
  );
  handStopwatch.rotation.x = Math.PI / 2;
  handStopwatch.position.set(0, -0.278, 0.036);
  rightElbow.add(handStopwatch);

  const handStopwatchRim = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.026, 0.0055, 6, 16)),
    dynamicAccentEmissiveMat,
  );
  handStopwatchRim.position.set(0, -0.278, 0.044);
  rightElbow.add(handStopwatchRim);

  // ---------------------------------------------------------------------------
  // 2. ILLUMINATED MOTION-CAPTURE TELEMETRY STAND (100% Unobstructed beside Coach!)
  // Placed at (-0.54, 0.0, -1.42) so full monitor + wireframe are 100% visible!
  // ---------------------------------------------------------------------------
  const standGroup = new THREE.Group();
  standGroup.name = 'MotionCaptureTelemetryStand';
  standGroup.position.set(-0.54, 0.0, -1.42);
  standGroup.rotation.y = 0.26;
  rootGroup.add(standGroup);

  const standBase = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.22, 0.26, 0.036, 20)),
    carbonStandMat,
  );
  standBase.position.y = 0.018;
  standBase.receiveShadow = true;
  standGroup.add(standBase);

  const standBaseRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.24, 0.01, 6, 24)),
    dynamicAccentEmissiveMat,
  );
  standBaseRing.rotation.x = Math.PI / 2;
  standBaseRing.position.y = 0.036;
  standGroup.add(standBaseRing);

  const standColumn = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.075, 1.24, 0.088)),
    carbonStandMat,
  );
  standColumn.position.set(0, 0.64, -0.02);
  standColumn.castShadow = true;
  standGroup.add(standColumn);

  const standSpineLed = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.018, 1.12, 0.014)),
    dynamicAccentEmissiveMat,
  );
  standSpineLed.position.set(0, 0.64, 0.028);
  standGroup.add(standSpineLed);

  const standScreenGroup = new THREE.Group();
  standScreenGroup.position.set(0, 1.18, 0.04);
  standScreenGroup.rotation.x = -0.14;
  standGroup.add(standScreenGroup);

  const standBezel = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.62, 0.40, 0.028)),
    titaniumHardwareMat,
  );
  standBezel.castShadow = true;
  standScreenGroup.add(standBezel);

  const standTextures: Record<CoachPhaseId, THREE.CanvasTexture> = {
    warmup_scan: createTelemetryStandTexture(registry, 'warmup_scan'),
    peak_sprint: createTelemetryStandTexture(registry, 'peak_sprint'),
    power_lift: createTelemetryStandTexture(registry, 'power_lift'),
    cool_recovery: createTelemetryStandTexture(registry, 'cool_recovery'),
  };
  let activeStandPhase: CoachPhaseId = 'warmup_scan';

  const standScreenMat = registry.track(
    new THREE.MeshBasicMaterial({ map: standTextures.warmup_scan }),
  );
  const standScreen = new THREE.Mesh(
    registry.track(new THREE.PlaneGeometry(0.575, 0.355)),
    standScreenMat,
  );
  standScreen.position.set(0, 0, 0.016);
  standScreenGroup.add(standScreen);

  const sensorStem = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.016, 0.02, 0.16, 10)),
    titaniumHardwareMat,
  );
  sensorStem.position.set(0, 1.44, -0.01);
  standGroup.add(sensorStem);

  const sensorHead = new THREE.Mesh(
    registry.track(new THREE.BoxGeometry(0.14, 0.08, 0.12)),
    carbonStandMat,
  );
  sensorHead.position.set(0, 1.53, 0.01);
  sensorHead.rotation.set(0.18, 0.35, 0);
  standGroup.add(sensorHead);

  const sensorLensRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.032, 0.007, 6, 16)),
    dynamicAccentEmissiveMat,
  );
  sensorLensRing.position.set(0.022, 1.52, 0.072);
  sensorLensRing.rotation.y = 0.35;
  standGroup.add(sensorLensRing);

  // ---------------------------------------------------------------------------
  // 3. LIVE MOTION-CAPTURE JOINT TRAJECTORY ARCS & OPTICAL TRACKING NODES
  // ---------------------------------------------------------------------------
  const mocapArcsGroup = new THREE.Group();
  mocapArcsGroup.name = 'MocapJointTrajectoryArcs';
  rootGroup.add(mocapArcsGroup);

  const arcMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const arcSecondaryMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const trajectoryCurves: THREE.CatmullRomCurve3[] = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.32, 0.14, -0.46),
      new THREE.Vector3(0.44, 0.56, -0.18),
      new THREE.Vector3(0.42, 0.76, 0.24),
      new THREE.Vector3(0.30, 0.22, 0.52),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.32, 0.14, 0.46),
      new THREE.Vector3(-0.44, 0.56, 0.18),
      new THREE.Vector3(-0.42, 0.76, -0.24),
      new THREE.Vector3(-0.30, 0.22, -0.52),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.46, 0.90, -0.34),
      new THREE.Vector3(0.58, 1.32, 0.04),
      new THREE.Vector3(0.45, 1.56, 0.36),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.46, 0.90, 0.34),
      new THREE.Vector3(-0.58, 1.32, -0.04),
      new THREE.Vector3(-0.45, 1.56, -0.36),
    ]),
  ];

  trajectoryCurves.forEach((curve, idx) => {
    const tubeGeo = registry.track(
      new THREE.TubeGeometry(curve, 26, idx < 2 ? 0.014 : 0.011, 7, false),
    );
    const mesh = new THREE.Mesh(tubeGeo, idx % 2 === 0 ? arcMat : arcSecondaryMat);
    mocapArcsGroup.add(mesh);
  });

  const nodeMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0xa3e635,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const mocapNodes = new THREE.InstancedMesh(
    registry.track(new THREE.SphereGeometry(0.025, 8, 8)),
    nodeMat,
    8,
  );
  mocapArcsGroup.add(mocapNodes);

  // ---------------------------------------------------------------------------
  // 4. CONCENTRIC FLOOR FORCE-PLATE PRESSURE RINGS & CALIBRATION SWEEP
  // ---------------------------------------------------------------------------
  const pressureRingsGroup = new THREE.Group();
  pressureRingsGroup.name = 'ForcePlatePressureRings';
  rootGroup.add(pressureRingsGroup);

  const pressureRingMats: THREE.MeshBasicMaterial[] = [];
  const pressureRingMeshes: THREE.Mesh[] = [];
  const baseRadii = [0.64, 0.96, 1.28];

  baseRadii.forEach((radius, idx) => {
    const rMat = registry.track(
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        transparent: true,
        opacity: 0.52 - idx * 0.1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    const ringGeo = registry.track(
      new THREE.RingGeometry(radius - 0.026, radius + 0.018, 44),
    );
    const ringMesh = new THREE.Mesh(ringGeo, rMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.018 + idx * 0.002;
    pressureRingsGroup.add(ringMesh);
    pressureRingMats.push(rMat);
    pressureRingMeshes.push(ringMesh);
  });

  const sweepRingMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const sweepRingMesh = new THREE.Mesh(
    registry.track(new THREE.RingGeometry(0.96, 1.04, 44)),
    sweepRingMat,
  );
  sweepRingMesh.rotation.x = -Math.PI / 2;
  sweepRingMesh.position.y = 0.024;
  pressureRingsGroup.add(sweepRingMesh);

  // ---------------------------------------------------------------------------
  // 5. CRISP ILLUMINATED FLOOR PACING CHEVRON STRIPS (InstancedMesh, 1 draw call)
  // ---------------------------------------------------------------------------
  const chevronGeo = registry.track(new THREE.ShapeGeometry(makeChevronShape()));
  chevronGeo.rotateX(-Math.PI / 2);
  const chevronMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const chevronCount = 12;
  const pacingChevrons = new THREE.InstancedMesh(chevronGeo, chevronMat, chevronCount);
  pacingChevrons.name = 'FloorPacingChevrons';
  rootGroup.add(pacingChevrons);

  // ---------------------------------------------------------------------------
  // 6. OVERHEAD VO2 / BIOMETRIC HALO RING (y = 2.26m, below Vicon truss 2.54m)
  // ---------------------------------------------------------------------------
  const haloGroup = new THREE.Group();
  haloGroup.name = 'OverheadVo2BiometricHalo';
  haloGroup.position.set(0, 2.26, 0);
  rootGroup.add(haloGroup);

  const haloOuterGroup = new THREE.Group();
  haloGroup.add(haloOuterGroup);

  const haloSegmentGeo = registry.track(
    new THREE.TorusGeometry(1.16, 0.016, 8, 22, Math.PI * 0.38),
  );
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(haloSegmentGeo, dynamicAccentEmissiveMat);
    seg.rotation.x = Math.PI / 2;
    seg.rotation.z = (i * Math.PI) / 2;
    haloOuterGroup.add(seg);
  }

  const haloInnerRingMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const haloInnerRing = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.92, 0.011, 6, 40)),
    haloInnerRingMat,
  );
  haloInnerRing.rotation.x = Math.PI / 2;
  haloGroup.add(haloInnerRing);

  const haloTicks = new THREE.InstancedMesh(
    registry.track(new THREE.BoxGeometry(0.016, 0.055, 0.016)),
    dynamicSecondaryEmissiveMat,
    12,
  );
  const setupDummy = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    setupDummy.position.set(Math.cos(a) * 1.04, -0.02, Math.sin(a) * 1.04);
    setupDummy.rotation.set(0, -a, 0);
    setupDummy.scale.set(1, i % 3 === 0 ? 1.45 : 0.85, 1);
    setupDummy.updateMatrix();
    haloTicks.setMatrixAt(i, setupDummy.matrix);
  }
  haloTicks.instanceMatrix.needsUpdate = true;
  haloOuterGroup.add(haloTicks);

  // ---------------------------------------------------------------------------
  // 7. 3D AUTONOMOUS RECOVERY / BIOMETRIC PACE DRONE
  // ---------------------------------------------------------------------------
  const droneGroup = new THREE.Group();
  droneGroup.name = 'AutonomousRecoveryDrone';
  droneGroup.position.set(0.94, 1.84, -0.32);
  rootGroup.add(droneGroup);

  const droneHull = new THREE.Mesh(
    registry.track(new THREE.SphereGeometry(0.115, 16, 12)),
    titaniumHardwareMat,
  );
  droneHull.scale.set(1.25, 0.56, 1.08);
  droneHull.castShadow = true;
  droneGroup.add(droneHull);

  const droneBand = new THREE.Mesh(
    registry.track(new THREE.TorusGeometry(0.132, 0.011, 6, 20)),
    dynamicAccentEmissiveMat,
  );
  droneBand.rotation.x = Math.PI / 2;
  droneGroup.add(droneBand);

  const droneEye = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.028, 0.032, 0.036, 14)),
    carbonStandMat,
  );
  droneEye.rotation.z = Math.PI / 2;
  droneEye.position.set(-0.132, -0.005, 0.02);
  droneGroup.add(droneEye);

  const droneLensGlow = new THREE.Mesh(
    registry.track(new THREE.CircleGeometry(0.022, 12)),
    dynamicSecondaryEmissiveMat,
  );
  droneLensGlow.rotation.y = -Math.PI / 2;
  droneLensGlow.position.set(-0.152, -0.005, 0.02);
  droneGroup.add(droneLensGlow);

  const cryoPod = new THREE.Mesh(
    registry.track(new THREE.CylinderGeometry(0.034, 0.030, 0.095, 12)),
    dynamicSecondaryEmissiveMat,
  );
  cryoPod.position.set(0, -0.095, 0);
  droneGroup.add(cryoPod);

  const droneRotors: THREE.Group[] = [];
  const ductGeo = registry.track(new THREE.TorusGeometry(0.072, 0.011, 6, 18));
  const bladeGeo = registry.track(new THREE.BoxGeometry(0.12, 0.006, 0.018));
  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(
      registry.track(new THREE.BoxGeometry(0.09, 0.018, 0.022)),
      carbonStandMat,
    );
    strut.position.set(sx * 0.145, 0.02, 0);
    droneGroup.add(strut);

    const duct = new THREE.Mesh(ductGeo, carbonStandMat);
    duct.rotation.x = Math.PI / 2;
    duct.position.set(sx * 0.21, 0.025, 0);
    droneGroup.add(duct);

    const ductGlow = new THREE.Mesh(
      registry.track(new THREE.TorusGeometry(0.073, 0.005, 5, 16)),
      dynamicAccentEmissiveMat,
    );
    ductGlow.rotation.x = Math.PI / 2;
    ductGlow.position.set(sx * 0.21, 0.034, 0);
    droneGroup.add(ductGlow);

    const rotorSpin = new THREE.Group();
    rotorSpin.position.set(sx * 0.21, 0.028, 0);
    const blade1 = new THREE.Mesh(bladeGeo, titaniumHardwareMat);
    const blade2 = new THREE.Mesh(bladeGeo, titaniumHardwareMat);
    blade2.rotation.y = Math.PI / 2;
    rotorSpin.add(blade1, blade2);
    droneGroup.add(rotorSpin);
    droneRotors.push(rotorSpin);
  }

  const scanConeMat = registry.track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.08,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const scanCone = new THREE.Mesh(
    registry.track(new THREE.ConeGeometry(0.14, 0.36, 16, 1, true)),
    scanConeMat,
  );
  scanCone.position.set(0, -0.31, 0);
  droneGroup.add(scanCone);

  // ---------------------------------------------------------------------------
  // Pre-allocated Zero-GC Animation Scratch Buffers
  // ---------------------------------------------------------------------------
  const tmpMatrix = new THREE.Matrix4();
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();
  const tmpScale = new THREE.Vector3(1, 1, 1);
  const tmpAccentColor = new THREE.Color('#10b981');
  const tmpSecondaryColor = new THREE.Color('#34d399');

  let curHeadYaw = 0.34;
  let curHeadPitch = 0.08;
  let curTorsoLean = 0.04;
  let curTorsoTwist = 0.0;
  let curLeftArmPitch = 0.94;
  let curLeftElbowFlex = 1.08;
  let curRightArmPitch = 0.72;
  let curRightElbowFlex = 1.18;
  let curRightArmRoll = -0.24;
  let chevronTravel = 0;
  let haloAngle = 0;
  let dronePhase = 0.35;

  const updateFrame: LivingPerformanceActorsHandles['updateFrame'] = ({
    dt,
    elapsedSec,
    choreography,
    athleteIntensityNorm,
    peakGrfBw,
    dark,
  }) => {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    const lerpAlpha = 1 - Math.exp(-6.5 * safeDt);

    tmpAccentColor.set(choreography.accentHex);
    tmpSecondaryColor.set(choreography.secondaryHex);

    dynamicAccentEmissiveMat.color.lerp(tmpAccentColor, lerpAlpha);
    dynamicAccentEmissiveMat.emissive.lerp(tmpAccentColor, lerpAlpha);
    dynamicAccentEmissiveMat.emissiveIntensity =
      (dark ? 1.35 : 0.95) * choreography.consolePulseIntensity;

    dynamicSecondaryEmissiveMat.color.lerp(tmpSecondaryColor, lerpAlpha);
    dynamicSecondaryEmissiveMat.emissive.lerp(tmpSecondaryColor, lerpAlpha);
    dynamicSecondaryEmissiveMat.emissiveIntensity = dark ? 1.25 : 0.9;

    if (activeStandPhase !== choreography.phaseId) {
      activeStandPhase = choreography.phaseId;
      standScreenMat.map = standTextures[activeStandPhase];
      standScreenMat.needsUpdate = true;
    }

    curHeadYaw += (choreography.headYaw - curHeadYaw) * lerpAlpha;
    curHeadPitch += (choreography.headPitch - curHeadPitch) * lerpAlpha;
    curTorsoLean += (choreography.torsoLean - curTorsoLean) * lerpAlpha;
    curTorsoTwist += (choreography.torsoTwist - curTorsoTwist) * lerpAlpha;
    curLeftArmPitch += (choreography.leftArmPitch - curLeftArmPitch) * lerpAlpha;
    curLeftElbowFlex += (choreography.leftElbowFlex - curLeftElbowFlex) * lerpAlpha;
    curRightArmPitch += (choreography.rightArmPitch - curRightArmPitch) * lerpAlpha;
    curRightElbowFlex += (choreography.rightElbowFlex - curRightElbowFlex) * lerpAlpha;
    curRightArmRoll += (choreography.rightArmRoll - curRightArmRoll) * lerpAlpha;

    coachTorso.rotation.set(curTorsoLean, curTorsoTwist, 0);
    coachTorso.scale.set(1, choreography.breathScale, choreography.breathScale);
    coachHead.rotation.set(curHeadPitch, curHeadYaw, 0);

    // Keep Coach left forearm held comfortably across front chest (100% clear of Telemetry Stand!)
    leftShoulder.rotation.set(-curLeftArmPitch * 0.72, -0.18, 0.05);
    leftElbow.rotation.set(-curLeftElbowFlex, 0.36, 0.08);

    rightShoulder.rotation.set(-curRightArmPitch, -0.12, curRightArmRoll * 0.75);
    rightElbow.rotation.set(-curRightElbowFlex, 0.14, 0);

    tabletScreenMat.color.setScalar(
      Math.min(1.25, 0.85 + choreography.tabletGlowIntensity * 0.22),
    );

    arcMat.color.copy(dynamicAccentEmissiveMat.color);
    arcSecondaryMat.color.copy(dynamicSecondaryEmissiveMat.color);
    const arcOpBase = dark ? 0.50 : 0.38;
    arcMat.opacity = Math.min(0.92, arcOpBase * choreography.arcIntensity);
    arcSecondaryMat.opacity = Math.min(0.84, (arcOpBase - 0.06) * choreography.arcIntensity);

    const arcBreath = 0.96 + 0.08 * Math.sin(elapsedSec * 2.6) * choreography.arcIntensity;
    mocapArcsGroup.scale.set(arcBreath, 1.0, arcBreath);
    mocapArcsGroup.rotation.y = Math.sin(elapsedSec * 0.55) * 0.12;

    nodeMat.color.copy(dynamicSecondaryEmissiveMat.color);
    const nodeSpeed = 0.38 + choreography.pacingSpeed * 0.24;
    for (let i = 0; i < 8; i++) {
      const curveIdx = i % 4;
      const offset = i >= 4 ? 0.5 : 0.0;
      const u = ((elapsedSec * nodeSpeed + offset + curveIdx * 0.17) % 1 + 1) % 1;
      trajectoryCurves[curveIdx].getPointAt(u, tmpPos);
      const pulseScale = 0.85 + 0.45 * Math.sin(elapsedSec * 5.0 + i);
      tmpScale.setScalar(pulseScale);
      tmpMatrix.compose(tmpPos, tmpQuat.identity(), tmpScale);
      mocapNodes.setMatrixAt(i, tmpMatrix);
    }
    mocapNodes.instanceMatrix.needsUpdate = true;

    const grfBoost = Math.max(0, (peakGrfBw - 2.0) * 0.14);
    for (let i = 0; i < pressureRingMeshes.length; i++) {
      const ring = pressureRingMeshes[i];
      const mat = pressureRingMats[i];
      const wave = 0.5 + 0.5 * Math.sin(elapsedSec * choreography.spec.ringPulseRate * 2.2 - i * 1.1);
      const ringScale =
        (0.94 + wave * 0.12 + grfBoost * 0.25) *
        (1 + (choreography.ringExpandScale - 1) * (0.45 + i * 0.22));
      ring.scale.set(ringScale, ringScale, 1);
      mat.color.copy(i % 2 === 0 ? dynamicAccentEmissiveMat.color : dynamicSecondaryEmissiveMat.color);
      mat.opacity = Math.min(
        0.78,
        (dark ? 0.34 : 0.28) + wave * 0.26 * choreography.arcIntensity,
      );
    }

    if (choreography.spec.scanSweepActive) {
      sweepRingMesh.visible = true;
      const sweepScale = 0.32 + choreography.scanSweepPhase * 1.24;
      sweepRingMesh.scale.set(sweepScale, sweepScale, 1);
      sweepRingMat.color.copy(dynamicAccentEmissiveMat.color);
      sweepRingMat.opacity = (1 - choreography.scanSweepPhase) * (dark ? 0.62 : 0.46);
    } else {
      sweepRingMesh.visible = false;
    }

    chevronTravel = (chevronTravel + safeDt * choreography.pacingSpeed * 0.65) % 1;
    chevronMat.color.copy(dynamicAccentEmissiveMat.color);
    chevronMat.opacity = Math.min(0.95, 0.52 + choreography.arcIntensity * 0.32);

    const perSide = chevronCount / 2;
    for (let i = 0; i < chevronCount; i++) {
      const isLeft = i % 2 === 0;
      const rank = Math.floor(i / 2);
      const frac = (rank / perSide + chevronTravel) % 1;
      const zPos = -1.04 + frac * 2.08;
      const xPos = isLeft ? -0.62 : 0.62;
      const edgeFade = Math.sin(frac * Math.PI);
      tmpPos.set(xPos, 0.020, zPos);
      tmpEuler.set(0, 0, 0);
      tmpQuat.setFromEuler(tmpEuler);
      const s = 0.72 + edgeFade * 0.45;
      tmpScale.set(s, 1, s);
      tmpMatrix.compose(tmpPos, tmpQuat, tmpScale);
      pacingChevrons.setMatrixAt(i, tmpMatrix);
    }
    pacingChevrons.instanceMatrix.needsUpdate = true;

    haloAngle += safeDt * choreography.haloSpinSpeed;
    haloOuterGroup.rotation.y = haloAngle;
    haloInnerRing.rotation.z = -haloAngle * 0.7;
    const vo2Pulse = 1 + Math.sin(elapsedSec * (2.2 + athleteIntensityNorm * 2.4)) * 0.04;
    haloInnerRing.scale.set(vo2Pulse, vo2Pulse, 1);
    haloInnerRingMat.color.copy(dynamicSecondaryEmissiveMat.color);
    haloInnerRingMat.opacity = dark ? 0.62 : 0.46;

    dronePhase += safeDt * choreography.droneOrbitSpeed;
    const dx = 0.96 + Math.cos(dronePhase) * 0.20;
    const dz = -0.32 + Math.sin(dronePhase) * 0.22;
    droneGroup.position.set(dx, choreography.droneAltitude, dz);
    droneGroup.rotation.set(
      Math.cos(dronePhase) * 0.08,
      Math.atan2(-dz, -dx) * 0.35 + 0.15,
      Math.sin(dronePhase) * 0.08,
    );
    droneRotors[0].rotation.y += safeDt * 18;
    droneRotors[1].rotation.y -= safeDt * 18;
    scanConeMat.color.copy(dynamicAccentEmissiveMat.color);
    scanConeMat.opacity =
      (choreography.spec.scanSweepActive ? 0.11 : 0.065) *
      (0.75 + 0.25 * Math.sin(elapsedSec * 4.0));
  };

  return {
    rootGroup,
    updateFrame,
  };
}
