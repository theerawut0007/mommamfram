import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ExternalModelMeta, SUPPORTED_MODEL_FORMATS, SupportedModelExt } from './studioModelSpecs';
import { scheduleNeonStorePush } from './neonBridge';

export const STUDIO_ASSETS_STORAGE_KEY = 'sunnyvale_studio_assets_v1';
export const STUDIO_PLACEMENTS_STORAGE_KEY = 'sunnyvale_studio_placements_v1';
export const STUDIO_ASSETS_UPDATED_EVENT = 'sunnyvale:studio-assets-updated';
export const STUDIO_KIND_PREFIX = 'studio:';

export type StudioShopTab = 'deco' | 'diamond' | 'machine' | 'farm' | 'orchard';

export type StudioPrimitiveType =
  | 'box'
  | 'rounded_box'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'torus_knot'
  | 'capsule'
  | 'plane'
  | 'dodecahedron'
  | 'icosahedron'
  | 'octahedron'
  | 'tetrahedron'
  | 'ring'
  | 'extrude_arch'
  | 'lathe_vase';

export type StudioMaterialPreset =
  | 'matte_wood'
  | 'painted_gloss'
  | 'brushed_gold'
  | 'chrome'
  | 'glass'
  | 'stone'
  | 'foliage'
  | 'emissive_neon'
  | 'ceramic'
  | 'fabric';

export type StudioTexturePattern =
  | 'none'
  | 'wood_grain'
  | 'brick'
  | 'checker'
  | 'stripes'
  | 'stone_noise'
  | 'metal_brushed'
  | 'grass_blades';

export type StudioItemCategory =
  | 'decor'
  | 'building'
  | 'crop'
  | 'animal'
  | 'tool'
  | 'product'
  | 'material';

export interface StudioPartAnim {
  spinX?: number;
  spinY?: number;
  spinZ?: number;
  bobAmp?: number;
  bobSpeed?: number;
  pulseAmp?: number;
}

export interface StudioPartLight {
  enabled: boolean;
  color: string;
  intensity: number;
  distance: number;
}

export interface StudioPart {
  id: string;
  name: string;
  type: StudioPrimitiveType;
  visible: boolean;
  locked: boolean;
  position: [number, number, number];
  rotationDeg: [number, number, number];
  scale: [number, number, number];
  color: string;
  materialPreset: StudioMaterialPreset;
  texturePattern: StudioTexturePattern;
  textureRepeat: number;
  roughness: number;
  metalness: number;
  emissive: string;
  emissiveIntensity: number;
  opacity: number;
  transparent: boolean;
  wireframe: boolean;
  flatShading: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  anim?: StudioPartAnim;
  light?: StudioPartLight;
}

export interface StudioRecipeIngredient {
  itemId: string;
  qty: number;
}

export interface StudioItemMeta {
  slug: string;
  nameTh: string;
  nameEn: string;
  category: StudioItemCategory;
  footprint: [number, number];
  buyPrice: number;
  sellPrice: number;
  expReward: number;
  unlockLevel: number;
  descriptionTh: string;
  descriptionEn: string;
  accountBound: boolean;
  eventOnly: boolean;
  rotatable: boolean;
  storable: boolean;
  walkable: boolean;
  stackLimit: number;
  craftTimeSec: number;
  soundEffect: 'none' | 'pop' | 'chime' | 'wood' | 'bell' | 'coin';
  recipe: StudioRecipeIngredient[];
  tags: string[];
  publishedToShop?: boolean;
  currency?: 'coin' | 'diamond';
  shopTab?: StudioShopTab;
}

export interface StudioAsset {
  id: string;
  version: 1;
  meta: StudioItemMeta;
  parts: StudioPart[];
  externalModel?: ExternalModelMeta;
  createdAtMs: number;
  updatedAtMs: number;
  thumbnailDataUrl?: string;
}

export interface StudioFarmPlacement {
  id: string;
  assetId: string;
  gx: number;
  gz: number;
  rotationDeg: number;
  scale: number;
  createdAtMs: number;
}

export interface StudioMaterialPresetSpec {
  id: StudioMaterialPreset;
  labelTh: string;
  labelEn: string;
  color: string;
  texturePattern: StudioTexturePattern;
  roughness: number;
  metalness: number;
  emissive: string;
  emissiveIntensity: number;
  opacity: number;
  transparent: boolean;
  flatShading: boolean;
}

export const STUDIO_TEXTURE_PATTERNS: Array<{
  id: StudioTexturePattern;
  labelTh: string;
  labelEn: string;
}> = [
  { id: 'none', labelTh: 'เรียบ (ไม่มีลาย)', labelEn: 'Solid (None)' },
  { id: 'wood_grain', labelTh: 'ลายไม้', labelEn: 'Wood Grain' },
  { id: 'brick', labelTh: 'ลายอิฐก่อ', labelEn: 'Brick Wall' },
  { id: 'checker', labelTh: 'ลายตารางหมากรุก', labelEn: 'Checker Tile' },
  { id: 'stripes', labelTh: 'ลายทางกันสาด', labelEn: 'Awning Stripes' },
  { id: 'stone_noise', labelTh: 'ลายหินธรรมชาติ', labelEn: 'Stone Speckle' },
  { id: 'metal_brushed', labelTh: 'ลายโลหะขัด', labelEn: 'Brushed Metal' },
  { id: 'grass_blades', labelTh: 'ลายหญ้า/ใบไม้', labelEn: 'Grass Turf' },
];

export const STUDIO_MATERIAL_PRESETS: Record<StudioMaterialPreset, StudioMaterialPresetSpec> = {
  matte_wood: {
    id: 'matte_wood',
    labelTh: 'ไม้ด้าน',
    labelEn: 'Matte Wood',
    color: '#a46b39',
    texturePattern: 'wood_grain',
    roughness: 0.84,
    metalness: 0.02,
    emissive: '#000000',
    emissiveIntensity: 0,
    opacity: 1,
    transparent: false,
    flatShading: false,
  },
  painted_gloss: {
    id: 'painted_gloss',
    labelTh: 'สีเงา',
    labelEn: 'Painted Gloss',
    color: '#e63946',
    texturePattern: 'none',
    roughness: 0.28,
    metalness: 0.08,
    emissive: '#000000',
    emissiveIntensity: 0,
    opacity: 1,
    transparent: false,
    flatShading: false,
  },
  brushed_gold: {
    id: 'brushed_gold',
    labelTh: 'ทองขัด',
    labelEn: 'Brushed Gold',
    color: '#f5b82e',
    texturePattern: 'metal_brushed',
    roughness: 0.28,
    metalness: 0.9,
    emissive: '#332200',
    emissiveIntensity: 0.08,
    opacity: 1,
    transparent: false,
    flatShading: false,
  },
  chrome: {
    id: 'chrome',
    labelTh: 'โลหะเงิน',
    labelEn: 'Chrome Metal',
    color: '#d9e1e8',
    texturePattern: 'metal_brushed',
    roughness: 0.14,
    metalness: 0.96,
    emissive: '#000000',
    emissiveIntensity: 0,
    opacity: 1,
    transparent: false,
    flatShading: false,
  },
  glass: {
    id: 'glass',
    labelTh: 'แก้วใส',
    labelEn: 'Clear Glass',
    color: '#8ce0ff',
    texturePattern: 'none',
    roughness: 0.08,
    metalness: 0.05,
    emissive: '#1e6091',
    emissiveIntensity: 0.15,
    opacity: 0.56,
    transparent: true,
    flatShading: false,
  },
  stone: {
    id: 'stone',
    labelTh: 'หินธรรมชาติ',
    labelEn: 'Stone',
    color: '#9aa0a6',
    texturePattern: 'stone_noise',
    roughness: 0.92,
    metalness: 0.02,
    emissive: '#000000',
    emissiveIntensity: 0,
    opacity: 1,
    transparent: false,
    flatShading: true,
  },
  foliage: {
    id: 'foliage',
    labelTh: 'ใบไม้',
    labelEn: 'Foliage',
    color: '#4ea832',
    texturePattern: 'grass_blades',
    roughness: 0.78,
    metalness: 0,
    emissive: '#000000',
    emissiveIntensity: 0,
    opacity: 1,
    transparent: false,
    flatShading: true,
  },
  emissive_neon: {
    id: 'emissive_neon',
    labelTh: 'เรืองแสง',
    labelEn: 'Emissive Glow',
    color: '#7bf1ff',
    texturePattern: 'none',
    roughness: 0.25,
    metalness: 0.1,
    emissive: '#38bdf8',
    emissiveIntensity: 1.45,
    opacity: 1,
    transparent: false,
    flatShading: false,
  },
  ceramic: {
    id: 'ceramic',
    labelTh: 'เซรามิก',
    labelEn: 'Ceramic',
    color: '#f5f1e8',
    texturePattern: 'none',
    roughness: 0.22,
    metalness: 0.04,
    emissive: '#000000',
    emissiveIntensity: 0,
    opacity: 1,
    transparent: false,
    flatShading: false,
  },
  fabric: {
    id: 'fabric',
    labelTh: 'ผ้าด้าน',
    labelEn: 'Fabric',
    color: '#d96b6b',
    texturePattern: 'stripes',
    roughness: 0.95,
    metalness: 0,
    emissive: '#000000',
    emissiveIntensity: 0,
    opacity: 1,
    transparent: false,
    flatShading: false,
  },
};

export const STUDIO_PRIMITIVE_LIST: Array<{
  type: StudioPrimitiveType;
  labelTh: string;
  labelEn: string;
}> = [
  { type: 'box', labelTh: 'กล่อง', labelEn: 'Box' },
  { type: 'rounded_box', labelTh: 'กล่องมน', labelEn: 'RoundBox' },
  { type: 'sphere', labelTh: 'ทรงกลม', labelEn: 'Sphere' },
  { type: 'cylinder', labelTh: 'ทรงกระบอก', labelEn: 'Cylinder' },
  { type: 'cone', labelTh: 'กรวย', labelEn: 'Cone' },
  { type: 'torus', labelTh: 'ห่วงโดนัท', labelEn: 'Torus' },
  { type: 'torus_knot', labelTh: 'เงื่อนตกแต่ง', labelEn: 'Knot' },
  { type: 'capsule', labelTh: 'แคปซูล', labelEn: 'Capsule' },
  { type: 'plane', labelTh: 'แผ่นเรียบ', labelEn: 'Plane' },
  { type: 'dodecahedron', labelTh: '12 หน้า', labelEn: 'Dodeca' },
  { type: 'icosahedron', labelTh: '20 หน้า', labelEn: 'Icosa' },
  { type: 'octahedron', labelTh: 'คริสตัล 8', labelEn: 'Octa' },
  { type: 'tetrahedron', labelTh: 'พีระมิด 4', labelEn: 'Tetra' },
  { type: 'ring', labelTh: 'วงแหวนแบน', labelEn: 'Ring' },
  { type: 'extrude_arch', labelTh: 'ซุ้มโค้ง', labelEn: 'Arch' },
  { type: 'lathe_vase', labelTh: 'แจกันกลึง', labelEn: 'Vase' },
];

export const STUDIO_CATEGORIES: Array<{
  id: StudioItemCategory;
  labelTh: string;
  labelEn: string;
}> = [
  { id: 'decor', labelTh: 'ของตกแต่ง', labelEn: 'Decor' },
  { id: 'building', labelTh: 'สิ่งปลูกสร้าง', labelEn: 'Building' },
  { id: 'crop', labelTh: 'พืชผล', labelEn: 'Crop' },
  { id: 'animal', labelTh: 'สัตว์เลี้ยง', labelEn: 'Animal' },
  { id: 'tool', labelTh: 'เครื่องมือ', labelEn: 'Tool' },
  { id: 'product', labelTh: 'สินค้า', labelEn: 'Product' },
  { id: 'material', labelTh: 'วัตถุดิบ', labelEn: 'Material' },
];

export const STUDIO_PALETTE_THEMES: Array<{
  id: string;
  labelTh: string;
  labelEn: string;
  colors: string[];
}> = [
  { id: 'cozy_wood', labelTh: 'ไม้อบอุ่น', labelEn: 'Cozy Wood', colors: ['#8b5a2b', '#c69c6d', '#5d3a1a', '#f2e8cf'] },
  { id: 'royal_gold', labelTh: 'ทองหรูหรา', labelEn: 'Royal Gold', colors: ['#fbbf24', '#d97706', '#1e293b', '#fef3c7'] },
  { id: 'sakura', labelTh: 'ซากุระชมพู', labelEn: 'Sakura', colors: ['#f9a8d4', '#f472b6', '#831843', '#fff1f2'] },
  { id: 'ice_crystal', labelTh: 'คริสตัลน้ำแข็ง', labelEn: 'Ice Crystal', colors: ['#38bdf8', '#bae6fd', '#0c4a6e', '#e0f2fe'] },
  { id: 'farm_fresh', labelTh: 'ฟาร์มสดใส', labelEn: 'Farm Fresh', colors: ['#4ade80', '#dc2626', '#facc15', '#f8fafc'] },
  { id: 'neon_night', labelTh: 'นีออนกลางคืน', labelEn: 'Neon Night', colors: ['#a855f7', '#22d3ee', '#f43f5e', '#111827'] },
];

export type StudioCompoundPropId =
  | 'table_set'
  | 'pillar_arch'
  | 'flower_pot'
  | 'lantern_head'
  | 'crate_stack'
  | 'fence_section';

export const STUDIO_COMPOUND_PROPS: Array<{
  id: StudioCompoundPropId;
  labelTh: string;
  labelEn: string;
}> = [
  { id: 'table_set', labelTh: 'ชุดโต๊ะไม้', labelEn: 'Wood Table' },
  { id: 'pillar_arch', labelTh: 'ซุ้มประตูเสาคู่', labelEn: 'Pillar Arch' },
  { id: 'flower_pot', labelTh: 'กระถางดอกไม้', labelEn: 'Flower Pot' },
  { id: 'lantern_head', labelTh: 'หัวโคมไฟพร้อมแสง', labelEn: 'Glowing Lamp' },
  { id: 'crate_stack', labelTh: 'กองลังไม้', labelEn: 'Crate Stack' },
  { id: 'fence_section', labelTh: 'แผงรั้ว 1 ช่อง', labelEn: 'Fence Rail' },
];

function safeHex(val: unknown, fallback: string): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback;
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function clampVec3(
  val: unknown,
  min: number,
  max: number,
  fallback: [number, number, number]
): [number, number, number] {
  if (!Array.isArray(val) || val.length < 3) return [...fallback] as [number, number, number];
  return [
    clampNum(val[0], min, max, fallback[0]),
    clampNum(val[1], min, max, fallback[1]),
    clampNum(val[2], min, max, fallback[2]),
  ];
}

export function slugifyStudioId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 40) || 'custom_item';
}

export function makeStudioId(prefix = 'studio'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function toPascalCase(slug: string): string {
  return slugifyStudioId(slug)
    .split('_')
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('');
}

export function createStudioPart(
  type: StudioPrimitiveType,
  overrides: Partial<StudioPart> = {}
): StudioPart {
  const presetKey: StudioMaterialPreset =
    overrides.materialPreset && overrides.materialPreset in STUDIO_MATERIAL_PRESETS
      ? overrides.materialPreset
      : type === 'octahedron'
        ? 'emissive_neon'
        : type === 'lathe_vase'
          ? 'ceramic'
          : type === 'extrude_arch'
            ? 'stone'
            : type === 'torus_knot'
              ? 'brushed_gold'
              : 'painted_gloss';
  const preset = STUDIO_MATERIAL_PRESETS[presetKey];
  const defaultY = type === 'plane' ? 0.01 : type === 'ring' ? 0.5 : 0.5;
  const label = STUDIO_PRIMITIVE_LIST.find((p) => p.type === type)?.labelEn || type;

  return {
    id: overrides.id || makeStudioId('part'),
    name: overrides.name || `${label}`,
    type,
    visible: overrides.visible ?? true,
    locked: overrides.locked ?? false,
    position: overrides.position ? [...overrides.position] : [0, defaultY, 0],
    rotationDeg: overrides.rotationDeg
      ? [...overrides.rotationDeg]
      : [type === 'plane' ? -90 : 0, 0, 0],
    scale: overrides.scale ? [...overrides.scale] : [1, 1, 1],
    color: safeHex(overrides.color, preset.color),
    materialPreset: presetKey,
    texturePattern: overrides.texturePattern || preset.texturePattern,
    textureRepeat: clampNum(overrides.textureRepeat, 1, 8, 1),
    roughness: clampNum(overrides.roughness, 0, 1, preset.roughness),
    metalness: clampNum(overrides.metalness, 0, 1, preset.metalness),
    emissive: safeHex(overrides.emissive, preset.emissive),
    emissiveIntensity: clampNum(overrides.emissiveIntensity, 0, 4, preset.emissiveIntensity),
    opacity: clampNum(overrides.opacity, 0.05, 1, preset.opacity),
    transparent: overrides.transparent ?? preset.transparent,
    wireframe: overrides.wireframe ?? false,
    flatShading: overrides.flatShading ?? preset.flatShading,
    castShadow: overrides.castShadow ?? type !== 'plane',
    receiveShadow: overrides.receiveShadow ?? true,
    anim: overrides.anim ? { ...overrides.anim } : undefined,
    light: overrides.light ? { ...overrides.light } : undefined,
  };
}

export function createCompoundPropParts(propId: StudioCompoundPropId, baseY = 0): StudioPart[] {
  switch (propId) {
    case 'table_set':
      return [
        createStudioPart('rounded_box', { name: 'Table Top', position: [0, baseY + 0.72, 0], scale: [1.3, 0.1, 0.85], materialPreset: 'matte_wood', color: '#a46b39' }),
        createStudioPart('cylinder', { name: 'Leg FL', position: [-0.52, baseY + 0.35, 0.32], scale: [0.08, 0.7, 0.08], materialPreset: 'matte_wood', color: '#6b4226' }),
        createStudioPart('cylinder', { name: 'Leg FR', position: [0.52, baseY + 0.35, 0.32], scale: [0.08, 0.7, 0.08], materialPreset: 'matte_wood', color: '#6b4226' }),
        createStudioPart('cylinder', { name: 'Leg BL', position: [-0.52, baseY + 0.35, -0.32], scale: [0.08, 0.7, 0.08], materialPreset: 'matte_wood', color: '#6b4226' }),
        createStudioPart('cylinder', { name: 'Leg BR', position: [0.52, baseY + 0.35, -0.32], scale: [0.08, 0.7, 0.08], materialPreset: 'matte_wood', color: '#6b4226' }),
      ];
    case 'pillar_arch':
      return [
        createStudioPart('box', { name: 'Pillar L', position: [-0.56, baseY + 0.65, 0], scale: [0.22, 1.3, 0.28], materialPreset: 'stone', color: '#9aa0a6' }),
        createStudioPart('box', { name: 'Pillar R', position: [0.56, baseY + 0.65, 0], scale: [0.22, 1.3, 0.28], materialPreset: 'stone', color: '#9aa0a6' }),
        createStudioPart('extrude_arch', { name: 'Arch Top', position: [0, baseY + 1.48, 0], scale: [1.34, 0.86, 0.72], materialPreset: 'stone', color: '#cbd5e1' }),
      ];
    case 'flower_pot':
      return [
        createStudioPart('lathe_vase', { name: 'Terracotta Pot', position: [0, baseY + 0.32, 0], scale: [0.58, 0.62, 0.58], materialPreset: 'ceramic', color: '#c86a44' }),
        createStudioPart('icosahedron', { name: 'Leaf Bush', position: [0, baseY + 0.68, 0], scale: [0.46, 0.34, 0.46], materialPreset: 'foliage', color: '#3f9d3a' }),
        createStudioPart('sphere', { name: 'Bloom 1', position: [0.14, baseY + 0.86, 0.06], scale: [0.16, 0.16, 0.16], materialPreset: 'painted_gloss', color: '#f472b6' }),
        createStudioPart('sphere', { name: 'Bloom 2', position: [-0.14, baseY + 0.82, -0.05], scale: [0.14, 0.14, 0.14], materialPreset: 'painted_gloss', color: '#facc15' }),
      ];
    case 'lantern_head':
      return [
        createStudioPart('cylinder', { name: 'Lamp Collar', position: [0, baseY + 0.12, 0], scale: [0.34, 0.1, 0.34], materialPreset: 'brushed_gold', color: '#f5b82e' }),
        createStudioPart('octahedron', {
          name: 'Lamp Core',
          position: [0, baseY + 0.4, 0],
          scale: [0.28, 0.38, 0.28],
          materialPreset: 'emissive_neon',
          color: '#fef08a',
          emissive: '#f59e0b',
          emissiveIntensity: 1.8,
          light: { enabled: true, color: '#ffcb6b', intensity: 2.2, distance: 6 },
        }),
        createStudioPart('cone', { name: 'Lamp Roof', position: [0, baseY + 0.68, 0], scale: [0.46, 0.24, 0.46], materialPreset: 'brushed_gold', color: '#d97706' }),
      ];
    case 'crate_stack':
      return [
        createStudioPart('rounded_box', { name: 'Crate Base A', position: [-0.26, baseY + 0.24, 0], scale: [0.48, 0.48, 0.48], materialPreset: 'matte_wood', color: '#9c6644' }),
        createStudioPart('rounded_box', { name: 'Crate Base B', position: [0.26, baseY + 0.24, 0.04], rotationDeg: [0, 8, 0], scale: [0.46, 0.46, 0.46], materialPreset: 'matte_wood', color: '#b07d52' }),
        createStudioPart('rounded_box', { name: 'Crate Top', position: [0.02, baseY + 0.68, 0.02], rotationDeg: [0, -14, 0], scale: [0.42, 0.42, 0.42], materialPreset: 'matte_wood', color: '#c48f5a' }),
      ];
    case 'fence_section':
      return [
        createStudioPart('rounded_box', { name: 'Fence Post L', position: [-0.46, baseY + 0.42, 0], scale: [0.12, 0.84, 0.12], materialPreset: 'matte_wood', color: '#8d5b34' }),
        createStudioPart('rounded_box', { name: 'Fence Post R', position: [0.46, baseY + 0.42, 0], scale: [0.12, 0.84, 0.12], materialPreset: 'matte_wood', color: '#8d5b34' }),
        createStudioPart('box', { name: 'Rail Top', position: [0, baseY + 0.64, 0], scale: [0.98, 0.1, 0.06], materialPreset: 'matte_wood', color: '#b07d52' }),
        createStudioPart('box', { name: 'Rail Low', position: [0, baseY + 0.34, 0], scale: [0.98, 0.1, 0.06], materialPreset: 'matte_wood', color: '#b07d52' }),
      ];
  }
}

export function clonePartWithNewId(src: StudioPart, posOffset: [number, number, number] = [0, 0, 0], suffix = ' Copy'): StudioPart {
  return {
    ...src,
    id: makeStudioId('part'),
    name: `${src.name}${suffix}`.slice(0, 48),
    position: [
      Number((src.position[0] + posOffset[0]).toFixed(3)),
      Number((src.position[1] + posOffset[1]).toFixed(3)),
      Number((src.position[2] + posOffset[2]).toFixed(3)),
    ],
    rotationDeg: [...src.rotationDeg] as [number, number, number],
    scale: [...src.scale] as [number, number, number],
    anim: src.anim ? { ...src.anim } : undefined,
    light: src.light ? { ...src.light } : undefined,
  };
}

export function mirrorStudioPart(src: StudioPart, axis: 'x' | 'z'): StudioPart {
  const copy = clonePartWithNewId(src, [0, 0, 0], axis === 'x' ? ' (Mir X)' : ' (Mir Z)');
  if (axis === 'x') {
    copy.position[0] = Number((-src.position[0]).toFixed(3));
    copy.rotationDeg[1] = Number((-src.rotationDeg[1]).toFixed(1));
    copy.rotationDeg[2] = Number((-src.rotationDeg[2]).toFixed(1));
  } else {
    copy.position[2] = Number((-src.position[2]).toFixed(3));
    copy.rotationDeg[0] = Number((-src.rotationDeg[0]).toFixed(1));
    copy.rotationDeg[1] = Number((-src.rotationDeg[1]).toFixed(1));
  }
  return copy;
}

export function generateLinearArray(
  src: StudioPart,
  count: number,
  step: [number, number, number]
): StudioPart[] {
  const n = Math.max(1, Math.min(24, Math.round(count)));
  const out: StudioPart[] = [];
  for (let i = 1; i <= n; i++) {
    out.push(
      clonePartWithNewId(
        src,
        [step[0] * i, step[1] * i, step[2] * i],
        ` #${i + 1}`
      )
    );
  }
  return out;
}

export function generateRadialArray(
  src: StudioPart,
  count: number,
  radius: number
): StudioPart[] {
  const n = Math.max(2, Math.min(24, Math.round(count)));
  const r = clampNum(radius, 0.05, 8, 1);
  const out: StudioPart[] = [];
  for (let i = 1; i < n; i++) {
    const angle = (i / n) * Math.PI * 2;
    const deg = THREE.MathUtils.radToDeg(angle);
    const copy = clonePartWithNewId(src, [0, 0, 0], ` R${i + 1}`);
    copy.position = [
      Number((Math.cos(angle) * r).toFixed(3)),
      src.position[1],
      Number((Math.sin(angle) * r).toFixed(3)),
    ];
    copy.rotationDeg = [
      src.rotationDeg[0],
      Number((src.rotationDeg[1] - deg).toFixed(1)),
      src.rotationDeg[2],
    ];
    out.push(copy);
  }
  return out;
}

export function scaleEntireAsset(asset: StudioAsset, factor: number): StudioAsset {
  const f = clampNum(factor, 0.1, 6, 1);
  return {
    ...asset,
    parts: asset.parts.map((p) => ({
      ...p,
      position: [
        Number((p.position[0] * f).toFixed(3)),
        Number((p.position[1] * f).toFixed(3)),
        Number((p.position[2] * f).toFixed(3)),
      ],
      scale: [
        Number(Math.max(0.04, p.scale[0] * f).toFixed(3)),
        Number(Math.max(0.04, p.scale[1] * f).toFixed(3)),
        Number(Math.max(0.04, p.scale[2] * f).toFixed(3)),
      ],
    })),
    updatedAtMs: Date.now(),
  };
}

export function rotateEntireAssetY(asset: StudioAsset, deltaDeg: number): StudioAsset {
  const rad = THREE.MathUtils.degToRad(deltaDeg);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    ...asset,
    parts: asset.parts.map((p) => {
      const x = p.position[0];
      const z = p.position[2];
      return {
        ...p,
        position: [
          Number((x * cos + z * sin).toFixed(3)),
          p.position[1],
          Number((-x * sin + z * cos).toFixed(3)),
        ],
        rotationDeg: [
          p.rotationDeg[0],
          Number((((p.rotationDeg[1] + deltaDeg) % 360) + 360) % 360),
          p.rotationDeg[2],
        ],
      };
    }),
    updatedAtMs: Date.now(),
  };
}

export function groundEntireAssetToZero(asset: StudioAsset): StudioAsset {
  const built = buildStudioThreeGroup(asset);
  const box = new THREE.Box3().setFromObject(built.group);
  built.dispose();
  if (box.isEmpty() || !Number.isFinite(box.min.y)) return asset;
  const shiftY = -box.min.y;
  return {
    ...asset,
    parts: asset.parts.map((p) => ({
      ...p,
      position: [p.position[0], Number((p.position[1] + shiftY).toFixed(3)), p.position[2]],
    })),
    updatedAtMs: Date.now(),
  };
}

export function centerEntireAssetXZ(asset: StudioAsset): StudioAsset {
  const built = buildStudioThreeGroup(asset);
  const box = new THREE.Box3().setFromObject(built.group);
  built.dispose();
  if (box.isEmpty()) return asset;
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  return {
    ...asset,
    parts: asset.parts.map((p) => ({
      ...p,
      position: [Number((p.position[0] - cx).toFixed(3)), p.position[1], Number((p.position[2] - cz).toFixed(3))],
    })),
    updatedAtMs: Date.now(),
  };
}

export function fitAssetToFootprint(asset: StudioAsset, margin = 0.88): StudioAsset {
  const built = buildStudioThreeGroup(asset);
  const box = new THREE.Box3().setFromObject(built.group);
  built.dispose();
  if (box.isEmpty()) return asset;
  const size = new THREE.Vector3();
  box.getSize(size);
  const targetW = asset.meta.footprint[0] * margin;
  const targetD = asset.meta.footprint[1] * margin;
  const curMax = Math.max(size.x / targetW, size.z / targetD, 0.001);
  const scaled = scaleEntireAsset(asset, 1 / curMax);
  return groundEntireAssetToZero(centerEntireAssetXZ(scaled));
}

export function applyPaletteThemeToAsset(asset: StudioAsset, colors: string[]): StudioAsset {
  if (colors.length === 0) return asset;
  return {
    ...asset,
    parts: asset.parts.map((p, idx) => ({
      ...p,
      color: safeHex(colors[idx % colors.length], p.color),
    })),
    updatedAtMs: Date.now(),
  };
}

export interface StudioHealthIssue {
  level: 'ok' | 'warn' | 'error';
  code: string;
  messageTh: string;
  messageEn: string;
}

export function checkStudioAssetHealth(asset: StudioAsset): StudioHealthIssue[] {
  const issues: StudioHealthIssue[] = [];
  const built = buildStudioThreeGroup(asset);
  const box = new THREE.Box3().setFromObject(built.group);
  const tris = built.triangleCount;
  built.dispose();

  if (!asset.meta.nameTh.trim() || !asset.meta.nameEn.trim()) {
    issues.push({
      level: 'warn',
      code: 'missing_name',
      messageTh: 'ยังไม่ได้ตั้งชื่อภาษาไทยหรืออังกฤษให้ครบ',
      messageEn: 'Missing Thai or English display name.',
    });
  }
  if (!box.isEmpty()) {
    if (box.min.y > 0.06) {
      issues.push({
        level: 'warn',
        code: 'floating',
        messageTh: `โมเดลลอยเหนือพื้น +${box.min.y.toFixed(2)}m (กด "วางทั้งโมเดลติดพื้น")`,
        messageEn: `Model floats +${box.min.y.toFixed(2)}m above ground.`,
      });
    } else if (box.min.y < -0.06) {
      issues.push({
        level: 'warn',
        code: 'sinking',
        messageTh: `ฐานโมเดลจมลงใต้พื้น ${box.min.y.toFixed(2)}m`,
        messageEn: `Model sinks ${box.min.y.toFixed(2)}m below ground.`,
      });
    }
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.x > asset.meta.footprint[0] * 1.35 || size.z > asset.meta.footprint[1] * 1.35) {
      issues.push({
        level: 'warn',
        code: 'overflow_footprint',
        messageTh: `ขนาดโมเดลใหญ่กว่าช่องที่กำหนด (${asset.meta.footprint[0]}×${asset.meta.footprint[1]})`,
        messageEn: `Mesh exceeds configured ${asset.meta.footprint[0]}×${asset.meta.footprint[1]} footprint.`,
      });
    }
  }
  if (tris > 25000) {
    issues.push({
      level: 'warn',
      code: 'high_poly',
      messageTh: `โพลีกอนสูง (${tris.toLocaleString()} tris) อาจกระทบ FPS มือถือ`,
      messageEn: `High triangle count (${tris.toLocaleString()} tris) may slow mobile.`,
    });
  }
  const names = new Set<string>();
  let dupCount = 0;
  for (const p of asset.parts) {
    if (names.has(p.name)) dupCount++;
    names.add(p.name);
  }
  if (dupCount > 0) {
    issues.push({
      level: 'warn',
      code: 'dup_names',
      messageTh: `พบชื่อชิ้นส่วนซ้ำ ${dupCount} รายการ`,
      messageEn: `${dupCount} duplicate part name(s) detected.`,
    });
  }
  if (asset.meta.sellPrice > asset.meta.buyPrice && asset.meta.buyPrice > 0) {
    issues.push({
      level: 'warn',
      code: 'economy_arb',
      messageTh: 'ราคาขายสูงกว่าราคาซื้อ (อาจเกิดการปั๊มเหรียญได้)',
      messageEn: 'Sell price exceeds buy price (infinite coin loop risk).',
    });
  }
  if (issues.length === 0) {
    issues.push({
      level: 'ok',
      code: 'healthy',
      messageTh: `โมเดลสมบูรณ์ พร้อมใช้งานในเกม (${tris.toLocaleString()} tris)`,
      messageEn: `Model passes all checks (${tris.toLocaleString()} tris).`,
    });
  }
  return issues;
}

export function sanitizeStudioPart(raw: unknown, idx = 0): StudioPart | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const validTypes = new Set<StudioPrimitiveType>(STUDIO_PRIMITIVE_LIST.map((p) => p.type));
  const type: StudioPrimitiveType =
    typeof r.type === 'string' && validTypes.has(r.type as StudioPrimitiveType)
      ? (r.type as StudioPrimitiveType)
      : 'box';
  const presetKey: StudioMaterialPreset =
    typeof r.materialPreset === 'string' && r.materialPreset in STUDIO_MATERIAL_PRESETS
      ? (r.materialPreset as StudioMaterialPreset)
      : 'matte_wood';
  const preset = STUDIO_MATERIAL_PRESETS[presetKey];
  const validPatterns = new Set<StudioTexturePattern>(STUDIO_TEXTURE_PATTERNS.map((p) => p.id));
  const texturePattern: StudioTexturePattern =
    typeof r.texturePattern === 'string' && validPatterns.has(r.texturePattern as StudioTexturePattern)
      ? (r.texturePattern as StudioTexturePattern)
      : preset.texturePattern;

  let anim: StudioPartAnim | undefined;
  if (r.anim && typeof r.anim === 'object') {
    const a = r.anim as Record<string, unknown>;
    const spinX = clampNum(a.spinX, -12, 12, 0);
    const spinY = clampNum(a.spinY, -12, 12, 0);
    const spinZ = clampNum(a.spinZ, -12, 12, 0);
    const bobAmp = clampNum(a.bobAmp, 0, 2, 0);
    const bobSpeed = clampNum(a.bobSpeed, 0, 12, 2);
    const pulseAmp = clampNum(a.pulseAmp, 0, 0.5, 0);
    if (spinX !== 0 || spinY !== 0 || spinZ !== 0 || bobAmp > 0 || pulseAmp > 0) {
      anim = { spinX, spinY, spinZ, bobAmp, bobSpeed, pulseAmp };
    }
  }

  let light: StudioPartLight | undefined;
  if (r.light && typeof r.light === 'object') {
    const l = r.light as Record<string, unknown>;
    if (l.enabled) {
      light = {
        enabled: true,
        color: safeHex(l.color, '#ffd166'),
        intensity: clampNum(l.intensity, 0.1, 8, 2),
        distance: clampNum(l.distance, 1, 20, 6),
      };
    }
  }

  return {
    id:
      typeof r.id === 'string' && r.id.trim()
        ? r.id.trim().slice(0, 64)
        : `part_${idx}_${Date.now().toString(36)}`,
    name:
      typeof r.name === 'string' && r.name.trim()
        ? r.name.trim().slice(0, 48)
        : `${type}_${idx + 1}`,
    type,
    visible: r.visible !== false,
    locked: Boolean(r.locked),
    position: clampVec3(r.position, -20, 20, [0, 0.5, 0]),
    rotationDeg: clampVec3(r.rotationDeg, -360, 360, [0, 0, 0]),
    scale: clampVec3(r.scale, 0.04, 15, [1, 1, 1]),
    color: safeHex(r.color, preset.color),
    materialPreset: presetKey,
    texturePattern,
    textureRepeat: clampNum(r.textureRepeat, 1, 8, 1),
    roughness: clampNum(r.roughness, 0, 1, preset.roughness),
    metalness: clampNum(r.metalness, 0, 1, preset.metalness),
    emissive: safeHex(r.emissive, preset.emissive),
    emissiveIntensity: clampNum(r.emissiveIntensity, 0, 4, preset.emissiveIntensity),
    opacity: clampNum(r.opacity, 0.05, 1, preset.opacity),
    transparent: Boolean(r.transparent) || clampNum(r.opacity, 0.05, 1, preset.opacity) < 0.99,
    wireframe: Boolean(r.wireframe),
    flatShading: Boolean(r.flatShading),
    castShadow: r.castShadow !== false,
    receiveShadow: r.receiveShadow !== false,
    anim,
    light,
  };
}

export function sanitizeStudioAsset(raw: unknown): StudioAsset | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const metaRaw = (r.meta && typeof r.meta === 'object' ? r.meta : {}) as Record<string, unknown>;
  const validCats = new Set<StudioItemCategory>(STUDIO_CATEGORIES.map((c) => c.id));
  const category: StudioItemCategory =
    typeof metaRaw.category === 'string' && validCats.has(metaRaw.category as StudioItemCategory)
      ? (metaRaw.category as StudioItemCategory)
      : 'decor';
  const rawParts = Array.isArray(r.parts) ? r.parts : [];
  const parts = rawParts
    .slice(0, 120)
    .map((p, i) => sanitizeStudioPart(p, i))
    .filter((p): p is StudioPart => Boolean(p));

  const fpRaw = Array.isArray(metaRaw.footprint) ? metaRaw.footprint : [1, 1];
  const footprint: [number, number] = [
    Math.round(clampNum(fpRaw[0], 1, 6, 1)),
    Math.round(clampNum(fpRaw[1], 1, 6, 1)),
  ];
  const tags = Array.isArray(metaRaw.tags)
    ? metaRaw.tags
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim().slice(0, 24))
        .slice(0, 12)
    : [];

  const validSounds = new Set<StudioItemMeta['soundEffect']>(['none', 'pop', 'chime', 'wood', 'bell', 'coin']);
  const soundEffect: StudioItemMeta['soundEffect'] =
    typeof metaRaw.soundEffect === 'string' && validSounds.has(metaRaw.soundEffect as StudioItemMeta['soundEffect'])
      ? (metaRaw.soundEffect as StudioItemMeta['soundEffect'])
      : 'pop';

  const recipe: StudioRecipeIngredient[] = Array.isArray(metaRaw.recipe)
    ? metaRaw.recipe
        .filter((it) => it && typeof it === 'object' && typeof (it as { itemId?: unknown }).itemId === 'string')
        .map((it) => ({
          itemId: String((it as { itemId: string }).itemId).trim().slice(0, 32),
          qty: Math.round(clampNum((it as { qty?: unknown }).qty, 1, 999, 1)),
        }))
        .filter((it) => it.itemId.length > 0)
        .slice(0, 8)
    : [];

  const slug = slugifyStudioId(String(metaRaw.slug || r.id || 'custom_item'));
  const now = Date.now();
  const thumb =
    typeof r.thumbnailDataUrl === 'string' && r.thumbnailDataUrl.startsWith('data:image/')
      ? r.thumbnailDataUrl.slice(0, 320000)
      : undefined;

  let externalModel: ExternalModelMeta | undefined;
  if (r.externalModel && typeof r.externalModel === 'object') {
    const em = r.externalModel as Record<string, unknown>;
    const validFormats = new Set<string>(SUPPORTED_MODEL_FORMATS.map((f) => f.ext));
    const storageKey = typeof em.storageKey === 'string' ? em.storageKey.trim().slice(0, 80) : '';
    const rawFormat = typeof em.format === 'string' ? em.format.trim().toLowerCase() : '';
    if (storageKey && validFormats.has(rawFormat)) {
      externalModel = {
        storageKey,
        fileName: typeof em.fileName === 'string' && em.fileName.trim() ? em.fileName.trim().slice(0, 80) : `model.${rawFormat}`,
        format: rawFormat as SupportedModelExt,
        fileSizeBytes: Math.round(clampNum(em.fileSizeBytes, 0, 100_000_000, 0)),
        triangles: Math.round(clampNum(em.triangles, 0, 5_000_000, 0)),
        meshCount: Math.round(clampNum(em.meshCount, 0, 10_000, 0)),
        originalSize: clampVec3(em.originalSize, 0.001, 10000, [1, 1, 1]),
        fittedSize: clampVec3(em.fittedSize, 0.001, 50, [1, 1, 1]),
        scaleFactor: clampNum(em.scaleFactor, 0.0001, 500, 1),
        offset: clampVec3(em.offset, -500, 500, [0, 0, 0]),
        rotationOffsetDeg: clampVec3(em.rotationOffsetDeg, -360, 360, [0, 0, 0]),
        convertZUp: Boolean(em.convertZUp),
        autoFit: em.autoFit !== false,
        colorTint: typeof em.colorTint === 'string' ? safeHex(em.colorTint, '#ffffff') : undefined,
        useCustomTint: Boolean(em.useCustomTint),
        importedAtMs: Math.round(clampNum(em.importedAtMs, 0, 9_999_999_999_999, now)),
      };
    }
  }

  return {
    id: typeof r.id === 'string' && r.id.trim() ? r.id.trim().slice(0, 64) : makeStudioId('asset'),
    version: 1,
    meta: {
      slug,
      nameTh:
        typeof metaRaw.nameTh === 'string' && metaRaw.nameTh.trim()
          ? metaRaw.nameTh.trim().slice(0, 60)
          : slug,
      nameEn:
        typeof metaRaw.nameEn === 'string' && metaRaw.nameEn.trim()
          ? metaRaw.nameEn.trim().slice(0, 60)
          : toPascalCase(slug),
      category,
      footprint,
      buyPrice: Math.round(clampNum(metaRaw.buyPrice, 0, 10_000_000, 100)),
      sellPrice: Math.round(clampNum(metaRaw.sellPrice, 0, 10_000_000, 50)),
      expReward: Math.round(clampNum(metaRaw.expReward, 0, 100_000, 10)),
      unlockLevel: Math.round(clampNum(metaRaw.unlockLevel, 1, 200, 1)),
      descriptionTh: typeof metaRaw.descriptionTh === 'string' ? metaRaw.descriptionTh.slice(0, 240) : '',
      descriptionEn: typeof metaRaw.descriptionEn === 'string' ? metaRaw.descriptionEn.slice(0, 240) : '',
      accountBound: Boolean(metaRaw.accountBound),
      eventOnly: Boolean(metaRaw.eventOnly),
      rotatable: metaRaw.rotatable !== false,
      storable: metaRaw.storable !== false,
      walkable: Boolean(metaRaw.walkable),
      stackLimit: Math.round(clampNum(metaRaw.stackLimit, 1, 999, 99)),
      craftTimeSec: Math.round(clampNum(metaRaw.craftTimeSec, 0, 86400, 0)),
      soundEffect,
      recipe,
      tags,
      publishedToShop: metaRaw.publishedToShop !== false,
      currency: metaRaw.currency === 'diamond' ? 'diamond' : 'coin',
      shopTab:
        metaRaw.shopTab === 'deco' ||
        metaRaw.shopTab === 'diamond' ||
        metaRaw.shopTab === 'machine' ||
        metaRaw.shopTab === 'farm' ||
        metaRaw.shopTab === 'orchard'
          ? metaRaw.shopTab
          : undefined,
    },
    parts: parts.length > 0 ? parts : [createStudioPart('box', { name: 'Base', position: [0, 0.5, 0] })],
    externalModel,
    createdAtMs: Math.round(clampNum(r.createdAtMs, 0, 9_999_999_999_999, now)),
    updatedAtMs: Math.round(clampNum(r.updatedAtMs, 0, 9_999_999_999_999, now)),
    thumbnailDataUrl: thumb,
  };
}

export function createStudioTemplates(): StudioAsset[] {
  const now = Date.now();
  return [
    {
      id: 'tpl_crystal_lantern',
      version: 1,
      meta: {
        slug: 'crystal_lantern',
        nameTh: 'โคมไฟคริสตัล',
        nameEn: 'Crystal Lantern',
        category: 'decor',
        footprint: [1, 1],
        buyPrice: 450,
        sellPrice: 225,
        expReward: 25,
        unlockLevel: 5,
        descriptionTh: 'โคมไฟคริสตัลเรืองแสงสีฟ้าประดับทางเดินฟาร์ม',
        descriptionEn: 'Glowing cyan crystal lantern for cozy farm paths.',
        accountBound: false,
        eventOnly: false,
        rotatable: true,
        storable: true,
        walkable: false,
        stackLimit: 99,
        craftTimeSec: 0,
        soundEffect: 'chime',
        recipe: [],
        tags: ['light', 'crystal', 'decor'],
      },
      parts: [
        createStudioPart('cylinder', { id: 'cl_base', name: 'Stone Base', position: [0, 0.08, 0], scale: [0.68, 0.16, 0.68], materialPreset: 'stone', color: '#7b848c' }),
        createStudioPart('cylinder', { id: 'cl_collar', name: 'Gold Collar', position: [0, 0.2, 0], scale: [0.46, 0.08, 0.46], materialPreset: 'brushed_gold', color: '#e9b842' }),
        createStudioPart('cylinder', { id: 'cl_post', name: 'Iron Post', position: [0, 0.72, 0], scale: [0.14, 1.0, 0.14], materialPreset: 'chrome', color: '#4c5660', metalness: 0.75, roughness: 0.35 }),
        createStudioPart('octahedron', {
          id: 'cl_gem',
          name: 'Glow Crystal',
          position: [0, 1.48, 0],
          scale: [0.32, 0.46, 0.32],
          materialPreset: 'emissive_neon',
          color: '#7dd3fc',
          emissive: '#38bdf8',
          emissiveIntensity: 1.55,
          anim: { spinY: 1.1, bobAmp: 0.05, bobSpeed: 2.2, pulseAmp: 0.06 },
          light: { enabled: true, color: '#38bdf8', intensity: 2.2, distance: 7 },
        }),
        createStudioPart('cone', { id: 'cl_cap', name: 'Top Cap', position: [0, 1.94, 0], scale: [0.46, 0.28, 0.46], materialPreset: 'brushed_gold', color: '#f2bd3a' }),
        createStudioPart('torus', { id: 'cl_ring', name: 'Halo Ring', position: [0, 1.48, 0], rotationDeg: [90, 0, 0], scale: [0.44, 0.44, 0.18], materialPreset: 'brushed_gold', color: '#f5cb5c', anim: { spinZ: -1.4 } }),
      ],
      createdAtMs: now,
      updatedAtMs: now,
    },
    {
      id: 'tpl_gold_trophy',
      version: 1,
      meta: {
        slug: 'gold_trophy',
        nameTh: 'ถ้วยรางวัลทองคำ',
        nameEn: 'Gold Trophy',
        category: 'decor',
        footprint: [1, 1],
        buyPrice: 2500,
        sellPrice: 1250,
        expReward: 120,
        unlockLevel: 12,
        descriptionTh: 'ถ้วยรางวัลแห่งความสำเร็จของชาวฟาร์มระดับตำนาน',
        descriptionEn: 'Prestigious golden trophy for champion farmers.',
        accountBound: true,
        eventOnly: true,
        rotatable: true,
        storable: true,
        walkable: false,
        stackLimit: 10,
        craftTimeSec: 0,
        soundEffect: 'coin',
        recipe: [],
        tags: ['gold', 'trophy', 'reward'],
      },
      parts: [
        createStudioPart('rounded_box', { id: 'gt_pedestal', name: 'Marble Base', position: [0, 0.14, 0], scale: [0.82, 0.28, 0.82], materialPreset: 'stone', color: '#475569' }),
        createStudioPart('box', { id: 'gt_plaque', name: 'Gold Plaque', position: [0, 0.14, 0.42], scale: [0.46, 0.14, 0.04], materialPreset: 'brushed_gold', color: '#facc15' }),
        createStudioPart('cylinder', { id: 'gt_stem', name: 'Stem', position: [0, 0.48, 0], scale: [0.18, 0.42, 0.18], materialPreset: 'brushed_gold', color: '#eab308' }),
        createStudioPart('lathe_vase', { id: 'gt_cup', name: 'Trophy Cup', position: [0, 0.96, 0], scale: [0.58, 0.68, 0.58], materialPreset: 'brushed_gold', color: '#fbbf24' }),
        createStudioPart('octahedron', { id: 'gt_star', name: 'Crown Gem', position: [0, 1.56, 0], scale: [0.18, 0.24, 0.18], materialPreset: 'emissive_neon', color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 1.25, anim: { spinY: 1.6, bobAmp: 0.04, bobSpeed: 3.0 } }),
      ],
      createdAtMs: now,
      updatedAtMs: now,
    },
    {
      id: 'tpl_cozy_windmill_mini',
      version: 1,
      meta: {
        slug: 'cozy_windmill_mini',
        nameTh: 'กังหันลมจิ๋ว',
        nameEn: 'Mini Windmill',
        category: 'building',
        footprint: [1, 1],
        buyPrice: 980,
        sellPrice: 490,
        expReward: 48,
        unlockLevel: 7,
        descriptionTh: 'กังหันลมไม้ขนาดกะทัดรัดพร้อมใบพัดหมุนได้',
        descriptionEn: 'Charming wooden mini windmill with spinning sails.',
        accountBound: false,
        eventOnly: false,
        rotatable: true,
        storable: true,
        walkable: false,
        stackLimit: 50,
        craftTimeSec: 0,
        soundEffect: 'wood',
        recipe: [],
        tags: ['windmill', 'building', 'wood'],
      },
      parts: [
        createStudioPart('cylinder', { id: 'wm_foundation', name: 'Stone Base', position: [0, 0.12, 0], scale: [1.02, 0.24, 1.02], materialPreset: 'stone', color: '#94a3b8' }),
        createStudioPart('cylinder', { id: 'wm_tower', name: 'Tower Body', position: [0, 0.88, 0], scale: [0.68, 1.32, 0.68], materialPreset: 'ceramic', color: '#f6efe2', texturePattern: 'brick', textureRepeat: 2 }),
        createStudioPart('cone', { id: 'wm_roof', name: 'Red Roof', position: [0, 1.76, 0], scale: [0.78, 0.56, 0.78], materialPreset: 'painted_gloss', color: '#c84b31' }),
        createStudioPart('rounded_box', { id: 'wm_door', name: 'Wood Door', position: [0, 0.42, 0.34], scale: [0.24, 0.42, 0.08], materialPreset: 'matte_wood', color: '#7c4a2d' }),
        createStudioPart('cylinder', { id: 'wm_hub', name: 'Rotor Hub', position: [0, 1.36, 0.42], rotationDeg: [90, 0, 0], scale: [0.16, 0.22, 0.16], materialPreset: 'matte_wood', color: '#5b361f' }),
        createStudioPart('box', { id: 'wm_blade_v', name: 'Blade Vertical', position: [0, 1.36, 0.52], scale: [0.18, 1.56, 0.04], materialPreset: 'fabric', color: '#f5e6cc', anim: { spinZ: 1.4 } }),
        createStudioPart('box', { id: 'wm_blade_h', name: 'Blade Horizontal', position: [0, 1.36, 0.52], scale: [1.56, 0.18, 0.04], materialPreset: 'fabric', color: '#f5e6cc', anim: { spinZ: 1.4 } }),
        createStudioPart('sphere', { id: 'wm_finial', name: 'Gold Finial', position: [0, 2.08, 0], scale: [0.14, 0.14, 0.14], materialPreset: 'brushed_gold', color: '#f5b82e' }),
      ],
      createdAtMs: now,
      updatedAtMs: now,
    },
    {
      id: 'tpl_market_cart',
      version: 1,
      meta: {
        slug: 'market_cart',
        nameTh: 'รถเข็นขายของ',
        nameEn: 'Market Cart',
        category: 'decor',
        footprint: [2, 1],
        buyPrice: 720,
        sellPrice: 360,
        expReward: 36,
        unlockLevel: 4,
        descriptionTh: 'รถเข็นไม้หลังคาผ้าใบสีสันสดใสสำหรับจัดมุมตลาดนัด',
        descriptionEn: 'Wooden farm stall cart with striped market awning.',
        accountBound: false,
        eventOnly: false,
        rotatable: true,
        storable: true,
        walkable: false,
        stackLimit: 50,
        craftTimeSec: 0,
        soundEffect: 'wood',
        recipe: [],
        tags: ['market', 'cart', 'wood'],
      },
      parts: [
        createStudioPart('rounded_box', { id: 'mc_bed', name: 'Cart Bed', position: [0, 0.56, 0], scale: [1.46, 0.34, 0.86], materialPreset: 'matte_wood', color: '#a46b39' }),
        createStudioPart('cylinder', { id: 'mc_wl', name: 'Wheel Left', position: [-0.46, 0.28, 0.48], rotationDeg: [90, 0, 0], scale: [0.56, 0.1, 0.56], materialPreset: 'matte_wood', color: '#6b4226' }),
        createStudioPart('cylinder', { id: 'mc_wr', name: 'Wheel Right', position: [0.46, 0.28, 0.48], rotationDeg: [90, 0, 0], scale: [0.56, 0.1, 0.56], materialPreset: 'matte_wood', color: '#6b4226' }),
        createStudioPart('cylinder', { id: 'mc_wbl', name: 'Wheel Back Left', position: [-0.46, 0.28, -0.48], rotationDeg: [90, 0, 0], scale: [0.56, 0.1, 0.56], materialPreset: 'matte_wood', color: '#6b4226' }),
        createStudioPart('cylinder', { id: 'mc_wbr', name: 'Wheel Back Right', position: [0.46, 0.28, -0.48], rotationDeg: [90, 0, 0], scale: [0.56, 0.1, 0.56], materialPreset: 'matte_wood', color: '#6b4226' }),
        createStudioPart('cylinder', { id: 'mc_p1', name: 'Post Left', position: [-0.66, 1.08, 0], scale: [0.08, 0.82, 0.08], materialPreset: 'matte_wood', color: '#784c2a' }),
        createStudioPart('cylinder', { id: 'mc_p2', name: 'Post Right', position: [0.66, 1.08, 0], scale: [0.08, 0.82, 0.08], materialPreset: 'matte_wood', color: '#784c2a' }),
        createStudioPart('box', { id: 'mc_awning', name: 'Awning Roof', position: [0, 1.56, 0], rotationDeg: [8, 0, 0], scale: [1.66, 0.12, 1.08], materialPreset: 'fabric', color: '#d94848', texturePattern: 'stripes', textureRepeat: 3 }),
        createStudioPart('icosahedron', { id: 'mc_goods', name: 'Fresh Fruit', position: [0, 0.82, 0.05], scale: [0.34, 0.26, 0.34], materialPreset: 'painted_gloss', color: '#fb923c' }),
      ],
      createdAtMs: now,
      updatedAtMs: now,
    },
    {
      id: 'tpl_blank_cube',
      version: 1,
      meta: {
        slug: 'new_custom_item',
        nameTh: 'ไอเทมใหม่',
        nameEn: 'New Custom Item',
        category: 'decor',
        footprint: [1, 1],
        buyPrice: 100,
        sellPrice: 50,
        expReward: 10,
        unlockLevel: 1,
        descriptionTh: 'ชิ้นงานเริ่มต้นสำหรับสร้างโมเดลใหม่ในสตูดิโอ',
        descriptionEn: 'Blank starter block for sculpting a custom asset.',
        accountBound: false,
        eventOnly: false,
        rotatable: true,
        storable: true,
        walkable: false,
        stackLimit: 99,
        craftTimeSec: 0,
        soundEffect: 'pop',
        recipe: [],
        tags: ['custom'],
        publishedToShop: false,
      },
      parts: [
        createStudioPart('rounded_box', { id: 'blk_base', name: 'Base Block', position: [0, 0.5, 0], scale: [1, 1, 1], materialPreset: 'ceramic', color: '#f1f5f9' }),
      ],
      createdAtMs: now,
      updatedAtMs: now,
    },
  ];
}

export function createProceduralPatternTexture(
  pattern: StudioTexturePattern,
  baseHex: string,
  repeat = 1
): THREE.CanvasTexture | null {
  if (pattern === 'none' || typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const base = new THREE.Color(baseHex);
  const darker = base.clone().multiplyScalar(0.72).getStyle();
  const lighter = base.clone().lerp(new THREE.Color('#ffffff'), 0.24).getStyle();
  ctx.fillStyle = base.getStyle();
  ctx.fillRect(0, 0, size, size);

  if (pattern === 'wood_grain') {
    for (let i = 0; i < 40; i++) {
      const y = (i / 40) * size;
      ctx.strokeStyle = i % 3 === 0 ? darker : lighter;
      ctx.globalAlpha = 0.22 + (i % 5) * 0.04;
      ctx.lineWidth = 2 + (i % 3);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= size; x += 32) {
        ctx.lineTo(x, y + Math.sin(x * 0.03 + i) * 4);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = darker;
    ctx.fillRect(0, 63, size, 2);
    ctx.fillRect(0, 127, size, 2);
    ctx.fillRect(0, 191, size, 2);
  } else if (pattern === 'brick') {
    ctx.fillStyle = lighter;
    ctx.globalAlpha = 0.42;
    const rows = 4;
    const h = size / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillRect(0, r * h, size, 4);
      const offset = (r % 2) * (size / 4);
      for (let c = 0; c < 3; c++) {
        ctx.fillRect((c * (size / 2) + offset) % size, r * h, 4, h);
      }
    }
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = darker;
    for (let r = 0; r < 160; r++) {
      ctx.fillRect((r * 73) % size, (r * 41) % size, 3, 3);
    }
  } else if (pattern === 'checker') {
    ctx.fillStyle = lighter;
    ctx.globalAlpha = 0.65;
    const step = size / 4;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        if ((x + y) % 2 === 0) ctx.fillRect(x * step, y * step, step, step);
      }
    }
  } else if (pattern === 'stripes') {
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.72;
    const w = size / 8;
    for (let i = 0; i < 8; i += 2) {
      ctx.fillRect(i * w, 0, w, size);
    }
  } else if (pattern === 'stone_noise') {
    for (let i = 0; i < 320; i++) {
      const x = (i * 97) % size;
      const y = (i * 53) % size;
      const s = 3 + (i % 7);
      ctx.fillStyle = i % 2 === 0 ? darker : lighter;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(x, y, s, s);
    }
  } else if (pattern === 'metal_brushed') {
    for (let y = 0; y < size; y += 2) {
      ctx.fillStyle = y % 4 === 0 ? lighter : darker;
      ctx.globalAlpha = 0.12 + ((y * 13) % 10) * 0.01;
      ctx.fillRect(0, y, size, 1);
    }
  } else if (pattern === 'grass_blades') {
    for (let i = 0; i < 220; i++) {
      const x = (i * 67) % size;
      const y = (i * 89) % size;
      ctx.strokeStyle = i % 2 === 0 ? lighter : darker;
      ctx.globalAlpha = 0.32;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 10);
      ctx.lineTo(x + (i % 3) - 1, y);
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.needsUpdate = true;
  return tex;
}

export function createPrimitiveGeometry(type: StudioPrimitiveType): THREE.BufferGeometry {
  switch (type) {
    case 'box':
      return new THREE.BoxGeometry(1, 1, 1);
    case 'rounded_box':
      return new RoundedBoxGeometry(1, 1, 1, 3, 0.12);
    case 'sphere':
      return new THREE.SphereGeometry(0.5, 24, 18);
    case 'cylinder':
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
    case 'cone':
      return new THREE.ConeGeometry(0.5, 1, 24);
    case 'torus':
      return new THREE.TorusGeometry(0.42, 0.14, 16, 32);
    case 'torus_knot':
      return new THREE.TorusKnotGeometry(0.34, 0.1, 64, 12);
    case 'capsule':
      return new THREE.CapsuleGeometry(0.32, 0.52, 8, 16);
    case 'plane':
      return new THREE.PlaneGeometry(1, 1);
    case 'dodecahedron':
      return new THREE.DodecahedronGeometry(0.5, 0);
    case 'icosahedron':
      return new THREE.IcosahedronGeometry(0.5, 0);
    case 'octahedron':
      return new THREE.OctahedronGeometry(0.5, 0);
    case 'tetrahedron':
      return new THREE.TetrahedronGeometry(0.55, 0);
    case 'ring':
      return new THREE.RingGeometry(0.28, 0.52, 32);
    case 'extrude_arch': {
      const shape = new THREE.Shape();
      shape.moveTo(-0.5, -0.5);
      shape.lineTo(-0.5, 0.15);
      shape.absarc(0, 0.15, 0.5, Math.PI, 0, true);
      shape.lineTo(0.5, -0.5);
      shape.lineTo(0.26, -0.5);
      shape.lineTo(0.26, 0.12);
      shape.absarc(0, 0.12, 0.26, 0, Math.PI, false);
      shape.lineTo(-0.26, -0.5);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.42,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.025,
        bevelSegments: 2,
      });
      geo.center();
      return geo;
    }
    case 'lathe_vase': {
      const pts = [
        new THREE.Vector2(0.0, -0.5),
        new THREE.Vector2(0.28, -0.5),
        new THREE.Vector2(0.22, -0.34),
        new THREE.Vector2(0.44, -0.05),
        new THREE.Vector2(0.48, 0.24),
        new THREE.Vector2(0.3, 0.42),
        new THREE.Vector2(0.36, 0.5),
        new THREE.Vector2(0.22, 0.5),
        new THREE.Vector2(0.2, 0.34),
      ];
      return new THREE.LatheGeometry(pts, 28);
    }
    default:
      return new THREE.BoxGeometry(1, 1, 1);
  }
}

export type StudioShadingMode = 'shaded' | 'wireframe' | 'clay' | 'xray';

export interface StudioBuiltModel {
  group: THREE.Group;
  partMeshes: Map<string, THREE.Mesh>;
  animatedEntries: Array<{
    mesh: THREE.Mesh;
    baseY: number;
    basePos: THREE.Vector3;
    baseRot: THREE.Euler;
    baseScale: THREE.Vector3;
    anim: StudioPartAnim;
  }>;
  pointLights: THREE.PointLight[];
  triangleCount: number;
  dispose: () => void;
}

export function buildStudioThreeGroup(
  asset: StudioAsset,
  opts?: {
    selectedPartId?: string | null;
    wireframeAll?: boolean;
    shadingMode?: StudioShadingMode;
    explodedAmount?: number;
  }
): StudioBuiltModel {
  const group = new THREE.Group();
  group.name = `studio_${asset.meta.slug}`;
  const partMeshes = new Map<string, THREE.Mesh>();
  const animatedEntries: StudioBuiltModel['animatedEntries'] = [];
  const pointLights: THREE.PointLight[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  let triangleCount = 0;

  const mode: StudioShadingMode = opts?.shadingMode || (opts?.wireframeAll ? 'wireframe' : 'shaded');
  const explode = clampNum(opts?.explodedAmount, 0, 2, 0);

  // Compute rough centroid for exploded view offset
  const centroid = new THREE.Vector3();
  if (explode > 0 && asset.parts.length > 0) {
    asset.parts.forEach((p) => {
      centroid.x += p.position[0];
      centroid.y += p.position[1];
      centroid.z += p.position[2];
    });
    centroid.divideScalar(asset.parts.length);
  }

  for (const part of asset.parts) {
    const geo = createPrimitiveGeometry(part.type);
    geometries.push(geo);
    const tris = geo.index ? geo.index.count / 3 : (geo.attributes.position?.count || 0) / 3;
    triangleCount += Math.round(tris);

    const isTwoSided = part.type === 'plane' || part.type === 'ring' || part.type === 'lathe_vase';
    let mat: THREE.MeshStandardMaterial;

    if (mode === 'clay') {
      mat = new THREE.MeshStandardMaterial({
        color: 0xd9dde2,
        roughness: 0.78,
        metalness: 0.02,
        flatShading: false,
        side: isTwoSided ? THREE.DoubleSide : THREE.FrontSide,
      });
    } else if (mode === 'xray') {
      mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(part.color),
        roughness: 0.4,
        metalness: 0.1,
        opacity: 0.28,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
    } else {
      const tex =
        part.texturePattern && part.texturePattern !== 'none'
          ? createProceduralPatternTexture(part.texturePattern, part.color, part.textureRepeat || 1)
          : null;
      if (tex) textures.push(tex);

      mat = new THREE.MeshStandardMaterial({
        color: tex ? new THREE.Color('#ffffff') : new THREE.Color(part.color),
        map: tex,
        roughness: part.roughness,
        metalness: part.metalness,
        emissive: new THREE.Color(part.emissive || '#000000'),
        emissiveIntensity: part.emissiveIntensity,
        opacity: part.opacity,
        transparent: part.transparent || part.opacity < 0.99,
        wireframe: Boolean(mode === 'wireframe' || opts?.wireframeAll || part.wireframe),
        flatShading: part.flatShading,
        side: isTwoSided ? THREE.DoubleSide : THREE.FrontSide,
      });
    }
    materials.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = part.name;
    mesh.visible = part.visible;

    let ex = 0;
    let ey = 0;
    let ez = 0;
    if (explode > 0) {
      const dx = part.position[0] - centroid.x;
      const dy = part.position[1] - centroid.y;
      const dz = part.position[2] - centroid.z;
      const len = Math.hypot(dx, dy, dz) || 1;
      ex = (dx / len) * explode;
      ey = (dy / len) * explode;
      ez = (dz / len) * explode;
    }

    mesh.position.set(part.position[0] + ex, part.position[1] + ey, part.position[2] + ez);
    mesh.rotation.set(
      THREE.MathUtils.degToRad(part.rotationDeg[0]),
      THREE.MathUtils.degToRad(part.rotationDeg[1]),
      THREE.MathUtils.degToRad(part.rotationDeg[2])
    );
    mesh.scale.set(part.scale[0], part.scale[1], part.scale[2]);
    mesh.castShadow = mode !== 'xray' && part.castShadow;
    mesh.receiveShadow = mode !== 'xray' && part.receiveShadow;
    mesh.userData.studioPartId = part.id;
    mesh.userData.studioPartLocked = part.locked;

    group.add(mesh);
    partMeshes.set(part.id, mesh);

    if (part.light?.enabled && part.visible) {
      const pl = new THREE.PointLight(
        part.light.color,
        part.light.intensity,
        part.light.distance,
        1.6
      );
      pl.position.set(0, 0, 0);
      mesh.add(pl);
      pointLights.push(pl);
    }

    if (
      part.anim &&
      ((part.anim.spinX && part.anim.spinX !== 0) ||
        (part.anim.spinY && part.anim.spinY !== 0) ||
        (part.anim.spinZ && part.anim.spinZ !== 0) ||
        (part.anim.bobAmp && part.anim.bobAmp > 0) ||
        (part.anim.pulseAmp && part.anim.pulseAmp > 0))
    ) {
      animatedEntries.push({
        mesh,
        baseY: mesh.position.y,
        basePos: mesh.position.clone(),
        baseRot: mesh.rotation.clone(),
        baseScale: mesh.scale.clone(),
        anim: part.anim,
      });
    }
  }

  return {
    group,
    partMeshes,
    animatedEntries,
    pointLights,
    triangleCount,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

export function loadStudioAssets(): StudioAsset[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createStudioTemplates();
  }
  try {
    const raw = window.localStorage.getItem(STUDIO_ASSETS_STORAGE_KEY);
    if (!raw) {
      const defaults = createStudioTemplates();
      window.localStorage.setItem(STUDIO_ASSETS_STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return createStudioTemplates();
    const cleaned = parsed
      .map((item) => sanitizeStudioAsset(item))
      .filter((item): item is StudioAsset => Boolean(item));
    return cleaned.length > 0 ? cleaned : createStudioTemplates();
  } catch {
    return createStudioTemplates();
  }
}

export function saveStudioAssets(assets: StudioAsset[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STUDIO_ASSETS_STORAGE_KEY, JSON.stringify(assets));
    window.dispatchEvent(new CustomEvent(STUDIO_ASSETS_UPDATED_EVENT, { detail: { count: assets.length } }));
    scheduleNeonStorePush('studioAssets', assets);
  } catch {
    // quota or storage disabled
  }
}

export function isStudioPlaceableKind(kind: string): boolean {
  return typeof kind === 'string' && kind.startsWith(STUDIO_KIND_PREFIX) && kind.length > STUDIO_KIND_PREFIX.length;
}

export function makeStudioPlaceableKind(assetId: string): string {
  return `${STUDIO_KIND_PREFIX}${assetId}`;
}

export function getStudioAssetIdFromKind(kind: string): string | null {
  if (!isStudioPlaceableKind(kind)) return null;
  return kind.slice(STUDIO_KIND_PREFIX.length);
}

export function resolveStudioShopTab(meta: Pick<StudioItemMeta, 'category' | 'currency' | 'shopTab'>): StudioShopTab {
  if (meta.currency === 'diamond' || meta.shopTab === 'diamond') return 'diamond';
  if (meta.shopTab) return meta.shopTab;
  if (meta.category === 'building') return 'machine';
  if (meta.category === 'crop') return 'farm';
  return 'deco';
}

export const STUDIO_SHOP_TAB_LABELS: Array<{ id: StudioShopTab; labelTh: string; labelEn: string }> = [
  { id: 'deco', labelTh: 'ของแต่ง', labelEn: 'Decor' },
  { id: 'diamond', labelTh: 'ของแต่งเพชร', labelEn: 'Diamond Decor' },
  { id: 'machine', labelTh: 'แปรรูป / อาคาร', labelEn: 'Machines / Buildings' },
  { id: 'farm', labelTh: 'แปลงดิน / ฟาร์ม', labelEn: 'Farm' },
  { id: 'orchard', labelTh: 'สวนผลไม้', labelEn: 'Orchard' },
];

export function getPublishedStudioShopItems(assets: StudioAsset[]): StudioAsset[] {
  return assets.filter((a) => a.meta.publishedToShop !== false);
}

export interface StudioResolvedPlaceableDef {
  kind: string;
  name: string;
  nameEn: string;
  shopTab: 'farm' | 'orchard' | 'animal' | 'fish' | 'machine' | 'pet' | 'deco' | 'xmas' | 'landmark';
  width: number;
  depth: number;
  cost: number;
  currency: 'coin' | 'diamond';
  unlockLevel: number;
  rotatable: boolean;
  storable: boolean;
  accountBound: boolean;
  desc: string;
  color: string;
  isStudioCustom: true;
  studioAssetId: string;
  thumbnailDataUrl?: string;
  eventOnly: boolean;
}

export function buildPlaceableDefFromStudioAsset(asset: StudioAsset): StudioResolvedPlaceableDef {
  const targetTab = resolveStudioShopTab(asset.meta);
  const currency: 'coin' | 'diamond' = asset.meta.currency === 'diamond' || targetTab === 'diamond' ? 'diamond' : 'coin';
  const mappedShopTab: StudioResolvedPlaceableDef['shopTab'] = targetTab === 'diamond' ? 'deco' : targetTab;
  return {
    kind: makeStudioPlaceableKind(asset.id),
    name: asset.meta.nameTh || asset.meta.nameEn || asset.meta.slug,
    nameEn: asset.meta.nameEn || asset.meta.nameTh || asset.meta.slug,
    shopTab: mappedShopTab,
    width: asset.meta.footprint[0],
    depth: asset.meta.footprint[1],
    cost: Math.max(0, Math.round(asset.meta.buyPrice || 0)),
    currency,
    unlockLevel: Math.max(1, Math.round(asset.meta.unlockLevel || 1)),
    rotatable: asset.meta.rotatable !== false,
    storable: asset.meta.storable !== false,
    accountBound: Boolean(asset.meta.accountBound),
    desc: asset.meta.descriptionTh || asset.meta.descriptionEn || 'ไอเทมสร้างจาก Studio',
    color: asset.parts[0]?.color || '#e2e8f0',
    isStudioCustom: true,
    studioAssetId: asset.id,
    thumbnailDataUrl: asset.thumbnailDataUrl,
    eventOnly: Boolean(asset.meta.eventOnly),
  };
}

export function getStudioAssetById(assetId: string, assets?: StudioAsset[]): StudioAsset | null {
  const list = assets ?? loadStudioAssets();
  return list.find((a) => a.id === assetId) || null;
}

export function getStudioAssetByKind(kind: string, assets?: StudioAsset[]): StudioAsset | null {
  const id = getStudioAssetIdFromKind(kind);
  if (!id) return null;
  return getStudioAssetById(id, assets);
}

export function getStudioPlaceableDef(kind: string, assets?: StudioAsset[]): StudioResolvedPlaceableDef | null {
  const asset = getStudioAssetByKind(kind, assets);
  if (!asset) return null;
  return buildPlaceableDefFromStudioAsset(asset);
}

export function upsertStudioAsset(assets: StudioAsset[], next: StudioAsset): StudioAsset[] {
  const clean = sanitizeStudioAsset({ ...next, updatedAtMs: Date.now() }) || next;
  const idx = assets.findIndex((a) => a.id === clean.id);
  const out = idx >= 0 ? assets.map((a, i) => (i === idx ? clean : a)) : [clean, ...assets];
  saveStudioAssets(out);
  return out;
}

export function deleteStudioAsset(assets: StudioAsset[], id: string): StudioAsset[] {
  const out = assets.filter((a) => a.id !== id);
  saveStudioAssets(out);
  return out;
}

export function duplicateStudioAsset(source: StudioAsset): StudioAsset {
  const now = Date.now();
  const slug = slugifyStudioId(`${source.meta.slug}_copy`);
  return {
    ...source,
    id: makeStudioId('asset'),
    meta: {
      ...source.meta,
      slug,
      nameTh: `${source.meta.nameTh} (สำเนา)`,
      nameEn: `${source.meta.nameEn} Copy`,
      recipe: source.meta.recipe.map((r) => ({ ...r })),
      tags: [...source.meta.tags],
      footprint: [...source.meta.footprint] as [number, number],
    },
    parts: source.parts.map((p) => clonePartWithNewId(p, [0, 0, 0], '')),
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export function loadStudioFarmPlacements(): StudioFarmPlacement[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STUDIO_PLACEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((p) => p && typeof p === 'object' && typeof p.assetId === 'string')
      .map((p) => ({
        id: typeof p.id === 'string' && p.id ? p.id : makeStudioId('plc'),
        assetId: String(p.assetId),
        gx: Math.round(clampNum(p.gx, 0, 17, 9)),
        gz: Math.round(clampNum(p.gz, 0, 15, 8)),
        rotationDeg: clampNum(p.rotationDeg, -360, 360, 0),
        scale: clampNum(p.scale, 0.2, 4, 1),
        createdAtMs: Math.round(clampNum(p.createdAtMs, 0, 9_999_999_999_999, Date.now())),
      }))
      .slice(0, 40);
  } catch {
    return [];
  }
}

export function saveStudioFarmPlacements(placements: StudioFarmPlacement[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STUDIO_PLACEMENTS_STORAGE_KEY, JSON.stringify(placements));
    scheduleNeonStorePush('studioPlacements', placements);
  } catch {
    // ignore storage errors
  }
}

export function addStudioFarmPlacement(
  assetId: string,
  gx: number,
  gz: number,
  rotationDeg = 0,
  scale = 1
): StudioFarmPlacement[] {
  const existing = loadStudioFarmPlacements();
  const next: StudioFarmPlacement = {
    id: makeStudioId('plc'),
    assetId,
    gx: Math.round(clampNum(gx, 0, 17, 9)),
    gz: Math.round(clampNum(gz, 0, 15, 8)),
    rotationDeg,
    scale,
    createdAtMs: Date.now(),
  };
  const out = [...existing, next].slice(-40);
  saveStudioFarmPlacements(out);
  return out;
}

export function updateStudioFarmPlacement(
  placementId: string,
  patch: Partial<Pick<StudioFarmPlacement, 'gx' | 'gz' | 'rotationDeg' | 'scale'>>
): StudioFarmPlacement[] {
  const existing = loadStudioFarmPlacements();
  const out = existing.map((p) =>
    p.id === placementId
      ? {
          ...p,
          gx: patch.gx !== undefined ? Math.round(clampNum(patch.gx, 0, 17, p.gx)) : p.gx,
          gz: patch.gz !== undefined ? Math.round(clampNum(patch.gz, 0, 15, p.gz)) : p.gz,
          rotationDeg:
            patch.rotationDeg !== undefined
              ? clampNum(patch.rotationDeg, -360, 360, p.rotationDeg)
              : p.rotationDeg,
          scale: patch.scale !== undefined ? clampNum(patch.scale, 0.2, 4, p.scale) : p.scale,
        }
      : p
  );
  saveStudioFarmPlacements(out);
  return out;
}

export function removeStudioFarmPlacement(placementId: string): StudioFarmPlacement[] {
  const existing = loadStudioFarmPlacements();
  const out = existing.filter((p) => p.id !== placementId);
  saveStudioFarmPlacements(out);
  return out;
}

export function clearStudioFarmPlacements(): void {
  saveStudioFarmPlacements([]);
}

export function exportStudioBundleJson(assets: StudioAsset[]): string {
  return JSON.stringify(
    {
      format: 'sunnyvale_studio_bundle',
      version: 1,
      exportedAt: new Date().toISOString(),
      assets,
    },
    null,
    2
  );
}

export function importStudioBundleJson(rawText: string): {
  ok: boolean;
  assets: StudioAsset[];
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.assets)
        ? parsed.assets
        : parsed && typeof parsed === 'object' && parsed.meta && parsed.parts
          ? [parsed]
          : null;
    if (!list) {
      return { ok: false, assets: [], error: 'ไม่พบข้อมูล assets ในไฟล์ JSON' };
    }
    const assets = list
      .map((item: unknown) => sanitizeStudioAsset(item))
      .filter((item: StudioAsset | null): item is StudioAsset => Boolean(item));
    if (assets.length === 0) {
      return { ok: false, assets: [], error: 'รายการโมเดลว่างเปล่าหรือไม่ถูกต้อง' };
    }
    return { ok: true, assets };
  } catch (err) {
    return {
      ok: false,
      assets: [],
      error: err instanceof Error ? err.message : 'JSON parse error',
    };
  }
}

function geoCodeForType(type: StudioPrimitiveType): string {
  switch (type) {
    case 'box':
      return 'new THREE.BoxGeometry(1, 1, 1)';
    case 'rounded_box':
      return 'new RoundedBoxGeometry(1, 1, 1, 3, 0.12)';
    case 'sphere':
      return 'new THREE.SphereGeometry(0.5, 24, 18)';
    case 'cylinder':
      return 'new THREE.CylinderGeometry(0.5, 0.5, 1, 24)';
    case 'cone':
      return 'new THREE.ConeGeometry(0.5, 1, 24)';
    case 'torus':
      return 'new THREE.TorusGeometry(0.42, 0.14, 16, 32)';
    case 'torus_knot':
      return 'new THREE.TorusKnotGeometry(0.34, 0.1, 64, 12)';
    case 'capsule':
      return 'new THREE.CapsuleGeometry(0.32, 0.52, 8, 16)';
    case 'plane':
      return 'new THREE.PlaneGeometry(1, 1)';
    case 'dodecahedron':
      return 'new THREE.DodecahedronGeometry(0.5, 0)';
    case 'icosahedron':
      return 'new THREE.IcosahedronGeometry(0.5, 0)';
    case 'octahedron':
      return 'new THREE.OctahedronGeometry(0.5, 0)';
    case 'tetrahedron':
      return 'new THREE.TetrahedronGeometry(0.55, 0)';
    case 'ring':
      return 'new THREE.RingGeometry(0.28, 0.52, 32)';
    case 'extrude_arch':
      return 'createExtrudeArchGeo()';
    case 'lathe_vase':
      return 'createLatheVaseGeo()';
  }
}

export function generateTypeScriptModelCode(asset: StudioAsset): string {
  const fnName = `build${toPascalCase(asset.meta.slug)}`;
  const needsRounded = asset.parts.some((p) => p.type === 'rounded_box');
  const fmt = (n: number) => Number(n.toFixed(3));
  const lines: string[] = [
    `// Generated by Sunnyvale Developer Studio`,
    `// Item: ${asset.meta.nameEn} (${asset.meta.nameTh})`,
    `import * as THREE from 'three';`,
    ...(needsRounded ? [`import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';`] : []),
    ``,
    `export function ${fnName}(): THREE.Group {`,
    `  const group = new THREE.Group();`,
    `  group.name = ${JSON.stringify(asset.meta.slug)};`,
    ``,
  ];

  asset.parts.forEach((p, idx) => {
    const varName = `part${idx}`;
    const matName = `mat${idx}`;
    const isTwoSided = p.type === 'plane' || p.type === 'ring' || p.type === 'lathe_vase';
    lines.push(`  // ${p.name}`);
    lines.push(`  const ${matName} = new THREE.MeshStandardMaterial({`);
    lines.push(`    color: ${JSON.stringify(p.color)},`);
    lines.push(`    roughness: ${fmt(p.roughness)},`);
    lines.push(`    metalness: ${fmt(p.metalness)},`);
    if (p.emissiveIntensity > 0) {
      lines.push(`    emissive: ${JSON.stringify(p.emissive)},`);
      lines.push(`    emissiveIntensity: ${fmt(p.emissiveIntensity)},`);
    }
    if (p.transparent || p.opacity < 0.99) {
      lines.push(`    opacity: ${fmt(p.opacity)},`);
      lines.push(`    transparent: true,`);
    }
    if (p.flatShading) lines.push(`    flatShading: true,`);
    if (p.wireframe) lines.push(`    wireframe: true,`);
    if (isTwoSided) lines.push(`    side: THREE.DoubleSide,`);
    lines.push(`  });`);
    lines.push(`  const ${varName} = new THREE.Mesh(${geoCodeForType(p.type)}, ${matName});`);
    lines.push(`  ${varName}.name = ${JSON.stringify(p.name)};`);
    lines.push(`  ${varName}.position.set(${fmt(p.position[0])}, ${fmt(p.position[1])}, ${fmt(p.position[2])});`);
    lines.push(
      `  ${varName}.rotation.set(${fmt((p.rotationDeg[0] * Math.PI) / 180)}, ${fmt((p.rotationDeg[1] * Math.PI) / 180)}, ${fmt((p.rotationDeg[2] * Math.PI) / 180)});`
    );
    lines.push(`  ${varName}.scale.set(${fmt(p.scale[0])}, ${fmt(p.scale[1])}, ${fmt(p.scale[2])});`);
    lines.push(`  ${varName}.castShadow = ${p.castShadow};`);
    lines.push(`  ${varName}.receiveShadow = ${p.receiveShadow};`);
    if (p.light?.enabled) {
      lines.push(
        `  ${varName}.add(new THREE.PointLight(${JSON.stringify(p.light.color)}, ${fmt(p.light.intensity)}, ${fmt(p.light.distance)}, 1.6));`
      );
    }
    if (!p.visible) lines.push(`  ${varName}.visible = false;`);
    lines.push(`  group.add(${varName});`);
    lines.push(``);
  });

  lines.push(`  return group;`);
  lines.push(`}`);
  lines.push(``);
  lines.push(`// Suggested Data Config (${asset.meta.category}):`);
  if (asset.meta.category === 'product' || asset.meta.category === 'crop') {
    lines.push(`export const ${toPascalCase(asset.meta.slug).toUpperCase()}_PRODUCT = {`);
    lines.push(`  id: ${JSON.stringify(asset.meta.slug)},`);
    lines.push(`  name: ${JSON.stringify(asset.meta.nameTh)},`);
    lines.push(`  sellPrice: ${asset.meta.sellPrice},`);
    lines.push(`  expReward: ${asset.meta.expReward},`);
    lines.push(`  unlockLevel: ${asset.meta.unlockLevel},`);
    lines.push(`  storage: ${JSON.stringify(asset.meta.category === 'crop' ? 'silo' : 'barn')},`);
    lines.push(`  stackLimit: ${asset.meta.stackLimit},`);
    if (asset.meta.recipe.length > 0) {
      lines.push(`  recipe: ${JSON.stringify(asset.meta.recipe)},`);
      lines.push(`  craftTimeSec: ${asset.meta.craftTimeSec},`);
    }
    lines.push(`};`);
  } else {
    lines.push(`export const ${toPascalCase(asset.meta.slug).toUpperCase()}_PLACEABLE = {`);
    lines.push(`  kind: ${JSON.stringify(asset.meta.slug)},`);
    lines.push(`  name: ${JSON.stringify(asset.meta.nameTh)},`);
    lines.push(`  shopTab: ${JSON.stringify(asset.meta.category === 'building' ? 'machine' : 'decor')},`);
    lines.push(`  width: ${asset.meta.footprint[0]},`);
    lines.push(`  depth: ${asset.meta.footprint[1]},`);
    lines.push(`  cost: ${asset.meta.buyPrice},`);
    lines.push(`  unlockLevel: ${asset.meta.unlockLevel},`);
    lines.push(`  rotatable: ${asset.meta.rotatable},`);
    lines.push(`  storable: ${asset.meta.storable},`);
    lines.push(`  walkable: ${asset.meta.walkable},`);
    lines.push(`  desc: ${JSON.stringify(asset.meta.descriptionTh || asset.meta.descriptionEn)},`);
    lines.push(`  color: ${JSON.stringify(asset.parts[0]?.color || '#e2e8f0')},`);
    lines.push(`};`);
  }

  return lines.join('\n');
}
