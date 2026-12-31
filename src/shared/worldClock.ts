import { FARM_BALANCE_CONFIG, WeatherId } from './farmBalance';

export type DayPhase = 'morning' | 'noon' | 'evening';
export type WeatherKind = WeatherId;

export const DAY_CYCLE_SEC = FARM_BALANCE_CONFIG.meta.timeCycle.dayCycleSeconds; // 5 minutes (300s)
export const PHASE_DURATION_SEC = FARM_BALANCE_CONFIG.meta.timeCycle.phaseDurationSeconds; // 100s each
export const WEATHER_CYCLE_SEC = FARM_BALANCE_CONFIG.meta.timeCycle.weatherCycleSeconds; // 20 minutes (1200s)
export const WEATHER_ACTIVE_SEC = 3 * 60; // 3 minutes (180s) active per 20-minute roll

export interface WeatherMeta {
  id: WeatherKind;
  label: string;
  effectShort: string;
  /** ตัวคูณความเร็วโต (สูงกว่า 1 = โตไวขึ้น, คำนวณจาก 1 / growthTimeMultiplier) */
  cropSpeedMult: number;
  coinBonusMult: number;
  animalBonusExp: number;
  mutationChanceBonus: number;
  expMultiplier: number;
  accentColor: string;
}

const makeMeta = (id: WeatherKind): WeatherMeta => {
  const w = FARM_BALANCE_CONFIG.weathers[id];
  return {
    id,
    label: w.label,
    effectShort: w.effectShort,
    cropSpeedMult: Number((1 / Math.max(0.25, w.growthTimeMultiplier)).toFixed(2)),
    coinBonusMult: w.coinBonusMult,
    animalBonusExp: id === 'snow' ? 1 : 0,
    mutationChanceBonus: w.mutationChanceBonus,
    expMultiplier: w.expMultiplier,
    accentColor: w.accentColor,
  };
};

export const WEATHER_META: Record<WeatherKind, WeatherMeta> = {
  rain: makeMeta('rain'),
  snow: makeMeta('snow'),
  spring: makeMeta('spring'),
  heat: makeMeta('heat'),
};

export const PHASE_LABEL: Record<DayPhase, string> = {
  morning: 'เช้า',
  noon: 'กลางวัน',
  evening: 'เย็น',
};

const WEATHER_ORDER: WeatherKind[] = ['rain', 'snow', 'spring', 'heat'];

/**
 * Deterministic hash so all players and the server agree on the exact same
 * weather during every 20-minute epoch bucket without client-side spoofing.
 */
function bucketHash(bucket: number): number {
  let x = (bucket ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return x;
}

export interface ServerClockSnapshot {
  serverNowMs: number;
  phase: DayPhase;
  phaseLabel: string;
  /** 0..1 position within the full 5-minute morning->noon->evening loop */
  cycleProgress: number;
  /** Seconds until next phase switch */
  phaseRemainingSec: number;
  /** Suggested visual lighting timeOfDay (0..1) */
  lightingTime: number;
  weather: WeatherKind;
  /** true during the first 3 minutes of each 20-minute cycle */
  weatherActive: boolean;
  /** Active weather kind, or 'clear' during the 17-minute normal window */
  weatherEffective: WeatherKind | 'clear';
  weatherLabel: string;
  weatherEffect: string;
  weatherCropMult: number;
  weatherCoinMult: number;
  weatherAnimalBonusExp: number;
  /** Seconds remaining in active weather (when active) or until next weather roll (when clear) */
  weatherRemainingSec: number;
  /** Seconds until the next 20-minute random weather roll */
  nextWeatherSec: number;
  /** Thailand UTC+7 calendar day key (YYYY-MM-DD) for Daily Login anti-cheat */
  dayKey: string;
  nextDailyResetSec: number;
}

export function getThailandDayKey(nowMs: number): { dayKey: string; nextDailyResetSec: number } {
  const offsetMs = 7 * 60 * 60 * 1000;
  const shifted = new Date(nowMs + offsetMs);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const dayStartMs = Date.UTC(y, shifted.getUTCMonth(), shifted.getUTCDate()) - offsetMs;
  const nextResetMs = dayStartMs + 24 * 60 * 60 * 1000;
  const nextDailyResetSec = Math.max(0, Math.ceil((nextResetMs - nowMs) / 1000));
  return { dayKey: `${y}-${m}-${d}`, nextDailyResetSec };
}

export function computeWorldClock(nowMs: number): ServerClockSnapshot {
  const totalSec = nowMs / 1000;

  // 5-minute repeating day cycle: Morning -> Noon -> Evening
  const cycleSec = ((totalSec % DAY_CYCLE_SEC) + DAY_CYCLE_SEC) % DAY_CYCLE_SEC;
  const cycleProgress = cycleSec / DAY_CYCLE_SEC;

  let phase: DayPhase = 'morning';
  let phaseRemainingSec = 0;
  let lightingTime = 0.3;

  if (cycleSec < PHASE_DURATION_SEC) {
    phase = 'morning';
    phaseRemainingSec = Math.ceil(PHASE_DURATION_SEC - cycleSec);
    // Smooth sunrise through bright morning (0.24 -> 0.44)
    lightingTime = 0.24 + (cycleSec / PHASE_DURATION_SEC) * 0.20;
  } else if (cycleSec < PHASE_DURATION_SEC * 2) {
    phase = 'noon';
    phaseRemainingSec = Math.ceil(PHASE_DURATION_SEC * 2 - cycleSec);
    // High noon swinging smoothly into warm afternoon (0.44 -> 0.62)
    lightingTime = 0.44 + ((cycleSec - PHASE_DURATION_SEC) / PHASE_DURATION_SEC) * 0.18;
  } else {
    phase = 'evening';
    phaseRemainingSec = Math.ceil(DAY_CYCLE_SEC - cycleSec);
    // Continuous wrap: golden sunset -> twilight -> moonlit night -> pre-dawn (0.62 -> 1.24 ≡ 0.24)
    const raw = 0.62 + ((cycleSec - PHASE_DURATION_SEC * 2) / PHASE_DURATION_SEC) * 0.62;
    lightingTime = raw % 1;
  }

  // 20-minute random deterministic weather bucket; active for only 3 minutes per cycle
  const weatherBucket = Math.floor(totalSec / WEATHER_CYCLE_SEC);
  const weather = WEATHER_ORDER[bucketHash(weatherBucket) % WEATHER_ORDER.length];
  const weatherSec = ((totalSec % WEATHER_CYCLE_SEC) + WEATHER_CYCLE_SEC) % WEATHER_CYCLE_SEC;
  const weatherActive = weatherSec < WEATHER_ACTIVE_SEC;
  const weatherEffective: WeatherKind | 'clear' = weatherActive ? weather : 'clear';
  const nextWeatherSec = Math.ceil(WEATHER_CYCLE_SEC - weatherSec);
  const weatherRemainingSec = weatherActive
    ? Math.ceil(WEATHER_ACTIVE_SEC - weatherSec)
    : nextWeatherSec;
  const meta = WEATHER_META[weather];

  const { dayKey, nextDailyResetSec } = getThailandDayKey(nowMs);

  return {
    serverNowMs: Math.floor(nowMs),
    phase,
    phaseLabel: PHASE_LABEL[phase],
    cycleProgress,
    phaseRemainingSec,
    lightingTime,
    weather,
    weatherActive,
    weatherEffective,
    weatherLabel: weatherActive ? meta.label : 'อากาศปกติ',
    weatherEffect: weatherActive
      ? meta.effectShort
      : 'สภาพอากาศปกติ · รอสุ่มรอบถัดไป',
    weatherCropMult: weatherActive ? meta.cropSpeedMult : 1,
    weatherCoinMult: weatherActive ? meta.coinBonusMult : 1,
    weatherAnimalBonusExp: weatherActive ? meta.animalBonusExp : 0,
    weatherRemainingSec,
    nextWeatherSec,
    dayKey,
    nextDailyResetSec,
  };
}

export interface DailyRewardDef {
  day: number;
  coins: number;
  diamonds: number;
  material?: 'screw' | 'plank' | 'tape' | 'axe' | 'saw' | 'dynamite';
  materialQty?: number;
  label: string;
}

export const DAILY_REWARDS: DailyRewardDef[] = [
  { day: 1, coins: 120, diamonds: 2, label: '120 เหรียญ + 2 เพชร' },
  { day: 2, coins: 160, diamonds: 2, material: 'screw', materialQty: 2, label: '160 + 2 เพชร + สกรู×2' },
  { day: 3, coins: 220, diamonds: 3, material: 'axe', materialQty: 2, label: '220 + 3 เพชร + ขวาน×2' },
  { day: 4, coins: 280, diamonds: 3, material: 'plank', materialQty: 2, label: '280 + 3 เพชร + ไม้×2' },
  { day: 5, coins: 350, diamonds: 5, material: 'saw', materialQty: 2, label: '350 + 5 เพชร + เลื่อย×2' },
  { day: 6, coins: 420, diamonds: 6, material: 'tape', materialQty: 2, label: '420 + 6 เพชร + เทป×2' },
  { day: 7, coins: 650, diamonds: 15, material: 'dynamite', materialQty: 2, label: '650 + 15 เพชร + ระเบิด×2' },
];
