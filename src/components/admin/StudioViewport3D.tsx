import React, { useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { buildPlaceableModel, createFarmMaterials, FarmMaterials } from '../../game/models';
import { createProceduralTextures, ProceduralTextures } from '../../game/textures';
import { supportsHalfFloatRenderTarget } from '../../game/webglGuard';
import { PlaceableKind } from '../../game/types';
import {
  applyExternalModelPresentation,
  ensureExternalModelLoaded,
  getCachedExternalModel,
} from '../../game/studioModelStore';
import { STUDIO_MODEL_TILE_SIZE, STUDIO_MODELS_READY_EVENT } from '../../shared/studioModelSpecs';
import {
  buildStudioThreeGroup,
  StudioAsset,
  StudioBuiltModel,
  StudioShadingMode,
} from '../../shared/studioAssets';

export type StudioTransformMode = 'translate' | 'rotate' | 'scale';
export type StudioTransformSpace = 'world' | 'local';
export type StudioViewportBg = 'studio_dark' | 'studio_light' | 'sunny_meadow' | 'sunset';
export type StudioCameraPreset = 'iso' | 'front' | 'back' | 'side' | 'top' | 'reset';

export interface StudioViewportHandle {
  captureThumbnail: () => string | null;
  captureHighResPng: () => string | null;
  setCameraPreset: (preset: StudioCameraPreset) => void;
  focusSelection: () => void;
  exportGlb: () => Promise<Blob>;
  exportGltf: () => Promise<string>;
  exportObj: () => string;
  exportStl: () => string;
}

export interface StudioStats {
  partCount: number;
  triangles: number;
  boundsSize: [number, number, number];
  minY: number;
  lightCount: number;
}

interface StudioViewportProps {
  asset: StudioAsset | null;
  inspectKind?: PlaceableKind | null;
  selectedPartId: string | null;
  onSelectPart: (partId: string | null) => void;
  onTransformPart: (
    partId: string,
    next: {
      position: [number, number, number];
      rotationDeg: [number, number, number];
      scale: [number, number, number];
    }
  ) => void;
  transformMode: StudioTransformMode;
  transformSpace: StudioTransformSpace;
  snapStep: number;
  showGrid: boolean;
  showAxes: boolean;
  shadingMode: StudioShadingMode;
  explodedAmount: number;
  exposure: number;
  autoRotate: boolean;
  animatePreview: boolean;
  bgPreset: StudioViewportBg;
  footprint?: [number, number];
  onStats?: (stats: StudioStats) => void;
}

const BG_COLORS: Record<
  StudioViewportBg,
  {
    bg: number;
    fog: number;
    ground: number;
    gridA: number;
    gridB: number;
    hemiSky: number;
    hemiGround: number;
    sun: number;
    sunInt: number;
  }
> = {
  studio_dark: {
    bg: 0x181f2a,
    fog: 0x181f2a,
    ground: 0x202938,
    gridA: 0x475569,
    gridB: 0x2c3749,
    hemiSky: 0xbfd8ff,
    hemiGround: 0x262e3d,
    sun: 0xfff5e0,
    sunInt: 2.35,
  },
  studio_light: {
    bg: 0xe6edf5,
    fog: 0xe6edf5,
    ground: 0xd8e1eb,
    gridA: 0x8ea0b5,
    gridB: 0xc2cedb,
    hemiSky: 0xffffff,
    hemiGround: 0x9aa6b2,
    sun: 0xfff8ea,
    sunInt: 2.2,
  },
  sunny_meadow: {
    bg: 0x9ad5f5,
    fog: 0xbce6fb,
    ground: 0x6ea64b,
    gridA: 0x4b7f30,
    gridB: 0x5c943c,
    hemiSky: 0xaad9ff,
    hemiGround: 0x3b5c22,
    sun: 0xfff0c8,
    sunInt: 2.55,
  },
  sunset: {
    bg: 0x3d2e4f,
    fog: 0x5c3c55,
    ground: 0x3b313d,
    gridA: 0x9d6b7d,
    gridB: 0x563f54,
    hemiSky: 0xffb38a,
    hemiGround: 0x2c2033,
    sun: 0xff9e5e,
    sunInt: 2.4,
  },
};

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
    }
    const base = String(gl.getParameter(gl.RENDERER) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(base);
  } catch {
    return false;
  }
}

export const StudioViewport3D = React.forwardRef<StudioViewportHandle, StudioViewportProps>(
  (
    {
      asset,
      inspectKind = null,
      selectedPartId,
      onSelectPart,
      onTransformPart,
      transformMode,
      transformSpace,
      snapStep,
      showGrid,
      showAxes,
      shadingMode,
      explodedAmount,
      exposure,
      autoRotate,
      animatePreview,
      bgPreset,
      footprint = [1, 1],
      onStats,
    },
    ref
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [externalReadyTick, setExternalReadyTick] = React.useState(0);
    useEffect(() => {
      const onReady = () => setExternalReadyTick((n) => n + 1);
      window.addEventListener(STUDIO_MODELS_READY_EVENT, onReady);
      return () => window.removeEventListener(STUDIO_MODELS_READY_EVENT, onReady);
    }, []);
    const propsRef = useRef({
      onSelectPart,
      onTransformPart,
      onStats,
      selectedPartId,
      inspectKind,
      animatePreview,
      autoRotate,
      explodedAmount,
    });
    propsRef.current = {
      onSelectPart,
      onTransformPart,
      onStats,
      selectedPartId,
      inspectKind,
      animatePreview,
      autoRotate,
      explodedAmount,
    };

    const sceneRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      transform: TransformControls;
      transformHelper: THREE.Object3D;
      grid: THREE.GridHelper;
      axes: THREE.AxesHelper;
      footprintBox: THREE.LineSegments;
      ground: THREE.Mesh;
      groundMat: THREE.MeshStandardMaterial;
      hemi: THREE.HemisphereLight;
      sun: THREE.DirectionalLight;
      rim: THREE.DirectionalLight;
      modelRoot: THREE.Group;
      boxHelper: THREE.BoxHelper | null;
      built: StudioBuiltModel | null;
      inspectedGroup: THREE.Group | null;
      textures: ProceduralTextures | null;
      mats: FarmMaterials | null;
      pmrem: THREE.PMREMGenerator | null;
      envRT: THREE.WebGLRenderTarget | null;
      isSoftwareGl: boolean;
      rafId: number;
      animRafId: number;
      elapsed: number;
      lastFrameMs: number;
      requestRender: () => void;
      disposeModel: () => void;
      syncSelectionHelper: (partId: string | null) => void;
      applyCameraPreset: (preset: StudioCameraPreset) => void;
      focusSelection: () => void;
      disposed: boolean;
    } | null>(null);

    const _raycaster = useRef(new THREE.Raycaster());
    const _pointer = useRef(new THREE.Vector2());
    const _downXY = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
    const _box = useRef(new THREE.Box3());
    const _size = useRef(new THREE.Vector3());
    const _center = useRef(new THREE.Vector3());

    const renderCleanCanvas = (targetW: number, targetH: number): string | null => {
      const s = sceneRef.current;
      if (!s || s.disposed) return null;
      const prevGrid = s.grid.visible;
      const prevAxes = s.axes.visible;
      const prevFoot = s.footprintBox.visible;
      const prevHelper = s.boxHelper ? s.boxHelper.visible : false;
      const prevTransform = s.transformHelper.visible;
      s.grid.visible = false;
      s.axes.visible = false;
      s.footprintBox.visible = false;
      if (s.boxHelper) s.boxHelper.visible = false;
      s.transformHelper.visible = false;
      s.renderer.render(s.scene, s.camera);
      let dataUrl: string | null = null;
      try {
        const out = document.createElement('canvas');
        out.width = targetW;
        out.height = targetH;
        const ctx = out.getContext('2d');
        if (ctx) {
          ctx.drawImage(s.renderer.domElement, 0, 0, targetW, targetH);
          dataUrl = out.toDataURL('image/png', 0.92);
        } else {
          dataUrl = s.renderer.domElement.toDataURL('image/png');
        }
      } catch {
        dataUrl = null;
      }
      s.grid.visible = prevGrid;
      s.axes.visible = prevAxes;
      s.footprintBox.visible = prevFoot;
      if (s.boxHelper) s.boxHelper.visible = prevHelper;
      s.transformHelper.visible = prevTransform;
      s.requestRender();
      return dataUrl;
    };

    const getExportTarget = (): THREE.Object3D => {
      const s = sceneRef.current;
      if (!s) return new THREE.Group();
      return s.built?.group || s.inspectedGroup || s.modelRoot;
    };

    useImperativeHandle(ref, () => ({
      captureThumbnail: () => renderCleanCanvas(256, 192),
      captureHighResPng: () => renderCleanCanvas(800, 600),
      setCameraPreset: (preset) => sceneRef.current?.applyCameraPreset(preset),
      focusSelection: () => sceneRef.current?.focusSelection(),
      exportGlb: () =>
        new Promise<Blob>((resolve, reject) => {
          const target = getExportTarget();
          const exporter = new GLTFExporter();
          exporter.parse(
            target,
            (result) => {
              if (result instanceof ArrayBuffer) {
                resolve(new Blob([result], { type: 'model/gltf-binary' }));
              } else {
                resolve(new Blob([JSON.stringify(result, null, 2)], { type: 'model/gltf+json' }));
              }
            },
            (err) => reject(err),
            { binary: true }
          );
        }),
      exportGltf: () =>
        new Promise<string>((resolve, reject) => {
          const target = getExportTarget();
          const exporter = new GLTFExporter();
          exporter.parse(
            target,
            (result) => resolve(JSON.stringify(result, null, 2)),
            (err) => reject(err),
            { binary: false }
          );
        }),
      exportObj: () => {
        const exporter = new OBJExporter();
        return exporter.parse(getExportTarget());
      },
      exportStl: () => {
        const exporter = new STLExporter();
        return String(exporter.parse(getExportTarget(), { binary: false }));
      },
    }));

    // Initialize WebGL renderer, scene, lights, controls ONCE
    useEffect(() => {
      const mount = mountRef.current;
      if (!mount) return;
      const w = Math.max(240, mount.clientWidth || 640);
      const h = Math.max(240, mount.clientHeight || 420);

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'default',
        preserveDrawingBuffer: false,
      });
      const gl = renderer.getContext();
      const isSoftwareGl = detectSoftwareGl(gl);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      mount.innerHTML = '';
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(BG_COLORS.studio_dark.bg);
      scene.fog = new THREE.Fog(BG_COLORS.studio_dark.fog, 14, 42);

      let pmrem: THREE.PMREMGenerator | null = null;
      let envRT: THREE.WebGLRenderTarget | null = null;
      if (supportsHalfFloatRenderTarget(gl)) {
        pmrem = new THREE.PMREMGenerator(renderer);
        envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envRT.texture;
      }
      (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = 0.65;

      const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
      camera.position.set(3.4, 2.7, 3.8);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.autoRotateSpeed = 2.0;
      controls.target.set(0, 0.85, 0);
      controls.minDistance = 0.8;
      controls.maxDistance = 26;
      controls.maxPolarAngle = Math.PI * 0.495;
      controls.update();

      const transform = new TransformControls(camera, renderer.domElement);
      transform.setSize(0.8);
      const transformHelper = transform.getHelper();
      scene.add(transformHelper);

      const hemi = new THREE.HemisphereLight(
        BG_COLORS.studio_dark.hemiSky,
        BG_COLORS.studio_dark.hemiGround,
        0.72
      );
      scene.add(hemi);

      const sun = new THREE.DirectionalLight(BG_COLORS.studio_dark.sun, BG_COLORS.studio_dark.sunInt);
      sun.position.set(5, 8, 5);
      sun.castShadow = !isSoftwareGl;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 0.5;
      sun.shadow.camera.far = 26;
      const sd = 5;
      sun.shadow.camera.left = -sd;
      sun.shadow.camera.right = sd;
      sun.shadow.camera.top = sd;
      sun.shadow.camera.bottom = -sd;
      sun.shadow.bias = -0.0005;
      scene.add(sun);

      const rim = new THREE.DirectionalLight(0x8ec5ff, 0.55);
      rim.position.set(-5, 3.5, -5);
      scene.add(rim);

      const groundGeo = new THREE.PlaneGeometry(40, 40);
      const groundMat = new THREE.MeshStandardMaterial({
        color: BG_COLORS.studio_dark.ground,
        roughness: 0.94,
        metalness: 0.02,
      });
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.004;
      ground.receiveShadow = true;
      scene.add(ground);

      const grid = new THREE.GridHelper(12, 12, BG_COLORS.studio_dark.gridA, BG_COLORS.studio_dark.gridB);
      grid.position.y = 0.001;
      const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
      gridMats.forEach((m) => {
        m.polygonOffset = true;
        m.polygonOffsetFactor = -1;
      });
      scene.add(grid);

      const axes = new THREE.AxesHelper(1.8);
      axes.position.y = 0.006;
      scene.add(axes);

      const footGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 0.04, 1));
      const footMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
      const footprintBox = new THREE.LineSegments(footGeo, footMat);
      footprintBox.position.y = 0.02;
      scene.add(footprintBox);

      const modelRoot = new THREE.Group();
      scene.add(modelRoot);

      const handle = {
        renderer,
        scene,
        camera,
        controls,
        transform,
        transformHelper,
        grid,
        axes,
        footprintBox,
        ground,
        groundMat,
        hemi,
        sun,
        rim,
        modelRoot,
        boxHelper: null as THREE.BoxHelper | null,
        built: null as StudioBuiltModel | null,
        inspectedGroup: null as THREE.Group | null,
        textures: null as ProceduralTextures | null,
        mats: null as FarmMaterials | null,
        pmrem,
        envRT,
        isSoftwareGl,
        rafId: 0,
        animRafId: 0,
        elapsed: 0,
        lastFrameMs: performance.now(),
        disposed: false,
        requestRender: () => {
          if (handle.disposed || handle.rafId) return;
          const renderFrame = () => {
            handle.rafId = 0;
            if (handle.disposed) return;
            const moved = controls.enableDamping || controls.autoRotate ? controls.update() : false;
            if (handle.boxHelper && handle.boxHelper.visible) {
              handle.boxHelper.update();
            }
            renderer.render(scene, camera);
            if (isSoftwareGl) {
              const ctx = renderer.getContext() as WebGL2RenderingContext;
              if (typeof ctx.fenceSync === 'function') {
                const sync = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
                ctx.flush();
                if (sync) ctx.deleteSync(sync);
              }
            }
            if (moved && !handle.disposed) {
              handle.rafId = requestAnimationFrame(renderFrame);
            }
          };
          handle.rafId = requestAnimationFrame(renderFrame);
        },
        disposeModel: () => {
          transform.detach();
          if (handle.boxHelper) {
            scene.remove(handle.boxHelper);
            handle.boxHelper.geometry.dispose();
            (handle.boxHelper.material as THREE.Material).dispose();
            handle.boxHelper = null;
          }
          if (handle.built) {
            modelRoot.remove(handle.built.group);
            handle.built.dispose();
            handle.built = null;
          }
          if (handle.inspectedGroup) {
            modelRoot.remove(handle.inspectedGroup);
            handle.inspectedGroup.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                (obj as THREE.Mesh).geometry?.dispose();
              }
            });
            handle.inspectedGroup = null;
          }
        },
        syncSelectionHelper: (partId: string | null) => {
          if (handle.boxHelper) {
            scene.remove(handle.boxHelper);
            handle.boxHelper.geometry.dispose();
            (handle.boxHelper.material as THREE.Material).dispose();
            handle.boxHelper = null;
          }
          transform.detach();
          if (propsRef.current.inspectKind || propsRef.current.explodedAmount > 0.01 || !partId || !handle.built) {
            handle.requestRender();
            return;
          }
          const mesh = handle.built.partMeshes.get(partId);
          if (!mesh) {
            handle.requestRender();
            return;
          }
          const helper = new THREE.BoxHelper(mesh, 0x38bdf8);
          scene.add(helper);
          handle.boxHelper = helper;
          if (!mesh.userData.studioPartLocked && mesh.visible) {
            transform.attach(mesh);
          }
          handle.requestRender();
        },
        applyCameraPreset: (preset: StudioCameraPreset) => {
          const target = new THREE.Vector3(0, 0.85, 0);
          if (handle.modelRoot.children.length > 0) {
            _box.current.setFromObject(handle.modelRoot);
            if (!_box.current.isEmpty()) {
              _box.current.getCenter(_center.current);
              target.copy(_center.current);
            }
          }
          const dist = Math.max(3.2, (_box.current.getSize(_size.current).length() || 2.2) * 1.65);
          if (preset === 'front') camera.position.set(target.x, target.y + 0.15, target.z + dist);
          else if (preset === 'back') camera.position.set(target.x, target.y + 0.15, target.z - dist);
          else if (preset === 'side') camera.position.set(target.x + dist, target.y + 0.15, target.z);
          else if (preset === 'top') camera.position.set(target.x, target.y + dist * 1.15, target.z + 0.01);
          else camera.position.set(target.x + dist * 0.72, target.y + dist * 0.56, target.z + dist * 0.78);
          controls.target.copy(target);
          controls.update();
          handle.requestRender();
        },
        focusSelection: () => {
          const pid = propsRef.current.selectedPartId;
          const obj = (pid && handle.built?.partMeshes.get(pid)) || handle.modelRoot;
          _box.current.setFromObject(obj);
          if (_box.current.isEmpty()) return;
          _box.current.getCenter(_center.current);
          _box.current.getSize(_size.current);
          const dist = Math.max(1.8, _size.current.length() * 1.8);
          const dir = camera.position.clone().sub(controls.target).normalize();
          controls.target.copy(_center.current);
          camera.position.copy(_center.current).addScaledVector(dir, dist);
          controls.update();
          handle.requestRender();
        },
      };

      sceneRef.current = handle;

      const onControlChange = () => handle.requestRender();
      controls.addEventListener('change', onControlChange);

      const onDraggingChanged = (e: { value: unknown }) => {
        controls.enabled = !e.value;
        if (!e.value) {
          const attached = transform.object as THREE.Mesh | undefined;
          const pid = attached?.userData?.studioPartId as string | undefined;
          if (attached && pid) {
            propsRef.current.onTransformPart(pid, {
              position: [
                Number(attached.position.x.toFixed(3)),
                Number(attached.position.y.toFixed(3)),
                Number(attached.position.z.toFixed(3)),
              ],
              rotationDeg: [
                Number(THREE.MathUtils.radToDeg(attached.rotation.x).toFixed(1)),
                Number(THREE.MathUtils.radToDeg(attached.rotation.y).toFixed(1)),
                Number(THREE.MathUtils.radToDeg(attached.rotation.z).toFixed(1)),
              ],
              scale: [
                Number(Math.max(0.04, attached.scale.x).toFixed(3)),
                Number(Math.max(0.04, attached.scale.y).toFixed(3)),
                Number(Math.max(0.04, attached.scale.z).toFixed(3)),
              ],
            });
          }
        }
        handle.requestRender();
      };
      transform.addEventListener('dragging-changed', onDraggingChanged);
      transform.addEventListener('objectChange', onControlChange);

      const onPointerDown = (ev: PointerEvent) => {
        _downXY.current = { x: ev.clientX, y: ev.clientY };
      };
      const onPointerUp = (ev: PointerEvent) => {
        if (propsRef.current.inspectKind || !handle.built) return;
        const dx = ev.clientX - _downXY.current.x;
        const dy = ev.clientY - _downXY.current.y;
        if (Math.hypot(dx, dy) > 5) return;
        const rect = renderer.domElement.getBoundingClientRect();
        _pointer.current.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.current.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        _raycaster.current.setFromCamera(_pointer.current, camera);
        const meshes = Array.from(handle.built.partMeshes.values()).filter((m) => m.visible);
        const hits = _raycaster.current.intersectObjects(meshes, false);
        if (hits.length > 0) {
          const pid = hits[0].object.userData.studioPartId as string | undefined;
          if (pid) propsRef.current.onSelectPart(pid);
        }
      };
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      const resizeObs = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry || handle.disposed) return;
        const nw = Math.max(200, Math.round(entry.contentRect.width));
        const nh = Math.max(200, Math.round(entry.contentRect.height));
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh, false);
        handle.requestRender();
      });
      resizeObs.observe(mount);

      handle.requestRender();

      return () => {
        handle.disposed = true;
        resizeObs.disconnect();
        cancelAnimationFrame(handle.rafId);
        cancelAnimationFrame(handle.animRafId);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        controls.removeEventListener('change', onControlChange);
        transform.removeEventListener('dragging-changed', onDraggingChanged);
        transform.removeEventListener('objectChange', onControlChange);
        handle.disposeModel();
        transform.dispose();
        controls.dispose();
        groundGeo.dispose();
        groundMat.dispose();
        footGeo.dispose();
        footMat.dispose();
        handle.mats?.dispose();
        handle.textures?.dispose();
        envRT?.dispose();
        pmrem?.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) {
          mount.removeChild(renderer.domElement);
        }
        sceneRef.current = null;
      };
    }, []);

    // Rebuild Studio asset or inspected built-in game model
    useEffect(() => {
      const s = sceneRef.current;
      if (!s || s.disposed) return;
      s.disposeModel();

      if (inspectKind) {
        if (!s.textures) s.textures = createProceduralTextures(2);
        if (!s.mats) s.mats = createFarmMaterials(s.textures);
        const built = buildPlaceableModel(inspectKind, s.mats);
        s.inspectedGroup = built;
        s.modelRoot.add(built);

        let parts = 0;
        let tris = 0;
        built.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            parts += 1;
            const g = m.geometry;
            tris += g.index ? g.index.count / 3 : (g.attributes.position?.count || 0) / 3;
            m.castShadow = !s.isSoftwareGl;
            m.receiveShadow = true;
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mm) => {
              if ('wireframe' in mm) {
                (mm as THREE.MeshStandardMaterial).wireframe = shadingMode === 'wireframe';
              }
            });
          }
        });
        _box.current.setFromObject(built);
        _box.current.getSize(_size.current);
        propsRef.current.onStats?.({
          partCount: parts,
          triangles: Math.round(tris),
          boundsSize: [
            Number(_size.current.x.toFixed(2)),
            Number(_size.current.y.toFixed(2)),
            Number(_size.current.z.toFixed(2)),
          ],
          minY: Number((_box.current.isEmpty() ? 0 : _box.current.min.y).toFixed(3)),
          lightCount: 0,
        });
        s.applyCameraPreset('iso');
      } else if (asset?.externalModel) {
        const extMeta = asset.externalModel;
        const cached = getCachedExternalModel(extMeta.storageKey);
        if (cached) {
          const { wrapper, materials } = applyExternalModelPresentation(cached, extMeta, {
            shadingMode,
          });
          s.built = {
            group: wrapper,
            partMeshes: new Map(),
            animatedEntries: [],
            pointLights: [],
            triangleCount: extMeta.triangles,
            dispose: () => {
              materials.forEach((m) => m.dispose());
            },
          };
          s.modelRoot.add(wrapper);
          _box.current.setFromObject(wrapper);
          _box.current.getSize(_size.current);
          propsRef.current.onStats?.({
            partCount: extMeta.meshCount || 1,
            triangles: extMeta.triangles,
            boundsSize: [
              Number(_size.current.x.toFixed(2)),
              Number(_size.current.y.toFixed(2)),
              Number(_size.current.z.toFixed(2)),
            ],
            minY: Number((_box.current.isEmpty() ? 0 : _box.current.min.y).toFixed(3)),
            lightCount: 0,
          });
        } else {
          const placeholderGroup = new THREE.Group();
          const phGeo = new THREE.BoxGeometry(
            Math.max(0.4, extMeta.fittedSize[0]),
            Math.max(0.4, extMeta.fittedSize[1]),
            Math.max(0.4, extMeta.fittedSize[2])
          );
          const phMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            wireframe: true,
            transparent: true,
            opacity: 0.65,
          });
          const phMesh = new THREE.Mesh(phGeo, phMat);
          phMesh.position.y = Math.max(0.4, extMeta.fittedSize[1]) / 2;
          placeholderGroup.add(phMesh);
          s.built = {
            group: placeholderGroup,
            partMeshes: new Map(),
            animatedEntries: [],
            pointLights: [],
            triangleCount: extMeta.triangles,
            dispose: () => {
              phGeo.dispose();
              phMat.dispose();
            },
          };
          s.modelRoot.add(placeholderGroup);
          void ensureExternalModelLoaded(extMeta.storageKey);
        }
        s.syncSelectionHelper(null);
      } else if (asset) {
        const built = buildStudioThreeGroup(asset, {
          selectedPartId,
          shadingMode,
          explodedAmount,
        });
        s.built = built;
        s.modelRoot.add(built.group);
        _box.current.setFromObject(built.group);
        _box.current.getSize(_size.current);
        propsRef.current.onStats?.({
          partCount: asset.parts.length,
          triangles: built.triangleCount,
          boundsSize: [
            Number(_size.current.x.toFixed(2)),
            Number(_size.current.y.toFixed(2)),
            Number(_size.current.z.toFixed(2)),
          ],
          minY: Number((_box.current.isEmpty() ? 0 : _box.current.min.y).toFixed(3)),
          lightCount: built.pointLights.length,
        });
        s.syncSelectionHelper(selectedPartId);
      }
      s.requestRender();
    }, [asset, inspectKind, shadingMode, explodedAmount, externalReadyTick]);

    // Sync selection gizmo
    useEffect(() => {
      const s = sceneRef.current;
      if (!s || s.disposed) return;
      s.syncSelectionHelper(selectedPartId);
    }, [selectedPartId, explodedAmount]);

    // Sync transform mode, space & snap
    useEffect(() => {
      const s = sceneRef.current;
      if (!s || s.disposed) return;
      s.transform.setMode(transformMode);
      s.transform.setSpace(transformSpace);
      s.transform.setTranslationSnap(snapStep > 0 ? snapStep : null);
      s.transform.setRotationSnap(snapStep > 0 ? THREE.MathUtils.degToRad(snapStep >= 0.25 ? 45 : snapStep >= 0.1 ? 15 : 5) : null);
      s.transform.setScaleSnap(snapStep > 0 ? snapStep : null);
      s.requestRender();
    }, [transformMode, transformSpace, snapStep]);

    // Sync visibility helpers, exposure, autoRotate & background presets
    useEffect(() => {
      const s = sceneRef.current;
      if (!s || s.disposed) return;
      const cfg = BG_COLORS[bgPreset];
      s.scene.background = new THREE.Color(cfg.bg);
      s.scene.fog = new THREE.Fog(cfg.fog, 14, 42);
      s.groundMat.color.setHex(cfg.ground);
      s.hemi.color.setHex(cfg.hemiSky);
      s.hemi.groundColor.setHex(cfg.hemiGround);
      s.sun.color.setHex(cfg.sun);
      s.sun.intensity = cfg.sunInt;
      s.renderer.toneMappingExposure = exposure;
      s.controls.autoRotate = autoRotate && !s.isSoftwareGl;
      s.grid.visible = showGrid;
      s.axes.visible = showAxes;
      s.footprintBox.visible = showGrid;
      const tileUnit = asset?.externalModel ? STUDIO_MODEL_TILE_SIZE : 1;
      s.footprintBox.scale.set(
        Math.max(1, footprint[0]) * tileUnit,
        1,
        Math.max(1, footprint[1]) * tileUnit
      );
      s.requestRender();
    }, [bgPreset, showGrid, showAxes, footprint, exposure, autoRotate, asset?.externalModel]);

    // Live animation & turntable loop (only runs while toggled ON)
    useEffect(() => {
      const s = sceneRef.current;
      if (!s || s.disposed) return;
      cancelAnimationFrame(s.animRafId);
      const shouldLoop =
        !s.isSoftwareGl &&
        ((animatePreview && !inspectKind && (s.built?.animatedEntries.length || 0) > 0) ||
          autoRotate);
      if (!shouldLoop) {
        if (s.built) {
          for (const entry of s.built.animatedEntries) {
            entry.mesh.position.copy(entry.basePos);
            entry.mesh.rotation.copy(entry.baseRot);
            entry.mesh.scale.copy(entry.baseScale);
          }
        }
        s.requestRender();
        return;
      }
      s.lastFrameMs = performance.now();
      let active = true;
      const tick = (now: number) => {
        if (!active || s.disposed) return;
        const dt = Math.min(0.05, (now - s.lastFrameMs) / 1000);
        s.lastFrameMs = now;
        s.elapsed += dt;
        if (propsRef.current.autoRotate) {
          s.controls.update();
        }
        if (propsRef.current.animatePreview && s.built) {
          for (const entry of s.built.animatedEntries) {
            if (entry.anim.spinX) entry.mesh.rotation.x += entry.anim.spinX * dt;
            if (entry.anim.spinY) entry.mesh.rotation.y += entry.anim.spinY * dt;
            if (entry.anim.spinZ) entry.mesh.rotation.z += entry.anim.spinZ * dt;
            if (entry.anim.bobAmp && entry.anim.bobAmp > 0) {
              entry.mesh.position.y =
                entry.baseY + Math.sin(s.elapsed * (entry.anim.bobSpeed || 2.2)) * entry.anim.bobAmp;
            }
            if (entry.anim.pulseAmp && entry.anim.pulseAmp > 0) {
              const pulse = 1 + Math.sin(s.elapsed * (entry.anim.bobSpeed || 2.6)) * entry.anim.pulseAmp;
              entry.mesh.scale.set(
                entry.baseScale.x * pulse,
                entry.baseScale.y * pulse,
                entry.baseScale.z * pulse
              );
            }
          }
        }
        s.renderer.render(s.scene, s.camera);
        s.animRafId = requestAnimationFrame(tick);
      };
      s.animRafId = requestAnimationFrame(tick);
      return () => {
        active = false;
        cancelAnimationFrame(s.animRafId);
      };
    }, [animatePreview, autoRotate, inspectKind, asset]);

    return (
      <div
        ref={mountRef}
        className="w-full h-full min-h-[300px] select-none cursor-grab active:cursor-grabbing"
        data-testid="studio-3d-viewport"
      />
    );
  }
);

StudioViewport3D.displayName = 'StudioViewport3D';
