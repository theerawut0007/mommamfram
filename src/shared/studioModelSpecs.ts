export const STUDIO_MODEL_TILE_SIZE = 1.4;
export const STUDIO_GRID_UNIT = 1.0;
export const STUDIO_WORLD_GRID_W = 20;
export const STUDIO_WORLD_GRID_H = 20;
export const STUDIO_DEFAULT_FIT_MARGIN = 0.88;
export const STUDIO_MAX_MODEL_FILE_MB = 25;
export const STUDIO_MAX_MODEL_FILE_BYTES = STUDIO_MAX_MODEL_FILE_MB * 1024 * 1024;
export const STUDIO_MODELS_READY_EVENT = 'sunnyvale:studio-models-ready';

export const STUDIO_TRI_BUDGET = {
  propGood: 1500,
  propWarn: 4500,
  buildingGood: 4000,
  buildingWarn: 12000,
  hardWarn: 25000,
  hardError: 80000,
} as const;

export type ModelSupportTier = 'primary' | 'full' | 'geometry_only';

export type SupportedModelExt =
  | 'glb'
  | 'gltf'
  | 'obj'
  | 'fbx'
  | 'stl'
  | 'dae'
  | 'ply'
  | '3mf'
  | '3ds'
  | 'amf'
  | 'wrl'
  | 'vrml'
  | 'usdz';

export interface ModelFormatSpec {
  ext: SupportedModelExt;
  label: string;
  tier: ModelSupportTier;
  recommendedFromBlender: boolean;
  textures: 'embedded' | 'companion' | 'vertex_color' | 'none';
  pbrMaterials: boolean;
  animations: boolean;
  defaultZUp: boolean;
  summaryTh: string;
  summaryEn: string;
  blenderNoteTh: string;
  blenderNoteEn: string;
}

export const SUPPORTED_MODEL_FORMATS: readonly ModelFormatSpec[] = [
  {
    ext: 'glb',
    label: 'glTF Binary (.glb)',
    tier: 'primary',
    recommendedFromBlender: true,
    textures: 'embedded',
    pbrMaterials: true,
    animations: true,
    defaultZUp: false,
    summaryTh: 'แนะนำอันดับ 1 — ไฟล์เดียวครบทั้งโมเดล พื้นผิว PBR สี และแอนิเมชัน โหลดไวและไม่เพี้ยนที่สุด',
    summaryEn: 'Best choice — single binary file with embedded PBR textures, hierarchy, and animations.',
    blenderNoteTh: 'File → Export → glTF 2.0 (.glb) · ติ๊ก Apply Modifiers และ +Y Up',
    blenderNoteEn: 'File → Export → glTF 2.0 (.glb) · Enable Apply Modifiers and +Y Up',
  },
  {
    ext: 'gltf',
    label: 'glTF JSON (.gltf)',
    tier: 'primary',
    recommendedFromBlender: true,
    textures: 'embedded',
    pbrMaterials: true,
    animations: true,
    defaultZUp: false,
    summaryTh: 'ไฟล์ glTF แบบข้อความ (แนะนำเลือกแบบ Embedded หรือเลือกคู่ไฟล์ให้ครบ)',
    summaryEn: 'JSON glTF format (prefer Embedded format or use .glb for single-file portability).',
    blenderNoteTh: 'File → Export → glTF 2.0 → Format: glTF Embedded (.gltf)',
    blenderNoteEn: 'File → Export → glTF 2.0 → Format: glTF Embedded (.gltf)',
  },
  {
    ext: 'fbx',
    label: 'Autodesk FBX (.fbx)',
    tier: 'full',
    recommendedFromBlender: true,
    textures: 'embedded',
    pbrMaterials: true,
    animations: true,
    defaultZUp: false,
    summaryTh: 'มาตรฐานยอดนิยมจาก Blender / Maya / Unity รองรับโครงกระดูกและแอนิเมชัน',
    summaryEn: 'Industry standard from Blender/Maya/Unity with mesh hierarchy and materials.',
    blenderNoteTh: 'Export FBX · ตั้ง Scale: 1.0 · Forward: -Z Forward · Up: Y Up · Path Mode: Copy + Embed Textures',
    blenderNoteEn: 'Export FBX · Scale: 1.0 · Forward: -Z · Up: Y · Path Mode: Copy + Embed Textures',
  },
  {
    ext: 'obj',
    label: 'Wavefront OBJ (.obj + .mtl)',
    tier: 'full',
    recommendedFromBlender: true,
    textures: 'companion',
    pbrMaterials: false,
    animations: false,
    defaultZUp: false,
    summaryTh: 'รองรับแทบทุกโปรแกรม 3D — อัปโหลดคู่กับไฟล์ .mtl เพื่อให้สีและวัสดุติดมาด้วย',
    summaryEn: 'Universal mesh format — upload alongside its .mtl file to preserve colors and materials.',
    blenderNoteTh: 'Export Wavefront (.obj) · ตั้ง Forward: -Z Forward · Up: Y Up · ติ๊ก Materials (.mtl)',
    blenderNoteEn: 'Export Wavefront (.obj) · Forward: -Z · Up: Y · Check Materials (.mtl)',
  },
  {
    ext: 'dae',
    label: 'COLLADA (.dae)',
    tier: 'full',
    recommendedFromBlender: true,
    textures: 'companion',
    pbrMaterials: false,
    animations: true,
    defaultZUp: false,
    summaryTh: 'เหมาะสำหรับโมเดลจาก Blender / SketchUp รองรับหลายชิ้นส่วนและวัสดุพื้นฐาน',
    summaryEn: 'Great for Blender and SketchUp exports with multi-part hierarchy.',
    blenderNoteTh: 'Export Collada (.dae) · ติ๊ก Apply Modifiers และ Triangulate หากจำเป็น',
    blenderNoteEn: 'Export Collada (.dae) · Enable Apply Modifiers and check up-axis',
  },
  {
    ext: 'stl',
    label: 'Stereolithography (.stl)',
    tier: 'geometry_only',
    recommendedFromBlender: true,
    textures: 'none',
    pbrMaterials: false,
    animations: false,
    defaultZUp: true,
    summaryTh: 'โมเดลรูปทรงล้วน (ไม่มีสี/ลาย) เหมาะกับไฟล์ CAD หรือ 3D Print — เกมจะเติมวัสดุมาตรฐานให้ปรับสีต่อได้',
    summaryEn: 'Geometry-only mesh (CAD / 3D Print) — Studio applies a clean shaded material automatically.',
    blenderNoteTh: 'Blender ใช้แกน Z-up ตอนส่งออก STL ระบบจะหมุนเป็น Y-up ให้อัตโนมัติ',
    blenderNoteEn: 'STL exports use Z-up by default; the importer auto-rotates to game Y-up.',
  },
  {
    ext: 'ply',
    label: 'Polygon File (.ply)',
    tier: 'geometry_only',
    recommendedFromBlender: true,
    textures: 'vertex_color',
    pbrMaterials: false,
    animations: false,
    defaultZUp: false,
    summaryTh: 'เหมาะกับงานสแกน 3D หรือ Vertex Color จาก Blender / ZBrush',
    summaryEn: 'Great for sculpts, 3D scans, and vertex-colored exports from Blender/ZBrush.',
    blenderNoteTh: 'Export PLY · เปิด Export Vertex Colors หากต้องการสีบนผิวโมเดล',
    blenderNoteEn: 'Export PLY · Enable Vertex Colors to keep painted surface colors.',
  },
  {
    ext: '3mf',
    label: '3D Manufacturing (.3mf)',
    tier: 'full',
    recommendedFromBlender: false,
    textures: 'embedded',
    pbrMaterials: false,
    animations: false,
    defaultZUp: true,
    summaryTh: 'ไฟล์ 3D สมัยใหม่ที่รวมหลายชิ้นส่วนและสีวัสดุไว้ในไฟล์เดียว',
    summaryEn: 'Modern compact archive containing multi-part geometry and material colors.',
    blenderNoteTh: 'เหมาะกับไฟล์จาก Blender 3MF add-on หรือโปรแกรมพิมพ์ 3D',
    blenderNoteEn: 'Commonly exported from CAD tools and Blender 3MF add-ons.',
  },
  {
    ext: '3ds',
    label: 'Autodesk 3DS (.3ds)',
    tier: 'geometry_only',
    recommendedFromBlender: false,
    textures: 'companion',
    pbrMaterials: false,
    animations: false,
    defaultZUp: true,
    summaryTh: 'รองรับโมเดลคลาสสิกจาก 3ds Max รุ่นเก่า (ระบบปรับแกน Z-up เป็น Y-up ให้)',
    summaryEn: 'Legacy 3ds Max mesh format (auto-rotated from Z-up to game Y-up).',
    blenderNoteTh: 'แนะนำแปลงเป็น .glb ใน Blender หากไฟล์ซับซ้อนเกิน 65k จุดยอด',
    blenderNoteEn: 'Prefer converting to .glb in Blender for meshes over 65k vertices.',
  },
  {
    ext: 'amf',
    label: 'Additive Mfg (.amf)',
    tier: 'geometry_only',
    recommendedFromBlender: false,
    textures: 'none',
    pbrMaterials: false,
    animations: false,
    defaultZUp: true,
    summaryTh: 'ไฟล์งานผลิต/CAD สำหรับทดสอบรูปทรง 3 มิติในฟาร์ม',
    summaryEn: 'CAD/manufacturing mesh format supported for quick geometry previews.',
    blenderNoteTh: 'ไม่มีข้อมูลพื้นผิว PBR — ปรับสีต่อได้ในโหมด Studio',
    blenderNoteEn: 'Geometry-only; assign game color/tint in Studio after import.',
  },
  {
    ext: 'wrl',
    label: 'VRML (.wrl / .vrml)',
    tier: 'geometry_only',
    recommendedFromBlender: false,
    textures: 'none',
    pbrMaterials: false,
    animations: false,
    defaultZUp: false,
    summaryTh: 'รองรับไฟล์ VRML คลาสสิกจากโปรแกรมออกแบบวิศวกรรมและ Blender เก่า',
    summaryEn: 'Classic VRML scene format from legacy CAD and modeling tools.',
    blenderNoteTh: 'แนะนำส่งออกเป็น .glb เพื่อคุณภาพแสงเงา PBR ที่แม่นยำกว่า',
    blenderNoteEn: 'Prefer .glb for consistent PBR lighting and shadows.',
  },
  {
    ext: 'usdz',
    label: 'Universal Scene (.usdz)',
    tier: 'primary',
    recommendedFromBlender: false,
    textures: 'embedded',
    pbrMaterials: true,
    animations: false,
    defaultZUp: false,
    summaryTh: 'รองรับไฟล์ USDZ แบบไฟล์เดียวจาก Blender / Apple AR / Pixar pipeline',
    summaryEn: 'Single-file USDZ format from modern USD / Apple AR / Blender pipelines.',
    blenderNoteTh: 'รองรับวัสดุพื้นฐานและขนาดอัตโนมัติ (แนะนำ .glb เป็นหลัก)',
    blenderNoteEn: 'Good for single-file AR assets (.glb remains primary for WebGL).',
  },
];

export interface UnsupportedNativeSpec {
  ext: string;
  software: string;
  reasonTh: string;
  reasonEn: string;
  exportTipTh: string;
  exportTipEn: string;
}

export const UNSUPPORTED_NATIVE_FORMATS: readonly UnsupportedNativeSpec[] = [
  {
    ext: '.blend',
    software: 'Blender',
    reasonTh: 'เบราว์เซอร์ไม่สามารถเปิดไฟล์โปรเจกต์ต้นฉบับ .blend ได้โดยตรง เนื่องจากมี Node/Modifier เฉพาะของ Blender',
    reasonEn: 'Browsers cannot parse native .blend project files directly due to Blender-specific modifiers and shader nodes.',
    exportTipTh: 'ใน Blender ไปที่ File → Export → glTF 2.0 (.glb) (แนะนำที่สุด) หรือ .fbx / .obj',
    exportTipEn: 'In Blender: File → Export → glTF 2.0 (.glb) (best) or .fbx / .obj.',
  },
  {
    ext: '.max',
    software: '3ds Max',
    reasonTh: 'เป็นไฟล์โปรเจกต์ปิดของ Autodesk ต้อง Export ก่อนนำเข้าเว็บ',
    reasonEn: 'Proprietary Autodesk project format — export before importing to web.',
    exportTipTh: 'Export เป็น .glb (ผ่าน Babylon/glTF exporter) หรือ .fbx / .obj',
    exportTipEn: 'Export as .glb (glTF exporter) or .fbx / .obj.',
  },
  {
    ext: '.ma / .mb',
    software: 'Maya',
    reasonTh: 'เป็นไฟล์ซีนเฉพาะของ Autodesk Maya',
    reasonEn: 'Native Maya scene format requires export before browser import.',
    exportTipTh: 'Export เป็น .fbx หรือ .glb',
    exportTipEn: 'Export as .fbx or .glb.',
  },
  {
    ext: '.c4d / .skp',
    software: 'Cinema 4D / SketchUp',
    reasonTh: 'ไฟล์โปรเจกต์เฉพาะโปรแกรม ต้องส่งออกเป็นฟอร์แมตมาตรฐานก่อน',
    reasonEn: 'Proprietary project format — export to a standard interchange format first.',
    exportTipTh: 'Export เป็น .glb, .dae (SketchUp) หรือ .fbx',
    exportTipEn: 'Export as .glb, .dae (SketchUp), or .fbx.',
  },
];

export interface FootprintScalePreset {
  footprint: [number, number];
  label: string;
  worldMeters: string;
  safeModelMeters: string;
  recommendedHeight: string;
  examplesTh: string;
  examplesEn: string;
}

export const FOOTPRINT_SCALE_PRESETS: readonly FootprintScalePreset[] = [
  {
    footprint: [1, 1],
    label: '1 × 1 ช่อง',
    worldMeters: `${(1 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} × ${(1 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} m`,
    safeModelMeters: `0.90–1.23 × 0.90–1.23 m`,
    recommendedHeight: '0.35 – 2.2 m',
    examplesTh: 'แปลงพืช, โคมไฟ, ม้านั่ง, ต้นแอปเปิล, ดอกไม้, รูปปั้น, รั้ว',
    examplesEn: 'Plot, lantern, bench, apple tree, flower bed, statue, fence',
  },
  {
    footprint: [2, 1],
    label: '2 × 1 ช่อง',
    worldMeters: `${(2 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} × ${(1 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} m`,
    safeModelMeters: `2.20–2.46 × 0.90–1.23 m`,
    recommendedHeight: '1.0 – 2.8 m',
    examplesTh: 'ซุ้มประตู (Arch), รถเข็นตลาด, เคาน์เตอร์ร้าน, แผงขายของ',
    examplesEn: 'Archway, market cart, counter, roadside stand',
  },
  {
    footprint: [2, 2],
    label: '2 × 2 ช่อง',
    worldMeters: `${(2 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} × ${(2 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} m`,
    safeModelMeters: `2.20–2.46 × 2.20–2.46 m`,
    recommendedHeight: '1.6 – 3.4 m',
    examplesTh: 'เบเกอรี่, โรงรีดนม, เตาอบเค้ก, โรงสีอาหารสัตว์, คอกไก่, คอกหมู',
    examplesEn: 'Bakery, dairy, cake oven, feed mill, chicken coop, pig pen',
  },
  {
    footprint: [3, 2],
    label: '3 × 2 ช่อง',
    worldMeters: `${(3 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} × ${(2 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} m`,
    safeModelMeters: `3.50–3.70 × 2.20–2.46 m`,
    recommendedHeight: '1.0 – 3.2 m',
    examplesTh: 'คอกวัว, คอกแกะ, บ่อปลาคาร์ป, โรงเรือนขนาดกลาง',
    examplesEn: 'Cow pen, sheep pen, fish pond, medium barnhouse',
  },
  {
    footprint: [3, 3],
    label: '3 × 3 ช่อง',
    worldMeters: `${(3 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} × ${(3 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} m`,
    safeModelMeters: `3.50–3.70 × 3.50–3.70 m`,
    recommendedHeight: '2.2 – 4.5 m',
    examplesTh: 'แลนด์มาร์กใหญ่, ลานน้ำพุ, คาเฟ่ฟาร์ม, บ้านใหญ่',
    examplesEn: 'Landmark plaza, fountain courtyard, farm cafe, grand house',
  },
  {
    footprint: [4, 4],
    label: '4 × 4 ช่อง',
    worldMeters: `${(4 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} × ${(4 * STUDIO_MODEL_TILE_SIZE).toFixed(2)} m`,
    safeModelMeters: `4.70–4.93 × 4.70–4.93 m`,
    recommendedHeight: '2.5 – 5.2 m',
    examplesTh: 'อาคารกิจกรรมขนาดใหญ่, ปราสาท, เวทีเทศกาล',
    examplesEn: 'Event hall, castle centerpiece, festival stage',
  },
];

export const MODEL_ACCEPT_ATTRIBUTE =
  '.glb,.gltf,.obj,.mtl,.fbx,.stl,.dae,.ply,.3mf,.3ds,.amf,.wrl,.vrml,.usdz,.png,.jpg,.jpeg,.webp';

export function getFileExtension(fileName: string): string {
  const clean = fileName.trim().toLowerCase();
  const dot = clean.lastIndexOf('.');
  return dot >= 0 ? clean.slice(dot + 1) : '';
}

export function classifyModelExtension(
  fileName: string
):
  | { supported: true; spec: ModelFormatSpec }
  | { supported: false; ext: string; nativeHint?: UnsupportedNativeSpec } {
  const rawExt = getFileExtension(fileName);
  const ext = rawExt === 'vrml' ? 'wrl' : rawExt;
  const spec = SUPPORTED_MODEL_FORMATS.find((f) => f.ext === ext);
  if (spec) {
    return { supported: true, spec };
  }
  const nativeHint = UNSUPPORTED_NATIVE_FORMATS.find((u) =>
    u.ext
      .toLowerCase()
      .split('/')
      .map((s) => s.trim().replace(/^\./, ''))
      .includes(rawExt)
  );
  return { supported: false, ext: rawExt, nativeHint };
}

export interface ExternalModelMeta {
  storageKey: string;
  fileName: string;
  format: SupportedModelExt;
  fileSizeBytes: number;
  triangles: number;
  meshCount: number;
  originalSize: [number, number, number];
  fittedSize: [number, number, number];
  scaleFactor: number;
  offset: [number, number, number];
  rotationOffsetDeg: [number, number, number];
  convertZUp: boolean;
  autoFit: boolean;
  colorTint?: string;
  useCustomTint?: boolean;
  importedAtMs: number;
}

export interface FitCalculationResult {
  scaleFactor: number;
  offset: [number, number, number];
  fittedSize: [number, number, number];
  targetWorldSize: [number, number];
  safeMaxSize: [number, number];
}

/**
 * Pure scale/ground/center solver ensuring any imported 3D model fits cleanly
 * inside the game's tile footprint (TILE_SIZE = 1.4m per tile) with zero distortion.
 */
export function computeExternalModelFit(
  originalMin: [number, number, number],
  originalSize: [number, number, number],
  footprint: [number, number],
  options?: {
    margin?: number;
    autoFit?: boolean;
    manualScale?: number;
    useTileScale?: boolean;
  }
): FitCalculationResult {
  const margin = Math.max(0.4, Math.min(1.0, options?.margin ?? STUDIO_DEFAULT_FIT_MARGIN));
  const autoFit = options?.autoFit !== false;
  const useTileScale = options?.useTileScale !== false;
  const unitPerTile = useTileScale ? STUDIO_MODEL_TILE_SIZE : STUDIO_GRID_UNIT;

  const fpW = Math.max(1, Math.min(6, Math.round(footprint[0] || 1)));
  const fpD = Math.max(1, Math.min(6, Math.round(footprint[1] || 1)));
  const targetWorldW = fpW * unitPerTile;
  const targetWorldD = fpD * unitPerTile;
  const safeW = targetWorldW * margin;
  const safeD = targetWorldD * margin;

  const sx = Math.max(originalSize[0], 0.0001);
  const sy = Math.max(originalSize[1], 0.0001);
  const sz = Math.max(originalSize[2], 0.0001);

  let scaleFactor: number;
  if (autoFit) {
    const ratioX = safeW / sx;
    const ratioZ = safeD / sz;
    scaleFactor = Math.min(ratioX, ratioZ);
    // Guard against degenerate flat planes or extreme micro-units
    if (!Number.isFinite(scaleFactor) || scaleFactor <= 0) scaleFactor = 1;
    scaleFactor = Math.max(0.0005, Math.min(500, scaleFactor));
  } else {
    scaleFactor = Math.max(0.0005, Math.min(500, options?.manualScale ?? 1));
  }

  const centerX = originalMin[0] + originalSize[0] / 2;
  const centerZ = originalMin[2] + originalSize[2] / 2;
  const minY = originalMin[1];

  const offset: [number, number, number] = [
    Number((-centerX * scaleFactor).toFixed(4)),
    Number((-minY * scaleFactor).toFixed(4)),
    Number((-centerZ * scaleFactor).toFixed(4)),
  ];

  const fittedSize: [number, number, number] = [
    Number((sx * scaleFactor).toFixed(3)),
    Number((sy * scaleFactor).toFixed(3)),
    Number((sz * scaleFactor).toFixed(3)),
  ];

  return {
    scaleFactor: Number(scaleFactor.toFixed(6)),
    offset,
    fittedSize,
    targetWorldSize: [Number(targetWorldW.toFixed(2)), Number(targetWorldD.toFixed(2))],
    safeMaxSize: [Number(safeW.toFixed(2)), Number(safeD.toFixed(2))],
  };
}

export interface ModelBudgetReport {
  level: 'ok' | 'warn' | 'error';
  labelTh: string;
  labelEn: string;
  detailsTh: string[];
  detailsEn: string[];
}

export function getModelBudgetHealth(
  triangles: number,
  meshCount: number,
  fileSizeBytes: number,
  footprint: [number, number]
): ModelBudgetReport {
  const detailsTh: string[] = [];
  const detailsEn: string[] = [];
  let level: 'ok' | 'warn' | 'error' = 'ok';

  const isLargeFootprint = Math.max(footprint[0], footprint[1]) >= 2;
  const goodTri = isLargeFootprint ? STUDIO_TRI_BUDGET.buildingGood : STUDIO_TRI_BUDGET.propGood;
  const warnTri = isLargeFootprint ? STUDIO_TRI_BUDGET.buildingWarn : STUDIO_TRI_BUDGET.propWarn;

  if (triangles >= STUDIO_TRI_BUDGET.hardError) {
    level = 'error';
    detailsTh.push(`สามเหลี่ยมสูงมาก (${triangles.toLocaleString()} tris) อาจทำให้มือถือกระตุก — ควร Decimate ใน Blender`);
    detailsEn.push(`Very high polycount (${triangles.toLocaleString()} tris) — decimate in Blender before shipping.`);
  } else if (triangles > warnTri) {
    level = 'warn';
    detailsTh.push(`สามเหลี่ยมค่อนข้างสูง (${triangles.toLocaleString()} tris · แนะนำไม่เกิน ${goodTri.toLocaleString()}–${warnTri.toLocaleString()})`);
    detailsEn.push(`High polycount (${triangles.toLocaleString()} tris · recommended <= ${goodTri.toLocaleString()}–${warnTri.toLocaleString()}).`);
  } else {
    detailsTh.push(`จำนวนโพลีกอนเหมาะสม (${triangles.toLocaleString()} tris)`);
    detailsEn.push(`Optimal polycount (${triangles.toLocaleString()} tris).`);
  }

  if (meshCount > 40) {
    if (level === 'ok') level = 'warn';
    detailsTh.push(`มีชิ้นส่วนย่อยเยอะ (${meshCount} meshes) — แนะนำ Join ชิ้นส่วนใน Blender เพื่อลด Draw Calls`);
    detailsEn.push(`Many sub-meshes (${meshCount}) — join static meshes in Blender to reduce draw calls.`);
  }

  const sizeMb = fileSizeBytes / (1024 * 1024);
  if (sizeMb > 12) {
    if (level === 'ok') level = 'warn';
    detailsTh.push(`ขนาดไฟล์ใหญ่ (${sizeMb.toFixed(1)} MB) — ลดความละเอียด Texture เป็น 512–1024px จะโหลดไวขึ้น`);
    detailsEn.push(`Large file size (${sizeMb.toFixed(1)} MB) — resize textures to 512–1024px for faster loading.`);
  }

  return {
    level,
    labelTh: level === 'ok' ? 'พร้อมใช้งานกับเกม' : level === 'warn' ? 'ใช้ได้ (แนะนำปรับลดเล็กน้อย)' : 'หนักเกินไป (ควรลดโพลีกอน)',
    labelEn: level === 'ok' ? 'Game Ready' : level === 'warn' ? 'Usable (Consider Optimizing)' : 'Too Heavy (Optimize Recommended)',
    detailsTh,
    detailsEn,
  };
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
