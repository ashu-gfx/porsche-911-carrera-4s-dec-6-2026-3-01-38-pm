import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import gsap from 'gsap';
import { createPorsche911, Porsche911Rig } from './createPorsche911';
import { createMustang65, Mustang65Rig } from './createMustang65';
import {
  CustomCarRig,
  getCodeBundledModel,
  loadCustomCarRig,
} from './customModelLoader';
import { StoredCustomModel } from '../utils/customModelStorage';
import {
  createContactShadowTexture,
  createFloorSketchTexture,
} from '../utils/textures';
import {
  BodyVariantId,
  CAR_MODELS,
  CarModelId,
  SectionId,
} from '../data/carModels';

type AnyCarRig = Porsche911Rig | Mustang65Rig | CustomCarRig;

interface PorscheSceneProps {
  modelId: CarModelId;
  section: SectionId;
  bodyVariant: BodyVariantId;
  paintId: string;
  activeHotspotId: string;
  isOrbitMode: boolean;
  spoilerOpen: boolean;
  lightsOn: boolean;
  introComplete: boolean;
  customModels: Record<CarModelId, StoredCustomModel | null>;
  onCustomModelStatus?: (
    modelId: CarModelId,
    status: { source: 'builtin' | 'code' | 'uploaded'; fileName?: string; error?: string }
  ) => void;
  onUserInteractOrbit?: () => void;
}

interface CameraChoreography {
  camPos: [number, number, number];
  camTarget: [number, number, number];
  carRotY: number;
  carPosX: number;
  sketchOpacity: number;
  spoiler: number;
}

const SECTION_POSES: Record<SectionId, CameraChoreography> = {
  home: {
    camPos: [0.0, 0.92, 6.35],
    camTarget: [0.0, 0.72, 0.0],
    carRotY: -Math.PI / 2,
    carPosX: 0.0,
    sketchOpacity: 0,
    spoiler: 0,
  },
  dynamics: {
    camPos: [0.0, 1.48, 5.45],
    camTarget: [0.62, 0.56, 0.0],
    carRotY: 0.72,
    carPosX: 0.0,
    sketchOpacity: 0.92,
    spoiler: 0.85,
  },
  exterior: {
    camPos: [0.0, 3.05, 4.35],
    camTarget: [0.0, 0.42, 0.05],
    carRotY: Math.PI - 0.03,
    carPosX: 0.0,
    sketchOpacity: 0.15,
    spoiler: 0.25,
  },
  details: {
    camPos: [0.35, 1.45, 3.85],
    camTarget: [0.0, 0.72, 0.0],
    carRotY: Math.PI * 0.92,
    carPosX: 0.0,
    sketchOpacity: 0.1,
    spoiler: 1.0,
  },
  specs: {
    camPos: [-0.85, 1.35, 5.6],
    camTarget: [-0.65, 0.58, 0.0],
    carRotY: -Math.PI * 0.72,
    carPosX: 0.2,
    sketchOpacity: 0.25,
    spoiler: 0.3,
  },
  gallery: {
    camPos: [0.0, 1.15, 5.2],
    camTarget: [0.0, 0.62, 0.0],
    carRotY: -Math.PI * 0.28,
    carPosX: 0.0,
    sketchOpacity: 0.1,
    spoiler: 0.4,
  },
};

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export const PorscheScene: React.FC<PorscheSceneProps> = ({
  modelId,
  section,
  bodyVariant,
  paintId,
  activeHotspotId,
  isOrbitMode,
  spoilerOpen,
  lightsOn,
  introComplete,
  customModels,
  onCustomModelStatus,
  onUserInteractOrbit,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const activeModelIdRef = useRef<CarModelId>(modelId);
  const prevModelIdRef = useRef<CarModelId>(modelId);

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    builtinRigs: Record<CarModelId, Porsche911Rig | Mustang65Rig>;
    activeRigs: Record<CarModelId, AnyCarRig>;
    customRigs: Partial<Record<CarModelId, CustomCarRig>>;
    loadedSignature: Record<CarModelId, string>;
    loadEpoch: Record<CarModelId, number>;
    maxAnisotropy: number;
    sketchMat: THREE.MeshBasicMaterial;
    shadowPlane: THREE.Mesh;
    sketchPlane: THREE.Mesh;
    requestRender: () => void;
    isSoftwareGl: boolean;
    animState: {
      carRotY: number;
      carPosX: number;
      switchOffsetX: number;
      coupeW: number;
      cabrioW: number;
      targaW: number;
      spoiler: number;
      sketchOpacity: number;
    };
  } | null>(null);

  const onUserInteractOrbitRef = useRef(onUserInteractOrbit);
  onUserInteractOrbitRef.current = onUserInteractOrbit;

  const onCustomModelStatusRef = useRef(onCustomModelStatus);
  onCustomModelStatusRef.current = onCustomModelStatus;

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F2F2F2');
    scene.fog = new THREE.Fog('#F2F2F2', 12, 28);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
    camera.position.set(0.0, 0.92, 6.35);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 2.8;
    controls.maxDistance = 9.5;
    controls.minPolarAngle = 0.2;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0.0, 0.72, 0.0);
    controls.enabled = false;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTexture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xf3f6fc, 0xd8d5ce, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff9f0, 2.15);
    keyLight.position.set(4.5, 7.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 20;
    const d = 4.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.85);
    fillLight.position.set(-5.0, 3.5, 3.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 1.05);
    rimLight.position.set(0.0, 4.5, -5.5);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxTop = new THREE.RectAreaLight(0xffffff, 3.2, 6.0, 2.2);
      softboxTop.position.set(0, 4.2, 0.5);
      softboxTop.lookAt(0, 0.5, 0);
      scene.add(softboxTop);

      const softboxSide = new THREE.RectAreaLight(0xfffaf0, 1.8, 5.0, 1.4);
      softboxSide.position.set(4.0, 2.2, 2.0);
      softboxSide.lookAt(0, 0.6, 0);
      scene.add(softboxSide);
    }

    const floorShadowGeo = new THREE.PlaneGeometry(24, 24);
    const floorShadowMat = new THREE.ShadowMaterial({ opacity: 0.16 });
    const floorShadow = new THREE.Mesh(floorShadowGeo, floorShadowMat);
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.position.y = 0;
    floorShadow.receiveShadow = true;
    scene.add(floorShadow);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const contactShadowTex = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(3.2, 5.6);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.88,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    scene.add(shadowPlane);

    const sketchTex = createFloorSketchTexture(maxAnisotropy);
    const sketchGeo = new THREE.PlaneGeometry(5.6, 5.6);
    const sketchMat = new THREE.MeshBasicMaterial({
      map: sketchTex,
      transparent: true,
      depthWrite: false,
      opacity: 0,
    });
    const sketchPlane = new THREE.Mesh(sketchGeo, sketchMat);
    sketchPlane.rotation.x = -Math.PI / 2;
    sketchPlane.position.y = 0.012;
    scene.add(sketchPlane);

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const animState = {
      carRotY: -Math.PI / 2,
      carPosX: 0,
      switchOffsetX: 0,
      coupeW: 1,
      cabrioW: 0,
      targaW: 0,
      spoiler: 0,
      sketchOpacity: 0,
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;

        const activeRig = activeRigs[activeModelIdRef.current];
        const prevRot = activeRig.root.rotation.y;
        const totalX = animState.carPosX + animState.switchOffsetX;

        activeRig.root.rotation.y = animState.carRotY;
        activeRig.root.position.x = totalX;

        shadowPlane.rotation.z = -animState.carRotY;
        shadowPlane.position.x = totalX;
        sketchPlane.rotation.z = -animState.carRotY;
        sketchPlane.position.x = totalX;
        sketchMat.opacity = animState.sketchOpacity;

        const rotDelta = animState.carRotY - prevRot;
        if (Math.abs(rotDelta) > 0.0001) {
          activeRig.setWheelSpin(rotDelta * 0.4);
        }

        activeRig.setBodyVariantWeights(
          animState.coupeW,
          animState.cabrioW,
          animState.targaW
        );
        activeRig.setSpoilerDeploy(animState.spoiler);

        const dampingActive = controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || (controls.enabled && dampingActive)) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    const porscheRig = createPorsche911(isSoftwareGl, maxAnisotropy);
    const mustangRig = createMustang65(isSoftwareGl, maxAnisotropy, requestRender);

    porscheRig.root.rotation.y = -Math.PI / 2;
    mustangRig.root.rotation.y = -Math.PI / 2;
    porscheRig.root.visible = activeModelIdRef.current === 'porsche-911';
    mustangRig.root.visible = activeModelIdRef.current === 'mustang-65';

    scene.add(porscheRig.root);
    scene.add(mustangRig.root);

    const builtinRigs: Record<CarModelId, Porsche911Rig | Mustang65Rig> = {
      'porsche-911': porscheRig,
      'mustang-65': mustangRig,
    };

    const activeRigs: Record<CarModelId, AnyCarRig> = {
      'porsche-911': porscheRig,
      'mustang-65': mustangRig,
    };

    const customRigs: Partial<Record<CarModelId, CustomCarRig>> = {};

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleControlsChange = () => {
      requestRender();
    };
    const handleControlsStart = () => {
      onUserInteractOrbitRef.current?.();
    };
    controls.addEventListener('change', handleControlsChange);
    controls.addEventListener('start', handleControlsStart);

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    const handleContextRestored = () => {
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    sceneRefs.current = {
      renderer,
      scene,
      camera,
      controls,
      builtinRigs,
      activeRigs,
      customRigs,
      loadedSignature: {
        'porsche-911': '',
        'mustang-65': '',
      },
      loadEpoch: {
        'porsche-911': 0,
        'mustang-65': 0,
      },
      maxAnisotropy,
      sketchMat,
      shadowPlane,
      sketchPlane,
      requestRender,
      isSoftwareGl,
      animState,
    };

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('change', handleControlsChange);
      controls.removeEventListener('start', handleControlsStart);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      porscheRig.dispose();
      mustangRig.dispose();
      Object.values(customRigs).forEach((r) => r?.dispose());
      floorShadowGeo.dispose();
      floorShadowMat.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      contactShadowTex.dispose();
      sketchGeo.dispose();
      sketchMat.dispose();
      sketchTex.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRefs.current = null;
    };
  }, []);

  // Auto-replace models from frontend uploads OR code-bundled src/assets/models/<id>/
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const syncRigVisibility = () => {
      (['porsche-911', 'mustang-65'] as CarModelId[]).forEach((slotId) => {
        const isCurrent = activeModelIdRef.current === slotId;
        const custom = refs.customRigs[slotId];
        const builtin = refs.builtinRigs[slotId];
        if (custom) {
          builtin.root.visible = false;
          custom.root.visible = isCurrent;
        } else {
          builtin.root.visible = isCurrent;
        }
      });
    };

    (['porsche-911', 'mustang-65'] as CarModelId[]).forEach(async (id) => {
      const uploaded = customModels[id];
      const codeBundle = !uploaded ? getCodeBundledModel(id) : null;

      const nextSig = uploaded
        ? `up:${uploaded.updatedAt}:${uploaded.entryFileName}:${uploaded.files.length}`
        : codeBundle
        ? `code:${codeBundle.entryName}`
        : 'builtin';

      // Fast yaw update without reloading GLTF
      if (refs.loadedSignature[id] === nextSig) {
        if (uploaded && refs.customRigs[id]) {
          refs.customRigs[id]!.setYawOffsetDeg(uploaded.yawOffsetDeg);
          refs.requestRender();
        }
        return;
      }

      const myEpoch = ++refs.loadEpoch[id];

      const disposePreviousCustom = () => {
        const prevCustom = refs.customRigs[id];
        if (prevCustom) {
          refs.scene.remove(prevCustom.root);
          prevCustom.dispose();
          delete refs.customRigs[id];
        }
      };

      if (!uploaded && !codeBundle) {
        refs.loadedSignature[id] = nextSig;
        disposePreviousCustom();
        const builtin = refs.builtinRigs[id];
        refs.activeRigs[id] = builtin;
        builtin.root.rotation.y = refs.animState.carRotY;
        builtin.root.position.x =
          refs.animState.carPosX + refs.animState.switchOffsetX;
        syncRigVisibility();
        onCustomModelStatusRef.current?.(id, { source: 'builtin' });
        refs.requestRender();
        return;
      }

      try {
        const newRig = await loadCustomCarRig({
          files: uploaded?.files,
          entryFileName: uploaded?.entryFileName,
          codeBundle: codeBundle || undefined,
          yawOffsetDeg: uploaded ? uploaded.yawOffsetDeg : codeBundle?.yawOffsetDeg || 0,
          maxAnisotropy: refs.maxAnisotropy,
        });

        // If a newer load started for this slot (or scene disposed), discard stale result
        if (sceneRefs.current !== refs || refs.loadEpoch[id] !== myEpoch) {
          newRig.dispose();
          return;
        }

        refs.loadedSignature[id] = nextSig;
        disposePreviousCustom();
        newRig.root.rotation.y = refs.animState.carRotY;
        newRig.root.position.x =
          refs.animState.carPosX + refs.animState.switchOffsetX;

        refs.scene.add(newRig.root);
        refs.customRigs[id] = newRig;
        refs.activeRigs[id] = newRig;
        syncRigVisibility();

        onCustomModelStatusRef.current?.(id, {
          source: uploaded ? 'uploaded' : 'code',
          fileName: uploaded?.entryFileName || codeBundle?.entryName,
        });
        refs.requestRender();
      } catch (err) {
        if (sceneRefs.current !== refs || refs.loadEpoch[id] !== myEpoch) return;
        const msg =
          err instanceof Error ? err.message : 'Error loading GLTF/GLB';
        onCustomModelStatusRef.current?.(id, {
          source: refs.customRigs[id] ? (uploaded ? 'uploaded' : 'code') : 'builtin',
          fileName: refs.customRigs[id] ? (uploaded?.entryFileName || codeBundle?.entryName) : undefined,
          error: msg,
        });
      }
    });
  }, [customModels]);

  // GSAP Model Switch Drive-Out / Drive-In Choreography
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const applyVisibilityFor = (activeId: CarModelId) => {
      (['porsche-911', 'mustang-65'] as CarModelId[]).forEach((slotId) => {
        const isCurrent = activeId === slotId;
        const custom = refs.customRigs[slotId];
        const builtin = refs.builtinRigs[slotId];
        if (custom) {
          builtin.root.visible = false;
          custom.root.visible = isCurrent;
        } else {
          builtin.root.visible = isCurrent;
        }
      });
    };

    const prevId = prevModelIdRef.current;
    if (prevId === modelId) {
      activeModelIdRef.current = modelId;
      applyVisibilityFor(modelId);
      refs.requestRender();
      return;
    }

    prevModelIdRef.current = modelId;

    const tl = gsap.timeline({ onUpdate: refs.requestRender });

    tl.to(refs.animState, {
      switchOffsetX: -4.8,
      duration: 0.42,
      ease: 'power2.in',
      onUpdate: () => {
        refs.activeRigs[prevId].setWheelSpin(-0.08);
      },
      onComplete: () => {
        activeModelIdRef.current = modelId;
        applyVisibilityFor(modelId);
        refs.activeRigs[modelId].root.rotation.y = refs.animState.carRotY;
        refs.animState.switchOffsetX = 4.8;
      },
    }).to(refs.animState, {
      switchOffsetX: 0,
      duration: 0.72,
      ease: 'power3.out',
      onUpdate: () => {
        refs.activeRigs[modelId].setWheelSpin(-0.07);
      },
    });

    return () => {
      tl.kill();
      activeModelIdRef.current = modelId;
      applyVisibilityFor(modelId);
      refs.animState.switchOffsetX = 0;
    };
  }, [modelId]);

  // GSAP Camera & Car Choreography
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const { camera, controls, animState, requestRender } = refs;
    controls.enabled = isOrbitMode;

    if (isOrbitMode) {
      requestRender();
      return;
    }

    let pose = SECTION_POSES[section];
    if (section === 'details') {
      const hotspots = CAR_MODELS[modelId].detailHotspots;
      const hotspot =
        hotspots.find((h) => h.id === activeHotspotId) || hotspots[0];
      pose = {
        camPos: hotspot.cameraPose.pos,
        camTarget: hotspot.cameraPose.target,
        carRotY: hotspot.cameraPose.carRotY,
        carPosX: 0,
        sketchOpacity: 0.1,
        spoiler: spoilerOpen ? 1.0 : 0.65,
      };
    }

    const tl = gsap.timeline({
      defaults: { duration: 1.2, ease: 'power3.inOut' },
      onUpdate: requestRender,
    });

    tl.to(
      camera.position,
      {
        x: pose.camPos[0],
        y: pose.camPos[1],
        z: pose.camPos[2],
      },
      0
    )
      .to(
        controls.target,
        {
          x: pose.camTarget[0],
          y: pose.camTarget[1],
          z: pose.camTarget[2],
        },
        0
      )
      .to(
        animState,
        {
          carRotY: pose.carRotY,
          carPosX: pose.carPosX,
          sketchOpacity: pose.sketchOpacity,
          spoiler: spoilerOpen ? 1.0 : pose.spoiler,
        },
        0
      );

    return () => {
      tl.kill();
    };
  }, [modelId, section, activeHotspotId, isOrbitMode, spoilerOpen]);

  // Intro Car Glide Entry Animation
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !introComplete) return;

    const { animState, activeRigs, requestRender } = refs;
    const activeRig = activeRigs[activeModelIdRef.current];
    activeRig.root.position.z = -0.3;
    animState.carPosX = -2.2;
    requestRender();

    const tween = gsap.to(animState, {
      carPosX: 0,
      duration: 1.35,
      ease: 'power3.out',
      onUpdate: () => {
        activeRig.setWheelSpin(-0.045);
        requestRender();
      },
    });

    const zTween = gsap.to(activeRig.root.position, {
      z: 0,
      duration: 1.35,
      ease: 'power3.out',
      onUpdate: requestRender,
    });

    return () => {
      tween.kill();
      zTween.kill();
    };
  }, [introComplete]);

  // GSAP Morph Target Animation for Body Variants
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;

    const targetWeights =
      bodyVariant === 'coupe'
        ? { coupeW: 1, cabrioW: 0, targaW: 0 }
        : bodyVariant === 'cabriolet'
        ? { coupeW: 0, cabrioW: 1, targaW: 0 }
        : { coupeW: 0, cabrioW: 0, targaW: 1 };

    const tween = gsap.to(refs.animState, {
      ...targetWeights,
      duration: 0.95,
      ease: 'power2.inOut',
      onUpdate: refs.requestRender,
    });

    return () => {
      tween.kill();
    };
  }, [bodyVariant, modelId]);

  // Smooth Paint Finish Color Transition
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const finishes = CAR_MODELS[modelId].paintFinishes;
    const finish = finishes.find((p) => p.id === paintId) || finishes[0];
    const targetColor = new THREE.Color(finish.hex);
    const activeRig = refs.activeRigs[modelId];

    const tl = gsap.timeline({
      defaults: { duration: 0.65, ease: 'power2.out' },
      onUpdate: refs.requestRender,
    });

    tl.to(
      activeRig.bodyMaterial.color,
      {
        r: targetColor.r,
        g: targetColor.g,
        b: targetColor.b,
      },
      0
    ).to(
      activeRig.bodyMaterial,
      {
        metalness: finish.metalness,
        roughness: finish.roughness,
      },
      0
    );

    return () => {
      tl.kill();
    };
  }, [paintId, modelId]);

  // Headlight Glow Toggle
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const activeRig = refs.activeRigs[modelId];
    const intensity = lightsOn || section === 'dynamics' ? 2.2 : 1.1;
    const tween = gsap.to(activeRig.headlightGlowMat, {
      emissiveIntensity: intensity,
      duration: 0.4,
      onUpdate: refs.requestRender,
    });
    return () => {
      tween.kill();
    };
  }, [lightsOn, section, modelId]);

  return (
    <div
      ref={mountRef}
      className={`absolute inset-0 w-full h-full ${
        isOrbitMode ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
      }`}
      aria-label={`Interactive 3D model of ${CAR_MODELS[modelId].shortName}`}
    />
  );
};
