export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type ShadowQuality = 'off' | 'soft' | 'high' | 'ultra';
export type FpsCap = 30 | 60 | 90 | 120 | 0; // 0 = Unlimited (match monitor refresh rate)
export type ResolutionScale = 0.75 | 1.0 | 1.25 | 1.5 | 2.0;
export type LightingMode = 'auto' | 'day' | 'golden' | 'overcast' | 'night';

export interface GraphicsSettings {
  quality: GraphicsQuality;
  resolutionScale: ResolutionScale;
  shadowQuality: ShadowQuality;
  bloomEnabled: boolean;
  atmosphereEnabled: boolean;
  waterReflections: boolean;
  lightingMode: LightingMode;
  fpsCap: FpsCap;
  showFpsCounter: boolean;
  autoSmoothFps: boolean;
}

export interface GraphicsPresetDef {
  id: GraphicsQuality;
  label: string;
  enLabel: string;
  desc: string;
  settings: Omit<GraphicsSettings, 'fpsCap' | 'showFpsCounter' | 'autoSmoothFps' | 'lightingMode'>;
}

export const GRAPHICS_STORAGE_KEY = 'sunnyvale_graphics_v1';

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPresetDef> = {
  low: {
    id: 'low',
    label: 'ประหยัด',
    enLabel: 'Low',
    desc: 'ลื่นไหลสูงสุด เหมาะกับมือถือรุ่นเก่าหรือประหยัดแบตเตอรี่',
    settings: {
      quality: 'low',
      resolutionScale: 0.75,
      shadowQuality: 'off',
      bloomEnabled: false,
      atmosphereEnabled: false,
      waterReflections: false,
    },
  },
  medium: {
    id: 'medium',
    label: 'สมดุล',
    enLabel: 'Medium',
    desc: 'คมชัดมาตรฐาน เงานุ่มนวล สวยงามและเฟรมเรตนิ่ง',
    settings: {
      quality: 'medium',
      resolutionScale: 1.0,
      shadowQuality: 'soft',
      bloomEnabled: false,
      atmosphereEnabled: true,
      waterReflections: true,
    },
  },
  high: {
    id: 'high',
    label: 'สูง',
    enLabel: 'High',
    desc: 'เทคเจอ PBR คมชัด (Normal/Roughness/AO) เงาละเอียด ท้องฟ้าสมจริง และแสงแดดอุ่นฟุ้งนุ่ม',
    settings: {
      quality: 'high',
      resolutionScale: 1.25,
      shadowQuality: 'high',
      bloomEnabled: true,
      atmosphereEnabled: true,
      waterReflections: true,
    },
  },
  ultra: {
    id: 'ultra',
    label: 'สมจริงสูงสุด',
    enLabel: 'Ultra',
    desc: 'ระดับ 2K เทคเจอ PBR เต็มพิกัด เงาชัดสุด แสงสะท้อนน้ำและท้องฟ้า Bloom เต็มรูปแบบ',
    settings: {
      quality: 'ultra',
      resolutionScale: 2.0,
      shadowQuality: 'ultra',
      bloomEnabled: true,
      atmosphereEnabled: true,
      waterReflections: true,
    },
  },
};

export const GRAPHICS_PRESET_LIST: GraphicsPresetDef[] = [
  GRAPHICS_PRESETS.low,
  GRAPHICS_PRESETS.medium,
  GRAPHICS_PRESETS.high,
  GRAPHICS_PRESETS.ultra,
];

export const RESOLUTION_OPTIONS: Array<{ value: ResolutionScale; label: string; tag: string }> = [
  { value: 0.75, label: '0.75×', tag: 'ประหยัด' },
  { value: 1.0, label: '1.0×', tag: 'มาตรฐาน' },
  { value: 1.25, label: '1.25×', tag: 'คมชัด' },
  { value: 1.5, label: '1.5×', tag: 'สูง' },
  { value: 2.0, label: '2.0×', tag: 'Retina' },
];

export const SHADOW_OPTIONS: Array<{ value: ShadowQuality; label: string }> = [
  { value: 'off', label: 'ปิด' },
  { value: 'soft', label: 'นุ่ม' },
  { value: 'high', label: 'คมชัด' },
  { value: 'ultra', label: 'สูงสุด' },
];

export const FPS_OPTIONS: Array<{ value: FpsCap; label: string; hint: string }> = [
  { value: 30, label: '30', hint: 'ประหยัด' },
  { value: 60, label: '60', hint: 'แนะนำ' },
  { value: 90, label: '90', hint: 'ลื่น' },
  { value: 120, label: '120', hint: 'ลื่นมาก' },
  { value: 0, label: 'ไม่จำกัด', hint: 'ตามจอ' },
];

export const LIGHTING_MODE_OPTIONS: Array<{ value: LightingMode; label: string; hint: string }> = [
  { value: 'auto', label: 'ตามเวลาจริง', hint: 'Auto' },
  { value: 'day', label: 'แดดใส', hint: 'Day' },
  { value: 'golden', label: 'แสงทอง', hint: 'Golden' },
  { value: 'overcast', label: 'ฟ้าครึ้ม', hint: 'Cloudy' },
  { value: 'night', label: 'กลางคืน', hint: 'Night' },
];

export function getDefaultGraphicsSettings(): GraphicsSettings {
  const isSmallTouch =
    typeof window !== 'undefined' &&
    window.innerWidth <= 640 &&
    'ontouchstart' in window;
  const preset = isSmallTouch ? GRAPHICS_PRESETS.medium : GRAPHICS_PRESETS.high;
  return {
    ...preset.settings,
    lightingMode: 'auto',
    fpsCap: 60,
    showFpsCounter: false,
    autoSmoothFps: true,
  };
}

export function loadGraphicsSettings(): GraphicsSettings {
  const fallback = getDefaultGraphicsSettings();
  try {
    const raw = localStorage.getItem(GRAPHICS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
    const validQuality: GraphicsQuality =
      parsed.quality === 'low' ||
      parsed.quality === 'medium' ||
      parsed.quality === 'high' ||
      parsed.quality === 'ultra'
        ? parsed.quality
        : fallback.quality;
    const validRes: ResolutionScale =
      parsed.resolutionScale === 0.75 ||
      parsed.resolutionScale === 1.0 ||
      parsed.resolutionScale === 1.25 ||
      parsed.resolutionScale === 1.5 ||
      parsed.resolutionScale === 2.0
        ? parsed.resolutionScale
        : fallback.resolutionScale;
    const validShadow: ShadowQuality =
      parsed.shadowQuality === 'off' ||
      parsed.shadowQuality === 'soft' ||
      parsed.shadowQuality === 'high' ||
      parsed.shadowQuality === 'ultra'
        ? parsed.shadowQuality
        : fallback.shadowQuality;
    const validFps: FpsCap =
      parsed.fpsCap === 30 ||
      parsed.fpsCap === 60 ||
      parsed.fpsCap === 90 ||
      parsed.fpsCap === 120 ||
      parsed.fpsCap === 0
        ? parsed.fpsCap
        : fallback.fpsCap;

    const validLighting: LightingMode =
      parsed.lightingMode === 'auto' ||
      parsed.lightingMode === 'day' ||
      parsed.lightingMode === 'golden' ||
      parsed.lightingMode === 'overcast' ||
      parsed.lightingMode === 'night'
        ? parsed.lightingMode
        : 'auto';

    return {
      quality: validQuality,
      resolutionScale: validRes,
      shadowQuality: validShadow,
      bloomEnabled: typeof parsed.bloomEnabled === 'boolean' ? parsed.bloomEnabled : fallback.bloomEnabled,
      atmosphereEnabled:
        typeof parsed.atmosphereEnabled === 'boolean' ? parsed.atmosphereEnabled : fallback.atmosphereEnabled,
      waterReflections:
        typeof parsed.waterReflections === 'boolean' ? parsed.waterReflections : fallback.waterReflections,
      lightingMode: validLighting,
      fpsCap: validFps,
      showFpsCounter: typeof parsed.showFpsCounter === 'boolean' ? parsed.showFpsCounter : false,
      autoSmoothFps: typeof parsed.autoSmoothFps === 'boolean' ? parsed.autoSmoothFps : true,
    };
  } catch {
    return fallback;
  }
}

export function saveGraphicsSettings(settings: GraphicsSettings): void {
  try {
    localStorage.setItem(GRAPHICS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export interface PerformanceTelemetry {
  fps: number;
  frameMs: number;
  renderWidth: number;
  renderHeight: number;
  effectiveDpr: number;
  bloomActive: boolean;
  isSoftwareGl: boolean;
  drawCalls: number;
}
