// ระบบคำนวณสมดุลเกมฟาร์ม 3D (ดึงค่าตรงจาก farm_balance_config.json เพื่อปรับจูนง่ายโดยไม่แตะโค้ดเกม)
import rawConfig from '../../farm_balance_config.json';

export type WeatherId = 'rain' | 'snow' | 'spring' | 'heat';
export type BalancedCropId = 'pumpkin' | 'mushroom' | 'watermelon';
export type BalancedAnimalId = 'fish' | 'sheep' | 'turkey';
export type MutationTier = 1 | 2 | 3 | 4;

export interface WeatherBalanceConfig {
  id: WeatherId;
  label: string;
  effectShort: string;
  growthTimeMultiplier: number;
  fishCycleMultiplier: number;
  mutationChanceBonus: number;
  expMultiplier: number;
  coinBonusMult: number;
  favoredCrops: BalancedCropId[];
  favoredGrowthMultiplier: number;
  cropWateringMode: 'auto_watered' | 'frost_chilled' | 'normal' | 'frequent_water';
  accentColor: string;
}

export interface CropBalanceConfig {
  id: BalancedCropId;
  name: string;
  enName: string;
  unlockLevel: number;
  seedCost: number;
  growSeconds: number;
  baseSellPrice: number;
  expPerPlot: number;
  baseMutationChance: number;
  favoredWeather: WeatherId;
  favoredWeatherBonus: number;
  mutationLabels: Record<'1' | '2' | '3' | '4', string>;
}

export interface AnimalBalanceConfig {
  id: BalancedAnimalId;
  name: string;
  unlockLevel: number;
  cycleSeconds: number;
  yieldPerAnimal: number;
  baseSellPrice: number;
  expPerAnimal: number;
  upgradeDropChance: number;
  upgradePool: Array<'screw' | 'plank' | 'tape'>;
}

export interface DailyQuestBalanceItem {
  id: string;
  title: string;
  desc: string;
  metric: string;
  target: number;
  diamondReward: number;
  coinReward: number;
  expReward: number;
}

export interface FarmBalanceConfig {
  meta: {
    version: string;
    saveVersion: number;
    clockSource: string;
    timeCycle: {
      dayCycleSeconds: number;
      phaseDurationSeconds: number;
      phases: string[];
      weatherCycleSeconds: number;
      allowSpeedUpButtons: boolean;
    };
    pens: {
      maxAnimalsPerPen: number;
      maxFishPerPond: number;
    };
    mutation: {
      multipliers: MutationTier[];
      maxChance: number;
      tierWeightsWhenMutated: Record<'2' | '3' | '4', number>;
    };
  };
  weathers: Record<WeatherId, WeatherBalanceConfig>;
  crops: Record<BalancedCropId, CropBalanceConfig>;
  animals: Record<BalancedAnimalId, AnimalBalanceConfig>;
  dailyQuests: {
    resetIntervalSeconds: number;
    resetTimezone: string;
    completionBonusThreshold: number;
    completionBonusReward: {
      diamonds: number;
      coins: number;
      exp: number;
    };
    quests: DailyQuestBalanceItem[];
  };
}

export const FARM_BALANCE_CONFIG = rawConfig as FarmBalanceConfig;

export interface CropHarvestStats {
  cropId: BalancedCropId;
  weatherId: WeatherId;
  mutation: MutationTier;
  mutationLabel: string;
  sellPrice: number;
  exp: number;
  actualGrowSeconds: number;
  wateringMode: WeatherBalanceConfig['cropWateringMode'];
}

export interface GroupYieldStats {
  animalId: BalancedAnimalId;
  weatherId: WeatherId;
  count: number;
  totalYield: number;
  totalCoins: number;
  totalExp: number;
  cycleSeconds: number;
  expectedUpgradeDrops: number;
  upgradeDropChance: number;
}

/**
 * 1) คำนวณโอกาสติดสถานะกลายพันธุ์ตามฤดูกาลของพืช (จำกัดเพดานสูงสุด 0.85)
 */
export function getMutationChance(
  config: FarmBalanceConfig,
  cropId: BalancedCropId,
  weatherId: WeatherId
): number {
  const crop = config.crops[cropId];
  const weather = config.weathers[weatherId];
  const isFavored = crop.favoredWeather === weatherId;
  const raw =
    crop.baseMutationChance +
    weather.mutationChanceBonus +
    (isFavored ? crop.favoredWeatherBonus : 0);
  // จำกัดเพดานไม่ให้เกินค่า maxChance (0.85) เพื่อกันเศรษฐกิจพัง
  return Math.min(config.meta.mutation.maxChance, Math.max(0, Number(raw.toFixed(4))));
}

/**
 * 2) สุ่มระดับสถานะกลายพันธุ์ (1 | 2 | 3 | 4) โดยรับ rng จากภายนอกเพื่อรองรับ Seeded RNG / Unit Test
 */
export function rollCropMutation(
  config: FarmBalanceConfig,
  cropId: BalancedCropId,
  weatherId: WeatherId,
  rng: () => number = Math.random
): MutationTier {
  const chance = getMutationChance(config, cropId, weatherId);
  if (rng() >= chance) return 1;

  const w = config.meta.mutation.tierWeightsWhenMutated;
  const totalWeight = w['2'] + w['3'] + w['4'];
  const roll = rng() * totalWeight;

  if (roll < w['2']) return 2;
  if (roll < w['2'] + w['3']) return 3;
  return 4;
}

/**
 * 3) คำนวณราคาขายสุทธิ, EXP และเวลาโตจริง (เลือก favoredGrowthMultiplier หากไวกว่า)
 */
export function calculateCropHarvestStats(
  config: FarmBalanceConfig,
  cropId: BalancedCropId,
  weatherId: WeatherId,
  mutation: MutationTier,
  weatherBonusMultiplier = 1.0
): CropHarvestStats {
  const crop = config.crops[cropId];
  const weather = config.weathers[weatherId];
  const isFavored = weather.favoredCrops.includes(cropId);

  // เลือกตัวคูณเวลาโตที่ไวที่สุดหากพืชเข้ากับสภาพอากาศปัจจุบัน
  const growMult = isFavored
    ? Math.min(weather.growthTimeMultiplier, weather.favoredGrowthMultiplier)
    : weather.growthTimeMultiplier;

  const actualGrowSeconds = Math.max(5, Math.round(crop.growSeconds * growMult));
  const sellPrice = Math.round(
    crop.baseSellPrice * mutation * weather.coinBonusMult * weatherBonusMultiplier
  );
  // สถานะกลายพันธุ์ช่วยเพิ่ม EXP เล็กน้อยตามระดับความหายาก
  const mutationExpBonus = mutation === 1 ? 1 : 1 + (mutation - 1) * 0.25;
  const exp = Math.round(crop.expPerPlot * weather.expMultiplier * mutationExpBonus);

  return {
    cropId,
    weatherId,
    mutation,
    mutationLabel: crop.mutationLabels[String(mutation) as '1' | '2' | '3' | '4'],
    sellPrice,
    exp,
    actualGrowSeconds,
    wateringMode: weather.cropWateringMode,
  };
}

/**
 * 4) คำนวณเหรียญ, EXP และรอบเวลารวมของคอกสัตว์/บ่อปลา (clamp 0..4 และอ่าน fishCycleMultiplier จาก config ตรงๆ)
 */
export function calculateGroupYield(
  config: FarmBalanceConfig,
  animalId: BalancedAnimalId,
  weatherId: WeatherId,
  count: number
): GroupYieldStats {
  const animal = config.animals[animalId];
  const weather = config.weathers[weatherId];
  const maxAllowed =
    animalId === 'fish'
      ? config.meta.pens.maxFishPerPond
      : config.meta.pens.maxAnimalsPerPen;

  // จำกัดจำนวนสัตว์ให้อยู่ในช่วง 0..4
  const clampedCount = Math.max(0, Math.min(maxAllowed, Math.floor(count)));

  // อ่าน fishCycleMultiplier จาก config.weathers[weatherId] โดยตรงแทน hardcode
  const cycleMult = animalId === 'fish' ? weather.fishCycleMultiplier : 1.0;
  const cycleSeconds = Math.max(10, Math.round(animal.cycleSeconds * cycleMult));

  const totalYield = clampedCount * animal.yieldPerAnimal;
  const totalCoins = Math.round(totalYield * animal.baseSellPrice * weather.coinBonusMult);
  const totalExp = Math.round(clampedCount * animal.expPerAnimal * weather.expMultiplier);
  const expectedUpgradeDrops = Number((clampedCount * animal.upgradeDropChance).toFixed(2));

  return {
    animalId,
    weatherId,
    count: clampedCount,
    totalYield,
    totalCoins,
    totalExp,
    cycleSeconds,
    expectedUpgradeDrops,
    upgradeDropChance: animal.upgradeDropChance,
  };
}

/** Helper สำหรับใช้ตัวคูณสภาพอากาศกับพืชทั่วไปของเกม */
export function getMutationLabelForAnyCrop(
  cropId: string,
  mutation: MutationTier
): string {
  if (cropId in FARM_BALANCE_CONFIG.crops) {
    const c = FARM_BALANCE_CONFIG.crops[cropId as BalancedCropId];
    return c.mutationLabels[String(mutation) as '1' | '2' | '3' | '4'];
  }
  const generic: Record<MutationTier, string> = {
    1: 'ปกติ',
    2: 'คุณภาพดี (×2)',
    3: 'ประกายทอง (×3)',
    4: 'ตำนานหายาก (×4)',
  };
  return generic[mutation];
}
