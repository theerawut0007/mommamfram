import * as THREE from 'three';
import { AMFLoader } from 'three/addons/loaders/AMFLoader.js';
import { ColladaLoader } from 'three/addons/loaders/ColladaLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { TDSLoader } from 'three/addons/loaders/TDSLoader.js';
import { ThreeMFLoader } from 'three/addons/loaders/3MFLoader.js';
import { USDZLoader } from 'three/addons/loaders/USDZLoader.js';
import { VRMLLoader } from 'three/addons/loaders/VRMLLoader.js';
import {
  classifyModelExtension,
  computeExternalModelFit,
  ExternalModelMeta,
  getFileExtension,
  STUDIO_MAX_MODEL_FILE_BYTES,
  STUDIO_MAX_MODEL_FILE_MB,
  STUDIO_MODELS_READY_EVENT,
  SupportedModelExt,
} from '../shared/studioModelSpecs';

const IDB_NAME = 'sunnyvale_studio_models_v1';
const IDB_STORE = 'models';
const IDB_VERSION = 1;

export interface StoredExternalModelBlob {
  storageKey: string;
  fileName: string;
  format: SupportedModelExt;
  buffer: ArrayBuffer;
  mtlText?: string;
  createdAtMs: number;
}

const parsedTemplateCache = new Map<string, THREE.Object3D>();
const loadingPromises = new Map<string, Promise<THREE.Object3D | null>>();

function openModelDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'storageKey' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveExternalModelRecord(record: StoredExternalModelBlob): Promise<boolean> {
  const db = await openModelDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getExternalModelRecord(storageKey: string): Promise<StoredExternalModelBlob | null> {
  const db = await openModelDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(storageKey);
      req.onsuccess = () => resolve((req.result as StoredExternalModelBlob | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteExternalModelRecord(storageKey: string): Promise<void> {
  parsedTemplateCache.delete(storageKey);
  loadingPromises.delete(storageKey);
  const db = await openModelDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(storageKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function makeDefaultStandardMaterial(hasVertexColors: boolean, colorHex = '#e2e8f0'): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hasVertexColors ? new THREE.Color('#ffffff') : new THREE.Color(colorHex),
    vertexColors: hasVertexColors,
    roughness: 0.68,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
}

function ensureGeometryAndMaterialStats(root: THREE.Object3D): { triangles: number; meshCount: number } {
  let triangles = 0;
  let meshCount = 0;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      meshCount += 1;
      const geo = mesh.geometry;
      if (geo) {
        if (!geo.attributes.normal) {
          geo.computeVertexNormals();
        }
        const tris = geo.index ? geo.index.count / 3 : (geo.attributes.position?.count || 0) / 3;
        triangles += Math.round(tris);
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (!mesh.material) {
        mesh.material = makeDefaultStandardMaterial(Boolean(geo?.attributes.color));
      }
    }
  });
  return { triangles, meshCount };
}

function arrayBufferToText(buf: ArrayBuffer): string {
  return new TextDecoder('utf-8').decode(buf);
}

/**
 * Parses any supported 3D model format into a normalized Three.js Object3D
 * entirely in the browser using Three.js addons.
 */
export async function parseExternalModelBuffer(
  format: SupportedModelExt,
  buffer: ArrayBuffer,
  options?: {
    mtlText?: string;
    fileName?: string;
  }
): Promise<THREE.Object3D> {
  if (format === 'glb' || format === 'gltf') {
    const loader = new GLTFLoader();
    return await new Promise<THREE.Object3D>((resolve, reject) => {
      loader.parse(
        buffer,
        '',
        (gltf) => {
          resolve(gltf.scene || gltf.scenes[0] || new THREE.Group());
        },
        (err) => reject(err)
      );
    });
  }

  if (format === 'obj') {
    const text = arrayBufferToText(buffer);
    const loader = new OBJLoader();
    if (options?.mtlText) {
      try {
        const mtlLoader = new MTLLoader();
        const materials = mtlLoader.parse(options.mtlText, '');
        materials.preload();
        loader.setMaterials(materials);
      } catch {
        // Proceed with default material if companion .mtl has unsupported syntax
      }
    }
    const obj = loader.parse(text);
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (!mesh.material || (Array.isArray(mesh.material) && mesh.material.length === 0)) {
          mesh.material = makeDefaultStandardMaterial(Boolean(mesh.geometry?.attributes.color));
        }
      }
    });
    return obj;
  }

  if (format === 'fbx') {
    const loader = new FBXLoader();
    return loader.parse(buffer, '');
  }

  if (format === 'stl') {
    const loader = new STLLoader();
    const geo = loader.parse(buffer);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const hasColors = Boolean(geo.attributes.color);
    const mesh = new THREE.Mesh(geo, makeDefaultStandardMaterial(hasColors, '#cbd5e1'));
    const group = new THREE.Group();
    group.add(mesh);
    return group;
  }

  if (format === 'dae') {
    const loader = new ColladaLoader();
    const res = loader.parse(arrayBufferToText(buffer), '');
    return res?.scene || new THREE.Group();
  }

  if (format === 'ply') {
    const loader = new PLYLoader();
    const geo = loader.parse(buffer);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const hasColors = Boolean(geo.attributes.color);
    const mesh = new THREE.Mesh(geo, makeDefaultStandardMaterial(hasColors, '#d6d3d1'));
    const group = new THREE.Group();
    group.add(mesh);
    return group;
  }

  if (format === '3mf') {
    const loader = new ThreeMFLoader();
    return loader.parse(buffer);
  }

  if (format === '3ds') {
    const loader = new TDSLoader();
    return loader.parse(buffer, '');
  }

  if (format === 'amf') {
    const loader = new AMFLoader();
    return loader.parse(buffer);
  }

  if (format === 'wrl' || format === 'vrml') {
    const loader = new VRMLLoader();
    return loader.parse(arrayBufferToText(buffer), '');
  }

  if (format === 'usdz') {
    const loader = new USDZLoader();
    return loader.parse(buffer);
  }

  throw new Error(`Unsupported 3D model format: .${format}`);
}

export interface ImportedModelResult {
  meta: ExternalModelMeta;
  previewObject: THREE.Object3D;
}

/**
 * Validates, parses, measures, converts axis if needed, auto-fits to footprint,
 * and saves an uploaded 3D model (plus optional companion .mtl) into IndexedDB.
 */
export async function importExternalModelFiles(
  files: FileList | File[],
  footprint: [number, number],
  options?: {
    convertZUp?: boolean;
    autoFit?: boolean;
    manualScale?: number;
    useTileScale?: boolean;
    margin?: number;
  }
): Promise<ImportedModelResult> {
  const list = Array.from(files);
  if (list.length === 0) {
    throw new Error('กรุณาเลือกไฟล์โมเดล 3 มิติ');
  }

  // Locate primary model file and optional companion .mtl file
  let primaryFile: File | null = null;
  let primaryExt: SupportedModelExt | null = null;
  let mtlFile: File | null = null;

  for (const f of list) {
    const ext = getFileExtension(f.name);
    if (ext === 'mtl' && !mtlFile) {
      mtlFile = f;
      continue;
    }
    const cls = classifyModelExtension(f.name);
    if (cls.supported && !primaryFile) {
      primaryFile = f;
      primaryExt = cls.spec.ext;
    }
  }

  if (!primaryFile || !primaryExt) {
    const first = list[0];
    const cls = classifyModelExtension(first.name);
    if (!cls.supported && cls.nativeHint) {
      throw new Error(
        `ยังไม่รองรับไฟล์ ${cls.nativeHint.ext} (${cls.nativeHint.software}) โดยตรงในเบราว์เซอร์ — ${cls.nativeHint.exportTipTh}`
      );
    }
    throw new Error(
      `ไม่รองรับไฟล์ .${getFileExtension(first.name) || 'unknown'} — กรุณาใช้ .glb, .gltf, .fbx, .obj (+ .mtl), .dae, .stl, .ply, .3mf, .3ds, .amf, .wrl หรือ .usdz`
    );
  }

  if (primaryFile.size > STUDIO_MAX_MODEL_FILE_BYTES) {
    throw new Error(`ไฟล์มีขนาดใหญ่เกิน ${STUDIO_MAX_MODEL_FILE_MB} MB — กรุณาลดขนาด Texture หรือ Decimate ใน Blender`);
  }

  const buffer = await primaryFile.arrayBuffer();
  const mtlText = mtlFile ? await mtlFile.text() : undefined;
  const parsed = await parseExternalModelBuffer(primaryExt, buffer, {
    mtlText,
    fileName: primaryFile.name,
  });

  const cls = classifyModelExtension(primaryFile.name);
  const defaultZUp = cls.supported ? cls.spec.defaultZUp : false;
  const convertZUp = options?.convertZUp ?? defaultZUp;
  const rotationOffsetDeg: [number, number, number] = convertZUp ? [-90, 0, 0] : [0, 0, 0];

  const measureRoot = new THREE.Group();
  const cloneForMeasure = parsed.clone(true);
  if (convertZUp) {
    cloneForMeasure.rotation.set(THREE.MathUtils.degToRad(-90), 0, 0);
  }
  measureRoot.add(cloneForMeasure);
  measureRoot.updateMatrixWorld(true);

  const stats = ensureGeometryAndMaterialStats(measureRoot);
  const box = new THREE.Box3().setFromObject(measureRoot);
  const rawSize = new THREE.Vector3();
  const rawMin = new THREE.Vector3();
  if (box.isEmpty()) {
    rawSize.set(1, 1, 1);
    rawMin.set(-0.5, 0, -0.5);
  } else {
    box.getSize(rawSize);
    rawMin.copy(box.min);
  }

  const fit = computeExternalModelFit(
    [rawMin.x, rawMin.y, rawMin.z],
    [rawSize.x, rawSize.y, rawSize.z],
    footprint,
    {
      autoFit: options?.autoFit ?? true,
      manualScale: options?.manualScale,
      useTileScale: options?.useTileScale ?? true,
      margin: options?.margin,
    }
  );

  const storageKey = `ext_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const saved = await saveExternalModelRecord({
    storageKey,
    fileName: primaryFile.name,
    format: primaryExt,
    buffer,
    mtlText,
    createdAtMs: Date.now(),
  });
  if (!saved) {
    console.warn('IndexedDB unavailable — keeping imported model in memory cache for this session.');
  }

  parsedTemplateCache.set(storageKey, parsed);
  dispatchModelsReady(storageKey);

  const meta: ExternalModelMeta = {
    storageKey,
    fileName: primaryFile.name.slice(0, 80),
    format: primaryExt,
    fileSizeBytes: primaryFile.size,
    triangles: stats.triangles,
    meshCount: stats.meshCount,
    originalSize: [
      Number(rawSize.x.toFixed(3)),
      Number(rawSize.y.toFixed(3)),
      Number(rawSize.z.toFixed(3)),
    ],
    fittedSize: fit.fittedSize,
    scaleFactor: fit.scaleFactor,
    offset: fit.offset,
    rotationOffsetDeg,
    convertZUp,
    autoFit: options?.autoFit ?? true,
    importedAtMs: Date.now(),
  };

  return { meta, previewObject: parsed.clone(true) };
}

function dispatchModelsReady(storageKey: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(STUDIO_MODELS_READY_EVENT, { detail: { storageKey } }));
  }
}

export function getCachedExternalModel(storageKey: string): THREE.Object3D | null {
  const cached = parsedTemplateCache.get(storageKey);
  return cached ? cached.clone(true) : null;
}

export async function ensureExternalModelLoaded(storageKey: string): Promise<THREE.Object3D | null> {
  const cached = parsedTemplateCache.get(storageKey);
  if (cached) return cached.clone(true);
  const existingPromise = loadingPromises.get(storageKey);
  if (existingPromise) {
    const obj = await existingPromise;
    return obj ? obj.clone(true) : null;
  }

  const p = (async () => {
    try {
      const record = await getExternalModelRecord(storageKey);
      if (!record) return null;
      const parsed = await parseExternalModelBuffer(record.format, record.buffer, {
        mtlText: record.mtlText,
        fileName: record.fileName,
      });
      ensureGeometryAndMaterialStats(parsed);
      parsedTemplateCache.set(storageKey, parsed);
      dispatchModelsReady(storageKey);
      return parsed;
    } catch (err) {
      console.error('Failed to load external studio model:', storageKey, err);
      return null;
    } finally {
      loadingPromises.delete(storageKey);
    }
  })();

  loadingPromises.set(storageKey, p);
  const res = await p;
  return res ? res.clone(true) : null;
}

/**
 * Wraps a cloned external model Object3D with normalized pivot, scale, axis rotation,
 * shading mode overrides, and optional tint color.
 */
export function applyExternalModelPresentation(
  rawClone: THREE.Object3D,
  meta: ExternalModelMeta,
  opts?: {
    shadingMode?: 'shaded' | 'clay' | 'wireframe' | 'xray';
  }
): {
  wrapper: THREE.Group;
  materials: THREE.Material[];
} {
  const inner = new THREE.Group();
  inner.add(rawClone);
  rawClone.rotation.set(
    THREE.MathUtils.degToRad(meta.rotationOffsetDeg[0] || 0),
    THREE.MathUtils.degToRad(meta.rotationOffsetDeg[1] || 0),
    THREE.MathUtils.degToRad(meta.rotationOffsetDeg[2] || 0)
  );
  rawClone.scale.setScalar(meta.scaleFactor || 1);
  rawClone.position.set(meta.offset[0] || 0, meta.offset[1] || 0, meta.offset[2] || 0);

  const wrapper = new THREE.Group();
  wrapper.name = `external_${meta.fileName}`;
  wrapper.add(inner);

  const materials: THREE.Material[] = [];
  const mode = opts?.shadingMode || 'shaded';

  rawClone.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    mesh.castShadow = mode !== 'xray';
    mesh.receiveShadow = mode !== 'xray';

    if (mode === 'clay') {
      const m = new THREE.MeshStandardMaterial({
        color: 0xd9dde2,
        roughness: 0.78,
        metalness: 0.02,
      });
      mesh.material = m;
      materials.push(m);
      return;
    }

    if (mode === 'xray') {
      const m = new THREE.MeshStandardMaterial({
        color: 0x60a5fa,
        roughness: 0.4,
        metalness: 0.1,
        opacity: 0.28,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      mesh.material = m;
      materials.push(m);
      return;
    }

    if (mode === 'wireframe') {
      const m = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        wireframe: true,
      });
      mesh.material = m;
      materials.push(m);
      return;
    }

    if (meta.useCustomTint && meta.colorTint) {
      const tintColor = new THREE.Color(meta.colorTint);
      const cloneMat = (orig: THREE.Material) => {
        const cloned = orig.clone();
        if ('color' in cloned && cloned.color instanceof THREE.Color) {
          cloned.color.copy(tintColor);
        }
        materials.push(cloned);
        return cloned;
      };
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(cloneMat)
        : cloneMat(mesh.material);
    }
  });

  return { wrapper, materials };
}
