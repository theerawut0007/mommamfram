import * as THREE from 'three';
import { AnimalRig } from './animalPhysics';
import {
  BRIDGE_ARCH_HEIGHT,
  BRIDGE_SPAN_LEN,
  PLACEABLES,
  ROAD_BASE_Y,
  ROAD_WORLD_WIDTH,
  TILE_SIZE,
  getRoadDeckSlope,
  getRoadDeckY,
} from './data';
import { ProceduralTextures } from './textures';
import { AnimalKind, CropId, PlaceableKind } from './types';

export interface FarmMaterials {
  textures: ProceduralTextures;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  woodLight: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  barnRed: THREE.MeshPhysicalMaterial;
  roofSlate: THREE.MeshStandardMaterial;
  roofRed: THREE.MeshPhysicalMaterial;
  roofBlue: THREE.MeshPhysicalMaterial;
  cream: THREE.MeshStandardMaterial;
  whiteTrim: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  stoneDark: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  metalDark: THREE.MeshStandardMaterial;
  soil: THREE.MeshStandardMaterial;
  soilWet: THREE.MeshPhysicalMaterial;
  soilFertilized: THREE.MeshPhysicalMaterial;
  grassDark: THREE.MeshStandardMaterial;
  grassMid: THREE.MeshStandardMaterial;
  grassWarm: THREE.MeshStandardMaterial;
  pineGreen: THREE.MeshStandardMaterial;
  hayGold: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshPhysicalMaterial;
  mud: THREE.MeshPhysicalMaterial;
  water: THREE.MeshPhysicalMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  lanternBulb: THREE.MeshStandardMaterial;
  headlightGlow: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  shadowDisc: THREE.MeshBasicMaterial;
  tire: THREE.MeshStandardMaterial;
  setPbrQuality: (quality: 'low' | 'medium' | 'high' | 'ultra') => void;
  dispose: () => void;
}

export function createFarmMaterials(textures: ProceduralTextures): FarmMaterials {
  const normalScaleTargets: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = [];
  const envTargets: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = [];

  const regNormal = <T extends THREE.MeshStandardMaterial>(mat: T, base: number): T => {
    normalScaleTargets.push({ mat, base });
    return mat;
  };
  const regEnv = <T extends THREE.MeshStandardMaterial>(mat: T, base: number): T => {
    envTargets.push({ mat, base });
    return mat;
  };

  const mats: FarmMaterials = {
    textures,
    wood: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.wood.map,
        normalMap: textures.wood.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: textures.wood.roughnessMap,
        roughness: 1.0,
        aoMap: textures.wood.aoMap,
        aoMapIntensity: 0.72,
        metalness: 0.02,
      }),
      0.85
    ),
    woodDark: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0xd9c2ad,
        map: textures.woodDark.map,
        normalMap: textures.woodDark.normalMap,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughnessMap: textures.woodDark.roughnessMap,
        roughness: 1.0,
        aoMap: textures.woodDark.aoMap,
        aoMapIntensity: 0.78,
        metalness: 0.02,
      }),
      0.95
    ),
    woodLight: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0xffe4be,
        map: textures.wood.map,
        normalMap: textures.wood.normalMap,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: textures.wood.roughnessMap,
        roughness: 1.0,
        aoMap: textures.wood.aoMap,
        aoMapIntensity: 0.58,
        metalness: 0.02,
      }),
      0.75
    ),
    bark: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.bark.map,
        normalMap: textures.bark.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: textures.bark.roughnessMap,
        roughness: 1.0,
        aoMap: textures.bark.aoMap,
        aoMapIntensity: 0.82,
        metalness: 0.0,
      }),
      1.15
    ),
    barnRed: regEnv(
      regNormal(
        new THREE.MeshPhysicalMaterial({
          color: 0xd1332b,
          map: textures.barnSiding.map,
          normalMap: textures.barnSiding.normalMap,
          normalScale: new THREE.Vector2(0.95, 0.95),
          roughnessMap: textures.barnSiding.roughnessMap,
          roughness: 1.0,
          aoMap: textures.barnSiding.aoMap,
          aoMapIntensity: 0.72,
          metalness: 0.04,
          clearcoat: 0.2,
          clearcoatRoughness: 0.52,
          envMapIntensity: 0.9,
        }),
        0.95
      ),
      0.9
    ),
    roofSlate: regEnv(
      regNormal(
        new THREE.MeshStandardMaterial({
          color: 0x56626e,
          map: textures.roofShingle.map,
          normalMap: textures.roofShingle.normalMap,
          normalScale: new THREE.Vector2(1.2, 1.2),
          roughnessMap: textures.roofShingle.roughnessMap,
          roughness: 1.0,
          aoMap: textures.roofShingle.aoMap,
          aoMapIntensity: 0.78,
          metalness: 0.14,
          envMapIntensity: 1.05,
        }),
        1.2
      ),
      1.05
    ),
    roofRed: regEnv(
      regNormal(
        new THREE.MeshPhysicalMaterial({
          color: 0xb8352a,
          map: textures.roofTile.map,
          normalMap: textures.roofTile.normalMap,
          normalScale: new THREE.Vector2(1.25, 1.25),
          roughnessMap: textures.roofTile.roughnessMap,
          roughness: 1.0,
          aoMap: textures.roofTile.aoMap,
          aoMapIntensity: 0.75,
          metalness: 0.06,
          clearcoat: 0.36,
          clearcoatRoughness: 0.32,
          envMapIntensity: 1.15,
        }),
        1.25
      ),
      1.15
    ),
    roofBlue: regEnv(
      regNormal(
        new THREE.MeshPhysicalMaterial({
          color: 0x387cb8,
          map: textures.roofTile.map,
          normalMap: textures.roofTile.normalMap,
          normalScale: new THREE.Vector2(1.2, 1.2),
          roughnessMap: textures.roofTile.roughnessMap,
          roughness: 1.0,
          aoMap: textures.roofTile.aoMap,
          aoMapIntensity: 0.72,
          metalness: 0.14,
          clearcoat: 0.42,
          clearcoatRoughness: 0.28,
          envMapIntensity: 1.2,
        }),
        1.2
      ),
      1.2
    ),
    cream: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0xf4e4c6,
        map: textures.plaster.map,
        normalMap: textures.plaster.normalMap,
        normalScale: new THREE.Vector2(0.42, 0.42),
        roughnessMap: textures.plaster.roughnessMap,
        roughness: 1.0,
        aoMap: textures.plaster.aoMap,
        aoMapIntensity: 0.55,
        metalness: 0.02,
      }),
      0.42
    ),
    whiteTrim: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0xfffaf2,
        normalMap: textures.plaster.normalMap,
        normalScale: new THREE.Vector2(0.24, 0.24),
        roughnessMap: textures.plaster.roughnessMap,
        roughness: 0.82,
        metalness: 0.02,
      }),
      0.24
    ),
    stone: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0xd9cfc0,
        map: textures.stone.map,
        normalMap: textures.stone.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: textures.stone.roughnessMap,
        roughness: 1.0,
        aoMap: textures.stone.aoMap,
        aoMapIntensity: 0.82,
        metalness: 0.03,
      }),
      1.15
    ),
    stoneDark: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0x8d877e,
        map: textures.stone.map,
        normalMap: textures.stone.normalMap,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughnessMap: textures.stone.roughnessMap,
        roughness: 1.0,
        aoMap: textures.stone.aoMap,
        aoMapIntensity: 0.85,
        metalness: 0.05,
      }),
      1.2
    ),
    metal: regEnv(
      regNormal(
        new THREE.MeshStandardMaterial({
          color: 0xdce4ec,
          map: textures.metal.map,
          normalMap: textures.metal.normalMap,
          normalScale: new THREE.Vector2(0.45, 0.45),
          roughnessMap: textures.metal.roughnessMap,
          roughness: 1.0,
          aoMap: textures.metal.aoMap,
          aoMapIntensity: 0.45,
          metalness: 0.9,
          envMapIntensity: 1.35,
        }),
        0.45
      ),
      1.35
    ),
    metalDark: regEnv(
      regNormal(
        new THREE.MeshStandardMaterial({
          color: 0x3b424a,
          normalMap: textures.metal.normalMap,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughnessMap: textures.metal.roughnessMap,
          roughness: 1.0,
          metalness: 0.82,
          envMapIntensity: 1.15,
        }),
        0.55
      ),
      1.15
    ),
    soil: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.soil.map,
        normalMap: textures.soil.normalMap,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughnessMap: textures.soil.roughnessMap,
        roughness: 1.0,
        aoMap: textures.soil.aoMap,
        aoMapIntensity: 0.86,
        metalness: 0.0,
      }),
      1.35
    ),
    soilWet: regEnv(
      regNormal(
        new THREE.MeshPhysicalMaterial({
          color: 0xb8a38c,
          map: textures.soil.map,
          normalMap: textures.soil.normalMap,
          normalScale: new THREE.Vector2(1.4, 1.4),
          roughnessMap: textures.soil.roughnessMap,
          roughness: 0.62,
          aoMap: textures.soil.aoMap,
          aoMapIntensity: 0.92,
          metalness: 0.02,
          clearcoat: 0.32,
          clearcoatRoughness: 0.28,
          envMapIntensity: 0.85,
        }),
        1.4
      ),
      0.85
    ),
    soilFertilized: regEnv(
      regNormal(
        new THREE.MeshPhysicalMaterial({
          color: 0xccb894,
          map: textures.soil.map,
          normalMap: textures.soil.normalMap,
          normalScale: new THREE.Vector2(1.38, 1.38),
          roughnessMap: textures.soil.roughnessMap,
          roughness: 0.72,
          aoMap: textures.soil.aoMap,
          aoMapIntensity: 0.88,
          emissive: 0x3b2c08,
          emissiveIntensity: 0.14,
          metalness: 0.02,
          clearcoat: 0.22,
          clearcoatRoughness: 0.36,
          envMapIntensity: 0.85,
        }),
        1.38
      ),
      0.85
    ),
    grassDark: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0x3f8a2b,
        map: textures.foliage.map,
        normalMap: textures.foliage.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: textures.foliage.roughnessMap,
        roughness: 1.0,
        aoMap: textures.foliage.aoMap,
        aoMapIntensity: 0.65,
        metalness: 0.0,
      }),
      0.85
    ),
    grassMid: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0x5ab03a,
        map: textures.foliage.map,
        normalMap: textures.foliage.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: textures.foliage.roughnessMap,
        roughness: 1.0,
        aoMap: textures.foliage.aoMap,
        aoMapIntensity: 0.62,
        metalness: 0.0,
      }),
      0.85
    ),
    grassWarm: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0x80cc42,
        map: textures.foliage.map,
        normalMap: textures.foliage.normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughnessMap: textures.foliage.roughnessMap,
        roughness: 1.0,
        aoMap: textures.foliage.aoMap,
        aoMapIntensity: 0.56,
        metalness: 0.0,
      }),
      0.8
    ),
    pineGreen: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0x347542,
        map: textures.foliage.map,
        normalMap: textures.foliage.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: textures.foliage.roughnessMap,
        roughness: 1.0,
        aoMap: textures.foliage.aoMap,
        aoMapIntensity: 0.68,
        metalness: 0.0,
      }),
      0.9
    ),
    hayGold: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0xffdf7a,
        map: textures.hay.map,
        normalMap: textures.hay.normalMap,
        normalScale: new THREE.Vector2(1.05, 1.05),
        roughnessMap: textures.hay.roughnessMap,
        roughness: 1.0,
        aoMap: textures.hay.aoMap,
        aoMapIntensity: 0.72,
        metalness: 0.0,
      }),
      1.05
    ),
    brick: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.brick.map,
        normalMap: textures.brick.normalMap,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: textures.brick.roughnessMap,
        roughness: 1.0,
        aoMap: textures.brick.aoMap,
        aoMapIntensity: 0.82,
        metalness: 0.02,
      }),
      1.25
    ),
    terracotta: regEnv(
      regNormal(
        new THREE.MeshPhysicalMaterial({
          color: 0xd9733c,
          map: textures.roofTile.map,
          normalMap: textures.roofTile.normalMap,
          normalScale: new THREE.Vector2(0.95, 0.95),
          roughnessMap: textures.roofTile.roughnessMap,
          roughness: 1.0,
          aoMap: textures.roofTile.aoMap,
          aoMapIntensity: 0.62,
          metalness: 0.04,
          clearcoat: 0.16,
          clearcoatRoughness: 0.48,
          envMapIntensity: 0.9,
        }),
        0.95
      ),
      0.9
    ),
    mud: regEnv(
      regNormal(
        new THREE.MeshPhysicalMaterial({
          color: 0x6b4b32,
          map: textures.soil.map,
          normalMap: textures.soil.normalMap,
          normalScale: new THREE.Vector2(0.9, 0.9),
          roughness: 0.28,
          metalness: 0.06,
          clearcoat: 0.72,
          clearcoatRoughness: 0.16,
          envMapIntensity: 1.1,
        }),
        0.9
      ),
      1.1
    ),
    water: regEnv(
      regNormal(
        new THREE.MeshPhysicalMaterial({
          color: 0x2ea8db,
          normalMap: textures.waterNormal,
          normalScale: new THREE.Vector2(0.58, 0.58),
          roughness: 0.06,
          metalness: 0.08,
          ior: 1.333,
          reflectivity: 0.95,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          clearcoatNormalMap: textures.waterNormal2,
          clearcoatNormalScale: new THREE.Vector2(0.38, 0.38),
          envMapIntensity: 1.55,
          transparent: true,
          opacity: 0.84,
        }),
        0.58
      ),
      1.55
    ),
    windowGlow: regEnv(
      new THREE.MeshStandardMaterial({
        color: 0xa6dcf5,
        emissive: 0xffc65c,
        emissiveIntensity: 0.08,
        roughness: 0.1,
        metalness: 0.32,
        envMapIntensity: 1.35,
      }),
      1.35
    ),
    lanternBulb: new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffba42,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.05,
    }),
    headlightGlow: new THREE.MeshStandardMaterial({
      color: 0xfffce0,
      emissive: 0xffe082,
      emissiveIntensity: 0.2,
      roughness: 0.16,
      metalness: 0.15,
    }),
    glass: regEnv(
      new THREE.MeshPhysicalMaterial({
        color: 0xa8e0ff,
        roughness: 0.06,
        metalness: 0.12,
        ior: 1.5,
        reflectivity: 0.92,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.45,
        transparent: true,
        opacity: 0.68,
      }),
      1.45
    ),
    shadowDisc: new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
    tire: regNormal(
      new THREE.MeshStandardMaterial({
        color: 0x2c2e32,
        normalMap: textures.gravel.normalMap,
        normalScale: new THREE.Vector2(0.32, 0.32),
        roughness: 0.88,
        metalness: 0.04,
      }),
      0.32
    ),
    setPbrQuality: (quality) => {
      const nMult = quality === 'low' ? 0.5 : quality === 'medium' ? 0.82 : quality === 'high' ? 1.0 : 1.18;
      const eMult = quality === 'low' ? 0.65 : quality === 'medium' ? 0.88 : quality === 'high' ? 1.0 : 1.12;
      for (const { mat, base } of normalScaleTargets) {
        if (mat.normalMap) {
          mat.normalScale.set(base * nMult, base * nMult);
        }
      }
      for (const { mat, base } of envTargets) {
        mat.envMapIntensity = base * eMult;
      }
    },
    dispose: () => {
      Object.values(mats).forEach((v) => {
        if (v instanceof THREE.Material) v.dispose();
      });
    },
  };
  return mats;
}

function enableShadows(group: THREE.Object3D, cast = true, receive = true) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && !obj.userData.isShadowDisc && !obj.userData.isGlowSprite) {
      obj.castShadow = cast;
      obj.receiveShadow = receive;
    }
  });
}

function addShadowDisc(parent: THREE.Group, rx: number, rz: number, m: FarmMaterials, opacity = 0.55) {
  const geo = new THREE.PlaneGeometry(rx * 2, rz * 2);
  const disc = new THREE.Mesh(geo, opacity === 0.55 ? m.shadowDisc : m.shadowDisc.clone());
  if (opacity !== 0.55) (disc.material as THREE.MeshBasicMaterial).opacity = opacity;
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.018;
  disc.userData.isShadowDisc = true;
  parent.add(disc);
}

// ---------- COZY LOW-POLY ARCHITECTURAL & PROP HELPERS ----------

const signTextureCache = new Map<string, THREE.CanvasTexture>();

function makeSignTexture(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): THREE.CanvasTexture {
  const cached = signTextureCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, width, height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  signTextureCache.set(key, tex);
  return tex;
}

function makeClockFaceTexture(): THREE.CanvasTexture {
  return makeSignTexture('station_clock_face', 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    ctx.fillStyle = '#fff9ea';
    ctx.beginPath();
    ctx.arc(cx, cy, 124, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.stroke();

    // Hour ticks
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const major = i % 3 === 0;
      const r1 = major ? 82 : 92;
      const r2 = 104;
      ctx.strokeStyle = major ? '#1e293b' : '#475569';
      ctx.lineWidth = major ? 9 : 5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    // 10:10 vintage hands
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - 48, cy - 32);
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 62, cy - 42);
    ctx.stroke();
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
  });
}

function makeWoodPlaqueTexture(
  key: string,
  title: string,
  subtitle: string | undefined,
  bgHex: string,
  borderHex: string,
  textHex: string,
  subHex = '#fde68a'
): THREE.CanvasTexture {
  return makeSignTexture(key, 512, 192, (ctx, w, h) => {
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 18;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = textHex;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.globalAlpha = 1;
    ctx.fillStyle = textHex;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (subtitle) {
      ctx.font = 'bold 64px Georgia, serif';
      ctx.fillText(title, w / 2, h * 0.39);
      ctx.fillStyle = subHex;
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillText(subtitle, w / 2, h * 0.72);
    } else {
      ctx.font = 'bold 74px Georgia, serif';
      ctx.fillText(title, w / 2, h * 0.52);
    }
  });
}

const glowSpriteTexCache: { tex?: THREE.CanvasTexture } = {};
function getWarmGlowSpriteTexture(): THREE.CanvasTexture {
  if (glowSpriteTexCache.tex) return glowSpriteTexCache.tex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 224, 130, 0.95)');
    grad.addColorStop(0.45, 'rgba(255, 179, 71, 0.42)');
    grad.addColorStop(1, 'rgba(255, 160, 50, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  glowSpriteTexCache.tex = tex;
  return tex;
}

function addWarmGlowHalo(parent: THREE.Object3D, x: number, y: number, z: number, scale = 0.85) {
  const spMat = new THREE.SpriteMaterial({
    map: getWarmGlowSpriteTexture(),
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sp = new THREE.Sprite(spMat);
  sp.position.set(x, y, z);
  sp.scale.set(scale, scale, 1);
  sp.userData.isGlowSprite = true;
  parent.add(sp);
  return sp;
}

function addFramedWindow(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  m: FarmMaterials,
  opts?: {
    rotY?: number;
    shutterMat?: THREE.Material;
    frameMat?: THREE.Material;
    flowerBox?: boolean;
    bloomHex?: number;
  }
) {
  const wg = new THREE.Group();
  wg.position.set(x, y, z);
  if (opts?.rotY) wg.rotation.y = opts.rotY;
  const fMat = opts?.frameMat ?? m.whiteTrim;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.08), fMat);
  wg.add(frame);
  const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.095), m.windowGlow);
  pane.position.z = 0.008;
  wg.add(pane);
  const mulV = new THREE.Mesh(new THREE.BoxGeometry(0.04, h + 0.02, 0.11), fMat);
  mulV.position.z = 0.015;
  wg.add(mulV);
  const mulH = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.04, 0.11), fMat);
  mulH.position.z = 0.015;
  wg.add(mulH);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.065, 0.16), fMat);
  sill.position.set(0, -h / 2 - 0.05, 0.05);
  wg.add(sill);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.06, 0.12), fMat);
  lintel.position.set(0, h / 2 + 0.06, 0.03);
  wg.add(lintel);

  if (opts?.shutterMat) {
    for (const sx of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, h + 0.08, 0.045), opts.shutterMat);
      sh.position.set(sx * (w / 2 + 0.07 + w * 0.2), 0, 0.025);
      wg.add(sh);
    }
  }
  if (opts?.flowerBox) {
    const fbox = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.15, 0.22), m.woodDark);
    fbox.position.set(0, -h / 2 - 0.15, 0.1);
    wg.add(fbox);
    const foliage = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.09, 0.16), m.grassMid);
    foliage.position.set(0, -h / 2 - 0.05, 0.1);
    wg.add(foliage);
    const bloomMat = new THREE.MeshStandardMaterial({ color: opts.bloomHex ?? 0xf26a8d, roughness: 0.65 });
    for (const fx of [-w * 0.3, 0, w * 0.3]) {
      const fb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), bloomMat);
      fb.position.set(fx, -h / 2 + 0.015, 0.11);
      wg.add(fb);
    }
  }
  parent.add(wg);
  return wg;
}

function addBarrel(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  m: FarmMaterials,
  scale = 1
) {
  const bg = new THREE.Group();
  bg.position.set(x, y, z);
  bg.scale.setScalar(scale);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.24, 8), m.wood);
  top.position.y = 0.38;
  bg.add(top);
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.26, 8), m.wood);
  bot.position.y = 0.13;
  bg.add(bot);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.03, 8), m.woodDark);
  lid.position.y = 0.49;
  bg.add(lid);
  for (const hy of [0.14, 0.36]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.018, 5, 10), m.metalDark);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    bg.add(hoop);
  }
  parent.add(bg);
  return bg;
}

function addCrate(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  m: FarmMaterials,
  w = 0.44,
  h = 0.36,
  d = 0.38,
  rotY = 0
) {
  const cg = new THREE.Group();
  cg.position.set(x, y, z);
  cg.rotation.y = rotY;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m.woodLight);
  body.position.y = h / 2;
  cg.add(body);
  // Corner framing strips & front diagonal slat
  const topRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.045, d + 0.04), m.woodDark);
  topRim.position.y = h - 0.01;
  cg.add(topRim);
  const botRim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, 0.04, d + 0.03), m.woodDark);
  botRim.position.y = 0.02;
  cg.add(botRim);
  const diagLen = Math.hypot(w * 0.85, h * 0.78);
  const brace = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.04, 0.025), m.wood);
  brace.position.set(0, h / 2, d / 2 + 0.008);
  brace.rotation.z = Math.atan2(h * 0.78, w * 0.85);
  cg.add(brace);
  parent.add(cg);
  return cg;
}

function addPottedPlant(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  m: FarmMaterials,
  flowerHex?: number,
  scale = 1
) {
  const pg = new THREE.Group();
  pg.position.set(x, y, z);
  pg.scale.setScalar(scale);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.115, 0.24, 7), m.terracotta);
  pot.position.y = 0.12;
  pg.add(pot);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.165, 0.055, 7), m.terracotta);
  rim.position.y = 0.24;
  pg.add(rim);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.025, 7), m.soil);
  soil.position.y = 0.26;
  pg.add(soil);
  const bush1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), m.grassWarm);
  bush1.position.set(0, 0.37, 0);
  bush1.scale.set(1.05, 0.9, 1.0);
  pg.add(bush1);
  const bush2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), m.grassMid);
  bush2.position.set(0.08, 0.44, 0.05);
  pg.add(bush2);
  if (flowerHex !== undefined) {
    const flMat = new THREE.MeshStandardMaterial({ color: flowerHex, roughness: 0.62 });
    const f1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), flMat);
    f1.position.set(-0.07, 0.47, 0.08);
    pg.add(f1);
    const f2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), flMat);
    f2.position.set(0.09, 0.49, -0.02);
    pg.add(f2);
  }
  parent.add(pg);
  return pg;
}

function addHangingLantern(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  m: FarmMaterials,
  opts?: { chainLen?: number; scale?: number; withHalo?: boolean }
) {
  const lg = new THREE.Group();
  lg.position.set(x, y, z);
  const sc = opts?.scale ?? 1;
  lg.scale.setScalar(sc);
  const chainLen = opts?.chainLen ?? 0.22;
  if (chainLen > 0) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, chainLen, 5), m.metalDark);
    chain.position.y = -chainLen / 2;
    lg.add(chain);
  }
  const topY = -chainLen;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.1, 6), m.metalDark);
  cap.position.y = topY - 0.04;
  lg.add(cap);
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), m.lanternBulb);
  bulb.position.y = topY - 0.16;
  lg.add(bulb);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.05, 6), m.metalDark);
  base.position.y = topY - 0.27;
  lg.add(base);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 4), m.metalDark);
    bar.position.set(Math.cos(a) * 0.088, topY - 0.16, Math.sin(a) * 0.088);
    lg.add(bar);
  }
  if (opts?.withHalo) {
    addWarmGlowHalo(lg, 0, topY - 0.16, 0, 1.05);
  }
  parent.add(lg);
  return lg;
}

function addLampPost(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  m: FarmMaterials,
  height = 2.35
) {
  const lp = new THREE.Group();
  lp.position.set(x, y, z);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.26, 6), m.stoneDark);
  plinth.position.y = 0.13;
  lp.add(plinth);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, height, 6), m.metalDark);
  pole.position.y = 0.26 + height / 2;
  lp.add(pole);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.09, 6), m.metalDark);
  collar.position.y = 0.26 + height - 0.02;
  lp.add(collar);
  const lampY = 0.26 + height + 0.17;
  const housing = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), m.lanternBulb);
  housing.position.y = lampY;
  lp.add(housing);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.15, 6), m.metalDark);
  cap.position.y = lampY + 0.17;
  lp.add(cap);
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), m.metalDark);
  finial.position.y = lampY + 0.27;
  lp.add(finial);
  addWarmGlowHalo(lp, 0, lampY, 0, 1.15);
  parent.add(lp);
  return lp;
}

// ---------- LANDMARKS ----------

function buildBarn(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const W = TILE_SIZE * 2.65;
  const D = TILE_SIZE * 1.65;

  // Stepped stone foundation plinth with corner stone quoins
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.38, 0.16, D + 0.38), m.stoneDark);
  plinth.position.y = 0.08;
  g.add(plinth);
  const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.25, 0.22, D + 0.25), m.stone);
  base.position.y = 0.25;
  g.add(base);

  // Main red body
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, 1.85, D), m.barnRed);
  body.position.y = 0.34 + 0.925;
  g.add(body);

  // Horizontal white fascia band beneath eaves
  const eavesBand = new THREE.Mesh(new THREE.BoxGeometry(W + 0.14, 0.09, D + 0.14), m.whiteTrim);
  eavesBand.position.y = 2.12;
  g.add(eavesBand);

  // Gambrel roof using ExtrudeGeometry
  const roofShape = new THREE.Shape();
  const hw = W / 2 + 0.3;
  roofShape.moveTo(-hw, 0);
  roofShape.lineTo(-hw * 0.62, 1.05);
  roofShape.lineTo(0, 1.48);
  roofShape.lineTo(hw * 0.62, 1.05);
  roofShape.lineTo(hw, 0);
  roofShape.lineTo(hw - 0.18, -0.08);
  roofShape.lineTo(hw * 0.56, 0.88);
  roofShape.lineTo(0, 1.28);
  roofShape.lineTo(-hw * 0.56, 0.88);
  roofShape.lineTo(-hw + 0.18, -0.08);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: D + 0.54,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -(D + 0.54) / 2);
  const roof = new THREE.Mesh(roofGeo, m.roofSlate);
  roof.position.y = 2.08;
  g.add(roof);

  // Roof ridge cap beam
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, D + 0.62), m.woodDark);
  ridgeCap.position.y = 3.56;
  g.add(ridgeCap);

  // White bargeboard roof trim along front & back gambrel gables
  for (const sz of [-1, 1]) {
    const tz = sz * (D / 2 + 0.25);
    const pts: Array<[number, number, number, number]> = [
      [-hw + 0.06, 2.08, -hw * 0.62, 3.13],
      [-hw * 0.62, 3.13, 0, 3.56],
      [0, 3.56, hw * 0.62, 3.13],
      [hw * 0.62, 3.13, hw - 0.06, 2.08],
    ];
    for (const [x1, y1, x2, y2] of pts) {
      const len = Math.hypot(x2 - x1, y2 - y1) + 0.08;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(len, 0.09, 0.1), m.whiteTrim);
      trim.position.set((x1 + x2) / 2, (y1 + y2) / 2 - 0.02, tz);
      trim.rotation.z = Math.atan2(y2 - y1, x2 - x1);
      g.add(trim);
    }
  }

  // Gable red fill
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-W / 2, 0);
  gableShape.lineTo(-hw * 0.56, 0.9);
  gableShape.lineTo(0, 1.3);
  gableShape.lineTo(hw * 0.56, 0.9);
  gableShape.lineTo(W / 2, 0);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: D - 0.02, bevelEnabled: false });
  gableGeo.translate(0, 0, -(D - 0.02) / 2);
  const gable = new THREE.Mesh(gableGeo, m.barnRed);
  gable.position.y = 2.12;
  g.add(gable);

  // White corner posts + diagonal timber cross-bracing on front corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.9, 0.15), m.whiteTrim);
      post.position.set(sx * (W / 2 + 0.01), 1.25, sz * (D / 2 + 0.01));
      g.add(post);
      // Stone quoin accent at base of corner post
      const quoin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.22), m.stone);
      quoin.position.set(sx * (W / 2 + 0.01), 0.44, sz * (D / 2 + 0.01));
      g.add(quoin);
    }
    // Diagonal timber bracing flanking front wall bays
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.075, 0.06), m.whiteTrim);
    brace.position.set(sx * (W / 2 - 0.48), 1.72, D / 2 + 0.02);
    brace.rotation.z = sx * -0.58;
    g.add(brace);
    // Side eaves knee-braces
    for (const sz of [-0.95, 0.95]) {
      const kBrace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.07), m.whiteTrim);
      kBrace.position.set(sx * (W / 2 + 0.09), 1.96, sz);
      kBrace.rotation.z = sx * 0.55;
      g.add(kBrace);
    }
  }

  // Double barn door with white X braces (on front +Z)
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.5, 0.12), m.whiteTrim);
  doorFrame.position.set(0, 1.08, D / 2 + 0.03);
  g.add(doorFrame);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.34, 0.14), m.barnRed);
  doorPanel.position.set(0, 1.04, D / 2 + 0.04);
  g.add(doorPanel);
  const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.36, 0.15), m.whiteTrim);
  doorSeam.position.set(0, 1.04, D / 2 + 0.05);
  g.add(doorSeam);
  for (const side of [-0.32, 0.32]) {
    const diag1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.28, 0.06), m.whiteTrim);
    diag1.position.set(side, 1.04, D / 2 + 0.12);
    diag1.rotation.z = 0.43;
    g.add(diag1);
    const diag2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.28, 0.06), m.whiteTrim);
    diag2.position.set(side, 1.04, D / 2 + 0.12);
    diag2.rotation.z = -0.43;
    g.add(diag2);
  }

  // Wooden "BARN" sign plaque mounted above double door
  const signTex = makeWoodPlaqueTexture('barn_sign', 'BARN', undefined, '#6b4226', '#d9c2ad', '#fff8e1');
  const barnSign = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 0.07), m.woodDark);
  barnSign.position.set(0, 2.02, D / 2 + 0.08);
  g.add(barnSign);
  const barnSignFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.28),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.72 })
  );
  barnSignFace.position.set(0, 2.02, D / 2 + 0.12);
  g.add(barnSignFace);

  // Small iron-caged porch lantern beside barn door
  const barnLampArm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.24), m.metalDark);
  barnLampArm.position.set(0.92, 1.72, D / 2 + 0.12);
  g.add(barnLampArm);
  addHangingLantern(g, 0.92, 1.72, D / 2 + 0.24, m, { chainLen: 0.08, scale: 0.9, withHalo: true });

  // Framed front windows flanking double door
  for (const sx of [-1, 1]) {
    addFramedWindow(g, sx * (W * 0.34), 1.32, D / 2 + 0.03, 0.42, 0.46, m, {
      shutterMat: m.woodDark,
      flowerBox: sx < 0,
      bloomHex: 0xffd166,
    });
  }

  // Hayloft framed window with night glow
  addFramedWindow(g, 0, 2.75, D / 2 + 0.03, 0.52, 0.52, m, {
    shutterMat: m.whiteTrim,
  });

  // Cute roof cupola + louvered slats + golden rooster weathervane
  const cupola = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.54, 0.72), m.barnRed);
  cupola.position.y = 3.7;
  g.add(cupola);
  for (let i = 0; i < 4; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.06), m.whiteTrim);
    const a = (i / 4) * Math.PI * 2;
    louver.position.set(Math.sin(a) * 0.36, 3.72, Math.cos(a) * 0.36);
    louver.rotation.y = a;
    g.add(louver);
  }
  const cupolaTrim = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.085, 0.84), m.whiteTrim);
  cupolaTrim.position.y = 3.96;
  g.add(cupolaTrim);
  const cupolaRoof = new THREE.Mesh(new THREE.ConeGeometry(0.64, 0.5, 4), m.roofSlate);
  cupolaRoof.rotation.y = Math.PI / 4;
  cupolaRoof.position.y = 4.22;
  g.add(cupolaRoof);
  const vaneRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8), m.metalDark);
  vaneRod.position.y = 4.6;
  g.add(vaneRod);
  const vaneGold = new THREE.MeshStandardMaterial({ color: 0xf7c93e, roughness: 0.25, metalness: 0.75 });
  const vaneBody = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), vaneGold);
  vaneBody.scale.set(1.3, 0.85, 0.55);
  vaneBody.position.y = 4.78;
  g.add(vaneBody);

  // Brick roof vent chimney on rear-left slope
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.85, 0.34), m.brick);
  vent.position.set(-W * 0.28, 3.35, -D * 0.22);
  g.add(vent);
  const ventCap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.44), m.stoneDark);
  ventCap.position.set(-W * 0.28, 3.8, -D * 0.22);
  g.add(ventCap);

  // Hayloft hoist beam & doorstep
  const hoist = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.58), m.woodDark);
  hoist.position.set(0, 3.24, D / 2 + 0.25);
  g.add(hoist);
  const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 8, 14), m.metalDark);
  pulley.position.set(0, 3.1, D / 2 + 0.47);
  g.add(pulley);
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.18, 0.4), m.stone);
  step.position.set(0, 0.09, D / 2 + 0.28);
  g.add(step);

  // Framed side windows with shutters & flower boxes
  for (const sx of [-1, 1]) {
    addFramedWindow(g, sx * (W / 2 + 0.03), 1.38, 0, 0.46, 0.46, m, {
      rotY: sx > 0 ? Math.PI / 2 : -Math.PI / 2,
      shutterMat: m.woodDark,
      flowerBox: true,
      bloomHex: sx > 0 ? 0xf26a8d : 0xffd166,
    });
  }

  // Surrounding cozy props tucked tight along the front stone apron
  addBarrel(g, -W * 0.44, 0, D / 2 + 0.42, m, 0.92);
  addCrate(g, W * 0.36, 0, D / 2 + 0.44, m, 0.48, 0.38, 0.4, -0.2);
  addCrate(g, W * 0.39, 0.38, D / 2 + 0.43, m, 0.32, 0.26, 0.3, 0.24);
  addPottedPlant(g, -1.04, 0, D / 2 + 0.46, m, 0xf26a8d, 0.95);

  addShadowDisc(g, W * 0.66, D * 0.74, m, 0.55);
  enableShadows(g);
  return g;
}

function buildSilo(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  // Stepped octagonal/round stone foundation plinth
  const apron = new THREE.Mesh(new THREE.CylinderGeometry(1.26, 1.32, 0.16, 12), m.stoneDark);
  apron.position.y = 0.08;
  g.add(apron);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.2, 0.26, 14), m.stone);
  base.position.y = 0.25;
  g.add(base);

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.98, 3.3, 16), m.cream);
  tower.position.y = 0.34 + 1.65;
  g.add(tower);

  // Diagonal timber anchor struts around stone base
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.08), m.woodDark);
    strut.position.set(Math.cos(a) * 1.03, 0.52, Math.sin(a) * 1.03);
    strut.rotation.y = -a;
    strut.rotation.z = 0.36;
    g.add(strut);
  }

  // Metallic horizontal hoops with bolt lugs
  for (const y of [0.85, 1.65, 2.45, 3.25]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.985, 0.04, 6, 20), m.metal);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = y;
    g.add(hoop);
  }

  // Roof eaves trim collar + red dome cap + vent finial
  const eavesRing = new THREE.Mesh(new THREE.CylinderGeometry(1.09, 1.05, 0.12, 16), m.whiteTrim);
  eavesRing.position.y = 3.6;
  g.add(eavesRing);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.0, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    m.barnRed
  );
  dome.position.y = 3.62;
  g.add(dome);
  const ventPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.28, 8), m.metalDark);
  ventPipe.position.set(-0.32, 4.48, 0.1);
  g.add(ventPipe);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), m.metal);
  finial.position.y = 4.68;
  g.add(finial);

  // Small framed glowing porthole window
  addFramedWindow(g, 0, 2.86, 0.96, 0.28, 0.32, m, { frameMat: m.woodDark });

  // Grain chute + wooden ladder
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.8, 0.42), m.metal);
  chute.position.set(0.86, 1.8, 0);
  g.add(chute);
  for (const lx of [-0.14, 0.14]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.95, 6), m.woodDark);
    rail.position.set(lx, 1.85, 1.02);
    g.add(rail);
  }
  for (let i = 0; i < 9; i++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.04), m.woodLight);
    rung.position.set(0, 0.55 + i * 0.32, 1.02);
    g.add(rung);
  }

  // Surrounding grain barrel & crate
  addBarrel(g, -0.78, 0, 0.96, m, 0.85);
  addCrate(g, 0.65, 0, 0.95, m, 0.42, 0.32, 0.34, 0.35);

  addShadowDisc(g, 1.4, 1.4, m, 0.55);
  enableShadows(g);
  return g;
}

function buildDecorationShed(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();

  // Stepped stone foundation slab
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.12, 2.68), m.stoneDark);
  plinth.position.y = 0.06;
  g.add(plinth);
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.18, 2.55), m.stone);
  foundation.position.y = 0.16;
  g.add(foundation);

  // Subtle flagstone step at front door
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 0.44), m.stoneDark);
  step.position.set(-0.22, 0.06, 1.44);
  g.add(step);

  // Main cozy wooden shed walls (cream upper siding + timber lower wainscot)
  const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(2.74, 0.85, 2.34), m.wood);
  lowerWall.position.y = 0.24 + 0.425;
  g.add(lowerWall);

  const upperWall = new THREE.Mesh(new THREE.BoxGeometry(2.72, 1.05, 2.32), m.cream);
  upperWall.position.y = 1.09 + 0.525;
  g.add(upperWall);

  // Horizontal trim belt between wainscot and upper wall
  const belt = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.09, 2.4), m.woodDark);
  belt.position.y = 1.09;
  g.add(belt);

  // Four corner timber posts + diagonal corner bracing
  for (const sx of [-1.36, 1.36]) {
    for (const sz of [-1.16, 1.16]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.94, 0.16), m.woodDark);
      post.position.set(sx, 0.24 + 0.97, sz);
      g.add(post);
    }
    const diag = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.06), m.woodDark);
    diag.position.set(sx * 0.72, 1.88, 1.17);
    diag.rotation.z = sx > 0 ? -0.58 : 0.58;
    g.add(diag);
  }

  // Front & back gable triangles built via extruded shape
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-1.42, 0);
  gableShape.lineTo(1.42, 0);
  gableShape.lineTo(0, 1.06);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, {
    depth: 2.32,
    bevelEnabled: false,
  });
  gableGeo.translate(0, 0, -1.16);
  const gableMesh = new THREE.Mesh(gableGeo, m.cream);
  gableMesh.position.y = 2.12;
  g.add(gableMesh);

  // Pitched shingled gabled roof (two overhanging slopes + fascia trim)
  const roofPitch = Math.atan2(1.06, 1.42);
  const slopeLen = 1.96;
  const slopeDepth = 2.9;
  for (const side of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.14, slopeDepth), m.woodDark);
    slope.position.set(side * 0.78, 2.66, 0);
    slope.rotation.z = -side * roofPitch;
    g.add(slope);

    // Subtle shingle accents
    const course = new THREE.Mesh(new THREE.BoxGeometry(slopeLen * 0.96, 0.045, slopeDepth * 0.98), m.terracotta);
    course.position.set(side * 0.78, 2.74, 0);
    course.rotation.z = -side * roofPitch;
    g.add(course);
  }
  // Ridge beam cap
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, slopeDepth + 0.08), m.woodDark);
  ridge.position.y = 3.22;
  g.add(ridge);

  // Small stone/brick stove chimney
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 0.32), m.brick);
  chim.position.set(0.82, 2.92, -0.62);
  g.add(chim);
  const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.42), m.stoneDark);
  chimCap.position.set(0.82, 3.38, -0.62);
  g.add(chimCap);

  // Double wooden barn-style doors with cross bracing & brass handles (shifted slightly left)
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-0.22, 0.24, 1.18);
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.56, 0.09), m.whiteTrim);
  doorFrame.position.y = 0.78;
  doorGroup.add(doorFrame);
  for (const dSide of [-1, 1]) {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.42, 0.08), m.woodLight);
    leaf.position.set(dSide * 0.305, 0.72, 0.03);
    doorGroup.add(leaf);

    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.04), m.woodDark);
    brace.position.set(dSide * 0.305, 0.72, 0.08);
    brace.rotation.z = dSide * 0.78;
    doorGroup.add(brace);

    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), m.hayGold);
    handle.position.set(dSide * 0.09, 0.7, 0.1);
    doorGroup.add(handle);
  }
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.44, 0.09), m.woodDark);
  seam.position.set(0, 0.72, 0.04);
  doorGroup.add(seam);
  g.add(doorGroup);

  // Warm porch lantern beside the double door
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.22), m.metalDark);
  bracket.position.set(-1.05, 1.62, 1.28);
  g.add(bracket);
  addHangingLantern(g, -1.05, 1.62, 1.36, m, { chainLen: 0.05, scale: 0.9, withHalo: true });

  // Framed shuttered front window with flower box (right of door)
  addFramedWindow(g, 0.86, 1.42, 1.18, 0.48, 0.42, m, {
    shutterMat: m.woodDark,
    flowerBox: true,
    bloomHex: 0xff6b81,
  });

  // Prominent wooden signboard on the gable showing a tree & fence emblem
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 0.1), m.woodDark);
  signBoard.position.set(0, 2.38, 1.21);
  g.add(signBoard);
  const signFace = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.54, 0.06), m.cream);
  signFace.position.set(0, 2.38, 1.25);
  g.add(signFace);
  const emblemTrunk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.05), m.bark);
  emblemTrunk.position.set(-0.26, 2.26, 1.29);
  g.add(emblemTrunk);
  const emblemCrown1 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.24, 6), m.pineGreen);
  emblemCrown1.position.set(-0.26, 2.42, 1.29);
  emblemCrown1.scale.z = 0.35;
  g.add(emblemCrown1);
  const emblemCrown2 = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.2, 6), m.grassWarm);
  emblemCrown2.position.set(-0.26, 2.54, 1.29);
  emblemCrown2.scale.z = 0.35;
  g.add(emblemCrown2);
  for (let i = 0; i < 3; i++) {
    const picket = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.04), m.woodLight);
    picket.position.set(0.08 + i * 0.14, 2.32, 1.29);
    g.add(picket);
  }
  for (const ry of [2.25, 2.39]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.04), m.wood);
    rail.position.set(0.22, ry, 1.3);
    g.add(rail);
  }

  // Side decorative wooden awning, small display shelf & spare fence rails leaning on left side
  const sideAwning = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 1.48), m.roofRed);
  sideAwning.position.set(-1.56, 1.68, 0);
  sideAwning.rotation.z = 0.32;
  g.add(sideAwning);
  for (let i = 0; i < 3; i++) {
    const sparePost = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.92, 0.09), m.woodLight);
    sparePost.position.set(-1.49, 0.45, -0.35 + i * 0.16);
    sparePost.rotation.z = -0.18;
    g.add(sparePost);
  }
  const sideShelf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.8), m.woodLight);
  sideShelf.position.set(-1.52, 0.92, 0.35);
  g.add(sideShelf);
  addPottedPlant(g, -1.52, 0.95, 0.48, m, 0xffd166, 0.62);

  // Front wooden crates (decor storage props), barrel & terracotta pot
  addCrate(g, 0.95, 0, 1.56, m, 0.56, 0.46, 0.48, -0.18);
  addCrate(g, 0.92, 0.46, 1.55, m, 0.38, 0.32, 0.36, 0.22);
  addBarrel(g, -1.32, 0, 1.48, m, 0.78);
  addPottedPlant(g, -0.96, 0, 1.56, m, 0xff8fab, 0.92);

  // Right-side round attic vent with cross mullions
  const sideWin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), m.windowGlow);
  sideWin.rotation.z = Math.PI / 2;
  sideWin.position.set(1.38, 1.55, 0);
  g.add(sideWin);
  const sideRing = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.04, 8, 14), m.whiteTrim);
  sideRing.rotation.y = Math.PI / 2;
  sideRing.position.set(1.4, 1.55, 0);
  g.add(sideRing);

  addShadowDisc(g, 2.0, 1.78, m, 0.52);
  enableShadows(g);
  return g;
}

function buildWindmill(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  // Stepped octagonal stone plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.24, 0.18, 8), m.stoneDark);
  plinth.position.y = 0.09;
  g.add(plinth);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.08, 0.34, 8), m.stone);
  base.position.y = 0.32;
  g.add(base);

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.88, 3.25, 8), m.woodLight);
  tower.position.y = 0.45 + 1.625;
  g.add(tower);

  // Diagonal timber cross-bracing belt around mid tower
  const midBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.77, 0.12, 8), m.woodDark);
  midBelt.position.y = 1.65;
  g.add(midBelt);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.82, 0.06), m.woodDark);
    brace.position.set(Math.sin(a) * 0.8, 0.9, Math.cos(a) * 0.8);
    brace.rotation.y = a;
    brace.rotation.z = 0.25;
    g.add(brace);
  }

  // Eaves trim collar + overhanging red conical cap + finial
  const eavesTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.62, 0.14, 8), m.whiteTrim);
  eavesTrim.position.y = 3.72;
  g.add(eavesTrim);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.98, 8), m.roofRed);
  cap.position.y = 4.22;
  g.add(cap);
  const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), m.hayGold);
  finial.position.y = 4.74;
  g.add(finial);

  // Rotating sail hub (exact pivot preserved!)
  const hubGroup = new THREE.Group();
  hubGroup.position.set(0, 3.2, 0.68);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.34, 10), m.woodDark);
  axle.rotation.x = Math.PI / 2;
  hubGroup.add(axle);

  for (let i = 0; i < 4; i++) {
    const bladeWrap = new THREE.Group();
    bladeWrap.rotation.z = (i * Math.PI) / 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.85, 0.06), m.woodDark);
    arm.position.y = 0.95;
    bladeWrap.add(arm);
    const sail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.03), m.whiteTrim);
    sail.position.set(0.22, 1.12, 0.02);
    sail.rotation.y = 0.12;
    bladeWrap.add(sail);
    // Cross sail lattice ribs
    for (const ry of [0.65, 1.12, 1.58]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.035, 0.045), m.wood);
      rib.position.set(0.22, ry, 0.03);
      rib.rotation.y = 0.12;
      bladeWrap.add(rib);
    }
    hubGroup.add(bladeWrap);
  }
  g.add(hubGroup);
  g.userData.windmillBlades = hubGroup;

  // Framed door with mini hood & hanging lantern + framed glowing window
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.92, 0.1), m.whiteTrim);
  doorFrame.position.set(0, 0.84, 0.8);
  g.add(doorFrame);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.12), m.woodDark);
  door.position.set(0, 0.82, 0.81);
  g.add(door);
  const doorHood = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.34), m.roofRed);
  doorHood.position.set(0, 1.32, 0.92);
  doorHood.rotation.x = 0.25;
  g.add(doorHood);
  addHangingLantern(g, 0.34, 1.3, 0.98, m, { chainLen: 0.06, scale: 0.65, withHalo: true });

  addFramedWindow(g, 0, 2.08, 0.69, 0.32, 0.32, m, { shutterMat: m.woodDark });

  // Surrounding barrel, crate & potted plant
  addBarrel(g, -0.78, 0, 0.72, m, 0.78);
  addCrate(g, 0.72, 0, 0.68, m, 0.4, 0.3, 0.34, -0.35);
  addPottedPlant(g, -0.44, 0, 0.96, m, 0xffd166, 0.72);

  addShadowDisc(g, 1.3, 1.3, m, 0.5);
  enableShadows(g);
  return g;
}

// ---------- SOIL PLOT & CROPS ----------

export function buildCropMesh(cropId: CropId, stage: 1 | 2 | 3, m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const s = TILE_SIZE * 0.34;
  const offsets = [
    [-s, -s],
    [0, -s],
    [s, -s],
    [-s, 0],
    [0, 0],
    [s, 0],
    [-s, s],
    [0, s],
    [s, s],
  ];

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x5ca839, roughness: 0.84 });

  if (stage === 1) {
    // Sprouts
    const sproutGeo = new THREE.ConeGeometry(0.055, 0.18, 5);
    offsets.forEach(([ox, oz], i) => {
      const sp = new THREE.Mesh(sproutGeo, leafMat);
      sp.position.set(ox + (i % 2 === 0 ? 0.02 : -0.02), 0.24, oz);
      sp.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.18;
      g.add(sp);
    });
    enableShadows(g, false, true);
    return g;
  }

  if (cropId === 'wheat') {
    const stalkMat = new THREE.MeshStandardMaterial({
      color: stage === 2 ? 0x99bf45 : 0xf2c14e,
      roughness: 0.85,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: stage === 2 ? 0xc5d65c : 0xffd65c,
      emissive: stage === 3 ? 0x704b08 : 0x000000,
      emissiveIntensity: stage === 3 ? 0.22 : 0,
      roughness: 0.72,
    });
    offsets.forEach(([ox, oz], i) => {
      const h = stage === 2 ? 0.36 : 0.62;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, h, 5), stalkMat);
      stalk.position.set(ox, 0.18 + h / 2, oz);
      stalk.rotation.z = Math.sin(i * 1.9) * 0.12;
      g.add(stalk);
      if (stage === 3) {
        const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.14, 4, 6), headMat);
        head.position.set(ox, 0.18 + h + 0.05, oz);
        head.rotation.z = Math.sin(i * 1.9) * 0.18;
        g.add(head);
      }
    });
  } else if (cropId === 'corn') {
    const cobMat = new THREE.MeshStandardMaterial({
      color: 0xffd84d,
      emissive: stage === 3 ? 0x6b4d00 : 0x000000,
      emissiveIntensity: stage === 3 ? 0.2 : 0,
      roughness: 0.62,
    });
    offsets.forEach(([ox, oz], i) => {
      const h = stage === 2 ? 0.48 : 0.82;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, h, 6), leafMat);
      stalk.position.set(ox, 0.18 + h / 2, oz);
      g.add(stalk);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.07), m.grassMid);
      leaf.position.set(ox + 0.06, 0.18 + h * 0.55, oz);
      leaf.rotation.z = 0.4;
      leaf.rotation.y = i * 1.2;
      g.add(leaf);
      if (stage === 3) {
        const cob = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.16, 4, 6), cobMat);
        cob.position.set(ox - 0.04, 0.18 + h * 0.62, oz + 0.04);
        cob.rotation.z = -0.35;
        g.add(cob);
      }
    });
  } else if (cropId === 'carrot') {
    const rootMat = new THREE.MeshStandardMaterial({
      color: 0xf47a27,
      emissive: stage === 3 ? 0x5c2400 : 0x000000,
      emissiveIntensity: stage === 3 ? 0.18 : 0,
      roughness: 0.68,
    });
    offsets.forEach(([ox, oz]) => {
      if (stage === 3) {
        const root = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 6), rootMat);
        root.rotation.x = Math.PI;
        root.position.set(ox, 0.22, oz);
        g.add(root);
      }
      const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(stage === 2 ? 0.11 : 0.14, 0), leafMat);
      tuft.position.set(ox, stage === 2 ? 0.26 : 0.36, oz);
      tuft.scale.y = 1.2;
      g.add(tuft);
    });
  } else if (cropId === 'pumpkin') {
    const rindMat = new THREE.MeshStandardMaterial({
      color: stage === 2 ? 0x6ea63c : 0xf07c24,
      emissive: stage === 3 ? 0x5c2600 : 0x000000,
      emissiveIntensity: stage === 3 ? 0.16 : 0,
      roughness: 0.62,
    });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x4d7c2b, roughness: 0.8 });
    const spots = [
      [-0.24, -0.22],
      [0.24, -0.2],
      [-0.22, 0.24],
      [0.24, 0.22],
    ];
    spots.forEach(([ox, oz], i) => {
      const r = stage === 2 ? 0.13 : 0.2;
      const body = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), rindMat);
      body.scale.set(1.12, 0.78, 1.06);
      body.position.set(ox, 0.18 + r * 0.7, oz);
      g.add(body);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.036, 0.1, 6), stemMat);
      stem.position.set(ox, 0.18 + r * 1.45, oz);
      stem.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.25;
      g.add(stem);
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.11, 6), leafMat);
      leaf.rotation.x = -Math.PI / 2;
      leaf.position.set(ox + (i % 2 === 0 ? 0.12 : -0.12), 0.22, oz);
      g.add(leaf);
    });
  } else if (cropId === 'mushroom') {
    const capMat = new THREE.MeshStandardMaterial({
      color: stage === 2 ? 0xd98a6c : 0xe0534f,
      emissive: stage === 3 ? 0x4d1210 : 0x000000,
      emissiveIntensity: stage === 3 ? 0.18 : 0,
      roughness: 0.55,
    });
    const stalkMat = new THREE.MeshStandardMaterial({ color: 0xfff1db, roughness: 0.78 });
    const spotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
    offsets.forEach(([ox, oz], i) => {
      const sScale = stage === 2 ? 0.72 : 1.0 + (i % 3 === 0 ? 0.18 : 0);
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * sScale, 0.06 * sScale, 0.18 * sScale, 7), stalkMat);
      stalk.position.set(ox, 0.18 + 0.09 * sScale, oz);
      g.add(stalk);
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.125 * sScale, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
        capMat
      );
      cap.position.set(ox, 0.18 + 0.16 * sScale, oz);
      g.add(cap);
      if (stage === 3) {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.024 * sScale, 6, 6), spotMat);
        dot.position.set(ox + 0.04 * sScale, 0.18 + 0.25 * sScale, oz + 0.04 * sScale);
        g.add(dot);
      }
    });
  } else if (cropId === 'watermelon') {
    const melonMat = new THREE.MeshStandardMaterial({
      color: stage === 2 ? 0x5ca84c : 0x2f8a42,
      emissive: stage === 3 ? 0x103618 : 0x000000,
      emissiveIntensity: stage === 3 ? 0.18 : 0,
      roughness: 0.42,
    });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x76c959, roughness: 0.5 });
    const spots = [
      [-0.25, -0.22],
      [0.25, 0.22],
      [-0.22, 0.24],
      [0.24, -0.22],
    ];
    spots.forEach(([ox, oz], i) => {
      const r = stage === 2 ? 0.12 : 0.19;
      const melon = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), melonMat);
      melon.scale.set(1.18, 0.9, 0.95);
      melon.position.set(ox, 0.18 + r * 0.82, oz);
      melon.rotation.y = i * 0.8;
      g.add(melon);
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(r * 0.9, 0.014, 4, 12), stripeMat);
      stripe.position.copy(melon.position);
      stripe.rotation.y = i * 0.8;
      stripe.scale.set(1.0, 0.9, 0.9);
      g.add(stripe);
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08, 0), leafMat);
      leaf.scale.set(1.3, 0.35, 1.0);
      leaf.position.set(ox + 0.08, 0.22, oz + 0.08);
      g.add(leaf);
    });
  } else if (cropId === 'golden_wheat') {
    const stalkMat = new THREE.MeshStandardMaterial({
      color: stage === 2 ? 0xd9a834 : 0xffd245,
      emissive: stage === 3 ? 0x8f5f00 : 0x261a00,
      emissiveIntensity: stage === 3 ? 0.32 : 0.08,
      metalness: stage === 3 ? 0.55 : 0.25,
      roughness: 0.34,
    });
    const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xfff5b5 });
    offsets.forEach(([ox, oz], i) => {
      const h = stage === 2 ? 0.42 : 0.72 + (i % 2) * 0.08;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, h, 6), stalkMat);
      stalk.position.set(ox, 0.18 + h / 2, oz);
      stalk.rotation.z = Math.sin(i * 1.9) * 0.12;
      g.add(stalk);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.095, stage === 2 ? 0.2 : 0.32, 7), stalkMat);
      head.position.set(ox + Math.sin(i * 1.9) * 0.04, 0.18 + h + 0.06, oz);
      head.rotation.z = Math.sin(i * 1.9) * 0.14;
      g.add(head);
      if (stage === 3 && i % 2 === 0) {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), sparkleMat);
        star.position.set(ox, 0.18 + h + 0.26, oz);
        g.add(star);
      }
    });
  } else if (cropId === 'truffle') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: stage === 2 ? 0x5c3e2e : 0x452b1e,
      emissive: stage === 3 ? 0x3b2408 : 0x000000,
      emissiveIntensity: stage === 3 ? 0.22 : 0,
      roughness: 0.72,
    });
    const goldVeinMat = new THREE.MeshStandardMaterial({
      color: 0xf2c968,
      metalness: 0.65,
      roughness: 0.32,
      emissive: 0x5e4206,
      emissiveIntensity: stage === 3 ? 0.3 : 0.08,
    });
    const spots = [
      [-0.24, -0.2],
      [0.24, -0.18],
      [-0.18, 0.24],
      [0.22, 0.22],
      [0, 0],
    ];
    spots.forEach(([ox, oz], i) => {
      const r = stage === 2 ? 0.1 : i === 4 ? 0.17 : 0.135;
      const truf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), bodyMat);
      truf.scale.set(1.12, 0.82, 1.04);
      truf.position.set(ox, 0.18 + r * 0.68, oz);
      truf.rotation.set(i * 0.4, i * 1.1, 0);
      g.add(truf);
      if (stage === 3) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.82, 0.014, 5, 10), goldVeinMat);
        ring.position.copy(truf.position);
        ring.rotation.set(Math.PI / 2 + i * 0.3, i * 0.8, 0);
        g.add(ring);
      }
    });
  } else if (cropId === 'crystal_melon') {
    const shellMat = new THREE.MeshPhysicalMaterial({
      color: stage === 2 ? 0x4ca9c7 : 0x26c6f5,
      emissive: stage === 3 ? 0x0a5d7d : 0x062d3d,
      emissiveIntensity: stage === 3 ? 0.42 : 0.14,
      roughness: 0.18,
      metalness: 0.15,
      transmission: 0.22,
      thickness: 0.4,
      clearcoat: 0.9,
    });
    const veinMat = new THREE.MeshStandardMaterial({
      color: 0xd8f8ff,
      emissive: 0x62dcff,
      emissiveIntensity: stage === 3 ? 0.55 : 0.2,
      roughness: 0.2,
    });
    const spots = [
      [-0.24, -0.22],
      [0.24, 0.22],
      [-0.22, 0.24],
      [0.24, -0.22],
    ];
    spots.forEach(([ox, oz], i) => {
      const r = stage === 2 ? 0.12 : 0.195;
      const melon = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), shellMat);
      melon.scale.set(1.12, 0.94, 0.98);
      melon.position.set(ox, 0.18 + r * 0.86, oz);
      melon.rotation.y = i * 0.9;
      g.add(melon);
      const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, 0.015, 5, 12), veinMat);
      band.position.copy(melon.position);
      band.rotation.y = i * 0.9;
      g.add(band);
      if (stage === 3) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), veinMat);
        shard.position.set(ox, 0.18 + r * 2.05, oz);
        g.add(shard);
      }
    });
  } else {
    // Sugarcane
    const caneMat = new THREE.MeshStandardMaterial({
      color: stage === 2 ? 0x86c449 : 0xa6dc60,
      roughness: 0.58,
    });
    offsets.forEach(([ox, oz], i) => {
      const h = stage === 2 ? 0.52 : 0.92;
      const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, h, 6), caneMat);
      cane.position.set(ox, 0.18 + h / 2, oz);
      cane.rotation.z = Math.sin(i * 2.3) * 0.08;
      g.add(cane);
      if (stage === 3) {
        const top = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 5), m.grassWarm);
        top.position.set(ox, 0.18 + h + 0.08, oz);
        g.add(top);
      }
    });
  }

  enableShadows(g, stage === 3, true);
  return g;
}

function buildPlot(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const s = TILE_SIZE * 0.94;
  // Wooden border rim
  const rim = new THREE.Mesh(new THREE.BoxGeometry(s, 0.18, s), m.woodDark);
  rim.position.y = 0.09;
  g.add(rim);
  // Furrowed soil bed (swaps dynamically between dry / wet / fertilized PBR soil)
  const soil = new THREE.Mesh(new THREE.BoxGeometry(s - 0.14, 0.2, s - 0.14), m.soil);
  soil.position.y = 0.1;
  g.add(soil);
  g.userData.soilMesh = soil;

  // Ready glow ring (toggled visible when stage === 3)
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: m.textures.softGlow,
      color: 0xffe47a,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );
  glow.scale.set(TILE_SIZE * 1.15, TILE_SIZE * 1.15, 1);
  glow.position.y = 0.45;
  glow.userData.isGlowSprite = true;
  g.add(glow);
  g.userData.readyGlow = glow;

  const cropHolder = new THREE.Group();
  g.add(cropHolder);
  g.userData.cropHolder = cropHolder;
  g.userData.currentCropKey = '';

  enableShadows(g, false, true);
  return g;
}

// ---------- ANIMALS ----------

export function buildAnimalMesh(kind: AnimalKind, m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x201c1a, roughness: 0.15, metalness: 0.1 });
  const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshStandardMaterial({ color: 0xf497a9, roughness: 0.7 });

  if (kind === 'chicken') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.65 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd3, roughness: 0.7 });
    const combMat = new THREE.MeshStandardMaterial({ color: 0xe03d34, roughness: 0.5 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf7a723, roughness: 0.42 });

    // Plump smooth pear-shaped body
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), bodyMat);
    body.scale.set(0.96, 0.92, 1.15);
    body.position.y = 0.23;
    g.add(body);

    // Smooth chest puff
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10), bodyMat);
    chest.position.set(0, 0.27, 0.13);
    g.add(chest);

    // Articulated head pivot (neck joint)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.30, 0.11);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.132, 16, 12), bodyMat);
    head.position.set(0, 0.09, 0.02);
    headPivot.add(head);

    // Cute scalloped 3-lobe comb
    for (let i = 0; i < 3; i++) {
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), combMat);
      lobe.position.set(0, 0.21 + (i === 1 ? 0.018 : 0), -0.01 + i * 0.045);
      lobe.scale.set(0.68, 1.25, 0.95);
      headPivot.add(lobe);
    }

    // Little red wattle under beak
    const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), combMat);
    wattle.position.set(0, 0.02, 0.135);
    wattle.scale.set(0.75, 1.25, 0.75);
    headPivot.add(wattle);

    // Rounded tapered beak
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.095, 12), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.07, 0.16);
    headPivot.add(beak);

    // Glossy eyes with sparkle catchlight + rosy cheeks
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), eyeMat);
      eye.position.set(sx * 0.088, 0.11, 0.11);
      headPivot.add(eye);
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), sparkleMat);
      sp.position.set(sx * 0.092, 0.118, 0.128);
      headPivot.add(sp);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), blushMat);
      cheek.scale.set(1.1, 0.65, 0.45);
      cheek.position.set(sx * 0.1, 0.065, 0.1);
      headPivot.add(cheek);
    }
    g.add(headPivot);

    // Articulated wing pivots & hip-pivoted legs
    const wings: THREE.Group[] = [];
    const legs: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(sx * 0.16, 0.27, -0.02);
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), wingMat);
      wing.scale.set(0.45, 0.78, 1.18);
      wing.position.set(sx * 0.02, -0.03, 0);
      wing.rotation.z = sx * -0.18;
      wingPivot.add(wing);
      g.add(wingPivot);
      wings.push(wingPivot);

      const legPivot = new THREE.Group();
      legPivot.position.set(sx * 0.07, 0.13, 0.02);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.09, 6, 8), beakMat);
      leg.position.set(0, -0.065, 0);
      legPivot.add(leg);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), beakMat);
      foot.scale.set(0.9, 0.42, 1.45);
      foot.position.set(0, -0.11, 0.03);
      legPivot.add(foot);
      g.add(legPivot);
      legs.push(legPivot);
    }

    // Articulated fluffy tail tuft
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.27, -0.18);
    for (let i = -1; i <= 1; i++) {
      const feather = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), wingMat);
      feather.scale.set(0.65, 1.25, 0.85);
      feather.position.set(i * 0.04, 0.05, -0.04);
      feather.rotation.x = -0.5;
      feather.rotation.z = -i * 0.24;
      tailPivot.add(feather);
    }
    g.add(tailPivot);

    g.userData.animalRig = {
      headPivot,
      tailPivot,
      wings,
      legs,
      baseHeadRotX: 0,
      baseTailRotX: 0,
    } satisfies AnimalRig;

    addShadowDisc(g, 0.25, 0.25, m, 0.45);
  } else if (kind === 'cow') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xfffbf2, roughness: 0.68 });
    const spotMat = new THREE.MeshStandardMaterial({ color: 0x634029, roughness: 0.72 });
    const snoutMat = new THREE.MeshStandardMaterial({ color: 0xf7b7c2, roughness: 0.56 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xebd7a7, roughness: 0.45 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.7 });

    // Smooth sculpted plump body (no boxes!)
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.34, 12, 18), bodyMat);
    torso.rotation.x = Math.PI / 2;
    torso.scale.set(1.06, 1.0, 0.96);
    torso.position.y = 0.45;
    g.add(torso);

    // Smooth organic brown patches hugging the torso
    const patch1 = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10), spotMat);
    patch1.scale.set(1.36, 0.78, 0.92);
    patch1.position.set(-0.02, 0.52, -0.14);
    g.add(patch1);
    const patch2 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), spotMat);
    patch2.scale.set(1.65, 0.65, 0.8);
    patch2.position.set(0.05, 0.44, 0.14);
    g.add(patch2);

    // Articulated head pivot (neck joint)
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.56, 0.30);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 14), bodyMat);
    head.scale.set(1.02, 0.96, 1.08);
    head.position.set(0, 0.06, 0.13);
    headPivot.add(head);

    // Cute soft pink muzzle with nostrils
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), snoutMat);
    snout.scale.set(1.18, 0.76, 0.74);
    snout.position.set(0, -0.02, 0.31);
    headPivot.add(snout);
    for (const sx of [-0.045, 0.045]) {
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), eyeMat);
      nostril.position.set(sx, 0.0, 0.405);
      headPivot.add(nostril);
    }

    // Big glossy doe eyes, sparkle catchlight, articulated ears & curved cream horns
    const ears: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), eyeMat);
      eye.position.set(sx * 0.13, 0.11, 0.26);
      headPivot.add(eye);
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.011, 6, 6), sparkleMat);
      sp.position.set(sx * 0.135, 0.122, 0.285);
      headPivot.add(sp);

      const earPivot = new THREE.Group();
      earPivot.position.set(sx * 0.18, 0.13, 0.09);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), sx > 0 ? spotMat : bodyMat);
      ear.scale.set(1.45, 0.55, 0.72);
      ear.position.set(sx * 0.06, 0, 0);
      ear.rotation.z = sx * -0.35;
      earPivot.add(ear);
      headPivot.add(earPivot);
      ears.push(earPivot);

      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 12), hornMat);
      horn.position.set(sx * 0.125, 0.25, 0.11);
      horn.rotation.z = sx * -0.42;
      headPivot.add(horn);
    }
    g.add(headPivot);

    // Pink udder & hip-pivoted rounded legs with dark hooves ([FL, FR, BL, BR])
    const udder = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), snoutMat);
    udder.scale.set(1.0, 0.78, 0.92);
    udder.position.set(0, 0.26, -0.15);
    g.add(udder);

    const legs: THREE.Group[] = [];
    const legCoords: Array<[number, number]> = [
      [-0.15, 0.2], // FL
      [0.15, 0.2],  // FR
      [-0.15, -0.21], // BL
      [0.15, -0.21],  // BR
    ];
    for (const [sx, sz] of legCoords) {
      const legPivot = new THREE.Group();
      legPivot.position.set(sx, 0.29, sz);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.2, 8, 10), bodyMat);
      leg.position.set(0, -0.12, 0);
      legPivot.add(leg);
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.06, 12), hoofMat);
      hoof.position.set(0, -0.26, 0);
      legPivot.add(hoof);
      g.add(legPivot);
      legs.push(legPivot);
    }

    // Articulated swinging tail pivoted at base
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.50, -0.41);
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.26, 6, 8), bodyMat);
    tail.position.set(0, -0.08, -0.04);
    tail.rotation.x = 0.22;
    tailPivot.add(tail);
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), spotMat);
    tuft.position.set(0, -0.22, -0.07);
    tailPivot.add(tuft);
    g.add(tailPivot);

    g.userData.animalRig = {
      headPivot,
      ears,
      legs,
      tailPivot,
      baseHeadRotX: 0,
      baseTailRotX: 0,
    } satisfies AnimalRig;

    addShadowDisc(g, 0.46, 0.56, m, 0.48);
  } else if (kind === 'sheep') {
    const woolMat = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.92 });
    const faceMat = new THREE.MeshStandardMaterial({ color: 0x453b36, roughness: 0.72 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x3a312c, roughness: 0.75 });
    const puffs = [
      [0, 0.36, 0, 0.25],
      [-0.14, 0.38, 0.08, 0.18],
      [0.14, 0.38, 0.08, 0.18],
      [-0.12, 0.37, -0.14, 0.19],
      [0.12, 0.37, -0.14, 0.19],
      [0, 0.45, -0.04, 0.19],
    ];
    puffs.forEach(([px, py, pz, r]) => {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), woolMat);
      puff.position.set(px, py, pz);
      g.add(puff);
    });

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.42, 0.22);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), faceMat);
    head.scale.set(0.95, 0.92, 1.15);
    head.position.set(0, 0.01, 0.1);
    headPivot.add(head);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), woolMat);
    crown.scale.set(1.15, 0.68, 0.95);
    crown.position.set(0, 0.12, 0.06);
    headPivot.add(crown);
    const ears: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(sx * 0.12, 0.04, 0.06);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), faceMat);
      ear.scale.set(1.3, 0.5, 0.65);
      ear.position.set(sx * 0.03, 0, 0);
      ear.rotation.z = sx * -0.45;
      earPivot.add(ear);
      headPivot.add(earPivot);
      ears.push(earPivot);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), sparkleMat);
      eye.position.set(sx * 0.075, 0.03, 0.21);
      headPivot.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), eyeMat);
      pupil.position.set(sx * 0.075, 0.03, 0.225);
      headPivot.add(pupil);
    }
    g.add(headPivot);

    const legs: THREE.Group[] = [];
    const legCoords: Array<[number, number]> = [
      [-0.12, 0.14], // FL
      [0.12, 0.14],  // FR
      [-0.12, -0.16], // BL
      [0.12, -0.16],  // BR
    ];
    for (const [sx, sz] of legCoords) {
      const legPivot = new THREE.Group();
      legPivot.position.set(sx, 0.23, sz);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.16, 6, 8), legMat);
      leg.position.set(0, -0.1, 0);
      legPivot.add(leg);
      g.add(legPivot);
      legs.push(legPivot);
    }

    // Little fluffy bobtail pivot
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.34, -0.32);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), woolMat);
    tail.position.set(0, -0.02, -0.04);
    tailPivot.add(tail);
    g.add(tailPivot);

    g.userData.animalRig = {
      headPivot,
      ears,
      legs,
      tailPivot,
      baseHeadRotX: 0,
      baseTailRotX: 0,
    } satisfies AnimalRig;

    addShadowDisc(g, 0.36, 0.42, m, 0.44);
  } else if (kind === 'turkey') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x6e3d28, roughness: 0.72 });
    const fanMat = new THREE.MeshStandardMaterial({ color: 0x8c4b27, roughness: 0.78 });
    const fanTipMat = new THREE.MeshStandardMaterial({ color: 0xd99b43, roughness: 0.7 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xc93b36, roughness: 0.5 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xf2a72e, roughness: 0.45 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), bodyMat);
    body.scale.set(1.0, 0.9, 1.15);
    body.position.y = 0.29;
    g.add(body);

    // Articulated tail feather fan
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.30, -0.20);
    for (let i = -3; i <= 3; i++) {
      const feather = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 4, 6), i % 2 === 0 ? fanMat : fanTipMat);
      feather.position.set(i * 0.065, 0.12 - Math.abs(i) * 0.02, -0.04);
      feather.rotation.z = -i * 0.26;
      feather.rotation.x = -0.28;
      tailPivot.add(feather);
    }
    g.add(tailPivot);

    // Articulated neck & head pivot
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.36, 0.16);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.095, 0.24, 8), bodyMat);
    neck.position.set(0, 0.10, 0);
    headPivot.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), headMat);
    head.position.set(0, 0.22, 0.04);
    headPivot.add(head);
    const snood = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.08, 4, 6), headMat);
    snood.position.set(0, 0.17, 0.14);
    headPivot.add(snood);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.09, 8), beakMat);
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 0.21, 0.15);
    headPivot.add(beak);
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), eyeMat);
      eye.position.set(sx * 0.068, 0.24, 0.11);
      headPivot.add(eye);
    }
    g.add(headPivot);

    const legs: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const legPivot = new THREE.Group();
      legPivot.position.set(sx * 0.08, 0.16, 0.02);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.12, 5, 6), beakMat);
      leg.position.set(0, -0.08, 0);
      legPivot.add(leg);
      g.add(legPivot);
      legs.push(legPivot);
    }

    g.userData.animalRig = {
      headPivot,
      tailPivot,
      legs,
      baseHeadRotX: 0,
      baseTailRotX: 0,
    } satisfies AnimalRig;

    addShadowDisc(g, 0.32, 0.34, m, 0.45);
  } else if (kind === 'fish') {
    const koiMat = new THREE.MeshStandardMaterial({ color: 0xf76f36, roughness: 0.26, metalness: 0.08 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.3 });
    const finMat = new THREE.MeshStandardMaterial({
      color: 0xffd7b5,
      roughness: 0.32,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), koiMat);
    body.scale.set(0.66, 0.62, 1.9);
    body.position.y = 0.22;
    g.add(body);
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), whiteMat);
    spot.scale.set(0.75, 0.52, 1.05);
    spot.position.set(0, 0.265, 0.04);
    g.add(spot);

    // Tiny eyes on sides of snout
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), eyeMat);
      eye.position.set(sx * 0.062, 0.24, 0.2);
      g.add(eye);
    }

    // Clear swept dorsal fin along back ridge
    const dorsalShape = new THREE.Shape();
    dorsalShape.moveTo(0, 0);
    dorsalShape.lineTo(0.2, 0);
    dorsalShape.lineTo(0.04, 0.11);
    dorsalShape.lineTo(-0.04, 0.08);
    dorsalShape.closePath();
    const dorsalGeo = new THREE.ShapeGeometry(dorsalShape);
    dorsalGeo.rotateY(Math.PI / 2);
    const dorsal = new THREE.Mesh(dorsalGeo, finMat);
    dorsal.position.set(0, 0.28, 0.06);
    g.add(dorsal);

    // Forked caudal tail fin inside tailPivot
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.22, -0.22);
    const forkShape = new THREE.Shape();
    forkShape.moveTo(0, 0.03);
    forkShape.lineTo(-0.22, 0.13);
    forkShape.lineTo(-0.14, 0);
    forkShape.lineTo(-0.22, -0.13);
    forkShape.lineTo(0, -0.03);
    forkShape.closePath();
    const forkGeo = new THREE.ExtrudeGeometry(forkShape, { depth: 0.018, bevelEnabled: false });
    forkGeo.translate(0, 0, -0.009);
    forkGeo.rotateY(Math.PI / 2);
    const tail = new THREE.Mesh(forkGeo, finMat);
    tailPivot.add(tail);
    g.add(tailPivot);

    // Swept pectoral fins
    const fins: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const finPivot = new THREE.Group();
      finPivot.position.set(sx * 0.075, 0.19, 0.08);
      const pShape = new THREE.Shape();
      pShape.moveTo(0, 0);
      pShape.lineTo(0.14 * sx, -0.05);
      pShape.lineTo(0.1 * sx, -0.12);
      pShape.lineTo(0, -0.04);
      pShape.closePath();
      const pGeo = new THREE.ShapeGeometry(pShape);
      pGeo.rotateX(-Math.PI / 2 + 0.18);
      const fin = new THREE.Mesh(pGeo, finMat);
      finPivot.add(fin);
      g.add(finPivot);
      fins.push(finPivot);
    }

    g.userData.animalRig = { tailPivot, fins } satisfies AnimalRig;
  } else {
    // Super cute smooth rounded Pig
    const pigMat = new THREE.MeshStandardMaterial({ color: 0xf9b2c1, roughness: 0.58 });
    const snoutMat = new THREE.MeshStandardMaterial({ color: 0xe8839a, roughness: 0.48 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x6b454b, roughness: 0.65 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), pigMat);
    body.scale.set(0.96, 0.88, 1.24);
    body.position.y = 0.36;
    g.add(body);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.41, 0.22);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.225, 16, 14), pigMat);
    head.scale.set(1.04, 0.96, 1.0);
    head.position.set(0, 0.02, 0.11);
    headPivot.add(head);

    // Chubby rounded snout with 2 nostrils
    const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.04, 8, 14), snoutMat);
    snout.rotation.x = Math.PI / 2;
    snout.scale.set(1.22, 1.0, 0.88);
    snout.position.set(0, -0.01, 0.31);
    headPivot.add(snout);
    for (const sx of [-0.036, 0.036]) {
      const n = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), hoofMat);
      n.position.set(sx, 0.0, 0.395);
      headPivot.add(n);
    }

    // Eyes, blush cheeks & articulated floppy rounded ears
    const ears: THREE.Group[] = [];
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), eyeMat);
      eye.position.set(sx * 0.115, 0.07, 0.265);
      headPivot.add(eye);
      const sp = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), sparkleMat);
      sp.position.set(sx * 0.12, 0.08, 0.286);
      headPivot.add(sp);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), blushMat);
      cheek.scale.set(1.15, 0.62, 0.45);
      cheek.position.set(sx * 0.145, 0.0, 0.25);
      headPivot.add(cheek);

      const earPivot = new THREE.Group();
      earPivot.position.set(sx * 0.13, 0.16, 0.08);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), snoutMat);
      ear.scale.set(0.95, 1.15, 0.42);
      ear.position.set(sx * 0.025, 0.02, 0);
      ear.rotation.z = sx * -0.52;
      ear.rotation.x = 0.25;
      earPivot.add(ear);
      headPivot.add(earPivot);
      ears.push(earPivot);
    }
    g.add(headPivot);

    // Articulated curly corkscrew tail
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.41, -0.36);
    const tail = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.02, 8, 16, Math.PI * 1.6), snoutMat);
    tail.position.set(0, 0.01, -0.03);
    tail.rotation.y = Math.PI / 2;
    tailPivot.add(tail);
    g.add(tailPivot);

    // Hip-pivoted plump rounded trotters with hooves ([FL, FR, BL, BR])
    const legs: THREE.Group[] = [];
    const legCoords: Array<[number, number]> = [
      [-0.14, 0.18], // FL
      [0.14, 0.18],  // FR
      [-0.14, -0.18], // BL
      [0.14, -0.18],  // BR
    ];
    for (const [sx, sz] of legCoords) {
      const legPivot = new THREE.Group();
      legPivot.position.set(sx, 0.20, sz);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 8, 10), pigMat);
      leg.position.set(0, -0.08, 0);
      legPivot.add(leg);
      const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.045, 10), hoofMat);
      hoof.position.set(0, -0.176, 0);
      legPivot.add(hoof);
      g.add(legPivot);
      legs.push(legPivot);
    }

    g.userData.animalRig = {
      headPivot,
      ears,
      legs,
      tailPivot,
      baseHeadRotX: 0,
      baseTailRotX: 0,
    } satisfies AnimalRig;

    addShadowDisc(g, 0.38, 0.46, m, 0.45);
  }

  enableShadows(g);
  return g;
}

// ---------- ANIMAL PENS ----------

function addPenFence(g: THREE.Group, W: number, D: number, m: FarmMaterials) {
  const hw = W / 2 - 0.12;
  const hd = D / 2 - 0.12;
  const postGeo = new THREE.BoxGeometry(0.11, 0.56, 0.11);
  const corners = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
    [0, -hd],
    [0, hd],
  ];
  corners.forEach(([x, z]) => {
    const p = new THREE.Mesh(postGeo, m.woodDark);
    p.position.set(x, 0.28, z);
    g.add(p);
  });
  for (const ry of [0.22, 0.42]) {
    for (const sz of [-hd, hd]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(hw * 2, 0.06, 0.06), m.woodLight);
      rail.position.set(0, ry, sz);
      g.add(rail);
    }
    for (const sx of [-hw, hw]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, hd * 2), m.woodLight);
      rail.position.set(sx, ry, 0);
      g.add(rail);
    }
  }
}

function buildAnimalPen(
  kind: 'coop_chicken' | 'pen_cow' | 'pen_pig' | 'pen_sheep' | 'pen_turkey',
  m: FarmMaterials
): THREE.Group {
  const g = new THREE.Group();
  const def = PLACEABLES[kind];
  const W = def.width * TILE_SIZE;
  const D = def.depth * TILE_SIZE;

  // Ground pad slightly raised to prevent Z-fighting
  const padColor = kind === 'pen_pig' ? m.mud : m.grassWarm;
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.1, 0.06, D - 0.1),
    kind === 'pen_pig' ? m.grassMid : padColor
  );
  pad.position.y = 0.03;
  g.add(pad);

  addPenFence(g, W, D, m);

  if (kind === 'coop_chicken') {
    const house = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 0.9), m.woodLight);
    house.position.set(-W * 0.22, 0.45, -D * 0.22);
    g.add(house);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.56, 4), m.roofRed);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-W * 0.22, 1.15, -D * 0.22);
    g.add(roof);
    const hay = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.5), m.hayGold);
    hay.position.set(W * 0.22, 0.1, -D * 0.22);
    g.add(hay);
  } else if (kind === 'pen_cow') {
    // Open shelter shed
    const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 1.15), m.roofRed);
    shedRoof.position.set(-W * 0.24, 1.25, -D * 0.2);
    shedRoof.rotation.x = 0.14;
    g.add(shedRoof);
    for (const sx of [-0.65, 0.65]) {
      for (const sz of [-0.45, 0.45]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.22, 0.1), m.woodDark);
        post.position.set(-W * 0.24 + sx, 0.61, -D * 0.2 + sz);
        g.add(post);
      }
    }
    // Hay bales & trough
    const bale = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.48), m.hayGold);
    bale.position.set(W * 0.25, 0.24, -D * 0.22);
    g.add(bale);
    const trough = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.24, 0.34), m.woodDark);
    trough.position.set(W * 0.18, 0.15, D * 0.24);
    g.add(trough);
    const waterFill = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 0.22), m.water);
    waterFill.position.set(W * 0.18, 0.26, D * 0.24);
    g.add(waterFill);
  } else if (kind === 'pen_sheep') {
    // Cozy blue-roofed wool shelter + hay bale
    const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 1.1), m.roofBlue);
    shedRoof.position.set(-W * 0.24, 1.12, -D * 0.2);
    shedRoof.rotation.x = 0.16;
    g.add(shedRoof);
    for (const sx of [-0.58, 0.58]) {
      for (const sz of [-0.42, 0.42]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.08, 0.09), m.whiteTrim);
        post.position.set(-W * 0.24 + sx, 0.54, -D * 0.2 + sz);
        g.add(post);
      }
    }
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 10), m.hayGold);
    bale.rotation.z = Math.PI / 2;
    bale.position.set(W * 0.26, 0.3, -D * 0.2);
    g.add(bale);
  } else if (kind === 'pen_turkey') {
    // Rustic timber coop + grain box
    const house = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 0.85), m.wood);
    house.position.set(-W * 0.22, 0.48, -D * 0.22);
    g.add(house);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.52, 4), m.terracotta);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-W * 0.22, 1.18, -D * 0.22);
    g.add(roof);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.2, 0.42), m.hayGold);
    box.position.set(W * 0.22, 0.14, -D * 0.22);
    g.add(box);
  } else {
    // Pig mud puddle + shade lean-to
    const mud = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.05, 12), m.mud);
    mud.position.set(0.28, 0.07, 0.22);
    g.add(mud);
    const shade = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.9), m.woodLight);
    shade.position.set(-W * 0.24, 0.95, -D * 0.24);
    shade.rotation.z = -0.15;
    g.add(shade);
    for (const sx of [-0.42, 0.42]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.1), m.woodDark);
      post.position.set(-W * 0.24 + sx, 0.47, -D * 0.24);
      g.add(post);
    }
  }

  // Animated animal actors container
  const animalKind: AnimalKind = def.animalKind || 'chicken';
  const count = def.maxAnimals || 2;
  const actorList: Array<{ mesh: THREE.Group; phase: number; homeX: number; homeZ: number }> = [];
  for (let i = 0; i < count; i++) {
    const aMesh = buildAnimalMesh(animalKind, m);
    const angle = (i / count) * Math.PI * 2 + 0.5;
    const hx = Math.cos(angle) * (W * 0.2);
    const hz = Math.sin(angle) * (D * 0.18) + 0.15;
    aMesh.position.set(hx, 0.06, hz);
    g.add(aMesh);
    actorList.push({ mesh: aMesh, phase: i * 2.1, homeX: hx, homeZ: hz });
  }
  g.userData.animalActors = actorList;
  g.userData.penBounds = {
    minX: -W * 0.42,
    maxX: W * 0.42,
    minZ: -D * 0.28,
    maxZ: D * 0.40,
    baseY: 0.06,
  };

  enableShadows(g);
  return g;
}

function buildFishPond(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const def = PLACEABLES.fish_pond;
  const W = def.width * TILE_SIZE;
  const D = def.depth * TILE_SIZE;

  // Stone rim pad
  const rim = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.14, D - 0.1), m.stone);
  rim.position.y = 0.07;
  g.add(rim);

  const basin = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.48, 0.12, D - 0.48),
    new THREE.MeshStandardMaterial({
      color: 0x246b82,
      map: m.textures.gravel.map,
      normalMap: m.textures.gravel.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.72,
      metalness: 0.04,
    })
  );
  basin.position.y = 0.08;
  g.add(basin);

  // Subtle submerged river pebbles on pond basin
  const pebMat = new THREE.MeshStandardMaterial({ color: 0x5c7682, roughness: 0.82 });
  [
    [-0.2, 0.25, 0.12],
    [0.5, -0.15, 0.1],
    [0.95, 0.35, 0.11],
    [0.25, -0.55, 0.09],
  ].forEach(([px, pz, r]) => {
    const peb = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), pebMat);
    peb.scale.set(1.2, 0.42, 0.95);
    peb.position.set(px, 0.11, pz);
    g.add(peb);
  });

  const water = new THREE.Mesh(new THREE.BoxGeometry(W - 0.42, 0.08, D - 0.42), m.water);
  water.position.y = 0.14;
  g.add(water);

  // Varied-size natural corner boulders & edge stones
  const rockPos = [
    [-W * 0.42, -D * 0.36, 0.25],
    [W * 0.42, -D * 0.36, 0.22],
    [-W * 0.4, D * 0.36, 0.2],
    [W * 0.42, D * 0.36, 0.24],
    [0.12, -D * 0.44, 0.15],
    [W * 0.14, D * 0.44, 0.14],
  ];
  rockPos.forEach(([rx, rz, r], idx) => {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 0),
      idx % 2 === 0 ? m.stoneDark : m.stone
    );
    rock.scale.set(1.2 + (idx % 2) * 0.18, 0.68, 0.95);
    rock.position.set(rx, 0.18, rz);
    rock.rotation.y = idx * 1.1;
    g.add(rock);
  });

  // Shoreline reed tufts
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x4d8b31, roughness: 0.78 });
  [
    [W * 0.38, -D * 0.28],
    [-W * 0.39, D * 0.25],
  ].forEach(([rx, rz], ti) => {
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.45 + (i % 2) * 0.14, 4), reedMat);
      blade.position.set(rx + (i - 1) * 0.06, 0.32, rz + (i === 1 ? 0.05 : -0.02));
      blade.rotation.z = (i - 1) * 0.16 * (ti === 0 ? 1 : -1);
      g.add(blade);
    }
  });

  // Cute wooden deck bridge with cross railings
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, D * 0.78), m.woodLight);
  bridge.position.set(-W * 0.22, 0.27, 0);
  g.add(bridge);
  for (const sx of [-0.42, 0.42]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, D * 0.76), m.woodDark);
    rail.position.set(-W * 0.22 + sx, 0.56, 0);
    g.add(rail);
    for (const pz of [-D * 0.34, 0, D * 0.34]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.34, 0.065), m.woodDark);
      post.position.set(-W * 0.22 + sx, 0.44, pz);
      g.add(post);
    }
  }

  // Lily pads & lotus flower
  const padMat = new THREE.MeshStandardMaterial({ color: 0x4b9c3e, roughness: 0.72 });
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.5 });
  const lilyPos = [
    [0.55, -0.38, 0.24, true],
    [1.1, 0.28, 0.2, false],
    [0.2, 0.48, 0.18, false],
  ] as const;
  lilyPos.forEach(([lx, lz, r, hasFlower]) => {
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.025, 9, 1, false, 0.2, Math.PI * 1.85), padMat);
    lp.position.set(lx, 0.19, lz);
    g.add(lp);
    if (hasFlower) {
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        const petal = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 4), lotusMat);
        petal.position.set(lx + Math.cos(a) * 0.045, 0.23, lz + Math.sin(a) * 0.045);
        petal.rotation.z = Math.cos(a) * -0.65;
        petal.rotation.x = Math.sin(a) * 0.65;
        g.add(petal);
      }
    }
  });

  // Animated carp actors (preserved!)
  const count = def.maxAnimals || 4;
  const actorList: Array<{ mesh: THREE.Group; phase: number; homeX: number; homeZ: number }> = [];
  for (let i = 0; i < count; i++) {
    const fMesh = buildAnimalMesh('fish', m);
    fMesh.scale.setScalar(0.85);
    const angle = (i / count) * Math.PI * 2 + 0.4;
    const hx = 0.35 + Math.cos(angle) * 0.75;
    const hz = Math.sin(angle) * 0.48;
    fMesh.position.set(hx, 0.04, hz);
    g.add(fMesh);
    actorList.push({ mesh: fMesh, phase: i * 1.8, homeX: hx, homeZ: hz });
  }
  g.userData.animalActors = actorList;
  g.userData.penBounds = {
    minX: -W * 0.05,
    maxX: W * 0.40,
    minZ: -D * 0.36,
    maxZ: D * 0.36,
    baseY: 0.04,
  };

  enableShadows(g);
  return g;
}

// ---------- PRODUCTION MACHINES ----------

function buildFeedMill(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  // Stepped stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.12, 2.16), m.stoneDark);
  plinth.position.y = 0.06;
  g.add(plinth);
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 2.0), m.stone);
  base.position.y = 0.18;
  g.add(base);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.38, 1.62), m.brick);
  body.position.y = 0.26 + 0.69;
  g.add(body);

  // Corner timber posts & front diagonal cross-bracing
  for (const sx of [-0.86, 0.86]) {
    for (const sz of [-0.81, 0.81]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.4, 0.11), m.woodDark);
      post.position.set(sx, 0.96, sz);
      g.add(post);
    }
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.05), m.woodDark);
    brace.position.set(sx * 0.68, 1.48, 0.82);
    brace.rotation.z = sx > 0 ? -0.58 : 0.58;
    g.add(brace);
  }

  // Eaves trim board under cone roof
  const eaves = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.1, 1.94), m.woodDark);
  eaves.position.y = 1.64;
  g.add(eaves);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.48, 0.72, 4), m.terracotta);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 2.02;
  g.add(roof);

  // Framed glowing front window
  addFramedWindow(g, 0.28, 1.02, 0.82, 0.4, 0.4, m, { frameMat: m.woodLight });

  // Wooden "MILL" sign plaque
  const millTex = makeWoodPlaqueTexture('mill_sign', 'MILL', undefined, '#5c3a21', '#d9c2ad', '#fff8e1');
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.26, 0.06), m.woodDark);
  signFrame.position.set(-0.28, 1.42, 0.84);
  g.add(signFrame);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.2),
    new THREE.MeshStandardMaterial({ map: millTex, roughness: 0.75 })
  );
  signFace.position.set(-0.28, 1.42, 0.875);
  g.add(signFace);

  // Spinning hopper funnel (preserved)
  const hopper = new THREE.Group();
  hopper.position.set(0, 2.38, 0);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.16, 0.55, 8), m.metal);
  cone.position.y = 0.18;
  hopper.add(cone);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.1), m.metalDark);
  fin.position.y = 0.35;
  hopper.add(fin);
  g.add(hopper);
  g.userData.spinner = hopper;

  // Chimney + cap collar (smokeOrigin preserved)
  const chim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 8), m.stoneDark);
  chim.position.set(0.58, 1.95, -0.52);
  g.add(chim);
  const chimRing = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 8), m.metalDark);
  chimRing.position.set(0.58, 2.4, -0.52);
  g.add(chimRing);
  g.userData.smokeOrigin = new THREE.Vector3(0.58, 2.48, -0.52);

  // Stacked burlap feed sacks, barrel & crate
  const sack1 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 7), m.hayGold);
  sack1.scale.set(1, 0.85, 1.2);
  sack1.position.set(-0.62, 0.42, 0.92);
  g.add(sack1);
  const sack2 = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), m.cream);
  sack2.scale.set(1, 0.85, 1.2);
  sack2.position.set(-0.22, 0.4, 0.95);
  g.add(sack2);
  addBarrel(g, 0.78, 0.26, 0.86, m, 0.65);
  addPottedPlant(g, -0.92, 0, 0.95, m, 0xffd166, 0.7);

  addShadowDisc(g, 1.45, 1.4, m, 0.55);
  enableShadows(g);
  return g;
}

function buildBakery(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  // Stepped stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.12, 2.2), m.stoneDark);
  plinth.position.y = 0.06;
  g.add(plinth);
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 2.05), m.stone);
  base.position.y = 0.17;
  g.add(base);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.35, 1.55), m.cream);
  body.position.set(0, 0.24 + 0.675, -0.1);
  g.add(body);

  // Corner timber posts & diagonal side bracing
  for (const sx of [-0.92, 0.92]) {
    for (const sz of [-0.87, 0.67]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.36, 0.11), m.woodDark);
      post.position.set(sx, 0.92, sz);
      g.add(post);
    }
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.06), m.woodDark);
    brace.position.set(sx + (sx > 0 ? 0.01 : -0.01), 1.44, -0.1);
    brace.rotation.x = 0.62;
    g.add(brace);
  }

  // Eaves fascia trim + hip roof + small ridge cap
  const eaves = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.1, 1.88), m.whiteTrim);
  eaves.position.set(0, 1.6, -0.1);
  g.add(eaves);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.66, 0.85, 4), m.roofRed);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(0, 2.05, -0.1);
  g.add(roof);
  const roofCap = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), m.hayGold);
  roofCap.position.set(0, 2.48, -0.1);
  g.add(roofCap);

  // Striped front awning + diagonal support brackets
  for (let i = 0; i < 5; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.08, 0.68),
      i % 2 === 0 ? m.barnRed : m.whiteTrim
    );
    stripe.position.set(-0.72 + i * 0.36, 1.28, 0.82);
    stripe.rotation.x = 0.38;
    g.add(stripe);
  }
  for (const sx of [-0.76, 0.76]) {
    const abrace = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), m.woodDark);
    abrace.position.set(sx, 1.15, 0.84);
    abrace.rotation.x = -0.78;
    g.add(abrace);
  }

  // Glowing oven hearth window (framed) + side framed window with flower box
  addFramedWindow(g, 0.36, 0.84, 0.68, 0.46, 0.38, m, { shutterMat: m.woodDark });
  addFramedWindow(g, -0.94, 0.96, -0.1, 0.38, 0.36, m, {
    rotY: -Math.PI / 2,
    flowerBox: true,
    bloomHex: 0xffd166,
  });

  // Hanging bakery sign & warm porch lantern
  const bakeTex = makeWoodPlaqueTexture('bakery_sign', 'BAKERY', undefined, '#7c2d12', '#fde68a', '#fffbeb');
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.06), m.woodDark);
  signBoard.position.set(0, 1.58, 0.84);
  g.add(signBoard);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.22),
    new THREE.MeshStandardMaterial({ map: bakeTex, roughness: 0.72 })
  );
  signFace.position.set(0, 1.58, 0.875);
  g.add(signFace);
  addHangingLantern(g, 0.88, 1.22, 1.05, m, { chainLen: 0.08, scale: 0.62, withHalo: true });

  // Chimney puffing smoke (smokeOrigin preserved)
  const chim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.25, 0.36), m.brick);
  chim.position.set(-0.62, 2.05, -0.45);
  g.add(chim);
  const chimCap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.46), m.stoneDark);
  chimCap.position.set(-0.62, 2.7, -0.45);
  g.add(chimCap);
  g.userData.smokeOrigin = new THREE.Vector3(-0.62, 2.82, -0.45);

  // Display shelf/table with bread loaves + pastry tray
  const table = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.44, 0.42), m.wood);
  table.position.set(-0.42, 0.44, 0.88);
  g.add(table);
  const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.2, 4, 6), m.terracotta);
  loaf.rotation.z = Math.PI / 2;
  loaf.position.set(-0.54, 0.72, 0.88);
  g.add(loaf);
  const loaf2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.16, 4, 6), m.hayGold);
  loaf2.rotation.z = Math.PI / 2;
  loaf2.position.set(-0.2, 0.71, 0.88);
  g.add(loaf2);

  // Surrounding barrel & potted herb plant
  addBarrel(g, 0.86, 0, 0.86, m, 0.68);
  addPottedPlant(g, -0.96, 0, 0.96, m, 0xf26a8d, 0.72);

  addShadowDisc(g, 1.5, 1.44, m, 0.55);
  enableShadows(g);
  return g;
}

function buildDairy(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  // Stepped stone foundation plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 2.15), m.stoneDark);
  plinth.position.y = 0.06;
  g.add(plinth);
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.18, 2.0), m.stone);
  base.position.y = 0.17;
  g.add(base);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.32, 1.55), m.whiteTrim);
  body.position.set(-0.1, 0.24 + 0.66, -0.05);
  g.add(body);

  // Corner timber posts & diagonal bracing
  for (const sx of [-0.97, 0.77]) {
    for (const sz of [-0.82, 0.72]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.34, 0.1), m.woodLight);
      post.position.set(sx, 0.9, sz);
      g.add(post);
    }
  }
  const eaves = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.1, 1.86), m.woodLight);
  eaves.position.set(-0.1, 1.58, -0.05);
  g.add(eaves);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.8, 4), m.roofBlue);
  roof.rotation.y = Math.PI / 4;
  roof.position.set(-0.1, 1.98, -0.05);
  g.add(roof);

  // Small cream & stone roof vent chimney (aligned with smokeOrigin)
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.6, 0.26), m.stone);
  vent.position.set(-0.62, 2.06, -0.45);
  g.add(vent);
  const ventCap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.36), m.roofBlue);
  ventCap.position.set(-0.62, 2.38, -0.45);
  g.add(ventCap);

  // Gleaming metallic milk churn spinner (preserved)
  const churn = new THREE.Group();
  churn.position.set(0.66, 0.9, 0.55);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.82, 12), m.metal);
  drum.position.y = 0;
  churn.add(drum);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, 6, 14), m.roofBlue);
  band.rotation.x = Math.PI / 2;
  churn.add(band);
  g.add(churn);
  g.userData.spinner = churn;

  // Wooden sign plaque
  const dairyTex = makeWoodPlaqueTexture('dairy_sign', 'DAIRY', undefined, '#1d4ed8', '#f8fafc', '#ffffff');
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.26, 0.06), m.woodDark);
  signBoard.position.set(-0.1, 1.44, 0.78);
  g.add(signBoard);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.2),
    new THREE.MeshStandardMaterial({ map: dairyTex, roughness: 0.7 })
  );
  signFace.position.set(-0.1, 1.44, 0.815);
  g.add(signFace);

  // Framed glowing front & side windows with blue shutters
  addFramedWindow(g, -0.22, 0.94, 0.74, 0.44, 0.38, m, { shutterMat: m.roofBlue });
  addFramedWindow(g, -0.99, 0.94, -0.05, 0.38, 0.36, m, {
    rotY: -Math.PI / 2,
    flowerBox: true,
    bloomHex: 0x90e0ef,
  });

  // Milk cans in front + wooden crate + potted plant
  for (const ox of [-0.55, -0.22]) {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.42, 9), m.metal);
    can.position.set(ox, 0.45, 0.88);
    g.add(can);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 9), m.metalDark);
    lid.position.set(ox, 0.67, 0.88);
    g.add(lid);
  }
  addCrate(g, 0.28, 0, 0.88, m, 0.38, 0.28, 0.32, 0.2);
  addPottedPlant(g, -0.9, 0, 0.88, m, 0xffffff, 0.68);

  g.userData.smokeOrigin = new THREE.Vector3(-0.62, 2.42, -0.45);
  addShadowDisc(g, 1.45, 1.4, m, 0.55);
  enableShadows(g);
  return g;
}

// ---------- DECORATIONS ----------

export function buildFenceMesh(
  connections: { n: boolean; e: boolean; s: boolean; w: boolean },
  m: FarmMaterials
): THREE.Group {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.16), m.woodDark);
  post.position.y = 0.36;
  g.add(post);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.12, 4), m.woodLight);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 0.78;
  g.add(cap);

  const half = TILE_SIZE / 2;
  const addRail = (dx: number, dz: number, horiz: boolean) => {
    for (const ry of [0.28, 0.54]) {
      const geo = horiz
        ? new THREE.BoxGeometry(half + 0.08, 0.12, 0.1)
        : new THREE.BoxGeometry(0.1, 0.12, half + 0.08);
      const r = new THREE.Mesh(geo, m.woodLight);
      r.position.set(dx * (half / 2), ry, dz * (half / 2));
      g.add(r);
    }
  };
  if (connections.e) addRail(1, 0, true);
  if (connections.w) addRail(-1, 0, true);
  if (connections.s) addRail(0, 1, false);
  if (connections.n) addRail(0, -1, false);

  // If standalone fence, show a neat short crossbar
  if (!connections.n && !connections.e && !connections.s && !connections.w) {
    addRail(0.65, 0, true);
    addRail(-0.65, 0, true);
  }
  addShadowDisc(g, 0.42, 0.42, m, 0.35);
  enableShadows(g);
  return g;
}

function buildPathStone(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const stones = [
    [-0.32, -0.28, 0.48, 0.42, 0.12],
    [0.26, -0.24, 0.52, 0.46, -0.15],
    [-0.22, 0.28, 0.54, 0.42, 0.08],
    [0.32, 0.26, 0.42, 0.46, -0.1],
  ];
  stones.forEach(([x, z, w, d, ry]) => {
    const st = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), m.stone);
    st.position.set(x, 0.035, z);
    st.rotation.y = ry;
    g.add(st);
  });
  enableShadows(g, false, true);
  return g;
}

function buildFlowerBed(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.84, 0.18, TILE_SIZE * 0.84), m.woodLight);
  rim.position.y = 0.09;
  g.add(rim);
  const soil = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.72, 0.2, TILE_SIZE * 0.72), m.soil);
  soil.position.y = 0.1;
  g.add(soil);

  const colors = [0xf26a8d, 0xffd166, 0xff9f43, 0xb185db, 0xffffff];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const rad = i % 2 === 0 ? 0.28 : 0.16;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 4), m.grassMid);
    stem.position.set(Math.cos(ang) * rad, 0.26, Math.sin(ang) * rad);
    g.add(stem);
    const bloom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.095, 0),
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.65 })
    );
    bloom.position.set(Math.cos(ang) * rad, 0.39, Math.sin(ang) * rad);
    g.add(bloom);
  }
  enableShadows(g, true, true);
  return g;
}

function buildLantern(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.18, 8), m.metalDark);
  base.position.y = 0.09;
  g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.38, 6), m.metalDark);
  pole.position.y = 0.85;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.06), m.metalDark);
  arm.position.set(0.14, 1.48, 0);
  g.add(arm);
  const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), m.lanternBulb);
  bulb.position.set(0.24, 1.32, 0);
  g.add(bulb);
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.14, 6), m.metalDark);
  hood.position.set(0.24, 1.46, 0);
  g.add(hood);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: m.textures.softGlow,
      color: 0xffd066,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    })
  );
  glow.scale.set(1.45, 1.45, 1);
  glow.position.set(0.24, 1.32, 0);
  glow.userData.isGlowSprite = true;
  g.add(glow);
  g.userData.lanternGlow = glow;

  addShadowDisc(g, 0.36, 0.36, m, 0.45);
  enableShadows(g);
  return g;
}

function buildBench(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.42), m.wood);
  seat.position.y = 0.38;
  g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.34, 0.07), m.wood);
  back.position.set(0, 0.62, -0.18);
  back.rotation.x = -0.12;
  g.add(back);
  for (const sx of [-0.4, 0.4]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.38), m.metalDark);
    leg.position.set(sx, 0.19, 0);
    g.add(leg);
  }
  addShadowDisc(g, 0.6, 0.38, m, 0.45);
  enableShadows(g);
  return g;
}

function buildArch(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const span = TILE_SIZE * 1.62;
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.05, 0.18), m.woodDark);
    post.position.set(sx * (span / 2), 1.025, 0);
    g.add(post);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), m.stone);
    foot.position.set(sx * (span / 2), 0.12, 0);
    g.add(foot);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.55, 0.18, 0.32), m.woodLight);
  beam.position.y = 2.08;
  g.add(beam);
  const topCurve = new THREE.Mesh(new THREE.BoxGeometry(span + 0.25, 0.12, 0.2), m.woodDark);
  topCurve.position.y = 2.22;
  g.add(topCurve);

  // Climbing flower puffs
  const vineColors = [0xf26a8d, 0xffb3c6, 0x67b346];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({ color: vineColors[i % 3], roughness: 0.78 })
    );
    puff.position.set(-0.9 + i * 0.36, 2.2 + Math.sin(i) * 0.1, (i % 2 === 0 ? 1 : -1) * 0.1);
    g.add(puff);
  }
  enableShadows(g);
  return g;
}

export function buildOakTree(m: FarmMaterials, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.05, 8), m.bark);
  trunk.position.y = 0.525;
  g.add(trunk);

  const foliage = new THREE.Group();
  foliage.position.y = 1.05;
  const puffs = [
    [0, 0.35, 0, 0.62, m.grassMid],
    [-0.36, 0.16, 0.22, 0.42, m.grassDark],
    [0.36, 0.22, -0.18, 0.44, m.grassWarm],
    [0.05, 0.72, -0.12, 0.44, m.grassWarm],
  ] as const;
  puffs.forEach(([x, y, z, r, mat]) => {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
    puff.position.set(x, y, z);
    foliage.add(puff);
  });
  g.add(foliage);
  g.userData.swayGroup = foliage;
  g.scale.setScalar(scale);
  addShadowDisc(g, 0.85, 0.85, m, 0.5);
  enableShadows(g);
  return g;
}

export function buildPineTree(m: FarmMaterials, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.8, 8), m.bark);
  trunk.position.y = 0.4;
  g.add(trunk);

  const foliage = new THREE.Group();
  foliage.position.y = 0.65;
  const tiers = [
    [0.68, 0.9, 0.35],
    [0.52, 0.82, 0.85],
    [0.34, 0.72, 1.32],
  ];
  tiers.forEach(([r, h, y]) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), m.pineGreen);
    cone.position.y = y;
    foliage.add(cone);
  });
  g.add(foliage);
  g.userData.swayGroup = foliage;
  g.scale.setScalar(scale);
  addShadowDisc(g, 0.72, 0.72, m, 0.5);
  enableShadows(g);
  return g;
}

let sharedBushBerryMat: THREE.MeshStandardMaterial | null = null;

export function buildBush(m: FarmMaterials, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 1), m.grassMid);
  b1.position.set(0, 0.3, 0);
  g.add(b1);
  const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), m.grassDark);
  b2.position.set(0.26, 0.22, 0.14);
  g.add(b2);
  if (!sharedBushBerryMat) {
    sharedBushBerryMat = new THREE.MeshStandardMaterial({ color: 0xd9383a, roughness: 0.45 });
  }
  for (let i = 0; i < 4; i++) {
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), sharedBushBerryMat);
    berry.position.set(Math.cos(i * 1.6) * 0.28, 0.36 + (i % 2) * 0.1, Math.sin(i * 1.6) * 0.28);
    g.add(berry);
  }
  g.scale.setScalar(scale);
  addShadowDisc(g, 0.52, 0.52, m, 0.42);
  enableShadows(g);
  return g;
}

export function buildRock(m: FarmMaterials, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), m.stone);
  r1.scale.set(1.15, 0.78, 0.92);
  r1.position.set(-0.08, 0.26, 0);
  g.add(r1);
  const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 0), m.stoneDark);
  r2.scale.set(1.1, 0.72, 1.0);
  r2.position.set(0.3, 0.16, 0.18);
  g.add(r2);
  g.scale.setScalar(scale);
  addShadowDisc(g, 0.55, 0.48, m, 0.42);
  enableShadows(g);
  return g;
}

// ---------- PICKUP TRUCK, ROADSIDE STAND, ORDER BOARD ----------

export function buildPickupTruck(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();

  // Distinct PBR materials (vary roughness/metalness >= 0.25 between adjacent parts)
  const truckPaint = new THREE.MeshPhysicalMaterial({
    color: 0xcf382d,
    roughness: 0.28,
    metalness: 0.18,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });
  const truckCream = new THREE.MeshPhysicalMaterial({
    color: 0xf8ebd2,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
  });
  const chrome = new THREE.MeshStandardMaterial({
    color: 0xe6ecf2,
    roughness: 0.16,
    metalness: 0.92,
  });
  const rubberDark = new THREE.MeshStandardMaterial({
    color: 0x22252a,
    roughness: 0.88,
    metalness: 0.04,
  });
  const rimRed = new THREE.MeshStandardMaterial({
    color: 0xb83026,
    roughness: 0.35,
    metalness: 0.38,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xd62828,
    emissive: 0x8f1212,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.1,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.1,
  });
  const glassTint = new THREE.MeshStandardMaterial({
    color: 0x7fb4cf,
    roughness: 0.08,
    metalness: 0.22,
    transparent: true,
    opacity: 0.72,
  });
  const interiorDark = new THREE.MeshStandardMaterial({
    color: 0x3b2c23,
    roughness: 0.9,
    metalness: 0.0,
  });

  // 1. Undercarriage chassis frame (front faces +X)
  const frameLen = 3.05;
  for (const sz of [-0.36, 0.36]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(frameLen, 0.16, 0.12), m.metalDark);
    rail.position.set(-0.02, 0.4, sz);
    g.add(rail);
  }
  const crossRear = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.92), m.metalDark);
  crossRear.position.set(-0.92, 0.4, 0);
  g.add(crossRear);
  const crossFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.92), m.metalDark);
  crossFront.position.set(0.95, 0.4, 0);
  g.add(crossFront);

  // Axles & rear differential pumpkin
  for (const sx of [-0.9, 0.95]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.38, 10), m.metalDark);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(sx, 0.35, 0);
    g.add(axle);
  }
  const diff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), m.metalDark);
  diff.position.set(-0.9, 0.35, 0);
  g.add(diff);

  // Running boards / side steps between front and rear fenders
  for (const sz of [-0.67, 0.67]) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.06, 0.18), m.metalDark);
    step.position.set(0.08, 0.38, sz);
    g.add(step);
    const stepTrim = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.025, 0.04), chrome);
    stepTrim.position.set(0.08, 0.41, sz > 0 ? sz + 0.08 : sz - 0.08);
    g.add(stepTrim);
  }

  // Exhaust tailpipe sticking out rear-left
  const exhaustCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.35, 0.33, -0.34),
    new THREE.Vector3(-1.1, 0.31, -0.42),
    new THREE.Vector3(-1.58, 0.3, -0.5),
  ]);
  const exhaust = new THREE.Mesh(new THREE.TubeGeometry(exhaustCurve, 10, 0.038, 8, false), chrome);
  g.add(exhaust);

  // 2. Sculpted Vintage Cab + Hood (ExtrudeGeometry with soft bevels)
  const lowerProfile = new THREE.Shape();
  lowerProfile.moveTo(-0.36, 0.46);
  lowerProfile.lineTo(1.44, 0.46);
  lowerProfile.quadraticCurveTo(1.52, 0.47, 1.53, 0.56);
  lowerProfile.lineTo(1.52, 0.86);
  lowerProfile.quadraticCurveTo(1.49, 1.03, 1.32, 1.05);
  lowerProfile.lineTo(0.62, 1.09);
  lowerProfile.lineTo(-0.36, 1.09);
  lowerProfile.closePath();

  const lowerBodyGeo = new THREE.ExtrudeGeometry(lowerProfile, {
    depth: 1.24,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 12,
  });
  lowerBodyGeo.translate(0, 0, -0.62);
  const lowerBody = new THREE.Mesh(lowerBodyGeo, truckPaint);
  g.add(lowerBody);

  // Raised center hood bulge (classic 1950s pickup contour)
  const hoodCap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 0.72), truckPaint);
  hoodCap.position.set(1.04, 1.09, 0);
  hoodCap.rotation.z = -0.05;
  g.add(hoodCap);
  const hoodOrnament = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.04), chrome);
  hoodOrnament.position.set(1.32, 1.135, 0);
  g.add(hoodOrnament);

  // Two-tone cream beltline stripe & door panels
  for (const sz of [-0.675, 0.675]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.11, 0.025), truckCream);
    stripe.position.set(0.56, 0.85, sz);
    g.add(stripe);
    const doorLine = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.56, 0.015), m.metalDark);
    doorLine.position.set(0.54, 0.78, sz > 0 ? sz + 0.008 : sz - 0.008);
    g.add(doorLine);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), chrome);
    handle.position.set(-0.08, 0.91, sz > 0 ? sz + 0.02 : sz - 0.02);
    g.add(handle);
  }

  // Cab upper pillars & rounded cream roof cap
  const cabRoofGeo = new THREE.ExtrudeGeometry(
    (() => {
      const s = new THREE.Shape();
      s.moveTo(-0.34, 1.56);
      s.lineTo(0.46, 1.56);
      s.quadraticCurveTo(0.54, 1.56, 0.54, 1.63);
      s.quadraticCurveTo(0.48, 1.72, 0.1, 1.73);
      s.quadraticCurveTo(-0.28, 1.72, -0.36, 1.63);
      s.closePath();
      return s;
    })(),
    { depth: 1.14, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 3, curveSegments: 10 }
  );
  cabRoofGeo.translate(0, 0, -0.57);
  const cabRoof = new THREE.Mesh(cabRoofGeo, truckCream);
  g.add(cabRoof);

  // Corner cab pillars framing the windshield & side windows
  for (const sz of [-0.57, 0.57]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.08), truckPaint);
    aPillar.position.set(0.55, 1.34, sz);
    aPillar.rotation.z = 0.22;
    g.add(aPillar);
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.54, 0.09), truckPaint);
    bPillar.position.set(-0.31, 1.33, sz);
    g.add(bPillar);
  }
  // Cab rear lower panel & rear window surround
  const cabBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 1.18), truckPaint);
  cabBack.position.set(-0.34, 1.32, 0);
  g.add(cabBack);

  // Interior bench seat, dashboard & steering wheel
  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 1.02), interiorDark);
  seatBase.position.set(-0.08, 1.06, 0);
  g.add(seatBase);
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 1.02), interiorDark);
  seatBack.position.set(-0.22, 1.24, 0);
  g.add(seatBack);
  const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 1.04), interiorDark);
  dash.position.set(0.45, 1.12, 0);
  g.add(dash);
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 12), interiorDark);
  steeringWheel.rotation.y = Math.PI / 2;
  steeringWheel.rotation.x = 0.38;
  steeringWheel.position.set(0.31, 1.24, -0.26);
  g.add(steeringWheel);

  // Windshield, rear glass, and side door windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.49, 1.06), glassTint);
  windshield.position.set(0.54, 1.35, 0);
  windshield.rotation.z = 0.22;
  g.add(windshield);
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.84), glassTint);
  rearGlass.position.set(-0.38, 1.38, 0);
  g.add(rearGlass);
  for (const sz of [-0.57, 0.57]) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.41, 0.03), glassTint);
    sideWin.position.set(0.12, 1.34, sz);
    g.add(sideWin);
  }

  // Windshield wipers
  for (const sz of [-0.26, 0.22]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.025), rubberDark);
    wiper.position.set(0.62, 1.19, sz);
    wiper.rotation.x = 0.45;
    wiper.rotation.z = 0.22;
    g.add(wiper);
  }

  // Side mirrors on chrome arms
  for (const sz of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 6), chrome);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0.46, 1.18, sz * 0.72);
    g.add(arm);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.1), chrome);
    mirror.position.set(0.46, 1.21, sz * 0.84);
    g.add(mirror);
  }

  // Roof amber clearance lights
  for (const sz of [-0.36, 0, 0.36]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), amberMat);
    lamp.scale.set(1.2, 0.75, 1);
    lamp.position.set(0.32, 1.76, sz);
    g.add(lamp);
  }

  // 3. Sculpted Fenders (wrapping around front and rear wheels)
  for (const sx of [-0.9, 0.95]) {
    for (const sz of [-0.67, 0.67]) {
      const fender = new THREE.Mesh(
        new THREE.TorusGeometry(0.44, 0.095, 8, 14, Math.PI),
        truckPaint
      );
      fender.position.set(sx, 0.36, sz > 0 ? 0.61 : -0.61);
      fender.scale.set(1.06, 0.98, 1.3);
      g.add(fender);
    }
  }

  // 4. Open Wooden Cargo Bed with Stake Rails
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.12, 1.24), m.woodDark);
  bedFloor.position.set(-0.98, 0.56, 0);
  g.add(bedFloor);
  // Painted outer lower bed side skirts
  for (const sz of [-0.62, 0.62]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.38, 0.09), truckPaint);
    skirt.position.set(-0.98, 0.76, sz);
    g.add(skirt);
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.12), truckCream);
    topCap.position.set(-0.98, 0.96, sz);
    g.add(topCap);
    // Stake rail vertical posts + horizontal wooden slats
    for (const px of [-0.4, -0.98, -1.56]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.07), m.woodDark);
      post.position.set(px, 1.15, sz);
      g.add(post);
    }
    for (const hy of [1.1, 1.28]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.09, 0.045), m.woodLight);
      slat.position.set(-0.98, hy, sz);
      g.add(slat);
    }
  }
  // Front bed bulkhead & rear tailgate
  const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 1.24), truckPaint);
  bulkhead.position.set(-0.32, 0.8, 0);
  g.add(bulkhead);
  const tailgate = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.4, 1.2), truckPaint);
  tailgate.position.set(-1.64, 0.78, 0);
  g.add(tailgate);
  const gateStripe = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 1.02), truckCream);
  gateStripe.position.set(-1.69, 0.82, 0);
  g.add(gateStripe);
  for (const sz of [-0.46, 0.46]) {
    const tLight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.1), tailLightMat);
    tLight.position.set(-1.68, 0.7, sz);
    g.add(tLight);
  }

  // 5. Cargo Load (visible when truck departs on order delivery!)
  const cargo = new THREE.Group();
  const hayBale = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.62), m.hayGold);
  hayBale.position.set(-0.74, 0.84, -0.18);
  hayBale.rotation.y = 0.08;
  cargo.add(hayBale);
  for (const sx of [-0.88, -0.6]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.46, 0.65), m.woodDark);
    strap.position.set(sx, 0.84, -0.18);
    strap.rotation.y = 0.08;
    cargo.add(strap);
  }
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.46), m.terracotta);
  crate.position.set(-1.26, 0.81, 0.24);
  crate.rotation.y = -0.14;
  cargo.add(crate);
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), m.cream);
  sack.scale.set(1.05, 1.15, 0.9);
  sack.position.set(-1.22, 0.8, -0.28);
  cargo.add(sack);
  const milkCan = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.42, 10), chrome);
  milkCan.position.set(-0.68, 0.83, 0.34);
  cargo.add(milkCan);
  cargo.visible = false;
  g.add(cargo);
  g.userData.cargo = cargo;

  // 5b. Glowing Floating Reward Stack (appears above truck bed when returning with stacked rewards!)
  const rewardStack = new THREE.Group();
  const rewardGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xffb703,
    emissiveIntensity: 0.95,
    roughness: 0.18,
    metalness: 0.55,
  });
  const rewardHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffe57a,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const rewardCrate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.62), rewardGlowMat);
  rewardStack.add(rewardCrate);
  const rewardRibbonA = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.14), m.roofRed);
  rewardRibbonA.position.y = 0.08;
  rewardStack.add(rewardRibbonA);
  const rewardRibbonB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.66), m.roofRed);
  rewardRibbonB.position.y = 0.08;
  rewardStack.add(rewardRibbonB);
  const rewardStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffc800,
    emissiveIntensity: 1.2,
    roughness: 0.12,
    metalness: 0.6,
  }));
  rewardStar.position.y = 0.52;
  rewardStack.add(rewardStar);
  const rewardHalo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), rewardHaloMat);
  rewardStack.add(rewardHalo);
  rewardStack.position.set(-0.98, 2.05, 0);
  rewardStack.visible = false;
  rewardStack.userData.special = 'truck_rewards';
  g.add(rewardStack);
  g.userData.rewardStack = rewardStack;

  // 6. Chrome Front Grille, Bumpers, License Plate & Glowing Headlights
  const grilleBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.72), rubberDark);
  grilleBack.position.set(1.52, 0.74, 0);
  g.add(grilleBack);
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.7), chrome);
    bar.position.set(1.535, 0.61 + i * 0.085, 0);
    g.add(bar);
  }

  // Front chrome bumper + rubber overriders + plate
  const fBumper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 1.5), chrome);
  fBumper.position.set(1.58, 0.46, 0);
  g.add(fBumper);
  for (const sz of [-0.46, 0.46]) {
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.22, 0.08), rubberDark);
    guard.position.set(1.6, 0.47, sz);
    g.add(guard);
  }
  const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.28), truckCream);
  fPlate.position.set(1.67, 0.44, 0);
  g.add(fPlate);

  // Rear chrome bumper
  const rBumper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.44), chrome);
  rBumper.position.set(-1.69, 0.44, 0);
  g.add(rBumper);

  // Round headlights with chrome bezel rings + night headlight beam cones
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c4,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const headlightBeams: THREE.Mesh[] = [];
  for (const sz of [-0.48, 0.48]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.12, 12), chrome);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(1.51, 0.82, sz);
    g.add(pod);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 12), m.headlightGlow);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(1.56, 0.82, sz);
    g.add(lens);

    const beamGeo = new THREE.ConeGeometry(0.68, 2.9, 14, 1, true);
    beamGeo.rotateZ(Math.PI / 2);
    beamGeo.translate(1.45, 0, 0);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(1.57, 0.8, sz);
    beam.rotation.z = -0.14;
    g.add(beam);
    headlightBeams.push(beam);
  }
  g.userData.headlightBeams = headlightBeams;
  g.userData.headlightBeamMat = beamMat;

  // 7. Pivoted Rolling Wheels (Group rotates cleanly around Z axis!)
  const wheels: THREE.Group[] = [];
  for (const sx of [-0.9, 0.95]) {
    for (const sz of [-0.66, 0.66]) {
      const wPivot = new THREE.Group();
      wPivot.position.set(sx, 0.36, sz);
      const sign = sz > 0 ? 1 : -1;

      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 18), rubberDark);
      tire.rotation.x = Math.PI / 2;
      wPivot.add(tire);

      // Rounded tire sidewall ring
      const sidewall = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.085, 8, 18), rubberDark);
      sidewall.position.z = sign * 0.06;
      wPivot.add(sidewall);

      // Whitewall / cream retro rim band + painted wheel dish
      const whitewall = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.255, 16), truckCream);
      whitewall.rotation.x = Math.PI / 2;
      wPivot.add(whitewall);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.27, 14), rimRed);
      rim.rotation.x = Math.PI / 2;
      wPivot.add(rim);

      // Chrome baby-moon hubcap + 5 lug nuts so wheel spin is unmistakably readable
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), chrome);
      hub.scale.set(1, 1, 0.55);
      hub.position.z = sign * 0.135;
      wPivot.add(hub);
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2;
        const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.04, 6), chrome);
        lug.rotation.x = Math.PI / 2;
        lug.position.set(Math.cos(ang) * 0.145, Math.sin(ang) * 0.145, sign * 0.14);
        wPivot.add(lug);
      }

      g.add(wPivot);
      wheels.push(wPivot);
    }
  }
  g.userData.wheels = wheels;

  addShadowDisc(g, 1.95, 1.05, m, 0.58);
  enableShadows(g);
  return g;
}

export function buildRoadsideStand(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  // Stone plinth pads beneath stand footprint
  const basePad = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.12, 1.28), m.stone);
  basePad.position.set(0, 0.06, -0.02);
  g.add(basePad);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.72, 1.05), m.wood);
  counter.position.y = 0.4;
  g.add(counter);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.08, 1.15), m.woodLight);
  counterTop.position.y = 0.76;
  g.add(counterTop);
  // Decorative front wainscot cross-bracing
  for (const sx of [-0.72, 0.72]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.05), m.woodDark);
    panel.position.set(sx, 0.4, 0.53);
    panel.rotation.z = sx > 0 ? -0.42 : 0.42;
    g.add(panel);
  }

  for (const sx of [-1.05, 1.05]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.92, 0.13), m.woodDark);
    post.position.set(sx, 1.0, -0.35);
    g.add(post);
    // Diagonal knee brace supporting awning
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.08), m.woodDark);
    brace.position.set(sx, 1.66, -0.08);
    brace.rotation.x = 0.72;
    g.add(brace);
  }

  // Rear display shelf rack
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.07, 0.24), m.woodLight);
  shelf.position.set(0, 1.24, -0.34);
  g.add(shelf);
  addPottedPlant(g, -0.78, 1.28, -0.34, m, 0xff6b81, 0.55);
  addPottedPlant(g, 0.78, 1.28, -0.34, m, 0xffd166, 0.55);

  // Striped pitched awning + front fascia beam
  for (let i = 0; i < 6; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.12, 1.44),
      i % 2 === 0 ? m.barnRed : m.whiteTrim
    );
    stripe.position.set(-1.05 + i * 0.42, 1.88, 0.12);
    stripe.rotation.x = 0.28;
    g.add(stripe);
  }
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.09, 0.12), m.woodDark);
  ridge.position.set(0, 2.08, -0.5);
  g.add(ridge);

  // Hanging wooden "MARKET" sign on eaves
  const mktTex = makeWoodPlaqueTexture('market_sign', 'MARKET', undefined, '#7c2d12', '#fde68a', '#fffbeb');
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 0.06), m.woodDark);
  signBoard.position.set(0, 2.15, 0.54);
  g.add(signBoard);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 0.22),
    new THREE.MeshStandardMaterial({ map: mktTex, roughness: 0.72 })
  );
  signFace.position.set(0, 2.15, 0.575);
  g.add(signFace);

  // Warm hanging lantern at awning corner
  addHangingLantern(g, 1.08, 1.66, 0.66, m, { chainLen: 0.06, scale: 0.68, withHalo: true });

  // Produce crates (live visibility tied to roadside stand slots — preserved!)
  const colors = [0xf2c14e, 0xf47a27, 0xfff3d1, 0xffd166];
  const crateMeshes: THREE.Group[] = [];
  colors.forEach((c, i) => {
    const cg = new THREE.Group();
    const ox = -0.82 + i * 0.54;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.44), m.woodLight);
    box.position.set(ox, 0.85, 0.14);
    cg.add(box);
    const mound = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.16, 0),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 })
    );
    mound.position.set(ox, 0.97, 0.14);
    cg.add(mound);
    cg.userData.moundMat = mound.material;
    g.add(cg);
    crateMeshes.push(cg);
  });
  g.userData.crates = crateMeshes;

  // Flanking barrel & potted plant
  addBarrel(g, -1.5, 0, 0.16, m, 0.78);
  addPottedPlant(g, 1.5, 0, 0.22, m, 0xf26a8d, 0.78);

  addShadowDisc(g, 1.58, 0.92, m, 0.5);
  enableShadows(g);
  return g;
}

export function buildOrderBoard(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-0.72, 0.72]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.55, 0.13), m.woodDark);
    post.position.set(sx, 0.775, 0);
    g.add(post);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.22), m.stone);
    foot.position.set(sx, 0.06, 0);
    g.add(foot);
  }
  // Wooden outer frame + recessed corkboard backing
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.18, 0.12), m.woodDark);
  frame.position.y = 1.16;
  g.add(frame);
  const corkMat = new THREE.MeshStandardMaterial({ color: 0xb98249, roughness: 0.92, metalness: 0.0 });
  const cork = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.0, 0.04), corkMat);
  cork.position.set(0, 1.16, 0.052);
  g.add(cork);

  // Slanted pitched roof awning over board
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.14, 0.44), m.roofRed);
  roof.position.set(0, 1.82, 0.05);
  roof.rotation.x = 0.12;
  g.add(roof);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.06, 0.12), m.woodLight);
  ridge.position.set(0, 1.9, -0.02);
  g.add(ridge);

  // 9 pinned order slips arranged in a 3x3 grid (dynamically colored by farmEngine!)
  const slipMeshes: THREE.Mesh[] = [];
  const pinMat = new THREE.MeshStandardMaterial({ color: 0xd93a32, roughness: 0.4, metalness: 0.2 });
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const idx = row * 3 + col;
      const nx = (col - 1) * 0.48;
      const ny = 1.46 - row * 0.305;
      const noteMat = new THREE.MeshStandardMaterial({ color: 0xfff8ea, roughness: 0.85, metalness: 0.0 });
      const note = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.025), noteMat);
      note.position.set(nx, ny, 0.085);
      note.rotation.z = ((idx % 3) - 1) * 0.045;
      g.add(note);
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 6), pinMat);
      pin.position.set(nx, ny + 0.09, 0.105);
      g.add(pin);
      slipMeshes.push(note);
    }
  }
  g.userData.orderSlips = slipMeshes;

  addShadowDisc(g, 1.08, 0.5, m, 0.45);
  enableShadows(g);
  return g;
}

// ---------- PREMIUM DIAMOND DECORATIONS ----------

function buildFountain(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({ color: 0xf7f5ef, roughness: 0.38, metalness: 0.06 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.16, 12, 24), marble);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.22;
  g.add(rim);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.16, 0.28, 16), marble);
  base.position.y = 0.14;
  g.add(base);

  const pool = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 20), m.water);
  pool.position.y = 0.26;
  g.add(pool);

  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.85, 14), marble);
  pillar.position.y = 0.62;
  g.add(pillar);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.22, 0.24, 16), marble);
  bowl.position.y = 1.02;
  g.add(bowl);
  const topWater = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 16), m.water);
  topWater.position.y = 1.12;
  g.add(topWater);

  const jetGroup = new THREE.Group();
  const jetMat = new THREE.MeshBasicMaterial({ color: 0xd9f7ff, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), jetMat);
    drop.position.set(Math.cos(a) * 0.24, 1.38 + (i % 2) * 0.12, Math.sin(a) * 0.24);
    jetGroup.add(drop);
  }
  const spout = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 10), jetMat);
  spout.position.y = 1.38;
  jetGroup.add(spout);
  g.add(jetGroup);
  g.userData.fountainJet = jetGroup;

  addShadowDisc(g, 1.25, 1.25, m, 0.45);
  enableShadows(g);
  return g;
}

function buildSakuraTree(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xc29880,
    map: m.textures.bark.map,
    normalMap: m.textures.bark.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: m.textures.bark.roughnessMap,
    roughness: 1.0,
    aoMap: m.textures.bark.aoMap,
    aoMapIntensity: 0.72,
  });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.22, 10), trunkMat);
  trunk.position.y = 0.61;
  trunk.rotation.z = 0.08;
  g.add(trunk);

  const foliage = new THREE.Group();
  foliage.position.y = 1.22;
  const p1 = new THREE.MeshStandardMaterial({
    color: 0xf7a4c4,
    map: m.textures.foliage.map,
    normalMap: m.textures.foliage.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: m.textures.foliage.roughnessMap,
    roughness: 1.0,
  });
  const p2 = new THREE.MeshStandardMaterial({
    color: 0xffd2e5,
    map: m.textures.foliage.map,
    normalMap: m.textures.foliage.normalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: m.textures.foliage.roughnessMap,
    roughness: 1.0,
  });
  const p3 = new THREE.MeshStandardMaterial({
    color: 0xe66e9b,
    map: m.textures.foliage.map,
    normalMap: m.textures.foliage.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: m.textures.foliage.roughnessMap,
    roughness: 1.0,
  });
  const puffs = [
    [0, 0.34, 0, 0.64, p1],
    [-0.38, 0.16, 0.22, 0.42, p3],
    [0.36, 0.22, -0.18, 0.46, p2],
    [0.06, 0.7, -0.1, 0.44, p2],
    [-0.18, 0.56, -0.22, 0.36, p1],
  ] as const;
  puffs.forEach(([x, y, z, r, mat]) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
    puff.scale.set(1.06, 0.84, 1.02);
    puff.position.set(x, y, z);
    foliage.add(puff);
  });
  g.add(foliage);
  g.userData.swayGroup = foliage;

  addShadowDisc(g, 0.88, 0.88, m, 0.48);
  enableShadows(g);
  return g;
}

function buildGazebo(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const cream = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.55 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b8c7c, roughness: 0.45, metalness: 0.12 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf7c93e, roughness: 0.28, metalness: 0.75 });

  const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.26, 0.24, 8), m.stone);
  floor.position.y = 0.12;
  g.add(floor);

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const x = Math.cos(ang) * 0.96;
    const z = Math.sin(ang) * 0.96;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 1.48, 10), cream);
    col.position.set(x, 0.96, z);
    g.add(col);
    if (i !== 2) {
      const nextAng = ((i + 1) / 8) * Math.PI * 2;
      const mx = (x + Math.cos(nextAng) * 0.96) / 2;
      const mz = (z + Math.sin(nextAng) * 0.96) / 2;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.09, 0.07), cream);
      rail.position.set(mx, 0.58, mz);
      rail.rotation.y = -(ang + Math.PI / 8);
      g.add(rail);
    }
  }

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.36, 0.96, 8), roofMat);
  roof.position.y = 2.15;
  g.add(roof);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), goldMat);
  finial.position.y = 2.68;
  g.add(finial);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), m.lanternBulb);
  bulb.position.y = 1.56;
  g.add(bulb);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: m.textures.softGlow,
      color: 0xffd066,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
  );
  glow.scale.set(1.8, 1.8, 1);
  glow.position.y = 1.56;
  glow.userData.isGlowSprite = true;
  g.add(glow);
  g.userData.lanternGlow = glow;

  addShadowDisc(g, 1.35, 1.35, m, 0.5);
  enableShadows(g);
  return g;
}

function buildGoldenRooster(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const marble = new THREE.MeshStandardMaterial({
    color: 0xf7f2e8,
    map: m.textures.plaster.map,
    normalMap: m.textures.plaster.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: m.textures.plaster.roughnessMap,
    roughness: 0.65,
    metalness: 0.04,
  });
  const gold = new THREE.MeshPhysicalMaterial({
    color: 0xffd24c,
    normalMap: m.textures.metal.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: m.textures.metal.roughnessMap,
    roughness: 0.85,
    metalness: 0.94,
    anisotropy: 0.6,
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.5,
  });
  const red = new THREE.MeshPhysicalMaterial({
    color: 0xd93834,
    roughness: 0.28,
    metalness: 0.35,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
  });

  const step1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.92), marble);
  step1.position.y = 0.11;
  g.add(step1);
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.68, 10), marble);
  ped.position.y = 0.54;
  g.add(ped);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.12, 10), gold);
  cap.position.y = 0.92;
  g.add(cap);

  // Sculpted smooth golden rooster
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), gold);
  body.scale.set(0.88, 0.92, 1.2);
  body.position.y = 1.24;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), gold);
  head.position.set(0, 1.48, 0.18);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.12, 10), gold);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 1.47, 0.34);
  g.add(beak);
  const comb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), red);
  comb.scale.set(0.55, 1.25, 1.3);
  comb.position.set(0, 1.63, 0.18);
  g.add(comb);
  for (let i = -1; i <= 1; i++) {
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), gold);
    tail.scale.set(0.45, 1.65, 0.9);
    tail.position.set(i * 0.05, 1.42, -0.26);
    tail.rotation.x = -0.6;
    g.add(tail);
  }

  addShadowDisc(g, 0.62, 0.62, m, 0.45);
  enableShadows(g);
  return g;
}

// ---------- DISPATCHER ----------

// ---------- FRUIT TREES, BERRY BUSH, JUICE PRESS, CAKE OVEN & ROAMING PETS ----------

function buildFruitTree(m: FarmMaterials, fruitHex: number, canopyHex: number): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.9, 10), m.bark);
  trunk.position.y = 0.45;
  g.add(trunk);

  const canopyMat = new THREE.MeshStandardMaterial({
    color: canopyHex,
    map: m.textures.foliage.map,
    normalMap: m.textures.foliage.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: m.textures.foliage.roughnessMap,
    roughness: 1.0,
    aoMap: m.textures.foliage.aoMap,
    aoMapIntensity: 0.6,
  });
  const canopyGroup = new THREE.Group();
  canopyGroup.position.y = 1.15;
  const puffs = [
    [0, 0.1, 0, 0.54],
    [-0.28, -0.05, 0.18, 0.36],
    [0.26, -0.04, 0.15, 0.35],
    [0.0, -0.06, -0.26, 0.37],
    [0.18, 0.28, -0.08, 0.31],
  ];
  puffs.forEach(([x, y, z, r]) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), canopyMat);
    p.position.set(x, y, z);
    canopyGroup.add(p);
  });

  // Plump ripe fruits hanging around the canopy (toggled on harvest/regrow)
  const fruitsGroup = new THREE.Group();
  const fruitMat = new THREE.MeshStandardMaterial({ color: fruitHex, roughness: 0.35, metalness: 0.05 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b7d26, roughness: 0.7 });
  const spots = [
    [0.42, 0.02, 0.28],
    [-0.4, 0.1, 0.24],
    [0.12, 0.36, 0.36],
    [-0.18, -0.14, 0.44],
    [0.32, 0.18, -0.32],
    [-0.36, -0.02, -0.24],
    [0.04, -0.16, -0.4],
  ];
  spots.forEach(([fx, fy, fz]) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), fruitMat);
    f.position.set(fx, fy, fz);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), leafMat);
    leaf.scale.set(1.5, 0.4, 0.8);
    leaf.position.set(0.03, 0.11, 0);
    f.add(leaf);
    fruitsGroup.add(f);
  });
  canopyGroup.add(fruitsGroup);
  g.add(canopyGroup);
  g.userData.sway = canopyGroup;
  g.userData.fruits = fruitsGroup;
  addShadowDisc(g, 0.88, 0.88, m, 0.42);
  enableShadows(g);
  return g;
}

export function buildAppleTree(m: FarmMaterials): THREE.Group {
  return buildFruitTree(m, 0xe63932, 0x58a642);
}

export function buildOrangeTree(m: FarmMaterials): THREE.Group {
  return buildFruitTree(m, 0xf78c1e, 0x4b993a);
}

export function buildStrawberryBush(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.6, 0.12, 12), m.soil);
  soil.position.y = 0.06;
  g.add(soil);

  const bushMat = new THREE.MeshStandardMaterial({ color: 0x4a9436, roughness: 0.82 });
  const bushGroup = new THREE.Group();
  bushGroup.position.y = 0.34;
  [
    [0, 0.08, 0, 0.38],
    [-0.24, -0.02, 0.12, 0.27],
    [0.24, -0.02, 0.1, 0.27],
    [0, -0.04, -0.22, 0.29],
  ].forEach(([x, y, z, r]) => {
    const p = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), bushMat);
    p.position.set(x, y, z);
    bushGroup.add(p);
  });

  const fruitsGroup = new THREE.Group();
  const berryMat = new THREE.MeshStandardMaterial({ color: 0xf22e62, roughness: 0.35 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x3b7d26, roughness: 0.7 });
  [
    [0.28, 0.04, 0.24],
    [-0.26, 0.06, 0.26],
    [0.05, 0.28, 0.22],
    [-0.12, -0.02, 0.38],
    [0.32, 0.02, -0.14],
    [-0.28, 0.04, -0.18],
  ].forEach(([bx, by, bz]) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), berryMat);
    b.scale.set(0.9, 1.15, 0.9);
    b.position.set(bx, by, bz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.05, 5), capMat);
    cap.position.y = 0.1;
    b.add(cap);
    fruitsGroup.add(b);
  });
  bushGroup.add(fruitsGroup);
  g.add(bushGroup);
  g.userData.sway = bushGroup;
  g.userData.fruits = fruitsGroup;
  addShadowDisc(g, 0.8, 0.8, m, 0.38);
  enableShadows(g);
  return g;
}

export function buildJuicePress(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.2, 2.05), m.stone);
  base.position.y = 0.1;
  g.add(base);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.75, 1.75), m.woodLight);
  deck.position.y = 0.56;
  g.add(deck);

  // Cute wooden posts & striped orange canopy
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf28c38, roughness: 0.6 });
  for (const sx of [-0.82, 0.82]) {
    for (const sz of [-0.72, 0.72]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 1.15, 8), m.woodDark);
      post.position.set(sx, 1.45, sz);
      g.add(post);
    }
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.22, 2.05), canopyMat);
  roof.position.y = 2.02;
  g.add(roof);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.55, 4), canopyMat);
  crown.rotation.y = Math.PI / 4;
  crown.position.y = 2.38;
  g.add(crown);

  // Press barrel + brass crank wheel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.82, 12), m.woodDark);
  barrel.position.set(-0.25, 1.32, 0);
  g.add(barrel);
  const pressRod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.65, 8), m.metal);
  pressRod.position.set(-0.25, 1.78, 0);
  g.add(pressRod);
  const orangeTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xff9a2e, roughness: 0.35 })
  );
  orangeTop.position.set(-0.25, 2.75, 0);
  g.add(orangeTop);

  // Glowing glass juice dispenser bottles
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xffc44d, roughness: 0.2, metalness: 0.1 });
  [0.36, 0.62].forEach((bx, i) => {
    const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.42, 10), i === 0 ? glassMat : m.windowGlow);
    jug.position.set(bx, 1.15, 0.28);
    g.add(jug);
  });

  addShadowDisc(g, 2.1, 2.0, m, 0.4);
  enableShadows(g);
  return g;
}

export function buildCakeOven(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.2, 2.1), m.stone);
  base.position.y = 0.1;
  g.add(base);

  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.78 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xeb6e98, roughness: 0.55 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.25, 1.7), creamMat);
  body.position.y = 0.82;
  g.add(body);

  // Rounded bakery dome roof with pink frosting trim
  const roof = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), pinkMat);
  roof.scale.set(1.02, 0.78, 0.92);
  roof.position.y = 1.4;
  g.add(roof);

  // Giant cupcake chimney topper!
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.36, 10), m.woodLight);
  cup.position.set(0.35, 2.12, 0);
  g.add(cup);
  const icing = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), creamMat);
  icing.position.set(0.35, 2.38, 0);
  g.add(icing);
  const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), m.barnRed);
  cherry.position.set(0.35, 2.64, 0);
  g.add(cherry);

  // Warm glowing oven window & arched door
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.28, 12), m.windowGlow);
  win.position.set(-0.36, 1.0, 0.86);
  g.add(win);
  const ovenArch = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 12), m.windowGlow);
  ovenArch.rotation.x = Math.PI / 2;
  ovenArch.position.set(0.4, 0.65, 0.85);
  g.add(ovenArch);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.58), pinkMat);
  awning.position.set(0, 1.42, 0.98);
  awning.rotation.x = 0.25;
  g.add(awning);

  addShadowDisc(g, 2.2, 2.0, m, 0.4);
  enableShadows(g);
  return g;
}

export function buildSugarMill(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.22, 2.15), m.stone);
  base.position.y = 0.11;
  g.add(base);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.62, 1.82), m.woodLight);
  deck.position.y = 0.52;
  g.add(deck);

  // Stone corner pillars & dark timber braces
  for (const sx of [-0.88, 0.88]) {
    for (const sz of [-0.8, 0.8]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), m.woodDark);
      post.position.set(sx, 1.38, sz);
      g.add(post);
    }
  }

  // Warm amber canopy roof
  const amberRoofMat = new THREE.MeshStandardMaterial({ color: 0xc97b32, roughness: 0.62 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 2.12), amberRoofMat);
  roof.position.y = 2.06;
  g.add(roof);
  const gable = new THREE.Mesh(new THREE.ConeGeometry(1.38, 0.68, 4), amberRoofMat);
  gable.rotation.y = Math.PI / 4;
  gable.position.y = 2.46;
  g.add(gable);

  // Rotating sugarcane crusher rollers (spinner)
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xc87d4b, roughness: 0.35, metalness: 0.55 });
  const spinner = new THREE.Group();
  spinner.position.set(-0.22, 1.48, 0);
  const rollerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 10), copperMat);
  spinner.add(rollerHub);
  for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 0.08), m.woodDark);
    spoke.position.y = 0.34;
    spoke.rotation.y = a;
    spinner.add(spoke);
  }
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 7, 14), copperMat);
  wheelRim.rotation.x = Math.PI / 2;
  wheelRim.position.y = 0.34;
  spinner.add(wheelRim);
  g.add(spinner);
  g.userData.spinner = spinner;

  // Boiling syrup copper vat + glowing amber syrup pool
  const vat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.58, 12), copperMat);
  vat.position.set(0.48, 1.12, 0.18);
  g.add(vat);
  const syrupPool = new THREE.Mesh(
    new THREE.CircleGeometry(0.36, 12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.2, emissive: 0x7a3b00, emissiveIntensity: 0.25 })
  );
  syrupPool.rotation.x = -Math.PI / 2;
  syrupPool.position.set(0.48, 1.42, 0.18);
  g.add(syrupPool);

  // Stacked copper chimney for sweet steam puffs
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.9, 10), m.metalDark);
  chimney.position.set(0.65, 2.46, -0.52);
  g.add(chimney);
  const chimneyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10), copperMat);
  chimneyCap.position.set(0.65, 2.92, -0.52);
  g.add(chimneyCap);
  g.userData.smokeOrigin = new THREE.Vector3(0.65, 3.05, -0.52);

  // Bundled sugarcane prop leaning against the front-left corner
  const caneMat = new THREE.MeshStandardMaterial({ color: 0x86c949, roughness: 0.68 });
  [-0.08, 0, 0.08].forEach((ox, idx) => {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.85 + (idx % 2) * 0.12, 6), caneMat);
    stalk.position.set(-0.78 + ox, 0.62, 0.98);
    stalk.rotation.z = -0.18 + idx * 0.08;
    stalk.rotation.x = -0.15;
    g.add(stalk);
  });

  // Glowing furnace door on the front base
  addFramedWindow(g, 0.42, 0.54, 0.92, 0.42, 0.34, m, { rotY: 0 });

  addShadowDisc(g, 2.2, 2.1, m, 0.42);
  enableShadows(g);
  return g;
}

export function buildLoom(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.2, 2.08), m.stone);
  base.position.y = 0.1;
  g.add(base);

  const creamWall = new THREE.MeshStandardMaterial({ color: 0xf9f0ff, roughness: 0.8 });
  const plumRoof = new THREE.MeshStandardMaterial({ color: 0x8e5ea8, roughness: 0.58 });
  const lavenderTrim = new THREE.MeshStandardMaterial({ color: 0xc9a8e6, roughness: 0.65 });

  // Cozy open-front sewing studio body
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.35, 0.82), creamWall);
  backWall.position.set(0, 0.86, -0.45);
  g.add(backWall);

  // Wooden front deck floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.12, 1.05), m.woodLight);
  floor.position.set(0, 0.25, 0.42);
  g.add(floor);

  // Corner posts supporting awning
  for (const sx of [-0.88, 0.88]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.065, 1.3, 8), m.woodDark);
    post.position.set(sx, 0.95, 0.82);
    g.add(post);
  }

  // Pitched plum gable roof
  const roofL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 2.1), plumRoof);
  roofL.position.set(-0.52, 1.88, 0.02);
  roofL.rotation.z = 0.46;
  g.add(roofL);
  const roofR = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 2.1), plumRoof);
  roofR.position.set(0.52, 1.88, 0.02);
  roofR.rotation.z = -0.46;
  g.add(roofR);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 2.14), lavenderTrim);
  ridge.position.set(0, 2.18, 0.02);
  g.add(ridge);

  // Wooden loom frame & woven colorful cloth inside the studio porch
  const loomFrame = new THREE.Group();
  loomFrame.position.set(-0.18, 0.31, 0.36);
  for (const sx of [-0.46, 0.46]) {
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.98, 0.09), m.woodDark);
    upright.position.set(sx, 0.49, 0);
    loomFrame.add(upright);
  }
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.09, 0.09), m.woodDark);
  topBar.position.set(0, 0.95, 0);
  loomFrame.add(topBar);
  const cloth = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.56, 0.05),
    new THREE.MeshStandardMaterial({ color: 0xe85d75, roughness: 0.85 })
  );
  cloth.position.set(0, 0.52, 0.02);
  loomFrame.add(cloth);
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.14, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.82 })
  );
  stripe.position.set(0, 0.62, 0.02);
  loomFrame.add(stripe);
  g.add(loomFrame);

  // Spinning yarn reel mounted on the side roof eaves (spinner)
  const spinner = new THREE.Group();
  spinner.position.set(0.58, 1.0, 0.36);
  const spoolRod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.52, 8), m.woodDark);
  spinner.add(spoolRod);
  const spoolFlangeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 12), m.woodLight);
  spoolFlangeTop.position.y = 0.22;
  spinner.add(spoolFlangeTop);
  const spoolYarn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.36, 12),
    new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.88 })
  );
  spinner.add(spoolYarn);
  g.add(spinner);
  g.userData.spinner = spinner;

  // Cozy basket of wool balls in front-right corner
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.22, 9), m.woodDark);
  basket.position.set(0.68, 0.42, 0.78);
  g.add(basket);
  [
    { x: 0.62, y: 0.56, z: 0.76, col: 0xf8fafc },
    { x: 0.75, y: 0.55, z: 0.82, col: 0xf472b6 },
    { x: 0.68, y: 0.62, z: 0.8, col: 0x60a5fa },
  ].forEach((ball) => {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 8, 7),
      new THREE.MeshStandardMaterial({ color: ball.col, roughness: 0.9 })
    );
    mesh.position.set(ball.x, ball.y, ball.z);
    g.add(mesh);
  });

  // Warm window on back wall visible through porch
  addFramedWindow(g, 0, 1.06, -0.02, 0.56, 0.4, m, { rotY: 0 });

  // Cute giant wool-ball rooftop finial
  const roofBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.85 })
  );
  roofBall.position.set(0, 2.42, 0.1);
  g.add(roofBall);

  addShadowDisc(g, 2.15, 2.0, m, 0.4);
  enableShadows(g);
  return g;
}

export function buildBbqGrill(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.2, 2.05), m.stone);
  base.position.y = 0.1;
  g.add(base);

  // Red-brick patio counter & side chimney
  const brickMat = new THREE.MeshStandardMaterial({ color: 0xb8523d, roughness: 0.86 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.68, 0.88), brickMat);
  counter.position.set(0, 0.54, -0.25);
  g.add(counter);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.1, 0.96), m.stone);
  counterTop.position.set(0, 0.92, -0.25);
  g.add(counterTop);

  // Dark cast-iron BBQ pit with glowing orange embers
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.48, metalness: 0.55 });
  const pit = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.42, 0.46, 12), ironMat);
  pit.position.set(-0.22, 1.15, -0.18);
  g.add(pit);
  const embers = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 12),
    new THREE.MeshStandardMaterial({ color: 0xff6b2b, emissive: 0xff4500, emissiveIntensity: 0.85, roughness: 0.6 })
  );
  embers.rotation.x = -Math.PI / 2;
  embers.position.set(-0.22, 1.39, -0.18);
  g.add(embers);
  // Metal grill grate bars
  for (let i = -3; i <= 3; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.025, 0.03), m.metal);
    bar.position.set(-0.22, 1.42, -0.18 + i * 0.1);
    g.add(bar);
  }
  // Golden corn cobs & bacon strips sizzling on the grill
  const cornMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, roughness: 0.55 });
  [-0.36, -0.1].forEach((ox) => {
    const cob = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.34, 8), cornMat);
    cob.rotation.z = Math.PI / 2;
    cob.position.set(ox, 1.47, -0.28);
    g.add(cob);
  });
  const baconStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.03, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xd94848, roughness: 0.6 })
  );
  baconStrip.position.set(-0.2, 1.45, -0.02);
  baconStrip.rotation.y = 0.25;
  g.add(baconStrip);

  // Open dome lid tilted behind the pit
  const lid = new THREE.Mesh(
    new THREE.SphereGeometry(0.54, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    ironMat
  );
  lid.position.set(-0.22, 1.44, -0.58);
  lid.rotation.x = -1.1;
  g.add(lid);

  // Side brick chimney emitting savory grill smoke
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.65, 0.46), brickMat);
  chimney.position.set(0.68, 1.38, -0.46);
  g.add(chimney);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.58), m.stone);
  cap.position.set(0.68, 2.24, -0.46);
  g.add(cap);
  g.userData.smokeOrigin = new THREE.Vector3(0.68, 2.4, -0.46);

  // Striped red/cream patio awning over the grill
  const redAwning = new THREE.MeshStandardMaterial({ color: 0xc94036, roughness: 0.6 });
  for (const sx of [-0.9, 0.9]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 1.75, 8), m.woodDark);
    post.position.set(sx, 1.05, 0.55);
    g.add(post);
  }
  const awning = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.14, 1.2), redAwning);
  awning.position.set(0, 2.02, 0.18);
  awning.rotation.x = 0.18;
  g.add(awning);

  // Front prep crate & hanging lantern
  addBarrel(g, -0.78, 0.2, 0.52, m, 0.78);
  addHangingLantern(g, 0.88, 1.72, 0.68, m);

  addShadowDisc(g, 2.2, 2.0, m, 0.42);
  enableShadows(g);
  return g;
}

function addPetBlinkEye(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  irisColor: number,
  lidColor: number,
  eyelidsOut: THREE.Mesh[],
  withPupil = false
) {
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0x1a130e, roughness: 0.1 });
  const irisMat = new THREE.MeshStandardMaterial({ color: irisColor, roughness: 0.14 });
  const catchMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lidMat = new THREE.MeshStandardMaterial({ color: lidColor, roughness: 0.8 });

  const eye = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 10), withPupil ? irisMat : scleraMat);
  eye.position.set(x, y, z);
  parent.add(eye);

  if (withPupil) {
    const pupil = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 0.62, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x101014, roughness: 0.08 })
    );
    pupil.scale.set(0.58, 1.0, 0.55);
    pupil.position.set(x, y, z + radius * 0.55);
    parent.add(pupil);
  }

  // Primary & secondary glossy sparkle catchlights for lifelike eyes
  const spark1 = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.3, 8, 6), catchMat);
  spark1.position.set(x + (x >= 0 ? -0.008 : 0.008), y + radius * 0.34, z + radius * 0.82);
  parent.add(spark1);
  const spark2 = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.14, 6, 5), catchMat);
  spark2.position.set(x + (x >= 0 ? 0.01 : -0.01), y - radius * 0.24, z + radius * 0.86);
  parent.add(spark2);

  // Articulated upper eyelid for natural blinking & sleeping
  const lid = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.15, 10, 8), lidMat);
  lid.position.set(x, y + radius * 0.1, z + radius * 0.12);
  lid.scale.set(1.06, 0.04, 1.08);
  parent.add(lid);
  eyelidsOut.push(lid);
}

function addCatWhiskers(parent: THREE.Group, zFront: number, yBase: number, spreadX: number, whiskerMat: THREE.Material) {
  for (const sx of [-1, 1]) {
    [-0.18, 0, 0.18].forEach((pitch, idx) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.16, 4), whiskerMat);
      w.position.set(sx * (spreadX + 0.06), yBase + (idx - 1) * 0.018, zFront);
      w.rotation.z = Math.PI / 2 + sx * pitch;
      w.rotation.y = sx * -0.18;
      parent.add(w);
    });
  }
}

export function buildPetDog(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0xdfa144, roughness: 0.82 });
  const darkFurMat = new THREE.MeshStandardMaterial({ color: 0xb97926, roughness: 0.86 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff0cc, roughness: 0.84 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x241913, roughness: 0.24, metalness: 0.08 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xf47a8e, roughness: 0.32 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.45 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xf7cf45, metalness: 0.72, roughness: 0.22 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x3a2a21, roughness: 0.88 });

  const bodyGroup = new THREE.Group();

  // Deep golden chest + sculpted torso + rounded hindquarters
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.32, 10, 16), furMat);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(1.02, 1.0, 0.96);
  torso.position.set(0, 0.31, -0.02);
  bodyGroup.add(torso);

  const chestRuff = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), creamMat);
  chestRuff.scale.set(0.95, 1.04, 0.88);
  chestRuff.position.set(0, 0.33, 0.17);
  bodyGroup.add(chestRuff);

  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.24, 8, 10), creamMat);
  belly.rotation.x = Math.PI / 2;
  belly.scale.set(0.95, 0.55, 1.0);
  belly.position.set(0, 0.21, 0.02);
  bodyGroup.add(belly);

  const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10), furMat);
  haunch.scale.set(1.04, 0.98, 0.92);
  haunch.position.set(0, 0.30, -0.2);
  bodyGroup.add(haunch);

  // Articulated legs with upper thigh/shoulder, feathered lower leg & sculpted paw ([FL, FR, BL, BR])
  const legs: THREE.Group[] = [];
  ([
    [-0.105, 0.17, true],
    [0.105, 0.17, true],
    [-0.11, -0.19, false],
    [0.11, -0.19, false],
  ] as Array<[number, number, boolean]>).forEach(([lx, lz, isFront]) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.24, lz);
    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFront ? 0.055 : 0.064, 0.08, 6, 10),
      furMat
    );
    upper.position.set(0, -0.04, isFront ? 0 : -0.01);
    legPivot.add(upper);
    const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.09, 6, 10), creamMat);
    lower.position.set(0, -0.12, 0.005);
    legPivot.add(lower);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.054, 10, 8), creamMat);
    paw.scale.set(0.98, 0.58, 1.24);
    paw.position.set(0, -0.20, 0.032);
    legPivot.add(paw);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), padMat);
    pad.scale.set(1.1, 0.35, 1.2);
    pad.position.set(0, -0.228, 0.03);
    legPivot.add(pad);
    bodyGroup.add(legPivot);
    legs.push(legPivot);
  });

  // Red leather collar + brass ring & bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.03, 10, 18), collarMat);
  collar.rotation.x = Math.PI / 2 - 0.16;
  collar.position.set(0, 0.40, 0.20);
  bodyGroup.add(collar);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), bellMat);
  bell.position.set(0, 0.33, 0.35);
  bodyGroup.add(bell);

  // Expressive sculpted head pivot with snout, panting tongue, blinking eyes & feathered ears
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.43, 0.21);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 14), furMat);
  cranium.scale.set(1.04, 0.96, 1.04);
  cranium.position.set(0, 0.12, 0.06);
  headPivot.add(cranium);

  // Fluffy golden cheek puffs
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), creamMat);
    cheek.scale.set(1.05, 0.85, 0.9);
    cheek.position.set(sx * 0.115, 0.06, 0.14);
    headPivot.add(cheek);
  }

  // Tapered muzzle + smile lip + wet black nose
  const muzzle = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.09, 8, 12), creamMat);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.scale.set(1.18, 0.92, 0.86);
  muzzle.position.set(0, 0.055, 0.25);
  headPivot.add(muzzle);

  const lowerJaw = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), creamMat);
  lowerJaw.scale.set(1.1, 0.45, 1.25);
  lowerJaw.position.set(0, 0.008, 0.245);
  headPivot.add(lowerJaw);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), noseMat);
  nose.scale.set(1.22, 0.88, 0.92);
  nose.position.set(0, 0.088, 0.342);
  headPivot.add(nose);

  // Happy panting pink tongue (animated in animalPhysics!)
  const tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.055, 6, 8), tongueMat);
  tongue.scale.set(1.15, 1.0, 0.42);
  tongue.position.set(0, -0.002, 0.298);
  tongue.rotation.x = 0.58;
  headPivot.add(tongue);

  // Glossy eyes with catchlights + blinking eyelids + friendly brows
  const eyelids: THREE.Mesh[] = [];
  const ears: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    addPetBlinkEye(headPivot, sx * 0.088, 0.155, 0.235, 0.036, 0x3b2412, 0xdfa144, eyelids, false);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.03, 4, 6), darkFurMat);
    brow.rotation.z = Math.PI / 2 + sx * -0.18;
    brow.position.set(sx * 0.088, 0.21, 0.22);
    headPivot.add(brow);

    // Feathered drooping Golden Retriever ears
    const earPivot = new THREE.Group();
    earPivot.position.set(sx * 0.175, 0.18, 0.04);
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.14, 8, 10), darkFurMat);
    ear.scale.set(0.58, 1.0, 1.15);
    ear.position.set(sx * 0.032, -0.085, 0.01);
    ear.rotation.z = sx * -0.22;
    earPivot.add(ear);
    const earTip = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), furMat);
    earTip.scale.set(0.65, 1.1, 1.05);
    earTip.position.set(sx * 0.045, -0.155, 0.015);
    earPivot.add(earTip);
    headPivot.add(earPivot);
    ears.push(earPivot);
  }
  bodyGroup.add(headPivot);

  // Feathered sweeping Golden Retriever tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.35, -0.29);
  const tailCore = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.24, 8, 10), furMat);
  tailCore.position.set(0, 0.13, -0.08);
  tailCore.rotation.x = -0.58;
  tailPivot.add(tailCore);
  const tailPlume = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), creamMat);
  tailPlume.scale.set(0.65, 1.65, 0.92);
  tailPlume.position.set(0, 0.15, -0.14);
  tailPlume.rotation.x = -0.58;
  tailPivot.add(tailPlume);
  bodyGroup.add(tailPivot);

  g.add(bodyGroup);
  g.userData.petBody = bodyGroup;
  g.userData.petTail = tailPivot;
  g.userData.animalRig = {
    bodyGroup,
    headPivot,
    ears,
    legs,
    tailPivot,
    eyelids,
    tongue,
    chest: chestRuff,
    baseHeadRotX: 0,
    baseTailRotX: 0,
  } satisfies AnimalRig;
  addShadowDisc(g, 0.52, 0.66, m, 0.38);
  enableShadows(g);
  return g;
}

export function buildPetShiba(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  // Iconic Shiba Inu red-sesame & crisp cream Urajiro markings
  const redMat = new THREE.MeshStandardMaterial({ color: 0xd0712c, roughness: 0.80 });
  const deepRedMat = new THREE.MeshStandardMaterial({ color: 0xa8521b, roughness: 0.84 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.84 });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xf1b5b2, roughness: 0.72 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x1d1714, roughness: 0.22, metalness: 0.08 });
  const tongueMat = new THREE.MeshStandardMaterial({ color: 0xf47a8e, roughness: 0.32 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x1f6e8c, roughness: 0.45 });
  const tagMat = new THREE.MeshStandardMaterial({ color: 0xf7cf45, metalness: 0.78, roughness: 0.2 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x3b2c23, roughness: 0.88 });

  const bodyGroup = new THREE.Group();

  // Compact athletic Shiba body with plush chest ruff & Urajiro belly
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.158, 0.28, 10, 16), redMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.30, -0.02);
  bodyGroup.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), creamMat);
  chest.scale.set(0.96, 1.05, 0.90);
  chest.position.set(0, 0.32, 0.16);
  bodyGroup.add(chest);

  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 8, 10), creamMat);
  belly.rotation.x = Math.PI / 2;
  belly.scale.set(0.95, 0.56, 1.0);
  belly.position.set(0, 0.205, 0.01);
  bodyGroup.add(belly);

  const backCoat = new THREE.Mesh(new THREE.SphereGeometry(0.152, 12, 10), deepRedMat);
  backCoat.scale.set(0.95, 0.58, 1.38);
  backCoat.position.set(0, 0.39, -0.06);
  bodyGroup.add(backCoat);

  // Articulated sturdy Shiba legs with crisp white socks ([FL, FR, BL, BR])
  const legs: THREE.Group[] = [];
  ([
    [-0.10, 0.155, true],
    [0.10, 0.155, true],
    [-0.102, -0.175, false],
    [0.102, -0.175, false],
  ] as Array<[number, number, boolean]>).forEach(([lx, lz, isFront]) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.23, lz);
    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFront ? 0.05 : 0.06, 0.08, 6, 10),
      redMat
    );
    upper.position.set(0, -0.04, 0);
    legPivot.add(upper);
    const sock = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.085, 6, 10), creamMat);
    sock.position.set(0, -0.12, 0.005);
    legPivot.add(sock);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), creamMat);
    paw.scale.set(0.96, 0.58, 1.18);
    paw.position.set(0, -0.195, 0.028);
    legPivot.add(paw);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), padMat);
    pad.scale.set(1.1, 0.35, 1.2);
    pad.position.set(0, -0.218, 0.026);
    legPivot.add(pad);
    bodyGroup.add(legPivot);
    legs.push(legPivot);
  });

  // Japanese indigo-teal collar + golden coin charm
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.028, 10, 18), collarMat);
  collar.rotation.x = Math.PI / 2 - 0.14;
  collar.position.set(0, 0.39, 0.185);
  bodyGroup.add(collar);
  const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.016, 12), tagMat);
  tag.rotation.x = Math.PI / 2;
  tag.position.set(0, 0.32, 0.335);
  bodyGroup.add(tag);

  // Round fox-like Shiba head with puffy cream cheeks & "maro" eyebrow dots!
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.42, 0.19);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.205, 18, 14), redMat);
  cranium.scale.set(1.12, 0.96, 0.98);
  cranium.position.set(0, 0.12, 0.05);
  headPivot.add(cranium);

  // Iconic wide Shiba cream cheek puffs
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), creamMat);
    cheek.scale.set(1.16, 0.85, 0.82);
    cheek.position.set(sx * 0.115, 0.075, 0.13);
    headPivot.add(cheek);
  }

  // Tapered cream Shiba muzzle + nose + smiling panting tongue
  const muzzle = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.17, 12), creamMat);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.scale.set(1.12, 1.0, 0.86);
  muzzle.position.set(0, 0.07, 0.25);
  headPivot.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), noseMat);
  nose.scale.set(1.22, 0.9, 0.95);
  nose.position.set(0, 0.088, 0.332);
  headPivot.add(nose);

  const tongue = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.045, 6, 8), tongueMat);
  tongue.scale.set(1.15, 1.0, 0.42);
  tongue.position.set(0, 0.015, 0.285);
  tongue.rotation.x = 0.55;
  headPivot.add(tongue);

  // Cream "maro" eyebrow dots + glossy eyes + blinking lids + erect triangular ears
  const eyelids: THREE.Mesh[] = [];
  const ears: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    addPetBlinkEye(headPivot, sx * 0.088, 0.145, 0.215, 0.032, 0x2a1a10, 0xd0712c, eyelids, false);

    const maro = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), creamMat);
    maro.scale.set(1.25, 0.72, 0.45);
    maro.position.set(sx * 0.078, 0.20, 0.202);
    maro.rotation.z = sx * 0.25;
    headPivot.add(maro);

    const earPivot = new THREE.Group();
    earPivot.position.set(sx * 0.135, 0.255, 0.03);
    const earOuter = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.165, 10), redMat);
    earOuter.scale.set(1.0, 1.0, 0.55);
    earOuter.position.set(sx * 0.02, 0.06, 0);
    earOuter.rotation.z = sx * -0.22;
    earOuter.rotation.x = 0.14;
    earPivot.add(earOuter);
    const earInner = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.11, 8), innerEarMat);
    earInner.scale.set(1.0, 1.0, 0.38);
    earInner.position.set(sx * 0.022, 0.055, 0.028);
    earInner.rotation.z = sx * -0.22;
    earInner.rotation.x = 0.14;
    earPivot.add(earInner);
    headPivot.add(earPivot);
    ears.push(earPivot);
  }
  bodyGroup.add(headPivot);

  // Signature fluffy curled Shiba donut tail!
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.36, -0.25);
  const curlRing = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.048, 10, 16, Math.PI * 1.58), redMat);
  curlRing.rotation.y = Math.PI / 2;
  curlRing.rotation.x = -0.35;
  curlRing.position.set(0, 0.11, -0.02);
  tailPivot.add(curlRing);
  const curlTip = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), creamMat);
  curlTip.position.set(0, 0.17, 0.055);
  tailPivot.add(curlTip);
  bodyGroup.add(tailPivot);

  g.add(bodyGroup);
  g.userData.petBody = bodyGroup;
  g.userData.petTail = tailPivot;
  g.userData.animalRig = {
    bodyGroup,
    headPivot,
    ears,
    legs,
    tailPivot,
    eyelids,
    tongue,
    chest,
    baseHeadRotX: 0,
    baseTailRotX: 0,
  } satisfies AnimalRig;
  addShadowDisc(g, 0.48, 0.60, m, 0.38);
  enableShadows(g);
  return g;
}

export function buildPetCat(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0xf09146, roughness: 0.80 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xc26124, roughness: 0.84 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff5e6, roughness: 0.82 });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xf5b0bc, roughness: 0.72 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xf2859a, roughness: 0.35 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x2ba89a, roughness: 0.45 });
  const bellMat = new THREE.MeshStandardMaterial({ color: 0xf7cf45, metalness: 0.72, roughness: 0.22 });
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.5 });

  const bodyGroup = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.142, 0.26, 10, 16), furMat);
  torso.rotation.x = Math.PI / 2;
  torso.position.set(0, 0.255, -0.01);
  bodyGroup.add(torso);

  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), creamMat);
  chest.scale.set(0.95, 1.0, 0.88);
  chest.position.set(0, 0.265, 0.14);
  bodyGroup.add(chest);

  // Cute tabby dorsal stripes
  [-0.08, 0.01, 0.10].forEach((sz) => {
    const st = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.016, 6, 12, Math.PI * 0.9), stripeMat);
    st.position.set(0, 0.27, sz);
    st.rotation.z = Math.PI * 0.05;
    bodyGroup.add(st);
  });

  // Articulated paws with dainty white mittens ([FL, FR, BL, BR])
  const legs: THREE.Group[] = [];
  ([
    [-0.082, 0.14],
    [0.082, 0.14],
    [-0.086, -0.14],
    [0.086, -0.14],
  ] as Array<[number, number]>).forEach(([lx, lz]) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.185, lz);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.09, 6, 10), furMat);
    leg.position.set(0, -0.06, 0);
    legPivot.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), creamMat);
    paw.scale.set(0.95, 0.62, 1.2);
    paw.position.set(0, -0.155, 0.02);
    legPivot.add(paw);
    bodyGroup.add(legPivot);
    legs.push(legPivot);
  });

  // Teal collar + tiny bell
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 8, 16), collarMat);
  collar.rotation.x = Math.PI / 2 - 0.14;
  collar.position.set(0, 0.34, 0.16);
  bodyGroup.add(collar);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), bellMat);
  bell.position.set(0, 0.29, 0.275);
  bodyGroup.add(bell);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.36, 0.18);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 14), furMat);
  head.scale.set(1.06, 0.96, 0.98);
  head.position.set(0, 0.095, 0.06);
  headPivot.add(head);

  const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), creamMat);
  cheek.scale.set(1.24, 0.72, 0.85);
  cheek.position.set(0, 0.045, 0.185);
  headPivot.add(cheek);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), noseMat);
  nose.scale.set(1.2, 0.9, 0.8);
  nose.position.set(0, 0.078, 0.262);
  headPivot.add(nose);

  // Whiskers!
  addCatWhiskers(headPivot, 0.225, 0.055, 0.09, whiskerMat);

  const eyelids: THREE.Mesh[] = [];
  const ears: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    addPetBlinkEye(headPivot, sx * 0.072, 0.125, 0.215, 0.034, 0x6abf59, 0xf09146, eyelids, true);

    const earPivot = new THREE.Group();
    earPivot.position.set(sx * 0.115, 0.218, 0.045);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.15, 10), furMat);
    ear.scale.set(1.0, 1.0, 0.56);
    ear.position.set(sx * 0.015, 0.05, 0);
    ear.rotation.z = sx * -0.18;
    earPivot.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.095, 8), innerEarMat);
    inner.scale.set(1.0, 1.0, 0.35);
    inner.position.set(sx * 0.015, 0.045, 0.022);
    inner.rotation.z = sx * -0.18;
    earPivot.add(inner);
    headPivot.add(earPivot);
    ears.push(earPivot);
  }
  bodyGroup.add(headPivot);

  // Graceful striped feline tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.30, -0.22);
  const tailBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.20, 6, 10), furMat);
  tailBase.position.set(0, 0.11, -0.04);
  tailBase.rotation.x = -0.3;
  tailPivot.add(tailBase);
  const tailTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.12, 6, 10), stripeMat);
  tailTip.position.set(0, 0.24, -0.04);
  tailTip.rotation.x = 0.28;
  tailPivot.add(tailTip);
  bodyGroup.add(tailPivot);

  g.add(bodyGroup);
  g.userData.petBody = bodyGroup;
  g.userData.petTail = tailPivot;
  g.userData.animalRig = {
    bodyGroup,
    headPivot,
    ears,
    legs,
    tailPivot,
    eyelids,
    chest,
    baseHeadRotX: 0,
    baseTailRotX: 0,
  } satisfies AnimalRig;
  addShadowDisc(g, 0.42, 0.56, m, 0.34);
  enableShadows(g);
  return g;
}

export function buildPetPersian(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  // Luxurious fluffy white & champagne-cream Persian cat with sapphire eyes
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfdfbf7, roughness: 0.90 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf1e6d5, roughness: 0.92 });
  const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xf5bdc8, roughness: 0.72 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0xf290a8, roughness: 0.36 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xe67da0, roughness: 0.48 });
  const pearlMat = new THREE.MeshStandardMaterial({ color: 0xf8f6ff, metalness: 0.38, roughness: 0.14 });
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xfaf6f0, roughness: 0.5 });

  const bodyGroup = new THREE.Group();

  // Extra-plush cloud-like double-coat body
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.172, 0.24, 12, 16), whiteMat);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(1.08, 1.0, 0.98);
  torso.position.set(0, 0.26, -0.02);
  bodyGroup.add(torso);

  // Fluffy lower skirt fluff framing legs
  const fluffRear = new THREE.Mesh(new THREE.SphereGeometry(0.178, 14, 12), creamMat);
  fluffRear.scale.set(1.12, 0.92, 0.98);
  fluffRear.position.set(0, 0.25, -0.15);
  bodyGroup.add(fluffRear);

  // Signature Persian regal neck mane / ruff!
  const mane = new THREE.Mesh(new THREE.SphereGeometry(0.195, 16, 12), whiteMat);
  mane.scale.set(1.16, 0.98, 0.90);
  mane.position.set(0, 0.32, 0.15);
  bodyGroup.add(mane);

  // Soft short fluffy paws ([FL, FR, BL, BR])
  const legs: THREE.Group[] = [];
  ([
    [-0.095, 0.13],
    [0.095, 0.13],
    [-0.098, -0.14],
    [0.098, -0.14],
  ] as Array<[number, number]>).forEach(([lx, lz]) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, 0.18, lz);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.08, 8, 10), whiteMat);
    leg.position.set(0, -0.06, 0);
    legPivot.add(leg);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), creamMat);
    paw.scale.set(1.04, 0.62, 1.18);
    paw.position.set(0, -0.145, 0.02);
    legPivot.add(paw);
    bodyGroup.add(legPivot);
    legs.push(legPivot);
  });

  // Rose-pink velvet collar + pearl charm
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 8, 16), collarMat);
  collar.rotation.x = Math.PI / 2 - 0.12;
  collar.position.set(0, 0.36, 0.16);
  bodyGroup.add(collar);
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), pearlMat);
  pearl.position.set(0, 0.30, 0.295);
  bodyGroup.add(pearl);

  // Wide adorable flat-faced Persian head with fluffy cheeks & big sapphire eyes
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.37, 0.175);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.20, 18, 14), whiteMat);
  head.scale.set(1.16, 0.94, 0.90);
  head.position.set(0, 0.10, 0.055);
  headPivot.add(head);

  // Extra fluffy side cheek clouds
  for (const sx of [-1, 1]) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.108, 12, 10), whiteMat);
    puff.scale.set(1.12, 0.85, 0.84);
    puff.position.set(sx * 0.13, 0.06, 0.13);
    headPivot.add(puff);
  }

  // Soft flat cream muzzle & tiny pink button nose
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), creamMat);
  muzzle.scale.set(1.32, 0.72, 0.56);
  muzzle.position.set(0, 0.058, 0.205);
  headPivot.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), noseMat);
  nose.scale.set(1.25, 0.88, 0.78);
  nose.position.set(0, 0.075, 0.252);
  headPivot.add(nose);

  addCatWhiskers(headPivot, 0.215, 0.055, 0.10, whiskerMat);

  const eyelids: THREE.Mesh[] = [];
  const ears: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    addPetBlinkEye(headPivot, sx * 0.084, 0.125, 0.21, 0.042, 0x3b86e0, 0xfdfbf7, eyelids, true);

    // Small rounded tufted Persian ears set slightly low in the fur
    const earPivot = new THREE.Group();
    earPivot.position.set(sx * 0.155, 0.205, 0.04);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.115, 10), creamMat);
    ear.scale.set(1.0, 0.95, 0.62);
    ear.position.set(sx * 0.015, 0.036, 0);
    ear.rotation.z = sx * -0.45;
    earPivot.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.072, 8), innerEarMat);
    inner.scale.set(1.0, 0.9, 0.35);
    inner.position.set(sx * 0.016, 0.034, 0.02);
    inner.rotation.z = sx * -0.45;
    earPivot.add(inner);
    headPivot.add(earPivot);
    ears.push(earPivot);
  }
  bodyGroup.add(headPivot);

  // Luxurious fluffy bottle-brush plume tail!
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.30, -0.24);
  const plume1 = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), whiteMat);
  plume1.scale.set(0.95, 1.45, 0.95);
  plume1.position.set(0, 0.11, -0.05);
  plume1.rotation.x = -0.35;
  tailPivot.add(plume1);
  const plume2 = new THREE.Mesh(new THREE.SphereGeometry(0.098, 12, 10), creamMat);
  plume2.scale.set(1.02, 1.38, 1.02);
  plume2.position.set(0, 0.22, -0.09);
  plume2.rotation.x = -0.18;
  tailPivot.add(plume2);
  const plumeTip = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), whiteMat);
  plumeTip.position.set(0, 0.32, -0.075);
  tailPivot.add(plumeTip);
  bodyGroup.add(tailPivot);

  g.add(bodyGroup);
  g.userData.petBody = bodyGroup;
  g.userData.petTail = tailPivot;
  g.userData.animalRig = {
    bodyGroup,
    headPivot,
    ears,
    legs,
    tailPivot,
    eyelids,
    chest: mane,
    baseHeadRotX: 0,
    baseTailRotX: 0,
  } satisfies AnimalRig;
  addShadowDisc(g, 0.48, 0.62, m, 0.36);
  enableShadows(g);
  return g;
}

function buildNeonSign(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-0.92, 0.92]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 1.55, 8), m.metalDark);
    post.position.set(sx, 0.77, 0);
    g.add(post);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.12, 8), m.stone);
    base.position.set(sx, 0.06, 0);
    g.add(base);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.78, 0.16), m.metalDark);
  board.position.set(0, 1.38, 0);
  g.add(board);
  const face = new THREE.Mesh(
    new THREE.BoxGeometry(1.94, 0.58, 0.08),
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xffb703,
      emissiveIntensity: 0.75,
      roughness: 0.28,
    })
  );
  face.position.set(0, 1.38, 0.06);
  g.add(face);
  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(2.04, 0.66, 0.06),
    new THREE.MeshStandardMaterial({
      color: 0xff5e78,
      emissive: 0xff3b5c,
      emissiveIntensity: 0.6,
      roughness: 0.3,
    })
  );
  rim.position.set(0, 1.38, 0.04);
  g.add(rim);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: m.textures.softGlow,
      color: 0xffd166,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    })
  );
  glow.scale.set(2.4, 1.4, 1);
  glow.position.set(0, 1.38, 0.12);
  glow.userData.isGlowSprite = true;
  g.add(glow);
  g.userData.lanternGlow = glow;
  addShadowDisc(g, 1.1, 0.45, m, 0.42);
  enableShadows(g);
  return g;
}

function buildXmasTree(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.2, 10), m.stone);
  base.position.y = 0.1;
  g.add(base);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.6, 8), m.bark);
  trunk.position.y = 0.45;
  g.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x2a7542,
    map: m.textures.foliage.map,
    normalMap: m.textures.foliage.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: m.textures.foliage.roughnessMap,
    roughness: 1.0,
    aoMap: m.textures.foliage.aoMap,
    aoMapIntensity: 0.65,
  });
  const tiers = [
    { y: 1.05, r: 1.05, h: 1.0 },
    { y: 1.72, r: 0.82, h: 0.88 },
    { y: 2.3, r: 0.58, h: 0.78 },
    { y: 2.78, r: 0.34, h: 0.62 },
  ];
  tiers.forEach((t) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 8), leafMat);
    cone.position.y = t.y;
    g.add(cone);
  });
  const orbColors = [0xff4d4f, 0xffd166, 0x4cc9f0, 0xf72585];
  tiers.slice(0, 3).forEach((t, ti) => {
    const n = 6 - ti;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + ti * 0.5;
      const orbMat = new THREE.MeshStandardMaterial({
        color: orbColors[(i + ti) % orbColors.length],
        emissive: orbColors[(i + ti) % orbColors.length],
        emissiveIntensity: 0.45,
        roughness: 0.25,
      });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), orbMat);
      orb.position.set(Math.cos(ang) * (t.r * 0.72), t.y - 0.16, Math.sin(ang) * (t.r * 0.72));
      g.add(orb);
    }
  });
  const star = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshStandardMaterial({
      color: 0xffe066,
      emissive: 0xffc300,
      emissiveIntensity: 0.85,
      roughness: 0.2,
    })
  );
  star.position.y = 3.22;
  g.add(star);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: m.textures.softGlow,
      color: 0xffe066,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    })
  );
  glow.scale.set(1.6, 1.6, 1);
  glow.position.y = 3.22;
  glow.userData.isGlowSprite = true;
  g.add(glow);
  g.userData.lanternGlow = glow;
  addShadowDisc(g, 1.15, 1.15, m, 0.48);
  enableShadows(g);
  return g;
}

function buildXmasGifts(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.35, metalness: 0.25 });
  const boxes = [
    { x: -0.14, z: -0.1, s: 0.42, h: 0.36, c: 0xd94848 },
    { x: 0.2, z: 0.14, s: 0.32, h: 0.28, c: 0x3b8c52 },
    { x: -0.18, z: 0.22, s: 0.24, h: 0.22, c: 0x4ea8de },
  ];
  boxes.forEach((b) => {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(b.s, b.h, b.s),
      new THREE.MeshStandardMaterial({ color: b.c, roughness: 0.5 })
    );
    box.position.set(b.x, b.h / 2, b.z);
    g.add(box);
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(b.s + 0.03, b.h + 0.03, 0.06), goldMat);
    rib1.position.copy(box.position);
    g.add(rib1);
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, b.h + 0.03, b.s + 0.03), goldMat);
    rib2.position.copy(box.position);
    g.add(rib2);
  });
  addShadowDisc(g, 0.5, 0.5, m, 0.38);
  enableShadows(g);
  return g;
}

function buildXmasFenceMesh(
  connections: { n: boolean; e: boolean; s: boolean; w: boolean },
  m: FarmMaterials
): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xe64545, roughness: 0.45 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.72, 8), m.whiteTrim);
  post.position.y = 0.36;
  g.add(post);
  for (const sy of [0.2, 0.42, 0.62]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 8), redMat);
    band.position.y = sy;
    g.add(band);
  }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), redMat);
  cap.position.y = 0.76;
  g.add(cap);
  const half = TILE_SIZE / 2;
  const addRail = (dx: number, dz: number, horiz: boolean) => {
    for (const ry of [0.28, 0.54]) {
      const geo = horiz
        ? new THREE.BoxGeometry(half + 0.08, 0.1, 0.09)
        : new THREE.BoxGeometry(0.09, 0.1, half + 0.08);
      const r = new THREE.Mesh(geo, ry > 0.4 ? redMat : m.whiteTrim);
      r.position.set(dx * (half / 2), ry, dz * (half / 2));
      g.add(r);
    }
  };
  if (connections.e) addRail(1, 0, true);
  if (connections.w) addRail(-1, 0, true);
  if (connections.s) addRail(0, 1, false);
  if (connections.n) addRail(0, -1, false);
  if (!connections.n && !connections.e && !connections.s && !connections.w) {
    addRail(0.65, 0, true);
    addRail(-0.65, 0, true);
  }
  addShadowDisc(g, 0.42, 0.42, m, 0.35);
  enableShadows(g);
  return g;
}

function buildXmasLantern(m: FarmMaterials): THREE.Group {
  const g = buildLantern(m);
  const snowHat = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), m.whiteTrim);
  snowHat.scale.set(1.05, 0.48, 1.05);
  snowHat.position.set(0.24, 1.52, 0);
  g.add(snowHat);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.032, 6, 12), m.barnRed);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, 1.02, 0);
  g.add(scarf);
  return g;
}

function buildXmasStocking(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.45, 8), m.woodDark);
  pole.position.y = 0.72;
  g.add(pole);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.09, 0.09), m.woodLight);
  bar.position.set(0, 1.32, 0);
  g.add(bar);
  const holly = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 0.14), m.pineGreen);
  holly.position.set(0, 1.38, 0.02);
  g.add(holly);
  const sockColors = [0xd93838, 0x328a4f];
  [-0.22, 0.22].forEach((sx, i) => {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.07, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: sockColors[i], roughness: 0.72 })
    );
    leg.position.set(sx, 1.08, 0.04);
    g.add(leg);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 8), m.whiteTrim);
    cuff.position.set(sx, 1.24, 0.04);
    g.add(cuff);
    const toe = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 8, 6),
      new THREE.MeshStandardMaterial({ color: sockColors[i], roughness: 0.72 })
    );
    toe.scale.set(1.3, 0.85, 0.9);
    toe.position.set(sx + 0.06, 0.92, 0.04);
    g.add(toe);
  });
  addShadowDisc(g, 0.45, 0.32, m, 0.38);
  enableShadows(g);
  return g;
}

// ---------- EXCLUSIVE "MOMMANDAY" GOLDEN LETTER STATUES (HAY DAY STYLE) ----------

function makeCherryBlossom(petalMat: THREE.Material, centerMat: THREE.Material, scale = 1): THREE.Group {
  const f = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), petalMat);
    petal.scale.set(1.15, 0.36, 0.85);
    petal.position.set(Math.cos(ang) * 0.052, Math.sin(ang) * 0.052, 0);
    petal.rotation.z = ang;
    f.add(petal);
  }
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), centerMat);
  core.position.z = 0.018;
  f.add(core);
  f.scale.setScalar(scale);
  return f;
}

function buildMommandayLetterShape(letter: 'M' | 'O' | 'A' | 'N' | 'D' | 'Y'): THREE.Shape {
  const s = new THREE.Shape();
  switch (letter) {
    case 'M': {
      // Chunky bold block M (~0.98 wide x 1.06 tall, centered on X)
      s.moveTo(-0.48, 0);
      s.lineTo(-0.48, 1.04);
      s.lineTo(-0.22, 1.04);
      s.lineTo(0.0, 0.56);
      s.lineTo(0.22, 1.04);
      s.lineTo(0.48, 1.04);
      s.lineTo(0.48, 0);
      s.lineTo(0.25, 0);
      s.lineTo(0.25, 0.58);
      s.lineTo(0.07, 0.22);
      s.lineTo(-0.07, 0.22);
      s.lineTo(-0.25, 0.58);
      s.lineTo(-0.25, 0);
      s.closePath();
      break;
    }
    case 'O': {
      s.absellipse(0, 0.52, 0.44, 0.52, 0, Math.PI * 2, false, 0);
      const hole = new THREE.Path();
      hole.absellipse(0, 0.52, 0.20, 0.28, 0, Math.PI * 2, true, 0);
      s.holes.push(hole);
      break;
    }
    case 'A': {
      s.moveTo(-0.46, 0);
      s.lineTo(-0.14, 1.04);
      s.lineTo(0.14, 1.04);
      s.lineTo(0.46, 0);
      s.lineTo(0.22, 0);
      s.lineTo(0.15, 0.24);
      s.lineTo(-0.15, 0.24);
      s.lineTo(-0.22, 0);
      s.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-0.09, 0.46);
      hole.lineTo(0.0, 0.78);
      hole.lineTo(0.09, 0.46);
      hole.closePath();
      s.holes.push(hole);
      break;
    }
    case 'N': {
      s.moveTo(-0.44, 0);
      s.lineTo(-0.44, 1.04);
      s.lineTo(-0.19, 1.04);
      s.lineTo(0.19, 0.42);
      s.lineTo(0.19, 1.04);
      s.lineTo(0.44, 1.04);
      s.lineTo(0.44, 0);
      s.lineTo(0.19, 0);
      s.lineTo(-0.19, 0.62);
      s.lineTo(-0.19, 0);
      s.closePath();
      break;
    }
    case 'D': {
      s.moveTo(-0.42, 0);
      s.lineTo(-0.42, 1.04);
      s.lineTo(0.02, 1.04);
      s.bezierCurveTo(0.50, 1.04, 0.50, 0.0, 0.02, 0.0);
      s.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-0.18, 0.23);
      hole.lineTo(0.0, 0.23);
      hole.bezierCurveTo(0.24, 0.23, 0.24, 0.81, 0.0, 0.81);
      hole.lineTo(-0.18, 0.81);
      hole.closePath();
      s.holes.push(hole);
      break;
    }
    case 'Y': {
      s.moveTo(-0.13, 0);
      s.lineTo(-0.13, 0.44);
      s.lineTo(-0.46, 1.04);
      s.lineTo(-0.20, 1.04);
      s.lineTo(0.0, 0.64);
      s.lineTo(0.20, 1.04);
      s.lineTo(0.46, 1.04);
      s.lineTo(0.13, 0.44);
      s.lineTo(0.13, 0);
      s.closePath();
      break;
    }
  }
  return s;
}

function buildCuteMommandayAnimal(
  animal: 'pig' | 'duck' | 'cat' | 'bunny' | 'chick' | 'puppy' | 'lamb'
): THREE.Group {
  const a = new THREE.Group();
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1f1916, roughness: 0.22, metalness: 0.1 });
  const blushMat = new THREE.MeshStandardMaterial({ color: 0xf48fb1, roughness: 0.7 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.48 });

  const addEyesAndBlush = (z: number, y: number, spread = 0.075, scale = 1) => {
    [-spread, spread].forEach((x) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028 * scale, 8, 6), eyeMat);
      eye.position.set(x, y, z);
      a.add(eye);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.028 * scale, 8, 6), blushMat);
      cheek.scale.set(1.25, 0.65, 0.45);
      cheek.position.set(x * 1.42, y - 0.036 * scale, z - 0.014);
      a.add(cheek);
    });
  };

  switch (animal) {
    case 'pig': {
      const pink = new THREE.MeshStandardMaterial({ color: 0xf9b4c4, roughness: 0.56 });
      const snoutMat = new THREE.MeshStandardMaterial({ color: 0xf47da0, roughness: 0.52 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.20, 14, 12), pink);
      body.scale.set(1.06, 0.94, 0.96);
      body.position.y = 0.16;
      a.add(body);
      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.076, 0.055, 12), snoutMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, 0.135, 0.18);
      a.add(snout);
      [-0.028, 0.028].forEach((nx) => {
        const nos = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeMat);
        nos.position.set(nx, 0.14, 0.21);
        a.add(nos);
      });
      [-0.14, 0.14].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.11, 6), pink);
        ear.position.set(ex, 0.33, 0.02);
        ear.rotation.z = ex < 0 ? 0.45 : -0.45;
        a.add(ear);
      });
      addEyesAndBlush(0.17, 0.20, 0.072, 1);
      // Cute paws peeking over letter edge
      [-0.10, 0.10].forEach((px) => {
        const paw = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), pink);
        paw.scale.set(1, 0.72, 1.15);
        paw.position.set(px, 0.03, 0.14);
        a.add(paw);
      });
      break;
    }
    case 'duck': {
      const yellow = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.52 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), yellow);
      body.scale.set(0.95, 0.88, 1.12);
      body.position.y = 0.14;
      a.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), yellow);
      head.position.set(0, 0.29, 0.05);
      a.add(head);
      const bill = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.038, 0.09), beakMat);
      bill.position.set(0, 0.265, 0.185);
      a.add(bill);
      [-0.17, 0.17].forEach((wx) => {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), yellow);
        wing.scale.set(0.45, 0.75, 1.05);
        wing.position.set(wx, 0.15, 0);
        wing.rotation.z = wx < 0 ? 0.35 : -0.35;
        a.add(wing);
      });
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.085, 6), yellow);
      tuft.position.set(0, 0.43, 0.02);
      tuft.rotation.z = -0.25;
      a.add(tuft);
      addEyesAndBlush(0.165, 0.315, 0.056, 0.9);
      break;
    }
    case 'cat': {
      const orange = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.62 });
      const cream = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.68 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), orange);
      body.scale.set(1.22, 0.66, 0.94);
      body.position.y = 0.10;
      a.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), orange);
      head.position.set(0.11, 0.18, 0.06);
      a.add(head);
      [-0.075, 0.075].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.095, 5), orange);
        ear.position.set(0.11 + ex, 0.30, 0.06);
        ear.rotation.z = ex < 0 ? 0.28 : -0.28;
        a.add(ear);
        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.055, 5), blushMat);
        inner.position.set(0.11 + ex, 0.295, 0.082);
        inner.rotation.z = ex < 0 ? 0.28 : -0.28;
        a.add(inner);
      });
      // Sleepy closed eyes
      [-0.045, 0.045].forEach((ex) => {
        const lid = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.014, 0.018), eyeMat);
        lid.position.set(0.11 + ex, 0.19, 0.185);
        a.add(lid);
      });
      const tail = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.036, 8, 14, Math.PI * 1.15), orange);
      tail.rotation.x = Math.PI / 2;
      tail.position.set(-0.08, 0.07, -0.02);
      a.add(tail);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), cream);
      belly.position.set(0.08, 0.11, 0.12);
      a.add(belly);
      break;
    }
    case 'bunny': {
      const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), white);
      body.scale.set(0.95, 1.0, 0.95);
      body.position.y = 0.15;
      a.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 12), white);
      head.position.set(0, 0.30, 0.03);
      a.add(head);
      [-0.06, 0.06].forEach((ex, i) => {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.18, 6, 8), white);
        ear.position.set(ex, 0.49, 0.0);
        ear.rotation.z = i === 0 ? 0.16 : -0.32;
        a.add(ear);
        const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.13, 4, 6), blushMat);
        inner.position.set(ex, 0.49, 0.026);
        inner.rotation.z = i === 0 ? 0.16 : -0.32;
        a.add(inner);
      });
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), blushMat);
      nose.position.set(0, 0.285, 0.165);
      a.add(nose);
      const puffTail = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), white);
      puffTail.position.set(0, 0.11, -0.17);
      a.add(puffTail);
      addEyesAndBlush(0.15, 0.32, 0.055, 0.88);
      break;
    }
    case 'chick': {
      const goldFeather = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.62 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), goldFeather);
      body.scale.set(1.0, 1.04, 1.0);
      body.position.y = 0.16;
      a.add(body);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.08, 4), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 0.17, 0.175);
      a.add(beak);
      [-0.15, 0.15].forEach((wx) => {
        const wing = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 6), goldFeather);
        wing.scale.set(0.45, 0.8, 0.9);
        wing.position.set(wx, 0.14, 0);
        wing.rotation.z = wx < 0 ? 0.35 : -0.35;
        a.add(wing);
      });
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.07, 5), goldFeather);
      crest.position.set(0, 0.34, 0.02);
      crest.rotation.z = 0.2;
      a.add(crest);
      addEyesAndBlush(0.145, 0.21, 0.055, 0.9);
      break;
    }
    case 'puppy': {
      const tan = new THREE.MeshStandardMaterial({ color: 0xd99b52, roughness: 0.64 });
      const earBrown = new THREE.MeshStandardMaterial({ color: 0x854d1e, roughness: 0.68 });
      const snoutCream = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.68 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), tan);
      body.scale.set(0.96, 1.05, 0.95);
      body.position.y = 0.15;
      a.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), tan);
      head.position.set(0, 0.30, 0.03);
      a.add(head);
      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), snoutCream);
      muzzle.scale.set(1.15, 0.8, 0.9);
      muzzle.position.set(0, 0.265, 0.14);
      a.add(muzzle);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), eyeMat);
      nose.position.set(0, 0.28, 0.195);
      a.add(nose);
      [-0.135, 0.135].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.10, 5, 6), earBrown);
        ear.position.set(ex, 0.27, 0.01);
        ear.rotation.z = ex < 0 ? 0.38 : -0.38;
        a.add(ear);
      });
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.09, 4, 6), earBrown);
      tail.position.set(0, 0.17, -0.17);
      tail.rotation.x = -0.65;
      a.add(tail);
      addEyesAndBlush(0.155, 0.325, 0.056, 0.9);
      break;
    }
    case 'lamb': {
      const wool = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.88 });
      const faceMat = new THREE.MeshStandardMaterial({ color: 0x3b3330, roughness: 0.65 });
      const puffOffsets: Array<[number, number, number, number]> = [
        [0, 0.16, 0, 0.17],
        [-0.12, 0.19, 0.02, 0.11],
        [0.12, 0.19, 0.02, 0.11],
        [0, 0.25, -0.05, 0.11],
        [-0.08, 0.12, -0.10, 0.10],
        [0.08, 0.12, -0.10, 0.10],
      ];
      puffOffsets.forEach(([x, y, z, r]) => {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), wool);
        puff.position.set(x, y, z);
        a.add(puff);
      });
      const face = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), faceMat);
      face.scale.set(0.95, 1.05, 0.9);
      face.position.set(0, 0.23, 0.13);
      a.add(face);
      [-0.11, 0.11].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), faceMat);
        ear.scale.set(1.2, 0.45, 0.65);
        ear.position.set(ex, 0.25, 0.10);
        ear.rotation.z = ex < 0 ? 0.45 : -0.45;
        a.add(ear);
      });
      const woolHat = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), wool);
      woolHat.position.set(0, 0.33, 0.11);
      a.add(woolHat);
      [-0.042, 0.042].forEach((ex) => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), wool);
        eye.position.set(ex, 0.245, 0.22);
        a.add(eye);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 6), eyeMat);
        pupil.position.set(ex, 0.245, 0.238);
        a.add(pupil);
      });
      break;
    }
  }
  return a;
}

function buildMommandayStatue(
  kind:
    | 'mommanday_m1'
    | 'mommanday_o'
    | 'mommanday_m2'
    | 'mommanday_m3'
    | 'mommanday_a1'
    | 'mommanday_n'
    | 'mommanday_d'
    | 'mommanday_a2'
    | 'mommanday_y',
  m: FarmMaterials
): THREE.Group {
  const g = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x9aa2ab,
    map: m.textures.plaster.map,
    normalMap: m.textures.plaster.normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: m.textures.plaster.roughnessMap,
    roughness: 0.78,
    metalness: 0.04,
  });
  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: 0xbfc6ce,
    roughness: 0.64,
    metalness: 0.06,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7be32,
    normalMap: m.textures.metal.normalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: m.textures.metal.roughnessMap,
    roughness: 0.34,
    metalness: 0.78,
    anisotropy: 0.45,
    clearcoat: 0.28,
    clearcoatRoughness: 0.22,
    emissive: 0x452800,
    emissiveIntensity: 0.14,
    envMapIntensity: 1.45,
  });
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x3b8c2a, roughness: 0.74 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x52b03b, roughness: 0.68 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4ea832, roughness: 0.84 });
  const grassLightMat = new THREE.MeshStandardMaterial({ color: 0x6ec946, roughness: 0.8 });
  const blossomCenterMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.5 });

  // 1. Classical fluted grey stone pedestal (flush at y = 0)
  const plinthBottom = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.14, 1.06), stoneMat);
  plinthBottom.position.y = 0.07;
  g.add(plinthBottom);

  const plinthStep = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.10, 0.90), stoneTrimMat);
  plinthStep.position.y = 0.19;
  g.add(plinthStep);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.44, 12), stoneMat);
  shaft.position.y = 0.46;
  g.add(shaft);

  // 8 sculpted classical column flutes around the shaft
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.42, 6), stoneTrimMat);
    rib.position.set(Math.cos(ang) * 0.32, 0.46, Math.sin(ang) * 0.32);
    g.add(rib);
  }

  const capital = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.12, 0.98), stoneTrimMat);
  capital.position.y = 0.74;
  g.add(capital);

  const goldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.045, 0.50), goldMat);
  goldPlate.position.y = 0.822;
  g.add(goldPlate);

  // 2. Thick chunky beveled 3D golden block letter + unique per-piece pose & floral configuration
  const cfgMap: Record<
    typeof kind,
    {
      letter: 'M' | 'O' | 'A' | 'N' | 'D' | 'Y';
      animal: 'pig' | 'duck' | 'cat' | 'bunny' | 'chick' | 'puppy' | 'lamb';
      animalPos: [number, number, number];
      animalRotY: number;
      animalRotZ?: number;
      animalScale: number;
      blossomHex: number;
      vineVariant: 0 | 1 | 2 | 3;
    }
  > = {
    mommanday_m1: {
      letter: 'M',
      animal: 'pig',
      animalPos: [-0.30, 1.84, 0.04],
      animalRotY: 0.22,
      animalScale: 1.0,
      blossomHex: 0xf9a8d4,
      vineVariant: 0,
    },
    mommanday_o: {
      letter: 'O',
      animal: 'duck',
      animalPos: [0.0, 1.12, 0.06],
      animalRotY: 0.12,
      animalScale: 0.96,
      blossomHex: 0xfbcfe8,
      vineVariant: 1,
    },
    mommanday_m2: {
      letter: 'M',
      animal: 'bunny',
      animalPos: [0.0, 1.38, 0.12],
      animalRotY: -0.14,
      animalRotZ: 0.08,
      animalScale: 0.92,
      blossomHex: 0xf472b6,
      vineVariant: 2,
    },
    mommanday_m3: {
      letter: 'M',
      animal: 'chick',
      animalPos: [0.31, 1.86, 0.03],
      animalRotY: -0.26,
      animalScale: 1.02,
      blossomHex: 0xfecdd3,
      vineVariant: 3,
    },
    mommanday_a1: {
      letter: 'A',
      animal: 'cat',
      animalPos: [0.04, 1.83, 0.02],
      animalRotY: -0.18,
      animalScale: 0.96,
      blossomHex: 0xf9a8d4,
      vineVariant: 0,
    },
    mommanday_n: {
      letter: 'N',
      animal: 'puppy',
      animalPos: [0.28, 1.83, 0.04],
      animalRotY: -0.22,
      animalScale: 0.96,
      blossomHex: 0xfbcfe8,
      vineVariant: 1,
    },
    mommanday_d: {
      letter: 'D',
      animal: 'lamb',
      animalPos: [0.06, 1.84, 0.03],
      animalRotY: 0.14,
      animalScale: 0.94,
      blossomHex: 0xf9a8d4,
      vineVariant: 2,
    },
    mommanday_a2: {
      letter: 'A',
      animal: 'pig',
      animalPos: [-0.24, 1.44, 0.18],
      animalRotY: 0.36,
      animalRotZ: -0.18,
      animalScale: 0.88,
      blossomHex: 0xf472b6,
      vineVariant: 3,
    },
    mommanday_y: {
      letter: 'Y',
      animal: 'duck',
      animalPos: [0.0, 1.50, 0.08],
      animalRotY: 0.08,
      animalScale: 0.90,
      blossomHex: 0xfecdd3,
      vineVariant: 0,
    },
  };

  const cfg = cfgMap[kind];
  const blossomMat = new THREE.MeshStandardMaterial({ color: cfg.blossomHex, roughness: 0.56 });

  // 3. Lush green grass tufts & tiny fallen pink petals around the base (subtle rotation variation)
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + cfg.vineVariant * 0.22 + (i % 2) * 0.12;
    const rad = 0.52 + (i % 3) * 0.06;
    const h = 0.17 + ((i + cfg.vineVariant) % 3) * 0.055;
    const blade = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, h, 5),
      i % 2 === 0 ? grassMat : grassLightMat
    );
    blade.position.set(Math.cos(ang) * rad, h * 0.42, Math.sin(ang) * rad);
    blade.rotation.z = Math.cos(ang) * -0.28;
    blade.rotation.x = Math.sin(ang) * 0.28;
    g.add(blade);
  }
  const basePetalSets: Array<Array<[number, number, number]>> = [
    [[-0.48, 0.145, 0.46], [0.50, 0.145, 0.38], [0.44, 0.145, -0.44]],
    [[-0.50, 0.145, 0.30], [0.40, 0.145, 0.48], [-0.40, 0.145, -0.46]],
    [[-0.42, 0.145, 0.50], [0.52, 0.145, -0.32], [0.22, 0.145, 0.52]],
    [[0.46, 0.145, 0.46], [-0.52, 0.145, 0.36], [-0.30, 0.145, -0.50]],
  ];
  basePetalSets[cfg.vineVariant].forEach(([px, py, pz]) => {
    const petal = makeCherryBlossom(blossomMat, blossomCenterMat, 0.72);
    petal.position.set(px, py, pz);
    petal.rotation.x = -Math.PI / 2;
    g.add(petal);
  });

  const shape = buildMommandayLetterShape(cfg.letter);
  const letterGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.048,
    bevelSize: 0.034,
    bevelSegments: 3,
    curveSegments: 16,
  });
  letterGeo.translate(0, 0, -0.12);
  const letterMesh = new THREE.Mesh(letterGeo, goldMat);
  letterMesh.position.y = 0.84;
  g.add(letterMesh);

  // 4. Varied climbing green vines, leaves & pink cherry-blossom flowers
  const vinePatterns: Array<[Array<[number, number, number]>, Array<[number, number, number]>]> = [
    [
      [[-0.36, 0.84, 0.17], [-0.28, 1.12, 0.19], [-0.18, 1.38, 0.18], [-0.28, 1.66, 0.17]],
      [[0.32, 0.84, 0.16], [0.24, 1.08, 0.19], [0.34, 1.34, 0.17], [0.22, 1.62, 0.18]],
    ],
    [
      [[-0.34, 0.86, 0.18], [-0.22, 1.06, 0.19], [-0.32, 1.44, 0.18], [-0.16, 1.72, 0.16]],
      [[0.34, 0.84, 0.17], [0.30, 1.18, 0.19], [0.20, 1.48, 0.18], [0.32, 1.72, 0.16]],
    ],
    [
      [[-0.40, 0.88, 0.16], [-0.32, 1.24, 0.19], [-0.22, 1.56, 0.18], [-0.34, 1.80, 0.15]],
      [[0.30, 0.84, 0.18], [0.36, 1.12, 0.18], [0.26, 1.42, 0.19], [0.36, 1.68, 0.17]],
    ],
    [
      [[-0.32, 0.84, 0.18], [-0.38, 1.14, 0.18], [-0.24, 1.44, 0.19], [-0.30, 1.78, 0.16]],
      [[0.36, 0.86, 0.16], [0.24, 1.14, 0.19], [0.32, 1.40, 0.18], [0.20, 1.60, 0.18]],
    ],
  ];
  const [pts1, pts2] = vinePatterns[cfg.vineVariant];
  const vineCurve1 = new THREE.CatmullRomCurve3(pts1.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const vineCurve2 = new THREE.CatmullRomCurve3(pts2.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  [vineCurve1, vineCurve2].forEach((curve, ci) => {
    const vineMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.022, 6, false), vineMat);
    g.add(vineMesh);
    [0.24, 0.56, 0.86].forEach((t, bi) => {
      const pt = curve.getPoint(t);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 6), leafMat);
      leaf.scale.set(1.3, 0.35, 0.85);
      leaf.position.set(pt.x + (bi % 2 === 0 ? -0.04 : 0.04), pt.y, pt.z + 0.02);
      leaf.rotation.z = bi % 2 === 0 ? 0.5 : -0.5;
      g.add(leaf);
      if ((ci + bi + cfg.vineVariant) % 2 === 0) {
        const flowerScale = cfg.vineVariant === 2 ? 1.02 : 0.9;
        const flower = makeCherryBlossom(blossomMat, blossomCenterMat, flowerScale);
        flower.position.set(pt.x, pt.y + 0.04, pt.z + 0.04);
        g.add(flower);
      }
    });
  });

  // Extra blossom accent on the alternate M/A statues so adjacent duplicates clearly pop
  if (kind === 'mommanday_m2' || kind === 'mommanday_m3' || kind === 'mommanday_a2') {
    const accentPos: [number, number, number] =
      kind === 'mommanday_m2'
        ? [-0.36, 1.88, 0.14]
        : kind === 'mommanday_m3'
          ? [-0.32, 1.89, 0.14]
          : [0.0, 1.90, 0.14];
    const crownFlower = makeCherryBlossom(blossomMat, blossomCenterMat, 1.15);
    crownFlower.position.set(...accentPos);
    g.add(crownFlower);
  }

  // 5. Cute stylized farm animal companion
  const animalMesh = buildCuteMommandayAnimal(cfg.animal);
  animalMesh.position.set(...cfg.animalPos);
  animalMesh.rotation.y = cfg.animalRotY;
  if (cfg.animalRotZ) animalMesh.rotation.z = cfg.animalRotZ;
  animalMesh.scale.setScalar(cfg.animalScale);
  g.add(animalMesh);

  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  return g;
}

export function buildPlaceableModel(
  kind: PlaceableKind,
  m: FarmMaterials,
  fenceConn = { n: false, e: false, s: false, w: false }
): THREE.Group {
  switch (kind) {
    case 'barn':
      return buildBarn(m);
    case 'silo':
      return buildSilo(m);
    case 'windmill':
      return buildWindmill(m);
    case 'decor_shed':
      return buildDecorationShed(m);
    case 'plot':
      return buildPlot(m);
    case 'coop_chicken':
    case 'pen_cow':
    case 'pen_pig':
    case 'pen_sheep':
    case 'pen_turkey':
      return buildAnimalPen(kind, m);
    case 'fish_pond':
      return buildFishPond(m);
    case 'feed_mill':
      return buildFeedMill(m);
    case 'bakery':
      return buildBakery(m);
    case 'dairy':
      return buildDairy(m);
    case 'juice_press':
      return buildJuicePress(m);
    case 'cake_oven':
      return buildCakeOven(m);
    case 'sugar_mill':
      return buildSugarMill(m);
    case 'loom':
      return buildLoom(m);
    case 'bbq_grill':
      return buildBbqGrill(m);
    case 'apple_tree':
      return buildAppleTree(m);
    case 'orange_tree':
      return buildOrangeTree(m);
    case 'strawberry_bush':
      return buildStrawberryBush(m);
    case 'pet_dog':
      return buildPetDog(m);
    case 'pet_shiba':
      return buildPetShiba(m);
    case 'pet_cat':
      return buildPetCat(m);
    case 'pet_persian':
      return buildPetPersian(m);
    case 'fence':
      return buildFenceMesh(fenceConn, m);
    case 'path_stone':
      return buildPathStone(m);
    case 'flower_bed':
      return buildFlowerBed(m);
    case 'lantern':
      return buildLantern(m);
    case 'bench':
      return buildBench(m);
    case 'arch':
      return buildArch(m);
    case 'tree_oak':
      return buildOakTree(m);
    case 'tree_pine':
      return buildPineTree(m);
    case 'bush':
      return buildBush(m);
    case 'rock':
      return buildRock(m);
    case 'fountain':
      return buildFountain(m);
    case 'sakura_tree':
      return buildSakuraTree(m);
    case 'gazebo':
      return buildGazebo(m);
    case 'golden_rooster':
      return buildGoldenRooster(m);
    case 'mommanday_m1':
    case 'mommanday_o':
    case 'mommanday_m2':
    case 'mommanday_m3':
    case 'mommanday_a1':
    case 'mommanday_n':
    case 'mommanday_d':
    case 'mommanday_a2':
    case 'mommanday_y':
      return buildMommandayStatue(kind, m);
    case 'neon_sign':
      return buildNeonSign(m);
    case 'xmas_tree':
      return buildXmasTree(m);
    case 'xmas_gifts':
      return buildXmasGifts(m);
    case 'xmas_fence':
      return buildXmasFenceMesh(fenceConn, m);
    case 'xmas_lantern':
      return buildXmasLantern(m);
    case 'xmas_stocking':
      return buildXmasStocking(m);
    case 'dead_bush':
      return buildDeadBush(m);
    case 'boulder':
      return buildBoulder(m);
    case 'swamp':
      return buildSwamp(m);
  }
}

// ---------- AMBIENT WILDLIFE, 3D SCYTHE & NPC VISITOR ----------

export function buildButterfly(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const wingMat = new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide });
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.025, 0.08, 2, 4),
    new THREE.MeshBasicMaterial({ color: 0x3b2614 })
  );
  body.rotation.x = Math.PI / 2;
  g.add(body);

  const leftWing = new THREE.Mesh(new THREE.CircleGeometry(0.11, 5), wingMat);
  leftWing.rotation.x = -Math.PI / 2;
  leftWing.position.set(-0.08, 0.01, 0);
  const rightWing = new THREE.Mesh(new THREE.CircleGeometry(0.11, 5), wingMat);
  rightWing.rotation.x = -Math.PI / 2;
  rightWing.position.set(0.08, 0.01, 0);
  g.add(leftWing);
  g.add(rightWing);
  g.userData.leftWing = leftWing;
  g.userData.rightWing = rightWing;
  return g;
}

export function buildSkyBird(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.16), mat);
  left.position.set(-0.22, 0, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.16), mat);
  right.position.set(0.22, 0, 0);
  g.add(left);
  g.add(right);
  g.userData.leftWing = left;
  g.userData.rightWing = right;
  return g;
}

export function buildPondFish(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.26, metalness: 0.08 });
  const finMat = new THREE.MeshStandardMaterial({
    color: colorHex === 0xffffff ? 0xffe4e1 : 0xfff3e0,
    roughness: 0.3,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2 });

  // Streamlined fusiform fish body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 9, 7), mat);
  body.scale.set(0.68, 0.62, 1.95);
  g.add(body);

  // Subtle dorsal accent patch (koi marking)
  const patchMat = new THREE.MeshStandardMaterial({
    color: colorHex === 0xffffff ? 0xf97316 : 0xfffaf0,
    roughness: 0.32,
  });
  const patch = new THREE.Mesh(new THREE.SphereGeometry(0.085, 7, 5), patchMat);
  patch.scale.set(0.76, 0.45, 1.1);
  patch.position.set(0, 0.055, 0.04);
  g.add(patch);

  // Eyes
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 4), eyeMat);
    eye.position.set(sx * 0.06, 0.025, 0.2);
    g.add(eye);
  }

  // Distinct swept dorsal fin
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0, 0);
  dorsalShape.lineTo(0.22, 0);
  dorsalShape.lineTo(0.05, 0.12);
  dorsalShape.lineTo(-0.04, 0.085);
  dorsalShape.closePath();
  const dorsalGeo = new THREE.ShapeGeometry(dorsalShape);
  dorsalGeo.rotateY(Math.PI / 2);
  const dorsal = new THREE.Mesh(dorsalGeo, finMat);
  dorsal.position.set(0, 0.068, 0.07);
  g.add(dorsal);

  // Twin swept pectoral fins
  for (const sx of [-1, 1]) {
    const pShape = new THREE.Shape();
    pShape.moveTo(0, 0);
    pShape.lineTo(0.16 * sx, -0.05);
    pShape.lineTo(0.11 * sx, -0.14);
    pShape.lineTo(0, -0.04);
    pShape.closePath();
    const pGeo = new THREE.ShapeGeometry(pShape);
    pGeo.rotateX(-Math.PI / 2 + 0.18);
    const pFin = new THREE.Mesh(pGeo, finMat);
    pFin.position.set(sx * 0.072, -0.025, 0.09);
    g.add(pFin);
  }

  // Forked tail fin inside tailPivot (animation hook preserved!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, -0.22);
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0.035);
  tailShape.lineTo(-0.24, 0.14);
  tailShape.lineTo(-0.14, 0);
  tailShape.lineTo(-0.24, -0.14);
  tailShape.lineTo(0, -0.035);
  tailShape.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.018, bevelEnabled: false });
  tailGeo.translate(0, 0, -0.009);
  tailGeo.rotateY(Math.PI / 2);
  const tail = new THREE.Mesh(tailGeo, finMat);
  tailPivot.add(tail);
  g.add(tailPivot);
  g.userData.tailPivot = tailPivot;
  return g;
}

export function buildScytheMesh(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.45, 6), m.woodDark);
  handle.position.set(0, 0.65, 0);
  handle.rotation.z = 0.5;
  g.add(handle);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.35, 1.25, 0),
    new THREE.Vector3(0.15, 1.28, 0.12),
    new THREE.Vector3(0.68, 1.02, 0.25),
  ]);
  const blade = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.06, 4, false), m.metal);
  blade.scale.set(1, 0.45, 1);
  g.add(blade);
  return g;
}

export function buildNpcVisitor(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x4b93d6, roughness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfad3b2, roughness: 0.58 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xf0c954, roughness: 0.88 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xd94b43, roughness: 0.68 });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.82 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1a, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x5c3721, roughness: 0.62 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1c1816, roughness: 0.15 });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xf4978e, roughness: 0.7 });
  const basketMat = new THREE.MeshStandardMaterial({ color: 0xc29356, roughness: 0.9 });

  // Pivoted Legs + Boots (walk cycle swings around hip pivot)
  const makeLeg = (sx: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.3, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.24, 8), m.woodDark);
    leg.position.y = -0.12;
    pivot.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.2), shoeMat);
    boot.position.set(0, -0.255, 0.03);
    pivot.add(boot);
    g.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-0.115);
  const rightLeg = makeLeg(0.115);

  // Body group (for expressive bobbing & leaning)
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.28;
  g.add(bodyGroup);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.56, 12), shirtMat);
  torso.position.y = 0.28;
  bodyGroup.add(torso);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.035, 6, 12), apronMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.54;
  bodyGroup.add(collar);
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.1), apronMat);
  apron.position.set(0, 0.22, 0.21);
  bodyGroup.add(apron);
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.03), shirtMat);
  pocket.position.set(0, 0.14, 0.265);
  bodyGroup.add(pocket);

  // Pivoted Arms + Hands
  const makeArm = (sx: number, withBasket: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.48, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.28, 8), shirtMat);
    sleeve.position.y = -0.14;
    pivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), skinMat);
    hand.position.y = -0.29;
    pivot.add(hand);

    if (withBasket) {
      const basket = new THREE.Group();
      basket.position.set(sx > 0 ? 0.05 : -0.05, -0.34, 0.14);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.18, 10), basketMat);
      basket.add(bowl);
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 12, Math.PI), m.woodDark);
      handle.position.y = 0.08;
      basket.add(handle);
      // Tiny colorful veggies peeking out
      const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), m.terracotta);
      carrot.position.set(-0.04, 0.1, 0.02);
      carrot.rotation.z = 0.4;
      basket.add(carrot);
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), m.grassMid);
      leaf.position.set(0.05, 0.11, -0.02);
      basket.add(leaf);
      pivot.add(basket);
    }

    bodyGroup.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-0.29, false);
  const rightArm = makeArm(0.29, true);

  // Expressive Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, 0);
  bodyGroup.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.255, 14, 12), skinMat);
  headGroup.add(head);

  // Hair cap peeking below hat
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(0, 0.02, -0.03);
  hair.rotation.x = -0.3;
  headGroup.add(hair);

  // Eyes with white catchlights + rosy cheeks
  for (const sx of [-0.088, 0.088]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), eyeMat);
    eye.position.set(sx, 0.025, 0.232);
    headGroup.add(eye);
    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 6, 5),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    glint.position.set(sx + 0.01, 0.038, 0.258);
    headGroup.add(glint);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), cheekMat);
    cheek.scale.set(1.2, 0.7, 0.4);
    cheek.position.set(sx * 1.48, -0.035, 0.215);
    headGroup.add(cheek);
  }
  // Tiny smiling mouth arc
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 10, Math.PI), m.woodDark);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.055, 0.242);
  headGroup.add(smile);

  // Woven Sun Hat with Ribbon
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.05, 16), hatMat);
  brim.position.y = 0.2;
  headGroup.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.255, 0.19, 14), hatMat);
  crown.position.y = 0.3;
  headGroup.add(crown);
  const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.248, 0.028, 8, 16), ribbonMat);
  ribbon.rotation.x = Math.PI / 2;
  ribbon.position.y = 0.235;
  headGroup.add(ribbon);

  // Expose animatable joints & swappable outfit materials
  g.userData.leftLeg = leftLeg;
  g.userData.rightLeg = rightLeg;
  g.userData.leftArm = leftArm;
  g.userData.rightArm = rightArm;
  g.userData.bodyGroup = bodyGroup;
  g.userData.headGroup = headGroup;
  g.userData.shirtMat = shirtMat;
  g.userData.hatMat = hatMat;
  g.userData.ribbonMat = ribbonMat;
  g.userData.skinMat = skinMat;

  addShadowDisc(g, 0.46, 0.46, m, 0.48);
  enableShadows(g);
  return g;
}

// ---------- EXPANSION OBSTACLES, MYSTERY TOOLBOX & SPECIAL ZONE LANDMARKS ----------

export function buildDeadBush(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x7c5c3c, roughness: 0.95 });
  const dryLeafMat = new THREE.MeshStandardMaterial({ color: 0x9c7b4a, roughness: 0.9 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.24, 6), twigMat);
  base.position.y = 0.12;
  g.add(base);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.62, 5), twigMat);
    twig.position.set(Math.cos(a) * 0.18, 0.36, Math.sin(a) * 0.18);
    twig.rotation.set(Math.sin(a) * 0.65, 0, -Math.cos(a) * 0.65);
    g.add(twig);
    const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), dryLeafMat);
    tuft.position.set(Math.cos(a) * 0.34, 0.52 + (i % 2) * 0.08, Math.sin(a) * 0.34);
    g.add(tuft);
  }
  addShadowDisc(g, 0.55, 0.55, m, 0.4);
  enableShadows(g);
  return g;
}

export function buildBoulder(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92, metalness: 0.05 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x5c7c48, roughness: 0.95 });
  const main = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 1), rockMat);
  main.scale.set(1.08, 0.84, 0.96);
  main.position.set(0, 0.38, 0);
  g.add(main);
  const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), rockMat);
  sub.position.set(0.36, 0.22, 0.22);
  g.add(sub);
  const patch = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), mossMat);
  patch.scale.set(1.2, 0.3, 0.9);
  patch.position.set(-0.18, 0.72, 0.14);
  g.add(patch);
  addShadowDisc(g, 0.7, 0.65, m, 0.46);
  enableShadows(g);
  return g;
}

export function buildSwamp(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const mudMat = new THREE.MeshStandardMaterial({ color: 0x5c4730, roughness: 0.92 });
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x4b6352, roughness: 0.25, metalness: 0.18, transparent: true, opacity: 0.86 });
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x6b8e3e, roughness: 0.85 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.62, 0.08, 12), mudMat);
  rim.scale.set(1.05, 1, 0.9);
  rim.position.y = 0.03;
  g.add(rim);
  const puddle = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.09, 12), puddleMat);
  puddle.scale.set(1.0, 1, 0.85);
  puddle.position.y = 0.036;
  g.add(puddle);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.45 + 0.4;
    const reed = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.42 + (i % 2) * 0.12, 5), reedMat);
    reed.position.set(Math.cos(a) * 0.42, 0.22, Math.sin(a) * 0.36);
    reed.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.15;
    g.add(reed);
  }
  enableShadows(g);
  return g;
}

export function buildMysteryToolbox(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.25, emissive: 0x550000, emissiveIntensity: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.3, metalness: 0.72 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.44), redMat);
  base.position.y = 0.18;
  g.add(base);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 0.46), redMat);
  lid.position.y = 0.42;
  g.add(lid);
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), goldMat);
  clasp.position.set(0, 0.36, 0.23);
  g.add(clasp);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.028, 6, 12, Math.PI), goldMat);
  handle.position.set(0, 0.48, 0);
  g.add(handle);
  // Subtle glow ring underneath
  const glowRingMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.56, 20),
    glowRingMat
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  g.add(ring);
  g.userData.special = 'mystery_box';
  g.userData.glowRing = ring;
  g.userData.glowRingMat = glowRingMat;
  g.userData.lid = lid;
  g.userData.bodyMat = redMat;
  enableShadows(g);
  return g;
}

export function buildMineEntrance(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const cliffGrey = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.94, flatShading: true });
  const cliffWarm = new THREE.MeshStandardMaterial({ color: 0x7c7065, roughness: 0.95, flatShading: true });
  const cliffDark = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.96, flatShading: true });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x181512, roughness: 1.0 });
  const ballastMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.96, flatShading: true });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.34, metalness: 0.76 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
  const goldOreMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.24, metalness: 0.85, flatShading: true });
  const crystalCyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.48,
    roughness: 0.16,
    metalness: 0.25,
    flatShading: true,
  });
  const crystalAmethystMat = new THREE.MeshStandardMaterial({
    color: 0xc084fc,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.42,
    roughness: 0.18,
    metalness: 0.22,
    flatShading: true,
  });
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x3f7d3a, roughness: 0.82, flatShading: true });
  const vineBrightMat = new THREE.MeshStandardMaterial({ color: 0x5ea348, roughness: 0.78, flatShading: true });

  // Multi-toned layered low-poly mountain facade framing (never occluding!) the tunnel mouth
  const cliffChunks: Array<[number, number, number, number, number, number, number, THREE.Material, number]> = [
    // Main back ridge safely behind tunnel (front edge ~ z=-0.7)
    [0, 2.05, -2.55, 2.75, 1.48, 1.02, 0.62, cliffGrey, 1],
    // Upper peak crest behind the lintel
    [-1.15, 3.35, -2.15, 1.55, 1.12, 0.78, 0.62, cliffDark, 0],
    [1.18, 3.15, -2.18, 1.45, 1.08, 0.74, 0.58, cliffWarm, 0],
    // Flanking left & right crags framing the portal sides (clear of x in [-1.35, 1.35])
    [-2.58, 1.58, -0.78, 1.65, 0.92, 1.1, 0.85, cliffWarm, 0],
    [2.56, 1.48, -0.82, 1.62, 0.9, 1.04, 0.82, cliffDark, 0],
    [-2.05, 0.78, -0.02, 0.82, 0.86, 0.92, 0.78, cliffDark, 0],
    [2.05, 0.72, -0.06, 0.8, 0.84, 0.88, 0.76, cliffWarm, 0],
    // Sculpted rocky brow strictly above the timber lintel (y > 2.85)
    [0, 3.38, -0.45, 1.18, 1.55, 0.52, 0.72, cliffGrey, 0],
    [-1.38, 3.02, -0.25, 0.86, 1.0, 0.58, 0.72, cliffDark, 0],
    [1.36, 2.96, -0.28, 0.84, 0.98, 0.55, 0.7, cliffWarm, 0],
    // Foreground base boulders on far edges (clear of tools, barrels & sign)
    [-2.92, 0.42, 0.65, 0.66, 1.1, 0.68, 0.92, cliffGrey, 0],
    [2.88, 0.38, 0.62, 0.62, 1.08, 0.64, 0.88, cliffDark, 0],
  ];
  cliffChunks.forEach(([x, y, z, r, sx, sy, sz, mat, det], idx) => {
    const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(r, det), mat);
    chunk.position.set(x, y, z);
    chunk.scale.set(sx, sy, sz);
    chunk.rotation.set(idx * 0.4, idx * 0.85, idx * 0.25);
    g.add(chunk);
  });

  // Creeping vines & foliage draping over the rocky brow & shoulders
  const vineSpots: Array<[number, number, number, number]> = [
    [-1.42, 2.98, 0.45, 0.42],
    [-0.78, 2.92, 0.62, 0.32],
    [0.52, 2.98, 0.58, 0.36],
    [1.34, 2.86, 0.48, 0.38],
    [-2.18, 1.98, 0.26, 0.4],
    [2.16, 1.84, 0.22, 0.38],
  ];
  vineSpots.forEach(([vx, vy, vz, vr], i) => {
    const cluster = new THREE.Mesh(
      new THREE.DodecahedronGeometry(vr, 0),
      i % 2 === 0 ? vineMat : vineBrightMat
    );
    cluster.scale.set(1.25, 0.72, 0.78);
    cluster.position.set(vx, vy, vz);
    g.add(cluster);
    // Hanging vine tendril
    const tendril = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.014, 0.55 + (i % 3) * 0.2, 4), vineMat);
    tendril.position.set(vx + (i % 2 === 0 ? 0.08 : -0.08), vy - 0.34, vz + 0.14);
    g.add(tendril);
  });

  // Dark recessed cave tunnel interior extending cleanly from z=-0.95 to z=0.68
  const cave = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.52, 1.65), darkMat);
  cave.position.set(0, 1.26, -0.14);
  g.add(cave);

  // Heavy timber tunnel supports (outer portal + recessed inner frame) with knee-braces & iron bolts
  for (const frameZ of [0.78, 0.22]) {
    const isFront = frameZ > 0.5;
    for (const sx of [-1.18, 1.18]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.66, 0.3), m.woodDark);
      post.position.set(sx, 1.33, frameZ);
      g.add(post);

      // Stone footing under front posts
      if (isFront) {
        const footing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.42), m.stoneDark);
        footing.position.set(sx, 0.11, frameZ);
        g.add(footing);

        // Angled timber knee-brace
        const knee = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.68, 0.18), m.wood);
        knee.position.set(sx > 0 ? sx - 0.24 : sx + 0.24, 2.28, frameZ);
        knee.rotation.z = sx > 0 ? -0.78 : 0.78;
        g.add(knee);

        // Iron reinforcement strap plates + 3D bolt heads at top & bottom joints
        for (const py of [0.65, 1.65, 2.52]) {
          const strap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.34), ironMat);
          strap.position.set(sx, py, frameZ);
          g.add(strap);
          for (const bx of [-0.09, 0.09]) {
            const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.04), m.metal);
            bolt.position.set(sx + bx, py, frameZ + 0.18);
            g.add(bolt);
          }
        }
      }
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.34, 0.36), m.woodDark);
    beam.position.set(0, 2.66, frameZ);
    g.add(beam);
  }
  // Longitudinal tie-beams linking front & inner portal frames
  for (const sx of [-1.18, 1.18]) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.85), m.wood);
    tie.position.set(sx, 2.64, 0.45);
    g.add(tie);
  }

  // Hanging caged lantern suspended from bracket on right portal beam
  const lampHook = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.34), ironMat);
  lampHook.position.set(0.88, 2.48, 0.94);
  g.add(lampHook);
  addHangingLantern(g, 0.88, 2.48, 1.06, m, { chainLen: 0.16, scale: 1.05, withHalo: true });

  // Gravel ballast bed + wooden sleepers + steel rails
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 4.15), ballastMat);
  ballast.position.set(0, 0.03, 2.08);
  g.add(ballast);
  for (let i = 0; i < 8; i++) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.065, 0.15), m.woodDark);
    tie.position.set(0, 0.065, 0.55 + i * 0.5);
    tie.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.015;
    g.add(tie);
  }
  for (const sx of [-0.46, 0.46]) {
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 4.05), ironMat);
    railBase.position.set(sx, 0.1, 2.08);
    g.add(railBase);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 4.05), railMat);
    rail.position.set(sx, 0.135, 2.08);
    g.add(rail);
  }

  // Detailed low-poly Minecart filled with gold & glowing crystal ore chunks
  const cartGroup = new THREE.Group();
  cartGroup.position.set(0, 0.16, 2.25);

  // Chassis & 4 flanged iron wheels seated cleanly on rails
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.12, 1.32), ironMat);
  chassis.position.y = 0.2;
  cartGroup.add(chassis);
  for (const wx of [-0.46, 0.46]) {
    for (const wz of [-0.42, 0.42]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 9), railMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.14, wz);
      cartGroup.add(wheel);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 6), ironMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(wx, 0.14, wz);
      cartGroup.add(hub);
    }
  }
  // Tapered riveted hopper body
  const hopper = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.56, 1.34), ironMat);
  hopper.position.y = 0.52;
  cartGroup.add(hopper);
  const hopperLip = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 1.44), railMat);
  hopperLip.position.y = 0.8;
  cartGroup.add(hopperLip);
  // Corner iron rib bands
  for (const rz of [-0.36, 0.36]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.54, 0.06), railMat);
    rib.position.set(0, 0.52, rz);
    cartGroup.add(rib);
  }
  // Wooden push bar handle on front
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.06, 0.06), m.woodLight);
  handle.position.set(0, 0.72, 0.76);
  cartGroup.add(handle);

  // Dark coal/rock heap topped with gold nuggets & crystal clusters
  const heap = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), cliffDark);
  heap.scale.set(0.95, 0.42, 1.05);
  heap.position.set(0, 0.82, 0);
  cartGroup.add(heap);
  const oreSpecs: Array<[number, number, number, number, THREE.Material, number]> = [
    [-0.24, 0.96, 0.18, 0.19, goldOreMat, 1],
    [0.2, 0.94, -0.22, 0.17, goldOreMat, 1],
    [0.02, 1.0, 0.02, 0.2, crystalCyanMat, 1.35],
    [0.26, 0.95, 0.24, 0.16, crystalAmethystMat, 1.3],
    [-0.26, 0.92, -0.24, 0.14, crystalCyanMat, 1.2],
  ];
  oreSpecs.forEach(([ox, oy, oz, r, mat, sy], i) => {
    const ore = new THREE.Mesh(new THREE.OctahedronGeometry(r, 0), mat);
    ore.scale.set(0.85, sy, 0.85);
    ore.position.set(ox, oy, oz);
    ore.rotation.set(i * 0.4, i * 0.9, i * 0.2);
    cartGroup.add(ore);
  });
  g.add(cartGroup);

  // Leaning pickaxe propped against left timber post
  const pick = new THREE.Group();
  pick.position.set(-1.38, 0.56, 0.94);
  pick.rotation.set(0.14, 0.35, -0.28);
  const pHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.15, 6), m.woodLight);
  pick.add(pHandle);
  const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.08), railMat);
  pHead.position.y = 0.52;
  pick.add(pHead);
  for (const sx of [-1, 1]) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 4), railMat);
    tip.position.set(sx * 0.34, 0.49, 0);
    tip.rotation.z = sx * -1.85;
    pick.add(tip);
  }
  g.add(pick);

  // Leaning shovel beside pickaxe
  const shovel = new THREE.Group();
  shovel.position.set(-1.58, 0.52, 0.82);
  shovel.rotation.set(0.22, -0.2, -0.18);
  const sHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 1.05, 6), m.wood);
  shovel.add(sHandle);
  const sBlade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.03), railMat);
  sBlade.position.y = -0.5;
  shovel.add(sBlade);
  g.add(shovel);

  // Wooden barrels & supply crate on right side of entrance
  addBarrel(g, 1.62, 0, 1.08, m, 0.92);
  addBarrel(g, 1.98, 0, 0.78, m, 0.78);
  addCrate(g, 1.72, 0, 1.64, m, 0.48, 0.38, 0.42, 0.32);

  // Tilted Mine Warning Sign ("DANGER / MINE")
  const warnTex = makeWoodPlaqueTexture('mine_warning', 'DANGER', 'KEEP OUT', '#facc15', '#1c1917', '#1c1917', '#991b1b');
  const signGroup = new THREE.Group();
  signGroup.position.set(-1.68, 0, 1.92);
  signGroup.rotation.set(0, 0.28, 0.07);
  const sPost = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.45, 0.11), m.woodDark);
  sPost.position.y = 0.725;
  signGroup.add(sPost);
  const sBoard = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.48, 0.07), m.woodDark);
  sBoard.position.set(0, 1.28, 0.05);
  signGroup.add(sBoard);
  const sFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.42),
    new THREE.MeshStandardMaterial({ map: warnTex, roughness: 0.78 })
  );
  sFace.position.set(0, 1.28, 0.09);
  signGroup.add(sFace);
  g.add(signGroup);

  g.userData.special = 'mine';
  enableShadows(g);
  return g;
}

export function buildFishingDock(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const boatMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72, flatShading: true });
  const boatInnerMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd6b98b, roughness: 0.92 });
  const tackleMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 });
  const fishTailMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });

  // Twin longitudinal stringer beams beneath planks
  for (const sx of [-0.72, 0.72]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 3.65), m.woodDark);
    beam.position.set(sx, 0.25, 1.56);
    g.add(beam);
  }

  // Slightly staggered wooden pier planks with alternating warm wood tones
  for (let i = 0; i < 8; i++) {
    const jitterX = (i % 2 === 0 ? 1 : -1) * 0.05;
    const jitterLen = (i % 3) * 0.08 - 0.06;
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(2.14 + jitterLen, 0.12, 0.42),
      i % 2 === 0 ? m.wood : m.woodLight
    );
    plank.position.set(jitterX, 0.34 + (i % 3) * 0.008, i * 0.465);
    plank.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.015;
    g.add(plank);
  }

  // Rope-wrapped timber pilings (tall end-post holds pier lantern)
  const pilingPositions: Array<[number, number, number]> = [
    [-0.98, 0.15, 1.05],
    [0.98, 0.15, 1.05],
    [-0.98, 1.65, 1.05],
    [0.98, 1.65, 1.05],
    [-0.98, 3.2, 1.15],
    [0.98, 3.2, 2.08], // tall lantern post at pier end
  ];
  pilingPositions.forEach(([sx, pz, h]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.125, h, 7), m.woodDark);
    post.position.set(sx, h / 2 - 0.14, pz);
    g.add(post);
    // Rope coil wraps near top of piling
    const wrapBaseY = Math.min(h - 0.32, 0.72);
    for (let r = 0; r < 2; r++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.025, 5, 9), ropeMat);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(sx, wrapBaseY + r * 0.055, pz);
      g.add(coil);
    }
  });
  // Soft mooring rope between dock pilings
  for (const sx of [-0.98, 0.98]) {
    const railRope = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.5, 5), ropeMat);
    railRope.rotation.x = Math.PI / 2;
    railRope.position.set(sx, 0.72, 0.9);
    g.add(railRope);
  }

  // Pier-end hanging lantern on tall right piling
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.06), m.metalDark);
  arm.position.set(0.84, 1.88, 3.2);
  g.add(arm);
  addHangingLantern(g, 0.7, 1.88, 3.2, m, { chainLen: 0.1, scale: 0.95, withHalo: true });

  // Tapered low-poly wooden rowboat moored beside dock
  const boat = new THREE.Group();
  boat.position.set(-1.72, 0.14, 2.38);
  boat.rotation.y = 0.18;
  const hullMid = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.36, 1.65), boatMat);
  hullMid.position.y = 0.16;
  boat.add(hullMid);
  const hullFloor = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 1.48), boatInnerMat);
  hullFloor.position.y = 0.24;
  boat.add(hullFloor);
  for (const sz of [-1, 1]) {
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.59, 0.62, 4), boatMat);
    bow.rotation.x = sz > 0 ? Math.PI / 2 : -Math.PI / 2;
    bow.rotation.y = Math.PI / 4;
    bow.scale.set(1.0, 1.0, 0.45);
    bow.position.set(0, 0.2, sz * 1.08);
    boat.add(bow);
  }
  // Blue gunwale trim & wooden seats (thwarts)
  for (const sz of [-0.42, 0.42]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.06, 0.24), trimMat);
    seat.position.set(0, 0.32, sz);
    boat.add(seat);
  }
  // Resting wooden oar across boat seats
  const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.55, 5), m.woodLight);
  oarShaft.rotation.x = Math.PI / 2;
  oarShaft.rotation.z = 0.22;
  oarShaft.position.set(0.18, 0.38, -0.05);
  boat.add(oarShaft);
  const oarBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.36), trimMat);
  oarBlade.rotation.y = -0.22;
  oarBlade.position.set(0.32, 0.38, -0.78);
  boat.add(oarBlade);
  g.add(boat);

  // Mooring rope line connecting piling to boat bow
  const moor = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 5), ropeMat);
  moor.position.set(-1.32, 0.48, 1.48);
  moor.rotation.set(0.65, 0.2, 0.82);
  g.add(moor);

  // Red tackle box with silver latch & carry handle on pier
  const tackle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.26), tackleMat);
  tackle.position.set(-0.56, 0.51, 2.38);
  tackle.rotation.y = 0.26;
  g.add(tackle);
  const tackleLid = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.28), m.whiteTrim);
  tackleLid.position.set(-0.56, 0.62, 2.38);
  tackleLid.rotation.y = 0.26;
  g.add(tackleLid);
  const tackleLatch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.04), m.metal);
  tackleLatch.position.set(-0.53, 0.58, 2.52);
  tackleLatch.rotation.y = 0.26;
  g.add(tackleLatch);

  // Wooden fish bucket with iron hoop & peeking fish tail
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.32, 8), m.wood);
  bucket.position.set(0.56, 0.56, 2.68);
  g.add(bucket);
  const bucketHoop = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.015, 5, 10), m.metalDark);
  bucketHoop.rotation.x = Math.PI / 2;
  bucketHoop.position.set(0.56, 0.64, 2.68);
  g.add(bucketHoop);
  const peekTail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 4), fishTailMat);
  peekTail.position.set(0.58, 0.78, 2.66);
  peekTail.rotation.z = -0.45;
  g.add(peekTail);

  // Leaning fishing rod with tiny bobber hanging off tip
  const rodGroup = new THREE.Group();
  rodGroup.position.set(-0.78, 0.92, 2.95);
  rodGroup.rotation.set(0.52, -0.35, 0.18);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.032, 1.85, 5), m.woodLight);
  rodGroup.add(rod);
  const bobber = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 5), tackleMat);
  bobber.position.set(0, 0.55, 0.18);
  rodGroup.add(bobber);
  g.add(rodGroup);

  // Upgraded lure workbench & canopy at dock entrance with "BAIT" sign
  const workbench = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.68, 0.64), m.wood);
  workbench.position.set(0.95, 0.68, -0.35);
  g.add(workbench);
  const wbTop = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.72), m.woodLight);
  wbTop.position.set(0.95, 1.02, -0.35);
  g.add(wbTop);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.12, 0.92), trimMat);
  canopy.position.set(0.95, 1.62, -0.35);
  canopy.rotation.x = 0.18;
  g.add(canopy);
  for (const sx of [0.42, 1.48]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.25, 6), m.woodDark);
    p.position.set(sx, 0.95, -0.35);
    g.add(p);
  }
  const baitTex = makeWoodPlaqueTexture('bait_sign', 'BAIT', undefined, '#0369a1', '#e0f2fe', '#ffffff');
  const bSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 0.24),
    new THREE.MeshStandardMaterial({ map: baitTex, roughness: 0.7 })
  );
  bSign.position.set(0.95, 1.66, 0.12);
  g.add(bSign);

  g.userData.special = 'fishing_lake';
  enableShadows(g);
  return g;
}

export function buildTownStation(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();
  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.36, metalness: 0.74 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
  const depotWall = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 });
  const awningRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
  const dinerTeal = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.55 });
  const safetyYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
  const ballastMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.95, flatShading: true });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.65 });

  // Paved stone platform with dark kerb edging & yellow safety line along tracks
  const platform = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.28, 2.85), m.stone);
  platform.position.set(0, 0.14, 0.05);
  g.add(platform);
  const kerb = new THREE.Mesh(new THREE.BoxGeometry(6.52, 0.3, 0.18), m.stoneDark);
  kerb.position.set(0, 0.15, 1.46);
  g.add(kerb);
  const safetyStrip = new THREE.Mesh(new THREE.BoxGeometry(6.32, 0.025, 0.14), safetyYellow);
  safetyStrip.position.set(0, 0.292, 1.32);
  g.add(safetyStrip);

  // Subtle paved step ramps at left & right ends
  for (const sx of [-3.34, 3.34]) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 2.65), m.stoneDark);
    step.position.set(sx, 0.07, 0.05);
    g.add(step);
  }

  // Grocery Store miniature facade (left) with stone plinth, door, framed window & striped awning
  const gPlinth = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.18, 1.72), m.stoneDark);
  gPlinth.position.set(-1.38, 0.37, -0.45);
  g.add(gPlinth);
  const grocery = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.66, 1.56), depotWall);
  grocery.position.set(-1.38, 1.24, -0.45);
  g.add(grocery);
  const gRoof = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.26, 1.92), awningRed);
  gRoof.position.set(-1.38, 2.18, -0.42);
  g.add(gRoof);
  const gDoor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.02, 0.08), m.woodDark);
  gDoor.position.set(-1.92, 0.88, 0.34);
  g.add(gDoor);
  addFramedWindow(g, -1.04, 1.18, 0.35, 0.72, 0.56, m, { shutterMat: awningRed });

  // Diner miniature facade (right) with stone plinth, door, framed window & striped awning
  const dPlinth = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.18, 1.72), m.stoneDark);
  dPlinth.position.set(1.38, 0.37, -0.45);
  g.add(dPlinth);
  const diner = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.6, 1.56), depotWall);
  diner.position.set(1.38, 1.21, -0.45);
  g.add(diner);
  const dRoof = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.26, 1.92), dinerTeal);
  dRoof.position.set(1.38, 2.12, -0.42);
  g.add(dRoof);
  const dDoor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.02, 0.08), m.woodDark);
  dDoor.position.set(1.92, 0.88, 0.34);
  g.add(dDoor);
  addFramedWindow(g, 1.04, 1.16, 0.35, 0.72, 0.54, m, { shutterMat: dinerTeal });

  // Overhanging platform canopy supported by 6 pillars with stone bases & knee-braces
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 1.38), m.roofSlate);
  canopy.position.set(0, 2.38, 0.52);
  canopy.rotation.x = 0.08;
  g.add(canopy);
  const eavesTrim = new THREE.Mesh(new THREE.BoxGeometry(5.68, 0.1, 0.08), m.whiteTrim);
  eavesTrim.position.set(0, 2.32, 1.2);
  g.add(eavesTrim);
  for (const px of [-2.45, -0.82, 0.82, 2.45]) {
    const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), m.stoneDark);
    pBase.position.set(px, 0.4, 1.06);
    g.add(pBase);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 1.92, 6), ironMat);
    pillar.position.set(px, 1.42, 1.06);
    g.add(pillar);
    const kBrace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.06), ironMat);
    kBrace.position.set(px, 2.16, 0.88);
    kBrace.rotation.x = 0.72;
    g.add(kBrace);
  }

  // Central Gable Pediment + Station Clock
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-1.05, 0);
  gableShape.lineTo(1.05, 0);
  gableShape.lineTo(0, 0.92);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.42, bevelEnabled: false });
  gableGeo.translate(0, 0, -0.21);
  const gable = new THREE.Mesh(gableGeo, depotWall);
  gable.position.set(0, 2.42, 0.72);
  g.add(gable);
  // Gable roof trim
  for (const sx of [-1, 1]) {
    const rTrim = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 0.56), m.roofSlate);
    rTrim.position.set(sx * 0.54, 2.9, 0.74);
    rTrim.rotation.z = sx * -0.72;
    g.add(rTrim);
  }
  // Brass clock bezel & crisp canvas dial
  const clockBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 14), m.hayGold);
  clockBezel.rotation.x = Math.PI / 2;
  clockBezel.position.set(0, 2.76, 0.96);
  g.add(clockBezel);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.27, 16),
    new THREE.MeshStandardMaterial({ map: makeClockFaceTexture(), roughness: 0.35 })
  );
  clockFace.position.set(0, 2.76, 1.03);
  g.add(clockFace);

  // Station Name Sign ("SUNNYVALE")
  const stTex = makeWoodPlaqueTexture('station_sign', 'SUNNYVALE', 'STATION', '#1e3a5f', '#fef3c7', '#fff8e1', '#fde047');
  const stBoard = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.44, 0.08), m.woodDark);
  stBoard.position.set(0, 2.18, 1.24);
  g.add(stBoard);
  const stFace = new THREE.Mesh(
    new THREE.PlaneGeometry(1.82, 0.36),
    new THREE.MeshStandardMaterial({ map: stTex, roughness: 0.65 })
  );
  stFace.position.set(0, 2.18, 1.285);
  g.add(stFace);

  // Two cozy passenger benches on platform
  for (const bx of [-1.52, 1.52]) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0.28, 0.88);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.34), m.woodLight);
    seat.position.y = 0.24;
    bench.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.28, 0.05), m.woodLight);
    back.position.set(0, 0.44, -0.14);
    back.rotation.x = -0.14;
    bench.add(back);
    for (const lx of [-0.38, 0.38]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.32), ironMat);
      leg.position.set(lx, 0.13, 0);
      bench.add(leg);
    }
    g.add(bench);
  }

  // Luggage & cargo crates stacked neatly on left end of platform
  addCrate(g, -2.76, 0.28, 0.56, m, 0.46, 0.36, 0.38, 0.18);
  const suitcase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.16), leatherMat);
  suitcase.position.set(-2.68, 0.77, 0.56);
  suitcase.rotation.y = -0.25;
  g.add(suitcase);
  const sHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.04), m.hayGold);
  sHandle.position.set(-2.68, 0.92, 0.56);
  g.add(sHandle);

  // Directional signage post on right end of platform
  const dirPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.48, 6), ironMat);
  dirPost.position.set(2.82, 0.28 + 0.74, 0.56);
  g.add(dirPost);
  const arrow1Tex = makeWoodPlaqueTexture('dir_farm', '← FARM', undefined, '#fef3c7', '#78350f', '#1e293b');
  const arrow1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.22, 0.05),
    new THREE.MeshStandardMaterial({ map: arrow1Tex, roughness: 0.7 })
  );
  arrow1.position.set(2.58, 1.48, 0.58);
  g.add(arrow1);
  const arrow2Tex = makeWoodPlaqueTexture('dir_town', 'TOWN →', undefined, '#0d9488', '#fef3c7', '#ffffff');
  const arrow2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 0.22, 0.05),
    new THREE.MeshStandardMaterial({ map: arrow2Tex, roughness: 0.7 })
  );
  arrow2.position.set(2.96, 1.24, 0.58);
  g.add(arrow2);

  // Vintage lamp posts flanking both ends of the stone platform
  addLampPost(g, -2.98, 0.28, 1.18, m, 2.0);
  addLampPost(g, 2.98, 0.28, 1.18, m, 2.0);

  // Railway tracks: gravel ballast bed + 13 wooden sleepers + twin steel rails
  const ballast = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.06, 1.26), ballastMat);
  ballast.position.set(0, 0.03, 2.02);
  g.add(ballast);
  for (let i = 0; i < 13; i++) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 1.16), m.woodDark);
    tie.position.set(-3.48 + i * 0.58, 0.065, 2.02);
    g.add(tie);
  }
  for (const sz of [1.6, 2.44]) {
    const railBase = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.03, 0.09), ironMat);
    railBase.position.set(0, 0.1, sz);
    g.add(railBase);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.075, 0.06), railMat);
    rail.position.set(0, 0.14, sz);
    g.add(rail);
  }

  // Upgraded charming miniature railcar / locomotive resting cleanly on the rails
  const train = new THREE.Group();
  train.position.set(0, 0.18, 2.02);
  // Wheels
  for (const wx of [-0.52, 0.0, 0.52]) {
    for (const wz of [-0.42, 0.42]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 9), railMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.16, wz);
      train.add(wheel);
    }
  }
  const cart = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.34, 1.02), awningRed);
  cart.position.set(0, 0.38, 0);
  train.add(cart);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.82, 0.92), dinerTeal);
  cab.position.set(-0.36, 0.92, 0);
  train.add(cab);
  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.1, 1.04), ironMat);
  cabRoof.position.set(-0.36, 1.36, 0);
  train.add(cabRoof);
  // Glowing cab window
  const cabWin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.95), m.windowGlow);
  cabWin.position.set(-0.36, 1.02, 0);
  train.add(cabWin);
  // Engine nose boiler, brass smokestack & warm headlamp
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.68, 9), ironMat);
  boiler.rotation.z = Math.PI / 2;
  boiler.position.set(0.36, 0.72, 0);
  train.add(boiler);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.075, 0.42, 7), m.hayGold);
  stack.position.set(0.56, 1.06, 0);
  train.add(stack);
  const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 6), m.lanternBulb);
  headlamp.position.set(0.74, 0.78, 0);
  train.add(headlamp);
  addWarmGlowHalo(train, 0.84, 0.78, 0, 0.72);
  // Cowcatcher nose
  const catcher = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.28, 4), ironMat);
  catcher.rotation.z = -Math.PI / 2;
  catcher.rotation.x = Math.PI / 4;
  catcher.position.set(0.94, 0.26, 0);
  train.add(catcher);
  g.add(train);

  g.userData.special = 'town';
  enableShadows(g);
  return g;
}

export function buildBankKiosk(m: FarmMaterials): THREE.Group {
  const g = new THREE.Group();

  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xfbf5e6,
    roughness: 0.42,
    metalness: 0.05,
  });
  const emeraldMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f766e,
    roughness: 0.35,
    metalness: 0.12,
    clearcoat: 0.35,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5b942,
    roughness: 0.25,
    metalness: 0.85,
    emissive: 0x8a5a00,
    emissiveIntensity: 0.22,
  });
  const signGlowMat = new THREE.MeshStandardMaterial({
    color: 0x115e59,
    roughness: 0.3,
    metalness: 0.2,
    emissive: 0x0f766e,
    emissiveIntensity: 0.25,
  });

  // Stepped marble plinth
  const baseStep1 = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.18, 2.25), m.stone);
  baseStep1.position.set(0, 0.09, 0);
  g.add(baseStep1);
  const baseStep2 = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.14, 1.98), marbleMat);
  baseStep2.position.set(0, 0.25, 0);
  g.add(baseStep2);

  // Main kiosk hall
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 1.48), marbleMat);
  body.position.set(0, 1.09, -0.06);
  g.add(body);

  // Emerald teller awning strip & dark counter window
  const windowFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 0.08), goldMat);
  windowFrame.position.set(0, 1.15, 0.68);
  g.add(windowFrame);
  const windowGlass = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.54, 0.06), m.windowGlow);
  windowGlass.position.set(0, 1.15, 0.71);
  g.add(windowGlass);

  // Teller counter ledge
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.12, 0.32), marbleMat);
  counter.position.set(0, 0.84, 0.76);
  g.add(counter);

  // 4 Classical front & corner pillars
  for (const px of [-0.94, -0.62, 0.62, 0.94]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 1.55, 12), marbleMat);
    col.position.set(px, 1.09, 0.72);
    g.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.22), goldMat);
    cap.position.set(px, 1.88, 0.72);
    g.add(cap);
  }

  // Cornice & fascia sign board
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.2, 1.88), emeraldMat);
  cornice.position.set(0, 1.98, 0.08);
  g.add(cornice);

  const signBack = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.42, 0.12), signGlowMat);
  signBack.position.set(0, 2.28, 0.76);
  g.add(signBack);
  const signTrim = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.48, 0.07), goldMat);
  signTrim.position.set(0, 2.28, 0.74);
  g.add(signTrim);

  // Triangular pediment roof + emerald mini dome
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.26, 0);
  roofShape.lineTo(1.26, 0);
  roofShape.lineTo(0, 0.62);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 1.72, bevelEnabled: false });
  const pediment = new THREE.Mesh(roofGeo, emeraldMat);
  pediment.position.set(0, 2.08, -0.78);
  g.add(pediment);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    emeraldMat
  );
  dome.position.set(0, 2.38, -0.05);
  g.add(dome);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.36, 10), goldMat);
  spire.position.set(0, 3.06, -0.05);
  g.add(spire);

  // Giant golden spinning-style coin emblem on top front
  const coinDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 22), goldMat);
  coinDisc.rotation.x = Math.PI / 2;
  coinDisc.position.set(0, 2.48, 0.96);
  g.add(coinDisc);
  const coinRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 8, 20), marbleMat);
  coinRing.position.set(0, 2.48, 1.0);
  g.add(coinRing);

  // Warm brass side lanterns with cages & soft glow halos
  for (const lx of [-1.1, 1.1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), goldMat);
    arm.position.set(lx * 0.92, 1.62, 0.76);
    g.add(arm);
    addHangingLantern(g, lx, 1.62, 0.78, m, { chainLen: 0.05, scale: 0.78, withHalo: true });
  }

  // Framed glowing side windows
  for (const sx of [-1, 1]) {
    addFramedWindow(g, sx * 1.07, 1.24, -0.06, 0.46, 0.48, m, {
      rotY: sx > 0 ? Math.PI / 2 : -Math.PI / 2,
      frameMat: goldMat,
    });
  }

  // Flanking potted greenery on front marble apron
  addPottedPlant(g, -1.24, 0, 1.02, m, 0xf5b942, 0.78);
  addPottedPlant(g, 1.24, 0, 1.02, m, 0xf5b942, 0.78);

  g.userData.special = 'bank';
  enableShadows(g);
  return g;
}

/**
 * Builds a cozy low-poly arched timber-and-stone road bridge centered at local X = 0, Z = 0.
 * Deck surface aligns tangentially flush with `baseRoadY` at x = ±spanLen / 2 and arches
 * smoothly over the stream channel using the shared `getRoadDeckY` / `getRoadDeckSlope` helpers.
 */
export function buildRoadBridge(
  m: FarmMaterials,
  spanLen = BRIDGE_SPAN_LEN,
  roadWidth = ROAD_WORLD_WIDTH,
  baseRoadY = ROAD_BASE_Y,
  archHeight = BRIDGE_ARCH_HEIGHT
): THREE.Group {
  const g = new THREE.Group();
  const half = spanLen / 2;
  const deckW = roadWidth + 0.16;
  const deckThick = 0.16;
  const deckLocalY = (lx: number) => getRoadDeckY(lx, 0, spanLen, baseRoadY, archHeight);
  const deckLocalSlope = (lx: number) => getRoadDeckSlope(lx, 0, spanLen, archHeight);

  // 1. Stone bank abutments & flared wing walls anchoring flush to both road banks
  [-1, 1].forEach((end) => {
    const ax = end * (half - 0.18);
    // Broad stone foundation slab under deck entry
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, deckW + 0.75), m.stoneDark);
    base.position.set(ax, baseRoadY - 0.28, 0);
    g.add(base);

    // Subtle stone threshold cap flush with road surface so wheels transition seamlessly
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, deckW + 0.55), m.stone);
    cap.position.set(end * (half + 0.12), baseRoadY - 0.035, 0);
    g.add(cap);

    // Flared low stone wing walls & coping stones on north/south corners
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.62, 0.34), m.stone);
      wing.position.set(end * (half - 0.05), baseRoadY + 0.14, side * (deckW / 2 + 0.24));
      wing.rotation.y = end * side * -0.22;
      g.add(wing);

      const wingCap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.1, 0.4), m.stoneDark);
      wingCap.position.set(end * (half - 0.05), baseRoadY + 0.48, side * (deckW / 2 + 0.24));
      wingCap.rotation.y = end * side * -0.22;
      g.add(wingCap);

      // Anchor stone pier block supporting corner lantern post
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.92, 0.46), m.stoneDark);
      pier.position.set(end * (half - 0.16), baseRoadY + 0.16, side * (deckW / 2 + 0.2));
      g.add(pier);
      const pierCap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.54), m.stone);
      pierCap.position.set(end * (half - 0.16), baseRoadY + 0.66, side * (deckW / 2 + 0.2));
      g.add(pierCap);
    });
  });

  // 2. Submerged stone footings & sturdy timber support pillars directly inside the stream channel
  const pillarXs = [-1.35, 1.35];
  pillarXs.forEach((px) => {
    const pyTop = deckLocalY(px) - deckThick - 0.02;
    const pillarBottom = -0.48;
    const pillarH = pyTop - pillarBottom;
    // Cross-beam tie resting underneath the deck stringers
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, deckW + 0.36), m.woodDark);
    crossBeam.position.set(px, pyTop - 0.06, 0);
    g.add(crossBeam);

    [-1, 0, 1].forEach((sz) => {
      const pz = sz * (deckW * 0.42);
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, pillarH, 8), m.woodDark);
      piling.position.set(px, pillarBottom + pillarH / 2, pz);
      g.add(piling);

      // Iron reinforcement band wrapping each timber piling
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.08, 8), m.metalDark);
      band.position.set(px, Math.max(0.12, pyTop - 0.28), pz);
      g.add(band);

      // Mossy stone footing collar emerging slightly above the waterline
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.24, 8), m.stoneDark);
      collar.position.set(px, 0.0, pz);
      g.add(collar);
    });

    // Diagonal brace connecting outer pilings beneath the bridge deck
    [-1, 1].forEach((dir) => {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.1), m.wood);
      brace.position.set(px, Math.max(0.16, pyTop - 0.38), dir * (deckW * 0.21));
      brace.rotation.x = dir * 0.92;
      g.add(brace);
    });
  });

  // 3. Arched structural timber stringers beneath the plank deck
  const segCount = 24;
  const segLen = spanLen / segCount;
  for (let i = 0; i < segCount; i++) {
    const x0 = -half + i * segLen;
    const x1 = x0 + segLen;
    const xm = (x0 + x1) / 2;
    const y0 = deckLocalY(x0);
    const y1 = deckLocalY(x1);
    const ym = (y0 + y1) / 2;
    const chord = Math.hypot(segLen, y1 - y0);
    const ang = Math.atan2(y1 - y0, segLen);

    [-1, 0, 1].forEach((beamIdx) => {
      const bz = beamIdx * (deckW * 0.42);
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(chord + 0.04, beamIdx === 0 ? 0.18 : 0.24, beamIdx === 0 ? 0.2 : 0.24),
        m.woodDark
      );
      beam.position.set(xm, ym - 0.21, bz);
      beam.rotation.z = ang;
      g.add(beam);
    });
  }

  // 4. Slightly staggered low-poly wooden deck planks following the smooth cosine arch
  const plankCount = 28;
  const plankPitch = spanLen / plankCount;
  const woodPool = [m.wood, m.woodLight, m.woodDark];
  for (let i = 0; i < plankCount; i++) {
    const px = -half + (i + 0.5) * plankPitch;
    const py = deckLocalY(px);
    const slope = deckLocalSlope(px);
    const ang = Math.atan(slope);
    const staggerZ = ((i % 3) - 1) * 0.035;
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(plankPitch * 0.89, 0.09, deckW + (i % 2 === 0 ? 0.12 : 0.04)),
      woodPool[(i * 7 + (i % 2)) % 3]
    );
    plank.position.set(px, py - 0.042, staggerZ);
    plank.rotation.z = ang;
    g.add(plank);
  }

  // 5. Timber curb rails (wheel guards) & side balustrades with diagonal cross-bracing
  const postCount = 7;
  const postXs: number[] = [];
  for (let i = 0; i < postCount; i++) {
    const t = i / (postCount - 1);
    postXs.push(-(half - 0.42) + t * (spanLen - 0.84));
  }

  [-1, 1].forEach((side) => {
    const railZ = side * (deckW / 2 + 0.09);

    // Timber curb guard hugging deck edge
    for (let i = 0; i < segCount; i++) {
      const x0 = -half + i * segLen;
      const x1 = x0 + segLen;
      const xm = (x0 + x1) / 2;
      const y0 = deckLocalY(x0);
      const y1 = deckLocalY(x1);
      const chord = Math.hypot(segLen, y1 - y0);
      const ang = Math.atan2(y1 - y0, segLen);
      const curb = new THREE.Mesh(new THREE.BoxGeometry(chord + 0.03, 0.14, 0.16), m.woodDark);
      curb.position.set(xm, (y0 + y1) / 2 + 0.05, railZ);
      curb.rotation.z = ang;
      g.add(curb);
    }

    // Vertical railing posts + cap blocks
    postXs.forEach((px, idx) => {
      const py = deckLocalY(px);
      const isEnd = idx === 0 || idx === postXs.length - 1;
      const postH = isEnd ? 0.96 : 0.78;
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(isEnd ? 0.18 : 0.14, postH, isEnd ? 0.18 : 0.14),
        isEnd ? m.woodDark : m.wood
      );
      post.position.set(px, py + postH / 2 - 0.02, railZ);
      g.add(post);

      const postCap = new THREE.Mesh(
        new THREE.BoxGeometry(isEnd ? 0.24 : 0.19, 0.07, isEnd ? 0.24 : 0.19),
        m.woodDark
      );
      postCap.position.set(px, py + postH, railZ);
      g.add(postCap);
    });

    // Upper handrail, mid rail & diagonal X cross-bracing between adjacent posts
    for (let i = 0; i < postXs.length - 1; i++) {
      const x0 = postXs[i];
      const x1 = postXs[i + 1];
      const xm = (x0 + x1) / 2;
      const y0 = deckLocalY(x0);
      const y1 = deckLocalY(x1);
      const ym = (y0 + y1) / 2;
      const chord = Math.hypot(x1 - x0, y1 - y0);
      const ang = Math.atan2(y1 - y0, x1 - x0);

      const topRail = new THREE.Mesh(new THREE.BoxGeometry(chord + 0.06, 0.095, 0.13), m.woodDark);
      topRail.position.set(xm, ym + 0.72, railZ);
      topRail.rotation.z = ang;
      g.add(topRail);

      const midRail = new THREE.Mesh(new THREE.BoxGeometry(chord + 0.02, 0.065, 0.08), m.wood);
      midRail.position.set(xm, ym + 0.38, railZ);
      midRail.rotation.z = ang;
      g.add(midRail);

      // Diagonal timber cross-brace inside each railing bay
      const diagLen = Math.hypot(x1 - x0 - 0.12, 0.56);
      const diagAng = Math.atan2(0.56, x1 - x0 - 0.12);
      const d1 = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.055, 0.05), m.woodLight);
      d1.position.set(xm, ym + 0.38, railZ);
      d1.rotation.z = ang + diagAng;
      g.add(d1);
      const d2 = new THREE.Mesh(new THREE.BoxGeometry(diagLen, 0.055, 0.05), m.woodLight);
      d2.position.set(xm, ym + 0.38, railZ);
      d2.rotation.z = ang - diagAng;
      g.add(d2);
    }

    // 4 Vintage corner iron lantern posts with warm hanging lanterns
    [-1, 1].forEach((end) => {
      const lx = end * (half - 0.16);
      const lz = side * (deckW / 2 + 0.2);
      const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.92, 6), m.metalDark);
      lampPost.position.set(lx, baseRoadY + 1.15, lz);
      g.add(lampPost);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.24), m.metalDark);
      arm.position.set(lx, baseRoadY + 1.58, lz - side * 0.11);
      g.add(arm);
      addHangingLantern(g, lx, baseRoadY + 1.56, lz - side * 0.2, m, {
        chainLen: 0.08,
        scale: 0.72,
        withHalo: true,
      });
    });
  });

  enableShadows(g);
  return g;
}


