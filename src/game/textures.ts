import * as THREE from 'three';

// Deterministic pseudo-random for crisp repeatable procedural PBR textures
function seededRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Fast tileable integer hash in [0, 1)
function hash2i(ix: number, iy: number, period: number, seed: number): number {
  const px = ((ix % period) + period) % period;
  const py = ((iy % period) + period) % period;
  let n = px * 374761393 + py * 668265263 + seed * 1442695041;
  n = (n ^ (n >>> 13)) * 1274126177;
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967296;
}

// Seamless periodic value noise in [0, 1]
function tileableValueNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2i(ix, iy, freq, seed);
  const b = hash2i(ix + 1, iy, freq, seed);
  const c = hash2i(ix, iy + 1, freq, seed);
  const d = hash2i(ix + 1, iy + 1, freq, seed);
  return (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
}

// Seamless periodic fBM noise in [0, 1]
function tileableFbm(u: number, v: number, baseFreq: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise(u, v, f, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Generates a seamless OpenGL tangent-space Normal Map (DataTexture, linear)
 * from a periodic scalar heightfield [0..1].
 */
function buildNormalFromHeight(
  height: Float32Array,
  w: number,
  h: number,
  strength: number,
  repeatX = 1,
  repeatY = 1
): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      // Sobel 3x3 gradient for crisp, low-noise surface normals
      const tl = height[ym * w + xm];
      const t = height[ym * w + x];
      const tr = height[ym * w + xp];
      const l = height[y * w + xm];
      const r = height[y * w + xp];
      const bl = height[yp * w + xm];
      const b = height[yp * w + x];
      const br = height[yp * w + xp];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;

      let nx = -dx;
      let ny = dy; // OpenGL +Y tangent normal
      let nz = 1.0;
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a linear grayscale DataTexture (roughness or AO map).
 * When channel = 0, Three.js samples standard UV attribute so aoMap works on ALL geometries.
 */
function buildScalarTexture(
  values: Float32Array,
  w: number,
  h: number,
  repeatX = 1,
  repeatY = 1,
  channel = 0
): THREE.DataTexture {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const byte = Math.round(clamp01(values[i]) * 255);
    const idx = i * 4;
    data[idx] = byte;
    data[idx + 1] = byte;
    data[idx + 2] = byte;
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.channel = channel;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function finalizeAlbedoCanvas(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/** Copies luminance from a height Canvas (0..1) into a Float32Array */
function canvasToHeight(canvas: HTMLCanvasElement): Float32Array {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    out[i] = pixels[i * 4] / 255;
  }
  return out;
}

export interface PbrMapSet {
  map: THREE.Texture;
  normalMap: THREE.DataTexture;
  roughnessMap: THREE.DataTexture;
  aoMap: THREE.DataTexture;
}

export interface ProceduralTextures {
  // Rich PBR texture sets
  grass: PbrMapSet;
  soil: PbrMapSet;
  wood: PbrMapSet;
  woodDark: PbrMapSet;
  barnSiding: PbrMapSet;
  roofShingle: PbrMapSet;
  roofTile: PbrMapSet;
  stone: PbrMapSet;
  brick: PbrMapSet;
  plaster: PbrMapSet;
  hay: PbrMapSet;
  metal: PbrMapSet;
  dirtRoad: PbrMapSet;
  gravel: PbrMapSet;
  foliage: PbrMapSet;
  bark: PbrMapSet;
  waterNormal: THREE.DataTexture;
  waterNormal2: THREE.DataTexture;

  // Back-compatible convenience aliases
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.DataTexture;
  soilMap: THREE.CanvasTexture;
  soilBump: THREE.DataTexture;
  woodMap: THREE.CanvasTexture;
  dirtRoadMap: THREE.CanvasTexture;
  waterBump: THREE.DataTexture;

  // Sky & FX sprites
  sunHalo: THREE.CanvasTexture;
  moonMap: THREE.CanvasTexture;
  moonHalo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softGlow: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;

  setAnisotropy: (value: number) => void;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy = 4): ProceduralTextures {
  const rand = seededRandom(4217);
  const allAniso: THREE.Texture[] = [];
  const allDisposable: THREE.Texture[] = [];

  const register = <T extends THREE.Texture>(tex: T, aniso = true): T => {
    allDisposable.push(tex);
    if (aniso) {
      tex.anisotropy = maxAnisotropy;
      allAniso.push(tex);
    }
    return tex;
  };

  const registerSet = (set: PbrMapSet): PbrMapSet => {
    register(set.map, true);
    register(set.normalMap, true);
    register(set.roughnessMap, true);
    register(set.aoMap, true);
    return set;
  };

  // =========================================================
  // 1. GRASS MEADOW (1024x1024 4K-tier seamless PBR)
  //    Multi-scale turf, 7000+ curved blades, clover trios,
  //    daisies/buttercups/lavender, tiny pebbles & deep root AO
  // =========================================================
  const grassSet: PbrMapSet = (() => {
    const S = 1024;
    const REP = 18; // 180m / 18 = 10m world tile (~1cm per texel!)
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const hgt = new Float32Array(S * S);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);

    // Base seamless organic turf field (fast periodic fBM)
    for (let y = 0; y < S; y++) {
      const v = y / S;
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const macro = tileableFbm(u, v, 4, 3, 11);
        const mid = tileableFbm(u, v, 12, 3, 29);
        const tuft = tileableValueNoise(u, v, 48, 73);
        const thatch = tileableValueNoise(u, v, 32, 101);
        const idx = y * S + x;

        // Subtle dry golden-straw pockets + deep emerald moss hollows + sunlit lime patches
        const dryMix = thatch > 0.78 ? (thatch - 0.78) * 1.65 : 0;
        const r = Math.round(74 + macro * 42 + mid * 20 + (tuft - 0.5) * 18 + dryMix * 52);
        const g = Math.round(138 + macro * 52 + mid * 22 + (tuft - 0.5) * 20 + dryMix * 16);
        const b = Math.round(42 + macro * 22 + (1 - mid) * 12 - dryMix * 10);

        const p = idx * 4;
        d[p] = r < 0 ? 0 : r > 255 ? 255 : r;
        d[p + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
        d[p + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
        d[p + 3] = 255;

        hgt[idx] = clamp01(0.20 + macro * 0.20 + mid * 0.26 + tuft * 0.24);
        // Deep soil/moss hollows are matte (0.97), grassy ridges carry faint waxy sheen (0.68)
        rgh[idx] = clamp01(0.96 - tuft * 0.14 - macro * 0.10 - dryMix * 0.05);
        ao[idx] = clamp01(0.62 + hgt[idx] * 0.36);
      }
    }
    ctx.putImageData(img, 0, 0);

    // Synchronized height canvas for crisp blade-by-blade normal relief
    const bladeCanvas = document.createElement('canvas');
    bladeCanvas.width = bladeCanvas.height = S;
    const bCtx = bladeCanvas.getContext('2d')!;
    bCtx.fillStyle = '#707070';
    bCtx.fillRect(0, 0, S, S);

    // Synchronized subtle specular/roughness highlight pass for waxy dew-lit tips & pebbles
    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = roughCanvas.height = S;
    const rCtx = roughCanvas.getContext('2d')!;
    rCtx.fillStyle = 'rgba(0,0,0,0)';
    rCtx.clearRect(0, 0, S, S);

    // Helper for tile-seamless stamping across wrap edges
    const wrapOffsets = (x: number, y: number, pad: number): Array<[number, number]> => {
      const xs = [x];
      const ys = [y];
      if (x < pad) xs.push(x + S);
      else if (x > S - pad) xs.push(x - S);
      if (y < pad) ys.push(y + S);
      else if (y > S - pad) ys.push(y - S);
      const out: Array<[number, number]> = [];
      for (const ox of xs) for (const oy of ys) out.push([ox, oy]);
      return out;
    };

    // 1) Root AO shadow dabs underneath grass clumps
    for (let i = 0; i < 620; i++) {
      const cx = rand() * S;
      const cy = rand() * S;
      const rad = 7 + rand() * 14;
      for (const [ox, oy] of wrapOffsets(cx, cy, rad + 2)) {
        const g = ctx.createRadialGradient(ox, oy, 1, ox, oy, rad);
        g.addColorStop(0, 'rgba(28, 60, 14, 0.28)');
        g.addColorStop(1, 'rgba(28, 60, 14, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, rad, 0, Math.PI * 2);
        ctx.fill();

        const hg = bCtx.createRadialGradient(ox, oy, 1, ox, oy, rad);
        hg.addColorStop(0, 'rgba(30, 30, 30, 0.34)');
        hg.addColorStop(1, 'rgba(30, 30, 30, 0)');
        bCtx.fillStyle = hg;
        bCtx.beginPath();
        bCtx.arc(ox, oy, rad, 0, Math.PI * 2);
        bCtx.fill();
      }
    }

    // 2) Subtle tiny flat soil pebbles peeking between blades
    for (let i = 0; i < 190; i++) {
      const px = rand() * S;
      const py = rand() * S;
      const rx = 2.0 + rand() * 3.8;
      const ry = rx * (0.62 + rand() * 0.3);
      const rot = rand() * Math.PI;
      const tone = 128 + Math.round(rand() * 58);
      for (const [ox, oy] of wrapOffsets(px, py, 8)) {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(rot);
        ctx.fillStyle = `rgba(${tone + 10}, ${tone + 4}, ${tone - 8}, 0.72)`;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        bCtx.save();
        bCtx.translate(ox, oy);
        bCtx.rotate(rot);
        bCtx.fillStyle = 'rgba(225, 225, 225, 0.65)';
        bCtx.beginPath();
        bCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        bCtx.fill();
        bCtx.restore();

        rCtx.save();
        rCtx.translate(ox, oy);
        rCtx.rotate(rot);
        rCtx.fillStyle = 'rgba(135, 135, 135, 0.55)';
        rCtx.beginPath();
        rCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        rCtx.fill();
        rCtx.restore();
      }
    }

    // 3) 7,200 layered curved tapered individual grass blades
    for (let i = 0; i < 7200; i++) {
      const bx = rand() * S;
      const by = rand() * S;
      const ang = -Math.PI * 0.5 + (rand() - 0.5) * 2.15;
      const len = 8 + rand() * 17;
      const bend = (rand() - 0.5) * 9;
      const ex = bx + Math.cos(ang) * len;
      const ey = by + Math.sin(ang) * len;
      const cxp = (bx + ex) * 0.5 + bend;
      const cyp = (by + ey) * 0.5 - Math.abs(bend) * 0.15;

      const roll = rand();
      let col: string;
      let hCol: string;
      if (roll < 0.08) {
        // Golden dry straw wisp
        col = 'rgba(196, 178, 92, 0.48)';
        hCol = 'rgba(218, 218, 218, 0.48)';
      } else if (roll < 0.42) {
        // Deep lush shadow blade
        col = 'rgba(42, 98, 24, 0.50)';
        hCol = 'rgba(84, 84, 84, 0.48)';
      } else if (roll < 0.78) {
        // Mid emerald blade
        col = 'rgba(98, 178, 56, 0.52)';
        hCol = 'rgba(178, 178, 178, 0.52)';
      } else {
        // Bright sunlit dew-tipped lime blade
        col = 'rgba(180, 236, 98, 0.54)';
        hCol = 'rgba(248, 248, 248, 0.58)';
      }
      const lw = 1.0 + rand() * 1.65;

      for (const [ox, oy] of wrapOffsets(bx, by, 26)) {
        const dx = ox - bx;
        const dy = oy - by;
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ox, oy);
        ctx.quadraticCurveTo(cxp + dx, cyp + dy, ex + dx, ey + dy);
        ctx.stroke();

        bCtx.strokeStyle = hCol;
        bCtx.lineWidth = lw * 1.1;
        bCtx.lineCap = 'round';
        bCtx.beginPath();
        bCtx.moveTo(ox, oy);
        bCtx.quadraticCurveTo(cxp + dx, cyp + dy, ex + dx, ey + dy);
        bCtx.stroke();

        if (roll >= 0.78) {
          rCtx.strokeStyle = 'rgba(130, 130, 130, 0.35)';
          rCtx.lineWidth = lw;
          rCtx.beginPath();
          rCtx.moveTo(ox, oy);
          rCtx.quadraticCurveTo(cxp + dx, cyp + dy, ex + dx, ey + dy);
          rCtx.stroke();
        }
      }
    }

    // 4) Crisp 3-leaf clover clusters scattered naturally in turf
    for (let i = 0; i < 240; i++) {
      const cx = rand() * S;
      const cy = rand() * S;
      const baseR = 3.2 + rand() * 2.8;
      const rot0 = rand() * Math.PI * 2;
      const leafCol = rand() > 0.4 ? 'rgba(66, 148, 48, 0.80)' : 'rgba(84, 170, 56, 0.78)';
      for (const [ox, oy] of wrapOffsets(cx, cy, 12)) {
        for (let k = 0; k < 3; k++) {
          const a = rot0 + (k * Math.PI * 2) / 3;
          const lx = ox + Math.cos(a) * baseR * 0.92;
          const ly = oy + Math.sin(a) * baseR * 0.92;
          ctx.fillStyle = leafCol;
          ctx.beginPath();
          ctx.arc(lx, ly, baseR * 0.74, 0, Math.PI * 2);
          ctx.fill();
          // Pale clover chevron mark
          ctx.fillStyle = 'rgba(182, 226, 146, 0.45)';
          ctx.beginPath();
          ctx.arc(lx - Math.cos(a) * 0.8, ly - Math.sin(a) * 0.8, baseR * 0.34, 0, Math.PI * 2);
          ctx.fill();

          bCtx.fillStyle = 'rgba(220, 220, 220, 0.5)';
          bCtx.beginPath();
          bCtx.arc(lx, ly, baseR * 0.72, 0, Math.PI * 2);
          bCtx.fill();
        }
      }
    }

    // 5) Micro grounded meadow wildflowers (daisies, buttercups, forget-me-nots, soft lilac)
    for (let i = 0; i < 165; i++) {
      const fx = rand() * S;
      const fy = rand() * S;
      const pr = 1.9 + rand() * 2.2;
      const kind = rand();
      const petalColor =
        kind < 0.44
          ? 'rgba(255, 253, 240, 0.92)' // ivory daisy
          : kind < 0.72
            ? 'rgba(255, 218, 72, 0.90)' // golden buttercup
            : kind < 0.86
              ? 'rgba(255, 186, 206, 0.86)' // soft pink clover bloom
              : 'rgba(170, 210, 255, 0.86)'; // forget-me-not
      const centerColor = kind < 0.72 ? 'rgba(232, 152, 24, 0.96)' : 'rgba(255, 232, 130, 0.95)';
      const petals = kind < 0.44 ? 6 : 5;
      const r0 = rand() * Math.PI * 2;
      for (const [ox, oy] of wrapOffsets(fx, fy, 10)) {
        // Tiny petal ground shadow
        ctx.fillStyle = 'rgba(24, 52, 12, 0.25)';
        ctx.beginPath();
        ctx.arc(ox + 0.8, oy + 1.0, pr * 1.45, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = petalColor;
        for (let k = 0; k < petals; k++) {
          const a = r0 + (k * Math.PI * 2) / petals;
          ctx.beginPath();
          ctx.arc(ox + Math.cos(a) * pr * 0.82, oy + Math.sin(a) * pr * 0.82, pr * 0.56, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = centerColor;
        ctx.beginPath();
        ctx.arc(ox, oy, pr * 0.52, 0, Math.PI * 2);
        ctx.fill();

        bCtx.fillStyle = 'rgba(246, 246, 246, 0.65)';
        bCtx.beginPath();
        bCtx.arc(ox, oy, pr * 1.25, 0, Math.PI * 2);
        bCtx.fill();
      }
    }

    const bladeH = canvasToHeight(bladeCanvas);
    const roughPix = rCtx.getImageData(0, 0, S, S).data;
    for (let i = 0; i < S * S; i++) {
      hgt[i] = clamp01(hgt[i] * 0.52 + bladeH[i] * 0.48);
      ao[i] = clamp01(0.56 + hgt[i] * 0.44);
      const rAlpha = roughPix[i * 4 + 3] / 255;
      if (rAlpha > 0) {
        const targetR = roughPix[i * 4] / 255;
        rgh[i] = clamp01(rgh[i] * (1 - rAlpha) + targetR * rAlpha);
      }
    }

    return registerSet({
      map: finalizeAlbedoCanvas(c, REP, REP),
      normalMap: buildNormalFromHeight(hgt, S, S, 2.35, REP, REP),
      roughnessMap: buildScalarTexture(rgh, S, S, REP, REP),
      aoMap: buildScalarTexture(ao, S, S, REP, REP),
    });
  })();

  // =========================================================
  // 2. FURROWED FARM SOIL (512x512 seamless PBR)
  // =========================================================
  const soilSet: PbrMapSet = (() => {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const hgt = new Float32Array(S * S);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);

    for (let y = 0; y < S; y++) {
      const v = y / S;
      // 4 deep rounded tilled rows
      const rowPhase = Math.sin(v * Math.PI * 8);
      const ridge = 0.5 + 0.5 * rowPhase;
      const ridgePow = Math.pow(ridge, 0.72);
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const clod = tileableFbm(u, v, 10, 4, 211);
        const grit = tileableValueNoise(u, v, 44, 307);
        const pebble = tileableValueNoise(u, v, 28, 389);
        const idx = y * S + x;

        const elev = clamp01(ridgePow * 0.66 + clod * 0.24 + grit * 0.1 + (pebble > 0.86 ? 0.16 : 0));
        hgt[idx] = elev;

        // Warm rich loam: darker in troughs, lighter dusty tops
        const r = Math.round(68 + elev * 88 + (pebble > 0.86 ? 26 : 0));
        const g = Math.round(40 + elev * 58 + (pebble > 0.86 ? 22 : 0));
        const b = Math.round(22 + elev * 36 + (pebble > 0.86 ? 16 : 0));

        const p = idx * 4;
        d[p] = r;
        d[p + 1] = g;
        d[p + 2] = b;
        d[p + 3] = 255;

        // Soil troughs retain slight moisture sheen (0.78), ridges are dusty matte (0.97)
        rgh[idx] = clamp01(0.76 + ridgePow * 0.14 + grit * 0.08 - (pebble > 0.86 ? 0.18 : 0));
        ao[idx] = clamp01(0.45 + ridgePow * 0.42 + clod * 0.15);
      }
    }
    ctx.putImageData(img, 0, 0);

    // Extra crisp soil crumbs & tiny pebbles
    for (let i = 0; i < 950; i++) {
      const px = rand() * S;
      const py = rand() * S;
      const pr = 1.2 + rand() * 3.8;
      ctx.fillStyle =
        rand() > 0.62
          ? 'rgba(182, 134, 92, 0.28)'
          : rand() > 0.22
            ? 'rgba(52, 28, 12, 0.34)'
            : 'rgba(155, 146, 132, 0.36)';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    return registerSet({
      map: finalizeAlbedoCanvas(c, 1, 1),
      normalMap: buildNormalFromHeight(hgt, S, S, 3.6, 1, 1),
      roughnessMap: buildScalarTexture(rgh, S, S, 1, 1),
      aoMap: buildScalarTexture(ao, S, S, 1, 1),
    });
  })();

  // Helper to build rich oak/walnut wood plank PBR sets
  const makeWoodSet = (
    baseRGB: [number, number, number],
    grainDarkRGB: [number, number, number],
    plankCount: number,
    seed: number,
    roughBase: number,
    normalStr: number
  ): PbrMapSet => {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const hgt = new Float32Array(S * S);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);
    const plankH = S / plankCount;

    for (let y = 0; y < S; y++) {
      const v = y / S;
      const plankIdx = Math.floor(y / plankH);
      const localY = (y % plankH) / plankH;
      const plankTone = (hash2i(plankIdx, 3, 32, seed) - 0.5) * 0.14;
      // Bevel groove at top/bottom edge of each plank
      const edgeDist = Math.min(localY, 1 - localY);
      const bevel = clamp01(edgeDist / 0.055);
      const groove = edgeDist < 0.018 ? 0 : bevel;

      for (let x = 0; x < S; x++) {
        const u = x / S;
        const idx = y * S + x;
        const warp = tileableFbm(u, v, 4, 3, seed + plankIdx * 17) * 0.45;
        const ring = Math.sin((localY * 14 + warp * 9) * Math.PI * 2) * 0.5 + 0.5;
        const fine = tileableValueNoise(u, v, 32, seed + 59);
        const fiber = Math.pow(ring, 2.2) * 0.68 + fine * 0.32;

        // Vertical staggered joint seam every plank
        const jointOffset = hash2i(plankIdx, 7, 32, seed + 9);
        const uJoint = Math.abs(((u + jointOffset) % 1) - 0.5);
        const vJoint = clamp01((uJoint - 0.004) / 0.016);
        const seamFactor = Math.min(groove, vJoint);

        const gMix = clamp01(fiber * 0.52 + plankTone);
        const shade = 0.55 + seamFactor * 0.45;
        const r = Math.round((baseRGB[0] * (1 - gMix) + grainDarkRGB[0] * gMix) * shade * (1 + plankTone));
        const g = Math.round((baseRGB[1] * (1 - gMix) + grainDarkRGB[1] * gMix) * shade * (1 + plankTone));
        const b = Math.round((baseRGB[2] * (1 - gMix) + grainDarkRGB[2] * gMix) * shade * (1 + plankTone));

        const p = idx * 4;
        d[p] = Math.min(255, Math.max(0, r));
        d[p + 1] = Math.min(255, Math.max(0, g));
        d[p + 2] = Math.min(255, Math.max(0, b));
        d[p + 3] = 255;

        hgt[idx] = clamp01(seamFactor * (0.72 + (1 - fiber) * 0.22 + fine * 0.06));
        rgh[idx] = clamp01(roughBase + fiber * 0.16 + (1 - seamFactor) * 0.18 + (fine - 0.5) * 0.06);
        ao[idx] = clamp01(0.42 + seamFactor * 0.58 - fiber * 0.06);
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle brass/iron plank nails near seams
    const rr = seededRandom(seed + 131);
    for (let p = 0; p < plankCount; p++) {
      const py = p * plankH;
      const jointU = hash2i(p, 7, 32, seed + 9);
      const jx = ((jointU + 0.5) % 1) * S;
      for (const ox of [-10, 10]) {
        const nx = (jx + ox + S) % S;
        for (const ny of [py + plankH * 0.24, py + plankH * 0.76]) {
          ctx.fillStyle = 'rgba(42, 34, 28, 0.72)';
          ctx.beginPath();
          ctx.arc(nx, ny, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(180, 175, 165, 0.35)';
          ctx.beginPath();
          ctx.arc(nx - 0.6, ny - 0.6, 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Occasional subtle wood knot
      if (rr() > 0.45) {
        const kx = rr() * S;
        const ky = py + plankH * (0.28 + rr() * 0.44);
        ctx.strokeStyle = 'rgba(56, 30, 12, 0.32)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(kx, ky, 12, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(48, 24, 10, 0.35)';
        ctx.beginPath();
        ctx.ellipse(kx, ky, 4.5, 2.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    return registerSet({
      map: finalizeAlbedoCanvas(c, 1, 1),
      normalMap: buildNormalFromHeight(hgt, S, S, normalStr, 1, 1),
      roughnessMap: buildScalarTexture(rgh, S, S, 1, 1),
      aoMap: buildScalarTexture(ao, S, S, 1, 1),
    });
  };

  // 3. WARM HONEY OAK PLANKS
  const woodSet = makeWoodSet([208, 148, 86], [134, 82, 38], 4, 511, 0.64, 2.8);
  // 4. DARK WALNUT TIMBER
  const woodDarkSet = makeWoodSet([120, 74, 42], [68, 38, 20], 4, 619, 0.72, 3.0);

  // =========================================================
  // 5. VERTICAL BOARD-AND-BATTEN BARN SIDING (512x512 PBR)
  // =========================================================
  const barnSidingSet: PbrMapSet = (() => {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const hgt = new Float32Array(S * S);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);
    const boards = 8;
    const bW = S / boards;

    for (let y = 0; y < S; y++) {
      const v = y / S;
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const idx = y * S + x;
        const bi = Math.floor(x / bW);
        const lx = (x % bW) / bW;
        // Raised vertical batten strip centered on each seam
        const battenDist = Math.min(lx, 1 - lx);
        const isBatten = battenDist < 0.085;
        const battenBevel = isBatten ? clamp01((0.085 - battenDist) / 0.025) * 0.42 : 0;
        const grooveShadow = battenDist >= 0.085 && battenDist < 0.125 ? (battenDist - 0.085) / 0.04 : 1.0;

        const grain = tileableFbm(u * 2, v, 8, 3, 733 + bi * 13);
        const weather = tileableFbm(u, v, 4, 3, 761);
        const toneShift = (hash2i(bi, 1, 16, 787) - 0.5) * 0.08;

        // Neutral bright-white base tinted slightly warm so barnRed multiplies cleanly
        const shade = clamp01(0.84 + toneShift + grain * 0.12 - (1 - weather) * 0.08 - (1 - grooveShadow) * 0.22 + (isBatten ? 0.06 : 0));
        const val = Math.round(shade * 255);
        const p = idx * 4;
        d[p] = val;
        d[p + 1] = Math.round(val * 0.96);
        d[p + 2] = Math.round(val * 0.94);
        d[p + 3] = 255;

        hgt[idx] = clamp01(0.42 + battenBevel + grain * 0.16);
        // Painted wood: battens slightly glossier, lower wood grain rougher
        rgh[idx] = clamp01(0.46 + (1 - weather) * 0.18 + grain * 0.14 - (isBatten ? 0.06 : 0));
        ao[idx] = clamp01(0.62 + grooveShadow * 0.36 + (isBatten ? 0.04 : 0));
      }
    }
    ctx.putImageData(img, 0, 0);

    return registerSet({
      map: finalizeAlbedoCanvas(c, 2, 1),
      normalMap: buildNormalFromHeight(hgt, S, S, 3.8, 2, 1),
      roughnessMap: buildScalarTexture(rgh, S, S, 2, 1),
      aoMap: buildScalarTexture(ao, S, S, 2, 1),
    });
  })();

  // =========================================================
  // 6. SCALLOPED SLATE ROOF SHINGLES (512x512 PBR)
  // =========================================================
  const roofShingleSet: PbrMapSet = (() => {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const hgt = new Float32Array(S * S);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);
    const rows = 8;
    const cols = 8;

    for (let y = 0; y < S; y++) {
      const v = y / S;
      const ry = v * rows;
      const row = Math.floor(ry);
      const ly = ry - row; // 0 top .. 1 bottom
      const shift = (row % 2) * 0.5;
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const idx = y * S + x;
        const rx = u * cols + shift;
        const col = Math.floor(rx);
        const lx = rx - col;

        const micro = tileableFbm(u, v, 16, 3, 821);
        const tileVar = (hash2i(col, row, 16, 853) - 0.5) * 0.16;
        // Overlapping wedge profile (higher toward bottom edge, sharp step down under lip)
        const edgeGap = Math.min(lx, 1 - lx);
        const sideBevel = clamp01(edgeGap / 0.06);
        const lipShadow = ly < 0.1 ? ly / 0.1 : 1.0;

        const elev = clamp01((0.28 + ly * 0.62) * sideBevel + (micro - 0.5) * 0.12);
        hgt[idx] = elev;

        const shade = clamp01((0.8 + tileVar + micro * 0.14) * (0.64 + lipShadow * 0.36) * (0.8 + sideBevel * 0.2));
        const p = idx * 4;
        d[p] = Math.round(shade * 245);
        d[p + 1] = Math.round(shade * 248);
        d[p + 2] = Math.round(shade * 255);
        d[p + 3] = 255;

        // Slate shingle sheen variation
        rgh[idx] = clamp01(0.42 + tileVar * 0.6 + micro * 0.18 + (1 - lipShadow) * 0.22);
        ao[idx] = clamp01(0.48 + lipShadow * 0.42 + sideBevel * 0.1);
      }
    }
    ctx.putImageData(img, 0, 0);

    return registerSet({
      map: finalizeAlbedoCanvas(c, 2, 2),
      normalMap: buildNormalFromHeight(hgt, S, S, 4.2, 2, 2),
      roughnessMap: buildScalarTexture(rgh, S, S, 2, 2),
      aoMap: buildScalarTexture(ao, S, S, 2, 2),
    });
  })();

  // =========================================================
  // 7. CURVED CERAMIC BARREL ROOF TILES (512x512 PBR)
  // =========================================================
  const roofTileSet: PbrMapSet = (() => {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const hgt = new Float32Array(S * S);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);
    const ribs = 10;
    const tiers = 5;

    for (let y = 0; y < S; y++) {
      const v = y / S;
      const ry = v * tiers;
      const tier = Math.floor(ry);
      const ly = ry - tier;
      const lip = ly < 0.09 ? ly / 0.09 : 1.0;

      for (let x = 0; x < S; x++) {
        const u = x / S;
        const idx = y * S + x;
        const rx = u * ribs;
        const rib = Math.floor(rx);
        const lx = rx - rib;
        // Semicircular barrel arch profile
        const arch = Math.sqrt(Math.max(0, 1 - Math.pow((lx - 0.5) * 2, 2)));
        const micro = tileableValueNoise(u, v, 24, 911);
        const tone = (hash2i(rib, tier, 16, 947) - 0.5) * 0.12;

        hgt[idx] = clamp01(arch * 0.78 * lip + ly * 0.16 + micro * 0.06);
        const shade = clamp01((0.76 + arch * 0.24 + tone) * (0.62 + lip * 0.38));
        const val = Math.round(shade * 255);
        const p = idx * 4;
        d[p] = val;
        d[p + 1] = val;
        d[p + 2] = val;
        d[p + 3] = 255;

        // Glazed clay tile: glossy crown, rougher groove
        rgh[idx] = clamp01(0.30 + (1 - arch) * 0.26 + (1 - lip) * 0.22 + micro * 0.08);
        ao[idx] = clamp01(0.46 + arch * 0.34 + lip * 0.2);
      }
    }
    ctx.putImageData(img, 0, 0);

    return registerSet({
      map: finalizeAlbedoCanvas(c, 2, 2),
      normalMap: buildNormalFromHeight(hgt, S, S, 4.4, 2, 2),
      roughnessMap: buildScalarTexture(rgh, S, S, 2, 2),
      aoMap: buildScalarTexture(ao, S, S, 2, 2),
    });
  })();

  // =========================================================
  // 8. COBBLESTONE / ASHLAR MASONRY (512x512 PBR)
  // =========================================================
  const stoneSet: PbrMapSet = (() => {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const hgt = new Float32Array(S * S);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);

    // Seamless Voronoi cell grid (6x6 jittered stones)
    const G = 6;
    const ptsX = new Float32Array(G * G);
    const ptsY = new Float32Array(G * G);
    const tones = new Float32Array(G * G);
    const rr = seededRandom(1021);
    for (let j = 0; j < G; j++) {
      for (let i = 0; i < G; i++) {
        ptsX[j * G + i] = i + 0.18 + rr() * 0.64;
        ptsY[j * G + i] = j + 0.18 + rr() * 0.64;
        tones[j * G + i] = 0.78 + rr() * 0.34;
      }
    }

    for (let y = 0; y < S; y++) {
      const v = (y / S) * G;
      const gy = Math.floor(v);
      for (let x = 0; x < S; x++) {
        const u = (x / S) * G;
        const gx = Math.floor(u);
        const idx = y * S + x;

        let d1 = 99;
        let d2 = 99;
        let bestTone = 1;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const cx = ((gx + ox) % G + G) % G;
            const cy = ((gy + oy) % G + G) % G;
            const px = ptsX[cy * G + cx] + (gx + ox - cx);
            const py = ptsY[cy * G + cx] + (gy + oy - cy);
            const dist = Math.hypot(u - px, v - py);
            if (dist < d1) {
              d2 = d1;
              d1 = dist;
              bestTone = tones[cy * G + cx];
            } else if (dist < d2) {
              d2 = dist;
            }
          }
        }
        const edge = d2 - d1;
        const stoneMask = clamp01((edge - 0.055) / 0.12);
        const grain = tileableFbm(x / S, y / S, 12, 4, 1061);
        const speck = tileableValueNoise(x / S, y / S, 48, 1093);

        const elev = clamp01(stoneMask * (0.66 + grain * 0.24 + speck * 0.1));
        hgt[idx] = elev;

        const base = stoneMask > 0.05 ? bestTone * (0.82 + grain * 0.24) : 0.56 + grain * 0.1;
        const p = idx * 4;
        d[p] = Math.round(clamp01(base * 0.96) * 255);
        d[p + 1] = Math.round(clamp01(base * 0.94) * 255);
        d[p + 2] = Math.round(clamp01(base * 0.9) * 255);
        d[p + 3] = 255;

        // Slightly worn smooth stone tops (0.68..0.86), rough sandy mortar (0.96)
        rgh[idx] = clamp01(0.96 - stoneMask * (0.14 + (1 - grain) * 0.14));
        ao[idx] = clamp01(0.42 + stoneMask * 0.54 + grain * 0.06);
      }
    }
    ctx.putImageData(img, 0, 0);

    return registerSet({
      map: finalizeAlbedoCanvas(c, 1, 1),
      normalMap: buildNormalFromHeight(hgt, S, S, 4.0, 1, 1),
      roughnessMap: buildScalarTexture(rgh, S, S, 1, 1),
      aoMap: buildScalarTexture(ao, S, S, 1, 1),
    });
  })();

  // =========================================================
  // 9. RUNNING-BOND RUSTIC BRICK (512x512 PBR)
  // =========================================================
  const brickSet: PbrMapSet = (() => {
    const S = 512;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const hgt = new Float32Array(S * S);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);
    const rows = 8;
    const cols = 4;

    for (let y = 0; y < S; y++) {
      const v = y / S;
      const ry = v * rows;
      const row = Math.floor(ry);
      const ly = ry - row;
      const shift = (row % 2) * 0.5;
      const dyEdge = Math.min(ly, 1 - ly);
      const maskY = clamp01((dyEdge - 0.06) / 0.07);

      for (let x = 0; x < S; x++) {
        const u = x / S;
        const idx = y * S + x;
        const rx = u * cols + shift;
        const col = Math.floor(rx);
        const lx = rx - col;
        const dxEdge = Math.min(lx, 1 - lx);
        const maskX = clamp01((dxEdge - 0.03) / 0.045);

        const brickMask = Math.min(maskX, maskY);
        const grit = tileableFbm(u, v, 14, 3, 1201);
        const tone = (hash2i(col, row, 16, 1237) - 0.5) * 0.2;

        hgt[idx] = clamp01(brickMask * (0.72 + grit * 0.28));
        const p = idx * 4;
        if (brickMask > 0.1) {
          d[p] = Math.round(clamp01(0.76 + tone + grit * 0.14) * 255);
          d[p + 1] = Math.round(clamp01(0.4 + tone * 0.6 + grit * 0.08) * 255);
          d[p + 2] = Math.round(clamp01(0.28 + tone * 0.4 + grit * 0.06) * 255);
        } else {
          // Warm lime mortar
          d[p] = Math.round(clamp01(0.74 + grit * 0.12) * 255);
          d[p + 1] = Math.round(clamp01(0.7 + grit * 0.12) * 255);
          d[p + 2] = Math.round(clamp01(0.62 + grit * 0.1) * 255);
        }
        d[p + 3] = 255;

        rgh[idx] = clamp01(0.76 + grit * 0.16 + (1 - brickMask) * 0.12);
        ao[idx] = clamp01(0.44 + brickMask * 0.56);
      }
    }
    ctx.putImageData(img, 0, 0);

    return registerSet({
      map: finalizeAlbedoCanvas(c, 1, 1),
      normalMap: buildNormalFromHeight(hgt, S, S, 4.2, 1, 1),
      roughnessMap: buildScalarTexture(rgh, S, S, 1, 1),
      aoMap: buildScalarTexture(ao, S, S, 1, 1),
    });
  })();

  // =========================================================
  // 10. STUCCO / CREAM PLASTER (256x256 PBR)
  // =========================================================
  const plasterSet: PbrMapSet = (() => {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const hgt = new Float32Array(S * S);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);

    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const v = y / S;
        const idx = y * S + x;
        const trowel = tileableFbm(u, v, 5, 4, 1301);
        const pore = tileableValueNoise(u, v, 32, 1361);
        hgt[idx] = clamp01(trowel * 0.72 + pore * 0.28);
        const shade = Math.round((0.88 + (trowel - 0.5) * 0.14 + (pore - 0.5) * 0.05) * 255);
        const p = idx * 4;
        d[p] = shade;
        d[p + 1] = Math.round(shade * 0.98);
        d[p + 2] = Math.round(shade * 0.94);
        d[p + 3] = 255;
        rgh[idx] = clamp01(0.78 + pore * 0.16);
        ao[idx] = clamp01(0.84 + hgt[idx] * 0.16);
      }
    }
    ctx.putImageData(img, 0, 0);

    return registerSet({
      map: finalizeAlbedoCanvas(c, 2, 2),
      normalMap: buildNormalFromHeight(hgt, S, S, 1.4, 2, 2),
      roughnessMap: buildScalarTexture(rgh, S, S, 2, 2),
      aoMap: buildScalarTexture(ao, S, S, 2, 2),
    });
  })();

  // =========================================================
  // 11. WOVEN GOLDEN HAY / STRAW (256x256 PBR)
  // =========================================================
  const haySet: PbrMapSet = (() => {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#c99326';
    ctx.fillRect(0, 0, S, S);
    const hCanvas = document.createElement('canvas');
    hCanvas.width = hCanvas.height = S;
    const hCtx = hCanvas.getContext('2d')!;
    hCtx.fillStyle = '#555555';
    hCtx.fillRect(0, 0, S, S);

    const rr = seededRandom(1433);
    for (let i = 0; i < 1400; i++) {
      const sx = rr() * S;
      const sy = rr() * S;
      const ang = (rr() - 0.5) * 0.9;
      const len = 14 + rr() * 26;
      const ex = sx + Math.cos(ang) * len;
      const ey = sy + Math.sin(ang) * len;
      const bright = rr();
      ctx.strokeStyle =
        bright > 0.65 ? '#f5cf58' : bright > 0.3 ? '#dba332' : '#9c6e18';
      ctx.lineWidth = 1.3 + rr() * 1.1;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      const hv = Math.round(90 + bright * 165);
      hCtx.strokeStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.lineWidth = 1.8;
      hCtx.beginPath();
      hCtx.moveTo(sx, sy);
      hCtx.lineTo(ex, ey);
      hCtx.stroke();
    }
    const hgt = canvasToHeight(hCanvas);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) {
      rgh[i] = clamp01(0.95 - hgt[i] * 0.16);
      ao[i] = clamp01(0.5 + hgt[i] * 0.5);
    }

    return registerSet({
      map: finalizeAlbedoCanvas(c, 1, 1),
      normalMap: buildNormalFromHeight(hgt, S, S, 2.8, 1, 1),
      roughnessMap: buildScalarTexture(rgh, S, S, 1, 1),
      aoMap: buildScalarTexture(ao, S, S, 1, 1),
    });
  })();

  // =========================================================
  // 12. BRUSHED GALVANIZED METAL (256x256 PBR)
  // =========================================================
  const metalSet: PbrMapSet = (() => {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const hgt = new Float32Array(S * S);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);

    for (let y = 0; y < S; y++) {
      const v = y / S;
      const rowStreak = tileableValueNoise(0.2, v, 64, 1511);
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const idx = y * S + x;
        const streak = tileableValueNoise(u, v * 4, 8, 1549) * 0.5 + rowStreak * 0.5;
        const patina = tileableFbm(u, v, 6, 3, 1583);
        hgt[idx] = clamp01(0.4 + streak * 0.35 + patina * 0.25);

        const lum = Math.round(clamp01(0.84 + (streak - 0.5) * 0.14 + (patina - 0.5) * 0.1) * 255);
        const p = idx * 4;
        d[p] = lum;
        d[p + 1] = lum;
        d[p + 2] = Math.min(255, lum + 4);
        d[p + 3] = 255;

        // Sharp metallic sheen: 0.18..0.38
        rgh[idx] = clamp01(0.18 + patina * 0.14 + streak * 0.08);
        ao[idx] = clamp01(0.88 + hgt[idx] * 0.12);
      }
    }
    ctx.putImageData(img, 0, 0);

    return registerSet({
      map: finalizeAlbedoCanvas(c, 1, 1),
      normalMap: buildNormalFromHeight(hgt, S, S, 1.3, 1, 1),
      roughnessMap: buildScalarTexture(rgh, S, S, 1, 1),
      aoMap: buildScalarTexture(ao, S, S, 1, 1),
    });
  })();

  // =========================================================
  // 13. COUNTRY DIRT ROAD (512x256 PBR)
  // =========================================================
  const dirtRoadSet: PbrMapSet = (() => {
    const W = 512;
    const H = 256;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(W, H);
    const d = img.data;
    const hgt = new Float32Array(W * H);
    const rgh = new Float32Array(W * H);
    const ao = new Float32Array(W * H);

    for (let y = 0; y < H; y++) {
      const v = y / H;
      // Compacted tire tracks at v = 0.28 & v = 0.72
      const rut1 = Math.exp(-Math.pow((v - 0.28) / 0.09, 2));
      const rut2 = Math.exp(-Math.pow((v - 0.72) / 0.09, 2));
      const rut = Math.max(rut1, rut2);
      const edgeGrass = clamp01(Math.max(0, 0.11 - Math.min(v, 1 - v)) / 0.11);

      for (let x = 0; x < W; x++) {
        const u = x / W;
        const idx = y * W + x;
        const n1 = tileableFbm(u, v, 8, 4, 1613);
        const grit = tileableValueNoise(u, v, 40, 1657);
        const pebble = tileableValueNoise(u, v, 24, 1693);
        const isStone = pebble > 0.85 && edgeGrass < 0.25;

        const elev = clamp01(0.55 - rut * 0.28 + n1 * 0.24 + grit * 0.1 + (isStone ? 0.2 : 0));
        hgt[idx] = elev;

        let r = 206 - rut * 38 + (n1 - 0.5) * 34 + (isStone ? 20 : 0);
        let g = 170 - rut * 34 + (n1 - 0.5) * 28 + (isStone ? 18 : 0);
        let b = 118 - rut * 26 + (n1 - 0.5) * 22 + (isStone ? 16 : 0);

        if (edgeGrass > 0) {
          r = r * (1 - edgeGrass * 0.7) + 104 * (edgeGrass * 0.7);
          g = g * (1 - edgeGrass * 0.7) + 148 * (edgeGrass * 0.7);
          b = b * (1 - edgeGrass * 0.7) + 56 * (edgeGrass * 0.7);
        }
        const p = idx * 4;
        d[p] = Math.min(255, Math.max(0, Math.round(r)));
        d[p + 1] = Math.min(255, Math.max(0, Math.round(g)));
        d[p + 2] = Math.min(255, Math.max(0, Math.round(b)));
        d[p + 3] = 255;

        // Compacted wheel ruts catch slightly more grazing sun sheen
        rgh[idx] = clamp01(0.94 - rut * 0.16 - (isStone ? 0.18 : 0) + (grit - 0.5) * 0.08);
        ao[idx] = clamp01(0.88 - rut * 0.18 + (elev - 0.5) * 0.14);
      }
    }
    ctx.putImageData(img, 0, 0);

    return registerSet({
      map: finalizeAlbedoCanvas(c, 12, 1),
      normalMap: buildNormalFromHeight(hgt, W, H, 2.8, 12, 1),
      roughnessMap: buildScalarTexture(rgh, W, H, 12, 1),
      aoMap: buildScalarTexture(ao, W, H, 12, 1),
    });
  })();

  // =========================================================
  // 14. RIVER GRAVEL DRIVEWAY (256x256 PBR)
  // =========================================================
  const gravelSet: PbrMapSet = (() => {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const hCanvas = document.createElement('canvas');
    hCanvas.width = hCanvas.height = S;
    const hCtx = hCanvas.getContext('2d')!;
    ctx.fillStyle = '#c49e6a';
    ctx.fillRect(0, 0, S, S);
    hCtx.fillStyle = '#606060';
    hCtx.fillRect(0, 0, S, S);

    const rr = seededRandom(1741);
    for (let i = 0; i < 1200; i++) {
      const px = rr() * S;
      const py = rr() * S;
      const rx = 2.0 + rr() * 4.2;
      const ry = 1.6 + rr() * 3.4;
      const ang = rr() * Math.PI;
      const shade = 148 + Math.round(rr() * 76);
      const warm = Math.round(rr() * 24);
      ctx.fillStyle = `rgb(${Math.min(255, shade + warm)}, ${Math.min(255, shade + Math.round(warm * 0.4))}, ${Math.max(80, shade - 22)})`;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, ang, 0, Math.PI * 2);
      ctx.fill();

      const hv = 135 + Math.round(rr() * 115);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.beginPath();
      hCtx.ellipse(px, py, rx, ry, ang, 0, Math.PI * 2);
      hCtx.fill();
    }
    const hgt = canvasToHeight(hCanvas);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) {
      rgh[i] = clamp01(0.95 - hgt[i] * 0.22);
      ao[i] = clamp01(0.55 + hgt[i] * 0.45);
    }

    return registerSet({
      map: finalizeAlbedoCanvas(c, 2, 5),
      normalMap: buildNormalFromHeight(hgt, S, S, 2.6, 2, 5),
      roughnessMap: buildScalarTexture(rgh, S, S, 2, 5),
      aoMap: buildScalarTexture(ao, S, S, 2, 5),
    });
  })();

  // =========================================================
  // 15. STYLIZED LEAF CLUSTER FOLIAGE (256x256 PBR)
  // =========================================================
  const foliageSet: PbrMapSet = (() => {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const hCanvas = document.createElement('canvas');
    hCanvas.width = hCanvas.height = S;
    const hCtx = hCanvas.getContext('2d')!;
    ctx.fillStyle = '#cfcfcf';
    ctx.fillRect(0, 0, S, S);
    hCtx.fillStyle = '#555555';
    hCtx.fillRect(0, 0, S, S);

    const rr = seededRandom(1823);
    for (let i = 0; i < 650; i++) {
      const lx = rr() * S;
      const ly = rr() * S;
      const r = 6 + rr() * 12;
      const t = rr();
      const v = Math.round(170 + t * 80);
      ctx.fillStyle = `rgb(${Math.round(v * 0.94)}, ${v}, ${Math.round(v * 0.88)})`;
      ctx.beginPath();
      ctx.ellipse(lx, ly, r, r * 0.72, rr() * Math.PI, 0, Math.PI * 2);
      ctx.fill();

      const hv = Math.round(80 + t * 170);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.beginPath();
      hCtx.ellipse(lx, ly, r * 0.9, r * 0.65, rr() * Math.PI, 0, Math.PI * 2);
      hCtx.fill();
    }
    const hgt = canvasToHeight(hCanvas);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) {
      // Waxed outer leaves catch subtle sunlight sheen (0.64..0.90)
      rgh[i] = clamp01(0.9 - hgt[i] * 0.26);
      ao[i] = clamp01(0.58 + hgt[i] * 0.42);
    }

    return registerSet({
      map: finalizeAlbedoCanvas(c, 2, 2),
      normalMap: buildNormalFromHeight(hgt, S, S, 2.2, 2, 2),
      roughnessMap: buildScalarTexture(rgh, S, S, 2, 2),
      aoMap: buildScalarTexture(ao, S, S, 2, 2),
    });
  })();

  // =========================================================
  // 16. TREE BARK (256x256 PBR)
  // =========================================================
  const barkSet: PbrMapSet = (() => {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(S, S);
    const d = img.data;
    const hgt = new Float32Array(S * S);
    const rgh = new Float32Array(S * S);
    const ao = new Float32Array(S * S);

    for (let y = 0; y < S; y++) {
      const v = y / S;
      for (let x = 0; x < S; x++) {
        const u = x / S;
        const idx = y * S + x;
        const warp = tileableFbm(u, v, 6, 3, 1901) * 0.08;
        const furrow = Math.sin(((u + warp) * 18) * Math.PI * 2) * 0.5 + 0.5;
        const crack = tileableFbm(u * 2, v * 0.5, 8, 3, 1949);
        const elev = clamp01(Math.pow(furrow, 0.8) * 0.65 + crack * 0.35);
        hgt[idx] = elev;
        const p = idx * 4;
        d[p] = Math.round(74 + elev * 68);
        d[p + 1] = Math.round(48 + elev * 46);
        d[p + 2] = Math.round(28 + elev * 28);
        d[p + 3] = 255;
        rgh[idx] = clamp01(0.84 + (1 - elev) * 0.14);
        ao[idx] = clamp01(0.38 + elev * 0.62);
      }
    }
    ctx.putImageData(img, 0, 0);

    return registerSet({
      map: finalizeAlbedoCanvas(c, 1, 1),
      normalMap: buildNormalFromHeight(hgt, S, S, 4.0, 1, 1),
      roughnessMap: buildScalarTexture(rgh, S, S, 1, 1),
      aoMap: buildScalarTexture(ao, S, S, 1, 1),
    });
  })();

  // =========================================================
  // 17. DUAL SEAMLESS WATER CAPILLARY NORMAL MAPS (256x256)
  // =========================================================
  const makeWaterNormal = (seed: number, freqMul: number, strength: number, rep: number) => {
    const S = 256;
    const hgt = new Float32Array(S * S);
    for (let y = 0; y < S; y++) {
      const ny = (y / S) * Math.PI * 2;
      for (let x = 0; x < S; x++) {
        const nx = (x / S) * Math.PI * 2;
        const w1 = Math.sin(nx * 3 * freqMul + Math.cos(ny * 2 * freqMul) * 1.1);
        const w2 = Math.cos(ny * 4 * freqMul - Math.sin(nx * 3 * freqMul) * 0.85);
        const w3 = Math.sin((nx * 2 + ny * 3) * 2 * freqMul) * 0.45;
        const fine = tileableFbm(x / S, y / S, 8, 3, seed) - 0.5;
        hgt[y * S + x] = clamp01(0.5 + (w1 * 0.22 + w2 * 0.2 + w3 * 0.12) + fine * 0.28);
      }
    }
    return register(buildNormalFromHeight(hgt, S, S, strength, rep, rep), true);
  };
  const waterNormal = makeWaterNormal(2027, 1, 1.8, 3);
  const waterNormal2 = makeWaterNormal(2099, 2, 1.35, 5);

  // =========================================================
  // 18. SKY & FX SPRITES (preserved & refined)
  // =========================================================
  const shCanvas = document.createElement('canvas');
  shCanvas.width = shCanvas.height = 256;
  const shCtx = shCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(128, 128, 10, 128, 128, 126);
  shGrad.addColorStop(0, 'rgba(255, 250, 220, 0.95)');
  shGrad.addColorStop(0.24, 'rgba(255, 228, 148, 0.55)');
  shGrad.addColorStop(0.55, 'rgba(255, 200, 110, 0.16)');
  shGrad.addColorStop(1, 'rgba(255, 190, 90, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 256, 256);
  const sunHalo = register(new THREE.CanvasTexture(shCanvas), false);
  sunHalo.colorSpace = THREE.SRGBColorSpace;

  const mCanvas = document.createElement('canvas');
  mCanvas.width = mCanvas.height = 256;
  const mCtx = mCanvas.getContext('2d')!;
  mCtx.fillStyle = '#dce6f5';
  mCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18; i++) {
    const cx = rand() * 256;
    const cy = rand() * 256;
    const r = 18 + rand() * 38;
    const mg = mCtx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    mg.addColorStop(0, 'rgba(130, 146, 174, 0.34)');
    mg.addColorStop(1, 'rgba(130, 146, 174, 0)');
    mCtx.fillStyle = mg;
    mCtx.beginPath();
    mCtx.arc(cx, cy, r, 0, Math.PI * 2);
    mCtx.fill();
  }
  for (let i = 0; i < 42; i++) {
    const cx = rand() * 256;
    const cy = rand() * 256;
    const r = 3 + rand() * 11;
    mCtx.fillStyle = 'rgba(105, 120, 148, 0.28)';
    mCtx.beginPath();
    mCtx.arc(cx, cy, r, 0, Math.PI * 2);
    mCtx.fill();
    mCtx.strokeStyle = 'rgba(244, 248, 255, 0.35)';
    mCtx.lineWidth = 1.2;
    mCtx.beginPath();
    mCtx.arc(cx - r * 0.12, cy - r * 0.12, r * 0.92, Math.PI * 0.85, Math.PI * 1.9);
    mCtx.stroke();
  }
  const moonMap = register(new THREE.CanvasTexture(mCanvas), false);
  moonMap.colorSpace = THREE.SRGBColorSpace;

  const mhCanvas = document.createElement('canvas');
  mhCanvas.width = mhCanvas.height = 256;
  const mhCtx = mhCanvas.getContext('2d')!;
  const mhGrad = mhCtx.createRadialGradient(128, 128, 12, 128, 128, 126);
  mhGrad.addColorStop(0, 'rgba(220, 236, 255, 0.88)');
  mhGrad.addColorStop(0.28, 'rgba(154, 194, 248, 0.42)');
  mhGrad.addColorStop(0.6, 'rgba(108, 148, 214, 0.12)');
  mhGrad.addColorStop(1, 'rgba(80, 120, 190, 0)');
  mhCtx.fillStyle = mhGrad;
  mhCtx.fillRect(0, 0, 256, 256);
  const moonHalo = register(new THREE.CanvasTexture(mhCanvas), false);
  moonHalo.colorSpace = THREE.SRGBColorSpace;

  const cCanvas = document.createElement('canvas');
  cCanvas.width = cCanvas.height = 128;
  const cCtx = cCanvas.getContext('2d')!;
  const cGrad = cCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  cGrad.addColorStop(0, 'rgba(14, 24, 12, 0.68)');
  cGrad.addColorStop(0.48, 'rgba(18, 28, 14, 0.38)');
  cGrad.addColorStop(1, 'rgba(18, 28, 14, 0)');
  cCtx.fillStyle = cGrad;
  cCtx.fillRect(0, 0, 128, 128);
  const contactShadow = register(new THREE.CanvasTexture(cCanvas), false);

  const glCanvas = document.createElement('canvas');
  glCanvas.width = glCanvas.height = 128;
  const glCtx = glCanvas.getContext('2d')!;
  const glGrad = glCtx.createRadialGradient(64, 64, 2, 64, 64, 62);
  glGrad.addColorStop(0, 'rgba(255, 232, 145, 0.92)');
  glGrad.addColorStop(0.45, 'rgba(255, 200, 80, 0.36)');
  glGrad.addColorStop(1, 'rgba(255, 180, 50, 0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 128, 128);
  const softGlow = register(new THREE.CanvasTexture(glCanvas), false);
  softGlow.colorSpace = THREE.SRGBColorSpace;

  const smCanvas = document.createElement('canvas');
  smCanvas.width = smCanvas.height = 64;
  const smCtx = smCanvas.getContext('2d')!;
  const smGrad = smCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  smGrad.addColorStop(0, 'rgba(255, 252, 244, 0.9)');
  smGrad.addColorStop(0.7, 'rgba(240, 236, 228, 0.5)');
  smGrad.addColorStop(1, 'rgba(240, 236, 228, 0)');
  smCtx.fillStyle = smGrad;
  smCtx.fillRect(0, 0, 64, 64);
  const smokePuff = register(new THREE.CanvasTexture(smCanvas), false);
  smokePuff.colorSpace = THREE.SRGBColorSpace;

  return {
    grass: grassSet,
    soil: soilSet,
    wood: woodSet,
    woodDark: woodDarkSet,
    barnSiding: barnSidingSet,
    roofShingle: roofShingleSet,
    roofTile: roofTileSet,
    stone: stoneSet,
    brick: brickSet,
    plaster: plasterSet,
    hay: haySet,
    metal: metalSet,
    dirtRoad: dirtRoadSet,
    gravel: gravelSet,
    foliage: foliageSet,
    bark: barkSet,
    waterNormal,
    waterNormal2,

    grassMap: grassSet.map as THREE.CanvasTexture,
    grassBump: grassSet.normalMap,
    soilMap: soilSet.map as THREE.CanvasTexture,
    soilBump: soilSet.normalMap,
    woodMap: woodSet.map as THREE.CanvasTexture,
    dirtRoadMap: dirtRoadSet.map as THREE.CanvasTexture,
    waterBump: waterNormal,

    sunHalo,
    moonMap,
    moonHalo,
    contactShadow,
    softGlow,
    smokePuff,

    setAnisotropy: (value: number) => {
      const clamped = Math.max(1, Math.round(value));
      for (const tex of allAniso) {
        if (tex.anisotropy !== clamped) {
          tex.anisotropy = clamped;
          tex.needsUpdate = true;
        }
      }
    },
    dispose: () => {
      for (const tex of allDisposable) {
        tex.dispose();
      }
    },
  };
}
