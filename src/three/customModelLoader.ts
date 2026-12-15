import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { BodyVariantId, CarModelId } from '../data/carModels';
import { StoredModelFile } from '../utils/customModelStorage';

export interface CustomCarRig {
  root: THREE.Group;
  modelPivot: THREE.Group;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  headlightGlowMat: THREE.MeshStandardMaterial;
  setBodyVariantWeights: (coupe: number, cabrio: number, targa: number) => void;
  setVariantImmediate: (variant: BodyVariantId) => void;
  setSpoilerDeploy: (amount: number) => void;
  setHeadlightsIntensity: (intensity: number) => void;
  setWheelSpin: (deltaRadians: number) => void;
  setYawOffsetDeg: (deg: number) => void;
  dispose: () => void;
}

// Auto-discover any .glb/.gltf/.bin/textures placed directly in src/assets/models/<modelId>/
const CODE_ASSET_GLOB = import.meta.glob(
  '/src/assets/models/**/*.{glb,gltf,bin,png,jpg,jpeg,webp}',
  { query: '?url', import: 'default', eager: true }
) as Record<string, string>;

interface CodeModelMeta {
  entryFileName?: string;
  yawOffsetDeg?: number;
}

const CODE_META_GLOB = import.meta.glob(
  '/src/assets/models/*/model.json',
  { eager: true, import: 'default' }
) as Record<string, CodeModelMeta>;

// Known uploaded fallback textures in /public/assets/aistudio/
const WORKSPACE_FALLBACK_TEXTURES: Record<string, string> = {
  image0: '/assets/aistudio/image0_d15539d3.png',
  image1: '/assets/aistudio/image1_0ebc2a3d.png',
  image2: '/assets/aistudio/image2_b07ee4d9.jpg',
  image3: '/assets/aistudio/image3_f90cfa11.jpg',
  image4: '/assets/aistudio/image4_a2c0e521.jpg',
  image5: '/assets/aistudio/image5_cdd0013b.png',
  image6: '/assets/aistudio/image6_d6b1d08a.png',
};

// 1x1 neutral white PNG fallback so missing optional textures never abort a 3D model load
const FALLBACK_TEXTURE_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

export interface CodeModelBundle {
  entryUrl: string;
  entryName: string;
  yawOffsetDeg: number;
  urlMap: Map<string, string>;
}

export function getCodeBundledModel(modelId: CarModelId): CodeModelBundle | null {
  const prefix = `/src/assets/models/${modelId}/`;
  const entries = Object.entries(CODE_ASSET_GLOB).filter(([p]) =>
    p.startsWith(prefix)
  );
  if (entries.length === 0) return null;

  const meta = CODE_META_GLOB[`${prefix}model.json`] || {};
  const preferredEntry = meta.entryFileName?.toLowerCase();

  const urlMap = new Map<string, string>();
  let preferredMatch: { url: string; name: string } | null = null;
  let glbEntry: { url: string; name: string } | null = null;
  let gltfEntry: { url: string; name: string } | null = null;

  for (const [fullPath, resolvedUrl] of entries) {
    const rel = fullPath.slice(prefix.length);
    const base = rel.split('/').pop() || rel;
    urlMap.set(rel.toLowerCase(), resolvedUrl);
    urlMap.set(base.toLowerCase(), resolvedUrl);

    if (preferredEntry && base.toLowerCase() === preferredEntry) {
      preferredMatch = { url: resolvedUrl, name: base };
    }
    if (/\.glb$/i.test(base) && !glbEntry) {
      glbEntry = { url: resolvedUrl, name: base };
    } else if (/\.gltf$/i.test(base) && !gltfEntry) {
      gltfEntry = { url: resolvedUrl, name: base };
    }
  }

  const chosen = preferredMatch || glbEntry || gltfEntry;
  if (!chosen) return null;
  return {
    entryUrl: chosen.url,
    entryName: chosen.name,
    yawOffsetDeg: typeof meta.yawOffsetDeg === 'number' ? meta.yawOffsetDeg : 0,
    urlMap,
  };
}

export interface GltfDependencyInfo {
  requiredUris: string[];
  hasBuffers: boolean;
}

export async function inspectGltfDependencies(
  file: File | StoredModelFile
): Promise<GltfDependencyInfo> {
  try {
    const text =
      file instanceof File
        ? await file.text()
        : new TextDecoder().decode(file.buffer);
    const json = JSON.parse(text);
    const uris = new Set<string>();

    if (Array.isArray(json.buffers)) {
      for (const b of json.buffers) {
        if (typeof b?.uri === 'string' && !b.uri.startsWith('data:')) {
          uris.add(b.uri);
        }
      }
    }
    if (Array.isArray(json.images)) {
      for (const img of json.images) {
        if (typeof img?.uri === 'string' && !img.uri.startsWith('data:')) {
          uris.add(img.uri);
        }
      }
    }

    return {
      requiredUris: Array.from(uris),
      hasBuffers: Array.isArray(json.buffers) && json.buffers.length > 0,
    };
  } catch {
    return { requiredUris: [], hasBuffers: false };
  }
}

export async function validateModelEntryFile(
  file: StoredModelFile
): Promise<string | null> {
  if (/\.glb$/i.test(file.name)) {
    if (file.buffer.byteLength < 12) {
      return `File "${file.name}" is too small to be a valid GLB.`;
    }
    const header = new Uint8Array(file.buffer.slice(0, 4));
    const magic = String.fromCharCode(header[0], header[1], header[2], header[3]);
    if (magic !== 'glTF') {
      return `File "${file.name}" is not a valid binary GLB file.`;
    }
    return null;
  }

  if (/\.gltf$/i.test(file.name)) {
    try {
      const text = new TextDecoder().decode(file.buffer);
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || !parsed.asset) {
        return `File "${file.name}" is not a valid glTF JSON asset.`;
      }
      return null;
    } catch {
      return `File "${file.name}" contains invalid JSON.`;
    }
  }

  return 'Please select a .glb or .gltf model file.';
}

function normalizeAssetKey(rawUrl: string): string {
  const stripped = rawUrl.split('?')[0].split('#')[0];
  try {
    return decodeURIComponent(stripped).replace(/^\.\//, '').toLowerCase();
  } catch {
    return stripped.replace(/^\.\//, '').toLowerCase();
  }
}

export async function loadCustomCarRig(options: {
  files?: StoredModelFile[];
  entryFileName?: string;
  codeBundle?: CodeModelBundle;
  yawOffsetDeg?: number;
  maxAnisotropy: number;
}): Promise<CustomCarRig> {
  const {
    files,
    entryFileName,
    codeBundle,
    yawOffsetDeg = 0,
    maxAnisotropy,
  } = options;

  const blobUrlsToRevoke: string[] = [];
  const urlMap = new Map<string, string>();
  let entryUrl = '';

  if (codeBundle) {
    entryUrl = codeBundle.entryUrl;
    codeBundle.urlMap.forEach((v, k) => urlMap.set(k, v));
  } else if (files && files.length > 0) {
    const normalizedTarget = entryFileName?.toLowerCase();
    const gltfFile =
      (normalizedTarget
        ? files.find((f) => f.name.toLowerCase() === normalizedTarget)
        : undefined) ||
      files.find((f) => /\.glb$/i.test(f.name)) ||
      files.find((f) => /\.gltf$/i.test(f.name));

    if (!gltfFile) {
      throw new Error('Please select a .glb or .gltf model file.');
    }

    for (const f of files) {
      const blob = new Blob([f.buffer], {
        type: f.type || 'application/octet-stream',
      });
      const blobUrl = URL.createObjectURL(blob);
      blobUrlsToRevoke.push(blobUrl);

      const cleanRel = f.name.replace(/^\.\//, '').toLowerCase();
      const baseName = cleanRel.split('/').pop() || cleanRel;
      urlMap.set(cleanRel, blobUrl);
      urlMap.set(baseName, blobUrl);

      if (/\.bin$/i.test(baseName) && !urlMap.has('buffer.bin')) {
        urlMap.set('buffer.bin', blobUrl);
      }

      if (f === gltfFile) {
        entryUrl = blobUrl;
      }
    }
  } else {
    throw new Error('No model files found.');
  }

  const manager = new THREE.LoadingManager();
  manager.setURLModifier((requestedUrl: string) => {
    if (
      requestedUrl.startsWith('blob:') ||
      requestedUrl.startsWith('data:') ||
      requestedUrl.startsWith('/assets/aistudio/') ||
      requestedUrl.startsWith('/draco/')
    ) {
      return requestedUrl;
    }

    const norm = normalizeAssetKey(requestedUrl);
    const base = norm.split('/').pop() || norm;

    if (urlMap.has(norm)) return urlMap.get(norm)!;
    if (urlMap.has(base)) return urlMap.get(base)!;

    // Match any uploaded .bin file (e.g. scene.bin -> buffer.bin)
    if (base.endsWith('.bin')) {
      for (const [k, v] of urlMap.entries()) {
        if (k.endsWith('.bin')) return v;
      }
    }

    // Fallback to previously attached textures in /assets/aistudio/ if referenced by image0..image6
    const stem = base.replace(/\.[^.]+$/, '');
    if (WORKSPACE_FALLBACK_TEXTURES[stem]) {
      return WORKSPACE_FALLBACK_TEXTURES[stem];
    }

    // Prevent missing optional textures from crashing the entire 3D model load
    if (/\.(png|jpg|jpeg|webp|bmp|tga)$/i.test(base)) {
      return FALLBACK_TEXTURE_DATA_URL;
    }

    return requestedUrl;
  });

  const gltfLoader = new GLTFLoader(manager);
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('/draco/');
  gltfLoader.setDRACOLoader(dracoLoader);
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);

  let gltfScene: THREE.Group;
  try {
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      gltfLoader.load(entryUrl, resolve, undefined, (err) => {
        reject(
          err instanceof Error
            ? err
            : new Error('Failed to parse GLB/GLTF model.')
        );
      });
    });
    gltfScene = gltf.scene;
  } finally {
    dracoLoader.dispose();
    if (blobUrlsToRevoke.length > 0) {
      window.setTimeout(() => {
        blobUrlsToRevoke.forEach((u) => URL.revokeObjectURL(u));
      }, 1500);
    }
  }

  // Normalize scale, center X/Z, and ground bottom flush on y = 0
  const root = new THREE.Group();
  const modelPivot = new THREE.Group();
  modelPivot.rotation.y = THREE.MathUtils.degToRad(yawOffsetDeg);
  root.add(modelPivot);

  let meshCount = 0;
  gltfScene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      meshCount += 1;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const mats = Array.isArray(mesh.material)
        ? mesh.material
        : [mesh.material];
      mats.forEach((m) => {
        if (!m) return;
        const std = m as THREE.MeshStandardMaterial;
        if ('envMapIntensity' in std) {
          std.envMapIntensity = Math.max(std.envMapIntensity ?? 1, 1.05);
        }
        if (std.map) {
          std.map.anisotropy = maxAnisotropy;
        }
        std.needsUpdate = true;
      });
    }
  });

  if (meshCount === 0) {
    throw new Error('No 3D meshes found in the selected GLB/GLTF file.');
  }

  modelPivot.add(gltfScene);

  // Measure mesh bounding box only (ignores stray lights/cameras/empties)
  modelPivot.updateMatrixWorld(true);
  const meshBox = new THREE.Box3();
  gltfScene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry) {
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        const worldBox = mesh.geometry.boundingBox
          .clone()
          .applyMatrix4(mesh.matrixWorld);
        meshBox.union(worldBox);
      }
    }
  });

  if (meshBox.isEmpty()) {
    meshBox.setFromObject(gltfScene);
  }

  const size = meshBox.getSize(new THREE.Vector3());
  const maxHoriz = Math.max(size.x, size.z, 0.001);
  const scaleFactor = 4.52 / maxHoriz;
  gltfScene.scale.multiplyScalar(scaleFactor);

  gltfScene.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3();
  gltfScene.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh && mesh.geometry && mesh.geometry.boundingBox) {
      scaledBox.union(
        mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld)
      );
    }
  });
  if (scaledBox.isEmpty()) {
    scaledBox.setFromObject(gltfScene);
  }

  const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
  gltfScene.position.x -= scaledCenter.x;
  gltfScene.position.z -= scaledCenter.z;
  gltfScene.position.y -= scaledBox.min.y;

  // Stub materials so PorscheScene paint/light tweens never throw
  const bodyMaterial = new THREE.MeshPhysicalMaterial({ color: 0xffffff });
  const headlightGlowMat = new THREE.MeshStandardMaterial({ color: 0xffffff });

  const dispose = () => {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        mats.forEach((m) => {
          if (!m) return;
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.normalMap?.dispose();
          std.roughnessMap?.dispose();
          std.metalnessMap?.dispose();
          std.aoMap?.dispose();
          m.dispose();
        });
      }
    });
    bodyMaterial.dispose();
    headlightGlowMat.dispose();
  };

  return {
    root,
    modelPivot,
    bodyMaterial,
    headlightGlowMat,
    setBodyVariantWeights: () => {},
    setVariantImmediate: () => {},
    setSpoilerDeploy: () => {},
    setHeadlightsIntensity: () => {},
    setWheelSpin: () => {},
    setYawOffsetDeg: (deg: number) => {
      modelPivot.rotation.y = THREE.MathUtils.degToRad(deg);
    },
    dispose,
  };
}
