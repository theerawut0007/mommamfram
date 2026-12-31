import * as THREE from 'three';

export type HdriPresetId = 'day' | 'golden' | 'overcast' | 'night';
export type LightingMode = 'auto' | HdriPresetId;

interface HdriSpec {
  zenith: [number, number, number];
  horizon: [number, number, number];
  ground: [number, number, number];
  sunDir: [number, number, number];
  sunColor: [number, number, number];
  sunRadiance: number;
  sunTightness: number;
  mieColor: [number, number, number];
  mieStrength: number;
  cloudAmt: number;
  cloudColor: [number, number, number];
  starStrength: number;
}

const HDRI_SPECS: Record<HdriPresetId, HdriSpec> = {
  day: {
    zenith: [0.16, 0.44, 0.96],
    horizon: [0.84, 0.91, 1.0],
    ground: [0.16, 0.28, 0.1],
    sunDir: [0.46, 0.64, 0.61],
    sunColor: [1.0, 0.94, 0.8],
    sunRadiance: 14.0,
    sunTightness: 320.0,
    mieColor: [1.0, 0.92, 0.74],
    mieStrength: 1.85,
    cloudAmt: 0.42,
    cloudColor: [1.05, 1.02, 0.98],
    starStrength: 0.0,
  },
  golden: {
    zenith: [0.16, 0.24, 0.56],
    horizon: [1.18, 0.58, 0.28],
    ground: [0.22, 0.16, 0.08],
    sunDir: [-0.76, 0.22, 0.61],
    sunColor: [1.0, 0.64, 0.26],
    sunRadiance: 12.0,
    sunTightness: 220.0,
    mieColor: [1.0, 0.54, 0.24],
    mieStrength: 2.35,
    cloudAmt: 0.5,
    cloudColor: [1.35, 0.78, 0.48],
    starStrength: 0.08,
  },
  overcast: {
    zenith: [0.36, 0.44, 0.54],
    horizon: [0.64, 0.7, 0.76],
    ground: [0.14, 0.19, 0.14],
    sunDir: [0.12, 0.88, 0.46],
    sunColor: [0.92, 0.96, 1.0],
    sunRadiance: 2.6,
    sunTightness: 28.0,
    mieColor: [0.85, 0.9, 0.96],
    mieStrength: 0.65,
    cloudAmt: 0.82,
    cloudColor: [0.78, 0.82, 0.88],
    starStrength: 0.0,
  },
  night: {
    zenith: [0.02, 0.045, 0.14],
    horizon: [0.08, 0.14, 0.28],
    ground: [0.025, 0.038, 0.055],
    sunDir: [-0.52, 0.58, -0.62],
    sunColor: [0.76, 0.88, 1.0],
    sunRadiance: 4.5,
    sunTightness: 180.0,
    mieColor: [0.46, 0.66, 1.0],
    mieStrength: 0.72,
    cloudAmt: 0.24,
    cloudColor: [0.14, 0.22, 0.36],
    starStrength: 1.0,
  },
};

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;
  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

function fbm3(x: number, y: number, z: number): number {
  return (
    smoothNoise3(x, y, z) * 0.55 +
    smoothNoise3(x * 2.04, y * 2.04, z * 2.04) * 0.3 +
    smoothNoise3(x * 4.11, y * 4.11, z * 4.11) * 0.15
  );
}

function buildHdrEquirectTexture(spec: HdriSpec, useHalfFloat: boolean): THREE.DataTexture {
  const W = 256;
  const H = 128;
  const count = W * H * 4;
  const floatData = useHalfFloat ? new Uint16Array(count) : new Uint8Array(count);

  const sLen = Math.hypot(spec.sunDir[0], spec.sunDir[1], spec.sunDir[2]);
  const sdx = spec.sunDir[0] / sLen;
  const sdy = spec.sunDir[1] / sLen;
  const sdz = spec.sunDir[2] / sLen;

  const toOut = (val: number): number => {
    if (useHalfFloat) {
      return THREE.DataUtils.toHalfFloat(clamp(val, 0, 65000));
    }
    // Soft Reinhard compression fallback for non-half-float devices
    const mapped = val / (1 + val * 0.35);
    return Math.round(clamp(Math.pow(mapped, 1 / 2.2), 0, 1) * 255);
  };

  for (let y = 0; y < H; y++) {
    // v = 0 bottom (-PI/2), v = 1 top (+PI/2)
    const v = (y + 0.5) / H;
    const phi = (v - 0.5) * Math.PI;
    const cosPhi = Math.cos(phi);
    const dy = Math.sin(phi);

    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      const theta = (u - 0.5) * Math.PI * 2;
      const dx = Math.cos(theta) * cosPhi;
      const dz = Math.sin(theta) * cosPhi;

      let r: number;
      let g: number;
      let b: number;

      if (dy >= 0) {
        const t = Math.pow(dy, 0.52);
        r = spec.horizon[0] + (spec.zenith[0] - spec.horizon[0]) * t;
        g = spec.horizon[1] + (spec.zenith[1] - spec.horizon[1]) * t;
        b = spec.horizon[2] + (spec.zenith[2] - spec.horizon[2]) * t;

        // Subtle Rayleigh horizon sheen
        const horizBand = Math.exp(-dy * 6.5);
        r += spec.horizon[0] * horizBand * 0.16;
        g += spec.horizon[1] * horizBand * 0.14;
        b += spec.horizon[2] * horizBand * 0.12;

        // Procedural sky clouds for natural glossy reflections across truck, glass & water
        if (spec.cloudAmt > 0.01 && dy > 0.03) {
          const projX = (dx / (dy + 0.22)) * 1.45;
          const projZ = (dz / (dy + 0.22)) * 1.45;
          const cn = fbm3(projX, dy * 1.8, projZ);
          const threshold = 0.72 - spec.cloudAmt * 0.36;
          const mask = clamp((cn - threshold) / 0.22, 0, 1) * clamp(dy * 5.0, 0, 1);
          const sunDotC = Math.max(0, dx * sdx + dy * sdy + dz * sdz);
          const cBoost = 0.72 + Math.pow(sunDotC, 3.0) * 0.55;
          r = r * (1 - mask * 0.72) + spec.cloudColor[0] * cBoost * (mask * 0.72);
          g = g * (1 - mask * 0.72) + spec.cloudColor[1] * cBoost * (mask * 0.72);
          b = b * (1 - mask * 0.72) + spec.cloudColor[2] * cBoost * (mask * 0.72);
        }

        // Crisp HDR sun/moon disc & Mie aureole scattering
        const sunDot = Math.max(0, dx * sdx + dy * sdy + dz * sdz);
        const mieHalo = Math.pow(sunDot, 12.0) * 0.42 * spec.mieStrength + Math.pow(sunDot, 4.0) * 0.12 * spec.mieStrength;
        const disc = Math.pow(sunDot, spec.sunTightness) * spec.sunRadiance;
        r += spec.mieColor[0] * mieHalo + spec.sunColor[0] * disc;
        g += spec.mieColor[1] * mieHalo + spec.sunColor[1] * disc;
        b += spec.mieColor[2] * mieHalo + spec.sunColor[2] * disc;

        // Subtle starfield sparkle in night HDRI reflections
        if (spec.starStrength > 0.01 && dy > 0.08) {
          const st = hash3(Math.floor(dx * 95), Math.floor(dy * 95), Math.floor(dz * 95));
          if (st > 0.996) {
            const lum = (st - 0.996) * 450 * spec.starStrength;
            r += lum * 0.9;
            g += lum * 0.95;
            b += lum * 1.1;
          }
        }
      } else {
        // Soft meadow/horizon bounce below the horizon
        const gt = clamp(Math.pow(-dy, 0.55) * 1.35, 0, 1);
        r = spec.horizon[0] * 0.62 + (spec.ground[0] - spec.horizon[0] * 0.62) * gt;
        g = spec.horizon[1] * 0.62 + (spec.ground[1] - spec.horizon[1] * 0.62) * gt;
        b = spec.horizon[2] * 0.62 + (spec.ground[2] - spec.horizon[2] * 0.62) * gt;
        // Subtle green foliage noise bounce
        const gn = (hash3(x * 0.12, y * 0.12, 3.1) - 0.5) * 0.04;
        r += gn;
        g += gn * 1.4;
      }

      const idx = (y * W + x) * 4;
      floatData[idx] = toOut(r);
      floatData[idx + 1] = toOut(g);
      floatData[idx + 2] = toOut(b);
      floatData[idx + 3] = useHalfFloat ? THREE.DataUtils.toHalfFloat(1.0) : 255;
    }
  }

  const tex = new THREE.DataTexture(
    floatData,
    W,
    H,
    THREE.RGBAFormat,
    useHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType
  );
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = useHalfFloat ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralHdriBank {
  maps: Partial<Record<HdriPresetId, THREE.Texture>>;
  dispose: () => void;
}

/**
 * Bakes 4 zero-dependency procedural HDRI equirectangular environments into PMREM cubemaps
 * (day, golden hour, overcast/rain, starlit night) with true HDR sun radiance (>1.0).
 * Safely falls back to LDR UnsignedByteType or null if the WebGL driver cannot bake PMREM.
 */
export function createProceduralHdriBank(renderer: THREE.WebGLRenderer): ProceduralHdriBank | null {
  const gl = renderer.getContext();
  if (!gl || gl.isContextLost()) return null;

  const isWebGL2 =
    typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  const canHalfFloat =
    isWebGL2 &&
    !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));

  const tryBake = (useHalfFloat: boolean): ProceduralHdriBank | null => {
    let pmrem: THREE.PMREMGenerator | null = null;
    const maps: Partial<Record<HdriPresetId, THREE.Texture>> = {};
    const disposables: THREE.RenderTarget[] = [];
    try {
      if (gl.isContextLost()) return null;
      pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();

      for (const id of Object.keys(HDRI_SPECS) as HdriPresetId[]) {
        if (gl.isContextLost()) {
          throw new Error('WebGL context lost during HDRI bake');
        }
        const equirect = buildHdrEquirectTexture(HDRI_SPECS[id], useHalfFloat);
        try {
          const rt = pmrem.fromEquirectangular(equirect);
          maps[id] = rt.texture;
          disposables.push(rt);
        } finally {
          equirect.dispose();
        }
      }

      return {
        maps,
        dispose: () => {
          for (const rt of disposables) rt.dispose();
        },
      };
    } catch {
      for (const rt of disposables) rt.dispose();
      return null;
    } finally {
      pmrem?.dispose();
    }
  };

  if (!canHalfFloat) {
    return null;
  }
  return tryBake(true);
}

/**
 * Physically-based atmospheric Sky Dome ShaderMaterial featuring:
 * - Rayleigh + Henyey-Greenstein Mie scattering
 * - Belt of Venus warm-pink twilight horizon band
 * - Animated multi-octave volumetric-look FBM clouds with sun-side silver/gold scattering
 * - Night starfield sparkle + subtle Milky Way dust band
 * - Seamless ground bounce horizon fade matching scene.fog
 */
export function createPhysicalSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      topColor: { value: new THREE.Color(0x1f5ec2) },
      horizonColor: { value: new THREE.Color(0xa6d8f2) },
      groundColor: { value: new THREE.Color(0x4b7832) },
      sunDir: { value: new THREE.Vector3(0.4, 0.6, -0.5).normalize() },
      sunColor: { value: new THREE.Color(0xffebc2) },
      sunGlowIntensity: { value: 0.72 },
      moonDir: { value: new THREE.Vector3(-0.4, 0.5, -0.5).normalize() },
      moonColor: { value: new THREE.Color(0xb8d4ff) },
      moonGlowIntensity: { value: 0.0 },
      uTwilight: { value: 0.0 },
      uNight: { value: 0.0 },
      uCloudCoverage: { value: 0.42 },
      uCloudOpacity: { value: 0.78 },
      uCloudTint: { value: new THREE.Color(0xffffff) },
      uCloudShadow: { value: new THREE.Color(0x7d9bbd) },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 groundColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform float sunGlowIntensity;
      uniform vec3 moonDir;
      uniform vec3 moonColor;
      uniform float moonGlowIntensity;
      uniform float uTwilight;
      uniform float uNight;
      uniform float uCloudCoverage;
      uniform float uCloudOpacity;
      uniform vec3 uCloudTint;
      uniform vec3 uCloudShadow;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 5; i++) {
          v += a * noise2(p);
          p = rot * p * 2.05 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      // Henyey-Greenstein Mie forward scattering phase
      float miePhase(float cosTheta, float g) {
        float g2 = g * g;
        return (1.0 - g2) / (4.0 * 3.1415926 * pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.001), 1.5));
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sDir = normalize(sunDir);
        vec3 mDir = normalize(moonDir);
        float h = dir.y;

        // 1. Rayleigh atmospheric gradient (dense warm/bright horizon -> deep clear zenith)
        float rayleighCurve = pow(max(clamp(h, 0.0, 1.0), 0.0001), 0.48);
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, rayleighCurve)
          : mix(horizonColor, groundColor, clamp(-h * 4.2, 0.0, 1.0));

        // 2. Optical-depth horizon haze glow
        float horizonGlow = exp(-max(h, 0.0) * 6.0);
        col += horizonColor * horizonGlow * (0.14 + uTwilight * 0.22);

        // 3. Belt of Venus (soft rosy-lavender anti-solar twilight arch)
        if (h >= 0.0 && uTwilight > 0.01) {
          float antiSun = max(dot(dir, -sDir), 0.0);
          float dBelt = (h - 0.14) / 0.14;
          float beltBand = exp(-(dBelt * dBelt));
          col = mix(col, vec3(0.68, 0.44, 0.62), beltBand * antiSun * uTwilight * 0.42);
        }

        // 4. Henyey-Greenstein Mie Sun Scattering + crisp corona
        float sunCos = max(dot(dir, sDir), 0.0001);
        float mie = miePhase(sunCos, 0.78) * 0.18 + pow(sunCos, 8.0) * 0.34 + pow(sunCos, 96.0) * 0.85;
        col += sunColor * mie * sunGlowIntensity * smoothstep(-0.12, 0.06, h);

        // 5. Cool silver Moon Mie halo at night
        float moonCos = max(dot(dir, mDir), 0.0001);
        float moonScatter = pow(moonCos, 10.0) * 0.26 + pow(moonCos, 82.0) * 0.62;
        col += moonColor * moonScatter * moonGlowIntensity * smoothstep(-0.08, 0.05, h);

        // 6. Night sky Milky Way dust band + sparkling procedural micro-stars
        if (uNight > 0.01 && h > 0.02) {
          float mwAxis = abs(dot(dir, normalize(vec3(0.35, 0.68, -0.64))));
          float mwBand = exp(-mwAxis * 7.5);
          float mwNoise = fbm2(dir.xz / (h + 0.3) * 3.8 + vec2(2.4, 1.1));
          vec3 mwCol = vec3(0.18, 0.24, 0.42) * mwBand * smoothstep(0.32, 0.85, mwNoise) * 0.65;
          col += mwCol * uNight * smoothstep(0.02, 0.22, h);

          // Crisp micro-starfield grid on sky sphere
          vec2 stUv = dir.xz / (h + 0.18) * 64.0;
          vec2 cell = floor(stUv);
          vec2 f = fract(stUv) - 0.5;
          float rnd = hash21(cell);
          if (rnd > 0.968) {
            float twinkle = 0.72 + 0.28 * sin(uTime * (2.0 + rnd * 4.0) + rnd * 62.0);
            float dist = length(f);
            float star = smoothstep(0.22, 0.02, dist) * (rnd - 0.968) * 32.0;
            vec3 starTint = mix(vec3(0.82, 0.9, 1.0), vec3(1.0, 0.92, 0.78), fract(rnd * 17.3));
            col += starTint * star * twinkle * uNight * smoothstep(0.04, 0.2, h) * (1.0 - sunCos * 0.6);
          }
        }

        // 7. Animated procedural volumetric-look FBM clouds with silver-lining scattering
        if (h > 0.02 && uCloudOpacity > 0.01) {
          vec2 cloudUv = dir.xz / (h + 0.24);
          vec2 wind = vec2(uTime * 0.014, uTime * 0.004);
          float nBase = fbm2(cloudUv * 1.45 + wind);
          float nDetail = fbm2(cloudUv * 3.2 - wind * 0.7 + vec2(4.2, 8.7));
          float densityShape = nBase * 0.72 + nDetail * 0.28;
          float threshold = mix(0.76, 0.34, uCloudCoverage);
          float cloudMask = smoothstep(threshold, threshold + 0.24, densityShape);

          // Directional lighting offset toward the sun for pseudo-volumetric tops vs cool undersides
          vec2 sunStep = normalize(sDir.xz + vec2(0.0001)) * 0.09;
          float nTowardSun = fbm2((cloudUv + sunStep) * 1.45 + wind);
          float lightDot = clamp((nBase - nTowardSun) * 3.8 + 0.56, 0.0, 1.0);
          float silverLining = pow(sunCos, 6.0) * (1.0 - cloudMask * 0.45) * sunGlowIntensity * 0.85;

          vec3 cloudCol = mix(uCloudShadow, uCloudTint, lightDot);
          cloudCol += sunColor * silverLining * 0.75;
          // Fade softly into horizon fog so clouds never clip sharply
          float horizonFade = smoothstep(0.02, 0.24, h);
          col = mix(col, cloudCol, cloudMask * horizonFade * uCloudOpacity);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
