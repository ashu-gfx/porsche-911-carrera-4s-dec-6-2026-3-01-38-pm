import * as THREE from 'three';
import {
  createBrakeRotorTexture,
  createCenterCapTexture,
  createLicensePlateTexture,
} from '../utils/textures';
import { BodyVariantId } from '../data/carModels';

export interface Porsche911Rig {
  root: THREE.Group;
  carBodyGroup: THREE.Group;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  glassMaterial: THREE.MeshPhysicalMaterial;
  targaBarMaterial: THREE.MeshPhysicalMaterial;
  roofMesh: THREE.Mesh;
  greenhouseGlassMesh: THREE.Mesh;
  targaBarGroup: THREE.Group;
  rearSpoilerGroup: THREE.Group;
  wheels: THREE.Group[];
  headlightGlowMat: THREE.MeshStandardMaterial;
  taillightGlowMat: THREE.MeshStandardMaterial;
  setBodyVariantWeights: (coupe: number, cabrio: number, targa: number) => void;
  setVariantImmediate: (variant: BodyVariantId) => void;
  setSpoilerDeploy: (amount: number) => void;
  setHeadlightsIntensity: (intensity: number) => void;
  setWheelSpin: (deltaRadians: number) => void;
  dispose: () => void;
}

// Smooth cubic hermite interpolation helper
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Evaluate longitudinal Porsche 911 envelope curves for z in [-2.24, +2.24]
// +Z = Front, -Z = Rear, +Y = Up
function evalBodyProfile(z: number) {
  const t = (z + 2.24) / 4.48; // 0 = rear (-2.24), 1 = front (+2.24)

  // Half-width along length: wide rear 4S haunches (~0.945m), waist (~0.83m), front fenders (~0.865m), tapered nose
  let halfW = 0.84;
  if (z > 1.23) {
    // Front overhang taper
    const f = smoothstep(1.23, 2.24, z);
    halfW = THREE.MathUtils.lerp(0.865, 0.56, Math.pow(f, 1.55));
  } else if (z > 0.3) {
    // Front fender to door waist
    const f = smoothstep(0.3, 1.23, z);
    halfW = THREE.MathUtils.lerp(0.825, 0.865, f);
  } else if (z > -1.22) {
    // Door waist flare into iconic Carrera 4S wide rear haunches
    const f = smoothstep(0.3, -1.22, z);
    halfW = THREE.MathUtils.lerp(0.825, 0.945, Math.pow(f, 0.85));
  } else {
    // Rear overhang taper
    const f = smoothstep(-1.22, -2.24, z);
    halfW = THREE.MathUtils.lerp(0.945, 0.74, Math.pow(f, 1.45));
  }

  // Shoulder / fender height along length
  let yShoulder = 0.74;
  if (z > 1.25) {
    const f = smoothstep(1.25, 2.24, z);
    yShoulder = THREE.MathUtils.lerp(0.75, 0.42, Math.pow(f, 1.35));
  } else if (z > 0.25) {
    const f = smoothstep(0.25, 1.25, z);
    yShoulder = THREE.MathUtils.lerp(0.72, 0.75, f);
  } else if (z > -1.2) {
    const f = smoothstep(0.25, -1.2, z);
    yShoulder = THREE.MathUtils.lerp(0.72, 0.87, Math.pow(f, 0.9));
  } else {
    const f = smoothstep(-1.2, -2.24, z);
    yShoulder = THREE.MathUtils.lerp(0.87, 0.76, Math.pow(f, 1.1));
  }

  // Rocker / sill bottom height
  let yBottom = 0.145;
  if (z > 1.75) {
    yBottom = THREE.MathUtils.lerp(0.145, 0.19, smoothstep(1.75, 2.24, z));
  } else if (z < -1.65) {
    yBottom = THREE.MathUtils.lerp(0.145, 0.24, smoothstep(-1.65, -2.24, z));
  }

  // Wheel arch cutouts so tires sit cleanly inside muscular fender lips
  const frontWheelDist = Math.abs(z - 1.23);
  const rearWheelDist = Math.abs(z + 1.22);
  let archLift = 0;
  let archPinch = 0;

  if (frontWheelDist < 0.39) {
    const u = frontWheelDist / 0.39;
    const arch = Math.sqrt(Math.max(0, 1 - u * u));
    archLift = Math.max(archLift, arch * 0.41);
    archPinch = Math.max(archPinch, arch * 0.16);
  }
  if (rearWheelDist < 0.41) {
    const u = rearWheelDist / 0.41;
    const arch = Math.sqrt(Math.max(0, 1 - u * u));
    archLift = Math.max(archLift, arch * 0.43);
    archPinch = Math.max(archPinch, arch * 0.19);
  }

  return { t, halfW, yShoulder, yBottom, archLift, archPinch };
}

function createLoftedBodyGeometry(): THREE.BufferGeometry {
  const nz = 60;
  const nu = 32; // Transverse cross section from right sill -> over top -> left sill
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= nz; iz++) {
    const z = THREE.MathUtils.lerp(-2.24, 2.24, iz / nz);
    const { halfW, yShoulder, yBottom, archLift, archPinch } = evalBodyProfile(z);

    // Front hood center valley vs raised frog-eye fender cannons
    const hoodZone = smoothstep(0.75, 1.35, z) * (1 - smoothstep(2.05, 2.24, z));
    // Rear engine decklid inset between wide haunches
    const rearDeckZone = smoothstep(-0.85, -1.35, z) * (1 - smoothstep(-2.05, -2.24, z));

    for (let iu = 0; iu <= nu; iu++) {
      // u goes from -1 (right bottom sill) to 0 (center top) to +1 (left bottom sill)
      const s = (iu / nu) * 2 - 1;
      const absS = Math.abs(s);
      const signS = s < 0 ? -1 : 1;

      let x = 0;
      let y = 0;

      if (absS > 0.72) {
        // Lower side skirt & wheel-arch lip zone (0.72 .. 1.0)
        const k = (absS - 0.72) / 0.28; // 0 = upper fender bulge, 1 = bottom sill
        const sillBaseY = yBottom + archLift * (0.25 + 0.75 * k);
        const bulge = Math.sin(k * Math.PI) * 0.032;
        x = signS * (halfW * (1 - 0.11 * k) + bulge - archPinch * Math.pow(k, 1.2));
        y = THREE.MathUtils.lerp(yShoulder * 0.86, sillBaseY, Math.pow(k, 0.92));
      } else if (absS > 0.42) {
        // Upper fender shoulder & haunch curve (0.42 .. 0.72)
        const k = (absS - 0.42) / 0.3; // 0 = inner deck/hood edge, 1 = outer shoulder
        const outerX = halfW * 0.96;
        const innerX = halfW * 0.62;
        x = signS * THREE.MathUtils.lerp(innerX, outerX, k);

        // Raised fender cannon ridge on front, muscular haunch arch on rear
        const fenderRidge = hoodZone * 0.055 * Math.sin(k * Math.PI * 0.9);
        const haunchRidge = rearDeckZone * 0.045 * Math.sin(k * Math.PI * 0.9);
        const shoulderDrop = Math.pow(k, 1.8) * 0.14 * yShoulder;
        y = yShoulder + fenderRidge + haunchRidge - shoulderDrop;
      } else {
        // Central hood / cabin beltline / rear decklid surface (0 .. 0.42)
        const k = absS / 0.42; // 0 = centerline, 1 = inner fender edge
        x = signS * halfW * 0.62 * k;

        // Subtle crown along center + Porsche hood valley dip
        const hoodDip = hoodZone * 0.068 * (1 - k * k);
        const rearDeckRecess = rearDeckZone * 0.03 * (1 - k * k);
        const crown = 0.025 * (1 - k * k);

        // Cabin opening recess for cockpit (z between -0.85 and +0.85)
        const cabinMask =
          smoothstep(0.92, 0.65, z) * smoothstep(-0.98, -0.68, z);
        const cabinDrop = cabinMask * 0.18 * (1 - Math.pow(k, 3));

        y = yShoulder + crown - hoodDip - rearDeckRecess - cabinDrop;
      }

      // Nose bumper curvature rounding at very front & rear tips
      if (z > 2.08) {
        const noseT = smoothstep(2.08, 2.24, z);
        x *= 1 - 0.12 * noseT * absS;
      }
      if (z < -2.08) {
        const tailT = smoothstep(-2.08, -2.24, z);
        x *= 1 - 0.06 * tailT * absS;
      }

      positions.push(x, y, z);
      uvs.push(iu / nu, iz / nz);
    }
  }

  for (let iz = 0; iz < nz; iz++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iz * (nu + 1) + iu;
      const b = a + 1;
      const c = (iz + 1) * (nu + 1) + iu;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeTangents();
  return geo;
}

// Create Roof & Pillars Shell with true 3D Morph Targets:
// Base = Coupe Flyline roof
// Morph 0 = Cabriolet (roof folded into rear tonneau deck)
// Morph 1 = Targa (front roof panel retracted, rear wrap-around section intact)
function createMorphableRoofGeometry(): THREE.BufferGeometry {
  const nz = 32;
  const nu = 22;
  const basePos: number[] = [];
  const cabrioPos: number[] = [];
  const targaPos: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= nz; iz++) {
    const z = THREE.MathUtils.lerp(-1.62, 0.34, iz / nz);

    // Base Coupe Flyline curve
    let baseY = 1.25;
    let baseHalfW = 0.54;

    if (z > 0.08) {
      // Front header meeting windshield
      const f = smoothstep(0.08, 0.34, z);
      baseY = THREE.MathUtils.lerp(1.275, 1.215, f);
      baseHalfW = THREE.MathUtils.lerp(0.55, 0.56, f);
    } else {
      // Iconic sweeping Porsche Flyline to rear decklid
      const f = smoothstep(0.08, -1.62, z);
      baseY = THREE.MathUtils.lerp(1.275, 0.855, Math.pow(f, 1.22));
      baseHalfW = THREE.MathUtils.lerp(0.55, 0.59, f);
    }

    for (let iu = 0; iu <= nu; iu++) {
      const s = (iu / nu) * 2 - 1; // -1 .. +1
      const absS = Math.abs(s);

      // Crowned roof arch cross section
      const crown = 0.038 * (1 - absS * absS);
      const edgeRoll = Math.pow(absS, 2.6) * 0.055;
      const xBase = s * baseHalfW;
      const yBase = baseY + crown - edgeRoll;

      basePos.push(xBase, yBase, z);
      uvs.push(iu / nu, iz / nz);

      // --- Morph Target 0: Cabriolet ---
      // Retract roof down into rear tonneau behind seats (z < -0.55 forms sleek twin humps)
      let xCab = xBase * 0.92;
      let yCab = 0.72;
      let zCab = z;
      if (z > -0.5) {
        // Tuck front roof vertices smoothly backward & downward into tonneau storage
        const fold = smoothstep(-0.5, 0.34, z);
        zCab = THREE.MathUtils.lerp(z, -0.78, fold);
        yCab = THREE.MathUtils.lerp(0.84, 0.77, fold);
        xCab *= 0.88;
      } else {
        // Twin subtle speedster humps over rear tonneau
        const hump = Math.exp(-Math.pow((absS - 0.45) / 0.25, 2)) * 0.045;
        const tailDrop = smoothstep(-0.5, -1.62, z);
        yCab = THREE.MathUtils.lerp(0.845, 0.855, tailDrop) + hump * (1 - tailDrop);
      }
      cabrioPos.push(xCab, yCab, zCab);

      // --- Morph Target 1: Targa ---
      // Front removable Targa roof section (z > -0.3) slides/folds back cleanly;
      // Rear section behind Targa hoop stays in classic 911 Targa dome posture
      let xTarga = xBase;
      let yTarga = yBase;
      let zTarga = z;
      if (z > -0.32) {
        const fold = smoothstep(-0.32, 0.34, z);
        zTarga = THREE.MathUtils.lerp(z, -0.45, fold * 0.92);
        yTarga = THREE.MathUtils.lerp(yBase, 0.82, Math.pow(fold, 0.65));
        xTarga *= THREE.MathUtils.lerp(1, 0.85, fold);
      }
      targaPos.push(xTarga, yTarga, zTarga);
    }
  }

  for (let iz = 0; iz < nz; iz++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iz * (nu + 1) + iu;
      const b = a + 1;
      const c = (iz + 1) * (nu + 1) + iu;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(basePos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.morphAttributes.position = [
    new THREE.Float32BufferAttribute(cabrioPos, 3),
    new THREE.Float32BufferAttribute(targaPos, 3),
  ];
  geo.computeVertexNormals();
  return geo;
}

// Create Greenhouse Side & Rear Glass with Morph Targets matching Roof
function createMorphableGlassGeometry(): THREE.BufferGeometry {
  const nz = 32;
  const nu = 22;
  const basePos: number[] = [];
  const cabrioPos: number[] = [];
  const targaPos: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= nz; iz++) {
    const z = THREE.MathUtils.lerp(-1.55, 0.88, iz / nz);

    let yTop = 1.24;
    let halfTop = 0.54;
    let halfBot = 0.72;
    let yBot = 0.76;

    if (z > 0.28) {
      // Raked Porsche windshield
      const f = smoothstep(0.28, 0.88, z);
      yTop = THREE.MathUtils.lerp(1.22, 0.75, Math.pow(f, 0.92));
      halfTop = THREE.MathUtils.lerp(0.55, 0.68, f);
      halfBot = THREE.MathUtils.lerp(0.71, 0.71, f);
      yBot = 0.73;
    } else {
      // Side window & rear fastback glass
      const f = smoothstep(0.28, -1.55, z);
      yTop = THREE.MathUtils.lerp(1.24, 0.85, Math.pow(f, 1.18));
      halfTop = THREE.MathUtils.lerp(0.54, 0.58, f);
      halfBot = THREE.MathUtils.lerp(0.72, 0.74, f);
      yBot = THREE.MathUtils.lerp(0.74, 0.83, f);
    }

    for (let iu = 0; iu <= nu; iu++) {
      const s = (iu / nu) * 2 - 1;
      const absS = Math.abs(s);
      const signS = s < 0 ? -1 : 1;

      let x = 0;
      let y = 0;
      if (absS < 0.55) {
        const k = absS / 0.55;
        x = s * (halfTop / 0.55);
        y = yTop + 0.025 * (1 - k * k);
      } else {
        const k = (absS - 0.55) / 0.45;
        x = signS * THREE.MathUtils.lerp(halfTop, halfBot, k);
        y = THREE.MathUtils.lerp(yTop, yBot, k);
      }

      basePos.push(x, y, z);
      uvs.push(iu / nu, iz / nz);

      // Cabriolet: windshield stays crisp, side/rear glass lowers into doors/tonneau
      let yCab = y;
      let xCab = x;
      if (z < 0.26) {
        const fold = smoothstep(0.26, 0.05, z);
        yCab = THREE.MathUtils.lerp(y, yBot - 0.01, fold);
        xCab = x * THREE.MathUtils.lerp(1, 0.96, fold);
      }
      cabrioPos.push(xCab, yCab, z);

      // Targa: windshield + wrap-around rear glass dome stay up; side door glass drops slightly
      let yTarga = y;
      if (z < 0.25 && z > -0.35) {
        const openMask =
          smoothstep(0.25, 0.08, z) * smoothstep(-0.35, -0.2, z);
        yTarga = THREE.MathUtils.lerp(y, yBot + 0.01, openMask * 0.95);
      }
      targaPos.push(x, yTarga, z);
    }
  }

  for (let iz = 0; iz < nz; iz++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iz * (nu + 1) + iu;
      const b = a + 1;
      const c = (iz + 1) * (nu + 1) + iu;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(basePos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.morphAttributes.position = [
    new THREE.Float32BufferAttribute(cabrioPos, 3),
    new THREE.Float32BufferAttribute(targaPos, 3),
  ];
  geo.computeVertexNormals();
  return geo;
}

function createCarreraSWheel(
  radius: number,
  width: number,
  isLeft: boolean,
  rotorTex: THREE.CanvasTexture,
  capTex: THREE.CanvasTexture
): THREE.Group {
  const wheelGroup = new THREE.Group();
  const sign = isLeft ? 1 : -1;

  // Rubber Tire
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c20,
    roughness: 0.84,
    metalness: 0.05,
  });

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 40, 1, false);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  wheelGroup.add(tireMesh);

  // Rounded tire shoulder torus on outer & inner edges
  const shoulderGeo = new THREE.TorusGeometry(radius - 0.025, 0.028, 12, 40);
  shoulderGeo.rotateY(Math.PI / 2);
  const outerShoulder = new THREE.Mesh(shoulderGeo, tireMat);
  outerShoulder.position.x = sign * (width * 0.45);
  wheelGroup.add(outerShoulder);

  // Alloy Rim Barrel & Lip (5-Twin-Spoke Carrera S Wheel)
  const rimRadius = radius * 0.74;
  const alloyMat = new THREE.MeshPhysicalMaterial({
    color: 0xd9dde3,
    metalness: 0.92,
    roughness: 0.16,
    clearcoat: 0.6,
  });
  const darkAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    metalness: 0.72,
    roughness: 0.34,
  });

  const innerBarrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width * 0.82, 36, 1, true);
  innerBarrelGeo.rotateZ(Math.PI / 2);
  const innerBarrel = new THREE.Mesh(innerBarrelGeo, darkAlloyMat);
  wheelGroup.add(innerBarrel);

  const rimLipGeo = new THREE.TorusGeometry(rimRadius, 0.016, 12, 40);
  rimLipGeo.rotateY(Math.PI / 2);
  const rimLip = new THREE.Mesh(rimLipGeo, alloyMat);
  rimLip.position.x = sign * (width * 0.46);
  wheelGroup.add(rimLip);

  // 5 Twin Spokes (10 sleek angled spokes)
  const spokeGeo = new THREE.BoxGeometry(0.022, rimRadius * 0.88, 0.019);
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    for (const offset of [-0.11, 0.11]) {
      const a = baseAngle + offset;
      const spoke = new THREE.Mesh(spokeGeo, alloyMat);
      const rMid = rimRadius * 0.52;
      spoke.position.set(
        sign * (width * 0.41),
        Math.cos(a) * rMid,
        Math.sin(a) * rMid
      );
      spoke.rotation.x = -a + offset * 0.45;
      wheelGroup.add(spoke);
    }
  }

  // Center Hub & Porsche Crest Cap
  const hubGeo = new THREE.CylinderGeometry(0.056, 0.062, 0.036, 24);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, alloyMat);
  hub.position.x = sign * (width * 0.43);
  wheelGroup.add(hub);

  const capGeo = new THREE.CircleGeometry(0.042, 24);
  capGeo.rotateY(isLeft ? Math.PI / 2 : -Math.PI / 2);
  const capMat = new THREE.MeshStandardMaterial({
    map: capTex,
    roughness: 0.25,
    metalness: 0.6,
  });
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.x = sign * (width * 0.43 + 0.02);
  wheelGroup.add(cap);

  // Cross-Drilled Brake Rotor
  const rotorRadius = rimRadius * 0.78;
  const rotorGeo = new THREE.CylinderGeometry(rotorRadius, rotorRadius, 0.022, 32);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotorMat = new THREE.MeshPhysicalMaterial({
    map: rotorTex,
    metalness: 0.88,
    roughness: 0.28,
    anisotropy: 0.7,
  });
  const rotor = new THREE.Mesh(rotorGeo, rotorMat);
  rotor.position.x = sign * (width * 0.16);
  wheelGroup.add(rotor);

  // Iconic Yellow Porsche PCCB Brake Caliper (stays stationary vs wheel spin? We mount caliper to non-spinning carrier or keep inside wheel group; let's attach caliper to carrier!)
  return wheelGroup;
}

export function createPorsche911(
  isSoftwareGl: boolean,
  maxAnisotropy: number
): Porsche911Rig {
  const root = new THREE.Group();
  const carBodyGroup = new THREE.Group();
  root.add(carBodyGroup);

  const plateTex = createLicensePlateTexture('M UG 0104', maxAnisotropy);
  const rotorTex = createBrakeRotorTexture(maxAnisotropy);
  const capTex = createCenterCapTexture(maxAnisotropy);

  // --- Shared PBR Materials ---
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#C4C8CE'), // GT Silver Metallic
    metalness: 0.78,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.25,
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#13171D'),
    metalness: 0.12,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: isSoftwareGl ? 0.52 : 0.44,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const trimBlackMat = new THREE.MeshStandardMaterial({
    color: 0x15171b,
    metalness: 0.35,
    roughness: 0.32,
  });

  const matteDarkMat = new THREE.MeshStandardMaterial({
    color: 0x101114,
    metalness: 0.1,
    roughness: 0.85,
  });

  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6e9ee,
    metalness: 0.96,
    roughness: 0.1,
  });

  const targaBarMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xd7dce2,
    metalness: 0.9,
    roughness: 0.2,
    anisotropy: 0.8,
    transparent: true,
    opacity: 0,
  });

  const headlightGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf8fafc,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });

  const taillightGlowMat = new THREE.MeshStandardMaterial({
    color: 0xc8102e,
    emissive: 0xe11d48,
    emissiveIntensity: 1.35,
    roughness: 0.18,
  });

  // 1. Sculpted Main Body Shell
  const bodyGeo = createLoftedBodyGeometry();
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterial);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  carBodyGroup.add(bodyMesh);

  // Undertray chassis floor
  const undertrayGeo = new THREE.BoxGeometry(1.48, 0.04, 4.1);
  const undertray = new THREE.Mesh(undertrayGeo, matteDarkMat);
  undertray.position.set(0, 0.145, 0);
  carBodyGroup.add(undertray);

  // 2. Morphable Roof & Greenhouse Glass
  const roofGeo = createMorphableRoofGeometry();
  const roofMesh = new THREE.Mesh(roofGeo, bodyMaterial);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  carBodyGroup.add(roofMesh);

  const glassGeo = createMorphableGlassGeometry();
  const greenhouseGlassMesh = new THREE.Mesh(glassGeo, glassMaterial);
  greenhouseGlassMesh.renderOrder = 4;
  carBodyGroup.add(greenhouseGlassMesh);

  // Windshield A-Pillar & Header Frame (always present in Coupe, Cabrio & Targa)
  const aPillarGeo = new THREE.CylinderGeometry(0.022, 0.026, 0.78, 12);
  for (const sign of [-1, 1]) {
    const pillar = new THREE.Mesh(aPillarGeo, trimBlackMat);
    pillar.position.set(sign * 0.61, 0.99, 0.56);
    pillar.rotation.x = Math.PI * 0.31;
    pillar.rotation.z = sign * 0.18;
    carBodyGroup.add(pillar);
  }
  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.036, 0.08), trimBlackMat);
  headerBar.position.set(0, 1.22, 0.32);
  carBodyGroup.add(headerBar);

  // 3. Iconic Brushed Aluminum Targa Roll Hoop Group
  const targaBarGroup = new THREE.Group();
  const hoopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.74, 0.76, -0.34),
    new THREE.Vector3(-0.67, 1.07, -0.33),
    new THREE.Vector3(-0.48, 1.22, -0.32),
    new THREE.Vector3(0, 1.255, -0.32),
    new THREE.Vector3(0.48, 1.22, -0.32),
    new THREE.Vector3(0.67, 1.07, -0.33),
    new THREE.Vector3(0.74, 0.76, -0.34),
  ]);
  const hoopGeo = new THREE.TubeGeometry(hoopCurve, 32, 0.055, 14, false);
  hoopGeo.scale(1, 0.85, 1.85); // Wide classic Targa B-pillar profile
  const hoopMesh = new THREE.Mesh(hoopGeo, targaBarMaterial);
  hoopMesh.position.z = 0.27;
  targaBarGroup.add(hoopMesh);
  targaBarGroup.visible = false;
  carBodyGroup.add(targaBarGroup);

  // 4. Detailed Interior Cabin (Visible in Cabriolet & Targa)
  const cabinGroup = new THREE.Group();
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.62,
    metalness: 0.08,
  });
  // Cabin tub floor + center console
  const consoleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 1.4), leatherMat);
  consoleMesh.position.set(0, 0.42, 0.05);
  cabinGroup.add(consoleMesh);

  // Dashboard binnacle
  const dashMesh = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.24, 0.38), leatherMat);
  dashMesh.position.set(0, 0.68, 0.58);
  cabinGroup.add(dashMesh);

  // Sport Steering Wheel (left-hand drive: +X is left side when facing +Z)
  const steeringWheel = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.018, 10, 24),
    leatherMat
  );
  steeringWheel.position.set(0.34, 0.73, 0.36);
  steeringWheel.rotation.x = -0.35;
  cabinGroup.add(steeringWheel);

  // Twin Sport Bucket Seats with Headrests
  for (const sign of [-1, 1]) {
    const seatGroup = new THREE.Group();
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.48), leatherMat);
    cushion.position.set(0, 0.34, 0);
    seatGroup.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.56, 0.11), leatherMat);
    backrest.position.set(0, 0.62, -0.22);
    backrest.rotation.x = -0.24;
    seatGroup.add(backrest);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.09), leatherMat);
    headrest.position.set(0, 0.94, -0.29);
    headrest.rotation.x = -0.15;
    seatGroup.add(headrest);

    seatGroup.position.set(sign * 0.34, 0, -0.08);
    cabinGroup.add(seatGroup);
  }
  carBodyGroup.add(cabinGroup);

  // 5. Front Bumper Splitter, Air Intakes & License Plate
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.03, 0.24), trimBlackMat);
  splitter.position.set(0, 0.18, 2.13);
  carBodyGroup.add(splitter);

  // Lower grille bar
  const frontIntake = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.12), matteDarkMat);
  frontIntake.position.set(0, 0.27, 2.14);
  carBodyGroup.add(frontIntake);

  for (const sign of [-1, 1]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.14), trimBlackMat);
    slat.position.set(sign * 0.38, 0.28, 2.15);
    carBodyGroup.add(slat);
  }

  // Front License Plate (M UG 0104)
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.35,
    metalness: 0.1,
  });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.015), plateMat);
  frontPlate.position.set(0, 0.34, 2.215);
  frontPlate.rotation.x = -0.08;
  carBodyGroup.add(frontPlate);

  // 6. Iconic Oval Frog-Eye Headlights with 4-Point LED DRLs
  for (const sign of [-1, 1]) {
    const hlGroup = new THREE.Group();
    hlGroup.position.set(sign * 0.62, 0.61, 1.84);
    hlGroup.rotation.x = -0.58;
    hlGroup.rotation.z = sign * -0.16;

    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.05, 28), chromeMat);
    bezel.scale.set(0.86, 1, 1.15);
    hlGroup.add(bezel);

    const innerHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.055, 24), matteDarkMat);
    innerHousing.scale.set(0.86, 1, 1.15);
    hlGroup.add(innerHousing);

    const projector = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 16), headlightGlowMat);
    projector.position.y = 0.025;
    hlGroup.add(projector);

    // 4-Point Porsche DRL signature dots
    const drlGeo = new THREE.SphereGeometry(0.012, 10, 10);
    for (const [dx, dz] of [
      [-0.06, -0.07],
      [0.06, -0.07],
      [-0.06, 0.07],
      [0.06, 0.07],
    ]) {
      const dot = new THREE.Mesh(drlGeo, headlightGlowMat);
      dot.position.set(dx, 0.032, dz);
      hlGroup.add(dot);
    }

    carBodyGroup.add(hlGroup);
  }

  // 7. Side Mirrors & Door Handles
  for (const sign of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.055), trimBlackMat);
    stalk.position.set(sign * 0.85, 0.77, 0.45);
    carBodyGroup.add(stalk);

    const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.085, 0.11), bodyMaterial);
    mirrorCap.position.set(sign * 0.93, 0.8, 0.42);
    mirrorCap.rotation.y = sign * 0.18;
    mirrorCap.castShadow = true;
    carBodyGroup.add(mirrorCap);

    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.024, 0.16), bodyMaterial);
    doorHandle.position.set(sign * 0.835, 0.65, -0.22);
    carBodyGroup.add(doorHandle);
  }

  // 8. Rear Continuous LED Light Strip ("light bar"), Decklid Grille, Spoiler & Quad Exhausts
  // Continuous 3D red LED bar across the rear
  const lightBarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.77, 0.76, -2.07),
    new THREE.Vector3(-0.42, 0.775, -2.18),
    new THREE.Vector3(0, 0.782, -2.21),
    new THREE.Vector3(0.42, 0.775, -2.18),
    new THREE.Vector3(0.77, 0.76, -2.07),
  ]);
  const lightBarGeo = new THREE.TubeGeometry(lightBarCurve, 32, 0.016, 10, false);
  const lightBar = new THREE.Mesh(lightBarGeo, taillightGlowMat);
  carBodyGroup.add(lightBar);

  // Outer sculpted tail light pods
  for (const sign of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.068, 0.08), taillightGlowMat);
    pod.position.set(sign * 0.61, 0.76, -2.13);
    pod.rotation.y = sign * -0.24;
    carBodyGroup.add(pod);
  }

  // Rear engine decklid vertical louvers
  for (let i = -5; i <= 5; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.34), trimBlackMat);
    louver.position.set(i * 0.065, 0.875, -1.68);
    louver.rotation.x = 0.24;
    carBodyGroup.add(louver);
  }

  // Deployable Active Rear Spoiler
  const rearSpoilerGroup = new THREE.Group();
  rearSpoilerGroup.position.set(0, 0.84, -1.96);
  const wingGeo = new THREE.BoxGeometry(1.18, 0.028, 0.2);
  const wingMesh = new THREE.Mesh(wingGeo, bodyMaterial);
  wingMesh.castShadow = true;
  rearSpoilerGroup.add(wingMesh);
  carBodyGroup.add(rearSpoilerGroup);

  // Rear License Plate (M UG 0104)
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.105, 0.015), plateMat);
  rearPlate.position.set(0, 0.49, -2.23);
  carBodyGroup.add(rearPlate);

  // Rear Matte Diffuser & Quad Chrome Exhaust Tips
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.18, 0.14), matteDarkMat);
  diffuser.position.set(0, 0.3, -2.16);
  carBodyGroup.add(diffuser);

  const exhaustGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.12, 20);
  exhaustGeo.rotateX(Math.PI / 2);
  for (const xPos of [-0.55, -0.44, 0.44, 0.55]) {
    const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
    pipe.position.set(xPos, 0.26, -2.2);
    carBodyGroup.add(pipe);
  }

  // 9. Recessed Black Wheel Wells & 4 Corners (Wheels + Stationary Yellow Calipers)
  const wheels: THREE.Group[] = [];
  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: 0xeab308, // Signature yellow Porsche caliper
    metalness: 0.22,
    roughness: 0.24,
    clearcoat: 0.85,
  });

  const wheelConfigs = [
    { x: 0.74, z: 1.23, r: 0.34, w: 0.25, left: true },
    { x: -0.74, z: 1.23, r: 0.34, w: 0.25, left: false },
    { x: 0.77, z: -1.22, r: 0.35, w: 0.30, left: true },
    { x: -0.77, z: -1.22, r: 0.35, w: 0.30, left: false },
  ];

  wheelConfigs.forEach((cfg) => {
    // Inner dark wheel arch drum so you never see hollow space behind tire
    const linerGeo = new THREE.CylinderGeometry(cfg.r + 0.06, cfg.r + 0.06, cfg.w + 0.08, 28, 1, false, 0, Math.PI);
    linerGeo.rotateZ(Math.PI / 2);
    linerGeo.rotateX(-Math.PI / 2);
    const liner = new THREE.Mesh(linerGeo, matteDarkMat);
    liner.position.set(cfg.x * 0.9, cfg.r, cfg.z);
    carBodyGroup.add(liner);

    // Spinning Wheel + Rotor
    const wheel = createCarreraSWheel(cfg.r, cfg.w, cfg.left, rotorTex, capTex);
    wheel.position.set(cfg.x, cfg.r, cfg.z);
    carBodyGroup.add(wheel);
    wheels.push(wheel);

    // Stationary Yellow 6-Piston Brake Caliper
    const caliperGeo = new THREE.BoxGeometry(0.055, 0.14, 0.085);
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    const sign = cfg.left ? 1 : -1;
    caliper.position.set(
      cfg.x + sign * (cfg.w * 0.21),
      cfg.r + 0.02,
      cfg.z + (cfg.z > 0 ? -0.14 : 0.14)
    );
    caliper.rotation.x = cfg.z > 0 ? -0.35 : 0.35;
    carBodyGroup.add(caliper);
  });

  // Morph control helpers
  const setBodyVariantWeights = (coupe: number, cabrio: number, targa: number) => {
    const total = Math.max(0.0001, coupe + cabrio + targa);
    const wCab = cabrio / total;
    const wTarga = targa / total;

    if (roofMesh.morphTargetInfluences && greenhouseGlassMesh.morphTargetInfluences) {
      roofMesh.morphTargetInfluences[0] = wCab;
      roofMesh.morphTargetInfluences[1] = wTarga;
      greenhouseGlassMesh.morphTargetInfluences[0] = wCab;
      greenhouseGlassMesh.morphTargetInfluences[1] = wTarga;
    }

    // Keep roofMesh visible so the folded Cabriolet speedster tonneau humps stay solid
    roofMesh.visible = true;

    // Targa roll hoop visibility & opacity
    if (wTarga > 0.02) {
      targaBarGroup.visible = true;
      targaBarMaterial.opacity = THREE.MathUtils.clamp(wTarga * 1.15, 0, 1);
      targaBarGroup.position.y = THREE.MathUtils.lerp(-0.18, 0, wTarga);
    } else {
      targaBarGroup.visible = false;
      targaBarMaterial.opacity = 0;
    }
  };

  const setVariantImmediate = (variant: BodyVariantId) => {
    if (variant === 'coupe') setBodyVariantWeights(1, 0, 0);
    else if (variant === 'cabriolet') setBodyVariantWeights(0, 1, 0);
    else setBodyVariantWeights(0, 0, 1);
  };

  const setSpoilerDeploy = (amount: number) => {
    const clamped = THREE.MathUtils.clamp(amount, 0, 1);
    rearSpoilerGroup.position.y = 0.84 + clamped * 0.095;
    rearSpoilerGroup.position.z = -1.96 - clamped * 0.04;
    rearSpoilerGroup.rotation.x = clamped * 0.2;
  };

  const setHeadlightsIntensity = (intensity: number) => {
    headlightGlowMat.emissiveIntensity = intensity;
  };

  const setWheelSpin = (deltaRadians: number) => {
    wheels.forEach((w) => {
      w.rotation.x += deltaRadians;
    });
  };

  const dispose = () => {
    plateTex.dispose();
    rotorTex.dispose();
    capTex.dispose();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
  };

  return {
    root,
    carBodyGroup,
    bodyMaterial,
    glassMaterial,
    targaBarMaterial,
    roofMesh,
    greenhouseGlassMesh,
    targaBarGroup,
    rearSpoilerGroup,
    wheels,
    headlightGlowMat,
    taillightGlowMat,
    setBodyVariantWeights,
    setVariantImmediate,
    setSpoilerDeploy,
    setHeadlightsIntensity,
    setWheelSpin,
    dispose,
  };
}
