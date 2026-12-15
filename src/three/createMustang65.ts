import * as THREE from 'three';
import { BodyVariantId } from '../data/carModels';

export interface Mustang65Rig {
  root: THREE.Group;
  carBodyGroup: THREE.Group;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  glassMaterial: THREE.MeshPhysicalMaterial;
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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Evaluate longitudinal 1965 Ford Mustang envelope curves for z in [-2.30, +2.30]
// +Z = Front, -Z = Rear, +Y = Up
function evalMustangProfile(z: number) {
  // Authentic 1965 Mustang: upright shark-nose grille, long flat hood, muscular rear quarters
  let halfW = 0.855;
  if (z > 1.32) {
    const f = smoothstep(1.32, 2.3, z);
    halfW = THREE.MathUtils.lerp(0.865, 0.81, Math.pow(f, 1.3));
  } else if (z > -0.45) {
    // Clean straight beltline along door
    halfW = 0.85;
  } else if (z > -1.35) {
    // Classic Mustang rear fender kick-up & flare
    const f = smoothstep(-0.45, -1.35, z);
    halfW = THREE.MathUtils.lerp(0.85, 0.885, f);
  } else {
    const f = smoothstep(-1.35, -2.3, z);
    halfW = THREE.MathUtils.lerp(0.885, 0.81, Math.pow(f, 1.4));
  }

  // Classic crisp horizontal beltline with subtle rear quarter hop ("coke-bottle" kick)
  let yShoulder = 0.77;
  if (z > 1.35) {
    const f = smoothstep(1.35, 2.3, z);
    yShoulder = THREE.MathUtils.lerp(0.79, 0.73, Math.pow(f, 1.2));
  } else if (z > -0.4) {
    yShoulder = 0.77;
  } else if (z > -1.3) {
    const f = smoothstep(-0.4, -1.3, z);
    yShoulder = THREE.MathUtils.lerp(0.77, 0.835, Math.sin(f * Math.PI * 0.5));
  } else {
    const f = smoothstep(-1.3, -2.3, z);
    yShoulder = THREE.MathUtils.lerp(0.835, 0.76, f);
  }

  let yBottom = 0.175;
  if (z > 1.85) {
    yBottom = THREE.MathUtils.lerp(0.175, 0.23, smoothstep(1.85, 2.3, z));
  } else if (z < -1.8) {
    yBottom = THREE.MathUtils.lerp(0.175, 0.24, smoothstep(-1.8, -2.3, z));
  }

  // Wheel arch cutouts (wheelbase 2.74m -> front +1.34, rear -1.34)
  const frontDist = Math.abs(z - 1.34);
  const rearDist = Math.abs(z + 1.34);
  let archLift = 0;
  let archPinch = 0;

  if (frontDist < 0.39) {
    const u = frontDist / 0.39;
    const arch = Math.sqrt(Math.max(0, 1 - u * u));
    archLift = Math.max(archLift, arch * 0.42);
    archPinch = Math.max(archPinch, arch * 0.15);
  }
  if (rearDist < 0.40) {
    const u = rearDist / 0.40;
    const arch = Math.sqrt(Math.max(0, 1 - u * u));
    archLift = Math.max(archLift, arch * 0.43);
    archPinch = Math.max(archPinch, arch * 0.16);
  }

  return { halfW, yShoulder, yBottom, archLift, archPinch };
}

function createMustangBodyGeometry(): THREE.BufferGeometry {
  const nz = 60;
  const nu = 32;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= nz; iz++) {
    const z = THREE.MathUtils.lerp(-2.3, 2.3, iz / nz);
    const { halfW, yShoulder, yBottom, archLift, archPinch } = evalMustangProfile(z);

    // Long sculpted Mustang hood (z = 0.72 .. 2.25) with raised center power crease
    const hoodZone = smoothstep(0.68, 0.95, z) * (1 - smoothstep(2.15, 2.3, z));
    // Signature side "hockey-stick" cove scallop (z = -1.15 .. +0.45)
    const coveZone = smoothstep(0.55, 0.2, z) * smoothstep(-1.15, -0.75, z);
    // Trunk decklid (z < -0.95)
    const trunkZone = smoothstep(-0.85, -1.15, z);

    for (let iu = 0; iu <= nu; iu++) {
      const s = (iu / nu) * 2 - 1;
      const absS = Math.abs(s);
      const signS = s < 0 ? -1 : 1;

      let x = 0;
      let y = 0;

      if (absS > 0.74) {
        // Vertical crisp side flanks with Mustang side cove indentation
        const k = (absS - 0.74) / 0.26;
        const sillBaseY = yBottom + archLift * (0.28 + 0.72 * k);
        const sideCoveIndent = coveZone * Math.sin(k * Math.PI) * 0.045;
        const lowerTuck = Math.pow(k, 1.8) * 0.065;
        x = signS * (halfW - lowerTuck - sideCoveIndent - archPinch * Math.pow(k, 1.1));
        y = THREE.MathUtils.lerp(yShoulder * 0.95, sillBaseY, k);
      } else if (absS > 0.44) {
        // Crisp fender crown & beltline top
        const k = (absS - 0.44) / 0.3;
        const outerX = halfW;
        const innerX = halfW * 0.68;
        x = signS * THREE.MathUtils.lerp(innerX, outerX, k);
        const crownDrop = Math.pow(k, 2.2) * 0.045;
        y = yShoulder - crownDrop;
      } else {
        // Center hood power dome, recessed convertible cockpit, and flat trunk lid
        const k = absS / 0.44;
        x = signS * halfW * 0.68 * k;

        const powerDome = hoodZone * 0.032 * (1 - k * k * 0.8);
        const trunkFlat = trunkZone * 0.012 * (1 - k * k);
        const cabinMask = smoothstep(0.75, 0.5, z) * smoothstep(-0.98, -0.72, z);
        const cabinRecess = cabinMask * 0.26 * (1 - Math.pow(k, 4));

        y = yShoulder + powerDome + trunkFlat - cabinRecess;
      }

      // Forward-angled "shark-bite" Mustang front nose overhang
      let zFinal = z;
      if (z > 2.15 && absS < 0.75) {
        const overhang = smoothstep(2.15, 2.3, z) * (1 - absS * 0.4);
        zFinal += overhang * 0.04;
      }

      positions.push(x, y, zFinal);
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

// Morphable Roof for Mustang:
// Base = Hardtop Coupe (notchback)
// Morph 0 = Convertible (open cockpit + folded boot cover behind rear seats)
// Morph 1 = Fastback 2+2 (sloping fastback roofline down to trunk)
function createMustangMorphRoofGeometry(): THREE.BufferGeometry {
  const nz = 30;
  const nu = 20;
  const basePos: number[] = [];
  const cabrioPos: number[] = [];
  const fastbackPos: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= nz; iz++) {
    const z = THREE.MathUtils.lerp(-1.5, 0.3, iz / nz);

    // Base: 1965 Hardtop Coupe (flat roof ending cleanly at C-pillar around z = -0.82)
    let yHardtop = 1.29;
    let hwHardtop = 0.58;
    if (z > 0.05) {
      yHardtop = THREE.MathUtils.lerp(1.305, 1.26, smoothstep(0.05, 0.3, z));
    } else if (z < -0.78) {
      const f = smoothstep(-0.78, -1.5, z);
      yHardtop = THREE.MathUtils.lerp(1.29, 0.81, Math.pow(f, 0.72));
      hwHardtop = THREE.MathUtils.lerp(0.58, 0.64, f);
    }

    // Morph 1: 1965 Fastback 2+2 (sweeping fastback slope to trunk edge)
    let yFastback = 1.295;
    let hwFastback = 0.57;
    if (z > 0.05) {
      yFastback = THREE.MathUtils.lerp(1.305, 1.26, smoothstep(0.05, 0.3, z));
    } else {
      const f = smoothstep(0.05, -1.5, z);
      yFastback = THREE.MathUtils.lerp(1.295, 0.82, Math.pow(f, 1.15));
      hwFastback = THREE.MathUtils.lerp(0.57, 0.64, f);
    }

    for (let iu = 0; iu <= nu; iu++) {
      const s = (iu / nu) * 2 - 1;
      const absS = Math.abs(s);
      const crown = 0.028 * (1 - absS * absS);

      // Base Hardtop
      basePos.push(s * hwHardtop, yHardtop + crown, z);
      uvs.push(iu / nu, iz / nz);

      // Convertible (retracted neatly into rear boot cover behind z = -0.72)
      let xCab = s * 0.61;
      let yCab = 0.78;
      let zCab = z;
      if (z > -0.72) {
        const fold = smoothstep(-0.72, 0.3, z);
        zCab = THREE.MathUtils.lerp(z, -0.88, fold);
        yCab = THREE.MathUtils.lerp(0.84, 0.79, fold);
        xCab *= 0.94;
      } else {
        const tailF = smoothstep(-0.72, -1.5, z);
        yCab = THREE.MathUtils.lerp(0.845, 0.79, tailF) + 0.015 * (1 - absS * absS);
      }
      cabrioPos.push(xCab, yCab, zCab);

      // Fastback
      fastbackPos.push(s * hwFastback, yFastback + crown, z);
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
    new THREE.Float32BufferAttribute(fastbackPos, 3),
  ];
  geo.computeVertexNormals();
  return geo;
}

function createMustangMorphGlassGeometry(): THREE.BufferGeometry {
  const nz = 30;
  const nu = 20;
  const basePos: number[] = [];
  const cabrioPos: number[] = [];
  const fastbackPos: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= nz; iz++) {
    const z = THREE.MathUtils.lerp(-1.32, 0.72, iz / nz);

    let yTop = 1.28;
    let hwTop = 0.57;
    let hwBot = 0.72;
    let yBot = 0.78;

    if (z > 0.25) {
      const f = smoothstep(0.25, 0.72, z);
      yTop = THREE.MathUtils.lerp(1.26, 0.79, f);
      hwTop = THREE.MathUtils.lerp(0.58, 0.70, f);
    } else if (z < -0.78) {
      const f = smoothstep(-0.78, -1.32, z);
      yTop = THREE.MathUtils.lerp(1.28, 0.82, Math.pow(f, 0.78));
      hwTop = THREE.MathUtils.lerp(0.57, 0.63, f);
    }

    for (let iu = 0; iu <= nu; iu++) {
      const s = (iu / nu) * 2 - 1;
      const absS = Math.abs(s);
      const signS = s < 0 ? -1 : 1;

      let x = 0;
      let y = 0;
      if (absS < 0.56) {
        const k = absS / 0.56;
        x = s * (hwTop / 0.56);
        y = yTop + 0.018 * (1 - k * k);
      } else {
        const k = (absS - 0.56) / 0.44;
        x = signS * THREE.MathUtils.lerp(hwTop, hwBot, k);
        y = THREE.MathUtils.lerp(yTop, yBot, k);
      }

      basePos.push(x, y, z);
      uvs.push(iu / nu, iz / nz);

      // Cabrio: windshield stays intact, side & rear windows lower into doors
      let yCab = y;
      if (z < 0.24) {
        const fold = smoothstep(0.24, 0.04, z);
        yCab = THREE.MathUtils.lerp(y, yBot - 0.01, fold);
      }
      cabrioPos.push(x, yCab, z);

      // Fastback glass
      let yFast = y;
      if (z < 0.05) {
        const f = smoothstep(0.05, -1.32, z);
        const fastTop = THREE.MathUtils.lerp(1.28, 0.83, Math.pow(f, 1.15));
        if (absS < 0.56) {
          yFast = fastTop + 0.018 * (1 - (absS / 0.56) ** 2);
        } else {
          yFast = THREE.MathUtils.lerp(fastTop, yBot, (absS - 0.56) / 0.44);
        }
      }
      fastbackPos.push(x, yFast, z);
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
    new THREE.Float32BufferAttribute(fastbackPos, 3),
  ];
  geo.computeVertexNormals();
  return geo;
}

function createCaliforniaPlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F3F4F6';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#B91C1C';
  ctx.font = 'italic 700 42px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('California', 256, 62);

  ctx.fillStyle = '#1E3A8A';
  ctx.font = '800 84px Montserrat, Arial, sans-serif';
  ctx.fillText('7JZK179', 256, 166);

  // Month / Year stickers
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(28, 22, 62, 28);
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(422, 22, 62, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('FEB', 59, 41);
  ctx.fillText('65', 453, 41);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createStyledMustangWheel(
  radius: number,
  width: number,
  isLeft: boolean
): THREE.Group {
  const wheelGroup = new THREE.Group();
  const sign = isLeft ? 1 : -1;

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x191b1e,
    roughness: 0.85,
    metalness: 0.05,
  });

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 40);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheelGroup.add(tire);

  // Classic Whitewall Tire Stripe
  const whitewallMat = new THREE.MeshStandardMaterial({
    color: 0xf0eee9,
    roughness: 0.55,
    metalness: 0.05,
  });
  const whitewallGeo = new THREE.TorusGeometry(radius * 0.76, 0.014, 10, 40);
  whitewallGeo.rotateY(Math.PI / 2);
  const whitewall = new THREE.Mesh(whitewallGeo, whitewallMat);
  whitewall.position.x = sign * (width * 0.505);
  wheelGroup.add(whitewall);

  // Chrome Styled Steel 14" Rim
  const rimR = radius * 0.64;
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xebedf0,
    metalness: 0.96,
    roughness: 0.12,
    clearcoat: 0.8,
  });
  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: 0x20242a,
    metalness: 0.5,
    roughness: 0.4,
  });

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.022, 12, 36), chromeMat);
  outerRing.rotation.y = Math.PI / 2;
  outerRing.position.x = sign * (width * 0.48);
  wheelGroup.add(outerRing);

  const dishGeo = new THREE.CylinderGeometry(rimR * 0.92, rimR * 0.92, 0.03, 32);
  dishGeo.rotateZ(Math.PI / 2);
  const dish = new THREE.Mesh(dishGeo, darkRecessMat);
  dish.position.x = sign * (width * 0.42);
  wheelGroup.add(dish);

  // 5 Chrome Mustang Styled Spokes
  const spokeGeo = new THREE.BoxGeometry(0.022, rimR * 0.82, 0.044);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeo, chromeMat);
    spoke.position.set(
      sign * (width * 0.45),
      Math.cos(a) * (rimR * 0.48),
      Math.sin(a) * (rimR * 0.48)
    );
    spoke.rotation.x = -a;
    wheelGroup.add(spoke);
  }

  // Center Spinner Hub Cap
  const capGeo = new THREE.CylinderGeometry(0.055, 0.068, 0.045, 24);
  capGeo.rotateZ(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, chromeMat);
  cap.position.x = sign * (width * 0.48);
  wheelGroup.add(cap);

  return wheelGroup;
}

export function createMustang65(
  isSoftwareGl: boolean,
  maxAnisotropy: number,
  onTextureLoad?: () => void
): Mustang65Rig {
  const root = new THREE.Group();
  const carBodyGroup = new THREE.Group();
  root.add(carBodyGroup);

  // Load user-provided 65' Ford Mustang textures from /assets/aistudio/*
  const loader = new THREE.TextureLoader();
  const headlightTex = loader.load('/assets/aistudio/image1_0ebc2a3d.png', (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAnisotropy;
    onTextureLoad?.();
  });
  const grilleMeshTex = loader.load('/assets/aistudio/image3_f90cfa11.jpg', (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAnisotropy;
    onTextureLoad?.();
  });
  const normalDetailTex = loader.load('/assets/aistudio/image5_cdd0013b.png', () => {
    onTextureLoad?.();
  });

  const plateTex = createCaliforniaPlateTexture(maxAnisotropy);

  // --- Shared PBR Materials ---
  // Default Caspian Blue Metallic matching user's uploaded texture atlas (image4_a2c0e521.jpg)
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#142F59'),
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    envMapIntensity: 1.28,
  });

  const glassMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1A242F'),
    metalness: 0.08,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.44 : 0.34,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f3f5,
    metalness: 0.98,
    roughness: 0.08,
    clearcoat: 0.5,
  });

  const matteDarkMat = new THREE.MeshStandardMaterial({
    color: 0x15171a,
    roughness: 0.85,
    metalness: 0.1,
  });

  const tanLeatherMat = new THREE.MeshStandardMaterial({
    color: 0xc99c62, // Saddle Tan leather matching uploaded image4_a2c0e521.jpg
    roughness: 0.62,
    metalness: 0.06,
    normalMap: normalDetailTex,
    normalScale: new THREE.Vector2(0.15, 0.15),
  });

  const headlightGlowMat = new THREE.MeshStandardMaterial({
    map: headlightTex,
    color: 0xffffff,
    emissive: 0xfff4d6,
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.3,
  });

  const taillightGlowMat = new THREE.MeshStandardMaterial({
    color: 0xc8102e,
    emissive: 0xdc2626,
    emissiveIntensity: 1.25,
    roughness: 0.18,
  });

  // 1. Main Body Shell
  const bodyGeo = createMustangBodyGeometry();
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterial);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  carBodyGroup.add(bodyMesh);

  // Undertray
  const undertray = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.04, 4.25),
    matteDarkMat
  );
  undertray.position.set(0, 0.175, 0);
  carBodyGroup.add(undertray);

  // 2. Morphable Roof (Hardtop / Convertible / Fastback) & Glass
  const roofGeo = createMustangMorphRoofGeometry();
  const roofMesh = new THREE.Mesh(roofGeo, bodyMaterial);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  carBodyGroup.add(roofMesh);

  const glassGeo = createMustangMorphGlassGeometry();
  const greenhouseGlassMesh = new THREE.Mesh(glassGeo, glassMaterial);
  greenhouseGlassMesh.renderOrder = 4;
  carBodyGroup.add(greenhouseGlassMesh);

  // Chrome Windshield Frame (always crisp on Convertible)
  const aPillarGeo = new THREE.CylinderGeometry(0.02, 0.022, 0.66, 12);
  for (const sign of [-1, 1]) {
    const pillar = new THREE.Mesh(aPillarGeo, chromeMat);
    pillar.position.set(sign * 0.64, 1.03, 0.48);
    pillar.rotation.x = Math.PI * 0.25;
    pillar.rotation.z = sign * 0.14;
    carBodyGroup.add(pillar);
  }
  const headerBar = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.032, 0.055), chromeMat);
  headerBar.position.set(0, 1.26, 0.27);
  carBodyGroup.add(headerBar);

  // Chrome Beltline Side Trim & Mustang "Hockey Stick" Cove Spear
  for (const sign of [-1, 1]) {
    const rockerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.03, 2.0), chromeMat);
    rockerTrim.position.set(sign * 0.83, 0.21, 0);
    carBodyGroup.add(rockerTrim);

    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 16), chromeMat);
    mirror.rotation.x = Math.PI / 2;
    mirror.position.set(sign * 0.88, 0.82, 0.42);
    carBodyGroup.add(mirror);
  }

  // 3. Detailed Saddle Tan Interior Cockpit (Fully visible in default Convertible!)
  const cabinGroup = new THREE.Group();
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.05, 1.5), matteDarkMat);
  carpet.position.set(0, 0.34, -0.05);
  cabinGroup.add(carpet);

  const centerConsole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1.25), tanLeatherMat);
  centerConsole.position.set(0, 0.43, 0.05);
  cabinGroup.add(centerConsole);

  // Dual-cowl 1965 Mustang Dashboard
  const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 0.36), bodyMaterial);
  dashUpper.position.set(0, 0.72, 0.56);
  cabinGroup.add(dashUpper);

  const dashTrim = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.1, 0.04), chromeMat);
  dashTrim.position.set(0, 0.67, 0.38);
  cabinGroup.add(dashTrim);

  // Classic 3-Spoke Wood/Chrome Steering Wheel
  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.165, 0.015, 10, 28),
    new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.35 })
  );
  wheelRim.position.set(0.35, 0.78, 0.32);
  wheelRim.rotation.x = -0.4;
  cabinGroup.add(wheelRim);

  // Front Bucket Seats & Rear Convertible Bench in Saddle Tan
  for (const sign of [-1, 1]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.48), tanLeatherMat);
    cushion.position.set(sign * 0.34, 0.42, -0.02);
    cabinGroup.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.5, 0.12), tanLeatherMat);
    backrest.position.set(sign * 0.34, 0.66, -0.25);
    backrest.rotation.x = -0.2;
    cabinGroup.add(backrest);
  }
  const rearBench = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 0.42), tanLeatherMat);
  rearBench.position.set(0, 0.44, -0.62);
  cabinGroup.add(rearBench);

  const rearBackrest = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.42, 0.12), tanLeatherMat);
  rearBackrest.position.set(0, 0.64, -0.82);
  rearBackrest.rotation.x = -0.18;
  cabinGroup.add(rearBackrest);

  carBodyGroup.add(cabinGroup);

  // 4. Iconic 1965 Front Grille, Chrome Bumper & Round Headlights
  const grilleHousing = new THREE.Mesh(
    new THREE.BoxGeometry(1.06, 0.24, 0.08),
    new THREE.MeshStandardMaterial({
      map: grilleMeshTex,
      color: 0x4b5563,
      roughness: 0.45,
      metalness: 0.65,
    })
  );
  grilleHousing.position.set(0, 0.52, 2.28);
  carBodyGroup.add(grilleHousing);

  // Chrome Mustang Corral Frame in center of grille
  const corralFrame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.03), chromeMat);
  corralFrame.position.set(0, 0.52, 2.32);
  carBodyGroup.add(corralFrame);

  // Chrome grille bars
  const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.022, 0.03), chromeMat);
  grilleBar.position.set(0, 0.52, 2.31);
  carBodyGroup.add(grilleBar);

  // Round Classic Glass Headlights
  for (const sign of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.12, 0.08, 28), chromeMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(sign * 0.66, 0.56, 2.26);
    carBodyGroup.add(bezel);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.098, 28), headlightGlowMat);
    lens.position.set(sign * 0.66, 0.56, 2.305);
    carBodyGroup.add(lens);
  }

  // Front Chrome Bumper
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.11, 0.14), chromeMat);
  frontBumper.position.set(0, 0.32, 2.34);
  carBodyGroup.add(frontBumper);
  for (const sign of [-1, 1]) {
    const bumperette = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.19, 0.16), chromeMat);
    bumperette.position.set(sign * 0.36, 0.34, 2.36);
    carBodyGroup.add(bumperette);
  }

  // 5. Rear Triple-Bar Mustang Tail Lights, Chrome Bumper, California Plate & Dual Exhaust
  for (const sign of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.06), chromeMat);
    bezel.position.set(sign * 0.56, 0.58, -2.29);
    carBodyGroup.add(bezel);

    // Three vertical ruby tail light bars per side
    for (const offset of [-0.1, 0, 0.1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.12, 0.04), taillightGlowMat);
      bar.position.set(sign * 0.56 + offset, 0.58, -2.315);
      carBodyGroup.add(bar);
    }
  }

  // Chrome Fuel Cap / Mustang Medallion center rear
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.04, 24), chromeMat);
  fuelCap.rotation.x = Math.PI / 2;
  fuelCap.position.set(0, 0.58, -2.31);
  carBodyGroup.add(fuelCap);

  // Rear Chrome Bumper
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.11, 0.14), chromeMat);
  rearBumper.position.set(0, 0.33, -2.33);
  carBodyGroup.add(rearBumper);

  // California 7JZK179 Rear License Plate
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.35,
  });
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.015), plateMat);
  rearPlate.position.set(0, 0.36, -2.32);
  carBodyGroup.add(rearPlate);

  // Dual Chrome Exhaust Pipes
  const pipeGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.16, 18);
  pipeGeo.rotateX(Math.PI / 2);
  for (const sign of [-1, 1]) {
    const pipe = new THREE.Mesh(pipeGeo, chromeMat);
    pipe.position.set(sign * 0.48, 0.22, -2.28);
    carBodyGroup.add(pipe);
  }

  // Stub groups for unified Porsche/Mustang Rig interface
  const targaBarGroup = new THREE.Group();
  targaBarGroup.visible = false;
  carBodyGroup.add(targaBarGroup);

  const rearSpoilerGroup = new THREE.Group();
  carBodyGroup.add(rearSpoilerGroup);

  // 6. Recessed Wheel Wells & 4 Styled Steel Chrome Wheels
  const wheels: THREE.Group[] = [];
  const wheelConfigs = [
    { x: 0.74, z: 1.34, r: 0.34, w: 0.22, left: true },
    { x: -0.74, z: 1.34, r: 0.34, w: 0.22, left: false },
    { x: 0.75, z: -1.34, r: 0.34, w: 0.23, left: true },
    { x: -0.75, z: -1.34, r: 0.34, w: 0.23, left: false },
  ];

  wheelConfigs.forEach((cfg) => {
    const linerGeo = new THREE.CylinderGeometry(
      cfg.r + 0.06,
      cfg.r + 0.06,
      cfg.w + 0.08,
      24,
      1,
      false,
      0,
      Math.PI
    );
    linerGeo.rotateZ(Math.PI / 2);
    linerGeo.rotateX(-Math.PI / 2);
    const liner = new THREE.Mesh(linerGeo, matteDarkMat);
    liner.position.set(cfg.x * 0.9, cfg.r, cfg.z);
    carBodyGroup.add(liner);

    const wheel = createStyledMustangWheel(cfg.r, cfg.w, cfg.left);
    wheel.position.set(cfg.x, cfg.r, cfg.z);
    carBodyGroup.add(wheel);
    wheels.push(wheel);
  });

  // Morph targets:
  // coupe (Hardtop) = base [0, 0]
  // cabriolet (Convertible) = morph 0
  // targa (Fastback 2+2) = morph 1
  const setBodyVariantWeights = (coupe: number, cabrio: number, targa: number) => {
    const total = Math.max(0.0001, coupe + cabrio + targa);
    const wCab = cabrio / total;
    const wFast = targa / total;

    if (roofMesh.morphTargetInfluences && greenhouseGlassMesh.morphTargetInfluences) {
      roofMesh.morphTargetInfluences[0] = wCab;
      roofMesh.morphTargetInfluences[1] = wFast;
      greenhouseGlassMesh.morphTargetInfluences[0] = wCab;
      greenhouseGlassMesh.morphTargetInfluences[1] = wFast;
    }
  };

  const setVariantImmediate = (variant: BodyVariantId) => {
    if (variant === 'coupe') setBodyVariantWeights(1, 0, 0);
    else if (variant === 'cabriolet') setBodyVariantWeights(0, 1, 0);
    else setBodyVariantWeights(0, 0, 1);
  };

  const setSpoilerDeploy = (_amount: number) => {
    // Classic 1965 Mustang Convertible has clean trunk lines without active aero
  };

  const setHeadlightsIntensity = (intensity: number) => {
    headlightGlowMat.emissiveIntensity = intensity * 0.7;
  };

  const setWheelSpin = (deltaRadians: number) => {
    wheels.forEach((w) => {
      w.rotation.x += deltaRadians;
    });
  };

  // Start in Convertible mode by default
  setVariantImmediate('cabriolet');

  const dispose = () => {
    headlightTex.dispose();
    grilleMeshTex.dispose();
    normalDetailTex.dispose();
    plateTex.dispose();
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
