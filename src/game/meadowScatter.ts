import * as THREE from 'three';
import type { GraphicsQuality } from './graphics';

export interface OccupiedTileRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface MeadowScatterOptions {
  gridW: number;
  gridH: number;
  tileSize: number;
  originX: number;
  originZ: number;
  roadZ: number;
  southFarmMaxZ?: number;
  drivewayX: number;
  drivewayZMin: number;
  pondCenter: { x: number; z: number; rx: number; rz: number };
  streamCenter: { x: number; z: number; width: number; length: number; rotY: number };
  avoidSpots: Array<{ x: number; z: number; r: number }>;
  quality: GraphicsQuality;
}

export interface MeadowScatterSystem {
  group: THREE.Group;
  setWindTime: (time: number) => void;
  setSunDir: (dir: THREE.Vector3) => void;
  setRainWetness: (wetness: number) => void;
  setQuality: (quality: GraphicsQuality) => void;
  updateFarmOccupancy: (occupied: OccupiedTileRect[]) => void;
  dispose: () => void;
}

// =========================================================================
// World-space dual-scale PBR grass shader (4K-tier crispness + zero tiling)
// =========================================================================
export function applyGrassGroundShader(
  mat: THREE.MeshStandardMaterial,
  opts?: { macroStrength?: number; microDetail?: number; tileScale?: number }
): { setRainWetness: (w: number) => void } {
  const uniforms = {
    uGrassRain: { value: 0.0 },
    uMacroStrength: { value: opts?.macroStrength ?? 0.24 },
    uMicroDetail: { value: opts?.microDetail ?? 0.34 },
    uTileScale: { value: opts?.tileScale ?? 0.1 }, // 1 / 10m per texture tile
  };

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassRain = uniforms.uGrassRain;
    shader.uniforms.uMacroStrength = uniforms.uMacroStrength;
    shader.uniforms.uMicroDetail = uniforms.uMicroDetail;
    shader.uniforms.uTileScale = uniforms.uTileScale;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vGrassWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vec4 gWorldPos = modelMatrix * vec4(transformed, 1.0);
vGrassWorldPos = gWorldPos.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vGrassWorldPos;
uniform float uGrassRain;
uniform float uMacroStrength;
uniform float uMicroDetail;
uniform float uTileScale;

float gHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float gValueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = gHash21(i);
  float b = gHash21(i + vec2(1.0, 0.0));
  float c = gHash21(i + vec2(0.0, 1.0));
  float d = gHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float gFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += gValueNoise(p) * a;
    p = p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}`
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
  vec2 baseUv = vGrassWorldPos.xz * uTileScale;
  vec4 sampledBase = texture2D( map, baseUv );
  // Rotated high-frequency micro-layer for crisp 4K-tier grass blades close-up
  mat2 gRot = mat2(0.80, -0.60, 0.60, 0.80);
  vec2 microUv = (gRot * vGrassWorldPos.xz) * (uTileScale * 2.75) + vec2(0.37, 0.61);
  vec4 sampledMicro = texture2D( map, microUv );
  // Subtle large-scale meadow patches break up any repetition from high orbit
  float macroPatch = gFbm(vGrassWorldPos.xz * 0.045);
  float cloverPatch = gFbm(vGrassWorldPos.xz * 0.13 + vec2(11.4, 5.2));
  vec3 meadowColor = mix(sampledBase.rgb, sampledMicro.rgb, uMicroDetail * 0.42);
  // Crisp micro contrast sharpening
  vec3 detailDiff = (sampledMicro.rgb - vec3(0.45, 0.62, 0.25)) * uMicroDetail * 0.28;
  meadowColor = clamp(meadowColor + detailDiff, 0.0, 1.0);
  // Lush emerald vs sunlit warm golden-green patches
  vec3 lushTint = vec3(0.84, 0.96, 0.78);
  vec3 warmTint = vec3(1.09, 1.04, 0.82);
  vec3 patchTint = mix(lushTint, warmTint, smoothstep(0.28, 0.74, macroPatch));
  // Subtle darker damp moss pockets
  float mossMix = smoothstep(0.66, 0.88, cloverPatch);
  patchTint = mix(patchTint, vec3(0.76, 0.90, 0.68), mossMix * 0.35);
  meadowColor *= mix(vec3(1.0), patchTint, uMacroStrength);
  // Slight darkening during rain saturation
  meadowColor *= mix(1.0, 0.82, uGrassRain);
  diffuseColor.rgb *= meadowColor;
#endif`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
// Dew/rain specular sheen & subtle organic variation across the meadow
float rVar = gValueNoise(vGrassWorldPos.xz * 0.22);
roughnessFactor = clamp(roughnessFactor * (0.9 + rVar * 0.18) - uGrassRain * 0.26, 0.28, 0.98);`
      );
  };

  mat.customProgramCacheKey = () =>
    `grass-4k-dual-${opts?.macroStrength ?? 0.24}-${opts?.microDetail ?? 0.34}-${opts?.tileScale ?? 0.1}`;

  return {
    setRainWetness: (w: number) => {
      uniforms.uGrassRain.value = THREE.MathUtils.clamp(w, 0, 1);
    },
  };
}

// =========================================================================
// Deterministic PRNG & Geometry Merge Utility (position + normal + color)
// =========================================================================
function seededRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface ColoredPart {
  geo: THREE.BufferGeometry;
  colorBot: THREE.Color;
  colorTop?: THREE.Color;
  minY?: number;
  maxY?: number;
}

function mergeColoredParts(parts: ColoredPart[]): THREE.BufferGeometry {
  let totalVerts = 0;
  const normalized = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    totalVerts += pos.count;
    return { g, p };
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const tmpColor = new THREE.Color();
  let offset = 0;

  for (const { g, p } of normalized) {
    const pos = g.getAttribute('position') as THREE.BufferAttribute;
    const norm = g.getAttribute('normal') as THREE.BufferAttribute;
    const minY = p.minY ?? 0;
    const maxY = p.maxY ?? 1;
    const span = Math.max(0.0001, maxY - minY);

    for (let i = 0; i < pos.count; i++) {
      const i3 = (offset + i) * 3;
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      positions[i3] = x;
      positions[i3 + 1] = y;
      positions[i3 + 2] = z;
      normals[i3] = norm.getX(i);
      normals[i3 + 1] = norm.getY(i);
      normals[i3 + 2] = norm.getZ(i);

      if (p.colorTop) {
        const t = THREE.MathUtils.clamp((y - minY) / span, 0, 1);
        tmpColor.copy(p.colorBot).lerp(p.colorTop, t);
      } else {
        tmpColor.copy(p.colorBot);
      }
      colors[i3] = tmpColor.r;
      colors[i3 + 1] = tmpColor.g;
      colors[i3 + 2] = tmpColor.b;
    }
    offset += pos.count;
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.computeBoundingSphere();
  return out;
}

/** Builds a single gracefully arched, tapered 3D grass blade */
function createCurvedBlade(
  width: number,
  height: number,
  arch: number,
  yaw: number,
  offsetX: number,
  offsetZ: number,
  segs = 3
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t * height - t * t * Math.abs(arch) * 0.12;
    const bend = t * t * arch;
    const halfW = width * 0.5 * (1 - Math.pow(t, 1.35));

    // Local blade coords (width along X, arch along Z)
    const lx0 = -halfW;
    const lx1 = halfW;
    const lz = bend;

    const wx0 = offsetX + lx0 * cy - lz * sy;
    const wz0 = offsetZ + lx0 * sy + lz * cy;
    const wx1 = offsetX + lx1 * cy - lz * sy;
    const wz1 = offsetZ + lx1 * sy + lz * cy;

    if (i < segs) {
      pos.push(wx0, y, wz0, wx1, y, wz1);
      uv.push(0, t, 1, t);
    } else {
      // Sharp tapered blade tip vertex
      const tx = offsetX - lz * sy;
      const tz = offsetZ + lz * cy;
      pos.push(tx, y, tz);
      uv.push(0.5, 1);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * 2;
    if (i < segs - 1) {
      idx.push(r0, r0 + 1, r0 + 2);
      idx.push(r0 + 1, r0 + 3, r0 + 2);
    } else {
      idx.push(r0, r0 + 1, r0 + 2);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 7-blade natural meadow grass tuft with dark root AO to bright golden-emerald tip */
function buildGrassTuftGeometry(): THREE.BufferGeometry {
  const specs: Array<[number, number, number, number, number, number]> = [
    [0.068, 0.42, 0.14, 0.0, 0.0, 0.0],
    [0.062, 0.36, 0.16, 1.05, 0.05, -0.04],
    [0.064, 0.40, 0.15, 2.15, -0.04, 0.05],
    [0.058, 0.31, 0.18, 3.25, -0.06, -0.04],
    [0.062, 0.38, 0.17, 4.35, 0.06, 0.04],
    [0.055, 0.28, 0.14, 5.25, -0.02, -0.07],
    [0.050, 0.46, 0.11, 2.75, 0.02, 0.01],
  ];
  const bot = new THREE.Color(0x285418);
  const top = new THREE.Color(0xa6e65c);
  const parts: ColoredPart[] = specs.map(([w, h, arch, yaw, ox, oz]) => ({
    geo: createCurvedBlade(w, h, arch, yaw, ox, oz, 3),
    colorBot: bot,
    colorTop: top,
    minY: 0,
    maxY: 0.46,
  }));
  const merged = mergeColoredParts(parts);
  parts.forEach((p) => p.geo.dispose());
  return merged;
}

/** Short lush clover + micro-blade cluster for border skirts & unoccupied inner tiles */
function buildCloverTuftGeometry(): THREE.BufferGeometry {
  const parts: ColoredPart[] = [];
  const leafDark = new THREE.Color(0x3a7a26);
  const leafBright = new THREE.Color(0x6ec042);

  // 3 low broad clover leaves
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3 + 0.3;
    const leaf = new THREE.CircleGeometry(0.095, 7);
    leaf.rotateX(-Math.PI / 2 + 0.22);
    leaf.rotateY(a);
    leaf.translate(Math.cos(a) * 0.075, 0.055 + (i % 2) * 0.015, Math.sin(a) * 0.075);
    parts.push({ geo: leaf, colorBot: leafDark, colorTop: leafBright, minY: 0, maxY: 0.1 });
  }
  // 4 short delicate grass shoots peeking around the clover
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.55;
    parts.push({
      geo: createCurvedBlade(0.044, 0.17 + (i % 2) * 0.05, 0.08, a, Math.cos(a) * 0.04, Math.sin(a) * 0.04, 2),
      colorBot: new THREE.Color(0x2d5e1b),
      colorTop: new THREE.Color(0x9be052),
      minY: 0,
      maxY: 0.22,
    });
  }
  const merged = mergeColoredParts(parts);
  parts.forEach((p) => p.geo.dispose());
  return merged;
}

/** Multi-part wildflower cluster (stems + petals + golden domed centers) */
function buildWildflowerGeometry(): THREE.BufferGeometry {
  const parts: ColoredPart[] = [];
  const stemColor = new THREE.Color(0x3f8426);
  const centerColor = new THREE.Color(0xf6b922);
  const petalWhite = new THREE.Color(0xffffff); // multiplied by per-instance tint!

  const blooms: Array<[number, number, number, number]> = [
    [0, 0, 0.29, 0.078],
    [0.085, 0.05, 0.22, 0.064],
    [-0.075, 0.065, 0.25, 0.068],
  ];
  for (const [bx, bz, h, pr] of blooms) {
    // Slender stem
    const stem = new THREE.CylinderGeometry(0.011, 0.014, h, 4);
    stem.translate(bx, h * 0.5, bz);
    parts.push({ geo: stem, colorBot: new THREE.Color(0x29541a), colorTop: stemColor, minY: 0, maxY: h });

    // 6-petal rosette
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI * 2) / 6;
      const pet = new THREE.SphereGeometry(pr * 0.52, 5, 4);
      pet.scale(1.35, 0.34, 0.72);
      pet.rotateY(-a);
      pet.translate(bx + Math.cos(a) * pr * 0.72, h + 0.01, bz + Math.sin(a) * pr * 0.72);
      parts.push({ geo: pet, colorBot: petalWhite });
    }
    // Warm golden heart disc
    const core = new THREE.SphereGeometry(pr * 0.42, 6, 4);
    core.scale(1, 0.55, 1);
    core.translate(bx, h + 0.018, bz);
    parts.push({ geo: core, colorBot: centerColor });
  }
  const merged = mergeColoredParts(parts);
  parts.forEach((p) => p.geo.dispose());
  return merged;
}

/** Upright tiered lavender / lupine floral spike */
function buildLavenderGeometry(): THREE.BufferGeometry {
  const parts: ColoredPart[] = [];
  const stems: Array<[number, number, number, number]> = [
    [0, 0, 0.50, 0.05],
    [0.08, 0.04, 0.40, -0.08],
    [-0.07, 0.05, 0.44, 0.11],
  ];
  for (const [sx, sz, h, lean] of stems) {
    const stem = new THREE.CylinderGeometry(0.01, 0.015, h, 4);
    stem.translate(0, h * 0.5, 0);
    stem.rotateZ(lean);
    stem.translate(sx, 0, sz);
    parts.push({
      geo: stem,
      colorBot: new THREE.Color(0x2d5e20),
      colorTop: new THREE.Color(0x558a3c),
      minY: 0,
      maxY: h,
    });
    // Stacked blossom buds
    for (let b = 0; b < 5; b++) {
      const t = b / 4;
      const by = h * (0.58 + t * 0.38);
      const r = 0.044 * (1 - t * 0.38);
      const bud = new THREE.OctahedronGeometry(r, 0);
      bud.scale(0.95, 1.35, 0.95);
      bud.translate(-Math.sin(lean) * by + sx, Math.cos(lean) * by, sz);
      parts.push({
        geo: bud,
        colorBot: new THREE.Color(0xd2c8ff),
        colorTop: new THREE.Color(0xffffff),
        minY: h * 0.55,
        maxY: h,
      });
    }
  }
  const merged = mergeColoredParts(parts);
  parts.forEach((p) => p.geo.dispose());
  return merged;
}

/** Graceful 6-frond arched woodland fern rosette */
function buildFernGeometry(): THREE.BufferGeometry {
  const parts: ColoredPart[] = [];
  for (let i = 0; i < 6; i++) {
    const yaw = (i * Math.PI * 2) / 6 + (i % 2) * 0.25;
    const len = 0.56 + (i % 2) * 0.16;
    const blade = createCurvedBlade(0.18, len, 0.34, yaw, 0, 0, 4);
    // Tilt fronds softly outward into rosette
    parts.push({
      geo: blade,
      colorBot: new THREE.Color(0x1f4c1a),
      colorTop: new THREE.Color(0x6ec244),
      minY: 0,
      maxY: len,
    });
  }
  const merged = mergeColoredParts(parts);
  parts.forEach((p) => p.geo.dispose());
  return merged;
}

/** Cute forest mushroom cluster (cream stalk + domed cap) */
function buildMushroomGeometry(): THREE.BufferGeometry {
  const parts: ColoredPart[] = [];
  const specs: Array<[number, number, number, number]> = [
    [0, 0, 0.16, 0.10],
    [0.10, 0.05, 0.11, 0.07],
  ];
  for (const [mx, mz, h, cr] of specs) {
    const stalk = new THREE.CylinderGeometry(cr * 0.34, cr * 0.44, h, 6);
    stalk.translate(mx, h * 0.5, mz);
    parts.push({ geo: stalk, colorBot: new THREE.Color(0xe6d6bc), colorTop: new THREE.Color(0xfff6e5), minY: 0, maxY: h });
    const cap = new THREE.SphereGeometry(cr, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.58);
    cap.scale(1.05, 0.72, 1.05);
    cap.translate(mx, h * 0.92, mz);
    parts.push({ geo: cap, colorBot: new THREE.Color(0xffffff) });
  }
  const merged = mergeColoredParts(parts);
  parts.forEach((p) => p.geo.dispose());
  return merged;
}

/** Pond-bank cattails / tall swaying reeds */
function buildReedGeometry(): THREE.BufferGeometry {
  const parts: ColoredPart[] = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + 0.3;
    const h = 0.85 + (i % 2) * 0.25;
    parts.push({
      geo: createCurvedBlade(0.065, h, 0.22, a, Math.cos(a) * 0.06, Math.sin(a) * 0.06, 3),
      colorBot: new THREE.Color(0x28541c),
      colorTop: new THREE.Color(0x7ca644),
      minY: 0,
      maxY: h,
    });
  }
  // 2 velvety cattail stalks with brown seed heads
  const cattails: Array<[number, number, number]> = [
    [0.03, 0.02, 1.15],
    [-0.08, -0.04, 0.96],
  ];
  for (const [cx, cz, h] of cattails) {
    const stalk = new THREE.CylinderGeometry(0.014, 0.018, h, 5);
    stalk.translate(cx, h * 0.5, cz);
    parts.push({ geo: stalk, colorBot: new THREE.Color(0x3a6424), colorTop: new THREE.Color(0x6e8c38), minY: 0, maxY: h });
    const head = new THREE.CapsuleGeometry(0.038, 0.16, 4, 7);
    head.translate(cx, h - 0.18, cz);
    parts.push({ geo: head, colorBot: new THREE.Color(0x4b2a14), colorTop: new THREE.Color(0x6e3e1e), minY: h - 0.3, maxY: h });
  }
  const merged = mergeColoredParts(parts);
  parts.forEach((p) => p.geo.dispose());
  return merged;
}

/** Smooth river pebble geometry */
function buildPebbleGeometry(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.18, 1);
  g.scale(1.25, 0.52, 0.96);
  g.translate(0, 0.045, 0);
  g.computeVertexNormals();
  return g;
}

/** Larger mossy field boulder */
function buildBoulderGeometry(): THREE.BufferGeometry {
  const g = new THREE.DodecahedronGeometry(0.45, 1);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.88 + 0.22 * Math.sin(x * 5.2 + z * 3.7) * Math.cos(y * 4.1);
    pos.setXYZ(i, x * n * 1.15, Math.max(-0.18, y * n * 0.68), z * n);
  }
  g.translate(0, 0.16, 0);
  g.computeVertexNormals();
  return g;
}

// =========================================================================
// Wind-swaying PBR foliage material via onBeforeCompile
// =========================================================================
function createWindFoliageMaterial(
  windUniforms: { uWindTime: { value: number }; uWindStrength: { value: number }; uSunDir: { value: THREE.Vector3 } },
  opts: { sway: number; roughness: number; translucency: number; cacheKey: string }
): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: opts.roughness,
    metalness: 0.0,
    side: THREE.DoubleSide,
    envMapIntensity: 0.65,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniforms.uWindTime;
    shader.uniforms.uWindStrength = windUniforms.uWindStrength;
    shader.uniforms.uSunDir = windUniforms.uSunDir;
    shader.uniforms.uSway = { value: opts.sway };
    shader.uniforms.uTrans = { value: opts.translucency };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWindTime;
uniform float uWindStrength;
uniform float uSway;
varying float vBladeTip;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float bH = clamp(position.y, 0.0, 1.2);
vBladeTip = clamp(position.y * 2.2, 0.0, 1.0);
vec3 instOrigin = vec3(0.0);
#ifdef USE_INSTANCING
  instOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
#endif
float wave = sin(uWindTime * 1.65 + instOrigin.x * 0.24 + instOrigin.z * 0.19)
           + 0.45 * sin(uWindTime * 3.1 + instOrigin.x * 0.62 - instOrigin.z * 0.44);
float bend = wave * uSway * uWindStrength * (bH * bH);
transformed.x += bend;
transformed.z += bend * 0.48;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uSunDir;
uniform float uTrans;
varying float vBladeTip;`
      )
      .replace(
        '#include <opaque_fragment>',
        `// Warm sunlit subsurface translucency on blade tips & petals
float sunLift = max(0.0, uSunDir.y * 0.8 + 0.25);
outgoingLight += diffuseColor.rgb * vec3(0.95, 1.0, 0.55) * (vBladeTip * uTrans * sunLift);
#include <opaque_fragment>`
      );
  };
  mat.customProgramCacheKey = () => `meadow-wind-${opts.cacheKey}`;
  return mat;
}

// =========================================================================
// Main Factory
// =========================================================================
export function createMeadowScatter(options: MeadowScatterOptions): MeadowScatterSystem {
  const group = new THREE.Group();
  group.name = 'meadow_scatter';

  const rand = seededRand(8821);
  const windUniforms = {
    uWindTime: { value: 0 },
    uWindStrength: { value: 1.0 },
    uSunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
  };

  const {
    gridW,
    gridH,
    tileSize,
    originX,
    originZ,
    roadZ,
    southFarmMaxZ,
    drivewayX,
    drivewayZMin,
    pondCenter,
    streamCenter,
    avoidSpots,
  } = options;

  const farmMinX = originX;
  const farmMaxX = originX + gridW * tileSize;
  const farmMinZ = originZ;
  const farmMaxZ = originZ + gridH * tileSize;

  const cosS = Math.cos(streamCenter.rotY);
  const sinS = Math.sin(streamCenter.rotY);

  const isInPondWater = (x: number, z: number, pad = 0): boolean => {
    const dx = (x - pondCenter.x) / (pondCenter.rx + pad);
    const dz = (z - pondCenter.z) / (pondCenter.rz + pad);
    return dx * dx + dz * dz < 1.0;
  };

  const isOnPondBank = (x: number, z: number): boolean => {
    return !isInPondWater(x, z, -0.35) && isInPondWater(x, z, 2.2);
  };

  const isInStream = (x: number, z: number, pad = 0): boolean => {
    const dx = x - streamCenter.x;
    const dz = z - streamCenter.z;
    const lx = dx * cosS - dz * sinS;
    const lz = dx * sinS + dz * cosS;
    return Math.abs(lx) < streamCenter.width * 0.5 + pad && Math.abs(lz) < streamCenter.length * 0.5 + pad;
  };

  const isOnRoad = (x: number, z: number, pad = 0.25): boolean => {
    if (Math.abs(x) < 75 && z > roadZ - 1.28 - pad && z < roadZ + 1.28 + pad) return true;
    // Driveway from front arch to road
    if (Math.abs(x - drivewayX) < 1.28 + pad && z > drivewayZMin - 0.15 && z < roadZ + 0.35) return true;
    return false;
  };

  const isInAvoidSpot = (x: number, z: number, pad = 0): boolean => {
    for (const s of avoidSpots) {
      const dx = x - s.x;
      const dz = z - s.z;
      const rr = s.r + pad;
      if (dx * dx + dz * dz < rr * rr) return true;
    }
    return false;
  };

  const isInsidePlayable = (x: number, z: number, margin = 0.2): boolean => {
    if (x > farmMinX + margin && x < farmMaxX - margin && z > farmMinZ + margin && z < farmMaxZ - margin) {
      return true;
    }
    // Always exclude the dirt road strip & curbs so wild grass tufts never poke through the road
    if (Math.abs(z - roadZ) < 1.65) {
      return true;
    }
    if (
      southFarmMaxZ !== undefined &&
      x > farmMinX + margin &&
      x < farmMaxX - margin &&
      z > roadZ + 1.25 &&
      z < southFarmMaxZ + margin
    ) {
      return true;
    }
    return false;
  };

  const isOuterValid = (x: number, z: number): boolean => {
    if (isInsidePlayable(x, z, 0.05)) return false;
    if (isOnRoad(x, z, 0.22)) return false;
    if (isInPondWater(x, z, 0.15)) return false;
    if (isInStream(x, z, 0.12)) return false;
    if (isInAvoidSpot(x, z, 0.15)) return false;
    return true;
  };

  // Materials (reused across instanced meshes -> minimal draw calls!)
  const grassMat = createWindFoliageMaterial(windUniforms, {
    sway: 0.22,
    roughness: 0.64,
    translucency: 0.20,
    cacheKey: 'grass',
  });
  const flowerMat = createWindFoliageMaterial(windUniforms, {
    sway: 0.28,
    roughness: 0.68,
    translucency: 0.14,
    cacheKey: 'flower',
  });
  const reedMat = createWindFoliageMaterial(windUniforms, {
    sway: 0.14,
    roughness: 0.72,
    translucency: 0.12,
    cacheKey: 'reed',
  });
  const fernMat = createWindFoliageMaterial(windUniforms, {
    sway: 0.12,
    roughness: 0.66,
    translucency: 0.15,
    cacheKey: 'fern',
  });
  const mushroomMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.58,
    metalness: 0.0,
  });
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
  });
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0x8f948c,
    roughness: 0.88,
    metalness: 0.02,
  });

  // Geometries
  const grassGeo = buildGrassTuftGeometry();
  const cloverGeo = buildCloverTuftGeometry();
  const flowerGeo = buildWildflowerGeometry();
  const lavenderGeo = buildLavenderGeometry();
  const fernGeo = buildFernGeometry();
  const mushroomGeo = buildMushroomGeometry();
  const reedGeo = buildReedGeometry();
  const pebbleGeo = buildPebbleGeometry();
  const boulderGeo = buildBoulderGeometry();

  const _dummy = new THREE.Object3D();
  const _col = new THREE.Color();
  const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  const createMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, count: number, castShadow = false) => {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
    return m;
  };

  // =========================================================================
  // 1. OUTER TALL 3D GRASS TUFTS (2,400 instances)
  // =========================================================================
  const MAX_GRASS = 2400;
  const grassMesh = createMesh(grassGeo, grassMat, MAX_GRASS, false);
  const grassPalette = [0x8cd952, 0x76c442, 0xa2e05c, 0x62b03e, 0x99cc4c, 0x71bd52];
  let gIdx = 0;

  // A) Lush skirt hugging the farm border & road shoulders (high visual impact!)
  for (let i = 0; i < 620 && gIdx < MAX_GRASS; i++) {
    let x = 0;
    let z = 0;
    const edge = i % 4;
    if (edge === 0) {
      x = farmMinX - 0.15 - rand() * 3.8;
      z = farmMinZ - 2.0 + rand() * (gridH * tileSize + 4.0);
    } else if (edge === 1) {
      x = farmMaxX + 0.15 + rand() * 3.8;
      z = farmMinZ - 2.0 + rand() * (gridH * tileSize + 4.0);
    } else if (edge === 2) {
      x = farmMinX - 3.5 + rand() * (gridW * tileSize + 7.0);
      z = farmMinZ - 0.15 - rand() * 4.2;
    } else {
      // South road shoulders (just north and south of dirt road)
      x = -24 + rand() * 48;
      z = rand() > 0.45 ? roadZ + 1.38 + rand() * 3.2 : roadZ - 1.38 - rand() * 0.45;
    }
    if (!isOuterValid(x, z)) continue;
    _dummy.position.set(x, -0.02, z);
    _dummy.rotation.set((rand() - 0.5) * 0.12, rand() * Math.PI * 2, (rand() - 0.5) * 0.12);
    const s = 0.78 + rand() * 0.72;
    _dummy.scale.set(s, s * (0.85 + rand() * 0.35), s);
    _dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx, _dummy.matrix);
    _col.setHex(grassPalette[Math.floor(rand() * grassPalette.length)]);
    grassMesh.setColorAt(gIdx, _col);
    gIdx++;
  }

  // B) Wide sweeping meadow ring around the entire farm, pond, brook, and groves
  let tries = 0;
  while (gIdx < MAX_GRASS && tries < MAX_GRASS * 5) {
    tries++;
    const angle = rand() * Math.PI * 2;
    const rad = 14.2 + Math.pow(rand(), 0.78) * 32.0;
    const x = Math.cos(angle) * rad * 1.15;
    const z = Math.sin(angle) * rad;
    if (!isOuterValid(x, z)) continue;
    // Extra lush density along pond/stream edges
    const nearWater = isOnPondBank(x, z) || isInStream(x, z, 2.2);
    _dummy.position.set(x, -0.02, z);
    _dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    const s = nearWater ? 1.05 + rand() * 0.85 : 0.72 + rand() * 0.85;
    _dummy.scale.set(s, s * (0.8 + rand() * 0.48), s);
    _dummy.updateMatrix();
    grassMesh.setMatrixAt(gIdx, _dummy.matrix);
    _col.setHex(grassPalette[Math.floor(rand() * grassPalette.length)]);
    grassMesh.setColorAt(gIdx, _col);
    gIdx++;
  }
  grassMesh.count = gIdx;
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;

  // =========================================================================
  // 2. OUTER CLOVER & SHORT GRASS SKIRT (900 instances)
  // =========================================================================
  const MAX_CLOVER = 900;
  const cloverMesh = createMesh(cloverGeo, grassMat, MAX_CLOVER, false);
  let cIdx = 0;
  tries = 0;
  while (cIdx < MAX_CLOVER && tries < MAX_CLOVER * 6) {
    tries++;
    const useShoulder = cIdx < 360;
    let x = 0;
    let z = 0;
    if (useShoulder) {
      const side = cIdx % 4;
      if (side === 0) {
        x = farmMinX - 0.05 - rand() * 2.4;
        z = farmMinZ - 1.2 + rand() * (gridH * tileSize + 2.4);
      } else if (side === 1) {
        x = farmMaxX + 0.05 + rand() * 2.4;
        z = farmMinZ - 1.2 + rand() * (gridH * tileSize + 2.4);
      } else if (side === 2) {
        x = farmMinX - 2.0 + rand() * (gridW * tileSize + 4.0);
        z = farmMinZ - 0.05 - rand() * 2.6;
      } else {
        x = -20 + rand() * 40;
        z = rand() > 0.5 ? roadZ + 1.32 + rand() * 1.4 : roadZ - 1.32 - rand() * 0.6;
      }
    } else {
      const a = rand() * Math.PI * 2;
      const r = 14.3 + rand() * 24;
      x = Math.cos(a) * r * 1.1;
      z = Math.sin(a) * r;
    }
    if (!isOuterValid(x, z)) continue;
    _dummy.position.set(x, -0.015, z);
    _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.8 + rand() * 0.7;
    _dummy.scale.set(s, s, s);
    _dummy.updateMatrix();
    cloverMesh.setMatrixAt(cIdx, _dummy.matrix);
    _col.setHex(grassPalette[Math.floor(rand() * grassPalette.length)]);
    cloverMesh.setColorAt(cIdx, _col);
    cIdx++;
  }
  cloverMesh.count = cIdx;
  cloverMesh.instanceMatrix.needsUpdate = true;
  if (cloverMesh.instanceColor) cloverMesh.instanceColor.needsUpdate = true;

  // =========================================================================
  // 3. OUTER WILDFLOWER CLUSTERS (620 instances — daisies, buttercups, cosmos, forget-me-nots)
  // =========================================================================
  const MAX_FLOWERS = 620;
  const flowerMesh = createMesh(flowerGeo, flowerMat, MAX_FLOWERS, false);
  const flowerPalette = [
    0xfffef2, // ivory daisy
    0xfff8dc, // cream daisy
    0xffd94a, // sunny buttercup
    0xffa8c2, // pink cosmos
    0x9dd0ff, // sky forget-me-not
    0xd7b8ff, // soft lilac
    0xffb36b, // warm marigold
  ];
  let fIdx = 0;
  // Cluster flowers naturally in organic drifts (looks far more realistic than uniform scatter!)
  const driftCenters: Array<[number, number, number]> = [];
  for (let i = 0; i < 42; i++) {
    const a = rand() * Math.PI * 2;
    const r = 14.8 + rand() * 24;
    driftCenters.push([Math.cos(a) * r * 1.1, Math.sin(a) * r, flowerPalette[Math.floor(rand() * flowerPalette.length)]]);
  }
  // Extra charming drifts along the front road & driveway entrance
  driftCenters.push(
    [-8.5, roadZ + 2.0, 0xfffef2],
    [-4.2, roadZ + 2.2, 0xffd94a],
    [1.8, roadZ + 2.1, 0xffa8c2],
    [8.2, roadZ + 2.2, 0xfff8dc],
    [-16.2, -3.5, 0x9dd0ff],
    [-16.0, 5.5, 0xffd94a],
    [15.8, -4.0, 0xd7b8ff],
    [16.0, 4.5, 0xfffef2]
  );

  for (let i = 0; i < MAX_FLOWERS * 3 && fIdx < MAX_FLOWERS; i++) {
    const drift = driftCenters[i % driftCenters.length];
    const spread = 0.5 + rand() * 3.1;
    const a = rand() * Math.PI * 2;
    const x = drift[0] + Math.cos(a) * spread;
    const z = drift[1] + Math.sin(a) * spread;
    if (!isOuterValid(x, z)) continue;
    _dummy.position.set(x, -0.02, z);
    _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.8 + rand() * 0.72;
    _dummy.scale.set(s, s * (0.85 + rand() * 0.35), s);
    _dummy.updateMatrix();
    flowerMesh.setMatrixAt(fIdx, _dummy.matrix);
    _col.setHex(rand() > 0.22 ? drift[2] : flowerPalette[Math.floor(rand() * flowerPalette.length)]);
    flowerMesh.setColorAt(fIdx, _col);
    fIdx++;
  }
  flowerMesh.count = fIdx;
  flowerMesh.instanceMatrix.needsUpdate = true;
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;

  // =========================================================================
  // 4. LAVENDER / LUPINE FLOWER SPIKES (220 instances)
  // =========================================================================
  const MAX_LAVENDER = 220;
  const lavenderMesh = createMesh(lavenderGeo, flowerMat, MAX_LAVENDER, false);
  const lavPalette = [0xa67eff, 0x8d6de8, 0xc39bff, 0xe899c8, 0x8ea8ff];
  let lIdx = 0;
  tries = 0;
  while (lIdx < MAX_LAVENDER && tries < MAX_LAVENDER * 8) {
    tries++;
    const a = rand() * Math.PI * 2;
    const r = 15.0 + rand() * 22.0;
    const x = Math.cos(a) * r * 1.1;
    const z = Math.sin(a) * r;
    if (!isOuterValid(x, z)) continue;
    _dummy.position.set(x, -0.02, z);
    _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.82 + rand() * 0.65;
    _dummy.scale.set(s, s, s);
    _dummy.updateMatrix();
    lavenderMesh.setMatrixAt(lIdx, _dummy.matrix);
    _col.setHex(lavPalette[Math.floor(rand() * lavPalette.length)]);
    lavenderMesh.setColorAt(lIdx, _col);
    lIdx++;
  }
  lavenderMesh.count = lIdx;
  lavenderMesh.instanceMatrix.needsUpdate = true;
  if (lavenderMesh.instanceColor) lavenderMesh.instanceColor.needsUpdate = true;

  // =========================================================================
  // 5. ARCHED WOODLAND FERNS (170 instances around trees, pond & shadows)
  // =========================================================================
  const MAX_FERNS = 170;
  const fernMesh = createMesh(fernGeo, fernMat, MAX_FERNS, false);
  let fnIdx = 0;
  tries = 0;
  while (fnIdx < MAX_FERNS && tries < MAX_FERNS * 8) {
    tries++;
    const a = rand() * Math.PI * 2;
    const r = 15.2 + rand() * 24.0;
    const x = Math.cos(a) * r * 1.12;
    const z = Math.sin(a) * r;
    if (!isOuterValid(x, z)) continue;
    _dummy.position.set(x, -0.02, z);
    _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.72 + rand() * 0.78;
    _dummy.scale.set(s, s * (0.8 + rand() * 0.3), s);
    _dummy.updateMatrix();
    fernMesh.setMatrixAt(fnIdx, _dummy.matrix);
    _col.setHex(rand() > 0.45 ? 0x82c954 : 0x5ba846);
    fernMesh.setColorAt(fnIdx, _col);
    fnIdx++;
  }
  fernMesh.count = fnIdx;
  fernMesh.instanceMatrix.needsUpdate = true;
  if (fernMesh.instanceColor) fernMesh.instanceColor.needsUpdate = true;

  // =========================================================================
  // 6. POND-BANK CATTAILS & TALL REEDS (120 instances)
  // =========================================================================
  const MAX_REEDS = 120;
  const reedMesh = createMesh(reedGeo, reedMat, MAX_REEDS, false);
  let rdIdx = 0;
  for (let i = 0; i < 650 && rdIdx < MAX_REEDS; i++) {
    let x = 0;
    let z = 0;
    if (i < 420) {
      const a = rand() * Math.PI * 2;
      const rm = 0.96 + rand() * 0.32;
      x = pondCenter.x + Math.cos(a) * pondCenter.rx * rm;
      z = pondCenter.z + Math.sin(a) * pondCenter.rz * rm;
    } else {
      // Along brook sides
      const lx = (rand() > 0.5 ? 1 : -1) * (streamCenter.width * 0.5 + 0.15 + rand() * 0.85);
      const lz = (rand() - 0.5) * streamCenter.length;
      const cosR = Math.cos(streamCenter.rotY);
      const sinR = Math.sin(streamCenter.rotY);
      x = streamCenter.x + lx * cosR + lz * sinR;
      z = streamCenter.z - lx * sinR + lz * cosR;
    }
    if (isOnRoad(x, z, 0.3) || isInsidePlayable(x, z, 0)) continue;
    _dummy.position.set(x, -0.02, z);
    _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.78 + rand() * 0.65;
    _dummy.scale.set(s, s * (0.8 + rand() * 0.35), s);
    _dummy.updateMatrix();
    reedMesh.setMatrixAt(rdIdx, _dummy.matrix);
    _col.setHex(rand() > 0.5 ? 0x9ac45a : 0x7da84c);
    reedMesh.setColorAt(rdIdx, _col);
    rdIdx++;
  }
  reedMesh.count = rdIdx;
  reedMesh.instanceMatrix.needsUpdate = true;
  if (reedMesh.instanceColor) reedMesh.instanceColor.needsUpdate = true;

  // =========================================================================
  // 7. FOREST MUSHROOMS (85 instances — cozy red & cream toadstools)
  // =========================================================================
  const MAX_MUSH = 85;
  const mushMesh = createMesh(mushroomGeo, mushroomMat, MAX_MUSH, false);
  const mushPalette = [0xd9533f, 0xe87c4a, 0xdec89c, 0xc74438, 0xf0d6b2];
  let mIdx = 0;
  tries = 0;
  while (mIdx < MAX_MUSH && tries < MAX_MUSH * 10) {
    tries++;
    const a = rand() * Math.PI * 2;
    const r = 16.0 + rand() * 19.0;
    const x = Math.cos(a) * r * 1.1;
    const z = Math.sin(a) * r;
    if (!isOuterValid(x, z)) continue;
    _dummy.position.set(x, -0.02, z);
    _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.8 + rand() * 0.65;
    _dummy.scale.set(s, s, s);
    _dummy.updateMatrix();
    mushMesh.setMatrixAt(mIdx, _dummy.matrix);
    _col.setHex(mushPalette[Math.floor(rand() * mushPalette.length)]);
    mushMesh.setColorAt(mIdx, _col);
    mIdx++;
  }
  mushMesh.count = mIdx;
  mushMesh.instanceMatrix.needsUpdate = true;
  if (mushMesh.instanceColor) mushMesh.instanceColor.needsUpdate = true;

  // =========================================================================
  // 8. RIVER PEBBLES & MOSSY FIELD BOULDERS (260 pebbles + 38 boulders)
  // =========================================================================
  const MAX_PEB = 260;
  const pebbleMesh = createMesh(pebbleGeo, pebbleMat, MAX_PEB, false);
  const pebPalette = [0x9e9b93, 0xb8ad9c, 0x868a85, 0xc7bdad, 0x7d8078];
  let pIdx = 0;
  tries = 0;
  while (pIdx < MAX_PEB && tries < MAX_PEB * 8) {
    tries++;
    let x = 0;
    let z = 0;
    if (pIdx < 110) {
      // Pond & brook edges
      const a = rand() * Math.PI * 2;
      const rm = 0.98 + rand() * 0.35;
      x = pondCenter.x + Math.cos(a) * pondCenter.rx * rm;
      z = pondCenter.z + Math.sin(a) * pondCenter.rz * rm;
    } else if (pIdx < 190) {
      // Road shoulders
      x = -26 + rand() * 52;
      z = roadZ + (rand() > 0.5 ? 1 : -1) * (1.3 + rand() * 0.9);
    } else {
      const a = rand() * Math.PI * 2;
      const r = 14.4 + rand() * 24;
      x = Math.cos(a) * r * 1.1;
      z = Math.sin(a) * r;
    }
    if (!isOuterValid(x, z)) continue;
    _dummy.position.set(x, -0.025, z);
    _dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.25);
    const s = 0.55 + rand() * 1.05;
    _dummy.scale.set(s * (0.85 + rand() * 0.4), s * 0.72, s);
    _dummy.updateMatrix();
    pebbleMesh.setMatrixAt(pIdx, _dummy.matrix);
    _col.setHex(pebPalette[Math.floor(rand() * pebPalette.length)]);
    pebbleMesh.setColorAt(pIdx, _col);
    pIdx++;
  }
  pebbleMesh.count = pIdx;
  pebbleMesh.instanceMatrix.needsUpdate = true;
  if (pebbleMesh.instanceColor) pebbleMesh.instanceColor.needsUpdate = true;

  const MAX_BOULDERS = 38;
  const boulderMesh = createMesh(boulderGeo, boulderMat, MAX_BOULDERS, true);
  let bIdx = 0;
  tries = 0;
  while (bIdx < MAX_BOULDERS && tries < MAX_BOULDERS * 10) {
    tries++;
    const a = rand() * Math.PI * 2;
    const r = 16.5 + rand() * 22.0;
    const x = Math.cos(a) * r * 1.12;
    const z = Math.sin(a) * r;
    if (!isOuterValid(x, z)) continue;
    _dummy.position.set(x, -0.08, z);
    _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.65 + rand() * 1.15;
    _dummy.scale.set(s * (0.9 + rand() * 0.35), s * (0.7 + rand() * 0.4), s);
    _dummy.updateMatrix();
    boulderMesh.setMatrixAt(bIdx, _dummy.matrix);
    _col.setHex(rand() > 0.45 ? 0x9aa096 : 0x80877e);
    boulderMesh.setColorAt(bIdx, _col);
    bIdx++;
  }
  boulderMesh.count = bIdx;
  boulderMesh.instanceMatrix.needsUpdate = true;
  if (boulderMesh.instanceColor) boulderMesh.instanceColor.needsUpdate = true;

  // =========================================================================
  // 9. DYNAMIC INNER-FARM MICRO-GRASS & DAISIES (only visible on EMPTY tiles!)
  // =========================================================================
  interface InnerItem {
    gx: number;
    gz: number;
    matrix: THREE.Matrix4;
  }
  const innerGrassItems: InnerItem[] = [];
  const innerFlowerItems: InnerItem[] = [];

  for (let gz = 0; gz < gridH; gz++) {
    for (let gx = 0; gx < gridW; gx++) {
      const tileCenterX = originX + (gx + 0.5) * tileSize;
      const tileCenterZ = originZ + (gz + 0.5) * tileSize;
      // Keep driveway & arch clear
      if (Math.abs(tileCenterX - drivewayX) < 1.9 && tileCenterZ > drivewayZMin - 0.5) continue;
      if (isInAvoidSpot(tileCenterX, tileCenterZ, 0.8)) continue;

      // 1-2 delicate short clover/grass tufts per empty tile
      const tuftsHere = rand() > 0.35 ? 2 : 1;
      for (let k = 0; k < tuftsHere; k++) {
        const ox = (rand() - 0.5) * tileSize * 0.82;
        const oz = (rand() - 0.5) * tileSize * 0.82;
        _dummy.position.set(tileCenterX + ox, 0.0, tileCenterZ + oz);
        _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        const s = 0.52 + rand() * 0.36;
        _dummy.scale.set(s, s * 0.82, s);
        _dummy.updateMatrix();
        innerGrassItems.push({ gx, gz, matrix: _dummy.matrix.clone() });
      }
      // Occasional tiny wildflower popping softly on open meadow tiles
      if (rand() < 0.34) {
        const ox = (rand() - 0.5) * tileSize * 0.72;
        const oz = (rand() - 0.5) * tileSize * 0.72;
        _dummy.position.set(tileCenterX + ox, 0.0, tileCenterZ + oz);
        _dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        const s = 0.46 + rand() * 0.28;
        _dummy.scale.set(s, s * 0.8, s);
        _dummy.updateMatrix();
        innerFlowerItems.push({ gx, gz, matrix: _dummy.matrix.clone() });
      }
    }
  }

  const innerGrassMesh = createMesh(cloverGeo, grassMat, Math.max(1, innerGrassItems.length), false);
  innerGrassMesh.count = innerGrassItems.length;
  for (let i = 0; i < innerGrassItems.length; i++) {
    innerGrassMesh.setMatrixAt(i, innerGrassItems[i].matrix);
    _col.setHex(grassPalette[Math.floor(rand() * grassPalette.length)]);
    innerGrassMesh.setColorAt(i, _col);
  }
  innerGrassMesh.instanceMatrix.needsUpdate = true;
  if (innerGrassMesh.instanceColor) innerGrassMesh.instanceColor.needsUpdate = true;

  const innerFlowerMesh = createMesh(flowerGeo, flowerMat, Math.max(1, innerFlowerItems.length), false);
  innerFlowerMesh.count = innerFlowerItems.length;
  for (let i = 0; i < innerFlowerItems.length; i++) {
    innerFlowerMesh.setMatrixAt(i, innerFlowerItems[i].matrix);
    _col.setHex(flowerPalette[Math.floor(rand() * 4)]);
    innerFlowerMesh.setColorAt(i, _col);
  }
  innerFlowerMesh.instanceMatrix.needsUpdate = true;
  if (innerFlowerMesh.instanceColor) innerFlowerMesh.instanceColor.needsUpdate = true;

  // Occupancy bitset (updated in < 0.1ms whenever farm items change!)
  const occupiedMask = new Uint8Array(gridW * gridH);
  const updateFarmOccupancy = (occupied: OccupiedTileRect[]) => {
    occupiedMask.fill(0);
    for (const r of occupied) {
      for (let dz = 0; dz < r.d; dz++) {
        for (let dx = 0; dx < r.w; dx++) {
          const tx = r.x + dx;
          const tz = r.z + dz;
          if (tx >= 0 && tx < gridW && tz >= 0 && tz < gridH) {
            occupiedMask[tz * gridW + tx] = 1;
          }
        }
      }
    }
    for (let i = 0; i < innerGrassItems.length; i++) {
      const it = innerGrassItems[i];
      innerGrassMesh.setMatrixAt(i, occupiedMask[it.gz * gridW + it.gx] ? _zeroMat : it.matrix);
    }
    innerGrassMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < innerFlowerItems.length; i++) {
      const it = innerFlowerItems[i];
      innerFlowerMesh.setMatrixAt(i, occupiedMask[it.gz * gridW + it.gx] ? _zeroMat : it.matrix);
    }
    innerFlowerMesh.instanceMatrix.needsUpdate = true;
  };

  // Quality scaling (keeps visual richness consistent while saving GPU on Low!)
  const setQuality = (q: GraphicsQuality) => {
    const scale = q === 'low' ? 0.35 : q === 'medium' ? 0.65 : q === 'high' ? 0.88 : 1.0;
    grassMesh.count = Math.floor(gIdx * scale);
    cloverMesh.count = Math.floor(cIdx * scale);
    flowerMesh.count = Math.floor(fIdx * (q === 'low' ? 0.45 : scale));
    lavenderMesh.count = Math.floor(lIdx * (q === 'low' ? 0.3 : scale));
    fernMesh.count = Math.floor(fnIdx * (q === 'low' ? 0.35 : scale));
    reedMesh.count = Math.floor(rdIdx * (q === 'low' ? 0.5 : scale));
    mushMesh.count = Math.floor(mIdx * (q === 'low' ? 0.4 : scale));
    pebbleMesh.count = Math.floor(pIdx * (q === 'low' ? 0.45 : scale));
    windUniforms.uWindStrength.value = q === 'low' ? 0.45 : q === 'ultra' ? 1.15 : 1.0;
    grassMat.roughness = q === 'ultra' ? 0.58 : 0.64;
    boulderMesh.castShadow = q === 'high' || q === 'ultra';
  };
  setQuality(options.quality);

  const dispose = () => {
    grassGeo.dispose();
    cloverGeo.dispose();
    flowerGeo.dispose();
    lavenderGeo.dispose();
    fernGeo.dispose();
    mushroomGeo.dispose();
    reedGeo.dispose();
    pebbleGeo.dispose();
    boulderGeo.dispose();
    grassMat.dispose();
    flowerMat.dispose();
    reedMat.dispose();
    fernMat.dispose();
    mushroomMat.dispose();
    pebbleMat.dispose();
    boulderMat.dispose();
  };

  return {
    group,
    setWindTime: (t: number) => {
      windUniforms.uWindTime.value = t;
    },
    setSunDir: (dir: THREE.Vector3) => {
      windUniforms.uSunDir.value.copy(dir).normalize();
    },
    setRainWetness: (wetness: number) => {
      const w = THREE.MathUtils.clamp(wetness, 0, 1);
      grassMat.roughness = THREE.MathUtils.lerp(0.64, 0.38, w);
      flowerMat.roughness = THREE.MathUtils.lerp(0.68, 0.44, w);
      pebbleMat.roughness = THREE.MathUtils.lerp(0.78, 0.42, w);
      boulderMat.roughness = THREE.MathUtils.lerp(0.88, 0.54, w);
    },
    setQuality,
    updateFarmOccupancy,
    dispose,
  };
}
