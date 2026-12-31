// server.ts
import crypto from "crypto";
import fs from "fs";
import http from "http";
import path from "path";
import express from "express";
import { createServer as createViteServer } from "vite";
import { WebSocketServer, WebSocket } from "ws";

// farm_balance_config.json
var farm_balance_config_default = {
  meta: {
    version: "2.0.0",
    saveVersion: 2,
    clockSource: "server_utc",
    timeCycle: {
      dayCycleSeconds: 300,
      phaseDurationSeconds: 100,
      phases: ["morning", "noon", "evening"],
      weatherCycleSeconds: 1200,
      allowSpeedUpButtons: false
    },
    pens: {
      maxAnimalsPerPen: 4,
      maxFishPerPond: 4
    },
    mutation: {
      multipliers: [1, 2, 3, 4],
      maxChance: 0.85,
      tierWeightsWhenMutated: {
        "2": 65,
        "3": 27,
        "4": 8
      }
    }
  },
  weathers: {
    rain: {
      id: "rain",
      label: "\u0E1D\u0E19\u0E15\u0E01",
      effectShort: "\u0E23\u0E14\u0E19\u0E49\u0E33\u0E2D\u0E31\u0E15\u0E42\u0E19\u0E21\u0E31\u0E15\u0E34 \xB7 \u0E1E\u0E37\u0E0A\u0E42\u0E15\u0E44\u0E27 -20% \xB7 \u0E42\u0E2D\u0E01\u0E32\u0E2A\u0E01\u0E25\u0E32\u0E22\u0E1E\u0E31\u0E19\u0E18\u0E38\u0E4C +12%",
      growthTimeMultiplier: 0.8,
      fishCycleMultiplier: 0.85,
      mutationChanceBonus: 0.12,
      expMultiplier: 1.05,
      coinBonusMult: 1,
      favoredCrops: ["mushroom"],
      favoredGrowthMultiplier: 0.7,
      cropWateringMode: "auto_watered",
      accentColor: "#5da6e8"
    },
    snow: {
      id: "snow",
      label: "\u0E2B\u0E34\u0E21\u0E30\u0E15\u0E01",
      effectShort: "\u0E1B\u0E01\u0E04\u0E25\u0E38\u0E21\u0E2B\u0E34\u0E21\u0E30 \xB7 \u0E1E\u0E37\u0E0A\u0E42\u0E15\u0E0A\u0E49\u0E32 +15% \xB7 \u0E14\u0E23\u0E2D\u0E1B\u0E02\u0E2D\u0E07\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14\u0E2A\u0E39\u0E07\u0E02\u0E36\u0E49\u0E19",
      growthTimeMultiplier: 1.15,
      fishCycleMultiplier: 1.1,
      mutationChanceBonus: 0.18,
      expMultiplier: 1.1,
      coinBonusMult: 1,
      favoredCrops: ["pumpkin"],
      favoredGrowthMultiplier: 0.85,
      cropWateringMode: "frost_chilled",
      accentColor: "#98d2eb"
    },
    spring: {
      id: "spring",
      label: "\u0E24\u0E14\u0E39\u0E43\u0E1A\u0E44\u0E21\u0E49\u0E1C\u0E25\u0E34",
      effectShort: "\u0E14\u0E2D\u0E01\u0E44\u0E21\u0E49\u0E1A\u0E32\u0E19 \xB7 \u0E42\u0E2D\u0E01\u0E32\u0E2A\u0E01\u0E25\u0E32\u0E22\u0E1E\u0E31\u0E19\u0E18\u0E38\u0E4C +15% \xB7 EXP +15%",
      growthTimeMultiplier: 0.88,
      fishCycleMultiplier: 0.92,
      mutationChanceBonus: 0.15,
      expMultiplier: 1.15,
      coinBonusMult: 1.05,
      favoredCrops: ["pumpkin", "mushroom", "watermelon"],
      favoredGrowthMultiplier: 0.82,
      cropWateringMode: "normal",
      accentColor: "#f08db4"
    },
    heat: {
      id: "heat",
      label: "\u0E23\u0E49\u0E2D\u0E19",
      effectShort: "\u0E41\u0E14\u0E14\u0E08\u0E49\u0E32 \xB7 \u0E1E\u0E37\u0E0A\u0E17\u0E19\u0E23\u0E49\u0E2D\u0E19\u0E42\u0E15\u0E44\u0E27 -25% \xB7 \u0E02\u0E32\u0E22\u0E42\u0E1A\u0E19\u0E31\u0E2A +10%",
      growthTimeMultiplier: 1.05,
      fishCycleMultiplier: 1,
      mutationChanceBonus: 0.1,
      expMultiplier: 1,
      coinBonusMult: 1.1,
      favoredCrops: ["watermelon", "pumpkin"],
      favoredGrowthMultiplier: 0.75,
      cropWateringMode: "frequent_water",
      accentColor: "#f0a236"
    }
  },
  crops: {
    pumpkin: {
      id: "pumpkin",
      name: "\u0E1F\u0E31\u0E01\u0E17\u0E2D\u0E07",
      enName: "Pumpkin",
      unlockLevel: 2,
      seedCost: 10,
      growSeconds: 65,
      baseSellPrice: 28,
      expPerPlot: 12,
      baseMutationChance: 0.18,
      favoredWeather: "snow",
      favoredWeatherBonus: 0.22,
      mutationLabels: {
        "1": "\u0E1F\u0E31\u0E01\u0E17\u0E2D\u0E07\u0E1B\u0E01\u0E15\u0E34",
        "2": "\u0E1F\u0E31\u0E01\u0E17\u0E2D\u0E07\u0E19\u0E49\u0E33\u0E04\u0E49\u0E32\u0E07\u0E41\u0E02\u0E47\u0E07",
        "3": "\u0E1F\u0E31\u0E01\u0E17\u0E2D\u0E07\u0E17\u0E2D\u0E07\u0E04\u0E33",
        "4": "\u0E1F\u0E31\u0E01\u0E17\u0E2D\u0E07\u0E08\u0E31\u0E01\u0E23\u0E1E\u0E23\u0E23\u0E14\u0E34"
      }
    },
    mushroom: {
      id: "mushroom",
      name: "\u0E40\u0E2B\u0E47\u0E14",
      enName: "Mushroom",
      unlockLevel: 3,
      seedCost: 14,
      growSeconds: 50,
      baseSellPrice: 34,
      expPerPlot: 14,
      baseMutationChance: 0.2,
      favoredWeather: "rain",
      favoredWeatherBonus: 0.25,
      mutationLabels: {
        "1": "\u0E40\u0E2B\u0E47\u0E14\u0E1B\u0E48\u0E32\u0E1B\u0E01\u0E15\u0E34",
        "2": "\u0E40\u0E2B\u0E47\u0E14\u0E25\u0E30\u0E2D\u0E2D\u0E07\u0E1D\u0E19",
        "3": "\u0E40\u0E2B\u0E47\u0E14\u0E40\u0E23\u0E37\u0E2D\u0E07\u0E41\u0E2A\u0E07",
        "4": "\u0E40\u0E2B\u0E47\u0E14\u0E04\u0E23\u0E34\u0E2A\u0E15\u0E31\u0E25\u0E2A\u0E32\u0E22\u0E23\u0E38\u0E49\u0E07"
      }
    },
    watermelon: {
      id: "watermelon",
      name: "\u0E41\u0E15\u0E07\u0E42\u0E21",
      enName: "Watermelon",
      unlockLevel: 4,
      seedCost: 18,
      growSeconds: 80,
      baseSellPrice: 44,
      expPerPlot: 18,
      baseMutationChance: 0.16,
      favoredWeather: "heat",
      favoredWeatherBonus: 0.24,
      mutationLabels: {
        "1": "\u0E41\u0E15\u0E07\u0E42\u0E21\u0E2B\u0E27\u0E32\u0E19\u0E09\u0E48\u0E33",
        "2": "\u0E41\u0E15\u0E07\u0E42\u0E21\u0E2D\u0E32\u0E1A\u0E41\u0E14\u0E14",
        "3": "\u0E41\u0E15\u0E07\u0E42\u0E21\u0E17\u0E31\u0E1A\u0E17\u0E34\u0E21",
        "4": "\u0E41\u0E15\u0E07\u0E42\u0E21\u0E2A\u0E38\u0E23\u0E34\u0E22\u0E31\u0E19\u0E17\u0E2D\u0E07\u0E04\u0E33"
      }
    }
  },
  animals: {
    fish: {
      id: "fish",
      name: "\u0E1B\u0E25\u0E32\u0E04\u0E32\u0E23\u0E4C\u0E1B\u0E17\u0E2D\u0E07 (\u0E1A\u0E48\u0E2D\u0E1B\u0E25\u0E32)",
      unlockLevel: 2,
      cycleSeconds: 70,
      yieldPerAnimal: 1,
      baseSellPrice: 26,
      expPerAnimal: 9,
      upgradeDropChance: 0.18,
      upgradePool: ["screw", "plank", "tape"]
    },
    sheep: {
      id: "sheep",
      name: "\u0E41\u0E01\u0E30\u0E02\u0E19\u0E1F\u0E39 (\u0E04\u0E2D\u0E01\u0E41\u0E01\u0E30)",
      unlockLevel: 3,
      cycleSeconds: 90,
      yieldPerAnimal: 1,
      baseSellPrice: 38,
      expPerAnimal: 12,
      upgradeDropChance: 0.22,
      upgradePool: ["screw", "plank", "tape"]
    },
    turkey: {
      id: "turkey",
      name: "\u0E44\u0E01\u0E48\u0E07\u0E27\u0E07 (\u0E04\u0E2D\u0E01\u0E44\u0E01\u0E48\u0E07\u0E27\u0E07)",
      unlockLevel: 4,
      cycleSeconds: 105,
      yieldPerAnimal: 1,
      baseSellPrice: 48,
      expPerAnimal: 15,
      upgradeDropChance: 0.25,
      upgradePool: ["screw", "plank", "tape"]
    }
  },
  dailyQuests: {
    resetIntervalSeconds: 86400,
    resetTimezone: "UTC",
    completionBonusThreshold: 5,
    completionBonusReward: {
      diamonds: 3,
      coins: 180,
      exp: 40
    },
    quests: [
      {
        id: "dq_seasonal_harvest",
        title: "\u0E40\u0E01\u0E47\u0E1A\u0E40\u0E01\u0E35\u0E48\u0E22\u0E27\u0E1E\u0E37\u0E0A\u0E15\u0E32\u0E21\u0E24\u0E14\u0E39\u0E01\u0E32\u0E25",
        desc: "\u0E40\u0E01\u0E47\u0E1A\u0E40\u0E01\u0E35\u0E48\u0E22\u0E27\u0E1C\u0E31\u0E01\u0E2B\u0E23\u0E37\u0E2D\u0E1E\u0E37\u0E0A\u0E24\u0E14\u0E39\u0E01\u0E32\u0E25\u0E04\u0E23\u0E1A 6 \u0E04\u0E23\u0E31\u0E49\u0E07",
        metric: "harvests",
        target: 6,
        diamondReward: 2,
        coinReward: 90,
        expReward: 20
      },
      {
        id: "dq_mutation_hunt",
        title: "\u0E19\u0E31\u0E01\u0E25\u0E48\u0E32\u0E1E\u0E37\u0E0A\u0E01\u0E25\u0E32\u0E22\u0E1E\u0E31\u0E19\u0E18\u0E38\u0E4C",
        desc: "\u0E40\u0E01\u0E47\u0E1A\u0E40\u0E01\u0E35\u0E48\u0E22\u0E27\u0E1E\u0E37\u0E0A\u0E15\u0E34\u0E14\u0E2A\u0E16\u0E32\u0E19\u0E30\u0E1E\u0E34\u0E40\u0E28\u0E29 (x2 \u0E02\u0E36\u0E49\u0E19\u0E44\u0E1B) \u0E04\u0E23\u0E1A 2 \u0E04\u0E23\u0E31\u0E49\u0E07",
        metric: "mutationsFound",
        target: 2,
        diamondReward: 3,
        coinReward: 110,
        expReward: 28
      },
      {
        id: "dq_pen_4",
        title: "\u0E04\u0E19\u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E2A\u0E31\u0E15\u0E27\u0E4C\u0E21\u0E37\u0E2D\u0E17\u0E2D\u0E07",
        desc: "\u0E40\u0E01\u0E47\u0E1A\u0E1C\u0E25\u0E1C\u0E25\u0E34\u0E15\u0E08\u0E32\u0E01\u0E04\u0E2D\u0E01\u0E2A\u0E31\u0E15\u0E27\u0E4C\u0E04\u0E23\u0E1A 4 \u0E0A\u0E34\u0E49\u0E19",
        metric: "animalCollected",
        target: 4,
        diamondReward: 2,
        coinReward: 95,
        expReward: 24
      },
      {
        id: "dq_fish_4",
        title: "\u0E0A\u0E32\u0E27\u0E1B\u0E23\u0E30\u0E21\u0E07\u0E1A\u0E48\u0E2D\u0E1B\u0E25\u0E32\u0E2A\u0E38\u0E02\u0E43\u0E08",
        desc: "\u0E40\u0E01\u0E47\u0E1A\u0E1B\u0E25\u0E32\u0E08\u0E32\u0E01\u0E1A\u0E48\u0E2D\u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E1B\u0E25\u0E32\u0E04\u0E23\u0E1A 4 \u0E15\u0E31\u0E27",
        metric: "fishCollected",
        target: 4,
        diamondReward: 2,
        coinReward: 100,
        expReward: 24
      },
      {
        id: "dq_xmas_truck",
        title: "\u0E02\u0E1A\u0E27\u0E19\u0E23\u0E16\u0E1A\u0E23\u0E23\u0E17\u0E38\u0E01\u0E04\u0E23\u0E34\u0E2A\u0E15\u0E4C\u0E21\u0E32\u0E2A",
        desc: "\u0E2A\u0E48\u0E07\u0E2D\u0E2D\u0E40\u0E14\u0E2D\u0E23\u0E4C\u0E14\u0E49\u0E27\u0E22\u0E23\u0E16\u0E1A\u0E23\u0E23\u0E17\u0E38\u0E01\u0E2A\u0E48\u0E07\u0E02\u0E2D\u0E07 2 \u0E40\u0E17\u0E35\u0E48\u0E22\u0E27",
        metric: "ordersCompleted",
        target: 2,
        diamondReward: 3,
        coinReward: 140,
        expReward: 30
      }
    ]
  }
};

// src/shared/farmBalance.ts
var FARM_BALANCE_CONFIG = farm_balance_config_default;

// src/shared/worldClock.ts
var DAY_CYCLE_SEC = FARM_BALANCE_CONFIG.meta.timeCycle.dayCycleSeconds;
var PHASE_DURATION_SEC = FARM_BALANCE_CONFIG.meta.timeCycle.phaseDurationSeconds;
var WEATHER_CYCLE_SEC = FARM_BALANCE_CONFIG.meta.timeCycle.weatherCycleSeconds;
var WEATHER_ACTIVE_SEC = 3 * 60;
var makeMeta = (id) => {
  const w = FARM_BALANCE_CONFIG.weathers[id];
  return {
    id,
    label: w.label,
    effectShort: w.effectShort,
    cropSpeedMult: Number((1 / Math.max(0.25, w.growthTimeMultiplier)).toFixed(2)),
    coinBonusMult: w.coinBonusMult,
    animalBonusExp: id === "snow" ? 1 : 0,
    mutationChanceBonus: w.mutationChanceBonus,
    expMultiplier: w.expMultiplier,
    accentColor: w.accentColor
  };
};
var WEATHER_META = {
  rain: makeMeta("rain"),
  snow: makeMeta("snow"),
  spring: makeMeta("spring"),
  heat: makeMeta("heat")
};
var PHASE_LABEL = {
  morning: "\u0E40\u0E0A\u0E49\u0E32",
  noon: "\u0E01\u0E25\u0E32\u0E07\u0E27\u0E31\u0E19",
  evening: "\u0E40\u0E22\u0E47\u0E19"
};
var WEATHER_ORDER = ["rain", "snow", "spring", "heat"];
function bucketHash(bucket) {
  let x = (bucket ^ 2654435769) >>> 0;
  x = Math.imul(x ^ x >>> 16, 2246822507) >>> 0;
  x = Math.imul(x ^ x >>> 13, 3266489909) >>> 0;
  x = (x ^ x >>> 16) >>> 0;
  return x;
}
function getThailandDayKey(nowMs) {
  const offsetMs = 7 * 60 * 60 * 1e3;
  const shifted = new Date(nowMs + offsetMs);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  const dayStartMs = Date.UTC(y, shifted.getUTCMonth(), shifted.getUTCDate()) - offsetMs;
  const nextResetMs = dayStartMs + 24 * 60 * 60 * 1e3;
  const nextDailyResetSec = Math.max(0, Math.ceil((nextResetMs - nowMs) / 1e3));
  return { dayKey: `${y}-${m}-${d}`, nextDailyResetSec };
}
function computeWorldClock(nowMs) {
  const totalSec = nowMs / 1e3;
  const cycleSec = (totalSec % DAY_CYCLE_SEC + DAY_CYCLE_SEC) % DAY_CYCLE_SEC;
  const cycleProgress = cycleSec / DAY_CYCLE_SEC;
  let phase = "morning";
  let phaseRemainingSec = 0;
  let lightingTime = 0.3;
  if (cycleSec < PHASE_DURATION_SEC) {
    phase = "morning";
    phaseRemainingSec = Math.ceil(PHASE_DURATION_SEC - cycleSec);
    lightingTime = 0.24 + cycleSec / PHASE_DURATION_SEC * 0.2;
  } else if (cycleSec < PHASE_DURATION_SEC * 2) {
    phase = "noon";
    phaseRemainingSec = Math.ceil(PHASE_DURATION_SEC * 2 - cycleSec);
    lightingTime = 0.44 + (cycleSec - PHASE_DURATION_SEC) / PHASE_DURATION_SEC * 0.18;
  } else {
    phase = "evening";
    phaseRemainingSec = Math.ceil(DAY_CYCLE_SEC - cycleSec);
    const raw = 0.62 + (cycleSec - PHASE_DURATION_SEC * 2) / PHASE_DURATION_SEC * 0.62;
    lightingTime = raw % 1;
  }
  const weatherBucket = Math.floor(totalSec / WEATHER_CYCLE_SEC);
  const weather = WEATHER_ORDER[bucketHash(weatherBucket) % WEATHER_ORDER.length];
  const weatherSec = (totalSec % WEATHER_CYCLE_SEC + WEATHER_CYCLE_SEC) % WEATHER_CYCLE_SEC;
  const weatherActive = weatherSec < WEATHER_ACTIVE_SEC;
  const weatherEffective = weatherActive ? weather : "clear";
  const nextWeatherSec = Math.ceil(WEATHER_CYCLE_SEC - weatherSec);
  const weatherRemainingSec = weatherActive ? Math.ceil(WEATHER_ACTIVE_SEC - weatherSec) : nextWeatherSec;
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
    weatherLabel: weatherActive ? meta.label : "\u0E2D\u0E32\u0E01\u0E32\u0E28\u0E1B\u0E01\u0E15\u0E34",
    weatherEffect: weatherActive ? meta.effectShort : "\u0E2A\u0E20\u0E32\u0E1E\u0E2D\u0E32\u0E01\u0E32\u0E28\u0E1B\u0E01\u0E15\u0E34 \xB7 \u0E23\u0E2D\u0E2A\u0E38\u0E48\u0E21\u0E23\u0E2D\u0E1A\u0E16\u0E31\u0E14\u0E44\u0E1B",
    weatherCropMult: weatherActive ? meta.cropSpeedMult : 1,
    weatherCoinMult: weatherActive ? meta.coinBonusMult : 1,
    weatherAnimalBonusExp: weatherActive ? meta.animalBonusExp : 0,
    weatherRemainingSec,
    nextWeatherSec,
    dayKey,
    nextDailyResetSec
  };
}
var DAILY_REWARDS = [
  { day: 1, coins: 120, diamonds: 2, label: "120 \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D + 2 \u0E40\u0E1E\u0E0A\u0E23" },
  { day: 2, coins: 160, diamonds: 2, material: "screw", materialQty: 2, label: "160 + 2 \u0E40\u0E1E\u0E0A\u0E23 + \u0E2A\u0E01\u0E23\u0E39\xD72" },
  { day: 3, coins: 220, diamonds: 3, material: "axe", materialQty: 2, label: "220 + 3 \u0E40\u0E1E\u0E0A\u0E23 + \u0E02\u0E27\u0E32\u0E19\xD72" },
  { day: 4, coins: 280, diamonds: 3, material: "plank", materialQty: 2, label: "280 + 3 \u0E40\u0E1E\u0E0A\u0E23 + \u0E44\u0E21\u0E49\xD72" },
  { day: 5, coins: 350, diamonds: 5, material: "saw", materialQty: 2, label: "350 + 5 \u0E40\u0E1E\u0E0A\u0E23 + \u0E40\u0E25\u0E37\u0E48\u0E2D\u0E22\xD72" },
  { day: 6, coins: 420, diamonds: 6, material: "tape", materialQty: 2, label: "420 + 6 \u0E40\u0E1E\u0E0A\u0E23 + \u0E40\u0E17\u0E1B\xD72" },
  { day: 7, coins: 650, diamonds: 15, material: "dynamite", materialQty: 2, label: "650 + 15 \u0E40\u0E1E\u0E0A\u0E23 + \u0E23\u0E30\u0E40\u0E1A\u0E34\u0E14\xD72" }
];

// src/game/data.ts
var MATERIALS = {
  // Silo upgrade parts
  nail: { id: "nail", name: "\u0E15\u0E30\u0E1B\u0E39", nameEn: "Nail", desc: "\u0E0A\u0E34\u0E49\u0E19\u0E2A\u0E48\u0E27\u0E19\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14\u0E22\u0E38\u0E49\u0E07\u0E09\u0E32\u0E07 (Silo)", diamondCost: 2, color: "#94a3b8", category: "silo" },
  screw: { id: "screw", name: "\u0E2A\u0E01\u0E23\u0E39", nameEn: "Screw", desc: "\u0E0A\u0E34\u0E49\u0E19\u0E2A\u0E48\u0E27\u0E19\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14\u0E22\u0E38\u0E49\u0E07\u0E09\u0E32\u0E07 (Silo)", diamondCost: 2, color: "#9ba8b5", category: "silo" },
  wood_panel: { id: "wood_panel", name: "\u0E41\u0E1C\u0E48\u0E19\u0E44\u0E21\u0E49\u0E22\u0E38\u0E49\u0E07\u0E09\u0E32\u0E07", nameEn: "Wood Panel", desc: "\u0E0A\u0E34\u0E49\u0E19\u0E2A\u0E48\u0E27\u0E19\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14\u0E22\u0E38\u0E49\u0E07\u0E09\u0E32\u0E07 (Silo)", diamondCost: 2, color: "#b4743f", category: "silo" },
  // Barn upgrade parts
  bolt: { id: "bolt", name: "\u0E19\u0E47\u0E2D\u0E15", nameEn: "Bolt", desc: "\u0E0A\u0E34\u0E49\u0E19\u0E2A\u0E48\u0E27\u0E19\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14\u0E42\u0E23\u0E07\u0E19\u0E32 (Barn)", diamondCost: 2, color: "#64748b", category: "barn" },
  plank: { id: "plank", name: "\u0E44\u0E21\u0E49\u0E01\u0E23\u0E30\u0E14\u0E32\u0E19", nameEn: "Plank", desc: "\u0E0A\u0E34\u0E49\u0E19\u0E2A\u0E48\u0E27\u0E19\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14\u0E42\u0E23\u0E07\u0E19\u0E32 (Barn)", diamondCost: 2, color: "#c4834b", category: "barn" },
  tape: { id: "tape", name: "\u0E40\u0E17\u0E1B\u0E01\u0E32\u0E27", nameEn: "Duct Tape", desc: "\u0E0A\u0E34\u0E49\u0E19\u0E2A\u0E48\u0E27\u0E19\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14\u0E42\u0E23\u0E07\u0E19\u0E32 (Barn)", diamondCost: 2, color: "#d9c89e", category: "barn" },
  // Land expansion parts
  land_deed: { id: "land_deed", name: "\u0E42\u0E09\u0E19\u0E14\u0E17\u0E35\u0E48\u0E14\u0E34\u0E19", nameEn: "Land Deed", desc: "\u0E40\u0E2D\u0E01\u0E2A\u0E32\u0E23\u0E1B\u0E25\u0E14\u0E25\u0E47\u0E2D\u0E01\u0E02\u0E22\u0E32\u0E22\u0E1E\u0E37\u0E49\u0E19\u0E17\u0E35\u0E48\u0E1F\u0E32\u0E23\u0E4C\u0E21", diamondCost: 4, color: "#e9d8a6", category: "expansion" },
  mallet: { id: "mallet", name: "\u0E04\u0E49\u0E2D\u0E19\u0E44\u0E21\u0E49", nameEn: "Mallet", desc: "\u0E04\u0E49\u0E2D\u0E19\u0E15\u0E2D\u0E01\u0E2B\u0E25\u0E31\u0E01\u0E40\u0E02\u0E15\u0E02\u0E22\u0E32\u0E22\u0E1E\u0E37\u0E49\u0E19\u0E17\u0E35\u0E48\u0E1F\u0E32\u0E23\u0E4C\u0E21", diamondCost: 4, color: "#c27a3e", category: "expansion" },
  marker_stake: { id: "marker_stake", name: "\u0E2B\u0E25\u0E31\u0E01\u0E40\u0E02\u0E15", nameEn: "Marker Stake", desc: "\u0E40\u0E2A\u0E32\u0E40\u0E02\u0E15\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E02\u0E22\u0E32\u0E22\u0E1E\u0E37\u0E49\u0E19\u0E17\u0E35\u0E48\u0E23\u0E2D\u0E1A\u0E1F\u0E32\u0E23\u0E4C\u0E21", diamondCost: 4, color: "#d9483b", category: "expansion" },
  // Clearing & mining tools
  axe: { id: "axe", name: "\u0E02\u0E27\u0E32\u0E19", nameEn: "Axe", desc: "\u0E15\u0E31\u0E14\u0E1E\u0E38\u0E48\u0E21\u0E44\u0E21\u0E49\u0E41\u0E2B\u0E49\u0E07/\u0E15\u0E49\u0E19\u0E44\u0E21\u0E49\u0E40\u0E25\u0E47\u0E01", diamondCost: 3, color: "#c94a3c", category: "tool" },
  saw: { id: "saw", name: "\u0E40\u0E25\u0E37\u0E48\u0E2D\u0E22", nameEn: "Saw", desc: "\u0E15\u0E31\u0E14\u0E15\u0E49\u0E19\u0E44\u0E21\u0E49\u0E43\u0E2B\u0E0D\u0E48", diamondCost: 3, color: "#6b94bd", category: "tool" },
  dynamite: { id: "dynamite", name: "\u0E44\u0E14\u0E19\u0E32\u0E44\u0E21\u0E15\u0E4C", nameEn: "Dynamite", desc: "\u0E23\u0E30\u0E40\u0E1A\u0E34\u0E14\u0E2B\u0E34\u0E19\u0E40\u0E25\u0E47\u0E01\u0E41\u0E25\u0E30\u0E02\u0E38\u0E14\u0E41\u0E23\u0E48\u0E43\u0E19\u0E40\u0E2B\u0E21\u0E37\u0E2D\u0E07", diamondCost: 4, color: "#e65b3c", category: "tool" },
  tnt: { id: "tnt", name: "\u0E16\u0E31\u0E07\u0E23\u0E30\u0E40\u0E1A\u0E34\u0E14 TNT", nameEn: "TNT Barrel", desc: "\u0E23\u0E30\u0E40\u0E1A\u0E34\u0E14\u0E01\u0E49\u0E2D\u0E19\u0E2B\u0E34\u0E19\u0E43\u0E2B\u0E0D\u0E48\u0E41\u0E25\u0E30\u0E2A\u0E32\u0E22\u0E41\u0E23\u0E48\u0E25\u0E36\u0E01", diamondCost: 5, color: "#b91c1c", category: "tool" },
  shovel: { id: "shovel", name: "\u0E1E\u0E25\u0E31\u0E48\u0E27", nameEn: "Shovel", desc: "\u0E40\u0E04\u0E25\u0E35\u0E22\u0E23\u0E4C\u0E1A\u0E48\u0E2D\u0E42\u0E04\u0E25\u0E19/\u0E2B\u0E19\u0E2D\u0E07\u0E19\u0E49\u0E33\u0E41\u0E25\u0E30\u0E02\u0E38\u0E14\u0E40\u0E2B\u0E21\u0E37\u0E2D\u0E07", diamondCost: 3, color: "#78716c", category: "tool" },
  pickaxe: { id: "pickaxe", name: "\u0E2D\u0E35\u0E40\u0E15\u0E2D\u0E23\u0E4C", nameEn: "Pickaxe", desc: "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E21\u0E37\u0E2D\u0E02\u0E38\u0E14\u0E41\u0E23\u0E48\u0E40\u0E07\u0E34\u0E19 \u0E17\u0E2D\u0E07 \u0E41\u0E1E\u0E25\u0E17\u0E34\u0E19\u0E31\u0E21 \u0E41\u0E25\u0E30\u0E40\u0E1E\u0E0A\u0E23", diamondCost: 5, color: "#334155", category: "tool" }
};
var MATERIAL_LIST = Object.values(MATERIALS);
var FERTILIZERS = {
  quick_grow: {
    id: "quick_grow",
    name: "\u0E1B\u0E38\u0E4B\u0E22\u0E40\u0E23\u0E48\u0E07\u0E42\u0E15",
    desc: "\u0E25\u0E14\u0E40\u0E27\u0E25\u0E32\u0E17\u0E35\u0E48\u0E40\u0E2B\u0E25\u0E37\u0E2D\u0E02\u0E2D\u0E07\u0E41\u0E1B\u0E25\u0E07\u0E25\u0E07 50% \u0E17\u0E31\u0E19\u0E17\u0E35 \u0E40\u0E01\u0E47\u0E1A\u0E40\u0E01\u0E35\u0E48\u0E22\u0E27\u0E44\u0E14\u0E49\u0E44\u0E27\u0E02\u0E36\u0E49\u0E19\u0E40\u0E17\u0E48\u0E32\u0E15\u0E31\u0E27",
    cost: 35,
    unlockLevel: 1,
    speedCutPct: 0.5,
    badgeText: "-50% \u0E40\u0E27\u0E25\u0E32",
    color: "#3ea84b",
    accent: "#b7f29a"
  },
  super_bloom: {
    id: "super_bloom",
    name: "\u0E1B\u0E38\u0E4B\u0E22\u0E40\u0E23\u0E48\u0E07\u0E42\u0E15\u0E02\u0E31\u0E49\u0E19\u0E40\u0E17\u0E1E",
    desc: "\u0E40\u0E23\u0E48\u0E07\u0E43\u0E2B\u0E49\u0E1E\u0E37\u0E0A\u0E43\u0E19\u0E41\u0E1B\u0E25\u0E07\u0E42\u0E15\u0E40\u0E15\u0E47\u0E21\u0E17\u0E35\u0E48 \u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E40\u0E01\u0E47\u0E1A\u0E40\u0E01\u0E35\u0E48\u0E22\u0E27\u0E17\u0E31\u0E19\u0E17\u0E35 100%",
    cost: 90,
    unlockLevel: 2,
    speedCutPct: 1,
    badgeText: "\u0E42\u0E15\u0E17\u0E31\u0E19\u0E17\u0E35",
    color: "#2d9ee0",
    accent: "#a9e8ff"
  },
  golden_fertilizer: {
    id: "golden_fertilizer",
    name: "\u0E1B\u0E38\u0E4B\u0E22\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E1C\u0E25\u0E1C\u0E25\u0E34\u0E15",
    desc: "\u0E42\u0E15\u0E17\u0E31\u0E19\u0E17\u0E35 + \u0E01\u0E32\u0E23\u0E31\u0E19\u0E15\u0E35\u0E1E\u0E37\u0E0A\u0E01\u0E25\u0E32\u0E22\u0E1E\u0E31\u0E19\u0E18\u0E38\u0E4C (\xD72\u2013\xD74) \u0E40\u0E1E\u0E34\u0E48\u0E21\u0E01\u0E33\u0E44\u0E23\u0E01\u0E49\u0E32\u0E27\u0E01\u0E23\u0E30\u0E42\u0E14\u0E14",
    cost: 160,
    unlockLevel: 3,
    speedCutPct: 1,
    guaranteeMutation: true,
    badgeText: "\u0E42\u0E15\u0E17\u0E31\u0E19\u0E17\u0E35 + \xD72\u2013\xD74",
    color: "#e6a817",
    accent: "#fff2a6"
  }
};
var FERTILIZER_LIST = Object.values(FERTILIZERS);
var CROPS = {
  wheat: {
    id: "wheat",
    name: "\u0E02\u0E49\u0E32\u0E27\u0E2A\u0E32\u0E25\u0E35",
    enName: "Wheat",
    seedCost: 0,
    // Authentic Hay Day: Wheat is always free to prevent soft-locking!
    sellPrice: 6,
    growSeconds: 18,
    exp: 1,
    unlockLevel: 1,
    color: "#f2c14e",
    accent: "#d99326"
  },
  corn: {
    id: "corn",
    name: "\u0E02\u0E49\u0E32\u0E27\u0E42\u0E1E\u0E14",
    enName: "Corn",
    seedCost: 5,
    sellPrice: 12,
    growSeconds: 36,
    exp: 5,
    unlockLevel: 1,
    color: "#f6d549",
    accent: "#63a83b"
  },
  carrot: {
    id: "carrot",
    name: "\u0E41\u0E04\u0E23\u0E2D\u0E17",
    enName: "Carrot",
    seedCost: 8,
    sellPrice: 18,
    growSeconds: 55,
    exp: 8,
    unlockLevel: 2,
    color: "#f47b2b",
    accent: "#57a639"
  },
  sugarcane: {
    id: "sugarcane",
    name: "\u0E2D\u0E49\u0E2D\u0E22\u0E2B\u0E27\u0E32\u0E19",
    enName: "Sugarcane",
    seedCost: 12,
    sellPrice: 28,
    growSeconds: 80,
    exp: 12,
    unlockLevel: 3,
    color: "#95cf53",
    accent: "#d6efb2"
  },
  pumpkin: {
    id: "pumpkin",
    name: FARM_BALANCE_CONFIG.crops.pumpkin.name,
    enName: FARM_BALANCE_CONFIG.crops.pumpkin.enName,
    seedCost: FARM_BALANCE_CONFIG.crops.pumpkin.seedCost,
    sellPrice: FARM_BALANCE_CONFIG.crops.pumpkin.baseSellPrice,
    growSeconds: FARM_BALANCE_CONFIG.crops.pumpkin.growSeconds,
    exp: FARM_BALANCE_CONFIG.crops.pumpkin.expPerPlot,
    unlockLevel: FARM_BALANCE_CONFIG.crops.pumpkin.unlockLevel,
    color: "#f07c24",
    accent: "#4d7c2b"
  },
  mushroom: {
    id: "mushroom",
    name: FARM_BALANCE_CONFIG.crops.mushroom.name,
    enName: FARM_BALANCE_CONFIG.crops.mushroom.enName,
    seedCost: FARM_BALANCE_CONFIG.crops.mushroom.seedCost,
    sellPrice: FARM_BALANCE_CONFIG.crops.mushroom.baseSellPrice,
    growSeconds: FARM_BALANCE_CONFIG.crops.mushroom.growSeconds,
    exp: FARM_BALANCE_CONFIG.crops.mushroom.expPerPlot,
    unlockLevel: FARM_BALANCE_CONFIG.crops.mushroom.unlockLevel,
    color: "#e0534f",
    accent: "#fff1db"
  },
  watermelon: {
    id: "watermelon",
    name: FARM_BALANCE_CONFIG.crops.watermelon.name,
    enName: FARM_BALANCE_CONFIG.crops.watermelon.enName,
    seedCost: FARM_BALANCE_CONFIG.crops.watermelon.seedCost,
    sellPrice: FARM_BALANCE_CONFIG.crops.watermelon.baseSellPrice,
    growSeconds: FARM_BALANCE_CONFIG.crops.watermelon.growSeconds,
    exp: FARM_BALANCE_CONFIG.crops.watermelon.expPerPlot,
    unlockLevel: FARM_BALANCE_CONFIG.crops.watermelon.unlockLevel,
    color: "#3c9d4e",
    accent: "#f04f6b"
  },
  golden_wheat: {
    id: "golden_wheat",
    name: "\u0E02\u0E49\u0E32\u0E27\u0E2A\u0E32\u0E25\u0E35\u0E17\u0E2D\u0E07\u0E04\u0E33",
    enName: "Golden Wheat",
    seedCost: 25,
    sellPrice: 62,
    growSeconds: 45,
    exp: 18,
    unlockLevel: 2,
    color: "#ffcf38",
    accent: "#fff4b8",
    rarity: "rare",
    desc: "\u0E23\u0E27\u0E07\u0E02\u0E49\u0E32\u0E27\u0E2A\u0E35\u0E17\u0E2D\u0E07\u0E2B\u0E32\u0E22\u0E32\u0E01 \u0E40\u0E01\u0E47\u0E1A\u0E40\u0E01\u0E35\u0E48\u0E22\u0E27\u0E44\u0E14\u0E49 \xD72 \u0E02\u0E32\u0E22\u0E17\u0E33\u0E01\u0E33\u0E44\u0E23\u0E07\u0E32\u0E21"
  },
  truffle: {
    id: "truffle",
    name: "\u0E40\u0E2B\u0E47\u0E14\u0E17\u0E23\u0E31\u0E1F\u0E40\u0E1F\u0E34\u0E25",
    enName: "Royal Truffle",
    seedCost: 55,
    sellPrice: 128,
    growSeconds: 75,
    exp: 28,
    unlockLevel: 3,
    color: "#734b38",
    accent: "#f0c76e",
    rarity: "rare",
    desc: "\u0E40\u0E2B\u0E47\u0E14\u0E2B\u0E23\u0E39\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E20\u0E31\u0E15\u0E15\u0E32\u0E04\u0E32\u0E23 \u0E21\u0E39\u0E25\u0E04\u0E48\u0E32\u0E2A\u0E39\u0E07\u0E21\u0E32\u0E01\u0E40\u0E21\u0E37\u0E48\u0E2D\u0E01\u0E25\u0E32\u0E22\u0E1E\u0E31\u0E19\u0E18\u0E38\u0E4C"
  },
  crystal_melon: {
    id: "crystal_melon",
    name: "\u0E40\u0E21\u0E25\u0E2D\u0E19\u0E04\u0E23\u0E34\u0E2A\u0E15\u0E31\u0E25",
    enName: "Crystal Melon",
    seedCost: 110,
    sellPrice: 245,
    growSeconds: 110,
    exp: 45,
    unlockLevel: 4,
    color: "#2dc6f0",
    accent: "#d8f9ff",
    rarity: "epic",
    desc: "\u0E1E\u0E37\u0E0A\u0E1C\u0E25\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E21\u0E2B\u0E32\u0E01\u0E32\u0E1E\u0E22\u0E4C \u0E17\u0E33\u0E01\u0E33\u0E44\u0E23\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14\u0E15\u0E48\u0E2D\u0E41\u0E1B\u0E25\u0E07\u0E41\u0E25\u0E30 XP \u0E21\u0E2B\u0E32\u0E28\u0E32\u0E25"
  }
};
var CROP_LIST = Object.values(CROPS);
var PRODUCTS = {
  wheat: { id: "wheat", name: "\u0E02\u0E49\u0E32\u0E27\u0E2A\u0E32\u0E25\u0E35", storage: "barn", category: "crop", sellPrice: 6, color: "#f2c14e" },
  corn: { id: "corn", name: "\u0E02\u0E49\u0E32\u0E27\u0E42\u0E1E\u0E14", storage: "barn", category: "crop", sellPrice: 12, color: "#f6d549" },
  carrot: { id: "carrot", name: "\u0E41\u0E04\u0E23\u0E2D\u0E17", storage: "barn", category: "crop", sellPrice: 18, color: "#f47b2b" },
  sugarcane: { id: "sugarcane", name: "\u0E2D\u0E49\u0E2D\u0E22\u0E2B\u0E27\u0E32\u0E19", storage: "barn", category: "crop", sellPrice: 28, color: "#95cf53" },
  pumpkin: { id: "pumpkin", name: "\u0E1F\u0E31\u0E01\u0E17\u0E2D\u0E07", storage: "barn", category: "crop", sellPrice: FARM_BALANCE_CONFIG.crops.pumpkin.baseSellPrice, color: "#f07c24" },
  mushroom: { id: "mushroom", name: "\u0E40\u0E2B\u0E47\u0E14", storage: "barn", category: "crop", sellPrice: FARM_BALANCE_CONFIG.crops.mushroom.baseSellPrice, color: "#e0534f" },
  watermelon: { id: "watermelon", name: "\u0E41\u0E15\u0E07\u0E42\u0E21", storage: "barn", category: "crop", sellPrice: FARM_BALANCE_CONFIG.crops.watermelon.baseSellPrice, color: "#3c9d4e" },
  golden_wheat: { id: "golden_wheat", name: "\u0E02\u0E49\u0E32\u0E27\u0E2A\u0E32\u0E25\u0E35\u0E17\u0E2D\u0E07\u0E04\u0E33", storage: "barn", category: "crop", sellPrice: 62, color: "#ffcf38" },
  truffle: { id: "truffle", name: "\u0E40\u0E2B\u0E47\u0E14\u0E17\u0E23\u0E31\u0E1F\u0E40\u0E1F\u0E34\u0E25", storage: "barn", category: "crop", sellPrice: 128, color: "#734b38" },
  crystal_melon: { id: "crystal_melon", name: "\u0E40\u0E21\u0E25\u0E2D\u0E19\u0E04\u0E23\u0E34\u0E2A\u0E15\u0E31\u0E25", storage: "barn", category: "crop", sellPrice: 245, color: "#2dc6f0" },
  egg: { id: "egg", name: "\u0E44\u0E02\u0E48\u0E2A\u0E14", storage: "barn", category: "animal_product", sellPrice: 18, color: "#fff4dc" },
  milk: { id: "milk", name: "\u0E19\u0E21\u0E42\u0E04\u0E2A\u0E14", storage: "barn", category: "animal_product", sellPrice: 32, color: "#eef7ff" },
  bacon: { id: "bacon", name: "\u0E40\u0E1A\u0E04\u0E2D\u0E19", storage: "barn", category: "animal_product", sellPrice: 48, color: "#e67e6e" },
  wool: { id: "wool", name: "\u0E02\u0E19\u0E41\u0E01\u0E30", storage: "barn", category: "animal_product", sellPrice: FARM_BALANCE_CONFIG.animals.sheep.baseSellPrice, color: "#f7f3eb" },
  turkey_egg: { id: "turkey_egg", name: "\u0E44\u0E02\u0E48\u0E44\u0E01\u0E48\u0E07\u0E27\u0E07", storage: "barn", category: "animal_product", sellPrice: FARM_BALANCE_CONFIG.animals.turkey.baseSellPrice, color: "#d8b48e" },
  fish: { id: "fish", name: "\u0E1B\u0E25\u0E32\u0E2A\u0E14", storage: "barn", category: "animal_product", sellPrice: FARM_BALANCE_CONFIG.animals.fish.baseSellPrice, color: "#58b4e3" },
  feed_chicken: { id: "feed_chicken", name: "\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E44\u0E01\u0E48", storage: "barn", category: "processed", sellPrice: 10, color: "#e6b85c" },
  feed_cow: { id: "feed_cow", name: "\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E27\u0E31\u0E27", storage: "barn", category: "processed", sellPrice: 18, color: "#c29b50" },
  feed_pig: { id: "feed_pig", name: "\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E2B\u0E21\u0E39", storage: "barn", category: "processed", sellPrice: 24, color: "#d48d5a" },
  feed_sheep: { id: "feed_sheep", name: "\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E41\u0E01\u0E30", storage: "barn", category: "processed", sellPrice: 20, color: "#a8c973" },
  feed_turkey: { id: "feed_turkey", name: "\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E44\u0E01\u0E48\u0E07\u0E27\u0E07", storage: "barn", category: "processed", sellPrice: 26, color: "#d6a45c" },
  feed_fish: { id: "feed_fish", name: "\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E1B\u0E25\u0E32", storage: "barn", category: "processed", sellPrice: 16, color: "#6ec6db" },
  bread: { id: "bread", name: "\u0E02\u0E19\u0E21\u0E1B\u0E31\u0E07", storage: "barn", category: "processed", sellPrice: 28, color: "#d98f46" },
  cornbread: { id: "cornbread", name: "\u0E02\u0E19\u0E21\u0E1B\u0E31\u0E07\u0E02\u0E49\u0E32\u0E27\u0E42\u0E1E\u0E14", storage: "barn", category: "processed", sellPrice: 48, color: "#f0b848" },
  sugar_loaf: { id: "sugar_loaf", name: "\u0E19\u0E49\u0E33\u0E15\u0E32\u0E25\u0E01\u0E49\u0E2D\u0E19", storage: "barn", category: "processed", sellPrice: 54, color: "#fdf8eb" },
  butter: { id: "butter", name: "\u0E40\u0E19\u0E22\u0E2B\u0E2D\u0E21", storage: "barn", category: "processed", sellPrice: 56, color: "#ffe57a" },
  cheese: { id: "cheese", name: "\u0E0A\u0E35\u0E2A\u0E01\u0E49\u0E2D\u0E19", storage: "barn", category: "processed", sellPrice: 84, color: "#f5b935" },
  apple: { id: "apple", name: "\u0E41\u0E2D\u0E1B\u0E40\u0E1B\u0E34\u0E25", storage: "barn", category: "crop", sellPrice: 16, color: "#e6493e" },
  orange: { id: "orange", name: "\u0E2A\u0E49\u0E21\u0E2A\u0E14", storage: "barn", category: "crop", sellPrice: 22, color: "#f58c2c" },
  strawberry: { id: "strawberry", name: "\u0E2A\u0E15\u0E23\u0E2D\u0E27\u0E4C\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E23\u0E35", storage: "barn", category: "crop", sellPrice: 14, color: "#f03e6b" },
  apple_juice: { id: "apple_juice", name: "\u0E19\u0E49\u0E33\u0E41\u0E2D\u0E1B\u0E40\u0E1B\u0E34\u0E25", storage: "barn", category: "processed", sellPrice: 46, color: "#f2b84b" },
  orange_juice: { id: "orange_juice", name: "\u0E19\u0E49\u0E33\u0E2A\u0E49\u0E21\u0E04\u0E31\u0E49\u0E19", storage: "barn", category: "processed", sellPrice: 58, color: "#ffa236" },
  berry_juice: { id: "berry_juice", name: "\u0E19\u0E49\u0E33\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E23\u0E35\u0E23\u0E27\u0E21", storage: "barn", category: "processed", sellPrice: 68, color: "#e64980" },
  strawberry_cake: { id: "strawberry_cake", name: "\u0E40\u0E04\u0E49\u0E01\u0E2A\u0E15\u0E23\u0E2D\u0E27\u0E4C\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E23\u0E35", storage: "barn", category: "processed", sellPrice: 96, color: "#ff87ab" },
  apple_pie: { id: "apple_pie", name: "\u0E1E\u0E32\u0E22\u0E41\u0E2D\u0E1B\u0E40\u0E1B\u0E34\u0E25", storage: "barn", category: "processed", sellPrice: 88, color: "#e08e45" }
};
var PLACEABLES = {
  plot: {
    kind: "plot",
    name: "\u0E41\u0E1B\u0E25\u0E07\u0E14\u0E34\u0E19\u0E1B\u0E25\u0E39\u0E01\u0E1E\u0E37\u0E0A",
    shopTab: "farm",
    width: 1,
    depth: 1,
    cost: 15,
    unlockLevel: 1,
    rotatable: false,
    storable: true,
    desc: "\u0E1B\u0E25\u0E39\u0E01\u0E02\u0E49\u0E32\u0E27\u0E2A\u0E32\u0E25\u0E35 \u0E02\u0E49\u0E32\u0E27\u0E42\u0E1E\u0E14 \u0E41\u0E04\u0E23\u0E2D\u0E17 \u0E41\u0E25\u0E30\u0E2D\u0E49\u0E2D\u0E22",
    color: "#9e6b43"
  },
  coop_chicken: {
    kind: "coop_chicken",
    name: "\u0E04\u0E2D\u0E01\u0E44\u0E01\u0E48",
    shopTab: "animal",
    width: 2,
    depth: 2,
    cost: 140,
    unlockLevel: 1,
    rotatable: true,
    storable: false,
    animalKind: "chicken",
    maxAnimals: 4,
    desc: "\u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E44\u0E01\u0E48\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 4 \u0E15\u0E31\u0E27 \u0E43\u0E2B\u0E49\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E44\u0E01\u0E48\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E01\u0E47\u0E1A\u0E44\u0E02\u0E48\u0E2A\u0E14",
    color: "#d99848"
  },
  pen_cow: {
    kind: "pen_cow",
    name: "\u0E04\u0E2D\u0E01\u0E27\u0E31\u0E27",
    shopTab: "animal",
    width: 3,
    depth: 2,
    cost: 280,
    unlockLevel: 1,
    rotatable: true,
    storable: false,
    animalKind: "cow",
    maxAnimals: 4,
    desc: "\u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E27\u0E31\u0E27\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 4 \u0E15\u0E31\u0E27 \u0E43\u0E2B\u0E49\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E27\u0E31\u0E27\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E01\u0E47\u0E1A\u0E19\u0E21\u0E2A\u0E14",
    color: "#e6dcc8"
  },
  pen_pig: {
    kind: "pen_pig",
    name: "\u0E04\u0E2D\u0E01\u0E2B\u0E21\u0E39",
    shopTab: "animal",
    width: 2,
    depth: 2,
    cost: 360,
    unlockLevel: 2,
    rotatable: true,
    storable: false,
    animalKind: "pig",
    maxAnimals: 4,
    desc: "\u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E2B\u0E21\u0E39\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 4 \u0E15\u0E31\u0E27 \u0E43\u0E2B\u0E49\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E2B\u0E21\u0E39\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E01\u0E47\u0E1A\u0E40\u0E1A\u0E04\u0E2D\u0E19",
    color: "#e8a2b0"
  },
  pen_sheep: {
    kind: "pen_sheep",
    name: "\u0E04\u0E2D\u0E01\u0E41\u0E01\u0E30\u0E02\u0E19\u0E1F\u0E39",
    shopTab: "animal",
    width: 3,
    depth: 2,
    cost: 420,
    unlockLevel: FARM_BALANCE_CONFIG.animals.sheep.unlockLevel,
    rotatable: true,
    storable: false,
    animalKind: "sheep",
    maxAnimals: 4,
    desc: "\u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E41\u0E01\u0E30\u0E19\u0E38\u0E48\u0E21\u0E1F\u0E39\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 4 \u0E15\u0E31\u0E27 \u0E40\u0E01\u0E47\u0E1A\u0E02\u0E19\u0E41\u0E01\u0E30\u0E41\u0E25\u0E30\u0E25\u0E38\u0E49\u0E19\u0E02\u0E2D\u0E07\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14",
    color: "#f2eee4"
  },
  pen_turkey: {
    kind: "pen_turkey",
    name: "\u0E04\u0E2D\u0E01\u0E44\u0E01\u0E48\u0E07\u0E27\u0E07",
    shopTab: "animal",
    width: 2,
    depth: 2,
    cost: 490,
    unlockLevel: FARM_BALANCE_CONFIG.animals.turkey.unlockLevel,
    rotatable: true,
    storable: false,
    animalKind: "turkey",
    maxAnimals: 4,
    desc: "\u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E44\u0E01\u0E48\u0E07\u0E27\u0E07\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 4 \u0E15\u0E31\u0E27 \u0E40\u0E01\u0E47\u0E1A\u0E44\u0E02\u0E48\u0E44\u0E01\u0E48\u0E07\u0E27\u0E07\u0E23\u0E32\u0E04\u0E32\u0E2A\u0E39\u0E07",
    color: "#9c5a3c"
  },
  fish_pond: {
    kind: "fish_pond",
    name: "\u0E1A\u0E48\u0E2D\u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E1B\u0E25\u0E32\u0E04\u0E32\u0E23\u0E4C\u0E1B",
    shopTab: "fish",
    width: 3,
    depth: 2,
    cost: 310,
    unlockLevel: FARM_BALANCE_CONFIG.animals.fish.unlockLevel,
    rotatable: true,
    storable: false,
    animalKind: "fish",
    maxAnimals: 4,
    desc: "\u0E1A\u0E48\u0E2D\u0E1B\u0E25\u0E32 3D \u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E2A\u0E30\u0E1E\u0E32\u0E19\u0E44\u0E21\u0E49 \u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E1B\u0E25\u0E32\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 4 \u0E15\u0E31\u0E27 (\u0E42\u0E15\u0E44\u0E27\u0E15\u0E2D\u0E19\u0E1D\u0E19\u0E15\u0E01!)",
    color: "#4ea8de"
  },
  feed_mill: {
    kind: "feed_mill",
    name: "\u0E42\u0E23\u0E07\u0E2A\u0E35\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E2A\u0E31\u0E15\u0E27\u0E4C",
    shopTab: "machine",
    width: 2,
    depth: 2,
    cost: 40,
    unlockLevel: 1,
    rotatable: true,
    storable: false,
    machineKind: "feed_mill",
    desc: "\u0E41\u0E1B\u0E23\u0E23\u0E39\u0E1B\u0E1E\u0E37\u0E0A\u0E1C\u0E25\u0E40\u0E1B\u0E47\u0E19\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E44\u0E01\u0E48 \u0E27\u0E31\u0E27 \u0E41\u0E25\u0E30\u0E2B\u0E21\u0E39",
    color: "#c95c3c"
  },
  bakery: {
    kind: "bakery",
    name: "\u0E40\u0E1A\u0E40\u0E01\u0E2D\u0E23\u0E35\u0E48",
    shopTab: "machine",
    width: 2,
    depth: 2,
    cost: 20,
    // Authentic Hay Day starting machine price
    unlockLevel: 1,
    rotatable: true,
    storable: false,
    machineKind: "bakery",
    desc: "\u0E2D\u0E1A\u0E02\u0E19\u0E21\u0E1B\u0E31\u0E07 \u0E02\u0E19\u0E21\u0E1B\u0E31\u0E07\u0E02\u0E49\u0E32\u0E27\u0E42\u0E1E\u0E14 \u0E41\u0E25\u0E30\u0E19\u0E49\u0E33\u0E15\u0E32\u0E25\u0E01\u0E49\u0E2D\u0E19",
    color: "#e08b4c"
  },
  dairy: {
    kind: "dairy",
    name: "\u0E42\u0E23\u0E07\u0E23\u0E35\u0E14\u0E19\u0E21\u0E41\u0E25\u0E30\u0E0A\u0E35\u0E2A",
    shopTab: "machine",
    width: 2,
    depth: 2,
    cost: 650,
    unlockLevel: 2,
    rotatable: true,
    storable: false,
    machineKind: "dairy",
    desc: "\u0E1C\u0E25\u0E34\u0E15\u0E40\u0E19\u0E22\u0E2B\u0E2D\u0E21\u0E41\u0E25\u0E30\u0E0A\u0E35\u0E2A\u0E01\u0E49\u0E2D\u0E19\u0E08\u0E32\u0E01\u0E19\u0E21\u0E2A\u0E14",
    color: "#5fa0d4"
  },
  juice_press: {
    kind: "juice_press",
    name: "\u0E40\u0E04\u0E23\u0E37\u0E48\u0E2D\u0E07\u0E04\u0E31\u0E49\u0E19\u0E19\u0E49\u0E33\u0E1C\u0E25\u0E44\u0E21\u0E49",
    shopTab: "machine",
    width: 2,
    depth: 2,
    cost: 1200,
    unlockLevel: 2,
    rotatable: true,
    storable: false,
    machineKind: "juice_press",
    desc: "\u0E04\u0E31\u0E49\u0E19\u0E19\u0E49\u0E33\u0E41\u0E2D\u0E1B\u0E40\u0E1B\u0E34\u0E25 \u0E19\u0E49\u0E33\u0E2A\u0E49\u0E21 \u0E41\u0E25\u0E30\u0E19\u0E49\u0E33\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E23\u0E35\u0E23\u0E27\u0E21",
    color: "#f28c38"
  },
  cake_oven: {
    kind: "cake_oven",
    name: "\u0E40\u0E15\u0E32\u0E2D\u0E1A\u0E40\u0E04\u0E49\u0E01",
    shopTab: "machine",
    width: 2,
    depth: 2,
    cost: 3500,
    unlockLevel: 3,
    rotatable: true,
    storable: false,
    machineKind: "cake_oven",
    desc: "\u0E2D\u0E1A\u0E40\u0E04\u0E49\u0E01\u0E2A\u0E15\u0E23\u0E2D\u0E27\u0E4C\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E23\u0E35\u0E41\u0E25\u0E30\u0E1E\u0E32\u0E22\u0E41\u0E2D\u0E1B\u0E40\u0E1B\u0E34\u0E25\u0E2B\u0E2D\u0E21\u0E01\u0E23\u0E38\u0E48\u0E19",
    color: "#e879a0"
  },
  apple_tree: {
    kind: "apple_tree",
    name: "\u0E15\u0E49\u0E19\u0E41\u0E2D\u0E1B\u0E40\u0E1B\u0E34\u0E25",
    shopTab: "orchard",
    width: 1,
    depth: 1,
    cost: 95,
    unlockLevel: 1,
    rotatable: false,
    storable: true,
    fruitProduct: "apple",
    fruitDurationSec: 40,
    fruitExp: 9,
    desc: "\u0E2D\u0E2D\u0E01\u0E1C\u0E25\u0E41\u0E2D\u0E1B\u0E40\u0E1B\u0E34\u0E25\u0E0B\u0E49\u0E33\u0E44\u0E14\u0E49\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E22\u0E46 (\u0E40\u0E01\u0E47\u0E1A\u0E04\u0E23\u0E31\u0E49\u0E07\u0E25\u0E30 2 \u0E25\u0E39\u0E01)",
    color: "#e6493e"
  },
  orange_tree: {
    kind: "orange_tree",
    name: "\u0E15\u0E49\u0E19\u0E2A\u0E49\u0E21",
    shopTab: "orchard",
    width: 1,
    depth: 1,
    cost: 125,
    unlockLevel: 2,
    rotatable: false,
    storable: true,
    fruitProduct: "orange",
    fruitDurationSec: 50,
    fruitExp: 12,
    desc: "\u0E2D\u0E2D\u0E01\u0E1C\u0E25\u0E2A\u0E49\u0E21\u0E2A\u0E14\u0E2B\u0E2D\u0E21\u0E2B\u0E27\u0E32\u0E19\u0E0B\u0E49\u0E33\u0E44\u0E14\u0E49\u0E40\u0E23\u0E37\u0E48\u0E2D\u0E22\u0E46",
    color: "#f58c2c"
  },
  strawberry_bush: {
    kind: "strawberry_bush",
    name: "\u0E1E\u0E38\u0E48\u0E21\u0E2A\u0E15\u0E23\u0E2D\u0E27\u0E4C\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E23\u0E35",
    shopTab: "orchard",
    width: 1,
    depth: 1,
    cost: 65,
    unlockLevel: 1,
    rotatable: false,
    storable: true,
    fruitProduct: "strawberry",
    fruitDurationSec: 32,
    fruitExp: 7,
    desc: "\u0E1E\u0E38\u0E48\u0E21\u0E1C\u0E25\u0E44\u0E21\u0E49\u0E2A\u0E35\u0E41\u0E14\u0E07\u0E2A\u0E14 \u0E40\u0E01\u0E47\u0E1A\u0E0B\u0E49\u0E33\u0E44\u0E14\u0E49\u0E44\u0E27\u0E21\u0E32\u0E01",
    color: "#f03e6b"
  },
  pet_dog: {
    kind: "pet_dog",
    name: "\u0E2A\u0E38\u0E19\u0E31\u0E02\u0E42\u0E01\u0E25\u0E40\u0E14\u0E49\u0E19",
    shopTab: "pet",
    width: 1,
    depth: 1,
    cost: 14,
    currency: "diamond",
    unlockLevel: 1,
    rotatable: false,
    storable: true,
    desc: "\u0E40\u0E14\u0E34\u0E19\u0E40\u0E25\u0E48\u0E19\u0E17\u0E31\u0E48\u0E27\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E08\u0E23\u0E34\u0E07 \u0E14\u0E21\u0E01\u0E25\u0E34\u0E48\u0E19 \u0E19\u0E31\u0E48\u0E07\u0E40\u0E25\u0E48\u0E19 \u0E01\u0E23\u0E30\u0E14\u0E34\u0E01\u0E2B\u0E32\u0E07 \u0E01\u0E14\u0E25\u0E39\u0E1A\u0E44\u0E14\u0E49 EXP!",
    color: "#e3a849"
  },
  pet_shiba: {
    kind: "pet_shiba",
    name: "\u0E2A\u0E38\u0E19\u0E31\u0E02\u0E0A\u0E34\u0E1A\u0E30\u0E2D\u0E34\u0E19\u0E38",
    shopTab: "pet",
    width: 1,
    depth: 1,
    cost: 18,
    currency: "diamond",
    unlockLevel: 1,
    rotatable: false,
    storable: true,
    desc: "\u0E0A\u0E34\u0E1A\u0E30\u0E2B\u0E32\u0E07\u0E21\u0E49\u0E27\u0E19\u0E2A\u0E38\u0E14\u0E23\u0E48\u0E32\u0E40\u0E23\u0E34\u0E07 \u0E27\u0E34\u0E48\u0E07\u0E40\u0E25\u0E48\u0E19\u0E23\u0E2D\u0E1A\u0E1F\u0E32\u0E23\u0E4C\u0E21 \u0E19\u0E31\u0E48\u0E07\u0E40\u0E2D\u0E35\u0E22\u0E07\u0E04\u0E2D\u0E17\u0E31\u0E01\u0E17\u0E32\u0E22!",
    color: "#d97a34"
  },
  pet_cat: {
    kind: "pet_cat",
    name: "\u0E41\u0E21\u0E27\u0E2A\u0E49\u0E21\u0E02\u0E19\u0E1F\u0E39",
    shopTab: "pet",
    width: 1,
    depth: 1,
    cost: 14,
    currency: "diamond",
    unlockLevel: 1,
    rotatable: false,
    storable: true,
    desc: "\u0E19\u0E49\u0E2D\u0E07\u0E41\u0E21\u0E27\u0E02\u0E35\u0E49\u0E2D\u0E49\u0E2D\u0E19\u0E40\u0E14\u0E34\u0E19\u0E40\u0E25\u0E48\u0E19\u0E17\u0E31\u0E48\u0E27\u0E1F\u0E32\u0E23\u0E4C\u0E21 \u0E01\u0E14\u0E25\u0E39\u0E1A\u0E23\u0E31\u0E1A\u0E2B\u0E31\u0E27\u0E43\u0E08 + EXP",
    color: "#f09048"
  },
  pet_persian: {
    kind: "pet_persian",
    name: "\u0E41\u0E21\u0E27\u0E40\u0E1B\u0E2D\u0E23\u0E4C\u0E40\u0E0B\u0E35\u0E22",
    shopTab: "pet",
    width: 1,
    depth: 1,
    cost: 18,
    currency: "diamond",
    unlockLevel: 1,
    rotatable: false,
    storable: true,
    desc: "\u0E41\u0E21\u0E27\u0E40\u0E1B\u0E2D\u0E23\u0E4C\u0E40\u0E0B\u0E35\u0E22\u0E2A\u0E35\u0E02\u0E32\u0E27\u0E02\u0E19\u0E1F\u0E39\u0E15\u0E32\u0E1F\u0E49\u0E32 \u0E40\u0E14\u0E34\u0E19\u0E40\u0E22\u0E37\u0E49\u0E2D\u0E07\u0E22\u0E48\u0E32\u0E07\u0E2A\u0E07\u0E48\u0E32\u0E07\u0E32\u0E21\u0E23\u0E2D\u0E1A\u0E1F\u0E32\u0E23\u0E4C\u0E21!",
    color: "#f7f3ed"
  },
  fence: {
    kind: "fence",
    name: "\u0E23\u0E31\u0E49\u0E27\u0E44\u0E21\u0E49 (\u0E15\u0E48\u0E2D\u0E2D\u0E31\u0E15\u0E42\u0E19\u0E21\u0E31\u0E15\u0E34)",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 10,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E40\u0E0A\u0E37\u0E48\u0E2D\u0E21\u0E15\u0E34\u0E14\u0E23\u0E31\u0E49\u0E27\u0E02\u0E49\u0E32\u0E07\u0E40\u0E04\u0E35\u0E22\u0E07\u0E42\u0E14\u0E22\u0E2D\u0E31\u0E15\u0E42\u0E19\u0E21\u0E31\u0E15\u0E34",
    color: "#b87f47"
  },
  path_stone: {
    kind: "path_stone",
    name: "\u0E17\u0E32\u0E07\u0E40\u0E14\u0E34\u0E19\u0E2B\u0E34\u0E19",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 8,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E1B\u0E39\u0E1E\u0E37\u0E49\u0E19\u0E2B\u0E34\u0E19\u0E40\u0E0A\u0E37\u0E48\u0E2D\u0E21\u0E42\u0E0B\u0E19\u0E15\u0E48\u0E32\u0E07\u0E46 \u0E43\u0E19\u0E1F\u0E32\u0E23\u0E4C\u0E21",
    color: "#b8b1a1"
  },
  flower_bed: {
    kind: "flower_bed",
    name: "\u0E41\u0E1B\u0E25\u0E07\u0E14\u0E2D\u0E01\u0E44\u0E21\u0E49",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 22,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E2A\u0E35\u0E2A\u0E31\u0E19\u0E2A\u0E14\u0E43\u0E2A\u0E43\u0E2B\u0E49\u0E17\u0E32\u0E07\u0E40\u0E14\u0E34\u0E19\u0E41\u0E25\u0E30\u0E2B\u0E19\u0E49\u0E32\u0E1A\u0E49\u0E32\u0E19",
    color: "#f26a8d"
  },
  lantern: {
    kind: "lantern",
    name: "\u0E42\u0E04\u0E21\u0E44\u0E1F\u0E1F\u0E32\u0E23\u0E4C\u0E21",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 35,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E2A\u0E48\u0E2D\u0E07\u0E41\u0E2A\u0E07\u0E2A\u0E35\u0E17\u0E2D\u0E07\u0E2D\u0E1A\u0E2D\u0E38\u0E48\u0E19\u0E43\u0E19\u0E15\u0E2D\u0E19\u0E01\u0E25\u0E32\u0E07\u0E04\u0E37\u0E19",
    color: "#f7c948"
  },
  bench: {
    kind: "bench",
    name: "\u0E21\u0E49\u0E32\u0E19\u0E31\u0E48\u0E07\u0E44\u0E21\u0E49",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 30,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E21\u0E49\u0E32\u0E19\u0E31\u0E48\u0E07\u0E1E\u0E31\u0E01\u0E1C\u0E48\u0E2D\u0E19\u0E19\u0E48\u0E32\u0E23\u0E31\u0E01\u0E23\u0E34\u0E21\u0E2A\u0E27\u0E19",
    color: "#a3683b"
  },
  arch: {
    kind: "arch",
    name: "\u0E0B\u0E38\u0E49\u0E21\u0E1B\u0E23\u0E30\u0E15\u0E39\u0E44\u0E21\u0E49",
    shopTab: "deco",
    width: 2,
    depth: 1,
    cost: 75,
    unlockLevel: 2,
    rotatable: true,
    storable: true,
    desc: "\u0E0B\u0E38\u0E49\u0E21\u0E17\u0E32\u0E07\u0E40\u0E02\u0E49\u0E32\u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E14\u0E2D\u0E01\u0E44\u0E21\u0E49\u0E40\u0E25\u0E37\u0E49\u0E2D\u0E22",
    color: "#c9884f"
  },
  tree_oak: {
    kind: "tree_oak",
    name: "\u0E15\u0E49\u0E19\u0E42\u0E2D\u0E4A\u0E04\u0E1E\u0E38\u0E48\u0E21\u0E01\u0E25\u0E21",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 28,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E15\u0E49\u0E19\u0E44\u0E21\u0E49\u0E1E\u0E38\u0E48\u0E21\u0E40\u0E02\u0E35\u0E22\u0E27\u0E02\u0E08\u0E35\u0E44\u0E2B\u0E27\u0E15\u0E32\u0E21\u0E2A\u0E32\u0E22\u0E25\u0E21",
    color: "#5fa343"
  },
  tree_pine: {
    kind: "tree_pine",
    name: "\u0E15\u0E49\u0E19\u0E2A\u0E19",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 32,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E15\u0E49\u0E19\u0E2A\u0E19\u0E2A\u0E44\u0E15\u0E25\u0E4C\u0E42\u0E25\u0E27\u0E4C\u0E42\u0E1E\u0E25\u0E35\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E21\u0E38\u0E21\u0E2A\u0E27\u0E19",
    color: "#3f7d4d"
  },
  bush: {
    kind: "bush",
    name: "\u0E1E\u0E38\u0E48\u0E21\u0E44\u0E21\u0E49\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E23\u0E35",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 18,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E1E\u0E38\u0E48\u0E21\u0E44\u0E21\u0E49\u0E40\u0E15\u0E35\u0E49\u0E22\u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E1C\u0E25\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E23\u0E35\u0E2A\u0E35\u0E41\u0E14\u0E07",
    color: "#6bb04a"
  },
  rock: {
    kind: "rock",
    name: "\u0E42\u0E02\u0E14\u0E2B\u0E34\u0E19\u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 14,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E01\u0E25\u0E38\u0E48\u0E21\u0E2B\u0E34\u0E19\u0E18\u0E23\u0E23\u0E21\u0E0A\u0E32\u0E15\u0E34\u0E02\u0E2D\u0E1A\u0E21\u0E19",
    color: "#9b9a95"
  },
  dead_bush: {
    kind: "dead_bush",
    name: "\u0E1E\u0E38\u0E48\u0E21\u0E44\u0E21\u0E49\u0E41\u0E2B\u0E49\u0E07",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: false,
    storable: false,
    desc: "\u0E1E\u0E38\u0E48\u0E21\u0E44\u0E21\u0E49\u0E41\u0E2B\u0E49\u0E07\u0E01\u0E35\u0E14\u0E02\u0E27\u0E32\u0E07\u0E1E\u0E37\u0E49\u0E19\u0E17\u0E35\u0E48 \u0E40\u0E04\u0E25\u0E35\u0E22\u0E23\u0E4C\u0E44\u0E14\u0E49\u0E14\u0E49\u0E27\u0E22\u0E02\u0E27\u0E32\u0E19 (Axe)",
    color: "#8f6b47"
  },
  boulder: {
    kind: "boulder",
    name: "\u0E01\u0E49\u0E2D\u0E19\u0E2B\u0E34\u0E19\u0E43\u0E2B\u0E0D\u0E48",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: false,
    storable: false,
    desc: "\u0E01\u0E49\u0E2D\u0E19\u0E2B\u0E34\u0E19\u0E02\u0E19\u0E32\u0E14\u0E43\u0E2B\u0E0D\u0E48 \u0E40\u0E04\u0E25\u0E35\u0E22\u0E23\u0E4C\u0E44\u0E14\u0E49\u0E14\u0E49\u0E27\u0E22\u0E16\u0E31\u0E07\u0E23\u0E30\u0E40\u0E1A\u0E34\u0E14 TNT",
    color: "#6b7280"
  },
  swamp: {
    kind: "swamp",
    name: "\u0E1A\u0E48\u0E2D\u0E42\u0E04\u0E25\u0E19/\u0E2B\u0E19\u0E2D\u0E07\u0E19\u0E49\u0E33",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: false,
    storable: false,
    desc: "\u0E1A\u0E48\u0E2D\u0E42\u0E04\u0E25\u0E19\u0E19\u0E49\u0E33\u0E02\u0E31\u0E07 \u0E40\u0E04\u0E25\u0E35\u0E22\u0E23\u0E4C\u0E44\u0E14\u0E49\u0E14\u0E49\u0E27\u0E22\u0E1E\u0E25\u0E31\u0E48\u0E27 (Shovel)",
    color: "#5c4d35"
  },
  fountain: {
    kind: "fountain",
    name: "\u0E19\u0E49\u0E33\u0E1E\u0E38\u0E2B\u0E34\u0E19\u0E2D\u0E48\u0E2D\u0E19",
    shopTab: "deco",
    width: 2,
    depth: 2,
    cost: 15,
    currency: "diamond",
    unlockLevel: 1,
    rotatable: false,
    storable: true,
    desc: "\u0E19\u0E49\u0E33\u0E1E\u0E38\u0E2B\u0E34\u0E19\u0E2D\u0E48\u0E2D\u0E19\u0E2A\u0E2D\u0E07\u0E0A\u0E31\u0E49\u0E19\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E25\u0E30\u0E2D\u0E2D\u0E07\u0E19\u0E49\u0E33\u0E43\u0E2A\u0E23\u0E30\u0E22\u0E34\u0E1A\u0E23\u0E30\u0E22\u0E31\u0E1A",
    color: "#5cc8f0"
  },
  sakura_tree: {
    kind: "sakura_tree",
    name: "\u0E15\u0E49\u0E19\u0E0B\u0E32\u0E01\u0E38\u0E23\u0E30\u0E1A\u0E32\u0E19",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 12,
    currency: "diamond",
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E15\u0E49\u0E19\u0E0B\u0E32\u0E01\u0E38\u0E23\u0E30\u0E2A\u0E35\u0E0A\u0E21\u0E1E\u0E39\u0E2B\u0E27\u0E32\u0E19\u0E01\u0E25\u0E35\u0E1A\u0E1E\u0E23\u0E34\u0E49\u0E27\u0E44\u0E2B\u0E27\u0E15\u0E32\u0E21\u0E2A\u0E32\u0E22\u0E25\u0E21",
    color: "#f598ba"
  },
  gazebo: {
    kind: "gazebo",
    name: "\u0E28\u0E32\u0E25\u0E32\u0E2A\u0E27\u0E19\u0E14\u0E2D\u0E01\u0E44\u0E21\u0E49",
    shopTab: "deco",
    width: 2,
    depth: 2,
    cost: 22,
    currency: "diamond",
    unlockLevel: 2,
    rotatable: false,
    storable: true,
    desc: "\u0E28\u0E32\u0E25\u0E32\u0E41\u0E1B\u0E14\u0E40\u0E2B\u0E25\u0E35\u0E48\u0E22\u0E21\u0E2A\u0E44\u0E15\u0E25\u0E4C\u0E22\u0E38\u0E42\u0E23\u0E1B\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E42\u0E04\u0E21\u0E44\u0E1F\u0E2D\u0E38\u0E48\u0E19\u0E01\u0E25\u0E32\u0E07\u0E2A\u0E27\u0E19",
    color: "#f5f0e1"
  },
  golden_rooster: {
    kind: "golden_rooster",
    name: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E44\u0E01\u0E48\u0E17\u0E2D\u0E07\u0E04\u0E33",
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 18,
    currency: "diamond",
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E41\u0E25\u0E19\u0E14\u0E4C\u0E21\u0E32\u0E23\u0E4C\u0E01\u0E44\u0E01\u0E48\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E21\u0E07\u0E04\u0E25\u0E04\u0E39\u0E48\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E2A\u0E38\u0E02\u0E43\u0E08",
    color: "#f7c93e"
  },
  mommanday_m1: {
    kind: "mommanday_m1",
    name: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23 M (MOMMANDAY #1)",
    nameEn: 'MOMMANDAY Statue "M" (#1)',
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    exclusiveAdminOnly: true,
    accountBound: true,
    desc: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E15\u0E31\u0E27 M \u0E15\u0E31\u0E27\u0E41\u0E23\u0E01\u0E1A\u0E19\u0E10\u0E32\u0E19\u0E40\u0E2A\u0E32\u0E2B\u0E34\u0E19\u0E01\u0E23\u0E35\u0E01 \u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E16\u0E32\u0E27\u0E31\u0E25\u0E22\u0E4C\u0E14\u0E2D\u0E01\u0E0B\u0E32\u0E01\u0E38\u0E23\u0E30\u0E41\u0E25\u0E30\u0E2B\u0E21\u0E39\u0E19\u0E49\u0E2D\u0E22\u0E19\u0E31\u0E48\u0E07\u0E1A\u0E19\u0E22\u0E2D\u0E14\u0E40\u0E2A\u0E32\u0E0B\u0E49\u0E32\u0E22 (\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19 \u2022 \u0E2B\u0E49\u0E32\u0E21\u0E02\u0E32\u0E22/\u0E25\u0E1A)",
    color: "#f5b82e"
  },
  mommanday_o: {
    kind: "mommanday_o",
    name: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23 O (MOMMANDAY)",
    nameEn: 'MOMMANDAY Statue "O"',
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    exclusiveAdminOnly: true,
    accountBound: true,
    desc: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E15\u0E31\u0E27 O \u0E1A\u0E19\u0E10\u0E32\u0E19\u0E40\u0E2A\u0E32\u0E2B\u0E34\u0E19\u0E01\u0E23\u0E35\u0E01 \u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E40\u0E16\u0E32\u0E27\u0E31\u0E25\u0E22\u0E4C\u0E14\u0E2D\u0E01\u0E0B\u0E32\u0E01\u0E38\u0E23\u0E30\u0E41\u0E25\u0E30\u0E25\u0E39\u0E01\u0E40\u0E1B\u0E47\u0E14\u0E40\u0E2B\u0E25\u0E37\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E19\u0E49\u0E2D\u0E22 (\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19 \u2022 \u0E2B\u0E49\u0E32\u0E21\u0E02\u0E32\u0E22/\u0E25\u0E1A)",
    color: "#f5b82e"
  },
  mommanday_m2: {
    kind: "mommanday_m2",
    name: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23 M (MOMMANDAY #2)",
    nameEn: 'MOMMANDAY Statue "M" (#2)',
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    exclusiveAdminOnly: true,
    accountBound: true,
    desc: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E15\u0E31\u0E27 M \u0E15\u0E31\u0E27\u0E17\u0E35\u0E48\u0E2A\u0E2D\u0E07\u0E1A\u0E19\u0E10\u0E32\u0E19\u0E40\u0E2A\u0E32\u0E2B\u0E34\u0E19\u0E01\u0E23\u0E35\u0E01 \u0E21\u0E35\u0E01\u0E23\u0E30\u0E15\u0E48\u0E32\u0E22\u0E02\u0E32\u0E27\u0E2B\u0E39\u0E22\u0E32\u0E27\u0E42\u0E1C\u0E25\u0E48\u0E41\u0E2D\u0E1A\u0E14\u0E39\u0E15\u0E23\u0E07\u0E23\u0E48\u0E2D\u0E07\u0E01\u0E25\u0E32\u0E07\u0E17\u0E48\u0E32\u0E21\u0E01\u0E25\u0E32\u0E07\u0E14\u0E2D\u0E01\u0E0B\u0E32\u0E01\u0E38\u0E23\u0E30 (\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19 \u2022 \u0E2B\u0E49\u0E32\u0E21\u0E02\u0E32\u0E22/\u0E25\u0E1A)",
    color: "#f5b82e"
  },
  mommanday_m3: {
    kind: "mommanday_m3",
    name: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23 M (MOMMANDAY #3)",
    nameEn: 'MOMMANDAY Statue "M" (#3)',
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    exclusiveAdminOnly: true,
    accountBound: true,
    desc: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E15\u0E31\u0E27 M \u0E15\u0E31\u0E27\u0E17\u0E35\u0E48\u0E2A\u0E32\u0E21\u0E1A\u0E19\u0E10\u0E32\u0E19\u0E40\u0E2A\u0E32\u0E2B\u0E34\u0E19\u0E01\u0E23\u0E35\u0E01 \u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E25\u0E39\u0E01\u0E40\u0E08\u0E35\u0E4A\u0E22\u0E1A\u0E1B\u0E38\u0E22\u0E17\u0E2D\u0E07\u0E40\u0E01\u0E32\u0E30\u0E22\u0E2D\u0E14\u0E40\u0E2A\u0E32\u0E02\u0E27\u0E32\u0E41\u0E25\u0E30\u0E14\u0E2D\u0E01\u0E0B\u0E32\u0E01\u0E38\u0E23\u0E30\u0E1E\u0E32\u0E2A\u0E40\u0E17\u0E25 (\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19 \u2022 \u0E2B\u0E49\u0E32\u0E21\u0E02\u0E32\u0E22/\u0E25\u0E1A)",
    color: "#f5b82e"
  },
  mommanday_a1: {
    kind: "mommanday_a1",
    name: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23 A (MOMMANDAY #1)",
    nameEn: 'MOMMANDAY Statue "A" (#1)',
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    exclusiveAdminOnly: true,
    accountBound: true,
    desc: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E15\u0E31\u0E27 A \u0E15\u0E31\u0E27\u0E41\u0E23\u0E01\u0E1A\u0E19\u0E10\u0E32\u0E19\u0E40\u0E2A\u0E32\u0E2B\u0E34\u0E19\u0E01\u0E23\u0E35\u0E01 \u0E21\u0E35\u0E41\u0E21\u0E27\u0E2A\u0E49\u0E21\u0E19\u0E2D\u0E19\u0E2B\u0E25\u0E31\u0E1A\u0E1B\u0E38\u0E4B\u0E22\u0E1A\u0E19\u0E22\u0E2D\u0E14\u0E15\u0E31\u0E27 A \u0E17\u0E48\u0E32\u0E21\u0E01\u0E25\u0E32\u0E07\u0E14\u0E2D\u0E01\u0E0B\u0E32\u0E01\u0E38\u0E23\u0E30 (\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19 \u2022 \u0E2B\u0E49\u0E32\u0E21\u0E02\u0E32\u0E22/\u0E25\u0E1A)",
    color: "#f5b82e"
  },
  mommanday_n: {
    kind: "mommanday_n",
    name: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23 N (MOMMANDAY)",
    nameEn: 'MOMMANDAY Statue "N"',
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    exclusiveAdminOnly: true,
    accountBound: true,
    desc: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E15\u0E31\u0E27 N \u0E1A\u0E19\u0E10\u0E32\u0E19\u0E40\u0E2A\u0E32\u0E2B\u0E34\u0E19\u0E01\u0E23\u0E35\u0E01 \u0E21\u0E35\u0E25\u0E39\u0E01\u0E2B\u0E21\u0E32\u0E02\u0E19\u0E17\u0E2D\u0E07\u0E19\u0E31\u0E48\u0E07\u0E01\u0E23\u0E30\u0E14\u0E34\u0E01\u0E2B\u0E32\u0E07\u0E2D\u0E22\u0E39\u0E48\u0E1A\u0E19\u0E22\u0E2D\u0E14\u0E02\u0E27\u0E32 (\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19 \u2022 \u0E2B\u0E49\u0E32\u0E21\u0E02\u0E32\u0E22/\u0E25\u0E1A)",
    color: "#f5b82e"
  },
  mommanday_d: {
    kind: "mommanday_d",
    name: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23 D (MOMMANDAY)",
    nameEn: 'MOMMANDAY Statue "D"',
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    exclusiveAdminOnly: true,
    accountBound: true,
    desc: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E15\u0E31\u0E27 D \u0E1A\u0E19\u0E10\u0E32\u0E19\u0E40\u0E2A\u0E32\u0E2B\u0E34\u0E19\u0E01\u0E23\u0E35\u0E01 \u0E21\u0E35\u0E25\u0E39\u0E01\u0E41\u0E01\u0E30\u0E02\u0E19\u0E1B\u0E38\u0E22\u0E1E\u0E31\u0E01\u0E1C\u0E48\u0E2D\u0E19\u0E1A\u0E19\u0E42\u0E04\u0E49\u0E07\u0E15\u0E31\u0E27 D \u0E41\u0E25\u0E30\u0E40\u0E16\u0E32\u0E14\u0E2D\u0E01\u0E44\u0E21\u0E49 (\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19 \u2022 \u0E2B\u0E49\u0E32\u0E21\u0E02\u0E32\u0E22/\u0E25\u0E1A)",
    color: "#f5b82e"
  },
  mommanday_a2: {
    kind: "mommanday_a2",
    name: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23 A (MOMMANDAY #2)",
    nameEn: 'MOMMANDAY Statue "A" (#2)',
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    exclusiveAdminOnly: true,
    accountBound: true,
    desc: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E15\u0E31\u0E27 A \u0E15\u0E31\u0E27\u0E17\u0E35\u0E48\u0E2A\u0E2D\u0E07\u0E1A\u0E19\u0E10\u0E32\u0E19\u0E40\u0E2A\u0E32\u0E2B\u0E34\u0E19\u0E01\u0E23\u0E35\u0E01 \u0E21\u0E35\u0E2B\u0E21\u0E39\u0E19\u0E49\u0E2D\u0E22\u0E02\u0E35\u0E49\u0E2D\u0E49\u0E2D\u0E19\u0E40\u0E01\u0E32\u0E30\u0E01\u0E2D\u0E14\u0E14\u0E49\u0E32\u0E19\u0E02\u0E49\u0E32\u0E07\u0E41\u0E25\u0E30\u0E14\u0E2D\u0E01\u0E0B\u0E32\u0E01\u0E38\u0E23\u0E30\u0E1A\u0E32\u0E19\u0E2A\u0E30\u0E1E\u0E23\u0E31\u0E48\u0E07 (\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19 \u2022 \u0E2B\u0E49\u0E32\u0E21\u0E02\u0E32\u0E22/\u0E25\u0E1A)",
    color: "#f5b82e"
  },
  mommanday_y: {
    kind: "mommanday_y",
    name: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23 Y (MOMMANDAY)",
    nameEn: 'MOMMANDAY Statue "Y"',
    shopTab: "deco",
    width: 1,
    depth: 1,
    cost: 0,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    exclusiveAdminOnly: true,
    accountBound: true,
    desc: "\u0E23\u0E39\u0E1B\u0E1B\u0E31\u0E49\u0E19\u0E17\u0E2D\u0E07\u0E04\u0E33\u0E15\u0E31\u0E27 Y \u0E1A\u0E19\u0E10\u0E32\u0E19\u0E40\u0E2A\u0E32\u0E2B\u0E34\u0E19\u0E01\u0E23\u0E35\u0E01 \u0E21\u0E35\u0E25\u0E39\u0E01\u0E40\u0E1B\u0E47\u0E14\u0E19\u0E49\u0E2D\u0E22\u0E0B\u0E38\u0E01\u0E2D\u0E22\u0E39\u0E48\u0E43\u0E19\u0E07\u0E48\u0E32\u0E21\u0E15\u0E31\u0E27 Y \u0E17\u0E48\u0E32\u0E21\u0E01\u0E25\u0E32\u0E07\u0E14\u0E2D\u0E01\u0E0B\u0E32\u0E01\u0E38\u0E23\u0E30 (\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19 \u2022 \u0E2B\u0E49\u0E32\u0E21\u0E02\u0E32\u0E22/\u0E25\u0E1A)",
    color: "#f5b82e"
  },
  neon_sign: {
    kind: "neon_sign",
    name: "\u0E1B\u0E49\u0E32\u0E22\u0E44\u0E1F\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E40\u0E23\u0E37\u0E2D\u0E07\u0E41\u0E2A\u0E07",
    shopTab: "deco",
    width: 2,
    depth: 1,
    cost: 16,
    currency: "diamond",
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E1B\u0E49\u0E32\u0E22\u0E44\u0E1F\u0E1E\u0E23\u0E35\u0E40\u0E21\u0E35\u0E22\u0E21\u0E2A\u0E48\u0E2D\u0E07\u0E41\u0E2A\u0E07\u0E2D\u0E1A\u0E2D\u0E38\u0E48\u0E19\u0E22\u0E32\u0E21\u0E40\u0E22\u0E47\u0E19\u0E2B\u0E19\u0E49\u0E32\u0E17\u0E32\u0E07\u0E40\u0E02\u0E49\u0E32\u0E1F\u0E32\u0E23\u0E4C\u0E21",
    color: "#ffcf5c"
  },
  xmas_tree: {
    kind: "xmas_tree",
    name: "\u0E15\u0E49\u0E19\u0E04\u0E23\u0E34\u0E2A\u0E15\u0E4C\u0E21\u0E32\u0E2A\u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E44\u0E1F",
    shopTab: "xmas",
    width: 2,
    depth: 2,
    cost: 15,
    currency: "diamond",
    unlockLevel: 1,
    rotatable: false,
    storable: true,
    desc: "\u0E15\u0E49\u0E19\u0E2A\u0E19\u0E04\u0E23\u0E34\u0E2A\u0E15\u0E4C\u0E21\u0E32\u0E2A\u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E14\u0E32\u0E27\u0E17\u0E2D\u0E07\u0E41\u0E25\u0E30\u0E14\u0E27\u0E07\u0E44\u0E1F\u0E2B\u0E25\u0E32\u0E01\u0E2A\u0E35",
    color: "#2d7a46"
  },
  xmas_gifts: {
    kind: "xmas_gifts",
    name: "\u0E01\u0E2D\u0E07\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E02\u0E2D\u0E07\u0E02\u0E27\u0E31\u0E0D",
    shopTab: "xmas",
    width: 1,
    depth: 1,
    cost: 55,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E02\u0E2D\u0E07\u0E02\u0E27\u0E31\u0E0D\u0E1C\u0E39\u0E01\u0E42\u0E1A\u0E2A\u0E35\u0E17\u0E2D\u0E07\u0E41\u0E25\u0E30\u0E41\u0E14\u0E07\u0E19\u0E48\u0E32\u0E23\u0E31\u0E01",
    color: "#d94848"
  },
  xmas_fence: {
    kind: "xmas_fence",
    name: "\u0E23\u0E31\u0E49\u0E27\u0E25\u0E39\u0E01\u0E01\u0E27\u0E32\u0E14",
    shopTab: "xmas",
    width: 1,
    depth: 1,
    cost: 18,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E23\u0E31\u0E49\u0E27\u0E25\u0E32\u0E22 Candy Cane \u0E2A\u0E35\u0E02\u0E32\u0E27\u0E41\u0E14\u0E07\u0E40\u0E02\u0E49\u0E32\u0E18\u0E35\u0E21\u0E04\u0E23\u0E34\u0E2A\u0E15\u0E4C\u0E21\u0E32\u0E2A",
    color: "#e85d5d"
  },
  xmas_lantern: {
    kind: "xmas_lantern",
    name: "\u0E42\u0E04\u0E21\u0E44\u0E1F\u0E2B\u0E34\u0E21\u0E30",
    shopTab: "xmas",
    width: 1,
    depth: 1,
    cost: 42,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E42\u0E04\u0E21\u0E44\u0E1F\u0E1B\u0E23\u0E30\u0E14\u0E31\u0E1A\u0E2B\u0E21\u0E27\u0E01\u0E2B\u0E34\u0E21\u0E30\u0E2A\u0E48\u0E2D\u0E07\u0E41\u0E2A\u0E07\u0E17\u0E2D\u0E07\u0E01\u0E25\u0E32\u0E07\u0E04\u0E37\u0E19",
    color: "#a8dfff"
  },
  xmas_stocking: {
    kind: "xmas_stocking",
    name: "\u0E40\u0E2A\u0E32\u0E41\u0E02\u0E27\u0E19\u0E16\u0E38\u0E07\u0E40\u0E17\u0E49\u0E32",
    shopTab: "xmas",
    width: 1,
    depth: 1,
    cost: 48,
    unlockLevel: 1,
    rotatable: true,
    storable: true,
    desc: "\u0E0B\u0E38\u0E49\u0E21\u0E40\u0E2A\u0E32\u0E41\u0E02\u0E27\u0E19\u0E16\u0E38\u0E07\u0E40\u0E17\u0E49\u0E32\u0E04\u0E23\u0E34\u0E2A\u0E15\u0E4C\u0E21\u0E32\u0E2A\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E01\u0E34\u0E48\u0E07\u0E2E\u0E2D\u0E25\u0E25\u0E35\u0E48",
    color: "#c93838"
  },
  barn: {
    kind: "barn",
    name: "\u0E42\u0E23\u0E07\u0E19\u0E32\u0E40\u0E01\u0E47\u0E1A\u0E1E\u0E37\u0E0A\u0E41\u0E25\u0E30\u0E2D\u0E32\u0E2B\u0E32\u0E23",
    shopTab: "landmark",
    width: 3,
    depth: 2,
    cost: 0,
    unlockLevel: 1,
    rotatable: false,
    storable: false,
    desc: "\u0E04\u0E25\u0E31\u0E07\u0E40\u0E01\u0E47\u0E1A\u0E1E\u0E37\u0E0A\u0E1C\u0E25 \u0E1C\u0E25\u0E44\u0E21\u0E49 \u0E1C\u0E25\u0E1C\u0E25\u0E34\u0E15\u0E2A\u0E31\u0E15\u0E27\u0E4C \u0E41\u0E25\u0E30\u0E2D\u0E32\u0E2B\u0E32\u0E23\u0E41\u0E1B\u0E23\u0E23\u0E39\u0E1B (\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E04\u0E27\u0E32\u0E21\u0E08\u0E38\u0E44\u0E14\u0E49)",
    color: "#c93c33"
  },
  silo: {
    kind: "silo",
    name: "\u0E22\u0E38\u0E49\u0E07\u0E09\u0E32\u0E07\u0E40\u0E01\u0E47\u0E1A\u0E0A\u0E34\u0E49\u0E19\u0E2A\u0E48\u0E27\u0E19",
    shopTab: "landmark",
    width: 2,
    depth: 2,
    cost: 0,
    unlockLevel: 1,
    rotatable: false,
    storable: false,
    desc: "\u0E04\u0E25\u0E31\u0E07\u0E40\u0E01\u0E47\u0E1A\u0E2D\u0E38\u0E1B\u0E01\u0E23\u0E13\u0E4C\u0E41\u0E25\u0E30\u0E0A\u0E34\u0E49\u0E19\u0E2A\u0E48\u0E27\u0E19\u0E2A\u0E33\u0E2B\u0E23\u0E31\u0E1A\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14\u0E15\u0E48\u0E32\u0E07\u0E46 (\u0E2D\u0E31\u0E1B\u0E40\u0E01\u0E23\u0E14\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E04\u0E27\u0E32\u0E21\u0E08\u0E38\u0E44\u0E14\u0E49)",
    color: "#d9d3c7"
  },
  windmill: {
    kind: "windmill",
    name: "\u0E01\u0E31\u0E07\u0E2B\u0E31\u0E19\u0E25\u0E21",
    shopTab: "landmark",
    width: 2,
    depth: 2,
    cost: 0,
    unlockLevel: 1,
    rotatable: false,
    storable: false,
    desc: "\u0E41\u0E25\u0E19\u0E14\u0E4C\u0E21\u0E32\u0E23\u0E4C\u0E01\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E2A\u0E38\u0E02\u0E43\u0E08",
    color: "#e6c88a"
  },
  decor_shed: {
    kind: "decor_shed",
    name: "\u0E42\u0E01\u0E14\u0E31\u0E07\u0E40\u0E01\u0E47\u0E1A\u0E02\u0E2D\u0E07\u0E15\u0E01\u0E41\u0E15\u0E48\u0E07",
    shopTab: "landmark",
    width: 2,
    depth: 2,
    cost: 0,
    unlockLevel: 1,
    rotatable: false,
    storable: false,
    desc: "\u0E04\u0E25\u0E34\u0E01\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E40\u0E1B\u0E34\u0E14\u0E04\u0E25\u0E31\u0E07\u0E40\u0E01\u0E47\u0E1A\u0E41\u0E25\u0E30\u0E19\u0E33\u0E02\u0E2D\u0E07\u0E15\u0E01\u0E41\u0E15\u0E48\u0E07\u0E2D\u0E2D\u0E01\u0E21\u0E32\u0E27\u0E32\u0E07\u0E43\u0E19\u0E1F\u0E32\u0E23\u0E4C\u0E21",
    color: "#b07a4a"
  }
};
var ANIMAL_DURATION_SEC = {
  chicken: 28,
  cow: 45,
  pig: 60,
  sheep: FARM_BALANCE_CONFIG.animals.sheep.cycleSeconds,
  turkey: FARM_BALANCE_CONFIG.animals.turkey.cycleSeconds,
  fish: FARM_BALANCE_CONFIG.animals.fish.cycleSeconds
};
var ANIMAL_EXP = {
  chicken: 6,
  cow: 10,
  pig: 14,
  sheep: FARM_BALANCE_CONFIG.animals.sheep.expPerAnimal,
  turkey: FARM_BALANCE_CONFIG.animals.turkey.expPerAnimal,
  fish: FARM_BALANCE_CONFIG.animals.fish.expPerAnimal
};
function createInitialOrders() {
  const now = Date.now();
  return [
    {
      id: "ord_init_1",
      slotIndex: 0,
      customer: "\u0E25\u0E38\u0E07\u0E2A\u0E21\u0E0A\u0E32\u0E22",
      customerColor: "#d97706",
      customerInitial: "\u0E2A",
      title: "\u0E2A\u0E48\u0E07\u0E23\u0E49\u0E32\u0E19\u0E02\u0E19\u0E21\u0E1B\u0E31\u0E07\u0E2B\u0E21\u0E39\u0E48\u0E1A\u0E49\u0E32\u0E19",
      items: [{ productId: "wheat", qty: 3 }],
      coinReward: 34,
      expReward: 14,
      createdAtMs: now
    },
    {
      id: "ord_init_2",
      slotIndex: 1,
      customer: "\u0E1B\u0E49\u0E32\u0E21\u0E30\u0E25\u0E34",
      customerColor: "#db2777",
      customerInitial: "\u0E21",
      title: "\u0E15\u0E25\u0E32\u0E14\u0E40\u0E0A\u0E49\u0E32\u0E0A\u0E38\u0E21\u0E0A\u0E19",
      items: [
        { productId: "corn", qty: 2 },
        { productId: "egg", qty: 1 }
      ],
      coinReward: 68,
      expReward: 22,
      createdAtMs: now
    },
    {
      id: "ord_init_3",
      slotIndex: 2,
      customer: "\u0E19\u0E49\u0E2D\u0E07\u0E1E\u0E23\u0E34\u0E21",
      customerColor: "#7c3aed",
      customerInitial: "\u0E1E",
      title: "\u0E2D\u0E2D\u0E40\u0E14\u0E2D\u0E23\u0E4C\u0E23\u0E49\u0E32\u0E19\u0E04\u0E32\u0E40\u0E1F\u0E48",
      items: [
        { productId: "bread", qty: 1 },
        { productId: "milk", qty: 1 }
      ],
      coinReward: 98,
      expReward: 30,
      createdAtMs: now
    },
    {
      id: "ord_init_4",
      slotIndex: 3,
      customer: "\u0E40\u0E0A\u0E1F\u0E15\u0E49\u0E19\u0E01\u0E25\u0E49\u0E32",
      customerColor: "#059669",
      customerInitial: "\u0E15",
      title: "\u0E27\u0E31\u0E15\u0E16\u0E38\u0E14\u0E34\u0E1A\u0E04\u0E23\u0E31\u0E27\u0E01\u0E25\u0E32\u0E07",
      items: [{ productId: "egg", qty: 2 }],
      coinReward: 60,
      expReward: 18,
      createdAtMs: now
    },
    {
      id: "ord_init_5",
      slotIndex: 4,
      customer: "\u0E04\u0E38\u0E13\u0E04\u0E23\u0E39\u0E1F\u0E49\u0E32",
      customerColor: "#0284c7",
      customerInitial: "\u0E1F",
      title: "\u0E2D\u0E35\u0E40\u0E27\u0E19\u0E15\u0E4C\u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D & EXP \xD72!",
      items: [
        { productId: "wheat", qty: 2 },
        { productId: "corn", qty: 1 }
      ],
      coinReward: 84,
      expReward: 38,
      isSpecial: true,
      specialType: "double_event",
      bonusMaterial: "plank",
      createdAtMs: now
    },
    {
      id: "ord_init_6",
      slotIndex: 5,
      customer: "\u0E23\u0E49\u0E32\u0E19\u0E02\u0E2D\u0E07\u0E0A\u0E33\u0E2A\u0E38\u0E02\u0E43\u0E08",
      customerColor: "#b45309",
      customerInitial: "\u0E0A",
      title: "\u0E40\u0E15\u0E34\u0E21\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32\u0E0A\u0E31\u0E49\u0E19\u0E27\u0E32\u0E07",
      items: [{ productId: "wheat", qty: 4 }],
      coinReward: 46,
      expReward: 16,
      createdAtMs: now
    },
    {
      id: "ord_init_7",
      slotIndex: 6,
      customer: "\u0E04\u0E38\u0E13\u0E15\u0E32\u0E2A\u0E21",
      customerColor: "#65a30d",
      customerInitial: "\u0E15",
      title: "\u0E07\u0E32\u0E19\u0E40\u0E25\u0E35\u0E49\u0E22\u0E07\u0E1A\u0E49\u0E32\u0E19\u0E2A\u0E27\u0E19",
      items: [{ productId: "corn", qty: 3 }],
      coinReward: 62,
      expReward: 20,
      createdAtMs: now
    },
    {
      id: "ord_init_8",
      slotIndex: 7,
      customer: "\u0E0A\u0E48\u0E32\u0E07\u0E2D\u0E32\u0E23\u0E4C\u0E21",
      customerColor: "#475569",
      customerInitial: "\u0E2D",
      title: "\u0E40\u0E2A\u0E1A\u0E35\u0E22\u0E07\u0E0A\u0E48\u0E32\u0E07\u0E44\u0E21\u0E49",
      items: [{ productId: "milk", qty: 1 }, { productId: "wheat", qty: 2 }],
      coinReward: 74,
      expReward: 22,
      createdAtMs: now
    },
    {
      id: "ord_init_9",
      slotIndex: 8,
      customer: "\u0E1E\u0E35\u0E48\u0E1A\u0E34\u0E27\u0E15\u0E35\u0E49",
      customerColor: "#e11d48",
      customerInitial: "\u0E1A",
      title: "\u0E2D\u0E2D\u0E40\u0E14\u0E2D\u0E23\u0E4C\u0E1E\u0E34\u0E40\u0E28\u0E29\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E1A\u0E31\u0E15\u0E23\u0E01\u0E33\u0E19\u0E31\u0E25!",
      items: [{ productId: "bread", qty: 1 }, { productId: "egg", qty: 1 }],
      coinReward: 108,
      expReward: 34,
      isSpecial: true,
      specialType: "jewelry_bar",
      bonusVouchers: 1,
      bonusMaterial: "bolt",
      createdAtMs: now
    }
  ];
}
function createInitialRoadside() {
  return Array.from({ length: 4 }, (_, i) => ({
    id: `rs_${i + 1}`,
    productId: null,
    qty: 0,
    price: 0,
    listedAt: 0,
    sellsAt: 0,
    sold: false
  }));
}
function createInitialItems(simTime = 0) {
  const items = [
    // Landmarks along the north side of the starter zone
    { id: "decor_shed_1", kind: "decor_shed", x: 4, z: 4, rotation: 0 },
    { id: "barn_1", kind: "barn", x: 8, z: 4, rotation: 0 },
    { id: "silo_1", kind: "silo", x: 6, z: 4, rotation: 0 },
    { id: "windmill_1", kind: "windmill", x: 12, z: 4, rotation: 0 },
    // Stone path courtyard connecting barn to road
    { id: "p_1", kind: "path_stone", x: 9, z: 6, rotation: 0 },
    { id: "p_2", kind: "path_stone", x: 9, z: 7, rotation: 0 },
    { id: "p_3", kind: "path_stone", x: 9, z: 8, rotation: 0 },
    { id: "p_4", kind: "path_stone", x: 9, z: 9, rotation: 0 },
    { id: "p_5", kind: "path_stone", x: 9, z: 10, rotation: 0 },
    { id: "p_6", kind: "path_stone", x: 9, z: 11, rotation: 0 },
    { id: "p_7", kind: "path_stone", x: 9, z: 12, rotation: 0 },
    { id: "p_8", kind: "path_stone", x: 9, z: 13, rotation: 0 },
    { id: "p_9", kind: "path_stone", x: 9, z: 14, rotation: 0 },
    { id: "p_10", kind: "path_stone", x: 8, z: 14, rotation: 0 },
    { id: "p_11", kind: "path_stone", x: 8, z: 7, rotation: 0 },
    { id: "p_12", kind: "path_stone", x: 7, z: 7, rotation: 0 },
    { id: "p_13", kind: "path_stone", x: 10, z: 7, rotation: 0 },
    { id: "p_14", kind: "path_stone", x: 11, z: 7, rotation: 0 },
    // Wooden arch at the farm front entrance
    { id: "arch_1", kind: "arch", x: 8, z: 15, rotation: 0 },
    // 10 starter soil plots (left of central stone path) — mix of ready, growing, empty for instant delight!
    {
      id: "plot_1",
      kind: "plot",
      x: 5,
      z: 9,
      rotation: 0,
      plot: { cropId: "wheat", plantedAt: simTime - 20, readyAt: simTime - 2 }
    },
    {
      id: "plot_2",
      kind: "plot",
      x: 6,
      z: 9,
      rotation: 0,
      plot: { cropId: "wheat", plantedAt: simTime - 20, readyAt: simTime - 1 }
    },
    {
      id: "plot_3",
      kind: "plot",
      x: 7,
      z: 9,
      rotation: 0,
      plot: { cropId: "corn", plantedAt: simTime - 22, readyAt: simTime + 14 }
    },
    {
      id: "plot_4",
      kind: "plot",
      x: 5,
      z: 10,
      rotation: 0,
      plot: { cropId: "wheat", plantedAt: simTime - 20, readyAt: simTime - 2 }
    },
    {
      id: "plot_5",
      kind: "plot",
      x: 6,
      z: 10,
      rotation: 0,
      plot: { cropId: "corn", plantedAt: simTime - 16, readyAt: simTime + 20 }
    },
    { id: "plot_6", kind: "plot", x: 7, z: 10, rotation: 0, plot: null },
    { id: "plot_7", kind: "plot", x: 5, z: 11, rotation: 0, plot: null },
    { id: "plot_8", kind: "plot", x: 6, z: 11, rotation: 0, plot: null },
    { id: "plot_9", kind: "plot", x: 7, z: 11, rotation: 0, plot: null },
    // Animal pens on the sunny east side (4 slots per pen!)
    {
      id: "coop_1",
      kind: "coop_chicken",
      x: 11,
      z: 9,
      rotation: 0,
      animals: [
        { id: "chk_1", kind: "chicken", fed: true, readyAt: simTime - 1, produced: true },
        { id: "chk_2", kind: "chicken", fed: true, readyAt: simTime + 10, produced: false },
        { id: "chk_3", kind: "chicken", fed: false, readyAt: 0, produced: false },
        { id: "chk_4", kind: "chicken", fed: false, readyAt: 0, produced: false }
      ]
    },
    {
      id: "cow_1",
      kind: "pen_cow",
      x: 11,
      z: 12,
      rotation: 0,
      animals: [
        { id: "cw_1", kind: "cow", fed: true, readyAt: simTime + 16, produced: false },
        { id: "cw_2", kind: "cow", fed: false, readyAt: 0, produced: false },
        { id: "cw_3", kind: "cow", fed: false, readyAt: 0, produced: false },
        { id: "cw_4", kind: "cow", fed: false, readyAt: 0, produced: false }
      ]
    },
    // Production machines neatly flanking the courtyard (start with 2 slots, unlockable up to 5)
    { id: "mill_1", kind: "feed_mill", x: 4, z: 6, rotation: 0, queue: [], maxSlots: 2 },
    {
      id: "bakery_1",
      kind: "bakery",
      x: 12,
      z: 6,
      rotation: 0,
      maxSlots: 2,
      queue: [
        {
          id: "job_init_1",
          recipeId: "r_bread",
          startedAt: simTime - 14,
          readyAt: simTime + 11
        }
      ]
    },
    // Auto-connecting wooden fence along south corners
    { id: "f_1", kind: "fence", x: 4, z: 15, rotation: 0 },
    { id: "f_2", kind: "fence", x: 5, z: 15, rotation: 0 },
    { id: "f_3", kind: "fence", x: 6, z: 15, rotation: 0 },
    { id: "f_4", kind: "fence", x: 7, z: 15, rotation: 0 },
    { id: "f_5", kind: "fence", x: 10, z: 15, rotation: 0 },
    { id: "f_6", kind: "fence", x: 11, z: 15, rotation: 0 },
    { id: "f_7", kind: "fence", x: 12, z: 15, rotation: 0 },
    { id: "f_8", kind: "fence", x: 13, z: 15, rotation: 0 },
    { id: "f_9", kind: "fence", x: 14, z: 15, rotation: 0 },
    { id: "f_10", kind: "fence", x: 15, z: 15, rotation: 0 },
    // Decorative lanterns (glow warmly at night!), flowers, bench, trees
    { id: "lan_1", kind: "lantern", x: 8, z: 13, rotation: 0 },
    { id: "lan_2", kind: "lantern", x: 10, z: 13, rotation: 0 },
    { id: "lan_3", kind: "lantern", x: 10, z: 8, rotation: 0 },
    { id: "flw_1", kind: "flower_bed", x: 7, z: 14, rotation: 0 },
    { id: "flw_2", kind: "flower_bed", x: 10, z: 14, rotation: 0 },
    { id: "flw_3", kind: "flower_bed", x: 8, z: 6, rotation: 0 },
    { id: "flw_4", kind: "flower_bed", x: 10, z: 6, rotation: 0 },
    { id: "bch_1", kind: "bench", x: 6, z: 13, rotation: 0 },
    { id: "oak_1", kind: "tree_oak", x: 4, z: 13, rotation: 0 },
    { id: "oak_2", kind: "tree_oak", x: 14, z: 9, rotation: 0 },
    { id: "pine_1", kind: "tree_pine", x: 14, z: 5, rotation: 0 },
    { id: "pine_2", kind: "tree_pine", x: 15, z: 11, rotation: 0 },
    { id: "apple_init_1", kind: "apple_tree", x: 4, z: 8, rotation: 0, orchard: { readyAt: simTime - 1, harvestCount: 0 } },
    { id: "berry_init_1", kind: "strawberry_bush", x: 4, z: 10, rotation: 0, orchard: { readyAt: simTime - 1, harvestCount: 0 } },
    { id: "dog_init_1", kind: "pet_dog", x: 10, z: 11, rotation: 0 },
    { id: "shiba_init_1", kind: "pet_shiba", x: 8, z: 11, rotation: 0 },
    { id: "persian_init_1", kind: "pet_persian", x: 8, z: 8, rotation: 0 },
    { id: "bush_1", kind: "bush", x: 4, z: 12, rotation: 0, isObstacle: true },
    { id: "bush_2", kind: "bush", x: 14, z: 13, rotation: 0, isObstacle: true },
    { id: "rock_1", kind: "rock", x: 15, z: 14, rotation: 0, isObstacle: true },
    { id: "boulder_1", kind: "boulder", x: 15, z: 5, rotation: 0, isObstacle: true },
    { id: "swamp_1", kind: "swamp", x: 4, z: 14, rotation: 0, isObstacle: true },
    { id: "dead_bush_1", kind: "dead_bush", x: 15, z: 13, rotation: 0, isObstacle: true }
  ];
  return items;
}
var DAILY_QUEST_DEFS = FARM_BALANCE_CONFIG.dailyQuests.quests.map((q) => ({
  id: q.id,
  title: q.title,
  desc: q.desc,
  metric: q.metric,
  target: q.target,
  coinReward: q.coinReward,
  diamondReward: q.diamondReward,
  expReward: q.expReward
}));
function createStarterNpcVisitor(simTime) {
  return {
    id: `npc_init_1`,
    name: "\u0E04\u0E38\u0E13\u0E25\u0E38\u0E07\u0E43\u0E08\u0E14\u0E35",
    productId: "wheat",
    qty: 2,
    coinOffer: 18,
    expReward: 6,
    arrivedAt: simTime
  };
}
function createInitialSaveState() {
  const simTime = 100;
  return {
    version: 1,
    saveVersion: FARM_BALANCE_CONFIG.meta.saveVersion,
    savedAtMs: Date.now(),
    simTime,
    coins: 280,
    diamonds: 15,
    // Authentic Hay Day starter Diamonds
    exp: 18,
    level: 1,
    siloCapacity: 50,
    barnCapacity: 80,
    unlockedZones: ["starter"],
    unlockedSpecialZones: [],
    ores: { coal: 0, iron: 0, silver: 0, gold: 0, platinum: 0 },
    lures: 2,
    townVisitorsServed: 0,
    mysteryBoxesOpened: 0,
    mysteryBoxQuota: (() => {
      const now = Date.now();
      const d = new Date(now);
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const nextMidnight = new Date(now);
      nextMidnight.setHours(24, 0, 0, 0);
      return {
        dayKey: today,
        lastResetDate: today,
        openedToday: 0,
        lastResetAtMs: now,
        mysteryBoxLastOpenedAt: 0,
        mysteryBoxNextResetTime: nextMidnight.getTime(),
        extraPaidToday: 0
      };
    })(),
    mysteryBoxSpotIndex: 0,
    tomHelper: { hiredUntilMs: 0, nextFetchAtMs: 0, pendingOffer: null },
    dailyDirtAdvertAtMs: 0,
    inventory: {
      wheat: 6,
      corn: 3,
      egg: 2,
      milk: 1,
      feed_chicken: 4,
      feed_cow: 4,
      bread: 1
    },
    materials: {
      nail: 1,
      screw: 2,
      wood_panel: 1,
      bolt: 1,
      plank: 2,
      tape: 1,
      land_deed: 1,
      mallet: 1,
      marker_stake: 1,
      axe: 2,
      saw: 1,
      dynamite: 1,
      tnt: 1,
      shovel: 1,
      pickaxe: 1
    },
    fertilizers: {
      quick_grow: 2
    },
    storedDecor: {
      fence: 2,
      flower_bed: 1,
      xmas_gifts: 1
    },
    items: createInitialItems(simTime),
    orders: createInitialOrders(),
    discardedOrderSlots: [],
    truckQueue: {
      departedAtMs: 0,
      returnsAtMs: 0,
      durationMs: 12e3,
      pendingOrders: 0,
      stackedCoins: 0,
      stackedExp: 0,
      stackedMaterials: {},
      stackedVouchers: 0,
      readyToCollect: false
    },
    materialDropTracker: {
      dayKey: (/* @__PURE__ */ new Date()).toISOString().slice(0, 10),
      actionsCount: 0,
      dropsToday: 0,
      nextDropAtActions: 18
    },
    vouchers: 0,
    barnUpgradeTier: 0,
    siloUpgradeTier: 0,
    roadside: createInitialRoadside(),
    npcVisitor: createStarterNpcVisitor(simTime),
    stats: {
      harvests: 0,
      mutationsFound: 0,
      animalCollected: 0,
      fishCollected: 0,
      fruitHarvests: 0,
      ordersCompleted: 0,
      itemsProduced: 0,
      coinsEarned: 0,
      npcTrades: 0,
      friendHelps: 0,
      petPats: 0
    },
    dailyQuestProgress: {},
    dailyQuestClaimed: [],
    dailyBonusClaimed: false,
    achievementsClaimed: [],
    settings: {
      dayNightEnabled: true,
      timeOfDay: 0.36,
      // Warm golden morning/midday sunlight
      timeSpeed: 1,
      // ห้ามเร่งเวลา
      muted: false,
      sfxMuted: false,
      musicEnabled: false,
      ambientEnabled: true,
      showGrid: false,
      freeRotate: false
    }
  };
}
var EVENT_PLACEABLE_KINDS = /* @__PURE__ */ new Set([
  "xmas_tree",
  "xmas_gifts",
  "xmas_fence",
  "xmas_lantern",
  "xmas_stocking"
]);
function isEventPlaceable(kind) {
  return EVENT_PLACEABLE_KINDS.has(kind) || PLACEABLES[kind]?.shopTab === "xmas";
}
var EVENT_PRODUCT_IDS = /* @__PURE__ */ new Set([]);
function isEventProduct(id) {
  return EVENT_PRODUCT_IDS.has(id);
}
var ORE_IDS = ["coal", "iron", "silver", "gold", "platinum"];

// src/shared/economyConfig.ts
var DEFAULT_MYSTERY_BOX_RATES = {
  diamonds: 14,
  vouchers: 14,
  upgradeParts: 36,
  expansionParts: 16,
  coins: 20
};
var DEFAULT_ECONOMY_CONFIG = {
  expMultiplier: 1,
  coinMultiplier: 1,
  growthSpeedMultiplier: 1,
  productionSpeedMultiplier: 1,
  truckExpMultiplier: 1,
  truckCoinMultiplier: 1,
  boatExpMultiplier: 1,
  boatCoinMultiplier: 1,
  visitorExpMultiplier: 1,
  visitorCoinMultiplier: 1,
  dropRatePct: 10,
  fishingLootDropPct: 15,
  miningOreRareMult: 1,
  miningDiamondChancePct: 20,
  speedUpDiscountPct: 0,
  landDiscountPct: 0,
  unlockAllAreasOverride: false,
  fastTestMode: false,
  actionsPerDrop: 20,
  dailyDropCap: 80,
  mysteryBoxDailyLimit: 3,
  mysteryBoxCooldownMin: 0,
  mysteryBoxRates: { ...DEFAULT_MYSTERY_BOX_RATES },
  npcBuyerDelayMin: 12,
  worldTimeOverride: "auto",
  worldTimeFrozen: false,
  worldWeatherOverride: "auto",
  updatedAtMs: 0
};
function sanitizeMysteryBoxRates(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_MYSTERY_BOX_RATES };
  const obj = raw;
  const clampPct = (v, fb) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fb;
    return Math.round(Math.max(0, Math.min(100, n)));
  };
  const out = {
    diamonds: clampPct(obj.diamonds, DEFAULT_MYSTERY_BOX_RATES.diamonds),
    vouchers: clampPct(obj.vouchers, DEFAULT_MYSTERY_BOX_RATES.vouchers),
    upgradeParts: clampPct(obj.upgradeParts, DEFAULT_MYSTERY_BOX_RATES.upgradeParts),
    expansionParts: clampPct(obj.expansionParts, DEFAULT_MYSTERY_BOX_RATES.expansionParts),
    coins: clampPct(obj.coins, DEFAULT_MYSTERY_BOX_RATES.coins)
  };
  const sum = out.diamonds + out.vouchers + out.upgradeParts + out.expansionParts + out.coins;
  if (sum <= 0) return { ...DEFAULT_MYSTERY_BOX_RATES };
  return out;
}
function sanitizeEconomyConfig(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_ECONOMY_CONFIG, mysteryBoxRates: { ...DEFAULT_MYSTERY_BOX_RATES } };
  const obj = raw;
  const clamp = (val, fallback, min, max) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };
  const validTimes = ["auto", "morning", "noon", "golden", "night"];
  const validWeathers = ["auto", "clear", "rain", "snow", "spring", "heat"];
  const timeOv = validTimes.includes(obj.worldTimeOverride) ? obj.worldTimeOverride : "auto";
  const weatherOv = validWeathers.includes(obj.worldWeatherOverride) ? obj.worldWeatherOverride : "auto";
  return {
    expMultiplier: Math.round(clamp(obj.expMultiplier, DEFAULT_ECONOMY_CONFIG.expMultiplier, 0.25, 10) * 100) / 100,
    coinMultiplier: Math.round(clamp(obj.coinMultiplier, DEFAULT_ECONOMY_CONFIG.coinMultiplier, 0.25, 10) * 100) / 100,
    growthSpeedMultiplier: Math.round(clamp(obj.growthSpeedMultiplier, 1, 0.25, 20) * 100) / 100,
    productionSpeedMultiplier: Math.round(clamp(obj.productionSpeedMultiplier, 1, 0.25, 20) * 100) / 100,
    truckExpMultiplier: Math.round(clamp(obj.truckExpMultiplier, 1, 0.25, 10) * 100) / 100,
    truckCoinMultiplier: Math.round(clamp(obj.truckCoinMultiplier, 1, 0.25, 10) * 100) / 100,
    boatExpMultiplier: Math.round(clamp(obj.boatExpMultiplier, 1, 0.25, 10) * 100) / 100,
    boatCoinMultiplier: Math.round(clamp(obj.boatCoinMultiplier, 1, 0.25, 10) * 100) / 100,
    visitorExpMultiplier: Math.round(clamp(obj.visitorExpMultiplier, 1, 0.25, 10) * 100) / 100,
    visitorCoinMultiplier: Math.round(clamp(obj.visitorCoinMultiplier, 1, 0.25, 10) * 100) / 100,
    dropRatePct: Math.round(clamp(obj.dropRatePct, DEFAULT_ECONOMY_CONFIG.dropRatePct, 0, 100)),
    fishingLootDropPct: Math.round(clamp(obj.fishingLootDropPct, 15, 0, 100)),
    miningOreRareMult: Math.round(clamp(obj.miningOreRareMult, 1, 0.25, 5) * 100) / 100,
    miningDiamondChancePct: Math.round(clamp(obj.miningDiamondChancePct, 20, 0, 100)),
    speedUpDiscountPct: Math.round(clamp(obj.speedUpDiscountPct, DEFAULT_ECONOMY_CONFIG.speedUpDiscountPct, 0, 80)),
    landDiscountPct: Math.round(clamp(obj.landDiscountPct, 0, 0, 80)),
    unlockAllAreasOverride: Boolean(obj.unlockAllAreasOverride),
    fastTestMode: Boolean(obj.fastTestMode),
    actionsPerDrop: Math.round(clamp(obj.actionsPerDrop, DEFAULT_ECONOMY_CONFIG.actionsPerDrop ?? 20, 3, 60)),
    dailyDropCap: Math.round(clamp(obj.dailyDropCap, DEFAULT_ECONOMY_CONFIG.dailyDropCap ?? 80, 10, 300)),
    mysteryBoxDailyLimit: Math.round(clamp(obj.mysteryBoxDailyLimit, DEFAULT_ECONOMY_CONFIG.mysteryBoxDailyLimit ?? 3, 1, 20)),
    mysteryBoxCooldownMin: Math.round(clamp(obj.mysteryBoxCooldownMin, 0, 0, 1440)),
    mysteryBoxRates: sanitizeMysteryBoxRates(obj.mysteryBoxRates),
    npcBuyerDelayMin: Math.round(clamp(obj.npcBuyerDelayMin, DEFAULT_ECONOMY_CONFIG.npcBuyerDelayMin ?? 12, 1, 60)),
    worldTimeOverride: timeOv,
    worldTimeFrozen: Boolean(obj.worldTimeFrozen),
    worldWeatherOverride: weatherOv,
    updatedAtMs: Number.isFinite(Number(obj.updatedAtMs)) ? Number(obj.updatedAtMs) : Date.now()
  };
}

// src/shared/phoneSystem.ts
var NPC_LUNG_ID = "npc_lung_mommaem";
var LUNG_PHONE_NUMBER = "099-000-0001";
function derivePhoneNumber(userId) {
  const clean = String(userId || "").trim();
  if (!clean) return "090-000-0000";
  if (clean === NPC_LUNG_ID) return LUNG_PHONE_NUMBER;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const prefix = 91 + h % 8;
  const partA = Math.floor(h / 8) % 900 + 100;
  let h2 = 5381 >>> 0;
  for (let i = clean.length - 1; i >= 0; i--) {
    h2 = (Math.imul(h2, 33) ^ clean.charCodeAt(i)) >>> 0;
  }
  const partB = h2 % 9e3 + 1e3;
  return `0${prefix}-${partA}-${partB}`;
}
function makeConversationId(userA, userB) {
  return [String(userA || "").trim(), String(userB || "").trim()].sort().join("_");
}

// src/shared/adminAuth.ts
var ADMIN_VERIFICATION_PIN = "040749";
function normalizeThaiDigits(raw) {
  return String(raw ?? "").replace(
    /[\u0E50-\u0E59]/g,
    (ch) => String(ch.charCodeAt(0) - 3664)
  );
}
function normalizeAdminPin(raw) {
  return normalizeThaiDigits(raw).replace(/\D/g, "");
}
var BAN_DURATION_MS = {
  "1h": 60 * 60 * 1e3,
  "24h": 24 * 60 * 60 * 1e3,
  "7d": 7 * 24 * 60 * 60 * 1e3
};
function computeBanExpiresAt(duration, nowMs = Date.now()) {
  if (duration === "permanent") return null;
  const delta = BAN_DURATION_MS[duration];
  return Number.isFinite(delta) ? nowMs + delta : null;
}
function isBanActive(banned, banExpiresAt, nowMs = Date.now()) {
  if (!banned) return false;
  if (typeof banExpiresAt === "number" && Number.isFinite(banExpiresAt) && banExpiresAt > 0) {
    return banExpiresAt > nowMs;
  }
  return true;
}
function clampNonNegativeInt(raw) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.floor(n));
}
function applyClawbackAmount(current, deduct) {
  const cur = clampNonNegativeInt(current);
  const sub = clampNonNegativeInt(deduct);
  return Math.max(0, cur - sub);
}

// server.ts
var MAX_MAILBOX_MESSAGES = 100;
var MAX_DIRECT_MESSAGES = 1e3;
var PORT = Number(process.env.PORT || 3e3);
var MAX_FRIENDS = 50;
var MAX_OUTGOING_PENDING = 10;
var MAX_INCOMING_PENDING = 20;
var TOKEN_TTL_MS = 365 * 24 * 60 * 60 * 1e3;
var ADMIN_TOKEN_TTL_MS = 365 * 24 * 60 * 60 * 1e3;
var SESSION_RENEW_THRESHOLD_MS = 30 * 24 * 60 * 60 * 1e3;
var ALLOWED_STICKERS = /* @__PURE__ */ new Set(["heart", "sun", "flower", "star", "gift"]);
var MAX_GLOBAL_CHAT = 80;
var MAX_ROOM_CHAT = 40;
var MAX_MARKET_LISTINGS = 100;
var MAX_AUDIT_LOGS = 150;
var ALLOWED_KINDS = new Set(Object.keys(PLACEABLES));
var ALLOWED_ORES = new Set(ORE_IDS);
var AVATAR_COLORS = ["#f59e0b", "#10b981", "#3b82f6", "#ec4899", "#8b5cf6", "#ef4444", "#14b8a6", "#f97316"];
var DATA_DIR = path.resolve(process.cwd(), "data");
var STORE_FILE = path.resolve(DATA_DIR, "farm-server-store.json");
if (!STORE_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error("Invalid store path");
}
var sessions = /* @__PURE__ */ new Map();
var adminSessions = /* @__PURE__ */ new Map();
var adminPinLockouts = /* @__PURE__ */ new Map();
var rateBuckets = /* @__PURE__ */ new Map();
var liveClients = /* @__PURE__ */ new Map();
var activeCalls = /* @__PURE__ */ new Map();
var callDisconnectTimers = /* @__PURE__ */ new Map();
function checkRateLimit(key, maxAttempts, windowMs) {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAtMs <= now) {
    rateBuckets.set(key, { count: 1, resetAtMs: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxAttempts) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAtMs - now) / 1e3)) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}
function getClientIp(req) {
  const fwd = req.headers["x-forwarded-for"];
  if (typeof fwd === "string" && fwd.trim()) return fwd.split(",")[0].trim().slice(0, 64);
  return (req.socket.remoteAddress || "unknown").slice(0, 64);
}
function hashSecret(raw) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(raw, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}
function verifySecret(raw, stored) {
  if (!stored || !raw) return false;
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  if (!salt || !hex) return false;
  try {
    const derived = crypto.scryptSync(raw, salt, 32);
    const expected = Buffer.from(hex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}
function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}
function isValidUsername(u) {
  return /^[a-z0-9_]{3,20}$/.test(u);
}
function isValidPin(pin) {
  return /^\d{6}$/.test(pin);
}
function sanitizeText(val, maxLen) {
  if (typeof val !== "string") return "";
  return val.trim().replace(/[<>]/g, "").slice(0, maxLen);
}
function genFriendCode(existing) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = "SV-";
    for (let i = 0; i < 4; i++) {
      code += chars[crypto.randomInt(chars.length)];
    }
    if (!existing.has(code)) return code;
  }
  return `SV-${crypto.randomInt(1e3, 9999)}`;
}
function genRecoveryCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 8; i++) {
    out += chars[crypto.randomInt(chars.length)];
  }
  return out;
}
function getEnvAdminPasscode() {
  return (process.env.ADMIN_PASSCODE || "").trim();
}
function isAdminPasscodeConfigured() {
  return getEnvAdminPasscode().length > 0 || !!db.adminConfig.passcodeHash;
}
function verifyAdminPasscode(raw) {
  const cleanedPin = normalizeAdminPin(raw);
  if (cleanedPin === ADMIN_VERIFICATION_PIN) {
    return true;
  }
  const envPass = getEnvAdminPasscode();
  if (envPass.length > 0) {
    const a = Buffer.from(crypto.createHash("sha256").update(raw).digest());
    const b = Buffer.from(crypto.createHash("sha256").update(envPass).digest());
    return crypto.timingSafeEqual(a, b);
  }
  if (!db.adminConfig.passcodeHash) return false;
  return verifySecret(raw, db.adminConfig.passcodeHash);
}
var DEFAULT_ADMIN_PORTAL_EMAILS = ["let009559@gmail.com"];
var DEFAULT_ADMIN_PORTAL_PIN = ADMIN_VERIFICATION_PIN;
var ADMIN_PIN_MAX_ATTEMPTS = 3;
var ADMIN_PIN_LOCKOUT_MS = 6e4;
function getAuthorizedAdminEntries() {
  return DEFAULT_ADMIN_PORTAL_EMAILS.map((email) => ({
    email,
    expectedPin: DEFAULT_ADMIN_PORTAL_PIN
  }));
}
function verifyAdminPortalCredentials(emailRaw, pinRaw) {
  const email = (emailRaw || DEFAULT_ADMIN_PORTAL_EMAILS[0]).trim().toLowerCase();
  const normalizedPin = normalizeAdminPin(pinRaw);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !/^\d{6}$/.test(normalizedPin)) {
    return { ok: false, email };
  }
  const entries = getAuthorizedAdminEntries();
  let matched = false;
  for (const entry of entries) {
    const emailBufA = Buffer.from(crypto.createHash("sha256").update(email).digest());
    const emailBufB = Buffer.from(crypto.createHash("sha256").update(entry.email).digest());
    const emailOk = crypto.timingSafeEqual(emailBufA, emailBufB);
    const pinBufA = Buffer.from(normalizedPin, "utf8");
    const pinBufB = Buffer.from(entry.expectedPin, "utf8");
    const pinOk = pinBufA.length === pinBufB.length && crypto.timingSafeEqual(pinBufA, pinBufB);
    if (emailOk && pinOk) {
      matched = true;
    }
  }
  return { ok: matched, email };
}
function makePinPortalPrincipal(adminEmail) {
  const now = Date.now();
  return {
    id: `pin_admin:${hashToken(adminEmail).slice(0, 12)}`,
    username: adminEmail,
    email: adminEmail,
    displayName: adminEmail,
    farmName: "Admin Portal",
    friendCode: "ADMIN",
    passwordHash: "",
    recoveryHash: "",
    role: "admin",
    level: 1,
    dailyStreak: 0,
    lastDailyClaimKey: null,
    friends: [],
    blocked: [],
    farmState: null,
    updatedAtMs: now,
    createdAtMs: now
  };
}
function buildLungMommaemStand(bucket) {
  const sellable = Object.keys(PRODUCTS).filter(
    (pid) => !isEventProduct(pid) && PRODUCTS[pid].sellPrice > 0
  );
  let seed = (bucket ^ 1597463007) >>> 0 || 1;
  const nextRand = () => {
    seed = Math.imul(seed ^ seed >>> 15, 2246822507) >>> 0;
    seed = seed + 2654435769 >>> 0;
    return seed / 4294967296;
  };
  const pool = [...sellable];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, 6);
  return chosen.map((pid, idx) => {
    const def = PRODUCTS[pid];
    const qty = def.category === "crop" ? 3 : def.category === "animal_product" ? 2 : 1;
    const price = Math.max(5, Math.round(def.sellPrice * qty * 0.95));
    return {
      id: `npc_lung_${bucket}_${idx}`,
      productId: pid,
      qty,
      price,
      listedAt: 0,
      sellsAt: 0,
      sold: false
    };
  });
}
function buildNpcStand(variant, bucket = 0) {
  if (variant === "lung") {
    return buildLungMommaemStand(bucket);
  }
  if (variant === "sunny") {
    return [
      { id: "npc_s1", productId: "apple", qty: 3, price: 36, listedAt: 0, sellsAt: 0, sold: false },
      { id: "npc_s2", productId: "apple_juice", qty: 1, price: 42, listedAt: 0, sellsAt: 0, sold: false },
      { id: "npc_s3", productId: "egg", qty: 2, price: 30, listedAt: 0, sellsAt: 0, sold: false },
      { id: "npc_s4", productId: "bread", qty: 1, price: 24, listedAt: 0, sellsAt: 0, sold: false }
    ];
  }
  return [
    { id: "npc_b1", productId: "strawberry", qty: 3, price: 32, listedAt: 0, sellsAt: 0, sold: false },
    { id: "npc_b2", productId: "strawberry_cake", qty: 1, price: 85, listedAt: 0, sellsAt: 0, sold: false },
    { id: "npc_b3", productId: "berry_juice", qty: 1, price: 60, listedAt: 0, sellsAt: 0, sold: false },
    { id: "npc_b4", productId: "orange", qty: 2, price: 38, listedAt: 0, sellsAt: 0, sold: false }
  ];
}
function buildShowcaseFarmItems(variant) {
  const base = createInitialItems(100);
  if (variant === "lung") {
    base.push(
      { id: "lm_fountain", kind: "fountain", x: 10, z: 10, rotation: 0 },
      { id: "lm_apple_1", kind: "apple_tree", x: 5, z: 12, rotation: 0, orchard: { readyAt: 0, harvestCount: 2 } },
      { id: "lm_orange_1", kind: "orange_tree", x: 6, z: 13, rotation: 0, orchard: { readyAt: 0, harvestCount: 2 } },
      { id: "lm_berry_1", kind: "strawberry_bush", x: 15, z: 9, rotation: 0, orchard: { readyAt: 0, harvestCount: 2 } },
      { id: "lm_dairy", kind: "dairy", x: 13, z: 8, rotation: 0, queue: [], maxSlots: 3 },
      { id: "lm_juice", kind: "juice_press", x: 16, z: 6, rotation: 0, queue: [], maxSlots: 3 },
      { id: "lm_cake", kind: "cake_oven", x: 16, z: 11, rotation: 0, queue: [], maxSlots: 3 },
      { id: "lm_sheep", kind: "pen_sheep", x: 13, z: 12, rotation: 0 },
      { id: "lm_dog", kind: "pet_dog", x: 9, z: 12, rotation: 0 },
      { id: "lm_rooster", kind: "golden_rooster", x: 8, z: 8, rotation: 0 }
    );
  } else if (variant === "sunny") {
    base.push(
      { id: "sc_fountain", kind: "fountain", x: 10, z: 10, rotation: 0 },
      { id: "sc_rooster", kind: "golden_rooster", x: 8, z: 8, rotation: 0 },
      { id: "sc_sakura_1", kind: "sakura_tree", x: 5, z: 13, rotation: 0 },
      { id: "sc_orange_1", kind: "orange_tree", x: 6, z: 12, rotation: 0, orchard: { readyAt: 0, harvestCount: 1 } },
      { id: "sc_dairy", kind: "dairy", x: 13, z: 8, rotation: 0, queue: [], maxSlots: 3 },
      { id: "sc_juice", kind: "juice_press", x: 16, z: 6, rotation: 0, queue: [], maxSlots: 3 },
      { id: "sc_cat", kind: "pet_cat", x: 8, z: 11, rotation: 0 },
      { id: "sc_pig", kind: "pen_pig", x: 13, z: 11, rotation: 0 }
    );
  } else {
    base.push(
      { id: "bk_gazebo", kind: "gazebo", x: 10, z: 10, rotation: 0 },
      { id: "bk_sakura_1", kind: "sakura_tree", x: 5, z: 13, rotation: 0 },
      { id: "bk_sakura_2", kind: "sakura_tree", x: 14, z: 7, rotation: 0 },
      { id: "bk_sakura_3", kind: "sakura_tree", x: 7, z: 13, rotation: 0 },
      { id: "bk_berry_1", kind: "strawberry_bush", x: 15, z: 9, rotation: 0, orchard: { readyAt: 0, harvestCount: 2 } },
      { id: "bk_cake", kind: "cake_oven", x: 16, z: 6, rotation: 0, queue: [], maxSlots: 3 },
      { id: "bk_cat", kind: "pet_cat", x: 9, z: 12, rotation: 0 },
      { id: "bk_fountain", kind: "fountain", x: 8, z: 8, rotation: 0 }
    );
  }
  const occupied = /* @__PURE__ */ new Set();
  const clean = [];
  for (const it of [...base].reverse()) {
    if (isEventPlaceable(it.kind)) continue;
    const key = `${it.x},${it.z}`;
    if (occupied.has(key)) continue;
    occupied.add(key);
    clean.push(it);
  }
  return clean;
}
function getCurrentStandBucket(nowMs = Date.now()) {
  return Math.floor(nowMs / 1e3 / WEATHER_CYCLE_SEC);
}
function createNpcNeighbors() {
  const now = Date.now();
  const bucket = getCurrentStandBucket(now);
  return [
    {
      id: NPC_LUNG_ID,
      username: "lung_mommaem",
      displayName: "\u0E25\u0E38\u0E07\u0E21\u0E2D\u0E21\u0E41\u0E21\u0E21",
      farmName: "\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E25\u0E38\u0E07\u0E21\u0E2D\u0E21\u0E41\u0E21\u0E21",
      friendCode: "NPC-LUNG",
      passwordHash: "",
      recoveryHash: "",
      role: "player",
      level: 15,
      dailyStreak: 0,
      lastDailyClaimKey: null,
      friends: [],
      blocked: [],
      farmState: {
        version: 1,
        savedAtMs: now,
        simTime: 100,
        coins: 9999,
        diamonds: 0,
        exp: 0,
        level: 15,
        siloCapacity: 120,
        barnCapacity: 120,
        unlockedZones: ["starter", "east_meadow", "west_glade"],
        inventory: {},
        materials: {},
        storedDecor: {},
        items: buildShowcaseFarmItems("lung"),
        orders: [],
        roadside: [],
        npcVisitor: null,
        stats: { harvests: 0, ordersCompleted: 0, itemsProduced: 0, coinsEarned: 0, npcTrades: 0 },
        settings: {
          dayNightEnabled: true,
          timeOfDay: 0.36,
          timeSpeed: 1,
          muted: false,
          musicEnabled: false,
          showGrid: false,
          freeRotate: false
        }
      },
      npcStand: buildNpcStand("lung", bucket),
      npcStandBucket: bucket,
      guestbook: [
        {
          id: "gb_welcome_lung",
          fromUserId: NPC_LUNG_ID,
          fromName: "\u0E25\u0E38\u0E07\u0E21\u0E2D\u0E21\u0E41\u0E21\u0E21",
          sticker: "sun",
          message: "\u0E22\u0E34\u0E19\u0E14\u0E35\u0E15\u0E49\u0E2D\u0E19\u0E23\u0E31\u0E1A\u0E2B\u0E25\u0E32\u0E19\u0E46! \u0E41\u0E27\u0E30\u0E21\u0E32\u0E2D\u0E38\u0E14\u0E2B\u0E19\u0E38\u0E19\u0E02\u0E2D\u0E07\u0E2A\u0E14\u0E17\u0E35\u0E48\u0E41\u0E1C\u0E07\u0E25\u0E38\u0E07\u0E44\u0E14\u0E49\u0E15\u0E25\u0E2D\u0E14 \u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E43\u0E2B\u0E21\u0E48\u0E17\u0E38\u0E01 20 \u0E19\u0E32\u0E17\u0E35\u0E19\u0E30 (\u0E44\u0E21\u0E48\u0E02\u0E32\u0E22\u0E02\u0E2D\u0E07\u0E01\u0E34\u0E08\u0E01\u0E23\u0E23\u0E21\u0E08\u0E49\u0E32)",
          createdAtMs: now - 18e5
        }
      ],
      updatedAtMs: now,
      createdAtMs: now,
      isNpc: true
    },
    {
      id: "npc_neighbor_sunny",
      username: "npc_sunny",
      displayName: "\u0E25\u0E38\u0E07\u0E0B\u0E31\u0E19\u0E19\u0E35\u0E48 (\u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07)",
      farmName: "\u0E44\u0E23\u0E48\u0E41\u0E14\u0E14\u0E17\u0E2D\u0E07 Sunnyvale",
      friendCode: "SV-SUN1",
      passwordHash: "",
      recoveryHash: "",
      role: "player",
      level: 8,
      dailyStreak: 0,
      lastDailyClaimKey: null,
      friends: [],
      blocked: [],
      farmState: {
        version: 1,
        savedAtMs: now,
        simTime: 100,
        coins: 1200,
        diamonds: 40,
        exp: 10,
        level: 8,
        siloCapacity: 80,
        barnCapacity: 80,
        unlockedZones: ["starter", "east_meadow"],
        inventory: {},
        materials: {},
        storedDecor: {},
        items: buildShowcaseFarmItems("sunny"),
        orders: [],
        roadside: [],
        npcVisitor: null,
        stats: { harvests: 0, ordersCompleted: 0, itemsProduced: 0, coinsEarned: 0, npcTrades: 0 },
        settings: {
          dayNightEnabled: true,
          timeOfDay: 0.36,
          timeSpeed: 1,
          muted: false,
          musicEnabled: false,
          showGrid: false,
          freeRotate: false
        }
      },
      npcStand: buildNpcStand("sunny"),
      updatedAtMs: now,
      createdAtMs: now,
      isNpc: true
    },
    {
      id: "npc_neighbor_sakura",
      username: "npc_sakura",
      displayName: "\u0E19\u0E49\u0E2D\u0E07\u0E0B\u0E32\u0E01\u0E38\u0E23\u0E30 (\u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07)",
      farmName: "\u0E2A\u0E27\u0E19\u0E14\u0E2D\u0E01\u0E44\u0E21\u0E49\u0E40\u0E1A\u0E2D\u0E23\u0E35\u0E48",
      friendCode: "SV-BERR",
      passwordHash: "",
      recoveryHash: "",
      role: "player",
      level: 12,
      dailyStreak: 0,
      lastDailyClaimKey: null,
      friends: [],
      blocked: [],
      farmState: {
        version: 1,
        savedAtMs: now,
        simTime: 100,
        coins: 2400,
        diamonds: 85,
        exp: 20,
        level: 12,
        siloCapacity: 100,
        barnCapacity: 100,
        unlockedZones: ["starter", "east_meadow", "west_glade"],
        inventory: {},
        materials: {},
        storedDecor: {},
        items: buildShowcaseFarmItems("sakura"),
        orders: [],
        roadside: [],
        npcVisitor: null,
        stats: { harvests: 0, ordersCompleted: 0, itemsProduced: 0, coinsEarned: 0, npcTrades: 0 },
        settings: {
          dayNightEnabled: true,
          timeOfDay: 0.36,
          timeSpeed: 1,
          muted: false,
          musicEnabled: false,
          showGrid: false,
          freeRotate: false
        }
      },
      npcStand: buildNpcStand("sakura"),
      updatedAtMs: now,
      createdAtMs: now,
      isNpc: true
    }
  ];
}
function ensureLungMommaemFriend(user) {
  if (user.isNpc) return false;
  if (!Array.isArray(user.friends)) user.friends = [];
  if (!Array.isArray(user.blocked)) user.blocked = [];
  user.blocked = user.blocked.filter((id) => id !== NPC_LUNG_ID);
  if (!user.friends.includes(NPC_LUNG_ID)) {
    user.friends.unshift(NPC_LUNG_ID);
    return true;
  }
  return false;
}
function deriveLegacyUsername(u, used) {
  const raw = u.username || (u.email ? u.email.split("@")[0] : "") || (u.friendCode || "farmer");
  let base = raw.toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
  if (base.length < 3) base = `farmer_${base}`;
  base = base.slice(0, 16);
  let candidate = base;
  let i = 1;
  while (used.has(candidate)) {
    candidate = `${base.slice(0, 15)}${i}`;
    i += 1;
  }
  used.add(candidate);
  return candidate;
}
function loadDb() {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.users) && Array.isArray(parsed.requests)) {
        const usedUsernames = /* @__PURE__ */ new Set();
        for (const u of parsed.users) {
          u.username = deriveLegacyUsername(u, usedUsernames);
          if (u.role !== "admin" && u.role !== "player") u.role = "player";
        }
        const ids = new Set(parsed.users.map((u) => u.id));
        for (const npc of createNpcNeighbors()) {
          if (!ids.has(npc.id)) {
            parsed.users.push(npc);
          } else {
            const existing = parsed.users.find((u) => u.id === npc.id);
            if (existing) {
              if (!existing.farmState) existing.farmState = npc.farmState;
              else existing.farmState.items = npc.farmState.items;
              if (!existing.npcStand) {
                const variant = npc.id === NPC_LUNG_ID ? "lung" : npc.id === "npc_neighbor_sunny" ? "sunny" : "sakura";
                existing.npcStand = buildNpcStand(variant, getCurrentStandBucket());
              }
              if (npc.id === NPC_LUNG_ID) {
                existing.displayName = "\u0E25\u0E38\u0E07\u0E21\u0E2D\u0E21\u0E41\u0E21\u0E21";
                existing.farmName = "\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E25\u0E38\u0E07\u0E21\u0E2D\u0E21\u0E41\u0E21\u0E21";
                existing.friendCode = "NPC-LUNG";
                existing.username = "lung_mommaem";
                existing.isNpc = true;
              }
              if (!existing.guestbook || existing.guestbook.length === 0) {
                existing.guestbook = [
                  {
                    id: `gb_welcome_${npc.id}`,
                    fromUserId: npc.id,
                    fromName: npc.displayName,
                    sticker: "sun",
                    message: npc.id === NPC_LUNG_ID ? "\u0E22\u0E34\u0E19\u0E14\u0E35\u0E15\u0E49\u0E2D\u0E19\u0E23\u0E31\u0E1A\u0E2B\u0E25\u0E32\u0E19\u0E46! \u0E41\u0E27\u0E30\u0E21\u0E32\u0E2D\u0E38\u0E14\u0E2B\u0E19\u0E38\u0E19\u0E02\u0E2D\u0E07\u0E2A\u0E14\u0E17\u0E35\u0E48\u0E41\u0E1C\u0E07\u0E25\u0E38\u0E07\u0E44\u0E14\u0E49\u0E15\u0E25\u0E2D\u0E14 \u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E43\u0E2B\u0E21\u0E48\u0E17\u0E38\u0E01 20 \u0E19\u0E32\u0E17\u0E35\u0E19\u0E30 (\u0E44\u0E21\u0E48\u0E02\u0E32\u0E22\u0E02\u0E2D\u0E07\u0E01\u0E34\u0E08\u0E01\u0E23\u0E23\u0E21\u0E08\u0E49\u0E32)" : "\u0E22\u0E34\u0E19\u0E14\u0E35\u0E15\u0E49\u0E2D\u0E19\u0E23\u0E31\u0E1A\u0E2A\u0E39\u0E48\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E15\u0E31\u0E27\u0E2D\u0E22\u0E48\u0E32\u0E07! \u0E41\u0E27\u0E30\u0E0A\u0E34\u0E21\u0E1C\u0E25\u0E44\u0E21\u0E49\u0E41\u0E25\u0E30\u0E41\u0E27\u0E30\u0E0B\u0E37\u0E49\u0E2D\u0E02\u0E2D\u0E07\u0E17\u0E35\u0E48\u0E41\u0E1C\u0E07\u0E44\u0E14\u0E49\u0E40\u0E25\u0E22\u0E19\u0E30",
                    createdAtMs: Date.now() - 36e5
                  }
                ];
              }
            }
          }
        }
        for (const u of parsed.users) {
          ensureLungMommaemFriend(u);
        }
        const nowHydrate = Date.now();
        if (parsed.sessions && typeof parsed.sessions === "object") {
          for (const [tokenHash, rec] of Object.entries(parsed.sessions)) {
            if (tokenHash && rec && typeof rec.userId === "string" && typeof rec.expiresAtMs === "number" && rec.expiresAtMs > nowHydrate) {
              sessions.set(tokenHash, { userId: rec.userId, expiresAtMs: rec.expiresAtMs });
            }
          }
        }
        if (parsed.adminSessions && typeof parsed.adminSessions === "object") {
          for (const [tokenHash, rec] of Object.entries(parsed.adminSessions)) {
            if (tokenHash && rec && typeof rec.userId === "string" && typeof rec.expiresAtMs === "number" && rec.expiresAtMs > nowHydrate) {
              adminSessions.set(tokenHash, {
                userId: rec.userId,
                expiresAtMs: rec.expiresAtMs,
                adminEmail: typeof rec.adminEmail === "string" ? rec.adminEmail : void 0,
                viaPinPortal: Boolean(rec.viaPinPortal)
              });
            }
          }
        }
        return {
          version: 2,
          users: parsed.users,
          requests: parsed.requests,
          chat: Array.isArray(parsed.chat) ? parsed.chat.slice(-MAX_GLOBAL_CHAT) : [],
          directMessages: Array.isArray(parsed.directMessages) ? parsed.directMessages.slice(-MAX_DIRECT_MESSAGES) : [],
          market: Array.isArray(parsed.market) ? parsed.market.slice(-MAX_MARKET_LISTINGS) : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs.slice(-MAX_AUDIT_LOGS) : [],
          announcement: parsed.announcement || null,
          economyConfig: sanitizeEconomyConfig(parsed.economyConfig),
          adminConfig: parsed.adminConfig || {
            passcodeHash: null,
            claimedByUserId: null,
            claimedAtMs: null
          }
        };
      }
    }
  } catch (err) {
    console.warn("Could not load store file, initializing fresh store:", err);
  }
  return {
    version: 2,
    users: createNpcNeighbors(),
    requests: [],
    chat: [
      {
        id: "chat_welcome_1",
        room: "global",
        fromUserId: "system",
        username: "system",
        displayName: "Sunnyvale Server",
        role: "admin",
        sticker: "sun",
        text: "\u0E22\u0E34\u0E19\u0E14\u0E35\u0E15\u0E49\u0E2D\u0E19\u0E23\u0E31\u0E1A\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A\u0E2D\u0E2D\u0E19\u0E44\u0E25\u0E19\u0E4C Sunnyvale Farm 3D! \u0E1E\u0E39\u0E14\u0E04\u0E38\u0E22 \u0E41\u0E25\u0E01\u0E40\u0E1B\u0E25\u0E35\u0E48\u0E22\u0E19\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32 \u0E41\u0E25\u0E30\u0E40\u0E22\u0E35\u0E48\u0E22\u0E21\u0E0A\u0E21\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E44\u0E14\u0E49\u0E41\u0E1A\u0E1A\u0E40\u0E23\u0E35\u0E22\u0E25\u0E44\u0E17\u0E21\u0E4C",
        createdAtMs: Date.now()
      }
    ],
    directMessages: [],
    market: [],
    auditLogs: [],
    announcement: null,
    economyConfig: { ...DEFAULT_ECONOMY_CONFIG },
    adminConfig: {
      passcodeHash: null,
      claimedByUserId: null,
      claimedAtMs: null
    }
  };
}
var db = loadDb();
function saveDb() {
  try {
    const nowSave = Date.now();
    const persistedSessions = {};
    for (const [tokenHash, rec] of sessions.entries()) {
      if (rec.expiresAtMs > nowSave) {
        persistedSessions[tokenHash] = rec;
      } else {
        sessions.delete(tokenHash);
      }
    }
    const persistedAdminSessions = {};
    for (const [tokenHash, rec] of adminSessions.entries()) {
      if (rec.expiresAtMs > nowSave) {
        persistedAdminSessions[tokenHash] = rec;
      } else {
        adminSessions.delete(tokenHash);
      }
    }
    db.sessions = persistedSessions;
    db.adminSessions = persistedAdminSessions;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = path.resolve(DATA_DIR, `store.${process.pid}.${Date.now()}.tmp`);
    if (!tmp.startsWith(DATA_DIR + path.sep)) return;
    fs.writeFileSync(tmp, JSON.stringify(db), "utf8");
    fs.renameSync(tmp, STORE_FILE);
  } catch (err) {
    console.error("Failed to persist store:", err);
  }
}
function logAudit(actorUsername, action, target, detail) {
  db.auditLogs.push({
    id: `aud_${crypto.randomUUID()}`,
    actorUsername,
    action,
    target,
    detail: detail ? sanitizeText(detail, 180) : void 0,
    createdAtMs: Date.now()
  });
  if (db.auditLogs.length > MAX_AUDIT_LOGS) {
    db.auditLogs = db.auditLogs.slice(-MAX_AUDIT_LOGS);
  }
}
function pickAvatarColor(userId) {
  let sum = 0;
  for (let i = 0; i < userId.length; i++) sum += userId.charCodeAt(i);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}
function getUnreadMailboxCount(user) {
  if (!Array.isArray(user.mailbox)) return 0;
  return user.mailbox.filter((m) => m.claimedAtMs === null).length;
}
function toPublicProfile(user, clock = computeWorldClock(Date.now())) {
  const canClaimDaily = user.lastDailyClaimKey !== clock.dayKey;
  const nextDailyRewardDay = canClaimDaily ? user.dailyStreak % DAILY_REWARDS.length + 1 : (Math.max(1, user.dailyStreak) - 1) % DAILY_REWARDS.length + 1;
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    farmName: user.farmName,
    friendCode: user.friendCode,
    role: user.role || "player",
    level: user.level,
    dailyStreak: user.dailyStreak,
    lastDailyClaimKey: user.lastDailyClaimKey,
    canClaimDaily,
    nextDailyRewardDay,
    pendingCoins: user.pendingCoins || 0,
    mutedUntilMs: user.mutedUntilMs || 0,
    unreadMailboxCount: getUnreadMailboxCount(user)
  };
}
function toFriendEntry(user) {
  const online = Array.from(liveClients.values()).some((c) => c.userId === user.id);
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    farmName: user.farmName,
    friendCode: user.friendCode,
    level: user.level,
    role: user.role || "player",
    isNpc: !!user.isNpc,
    online,
    updatedAtMs: user.updatedAtMs
  };
}
function sanitizeFarmState(raw) {
  if (!raw || typeof raw !== "object") return null;
  const s = raw;
  if (!Array.isArray(s.items) || s.items.length > 400) return null;
  const safeItems = [];
  for (const it of s.items) {
    if (!it || typeof it !== "object") continue;
    if (typeof it.kind !== "string" || !ALLOWED_KINDS.has(it.kind)) continue;
    const x = Math.max(0, Math.min(19, Math.round(Number(it.x) || 0)));
    const z = Math.max(0, Math.min(19, Math.round(Number(it.z) || 0)));
    const rotation = (Math.round(Number(it.rotation) || 0) % 4 + 4) % 4;
    safeItems.push({
      id: sanitizeText(it.id, 64) || `it_${safeItems.length}`,
      kind: it.kind,
      x,
      z,
      rotation,
      plot: it.plot || null,
      orchard: it.orchard || null,
      animals: Array.isArray(it.animals) ? it.animals.slice(0, 4) : void 0,
      queue: Array.isArray(it.queue) ? it.queue.slice(0, 9) : void 0,
      maxSlots: Math.max(2, Math.min(9, Math.round(Number(it.maxSlots) || 2))),
      isObstacle: !!it.isObstacle
    });
  }
  const allowedZones = /* @__PURE__ */ new Set([
    "starter",
    "east_meadow",
    "west_glade",
    "north_orchard",
    "south_pasture"
  ]);
  const unlockedZones = Array.isArray(s.unlockedZones) ? Array.from(new Set(s.unlockedZones.filter((z) => allowedZones.has(z)))) : ["starter"];
  if (!unlockedZones.includes("starter")) unlockedZones.unshift("starter");
  return {
    ...s,
    savedAtMs: Date.now(),
    coins: Math.max(0, Math.min(1e9, Math.round(Number(s.coins) || 0))),
    diamonds: Math.max(0, Math.min(1e7, Math.round(Number(s.diamonds) || 0))),
    level: Math.max(1, Math.min(500, Math.round(Number(s.level) || 1))),
    exp: Math.max(0, Math.min(1e8, Math.round(Number(s.exp) || 0))),
    siloCapacity: Math.max(20, Math.min(5e4, Math.round(Number(s.siloCapacity) || 40))),
    barnCapacity: Math.max(20, Math.min(5e4, Math.round(Number(s.barnCapacity) || 40))),
    unlockedZones,
    items: safeItems
  };
}
function getActiveAnnouncement() {
  if (!db.announcement) return null;
  if (db.announcement.expiresAtMs && db.announcement.expiresAtMs <= Date.now()) {
    return null;
  }
  return db.announcement;
}
function pruneOldDayKeys(record, currentDayKey) {
  const keys = Object.keys(record).sort();
  while (keys.length > 3) {
    const oldest = keys.shift();
    if (oldest && oldest !== currentDayKey) {
      delete record[oldest];
    }
  }
}
function getPresenceList() {
  const byUser = /* @__PURE__ */ new Map();
  for (const c of liveClients.values()) {
    byUser.set(c.userId, {
      userId: c.userId,
      username: c.username,
      displayName: c.displayName,
      farmName: c.farmName,
      level: c.level,
      role: c.role,
      avatarColor: c.avatarColor,
      phoneNumber: c.phoneNumber,
      room: c.room,
      pos: c.pos,
      connectedAtMs: c.connectedAtMs
    });
  }
  return Array.from(byUser.values());
}
function isUserOnline(userId) {
  for (const c of liveClients.values()) {
    if (c.userId === userId && c.ws.readyState === WebSocket.OPEN) return true;
  }
  return false;
}
function countUserSockets(userId) {
  let count = 0;
  for (const c of liveClients.values()) {
    if (c.userId === userId) count += 1;
  }
  return count;
}
function findUserActiveCall(userId) {
  for (const call of activeCalls.values()) {
    if (call.callerId === userId || call.calleeId === userId) {
      return call;
    }
  }
  return null;
}
function clearCallTimer(call) {
  if (call.ringTimeout) {
    clearTimeout(call.ringTimeout);
    call.ringTimeout = null;
  }
}
function terminateServerCall(callId, reason) {
  const call = activeCalls.get(callId);
  if (!call) return;
  clearCallTimer(call);
  activeCalls.delete(callId);
  const payload = {
    type: "call:ended",
    callId: call.callId,
    reason,
    durationSec: call.acceptedAtMs ? Math.max(0, Math.floor((Date.now() - call.acceptedAtMs) / 1e3)) : 0
  };
  notifyUser(call.callerId, payload);
  notifyUser(call.calleeId, payload);
}
function getDmSummaryForUser(userId) {
  const list = Array.isArray(db.directMessages) ? db.directMessages : [];
  const dmUnreadByPeer = {};
  const dmLastByPeer = {};
  for (const m of list) {
    if (m.senderId !== userId && m.receiverId !== userId) continue;
    const peerId = m.senderId === userId ? m.receiverId : m.senderId;
    const prev = dmLastByPeer[peerId];
    if (!prev || m.createdAtMs >= prev.createdAtMs) {
      dmLastByPeer[peerId] = m;
    }
    if (m.receiverId === userId && !m.isRead) {
      dmUnreadByPeer[peerId] = (dmUnreadByPeer[peerId] || 0) + 1;
    }
  }
  return { dmUnreadByPeer, dmLastByPeer };
}
function findUserByIdOrPhone(targetId, dialNumber) {
  if (targetId) {
    const byId = db.users.find((u) => u.id === targetId && !u.banned);
    if (byId) return byId;
  }
  if (dialNumber) {
    const digits = String(dialNumber).replace(/[^0-9]/g, "");
    if (digits === "0990000001" || digits === "1001" || digits === "100") {
      return db.users.find((u) => u.id === NPC_LUNG_ID);
    }
    return db.users.find((u) => {
      if (u.banned || u.isNpc) return false;
      const phone = (u.phoneNumber || derivePhoneNumber(u.id)).replace(/[^0-9]/g, "");
      return phone === digits;
    });
  }
  return void 0;
}
function wsSend(ws, payload) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}
function broadcastAll(payload) {
  const raw = JSON.stringify(payload);
  for (const c of liveClients.values()) {
    if (c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(raw);
    }
  }
}
function broadcastRoom(room, payload, exceptConnId) {
  const raw = JSON.stringify(payload);
  for (const c of liveClients.values()) {
    if (exceptConnId && c.connId === exceptConnId) continue;
    if (c.room === room && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(raw);
    }
  }
}
function notifyUser(userId, payload) {
  const raw = JSON.stringify(payload);
  for (const c of liveClients.values()) {
    if (c.userId === userId && c.ws.readyState === WebSocket.OPEN) {
      c.ws.send(raw);
    }
  }
}
function syncUserBanExpiry(user, nowMs = Date.now()) {
  if (!user.banned) return false;
  if (!isBanActive(user.banned, user.banExpiresAt, nowMs)) {
    user.banned = false;
    user.banReason = void 0;
    user.banExpiresAt = null;
    user.updatedAtMs = nowMs;
    logAudit("system", "user.unban_auto", user.username, "Ban duration expired automatically");
    saveDb();
    return false;
  }
  return true;
}
function getUserBanInfo(user) {
  const active = syncUserBanExpiry(user);
  return {
    isBanned: active,
    banReason: active ? user.banReason || "\u0E25\u0E30\u0E40\u0E21\u0E34\u0E14\u0E01\u0E15\u0E34\u0E01\u0E32\u0E0A\u0E38\u0E21\u0E0A\u0E19" : "",
    banExpiresAt: active && typeof user.banExpiresAt === "number" && user.banExpiresAt > 0 ? user.banExpiresAt : null
  };
}
function buildLiveSyncPayload(user) {
  const fsObj = user.farmState;
  if (!fsObj) return null;
  return {
    level: fsObj.level,
    exp: fsObj.exp,
    coins: Math.max(0, Math.round(fsObj.coins || 0)),
    diamonds: Math.max(0, Math.round(fsObj.diamonds || 0)),
    barnCapacity: fsObj.barnCapacity,
    siloCapacity: fsObj.siloCapacity,
    lures: Math.max(0, Math.round(fsObj.lures || 0)),
    vouchers: Math.max(0, Math.round(fsObj.vouchers || 0)),
    inventory: fsObj.inventory || {},
    materials: fsObj.materials || {},
    ores: fsObj.ores || {},
    fertilizers: fsObj.fertilizers || {},
    storedDecor: fsObj.storedDecor || {}
  };
}
function disconnectUser(userId, reason, extra) {
  const pendingTimer = callDisconnectTimers.get(userId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    callDisconnectTimers.delete(userId);
  }
  const activeCall = findUserActiveCall(userId);
  if (activeCall) {
    terminateServerCall(activeCall.callId, "disconnected");
  }
  for (const [connId, c] of liveClients.entries()) {
    if (c.userId === userId) {
      wsSend(c.ws, {
        type: "system:kicked",
        reason,
        ...extra?.suspended ? { suspended: true, ban: extra.ban } : {}
      });
      try {
        c.ws.close(4003, reason);
      } catch {
      }
      liveClients.delete(connId);
    }
  }
  broadcastAll({ type: "presence:snapshot", players: getPresenceList(), onlineCount: getPresenceList().length });
}
function revokeUserSessions(userId) {
  for (const [th, s] of sessions.entries()) {
    if (s.userId === userId) sessions.delete(th);
  }
  for (const [th, s] of adminSessions.entries()) {
    if (s.userId === userId) adminSessions.delete(th);
  }
}
function getActiveMarketListings() {
  return db.market.filter((m) => !m.sold).sort((a, b) => b.createdAtMs - a.createdAtMs);
}
function lookupSessionUser(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  if (!token || token.length < 16) return null;
  const th = hashToken(token);
  const now = Date.now();
  const sess = sessions.get(th);
  if (!sess || sess.expiresAtMs < now) {
    if (sess) {
      sessions.delete(th);
      saveDb();
    }
    return null;
  }
  const user = db.users.find((u) => u.id === sess.userId && !u.isNpc);
  if (!user) return null;
  if (sess.expiresAtMs - now < SESSION_RENEW_THRESHOLD_MS) {
    sess.expiresAtMs = now + TOKEN_TTL_MS;
    saveDb();
  }
  const banInfo = getUserBanInfo(user);
  if (banInfo.isBanned) {
    return { user, tokenHash: th, suspendedBan: banInfo };
  }
  return { user, tokenHash: th };
}
function requireAuth(req, res, next) {
  const found = lookupSessionUser(req);
  if (!found) {
    res.status(401).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A\u0E14\u0E49\u0E27\u0E22 Username \u0E41\u0E25\u0E30 PIN 6 \u0E2B\u0E25\u0E31\u0E01\u0E01\u0E48\u0E2D\u0E19\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19" });
    return;
  }
  if (found.suspendedBan?.isBanned) {
    res.status(403).json({
      error: found.suspendedBan.banReason ? `\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A: ${found.suspendedBan.banReason}` : "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A\u0E42\u0E14\u0E22\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A",
      code: "ACCOUNT_SUSPENDED",
      ban: found.suspendedBan
    });
    return;
  }
  req.authUser = found.user;
  req.authTokenHash = found.tokenHash;
  next();
}
function requireAdmin(req, res, next) {
  const adminTokenHeader = typeof req.headers["x-admin-token"] === "string" ? req.headers["x-admin-token"].trim() : "";
  if (!adminTokenHeader || adminTokenHeader.length < 16) {
    res.status(403).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E23\u0E2B\u0E31\u0E2A Admin Panel \u0E01\u0E48\u0E2D\u0E19\u0E14\u0E33\u0E40\u0E19\u0E34\u0E19\u0E01\u0E32\u0E23" });
    return;
  }
  const ath = hashToken(adminTokenHeader);
  const now = Date.now();
  const aSess = adminSessions.get(ath);
  if (!aSess || aSess.expiresAtMs < now) {
    if (aSess) {
      adminSessions.delete(ath);
      saveDb();
    }
    res.status(403).json({ error: "\u0E40\u0E0B\u0E2A\u0E0A\u0E31\u0E19 Admin \u0E2B\u0E21\u0E14\u0E2D\u0E32\u0E22\u0E38 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E23\u0E2B\u0E31\u0E2A\u0E43\u0E2B\u0E21\u0E48\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07" });
    return;
  }
  if (aSess.expiresAtMs - now < SESSION_RENEW_THRESHOLD_MS) {
    aSess.expiresAtMs = now + ADMIN_TOKEN_TTL_MS;
    saveDb();
  }
  const found = lookupSessionUser(req);
  if (aSess.viaPinPortal && aSess.adminEmail) {
    req.authUser = found?.user ?? makePinPortalPrincipal(aSess.adminEmail);
    req.authTokenHash = found?.tokenHash;
    req.adminTokenHash = ath;
    next();
    return;
  }
  if (!found) {
    res.status(401).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A\u0E01\u0E48\u0E2D\u0E19\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19 Admin Panel" });
    return;
  }
  if (aSess.userId !== found.user.id) {
    adminSessions.delete(ath);
    res.status(403).json({ error: "\u0E40\u0E0B\u0E2A\u0E0A\u0E31\u0E19 Admin \u0E2B\u0E21\u0E14\u0E2D\u0E32\u0E22\u0E38 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E23\u0E2B\u0E31\u0E2A\u0E43\u0E2B\u0E21\u0E48\u0E2D\u0E35\u0E01\u0E04\u0E23\u0E31\u0E49\u0E07" });
    return;
  }
  if (found.user.role !== "admin") {
    res.status(403).json({ error: "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E19\u0E35\u0E49\u0E44\u0E21\u0E48\u0E21\u0E35\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A" });
    return;
  }
  req.authUser = found.user;
  req.authTokenHash = found.tokenHash;
  req.adminTokenHash = ath;
  next();
}
function issueSession(userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  sessions.set(hashToken(token), { userId, expiresAtMs: Date.now() + TOKEN_TTL_MS });
  saveDb();
  return token;
}
function issueAdminSession(userId, opts) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAtMs = Date.now() + ADMIN_TOKEN_TTL_MS;
  adminSessions.set(hashToken(token), {
    userId,
    expiresAtMs,
    adminEmail: opts?.adminEmail,
    viaPinPortal: opts?.viaPinPortal
  });
  saveDb();
  return { token, expiresAtMs };
}
async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "512kb" }));
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: "/ws" });
  app.get("/api/time", (_req, res) => {
    res.json(computeWorldClock(Date.now()));
  });
  app.get("/api/multiplayer/status", (_req, res) => {
    res.json({
      onlineCount: getPresenceList().length,
      announcement: getActiveAnnouncement(),
      activeMarketCount: db.market.filter((m) => !m.sold).length,
      totalPlayers: db.users.filter((u) => !u.isNpc).length
    });
  });
  app.post("/api/auth/register", (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`reg:${ip}`, 10, 6e4);
    if (!rl.allowed) {
      res.status(429).json({ error: `\u0E25\u0E2D\u0E07\u0E2A\u0E21\u0E31\u0E04\u0E23\u0E16\u0E35\u0E48\u0E40\u0E01\u0E34\u0E19\u0E44\u0E1B \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D ${rl.retryAfterSec} \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35` });
      return;
    }
    const username = sanitizeText(req.body?.username, 20).toLowerCase();
    const pin = typeof req.body?.pin === "string" ? req.body.pin.trim() : "";
    const displayName = sanitizeText(req.body?.displayName, 32) || username;
    const farmName = sanitizeText(req.body?.farmName, 40) || `\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E02\u0E2D\u0E07 ${displayName}`;
    if (!isValidUsername(username)) {
      res.status(400).json({ error: "Username \u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19 a-z, 0-9 \u0E2B\u0E23\u0E37\u0E2D _ \u0E04\u0E27\u0E32\u0E21\u0E22\u0E32\u0E27 3\u201320 \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23" });
      return;
    }
    if (!isValidPin(pin)) {
      res.status(400).json({ error: "\u0E23\u0E2B\u0E31\u0E2A PIN \u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02 6 \u0E2B\u0E25\u0E31\u0E01\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19" });
      return;
    }
    if (db.users.some((u) => u.username === username)) {
      res.status(409).json({ error: "Username \u0E19\u0E35\u0E49\u0E21\u0E35\u0E1C\u0E39\u0E49\u0E43\u0E0A\u0E49\u0E07\u0E32\u0E19\u0E41\u0E25\u0E49\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E0A\u0E37\u0E48\u0E2D\u0E2D\u0E37\u0E48\u0E19" });
      return;
    }
    const codes = new Set(db.users.map((u) => u.friendCode));
    const recoveryCode = genRecoveryCode();
    const now = Date.now();
    const initialFarm = sanitizeFarmState(req.body?.initialFarmState);
    const newUser = {
      id: `u_${crypto.randomUUID()}`,
      username,
      displayName,
      farmName,
      friendCode: genFriendCode(codes),
      passwordHash: hashSecret(pin),
      recoveryHash: hashSecret(recoveryCode),
      role: "player",
      level: initialFarm?.level ?? 1,
      dailyStreak: 0,
      lastDailyClaimKey: null,
      friends: [NPC_LUNG_ID],
      blocked: [],
      farmState: initialFarm,
      mailbox: [
        {
          id: `mail_welcome_${crypto.randomUUID()}`,
          fromName: "\u0E25\u0E38\u0E07\u0E21\u0E2D\u0E21\u0E41\u0E21\u0E21",
          title: "\u0E02\u0E2D\u0E07\u0E02\u0E27\u0E31\u0E0D\u0E15\u0E49\u0E2D\u0E19\u0E23\u0E31\u0E1A\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E1A\u0E49\u0E32\u0E19\u0E43\u0E2B\u0E21\u0E48!",
          body: "\u0E22\u0E34\u0E19\u0E14\u0E35\u0E15\u0E49\u0E2D\u0E19\u0E23\u0E31\u0E1A\u0E2A\u0E39\u0E48 Sunnyvale Farm 3D! \u0E25\u0E38\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E1A\u0E49\u0E32\u0E19\u0E01\u0E31\u0E1A\u0E2B\u0E25\u0E32\u0E19\u0E41\u0E25\u0E49\u0E27\u0E19\u0E30 \u0E41\u0E27\u0E30\u0E21\u0E32\u0E40\u0E22\u0E35\u0E48\u0E22\u0E21\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E25\u0E38\u0E07\u0E44\u0E14\u0E49\u0E17\u0E38\u0E01\u0E40\u0E27\u0E25\u0E32",
          rewards: { coins: 100, diamonds: 2 },
          createdAtMs: now,
          claimedAtMs: null
        }
      ],
      pendingCoins: 0,
      updatedAtMs: now,
      createdAtMs: now,
      lastSeenMs: now
    };
    db.users.push(newUser);
    saveDb();
    const token = issueSession(newUser.id);
    res.status(201).json({
      token,
      user: toPublicProfile(newUser),
      recoveryCode
    });
  });
  app.post("/api/auth/login", (req, res) => {
    const ip = getClientIp(req);
    const username = sanitizeText(req.body?.username, 20).toLowerCase();
    const pin = typeof req.body?.pin === "string" ? req.body.pin.trim() : "";
    const rl = checkRateLimit(`login:${ip}:${username}`, 6, 6e4);
    if (!rl.allowed) {
      res.status(429).json({ error: `\u0E43\u0E2A\u0E48\u0E23\u0E2B\u0E31\u0E2A\u0E1C\u0E34\u0E14\u0E2B\u0E25\u0E32\u0E22\u0E04\u0E23\u0E31\u0E49\u0E07 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D ${rl.retryAfterSec} \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35` });
      return;
    }
    if (!isValidUsername(username) || !isValidPin(pin)) {
      res.status(400).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E01\u0E23\u0E2D\u0E01 Username \u0E41\u0E25\u0E30\u0E23\u0E2B\u0E31\u0E2A PIN \u0E15\u0E31\u0E27\u0E40\u0E25\u0E02 6 \u0E2B\u0E25\u0E31\u0E01" });
      return;
    }
    const user = db.users.find((u) => !u.isNpc && u.username === username);
    if (!user || !verifySecret(pin, user.passwordHash)) {
      res.status(401).json({ error: "Username \u0E2B\u0E23\u0E37\u0E2D\u0E23\u0E2B\u0E31\u0E2A PIN 6 \u0E2B\u0E25\u0E31\u0E01\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07" });
      return;
    }
    const banInfo = getUserBanInfo(user);
    if (banInfo.isBanned) {
      res.status(403).json({
        error: banInfo.banReason ? `\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A: ${banInfo.banReason}` : "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A\u0E42\u0E14\u0E22\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A",
        code: "ACCOUNT_SUSPENDED",
        ban: banInfo
      });
      return;
    }
    user.lastSeenMs = Date.now();
    saveDb();
    const token = issueSession(user.id);
    res.json({
      token,
      user: toPublicProfile(user),
      farmState: user.farmState
    });
  });
  app.post("/api/auth/logout", requireAuth, (req, res) => {
    if (req.authTokenHash) {
      sessions.delete(req.authTokenHash);
      saveDb();
    }
    if (req.authUser) disconnectUser(req.authUser.id, "\u0E2D\u0E2D\u0E01\u0E08\u0E32\u0E01\u0E23\u0E30\u0E1A\u0E1A");
    res.json({ ok: true });
  });
  app.post("/api/auth/recover", (req, res) => {
    const ip = getClientIp(req);
    const username = sanitizeText(req.body?.username, 20).toLowerCase();
    const recoveryCode = sanitizeText(req.body?.recoveryCode, 20).toUpperCase();
    const newPin = typeof req.body?.newPin === "string" ? req.body.newPin.trim() : "";
    const rl = checkRateLimit(`rec:${ip}:${username}`, 6, 6e4);
    if (!rl.allowed) {
      res.status(429).json({ error: `\u0E25\u0E2D\u0E07\u0E01\u0E39\u0E49\u0E04\u0E37\u0E19\u0E16\u0E35\u0E48\u0E40\u0E01\u0E34\u0E19\u0E44\u0E1B \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D ${rl.retryAfterSec} \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35` });
      return;
    }
    if (!isValidUsername(username)) {
      res.status(400).json({ error: "\u0E23\u0E39\u0E1B\u0E41\u0E1A\u0E1A Username \u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07" });
      return;
    }
    if (!isValidPin(newPin)) {
      res.status(400).json({ error: "\u0E23\u0E2B\u0E31\u0E2A PIN \u0E43\u0E2B\u0E21\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02 6 \u0E2B\u0E25\u0E31\u0E01\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19" });
      return;
    }
    const user = db.users.find((u) => !u.isNpc && u.username === username);
    if (!user || !verifySecret(recoveryCode, user.recoveryHash)) {
      res.status(401).json({ error: "Username \u0E2B\u0E23\u0E37\u0E2D\u0E23\u0E2B\u0E31\u0E2A\u0E01\u0E39\u0E49\u0E04\u0E37\u0E19\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07" });
      return;
    }
    const freshCode = genRecoveryCode();
    user.passwordHash = hashSecret(newPin);
    user.recoveryHash = hashSecret(freshCode);
    user.updatedAtMs = Date.now();
    revokeUserSessions(user.id);
    saveDb();
    res.json({ ok: true, newRecoveryCode: freshCode });
  });
  app.get("/api/me", requireAuth, (req, res) => {
    const clock = computeWorldClock(Date.now());
    res.json({ user: toPublicProfile(req.authUser, clock), clock });
  });
  app.patch("/api/me", requireAuth, (req, res) => {
    const user = req.authUser;
    if (req.body?.displayName !== void 0) {
      const name = sanitizeText(req.body.displayName, 32);
      if (name.length >= 2) user.displayName = name;
    }
    if (req.body?.farmName !== void 0) {
      const fn = sanitizeText(req.body.farmName, 40);
      if (fn.length >= 2) user.farmName = fn;
    }
    user.updatedAtMs = Date.now();
    saveDb();
    for (const c of liveClients.values()) {
      if (c.userId === user.id) {
        c.displayName = user.displayName;
        c.farmName = user.farmName;
      }
    }
    broadcastAll({ type: "presence:snapshot", players: getPresenceList(), onlineCount: getPresenceList().length });
    res.json({ user: toPublicProfile(user) });
  });
  app.post("/api/me/claim-earnings", requireAuth, (req, res) => {
    const user = req.authUser;
    const amount = Math.max(0, Math.round(user.pendingCoins || 0));
    if (amount <= 0) {
      res.status(400).json({ error: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E21\u0E35\u0E22\u0E2D\u0E14\u0E23\u0E32\u0E22\u0E44\u0E14\u0E49\u0E04\u0E49\u0E32\u0E07\u0E23\u0E31\u0E1A\u0E08\u0E32\u0E01\u0E15\u0E25\u0E32\u0E14\u0E42\u0E25\u0E01" });
      return;
    }
    user.pendingCoins = 0;
    user.updatedAtMs = Date.now();
    saveDb();
    res.json({ ok: true, coins: amount, user: toPublicProfile(user) });
  });
  app.post("/api/daily/claim", requireAuth, (req, res) => {
    const user = req.authUser;
    const clock = computeWorldClock(Date.now());
    if (user.lastDailyClaimKey === clock.dayKey) {
      res.status(409).json({ error: "\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49\u0E04\u0E38\u0E13\u0E23\u0E31\u0E1A\u0E23\u0E32\u0E07\u0E27\u0E31\u0E25\u0E25\u0E47\u0E2D\u0E01\u0E2D\u0E34\u0E19\u0E23\u0E32\u0E22\u0E27\u0E31\u0E19\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E01\u0E25\u0E31\u0E1A\u0E21\u0E32\u0E1E\u0E23\u0E38\u0E48\u0E07\u0E19\u0E35\u0E49" });
      return;
    }
    const yesterday = computeWorldClock(Date.now() - 24 * 60 * 60 * 1e3).dayKey;
    user.dailyStreak = user.lastDailyClaimKey === yesterday ? user.dailyStreak + 1 : 1;
    user.lastDailyClaimKey = clock.dayKey;
    user.updatedAtMs = Date.now();
    const dayIndex = (user.dailyStreak - 1) % DAILY_REWARDS.length;
    const reward = DAILY_REWARDS[dayIndex];
    saveDb();
    res.json({
      reward,
      user: toPublicProfile(user, clock),
      clock
    });
  });
  app.post("/api/farm/save", requireAuth, (req, res) => {
    const user = req.authUser;
    const clean = sanitizeFarmState(req.body?.state);
    if (!clean) {
      res.status(400).json({ error: "\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07" });
      return;
    }
    user.farmState = clean;
    user.level = clean.level;
    user.updatedAtMs = Date.now();
    user.lastSeenMs = Date.now();
    saveDb();
    for (const c of liveClients.values()) {
      if (c.userId === user.id) c.level = user.level;
    }
    res.json({ ok: true, savedAtMs: user.updatedAtMs, level: user.level });
  });
  app.get("/api/farm/load", requireAuth, (req, res) => {
    const user = req.authUser;
    res.json({ state: user.farmState, updatedAtMs: user.updatedAtMs });
  });
  app.get("/api/multiplayer/overview", requireAuth, (_req, res) => {
    const players = getPresenceList();
    res.json({
      onlineCount: players.length,
      players,
      chat: db.chat.filter((m) => m.room === "global").slice(-50),
      market: getActiveMarketListings().slice(0, 50),
      announcement: getActiveAnnouncement()
    });
  });
  app.get("/api/multiplayer/leaderboard", (_req, res) => {
    const realUsers = db.users.filter((u) => !u.banned).map((u) => ({
      userId: u.id,
      username: u.username,
      displayName: u.displayName,
      farmName: u.farmName,
      friendCode: u.friendCode,
      isNpc: !!u.isNpc,
      online: Array.from(liveClients.values()).some((c) => c.userId === u.id),
      level: u.level,
      coins: u.farmState?.coins ?? 0,
      ordersCompleted: u.farmState?.stats?.ordersCompleted ?? 0,
      harvests: u.farmState?.stats?.harvests ?? 0,
      likesCount: u.likesCount ?? 0
    }));
    res.json({
      byLevel: [...realUsers].sort((a, b) => b.level - a.level || b.coins - a.coins).slice(0, 20),
      byCoins: [...realUsers].sort((a, b) => b.coins - a.coins || b.level - a.level).slice(0, 20),
      byOrders: [...realUsers].sort((a, b) => b.ordersCompleted - a.ordersCompleted || b.level - a.level).slice(0, 20),
      byLikes: [...realUsers].sort((a, b) => b.likesCount - a.likesCount || b.level - a.level).slice(0, 20)
    });
  });
  app.post("/api/multiplayer/market/list", requireAuth, (req, res) => {
    const me = req.authUser;
    const productId = sanitizeText(req.body?.productId, 40);
    const qty = Math.round(Number(req.body?.qty) || 0);
    const price = Math.round(Number(req.body?.price) || 0);
    if (!(productId in PRODUCTS)) {
      res.status(400).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32\u0E0A\u0E19\u0E34\u0E14\u0E19\u0E35\u0E49" });
      return;
    }
    if (qty < 1 || qty > 20) {
      res.status(400).json({ error: "\u0E08\u0E33\u0E19\u0E27\u0E19\u0E15\u0E49\u0E2D\u0E07\u0E2D\u0E22\u0E39\u0E48\u0E23\u0E30\u0E2B\u0E27\u0E48\u0E32\u0E07 1\u201320 \u0E0A\u0E34\u0E49\u0E19" });
      return;
    }
    const baseVal = PRODUCTS[productId].sellPrice * qty;
    const minPrice = Math.max(1, Math.round(baseVal * 0.5));
    const maxPrice = Math.max(10, Math.round(baseVal * 4));
    if (price < minPrice || price > maxPrice) {
      res.status(400).json({ error: `\u0E23\u0E32\u0E04\u0E32\u0E15\u0E49\u0E2D\u0E07\u0E2D\u0E22\u0E39\u0E48\u0E23\u0E30\u0E2B\u0E27\u0E48\u0E32\u0E07 ${minPrice}\u2013${maxPrice} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D` });
      return;
    }
    const myActive = db.market.filter((m) => m.sellerId === me.id && !m.sold).length;
    if (myActive >= 8) {
      res.status(400).json({ error: "\u0E25\u0E07\u0E02\u0E32\u0E22\u0E43\u0E19\u0E15\u0E25\u0E32\u0E14\u0E42\u0E25\u0E01\u0E44\u0E14\u0E49\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 8 \u0E23\u0E32\u0E22\u0E01\u0E32\u0E23\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E01\u0E31\u0E19" });
      return;
    }
    const listing = {
      id: `mkt_${crypto.randomUUID()}`,
      sellerId: me.id,
      sellerName: me.displayName,
      sellerUsername: me.username,
      productId,
      qty,
      price,
      createdAtMs: Date.now(),
      sold: false
    };
    db.market.push(listing);
    if (db.market.length > MAX_MARKET_LISTINGS) {
      const active = db.market.filter((m) => !m.sold);
      const soldRecent = db.market.filter((m) => m.sold).slice(-20);
      db.market = [...soldRecent, ...active];
    }
    saveDb();
    broadcastAll({ type: "market:updated", market: getActiveMarketListings().slice(0, 50) });
    res.status(201).json({ ok: true, listing, market: getActiveMarketListings().slice(0, 50) });
  });
  app.post("/api/multiplayer/market/:listingId/buy", requireAuth, (req, res) => {
    const buyer = req.authUser;
    const listingId = sanitizeText(req.params.listingId, 80);
    const listing = db.market.find((m) => m.id === listingId);
    if (!listing || listing.sold) {
      res.status(409).json({ error: "\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E0B\u0E37\u0E49\u0E2D\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27\u0E2B\u0E23\u0E37\u0E2D\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23" });
      return;
    }
    if (listing.sellerId === buyer.id) {
      res.status(400).json({ error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E0B\u0E37\u0E49\u0E2D\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07\u0E44\u0E14\u0E49" });
      return;
    }
    listing.sold = true;
    listing.buyerId = buyer.id;
    listing.buyerName = buyer.displayName;
    listing.soldAtMs = Date.now();
    const seller = db.users.find((u) => u.id === listing.sellerId);
    if (seller) {
      seller.pendingCoins = (seller.pendingCoins || 0) + listing.price;
      notifyUser(seller.id, {
        type: "notify:event",
        tone: "gold",
        text: `${buyer.displayName} \u0E0B\u0E37\u0E49\u0E2D ${PRODUCTS[listing.productId].name} \xD7${listing.qty} \u0E08\u0E32\u0E01\u0E15\u0E25\u0E32\u0E14\u0E42\u0E25\u0E01 (+${listing.price} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D)`,
        pendingCoins: seller.pendingCoins
      });
    }
    saveDb();
    broadcastAll({ type: "market:updated", market: getActiveMarketListings().slice(0, 50) });
    res.json({
      ok: true,
      purchased: {
        id: listing.id,
        productId: listing.productId,
        qty: listing.qty,
        price: listing.price,
        sellerName: listing.sellerName
      },
      market: getActiveMarketListings().slice(0, 50)
    });
  });
  app.delete("/api/multiplayer/market/:listingId", requireAuth, (req, res) => {
    const me = req.authUser;
    const listingId = sanitizeText(req.params.listingId, 80);
    const idx = db.market.findIndex((m) => m.id === listingId && !m.sold);
    if (idx === -1) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23\u0E02\u0E32\u0E22\u0E19\u0E35\u0E49" });
      return;
    }
    if (db.market[idx].sellerId !== me.id) {
      res.status(403).json({ error: "\u0E04\u0E38\u0E13\u0E25\u0E1A\u0E44\u0E14\u0E49\u0E40\u0E09\u0E1E\u0E32\u0E30\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23\u0E02\u0E2D\u0E07\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19" });
      return;
    }
    const removed = db.market.splice(idx, 1)[0];
    saveDb();
    broadcastAll({ type: "market:updated", market: getActiveMarketListings().slice(0, 50) });
    res.json({ ok: true, removed, market: getActiveMarketListings().slice(0, 50) });
  });
  app.post("/api/admin/pin-login", (req, res) => {
    const ip = getClientIp(req);
    const providedEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const emailRaw = providedEmail || DEFAULT_ADMIN_PORTAL_EMAILS[0];
    const pinRaw = typeof req.body?.pin === "string" ? normalizeAdminPin(req.body.pin) : "";
    const lockoutKey = `${ip}:${emailRaw}`;
    const now = Date.now();
    const existingLock = adminPinLockouts.get(lockoutKey);
    if (existingLock && existingLock.lockedUntilMs > now) {
      const remainingSec = Math.max(1, Math.ceil((existingLock.lockedUntilMs - now) / 1e3));
      res.status(429).json({
        error: `\u0E01\u0E23\u0E2D\u0E01\u0E1C\u0E34\u0E14\u0E04\u0E23\u0E1A 3 \u0E04\u0E23\u0E31\u0E49\u0E07 \u0E16\u0E39\u0E01\u0E25\u0E47\u0E2D\u0E01\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D ${remainingSec} \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35`,
        code: "LOCKED",
        lockedUntilMs: existingLock.lockedUntilMs,
        remainingSec,
        attemptsRemaining: 0
      });
      return;
    }
    if (existingLock && existingLock.lockedUntilMs > 0 && existingLock.lockedUntilMs <= now) {
      adminPinLockouts.delete(lockoutKey);
    }
    if (!/^\d{6}$/.test(pinRaw)) {
      res.status(400).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E01\u0E23\u0E2D\u0E01\u0E23\u0E2B\u0E31\u0E2A PIN \u0E15\u0E31\u0E27\u0E40\u0E25\u0E02 6 \u0E2B\u0E25\u0E31\u0E01\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19" });
      return;
    }
    const result = verifyAdminPortalCredentials(emailRaw, pinRaw);
    if (!result.ok) {
      const prevFailures = adminPinLockouts.get(lockoutKey)?.failedAttempts ?? 0;
      const nextFailures = prevFailures + 1;
      if (nextFailures >= ADMIN_PIN_MAX_ATTEMPTS) {
        const lockedUntilMs = now + ADMIN_PIN_LOCKOUT_MS;
        adminPinLockouts.set(lockoutKey, { failedAttempts: nextFailures, lockedUntilMs });
        logAudit(emailRaw, "admin.pin_lockout", ip, "\u0E01\u0E23\u0E2D\u0E01 PIN \u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19\u0E1C\u0E34\u0E14 3 \u0E04\u0E23\u0E31\u0E49\u0E07 (\u0E25\u0E47\u0E2D\u0E01 60 \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35)");
        saveDb();
        res.status(429).json({
          error: "\u0E01\u0E23\u0E2D\u0E01\u0E1C\u0E34\u0E14\u0E04\u0E23\u0E1A 3 \u0E04\u0E23\u0E31\u0E49\u0E07 \u0E23\u0E30\u0E1A\u0E1A\u0E25\u0E47\u0E2D\u0E01\u0E2B\u0E19\u0E49\u0E32\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A 60 \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35",
          code: "LOCKED",
          lockedUntilMs,
          remainingSec: 60,
          attemptsRemaining: 0
        });
        return;
      }
      adminPinLockouts.set(lockoutKey, { failedAttempts: nextFailures, lockedUntilMs: 0 });
      const attemptsRemaining = Math.max(0, ADMIN_PIN_MAX_ATTEMPTS - nextFailures);
      logAudit(emailRaw, "admin.pin_failed", ip, `\u0E01\u0E23\u0E2D\u0E01 PIN \u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07 (\u0E40\u0E2B\u0E25\u0E37\u0E2D ${attemptsRemaining} \u0E04\u0E23\u0E31\u0E49\u0E07)`);
      saveDb();
      res.status(403).json({
        error: `\u0E23\u0E2B\u0E31\u0E2A PIN 6 \u0E2B\u0E25\u0E31\u0E01\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07 (\u0E40\u0E2B\u0E25\u0E37\u0E2D\u0E42\u0E2D\u0E01\u0E32\u0E2A ${attemptsRemaining} \u0E04\u0E23\u0E31\u0E49\u0E07)`,
        code: "INVALID_CREDENTIALS",
        attemptsRemaining,
        failedAttempts: nextFailures
      });
      return;
    }
    adminPinLockouts.delete(lockoutKey);
    const issued = issueAdminSession(`pin_admin:${result.email}`, {
      adminEmail: result.email,
      viaPinPortal: true
    });
    logAudit(result.email, "admin.pin_login", ip, "\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A Admin Portal \u0E41\u0E1A\u0E1A\u0E02\u0E31\u0E49\u0E19\u0E15\u0E2D\u0E19\u0E40\u0E14\u0E35\u0E22\u0E27\u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08");
    saveDb();
    res.json({
      ok: true,
      adminToken: issued.token,
      adminEmail: result.email,
      sessionExpiry: issued.expiresAtMs
    });
  });
  app.get("/api/admin/pin-session", (req, res) => {
    const athHeader = typeof req.headers["x-admin-token"] === "string" ? req.headers["x-admin-token"].trim() : "";
    if (athHeader.length < 16) {
      res.json({ isAdminAuthenticated: false, adminEmail: null, sessionExpiry: null });
      return;
    }
    const ath = hashToken(athHeader);
    const aSess = adminSessions.get(ath);
    if (!aSess || aSess.expiresAtMs < Date.now() || !aSess.viaPinPortal || !aSess.adminEmail) {
      if (aSess && aSess.expiresAtMs < Date.now()) adminSessions.delete(ath);
      res.json({ isAdminAuthenticated: false, adminEmail: null, sessionExpiry: null });
      return;
    }
    res.json({
      isAdminAuthenticated: true,
      adminEmail: aSess.adminEmail,
      sessionExpiry: aSess.expiresAtMs
    });
  });
  app.post("/api/admin/pin-logout", (req, res) => {
    const athHeader = typeof req.headers["x-admin-token"] === "string" ? req.headers["x-admin-token"].trim() : "";
    if (athHeader.length >= 16) {
      const ath = hashToken(athHeader);
      const aSess = adminSessions.get(ath);
      if (aSess?.adminEmail) {
        logAudit(aSess.adminEmail, "admin.pin_logout", getClientIp(req), "\u0E2D\u0E2D\u0E01\u0E08\u0E32\u0E01\u0E23\u0E30\u0E1A\u0E1A Admin Portal");
      }
      adminSessions.delete(ath);
      saveDb();
    }
    res.json({ ok: true });
  });
  app.get("/api/admin/status", (req, res) => {
    const found = lookupSessionUser(req);
    const envConfigured = getEnvAdminPasscode().length > 0;
    const hasClaimedPasscode = !!db.adminConfig.passcodeHash;
    let adminUnlocked = false;
    let adminEmail = null;
    let sessionExpiry = null;
    const athHeader = typeof req.headers["x-admin-token"] === "string" ? req.headers["x-admin-token"].trim() : "";
    if (athHeader.length >= 16) {
      const now = Date.now();
      const aSess = adminSessions.get(hashToken(athHeader));
      if (aSess && aSess.expiresAtMs >= now) {
        if (aSess.expiresAtMs - now < SESSION_RENEW_THRESHOLD_MS) {
          aSess.expiresAtMs = now + ADMIN_TOKEN_TTL_MS;
          saveDb();
        }
        if (aSess.viaPinPortal && aSess.adminEmail) {
          adminUnlocked = true;
          adminEmail = aSess.adminEmail;
          sessionExpiry = aSess.expiresAtMs;
        } else if (found && aSess.userId === found.user.id && found.user.role === "admin") {
          adminUnlocked = true;
          sessionExpiry = aSess.expiresAtMs;
        }
      }
    }
    res.json({
      envConfigured,
      hasClaimedPasscode,
      needsInitialSetup: !envConfigured && !hasClaimedPasscode,
      isSignedIn: !!found || adminUnlocked,
      isAdminRole: found?.user.role === "admin" || adminUnlocked,
      adminUnlocked,
      adminEmail,
      sessionExpiry
    });
  });
  app.post("/api/admin/setup", requireAuth, (req, res) => {
    if (getEnvAdminPasscode().length > 0 || db.adminConfig.passcodeHash) {
      res.status(409).json({ error: "\u0E23\u0E30\u0E1A\u0E1A\u0E1B\u0E49\u0E2D\u0E07\u0E01\u0E31\u0E19\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19\u0E16\u0E39\u0E01\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32\u0E40\u0E23\u0E35\u0E22\u0E1A\u0E23\u0E49\u0E2D\u0E22\u0E41\u0E25\u0E49\u0E27" });
      return;
    }
    const passcode = typeof req.body?.passcode === "string" ? req.body.passcode.trim() : "";
    if (passcode.length < 6 || passcode.length > 64) {
      res.status(400).json({ error: "\u0E23\u0E2B\u0E31\u0E2A Admin Panel \u0E15\u0E49\u0E2D\u0E07\u0E21\u0E35\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E19\u0E49\u0E2D\u0E22 6 \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23" });
      return;
    }
    const me = req.authUser;
    db.adminConfig = {
      passcodeHash: hashSecret(passcode),
      claimedByUserId: me.id,
      claimedAtMs: Date.now()
    };
    me.role = "admin";
    logAudit(me.username, "admin.setup", me.username, "\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32\u0E23\u0E2B\u0E31\u0E2A Admin Panel \u0E04\u0E23\u0E31\u0E49\u0E07\u0E41\u0E23\u0E01\u0E41\u0E25\u0E30\u0E23\u0E31\u0E1A\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E41\u0E2D\u0E14\u0E21\u0E34\u0E19");
    saveDb();
    const issued = issueAdminSession(me.id);
    for (const c of liveClients.values()) {
      if (c.userId === me.id) c.role = "admin";
    }
    res.status(201).json({
      ok: true,
      adminToken: issued.token,
      sessionExpiry: issued.expiresAtMs,
      user: toPublicProfile(me)
    });
  });
  app.post("/api/admin/login", requireAuth, (req, res) => {
    const ip = getClientIp(req);
    const me = req.authUser;
    const rl = checkRateLimit(`adminlogin:${ip}:${me.id}`, 5, 12e4);
    if (!rl.allowed) {
      res.status(429).json({ error: `\u0E01\u0E23\u0E2D\u0E01\u0E23\u0E2B\u0E31\u0E2A Admin \u0E1C\u0E34\u0E14\u0E40\u0E01\u0E34\u0E19\u0E01\u0E33\u0E2B\u0E19\u0E14 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E2D ${rl.retryAfterSec} \u0E27\u0E34\u0E19\u0E32\u0E17\u0E35` });
      return;
    }
    const passcode = typeof req.body?.passcode === "string" ? req.body.passcode.trim() : "";
    const isExactAdminPin = normalizeAdminPin(passcode) === ADMIN_VERIFICATION_PIN;
    if (!isExactAdminPin && !isAdminPasscodeConfigured()) {
      res.status(400).json({ error: "\u0E22\u0E31\u0E07\u0E44\u0E21\u0E48\u0E44\u0E14\u0E49\u0E15\u0E31\u0E49\u0E07\u0E04\u0E48\u0E32\u0E23\u0E2B\u0E31\u0E2A Admin Panel" });
      return;
    }
    if (!verifyAdminPasscode(passcode)) {
      logAudit(me.username, "admin.login_failed", ip, "\u0E01\u0E23\u0E2D\u0E01\u0E23\u0E2B\u0E31\u0E2A\u0E1C\u0E48\u0E32\u0E19 Admin Panel \u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07");
      saveDb();
      res.status(403).json({ error: "\u0E23\u0E2B\u0E31\u0E2A\u0E1C\u0E48\u0E32\u0E19 Admin Panel \u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07" });
      return;
    }
    if (me.role !== "admin") {
      me.role = "admin";
      for (const c of liveClients.values()) {
        if (c.userId === me.id) c.role = "admin";
      }
    }
    logAudit(me.username, "admin.login", me.username, "\u0E22\u0E37\u0E19\u0E22\u0E31\u0E19\u0E15\u0E31\u0E27\u0E15\u0E19\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48 Admin Panel \u0E2A\u0E33\u0E40\u0E23\u0E47\u0E08");
    saveDb();
    const issued = issueAdminSession(me.id);
    res.json({ ok: true, adminToken: issued.token, sessionExpiry: issued.expiresAtMs, user: toPublicProfile(me) });
  });
  app.post("/api/admin/logout", requireAdmin, (req, res) => {
    if (req.adminTokenHash) {
      adminSessions.delete(req.adminTokenHash);
      saveDb();
    }
    res.json({ ok: true });
  });
  app.get("/api/admin/overview", requireAdmin, (_req, res) => {
    const online = getPresenceList();
    const users = db.users.filter((u) => !u.isNpc).map((u) => {
      const banInfo = getUserBanInfo(u);
      return {
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        farmName: u.farmName,
        friendCode: u.friendCode,
        role: u.role || "player",
        banned: banInfo.isBanned,
        isBanned: banInfo.isBanned,
        banReason: banInfo.banReason,
        banExpiresAt: banInfo.banExpiresAt,
        mutedUntilMs: u.mutedUntilMs || 0,
        level: u.level,
        exp: u.farmState?.exp ?? 0,
        coins: u.farmState?.coins ?? 0,
        diamonds: u.farmState?.diamonds ?? 0,
        barnCapacity: u.farmState?.barnCapacity ?? 80,
        siloCapacity: u.farmState?.siloCapacity ?? 50,
        pendingCoins: u.pendingCoins ?? 0,
        friendsCount: u.friends.length,
        likesCount: u.likesCount ?? 0,
        online: online.some((o) => o.userId === u.id),
        createdAtMs: u.createdAtMs,
        lastSeenMs: u.lastSeenMs ?? u.updatedAtMs
      };
    }).sort((a, b) => Number(b.online) - Number(a.online) || b.lastSeenMs - a.lastSeenMs);
    const activeAnn = getActiveAnnouncement();
    res.json({
      stats: {
        totalUsers: users.length,
        onlineUsers: online.length,
        activeConnections: liveClients.size,
        bannedUsers: users.filter((u) => u.banned).length,
        adminCount: users.filter((u) => u.role === "admin").length,
        activeMarketListings: db.market.filter((m) => !m.sold).length,
        totalChatMessages: db.chat.length
      },
      envPasscodeActive: getEnvAdminPasscode().length > 0,
      announcement: activeAnn,
      users,
      online,
      chat: [...db.chat].slice(-60).reverse(),
      market: getActiveMarketListings().slice(0, 60),
      auditLogs: [...db.auditLogs].slice(-120).reverse()
    });
  });
  app.get("/api/admin/users/:userId/snapshot", requireAdmin, (req, res) => {
    const userId = sanitizeText(req.params.userId, 80);
    const target = db.users.find((u) => u.id === userId && !u.isNpc);
    if (!target) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E19\u0E35\u0E49" });
      return;
    }
    const items = target.farmState?.items ?? createInitialItems();
    const unlockedZones = target.farmState?.unlockedZones ?? ["starter"];
    res.json({
      snapshot: {
        userId: target.id,
        displayName: target.displayName,
        farmName: target.farmName,
        friendCode: target.friendCode,
        level: target.level,
        unlockedZones,
        items,
        updatedAtMs: target.updatedAtMs,
        likesCount: target.likesCount ?? 0,
        watersCount: target.watersCount ?? 0,
        roadside: target.farmState?.roadside ?? [],
        guestbook: target.guestbook ?? []
      }
    });
  });
  app.post("/api/admin/announce", requireAdmin, (req, res) => {
    const admin = req.authUser;
    const message = sanitizeText(req.body?.message, 220);
    const tone = req.body?.tone === "warn" || req.body?.tone === "gold" ? req.body.tone : "info";
    const displayMode = req.body?.displayMode === "popup" ? "popup" : "banner";
    const rawExp = req.body?.expiresAtMs;
    const expiresAtMs = rawExp && Number.isFinite(Number(rawExp)) && Number(rawExp) > Date.now() ? Number(rawExp) : null;
    if (!message) {
      db.announcement = null;
      logAudit(admin.username, "admin.announce_clear");
      saveDb();
      broadcastAll({ type: "admin:announce", announcement: null });
      res.json({ ok: true, announcement: null });
      return;
    }
    const ann = {
      id: `ann_${crypto.randomUUID()}`,
      message,
      byName: admin.displayName,
      tone,
      displayMode,
      expiresAtMs,
      createdAtMs: Date.now()
    };
    db.announcement = ann;
    logAudit(admin.username, "admin.announce", void 0, `${displayMode}: ${message}`);
    saveDb();
    broadcastAll({ type: "admin:announce", announcement: ann });
    res.json({ ok: true, announcement: ann });
  });
  app.get("/api/economy/config", (_req, res) => {
    res.json({ config: sanitizeEconomyConfig(db.economyConfig) });
  });
  app.post("/api/economy/config", requireAdmin, (req, res) => {
    const admin = req.authUser;
    const nextConfig = sanitizeEconomyConfig({
      ...sanitizeEconomyConfig(db.economyConfig),
      ...req.body && typeof req.body === "object" ? req.body : {}
    });
    db.economyConfig = nextConfig;
    logAudit(
      admin.username,
      "admin.economy_config",
      void 0,
      `EXP\xD7${nextConfig.expMultiplier} Coin\xD7${nextConfig.coinMultiplier} Drop=${nextConfig.dropRatePct}% Disc=${nextConfig.speedUpDiscountPct}% UnlockAll=${nextConfig.unlockAllAreasOverride}`
    );
    saveDb();
    broadcastAll({ type: "economy:config", config: nextConfig });
    res.json({ ok: true, config: nextConfig });
  });
  app.get("/api/admin/users/:userId/inventory", requireAdmin, (req, res) => {
    const userId = sanitizeText(req.params.userId, 80);
    const target = db.users.find((u) => u.id === userId && !u.isNpc);
    if (!target) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E19\u0E35\u0E49" });
      return;
    }
    const fsObj = target.farmState || createInitialSaveState();
    res.json({
      userId: target.id,
      username: target.username,
      coins: Math.max(0, Math.round(fsObj.coins || 0)),
      pendingCoins: Math.max(0, Math.round(target.pendingCoins || 0)),
      diamonds: Math.max(0, Math.round(fsObj.diamonds || 0)),
      lures: Math.max(0, Math.round(fsObj.lures || 0)),
      vouchers: Math.max(0, Math.round(fsObj.vouchers || 0)),
      inventory: fsObj.inventory || {},
      materials: fsObj.materials || {},
      ores: fsObj.ores || {},
      fertilizers: fsObj.fertilizers || {},
      storedDecor: fsObj.storedDecor || {}
    });
  });
  app.post("/api/admin/users/:userId/action", requireAdmin, (req, res) => {
    const admin = req.authUser;
    const userId = sanitizeText(req.params.userId, 80);
    const target = db.users.find((u) => u.id === userId && !u.isNpc);
    if (!target) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E19\u0E35\u0E49" });
      return;
    }
    const action = sanitizeText(req.body?.action, 40);
    let responseExtra = {};
    if (action === "ban") {
      if (target.id === admin.id) {
        res.status(400).json({ error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E41\u0E1A\u0E19\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07\u0E44\u0E14\u0E49" });
        return;
      }
      const durationRaw = typeof req.body?.duration === "string" ? req.body.duration : "permanent";
      const validDuration = durationRaw === "1h" || durationRaw === "24h" || durationRaw === "7d" || durationRaw === "permanent" ? durationRaw : "permanent";
      const explicitExpires = typeof req.body?.banExpiresAt === "number" && Number.isFinite(req.body.banExpiresAt) && req.body.banExpiresAt > Date.now() ? Math.round(req.body.banExpiresAt) : req.body?.banExpiresAt === null ? null : computeBanExpiresAt(validDuration, Date.now());
      target.banned = true;
      target.banReason = sanitizeText(req.body?.reason, 160) || "\u0E25\u0E30\u0E40\u0E21\u0E34\u0E14\u0E01\u0E15\u0E34\u0E01\u0E32\u0E0A\u0E38\u0E21\u0E0A\u0E19";
      target.banExpiresAt = explicitExpires;
      const banInfo = {
        isBanned: true,
        banReason: target.banReason,
        banExpiresAt: target.banExpiresAt
      };
      revokeUserSessions(target.id);
      disconnectUser(target.id, `\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A: ${target.banReason}`, { suspended: true, ban: banInfo });
      logAudit(
        admin.username,
        "user.ban",
        target.username,
        `${target.banReason} (${explicitExpires ? `until ${new Date(explicitExpires).toISOString()}` : "permanent"})`
      );
      responseExtra = { ban: banInfo };
    } else if (action === "unban") {
      target.banned = false;
      target.banReason = void 0;
      target.banExpiresAt = null;
      logAudit(admin.username, "user.unban", target.username, "Account suspension lifted");
      responseExtra = { ban: { isBanned: false, banReason: "", banExpiresAt: null } };
    } else if (action === "mute") {
      const minutes = Math.max(1, Math.min(1440, Math.round(Number(req.body?.minutes) || 10)));
      target.mutedUntilMs = Date.now() + minutes * 6e4;
      notifyUser(target.id, {
        type: "notify:event",
        tone: "warn",
        text: `\u0E04\u0E38\u0E13\u0E16\u0E39\u0E01\u0E1B\u0E34\u0E14\u0E41\u0E0A\u0E17\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E27\u0E25\u0E32 ${minutes} \u0E19\u0E32\u0E17\u0E35`
      });
      logAudit(admin.username, "user.mute", target.username, `${minutes} \u0E19\u0E32\u0E17\u0E35`);
    } else if (action === "unmute") {
      target.mutedUntilMs = 0;
      logAudit(admin.username, "user.unmute", target.username);
    } else if (action === "kick") {
      disconnectUser(target.id, "\u0E16\u0E39\u0E01\u0E40\u0E15\u0E30\u0E2D\u0E2D\u0E01\u0E08\u0E32\u0E01\u0E40\u0E0B\u0E34\u0E23\u0E4C\u0E1F\u0E40\u0E27\u0E2D\u0E23\u0E4C\u0E42\u0E14\u0E22\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25");
      logAudit(admin.username, "user.kick", target.username);
    } else if (action === "role") {
      if (target.id === admin.id) {
        res.status(400).json({ error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E25\u0E14\u0E2A\u0E34\u0E17\u0E18\u0E34\u0E4C\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07\u0E44\u0E14\u0E49" });
        return;
      }
      const nextRole = req.body?.role === "admin" ? "admin" : "player";
      target.role = nextRole;
      if (nextRole !== "admin") {
        for (const [th, s] of adminSessions.entries()) {
          if (s.userId === target.id) adminSessions.delete(th);
        }
      }
      for (const c of liveClients.values()) {
        if (c.userId === target.id) c.role = nextRole;
      }
      logAudit(admin.username, "user.role", target.username, nextRole);
    } else if (action === "grant") {
      if (!target.farmState) target.farmState = createInitialSaveState();
      const coins = Math.max(-1e5, Math.min(1e6, Math.round(Number(req.body?.coins) || 0)));
      const diamonds = Math.max(-1e4, Math.min(1e5, Math.round(Number(req.body?.diamonds) || 0)));
      const level = req.body?.level !== void 0 ? Math.max(1, Math.min(500, Math.round(Number(req.body.level) || target.level))) : null;
      if (coins > 0) {
        target.pendingCoins = (target.pendingCoins || 0) + coins;
      } else if (coins < 0) {
        target.farmState.coins = applyClawbackAmount(target.farmState.coins || 0, Math.abs(coins));
      }
      target.farmState.diamonds = Math.max(0, (target.farmState.diamonds || 0) + diamonds);
      if (level !== null) {
        target.farmState.level = level;
        target.level = level;
      }
      notifyUser(target.id, {
        type: "notify:event",
        tone: coins < 0 || diamonds < 0 ? "warn" : "gold",
        text: `\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A\u0E1B\u0E23\u0E31\u0E1A\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13: ${coins ? `${coins > 0 ? "+" : ""}${coins} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D ` : ""}${diamonds ? `${diamonds > 0 ? "+" : ""}${diamonds} \u0E40\u0E1E\u0E0A\u0E23` : ""}`.trim(),
        pendingCoins: target.pendingCoins || 0,
        grantDiamonds: diamonds,
        grantLevel: level,
        syncState: buildLiveSyncPayload(target)
      });
      logAudit(admin.username, "user.grant", target.username, `coins=${coins}, diamonds=${diamonds}, level=${level ?? "-"}`);
    } else if (action === "revoke") {
      if (!target.farmState) target.farmState = createInitialSaveState();
      const fsObj = target.farmState;
      const details = [];
      const coinsDeduct = clampNonNegativeInt(req.body?.coins);
      const diamondsDeduct = clampNonNegativeInt(req.body?.diamonds);
      const luresDeduct = clampNonNegativeInt(req.body?.lures);
      const vouchersDeduct = clampNonNegativeInt(req.body?.vouchers);
      if (coinsDeduct > 0) {
        const before = Math.max(0, Math.round(fsObj.coins || 0));
        const afterFarm = applyClawbackAmount(before, coinsDeduct);
        const remaining = Math.max(0, coinsDeduct - (before - afterFarm));
        fsObj.coins = afterFarm;
        if (remaining > 0) {
          target.pendingCoins = applyClawbackAmount(target.pendingCoins || 0, remaining);
        }
        details.push(`coins -${before - afterFarm}`);
      }
      if (diamondsDeduct > 0) {
        const before = Math.max(0, Math.round(fsObj.diamonds || 0));
        fsObj.diamonds = applyClawbackAmount(before, diamondsDeduct);
        details.push(`diamonds -${before - fsObj.diamonds}`);
      }
      if (luresDeduct > 0) {
        const before = Math.max(0, Math.round(fsObj.lures || 0));
        fsObj.lures = applyClawbackAmount(before, luresDeduct);
        details.push(`lures -${before - fsObj.lures}`);
      }
      if (vouchersDeduct > 0) {
        const before = Math.max(0, Math.round(fsObj.vouchers || 0));
        fsObj.vouchers = applyClawbackAmount(before, vouchersDeduct);
        details.push(`vouchers -${before - fsObj.vouchers}`);
      }
      const bucket = typeof req.body?.bucket === "string" ? req.body.bucket : "";
      const itemId = sanitizeText(req.body?.itemId, 60);
      const removeAll = Boolean(req.body?.removeAll);
      const itemQty = clampNonNegativeInt(req.body?.qty);
      if (itemId && ["inventory", "materials", "ores", "fertilizers", "storedDecor"].includes(bucket)) {
        const bucketKey = bucket;
        const mapObj = fsObj[bucketKey] ||= {};
        const before = clampNonNegativeInt(mapObj[itemId]);
        const nextQty = removeAll ? 0 : applyClawbackAmount(before, itemQty || 1);
        if (nextQty <= 0) {
          delete mapObj[itemId];
        } else {
          mapObj[itemId] = nextQty;
        }
        details.push(`${bucketKey}.${itemId} ${before}->${nextQty}`);
      }
      if (details.length === 0) {
        res.status(400).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E23\u0E30\u0E1A\u0E38\u0E2A\u0E01\u0E38\u0E25\u0E40\u0E07\u0E34\u0E19\u0E2B\u0E23\u0E37\u0E2D\u0E44\u0E2D\u0E40\u0E17\u0E21\u0E17\u0E35\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E01\u0E32\u0E23\u0E14\u0E36\u0E07\u0E04\u0E37\u0E19" });
        return;
      }
      const syncPayload = buildLiveSyncPayload(target);
      notifyUser(target.id, {
        type: "notify:event",
        tone: "warn",
        text: `\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A\u0E1B\u0E23\u0E31\u0E1A\u0E1B\u0E23\u0E38\u0E07\u0E22\u0E2D\u0E14\u0E44\u0E2D\u0E40\u0E17\u0E21/\u0E2A\u0E01\u0E38\u0E25\u0E40\u0E07\u0E34\u0E19\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13 (${details.join(", ")})`,
        pendingCoins: target.pendingCoins || 0,
        syncState: syncPayload
      });
      logAudit(admin.username, "user.revoke", target.username, details.join(", "));
      responseExtra = {
        revoked: details,
        inventorySnapshot: {
          coins: Math.max(0, Math.round(fsObj.coins || 0)),
          pendingCoins: Math.max(0, Math.round(target.pendingCoins || 0)),
          diamonds: Math.max(0, Math.round(fsObj.diamonds || 0)),
          lures: Math.max(0, Math.round(fsObj.lures || 0)),
          vouchers: Math.max(0, Math.round(fsObj.vouchers || 0)),
          inventory: fsObj.inventory || {},
          materials: fsObj.materials || {},
          ores: fsObj.ores || {},
          fertilizers: fsObj.fertilizers || {},
          storedDecor: fsObj.storedDecor || {}
        }
      };
    } else if (action === "reset_pin") {
      const newPin = typeof req.body?.newPin === "string" ? req.body.newPin.trim() : "";
      if (!isValidPin(newPin)) {
        res.status(400).json({ error: "PIN \u0E43\u0E2B\u0E21\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E15\u0E31\u0E27\u0E40\u0E25\u0E02 6 \u0E2B\u0E25\u0E31\u0E01\u0E40\u0E17\u0E48\u0E32\u0E19\u0E31\u0E49\u0E19" });
        return;
      }
      target.passwordHash = hashSecret(newPin);
      revokeUserSessions(target.id);
      disconnectUser(target.id, "\u0E23\u0E2B\u0E31\u0E2A PIN \u0E16\u0E39\u0E01\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15\u0E42\u0E14\u0E22\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25 \u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A\u0E43\u0E2B\u0E21\u0E48");
      logAudit(admin.username, "user.reset_pin", target.username, "\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15 PIN 6 \u0E2B\u0E25\u0E31\u0E01");
    } else if (action === "edit_account") {
      if (!target.farmState) {
        target.farmState = createInitialSaveState();
      }
      const fsObj = target.farmState;
      const clampInt = (v, min, max) => {
        const n = Number(v);
        if (!Number.isFinite(n)) return void 0;
        return Math.max(min, Math.min(max, Math.round(n)));
      };
      const nextLv = clampInt(req.body?.level, 1, 500);
      const nextExp = clampInt(req.body?.exp, 0, 1e8);
      const nextCoins = clampInt(req.body?.coins, 0, 1e9);
      const nextDiamonds = clampInt(req.body?.diamonds, 0, 1e7);
      const nextBarn = clampInt(req.body?.barnCapacity, 25, 1e4);
      const nextSilo = clampInt(req.body?.siloCapacity, 25, 1e4);
      if (nextLv !== void 0) {
        fsObj.level = nextLv;
        target.level = nextLv;
      }
      if (nextExp !== void 0) fsObj.exp = nextExp;
      if (nextCoins !== void 0) fsObj.coins = nextCoins;
      if (nextDiamonds !== void 0) fsObj.diamonds = nextDiamonds;
      if (nextBarn !== void 0) fsObj.barnCapacity = nextBarn;
      if (nextSilo !== void 0) fsObj.siloCapacity = nextSilo;
      notifyUser(target.id, {
        type: "notify:event",
        tone: "gold",
        text: "\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A\u0E2D\u0E31\u0E1B\u0E40\u0E14\u0E15\u0E02\u0E49\u0E2D\u0E21\u0E39\u0E25\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13\u0E41\u0E25\u0E49\u0E27",
        syncState: buildLiveSyncPayload(target)
      });
      logAudit(
        admin.username,
        "user.edit_account",
        target.username,
        `LV=${fsObj.level} EXP=${fsObj.exp} C=${fsObj.coins} D=${fsObj.diamonds} B=${fsObj.barnCapacity} S=${fsObj.siloCapacity}`
      );
    } else if (action === "wipe_farm") {
      target.farmState = createInitialSaveState();
      target.level = 1;
      target.pendingCoins = 0;
      notifyUser(target.id, {
        type: "notify:event",
        tone: "warn",
        text: "\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13\u0E16\u0E39\u0E01\u0E23\u0E35\u0E40\u0E0B\u0E47\u0E15\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E25\u0E40\u0E27\u0E25 1 \u0E42\u0E14\u0E22\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A",
        fullState: target.farmState
      });
      logAudit(admin.username, "user.wipe_farm", target.username, "Reset farm to Level 1");
    } else {
      res.status(400).json({ error: "\u0E44\u0E21\u0E48\u0E23\u0E2D\u0E07\u0E23\u0E31\u0E1A\u0E04\u0E33\u0E2A\u0E31\u0E48\u0E07\u0E19\u0E35\u0E49" });
      return;
    }
    target.updatedAtMs = Date.now();
    saveDb();
    res.json({ ok: true, ...responseExtra });
  });
  app.delete("/api/admin/chat/:msgId", requireAdmin, (req, res) => {
    const admin = req.authUser;
    const msgId = sanitizeText(req.params.msgId, 80);
    const idx = db.chat.findIndex((m) => m.id === msgId);
    if (idx === -1) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E19\u0E35\u0E49" });
      return;
    }
    const removed = db.chat.splice(idx, 1)[0];
    logAudit(admin.username, "chat.delete", removed.username, removed.text.slice(0, 60));
    saveDb();
    broadcastAll({ type: "chat:deleted", msgId });
    res.json({ ok: true });
  });
  app.delete("/api/admin/market/:listingId", requireAdmin, (req, res) => {
    const admin = req.authUser;
    const listingId = sanitizeText(req.params.listingId, 80);
    const idx = db.market.findIndex((m) => m.id === listingId);
    if (idx === -1) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E23\u0E32\u0E22\u0E01\u0E32\u0E23\u0E15\u0E25\u0E32\u0E14\u0E19\u0E35\u0E49" });
      return;
    }
    const removed = db.market.splice(idx, 1)[0];
    logAudit(admin.username, "market.delete", removed.sellerUsername, `${removed.productId} x${removed.qty}`);
    saveDb();
    broadcastAll({ type: "market:updated", market: getActiveMarketListings().slice(0, 50) });
    res.json({ ok: true });
  });
  app.post("/api/admin/passcode", requireAdmin, (req, res) => {
    const admin = req.authUser;
    if (getEnvAdminPasscode().length > 0) {
      res.status(400).json({ error: "\u0E23\u0E2B\u0E31\u0E2A Admin \u0E16\u0E39\u0E01\u0E04\u0E27\u0E1A\u0E04\u0E38\u0E21\u0E1C\u0E48\u0E32\u0E19 ADMIN_PASSCODE \u0E43\u0E19 Environment" });
      return;
    }
    const nextPasscode = typeof req.body?.newPasscode === "string" ? req.body.newPasscode.trim() : "";
    if (nextPasscode.length < 6 || nextPasscode.length > 64) {
      res.status(400).json({ error: "\u0E23\u0E2B\u0E31\u0E2A\u0E1C\u0E48\u0E32\u0E19 Admin \u0E43\u0E2B\u0E21\u0E48\u0E15\u0E49\u0E2D\u0E07\u0E21\u0E35\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E19\u0E49\u0E2D\u0E22 6 \u0E15\u0E31\u0E27\u0E2D\u0E31\u0E01\u0E29\u0E23" });
      return;
    }
    db.adminConfig.passcodeHash = hashSecret(nextPasscode);
    logAudit(admin.username, "admin.passcode_rotated");
    saveDb();
    res.json({ ok: true });
  });
  function sanitizeMailboxReward(raw) {
    if (!raw || typeof raw !== "object") return null;
    const r = raw;
    const out = {};
    let hasAnything = false;
    const coins = Math.max(0, Math.min(1e8, Math.round(Number(r.coins) || 0)));
    if (coins > 0) {
      out.coins = coins;
      hasAnything = true;
    }
    const diamonds = Math.max(0, Math.min(1e5, Math.round(Number(r.diamonds) || 0)));
    if (diamonds > 0) {
      out.diamonds = diamonds;
      hasAnything = true;
    }
    const exp = Math.max(0, Math.min(1e7, Math.round(Number(r.exp) || 0)));
    if (exp > 0) {
      out.exp = exp;
      hasAnything = true;
    }
    if (r.level !== void 0 && r.level !== null && r.level !== "") {
      const level = Math.max(1, Math.min(500, Math.round(Number(r.level) || 0)));
      if (level >= 1) {
        out.level = level;
        hasAnything = true;
      }
    }
    const lures = Math.max(0, Math.min(9999, Math.round(Number(r.lures) || 0)));
    if (lures > 0) {
      out.lures = lures;
      hasAnything = true;
    }
    if (r.products && typeof r.products === "object") {
      const cleanProducts = {};
      for (const [k, v] of Object.entries(r.products)) {
        if (!(k in PRODUCTS)) continue;
        const qty = Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));
        if (qty > 0) {
          cleanProducts[k] = qty;
          hasAnything = true;
        }
      }
      if (Object.keys(cleanProducts).length > 0) out.products = cleanProducts;
    }
    if (r.materials && typeof r.materials === "object") {
      const cleanMaterials = {};
      for (const [k, v] of Object.entries(r.materials)) {
        if (!(k in MATERIALS)) continue;
        const qty = Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));
        if (qty > 0) {
          cleanMaterials[k] = qty;
          hasAnything = true;
        }
      }
      if (Object.keys(cleanMaterials).length > 0) out.materials = cleanMaterials;
    }
    if (r.ores && typeof r.ores === "object") {
      const cleanOres = {};
      for (const [k, v] of Object.entries(r.ores)) {
        if (!ALLOWED_ORES.has(k)) continue;
        const qty = Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));
        if (qty > 0) {
          cleanOres[k] = qty;
          hasAnything = true;
        }
      }
      if (Object.keys(cleanOres).length > 0) out.ores = cleanOres;
    }
    if (r.placeables && typeof r.placeables === "object") {
      const cleanPlaceables = {};
      for (const [k, v] of Object.entries(r.placeables)) {
        if (!(k in PLACEABLES)) continue;
        const qty = Math.max(0, Math.min(999, Math.round(Number(v) || 0)));
        if (qty > 0) {
          cleanPlaceables[k] = qty;
          hasAnything = true;
        }
      }
      if (Object.keys(cleanPlaceables).length > 0) out.placeables = cleanPlaceables;
    }
    return hasAnything ? out : null;
  }
  function appendMailboxMessage(user, msg) {
    if (!Array.isArray(user.mailbox)) user.mailbox = [];
    user.mailbox.unshift(msg);
    if (user.mailbox.length > MAX_MAILBOX_MESSAGES) {
      while (user.mailbox.length > MAX_MAILBOX_MESSAGES) {
        const claimedIdx = [...user.mailbox].reverse().findIndex((m) => m.claimedAtMs !== null);
        if (claimedIdx !== -1) {
          user.mailbox.splice(user.mailbox.length - 1 - claimedIdx, 1);
        } else {
          user.mailbox.pop();
        }
      }
    }
  }
  app.post("/api/admin/gift", requireAdmin, (req, res) => {
    const admin = req.authUser;
    const targetUserId = sanitizeText(req.body?.targetUserId, 80);
    const title = sanitizeText(req.body?.title, 80) || "\u0E02\u0E2D\u0E07\u0E02\u0E27\u0E31\u0E0D\u0E08\u0E32\u0E01\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A";
    const body = sanitizeText(req.body?.body, 280) || "\u0E02\u0E2D\u0E1A\u0E04\u0E38\u0E13\u0E17\u0E35\u0E48\u0E23\u0E48\u0E27\u0E21\u0E2A\u0E19\u0E38\u0E01\u0E43\u0E19 Sunnyvale Farm 3D!";
    const rewards = sanitizeMailboxReward(req.body?.rewards);
    if (!rewards) {
      res.status(400).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E25\u0E37\u0E2D\u0E01\u0E23\u0E32\u0E07\u0E27\u0E31\u0E25\u0E2B\u0E23\u0E37\u0E2D\u0E44\u0E2D\u0E40\u0E17\u0E21\u0E2D\u0E22\u0E48\u0E32\u0E07\u0E19\u0E49\u0E2D\u0E22 1 \u0E2D\u0E22\u0E48\u0E32\u0E07" });
      return;
    }
    const targets = targetUserId === "all" ? db.users.filter((u) => !u.isNpc) : db.users.filter((u) => !u.isNpc && u.id === targetUserId);
    if (targets.length === 0) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E40\u0E1B\u0E49\u0E32\u0E2B\u0E21\u0E32\u0E22" });
      return;
    }
    const rawClientId = typeof req.body?.clientId === "string" ? req.body.clientId.trim() : "";
    const sharedMsgId = /^[a-zA-Z0-9_-]{4,80}$/.test(rawClientId) ? rawClientId : null;
    const now = Date.now();
    for (const u of targets) {
      const msgId = sharedMsgId || `mail_${crypto.randomUUID()}`;
      if (Array.isArray(u.mailbox) && u.mailbox.some((m) => m.id === msgId)) {
        continue;
      }
      const msg = {
        id: msgId,
        fromName: admin.displayName || "Admin",
        title,
        body,
        rewards,
        createdAtMs: now,
        claimedAtMs: null
      };
      appendMailboxMessage(u, msg);
      u.updatedAtMs = now;
      notifyUser(u.id, {
        type: "notify:event",
        tone: "gold",
        text: `\u0E04\u0E38\u0E13\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E1E\u0E31\u0E2A\u0E14\u0E38\u0E43\u0E2B\u0E21\u0E48\u0E43\u0E19\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21: ${title}`,
        refreshMailbox: true,
        unreadMailboxCount: getUnreadMailboxCount(u)
      });
    }
    const summary = [
      rewards.coins ? `${rewards.coins} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D` : "",
      rewards.diamonds ? `${rewards.diamonds} \u0E40\u0E1E\u0E0A\u0E23` : "",
      rewards.exp ? `${rewards.exp} EXP` : "",
      rewards.level ? `LV.${rewards.level}` : "",
      rewards.lures ? `\u0E40\u0E2B\u0E22\u0E37\u0E48\u0E2D\u0E15\u0E01\u0E1B\u0E25\u0E32 ${rewards.lures}` : "",
      rewards.products ? `\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32 ${Object.keys(rewards.products).length} \u0E0A\u0E19\u0E34\u0E14` : "",
      rewards.materials ? `\u0E27\u0E31\u0E2A\u0E14\u0E38 ${Object.keys(rewards.materials).length} \u0E0A\u0E19\u0E34\u0E14` : "",
      rewards.ores ? `\u0E41\u0E23\u0E48 ${Object.keys(rewards.ores).length} \u0E0A\u0E19\u0E34\u0E14` : "",
      rewards.placeables ? `\u0E02\u0E2D\u0E07\u0E15\u0E01\u0E41\u0E15\u0E48\u0E07/\u0E2A\u0E34\u0E48\u0E07\u0E1B\u0E25\u0E39\u0E01\u0E2A\u0E23\u0E49\u0E32\u0E07 ${Object.keys(rewards.placeables).length} \u0E0A\u0E19\u0E34\u0E14` : ""
    ].filter(Boolean).join(", ");
    logAudit(
      admin.username,
      targetUserId === "all" ? "admin.gift_all" : "admin.gift",
      targetUserId === "all" ? `all(${targets.length})` : targets[0].username,
      `${title} [${summary}]`
    );
    saveDb();
    res.json({ ok: true, sentCount: targets.length, summary });
  });
  function mergeRewards(base, add) {
    const out = {
      coins: (base.coins || 0) + (add.coins || 0),
      diamonds: (base.diamonds || 0) + (add.diamonds || 0),
      exp: (base.exp || 0) + (add.exp || 0),
      level: Math.max(base.level || 0, add.level || 0) || void 0,
      lures: (base.lures || 0) + (add.lures || 0),
      products: { ...base.products || {} },
      materials: { ...base.materials || {} },
      ores: { ...base.ores || {} },
      placeables: { ...base.placeables || {} }
    };
    if (add.products) {
      for (const [k, v] of Object.entries(add.products)) {
        const pid = k;
        out.products[pid] = (out.products[pid] || 0) + (v || 0);
      }
    }
    if (add.materials) {
      for (const [k, v] of Object.entries(add.materials)) {
        const mid = k;
        out.materials[mid] = (out.materials[mid] || 0) + (v || 0);
      }
    }
    if (add.ores) {
      for (const [k, v] of Object.entries(add.ores)) {
        const oid = k;
        out.ores[oid] = (out.ores[oid] || 0) + (v || 0);
      }
    }
    if (add.placeables) {
      for (const [k, v] of Object.entries(add.placeables)) {
        const pk = k;
        out.placeables[pk] = (out.placeables[pk] || 0) + (v || 0);
      }
    }
    if (Object.keys(out.products).length === 0) delete out.products;
    if (Object.keys(out.materials).length === 0) delete out.materials;
    if (Object.keys(out.ores).length === 0) delete out.ores;
    if (Object.keys(out.placeables).length === 0) delete out.placeables;
    if (!out.coins) delete out.coins;
    if (!out.diamonds) delete out.diamonds;
    if (!out.exp) delete out.exp;
    if (!out.lures) delete out.lures;
    return out;
  }
  app.get("/api/mailbox", requireAuth, (req, res) => {
    const me = req.authUser;
    const messages = Array.isArray(me.mailbox) ? me.mailbox : [];
    res.json({
      messages,
      unreadCount: getUnreadMailboxCount(me)
    });
  });
  app.post("/api/mailbox/:msgId/claim", requireAuth, (req, res) => {
    const me = req.authUser;
    const msgId = sanitizeText(req.params.msgId, 80);
    if (!Array.isArray(me.mailbox)) me.mailbox = [];
    const msg = me.mailbox.find((m) => m.id === msgId);
    if (!msg) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E19\u0E35\u0E49" });
      return;
    }
    if (msg.claimedAtMs !== null) {
      res.status(409).json({ error: "\u0E04\u0E38\u0E13\u0E44\u0E14\u0E49\u0E23\u0E31\u0E1A\u0E02\u0E2D\u0E07\u0E02\u0E27\u0E31\u0E0D\u0E08\u0E32\u0E01\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E19\u0E35\u0E49\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27" });
      return;
    }
    msg.claimedAtMs = Date.now();
    me.updatedAtMs = Date.now();
    saveDb();
    res.json({
      ok: true,
      rewards: msg.rewards,
      messages: me.mailbox,
      unreadCount: getUnreadMailboxCount(me)
    });
  });
  app.post("/api/mailbox/claim-all", requireAuth, (req, res) => {
    const me = req.authUser;
    if (!Array.isArray(me.mailbox)) me.mailbox = [];
    const unclaimed = me.mailbox.filter((m) => m.claimedAtMs === null);
    if (unclaimed.length === 0) {
      res.status(409).json({ error: "\u0E44\u0E21\u0E48\u0E21\u0E35\u0E02\u0E2D\u0E07\u0E02\u0E27\u0E31\u0E0D\u0E04\u0E49\u0E32\u0E07\u0E23\u0E31\u0E1A\u0E43\u0E19\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21" });
      return;
    }
    const now = Date.now();
    let merged = {};
    for (const m of unclaimed) {
      m.claimedAtMs = now;
      merged = mergeRewards(merged, m.rewards);
    }
    me.updatedAtMs = now;
    saveDb();
    res.json({
      ok: true,
      rewards: merged,
      claimedCount: unclaimed.length,
      messages: me.mailbox,
      unreadCount: 0
    });
  });
  app.delete("/api/mailbox/:msgId", requireAuth, (req, res) => {
    const me = req.authUser;
    const msgId = sanitizeText(req.params.msgId, 80);
    if (!Array.isArray(me.mailbox)) me.mailbox = [];
    const idx = me.mailbox.findIndex((m) => m.id === msgId);
    if (idx === -1) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E19\u0E35\u0E49" });
      return;
    }
    if (me.mailbox[idx].claimedAtMs === null) {
      res.status(400).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E01\u0E14\u0E23\u0E31\u0E1A\u0E02\u0E2D\u0E07\u0E02\u0E27\u0E31\u0E0D\u0E01\u0E48\u0E2D\u0E19\u0E25\u0E1A\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21" });
      return;
    }
    me.mailbox.splice(idx, 1);
    me.updatedAtMs = Date.now();
    saveDb();
    res.json({
      ok: true,
      messages: me.mailbox,
      unreadCount: getUnreadMailboxCount(me)
    });
  });
  app.get("/api/friends", requireAuth, (req, res) => {
    const me = req.authUser;
    if (ensureLungMommaemFriend(me)) saveDb();
    const byId = new Map(db.users.map((u) => [u.id, u]));
    const friends = me.friends.map((id) => byId.get(id)).filter((u) => !!u).sort((a, b) => a.id === NPC_LUNG_ID ? -1 : b.id === NPC_LUNG_ID ? 1 : 0).map(toFriendEntry);
    const blocked = me.blocked.map((id) => byId.get(id)).filter((u) => !!u).map(toFriendEntry);
    const incoming = db.requests.filter((r) => r.toUserId === me.id).map((r) => {
      const from = byId.get(r.fromUserId);
      if (!from) return null;
      return {
        id: r.id,
        fromUserId: from.id,
        fromName: from.displayName,
        fromFarmName: from.farmName,
        fromCode: from.friendCode,
        fromLevel: from.level,
        toUserId: me.id,
        toName: me.displayName,
        toFarmName: me.farmName,
        toCode: me.friendCode,
        createdAtMs: r.createdAtMs
      };
    }).filter((x) => !!x);
    const outgoing = db.requests.filter((r) => r.fromUserId === me.id).map((r) => {
      const to = byId.get(r.toUserId);
      if (!to) return null;
      return {
        id: r.id,
        fromUserId: me.id,
        fromName: me.displayName,
        fromFarmName: me.farmName,
        fromCode: me.friendCode,
        fromLevel: me.level,
        toUserId: to.id,
        toName: to.displayName,
        toFarmName: to.farmName,
        toCode: to.friendCode,
        createdAtMs: r.createdAtMs
      };
    }).filter((x) => !!x);
    res.json({
      friends,
      incoming,
      outgoing,
      blocked,
      maxFriends: MAX_FRIENDS,
      maxOutgoingPending: MAX_OUTGOING_PENDING
    });
  });
  app.get("/api/friends/search", requireAuth, (req, res) => {
    const me = req.authUser;
    const q = sanitizeText(req.query.q, 40).toLowerCase();
    const results = db.users.filter((u) => {
      if (u.id === me.id || u.banned) return false;
      if (me.blocked.includes(u.id) || u.blocked.includes(me.id)) return false;
      if (!q) return true;
      return u.username.toLowerCase().includes(q) || u.displayName.toLowerCase().includes(q) || u.farmName.toLowerCase().includes(q) || u.friendCode.toLowerCase().includes(q);
    }).slice(0, 20).map(toFriendEntry);
    res.json({ results });
  });
  app.post("/api/friends/request", requireAuth, (req, res) => {
    const me = req.authUser;
    const targetUserId = sanitizeText(req.body?.targetUserId, 80);
    const friendCode = sanitizeText(req.body?.friendCode, 16).toUpperCase();
    const target = db.users.find(
      (u) => targetUserId ? u.id === targetUserId : u.friendCode === friendCode
    );
    if (!target || target.banned) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E2B\u0E23\u0E37\u0E2D\u0E23\u0E2B\u0E31\u0E2A\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E19\u0E35\u0E49" });
      return;
    }
    if (target.id === me.id) {
      res.status(400).json({ error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E40\u0E1E\u0E34\u0E48\u0E21\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E44\u0E14\u0E49" });
      return;
    }
    if (me.blocked.includes(target.id) || target.blocked.includes(me.id)) {
      res.status(403).json({ error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E2A\u0E48\u0E07\u0E04\u0E33\u0E02\u0E2D\u0E44\u0E1B\u0E22\u0E31\u0E07\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E19\u0E35\u0E49\u0E44\u0E14\u0E49" });
      return;
    }
    if (me.friends.includes(target.id)) {
      res.status(409).json({ error: "\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E01\u0E31\u0E19\u0E2D\u0E22\u0E39\u0E48\u0E41\u0E25\u0E49\u0E27" });
      return;
    }
    if (me.friends.length >= MAX_FRIENDS) {
      res.status(400).json({ error: `\u0E23\u0E32\u0E22\u0E0A\u0E37\u0E48\u0E2D\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13\u0E40\u0E15\u0E47\u0E21\u0E41\u0E25\u0E49\u0E27 (\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 ${MAX_FRIENDS} \u0E04\u0E19)` });
      return;
    }
    if (!target.isNpc && target.friends.length >= MAX_FRIENDS) {
      res.status(400).json({ error: "\u0E23\u0E32\u0E22\u0E0A\u0E37\u0E48\u0E2D\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E02\u0E2D\u0E07\u0E2D\u0E35\u0E01\u0E1D\u0E48\u0E32\u0E22\u0E40\u0E15\u0E47\u0E21\u0E41\u0E25\u0E49\u0E27" });
      return;
    }
    if (target.isNpc) {
      me.friends.push(target.id);
      saveDb();
      res.json({ ok: true, autoAccepted: true });
      return;
    }
    const outgoingCount = db.requests.filter((r) => r.fromUserId === me.id).length;
    if (outgoingCount >= MAX_OUTGOING_PENDING) {
      res.status(400).json({ error: `\u0E04\u0E33\u0E02\u0E2D\u0E04\u0E49\u0E32\u0E07\u0E2A\u0E48\u0E07\u0E44\u0E14\u0E49\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 ${MAX_OUTGOING_PENDING} \u0E23\u0E32\u0E22\u0E01\u0E32\u0E23` });
      return;
    }
    const incomingCount = db.requests.filter((r) => r.toUserId === target.id).length;
    if (incomingCount >= MAX_INCOMING_PENDING) {
      res.status(400).json({ error: "\u0E01\u0E25\u0E48\u0E2D\u0E07\u0E04\u0E33\u0E02\u0E2D\u0E02\u0E2D\u0E07\u0E2D\u0E35\u0E01\u0E1D\u0E48\u0E32\u0E22\u0E40\u0E15\u0E47\u0E21\u0E0A\u0E31\u0E48\u0E27\u0E04\u0E23\u0E32\u0E27" });
      return;
    }
    if (db.requests.some((r) => r.fromUserId === me.id && r.toUserId === target.id)) {
      res.status(409).json({ error: "\u0E2A\u0E48\u0E07\u0E04\u0E33\u0E02\u0E2D\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27" });
      return;
    }
    const revIdx = db.requests.findIndex((r) => r.fromUserId === target.id && r.toUserId === me.id);
    if (revIdx !== -1) {
      db.requests.splice(revIdx, 1);
      me.friends.push(target.id);
      target.friends.push(me.id);
      saveDb();
      notifyUser(target.id, { type: "notify:event", tone: "gold", text: `${me.displayName} \u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E01\u0E31\u0E1A\u0E04\u0E38\u0E13\u0E41\u0E25\u0E49\u0E27!` });
      res.json({ ok: true, autoAccepted: true });
      return;
    }
    db.requests.push({
      id: `fr_${crypto.randomUUID()}`,
      fromUserId: me.id,
      toUserId: target.id,
      createdAtMs: Date.now()
    });
    saveDb();
    notifyUser(target.id, {
      type: "notify:event",
      tone: "ok",
      text: `${me.displayName} \u0E2A\u0E48\u0E07\u0E04\u0E33\u0E02\u0E2D\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E16\u0E36\u0E07\u0E04\u0E38\u0E13`,
      refreshFriends: true
    });
    res.json({ ok: true });
  });
  app.post("/api/friends/respond", requireAuth, (req, res) => {
    const me = req.authUser;
    const requestId = sanitizeText(req.body?.requestId, 80);
    const action = req.body?.action;
    if (action !== "accept" && action !== "decline") {
      res.status(400).json({ error: "\u0E04\u0E33\u0E2A\u0E31\u0E48\u0E07\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07 (\u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19 accept \u0E2B\u0E23\u0E37\u0E2D decline)" });
      return;
    }
    const idx = db.requests.findIndex((r) => r.id === requestId && r.toUserId === me.id);
    if (idx === -1) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E04\u0E33\u0E02\u0E2D\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E19\u0E35\u0E49" });
      return;
    }
    const reqObj = db.requests[idx];
    if (action === "decline") {
      db.requests.splice(idx, 1);
      saveDb();
      res.json({ ok: true });
      return;
    }
    const sender = db.users.find((u) => u.id === reqObj.fromUserId);
    if (!sender) {
      db.requests.splice(idx, 1);
      saveDb();
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E1C\u0E39\u0E49\u0E2A\u0E48\u0E07\u0E04\u0E33\u0E02\u0E2D" });
      return;
    }
    if (me.friends.length >= MAX_FRIENDS || sender.friends.length >= MAX_FRIENDS) {
      res.status(400).json({ error: `\u0E23\u0E32\u0E22\u0E0A\u0E37\u0E48\u0E2D\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E40\u0E15\u0E47\u0E21 (\u0E2A\u0E39\u0E07\u0E2A\u0E38\u0E14 ${MAX_FRIENDS} \u0E04\u0E19)` });
      return;
    }
    db.requests.splice(idx, 1);
    if (!me.friends.includes(sender.id)) me.friends.push(sender.id);
    if (!sender.friends.includes(me.id)) sender.friends.push(me.id);
    saveDb();
    notifyUser(sender.id, { type: "notify:event", tone: "gold", text: `${me.displayName} \u0E22\u0E2D\u0E21\u0E23\u0E31\u0E1A\u0E04\u0E33\u0E02\u0E2D\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13\u0E41\u0E25\u0E49\u0E27!` });
    res.json({ ok: true });
  });
  app.delete("/api/friends/:friendId", requireAuth, (req, res) => {
    const me = req.authUser;
    const friendId = sanitizeText(req.params.friendId, 80);
    if (friendId === NPC_LUNG_ID) {
      res.status(400).json({ error: "\u0E25\u0E38\u0E07\u0E21\u0E2D\u0E21\u0E41\u0E21\u0E21\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E1A\u0E49\u0E32\u0E19\u0E1B\u0E23\u0E30\u0E08\u0E33\u0E2B\u0E21\u0E39\u0E48\u0E1A\u0E49\u0E32\u0E19 \u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E25\u0E1A\u0E44\u0E14\u0E49" });
      return;
    }
    me.friends = me.friends.filter((id) => id !== friendId);
    const other = db.users.find((u) => u.id === friendId);
    if (other && !other.isNpc) {
      other.friends = other.friends.filter((id) => id !== me.id);
    }
    saveDb();
    res.json({ ok: true });
  });
  app.post("/api/friends/block", requireAuth, (req, res) => {
    const me = req.authUser;
    const targetId = sanitizeText(req.body?.targetId, 80);
    if (!targetId || targetId === me.id) {
      res.status(400).json({ error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E1A\u0E25\u0E47\u0E2D\u0E01\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E19\u0E35\u0E49\u0E44\u0E14\u0E49" });
      return;
    }
    if (targetId === NPC_LUNG_ID) {
      res.status(400).json({ error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E1A\u0E25\u0E47\u0E2D\u0E01\u0E25\u0E38\u0E07\u0E21\u0E2D\u0E21\u0E41\u0E21\u0E21\u0E44\u0E14\u0E49" });
      return;
    }
    const target = db.users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E19\u0E35\u0E49" });
      return;
    }
    if (!me.blocked.includes(targetId)) me.blocked.push(targetId);
    me.friends = me.friends.filter((id) => id !== targetId);
    if (!target.isNpc) target.friends = target.friends.filter((id) => id !== me.id);
    db.requests = db.requests.filter(
      (r) => !(r.fromUserId === me.id && r.toUserId === targetId) && !(r.fromUserId === targetId && r.toUserId === me.id)
    );
    saveDb();
    res.json({ ok: true });
  });
  app.delete("/api/friends/block/:targetId", requireAuth, (req, res) => {
    const me = req.authUser;
    const targetId = sanitizeText(req.params.targetId, 80);
    me.blocked = me.blocked.filter((id) => id !== targetId);
    saveDb();
    res.json({ ok: true });
  });
  app.get("/api/friends/:friendId/snapshot", requireAuth, (req, res) => {
    const me = req.authUser;
    const friendId = sanitizeText(req.params.friendId, 80);
    const friend = db.users.find((u) => u.id === friendId);
    if (!friend || friend.banned) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E02\u0E2D\u0E07\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E19\u0E35\u0E49" });
      return;
    }
    const isOnline = Array.from(liveClients.values()).some((c) => c.userId === friendId);
    if (!me.friends.includes(friendId) && !friend.isNpc && !isOnline) {
      res.status(403).json({ error: "\u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E01\u0E31\u0E19\u0E01\u0E48\u0E2D\u0E19\u0E2B\u0E23\u0E37\u0E2D\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E15\u0E49\u0E2D\u0E07\u0E2D\u0E2D\u0E19\u0E44\u0E25\u0E19\u0E4C\u0E08\u0E36\u0E07\u0E08\u0E30\u0E40\u0E22\u0E35\u0E48\u0E22\u0E21\u0E0A\u0E21\u0E44\u0E14\u0E49" });
      return;
    }
    if (friend.blocked.includes(me.id) || me.blocked.includes(friend.id)) {
      res.status(403).json({ error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E40\u0E22\u0E35\u0E48\u0E22\u0E21\u0E0A\u0E21\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E19\u0E35\u0E49\u0E44\u0E14\u0E49" });
      return;
    }
    const clock = computeWorldClock(Date.now());
    const bucket = getCurrentStandBucket(clock.serverNowMs);
    if (friend.isNpc) {
      if (friend.id === NPC_LUNG_ID) {
        if (!friend.npcStand || friend.npcStandBucket !== bucket) {
          friend.npcStand = buildNpcStand("lung", bucket);
          friend.npcStandBucket = bucket;
          saveDb();
        }
      } else if (!friend.npcStand || friend.npcStandDayKey !== clock.dayKey) {
        friend.npcStand = buildNpcStand(friend.id === "npc_neighbor_sunny" ? "sunny" : "sakura");
        friend.npcStandDayKey = clock.dayKey;
        saveDb();
      }
    }
    const likedToday = !!friend.likedByDay?.[clock.dayKey]?.includes(me.id);
    const wateredToday = !!friend.wateredByDay?.[clock.dayKey]?.includes(me.id);
    const roadside = friend.isNpc ? friend.npcStand || [] : (friend.farmState?.roadside || []).filter((s) => s.productId && !s.sold);
    res.json({
      snapshot: {
        userId: friend.id,
        displayName: friend.displayName,
        farmName: friend.farmName,
        friendCode: friend.friendCode,
        level: friend.level,
        unlockedZones: friend.farmState?.unlockedZones || ["starter"],
        items: friend.farmState?.items || createInitialItems(100),
        updatedAtMs: friend.updatedAtMs,
        likesCount: friend.likesCount || 0,
        watersCount: friend.watersCount || 0,
        likedToday,
        wateredToday,
        roadside,
        guestbook: (friend.guestbook || []).slice(-30).reverse()
      }
    });
  });
  app.post("/api/friends/:friendId/interact", requireAuth, (req, res) => {
    const me = req.authUser;
    const friendId = sanitizeText(req.params.friendId, 80);
    const action = req.body?.action;
    if (action !== "like" && action !== "water") {
      res.status(400).json({ error: "\u0E04\u0E33\u0E2A\u0E31\u0E48\u0E07\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07" });
      return;
    }
    const friend = db.users.find((u) => u.id === friendId);
    if (!friend || friend.id === me.id || friend.banned) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E02\u0E2D\u0E07\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E19\u0E35\u0E49" });
      return;
    }
    const isOnline = Array.from(liveClients.values()).some((c) => c.userId === friendId);
    if (!me.friends.includes(friendId) && !friend.isNpc && !isOnline) {
      res.status(403).json({ error: "\u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E01\u0E31\u0E19\u0E01\u0E48\u0E2D\u0E19\u0E08\u0E36\u0E07\u0E08\u0E30\u0E0A\u0E48\u0E27\u0E22\u0E40\u0E2B\u0E25\u0E37\u0E2D\u0E44\u0E14\u0E49" });
      return;
    }
    if (friend.blocked.includes(me.id) || me.blocked.includes(friend.id)) {
      res.status(403).json({ error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E42\u0E15\u0E49\u0E15\u0E2D\u0E1A\u0E01\u0E31\u0E1A\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E19\u0E35\u0E49\u0E44\u0E14\u0E49" });
      return;
    }
    const clock = computeWorldClock(Date.now());
    if (action === "like") {
      if (!friend.likedByDay) friend.likedByDay = {};
      const list2 = friend.likedByDay[clock.dayKey] || [];
      if (list2.includes(me.id)) {
        res.status(409).json({ error: "\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49\u0E04\u0E38\u0E13\u0E01\u0E14\u0E16\u0E39\u0E01\u0E43\u0E08\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E19\u0E35\u0E49\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27" });
        return;
      }
      list2.push(me.id);
      friend.likedByDay[clock.dayKey] = list2;
      pruneOldDayKeys(friend.likedByDay, clock.dayKey);
      friend.likesCount = (friend.likesCount || 0) + 1;
      saveDb();
      notifyUser(friend.id, { type: "notify:event", tone: "gold", text: `${me.displayName} \u0E01\u0E14\u0E16\u0E39\u0E01\u0E43\u0E08\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13!` });
      res.json({
        ok: true,
        action: "like",
        coins: 20,
        exp: 10,
        likesCount: friend.likesCount,
        watersCount: friend.watersCount || 0,
        likedToday: true,
        wateredToday: !!friend.wateredByDay?.[clock.dayKey]?.includes(me.id)
      });
      return;
    }
    if (!friend.wateredByDay) friend.wateredByDay = {};
    const list = friend.wateredByDay[clock.dayKey] || [];
    if (list.includes(me.id)) {
      res.status(409).json({ error: "\u0E27\u0E31\u0E19\u0E19\u0E35\u0E49\u0E04\u0E38\u0E13\u0E23\u0E14\u0E19\u0E49\u0E33\u0E0A\u0E48\u0E27\u0E22\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E19\u0E35\u0E49\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27" });
      return;
    }
    list.push(me.id);
    friend.wateredByDay[clock.dayKey] = list;
    pruneOldDayKeys(friend.wateredByDay, clock.dayKey);
    friend.watersCount = (friend.watersCount || 0) + 1;
    saveDb();
    notifyUser(friend.id, { type: "notify:event", tone: "ok", text: `${me.displayName} \u0E0A\u0E48\u0E27\u0E22\u0E23\u0E14\u0E19\u0E49\u0E33\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E02\u0E2D\u0E07\u0E04\u0E38\u0E13!` });
    res.json({
      ok: true,
      action: "water",
      coins: 35,
      exp: 16,
      likesCount: friend.likesCount || 0,
      watersCount: friend.watersCount,
      likedToday: !!friend.likedByDay?.[clock.dayKey]?.includes(me.id),
      wateredToday: true
    });
  });
  app.post("/api/friends/:friendId/stand/buy", requireAuth, (req, res) => {
    const me = req.authUser;
    const friendId = sanitizeText(req.params.friendId, 80);
    const slotId = sanitizeText(req.body?.slotId, 64);
    const friend = db.users.find((u) => u.id === friendId);
    if (!friend || friend.id === me.id || friend.banned) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E41\u0E1C\u0E07\u0E02\u0E32\u0E22\u0E02\u0E2D\u0E07\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19" });
      return;
    }
    const isOnline = Array.from(liveClients.values()).some((c) => c.userId === friendId);
    if (!me.friends.includes(friendId) && !friend.isNpc && !isOnline) {
      res.status(403).json({ error: "\u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E01\u0E31\u0E19\u0E01\u0E48\u0E2D\u0E19\u0E08\u0E36\u0E07\u0E08\u0E30\u0E0B\u0E37\u0E49\u0E2D\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32\u0E44\u0E14\u0E49" });
      return;
    }
    if (friend.blocked.includes(me.id) || me.blocked.includes(friend.id)) {
      res.status(403).json({ error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E0B\u0E37\u0E49\u0E2D\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32\u0E08\u0E32\u0E01\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E19\u0E35\u0E49\u0E44\u0E14\u0E49" });
      return;
    }
    const clock = computeWorldClock(Date.now());
    const bucket = getCurrentStandBucket(clock.serverNowMs);
    if (friend.isNpc) {
      if (friend.id === NPC_LUNG_ID) {
        if (!friend.npcStand || friend.npcStandBucket !== bucket) {
          friend.npcStand = buildNpcStand("lung", bucket);
          friend.npcStandBucket = bucket;
        }
      } else if (!friend.npcStand || friend.npcStandDayKey !== clock.dayKey) {
        friend.npcStand = buildNpcStand(friend.id === "npc_neighbor_sunny" ? "sunny" : "sakura");
        friend.npcStandDayKey = clock.dayKey;
      }
    }
    const list = friend.isNpc ? friend.npcStand || [] : friend.farmState?.roadside || [];
    const slot = list.find((s) => s.id === slotId && s.productId && !s.sold);
    if (!slot || !slot.productId) {
      res.status(409).json({ error: "\u0E2A\u0E34\u0E19\u0E04\u0E49\u0E32\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E02\u0E32\u0E22\u0E44\u0E1B\u0E41\u0E25\u0E49\u0E27\u0E2B\u0E23\u0E37\u0E2D\u0E44\u0E21\u0E48\u0E1E\u0E23\u0E49\u0E2D\u0E21\u0E02\u0E32\u0E22" });
      return;
    }
    const purchased = { productId: slot.productId, qty: slot.qty, price: slot.price, slotId: slot.id };
    slot.sold = true;
    if (!friend.isNpc) {
      friend.pendingCoins = (friend.pendingCoins || 0) + purchased.price;
      notifyUser(friend.id, {
        type: "notify:event",
        tone: "gold",
        text: `${me.displayName} \u0E0B\u0E37\u0E49\u0E2D ${PRODUCTS[purchased.productId].name} \u0E08\u0E32\u0E01\u0E41\u0E1C\u0E07\u0E23\u0E34\u0E21\u0E17\u0E32\u0E07 (+${purchased.price} \u0E40\u0E2B\u0E23\u0E35\u0E22\u0E0D)`,
        pendingCoins: friend.pendingCoins
      });
    }
    saveDb();
    res.json({
      ok: true,
      purchased,
      roadside: friend.isNpc ? friend.npcStand || [] : (friend.farmState?.roadside || []).filter((s) => s.productId && !s.sold)
    });
  });
  app.post("/api/friends/:friendId/guestbook", requireAuth, (req, res) => {
    const me = req.authUser;
    const friendId = sanitizeText(req.params.friendId, 80);
    const sticker = ALLOWED_STICKERS.has(req.body?.sticker) ? String(req.body.sticker) : "heart";
    const message = sanitizeText(req.body?.message, 120);
    if (!message) {
      res.status(400).json({ error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E1E\u0E34\u0E21\u0E1E\u0E4C\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E17\u0E31\u0E01\u0E17\u0E32\u0E22\u0E2A\u0E31\u0E49\u0E19\u0E46" });
      return;
    }
    const friend = db.users.find((u) => u.id === friendId);
    if (!friend || friend.banned) {
      res.status(404).json({ error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E02\u0E2D\u0E07\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E19\u0E35\u0E49" });
      return;
    }
    const isOnline = Array.from(liveClients.values()).some((c) => c.userId === friendId);
    if (!me.friends.includes(friendId) && !friend.isNpc && !isOnline && friend.id !== me.id) {
      res.status(403).json({ error: "\u0E15\u0E49\u0E2D\u0E07\u0E40\u0E1B\u0E47\u0E19\u0E40\u0E1E\u0E37\u0E48\u0E2D\u0E19\u0E01\u0E31\u0E19\u0E01\u0E48\u0E2D\u0E19\u0E08\u0E36\u0E07\u0E08\u0E30\u0E1D\u0E32\u0E01\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E44\u0E14\u0E49" });
      return;
    }
    if (friend.blocked.includes(me.id) || me.blocked.includes(friend.id)) {
      res.status(403).json({ error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E1D\u0E32\u0E01\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E17\u0E35\u0E48\u0E1F\u0E32\u0E23\u0E4C\u0E21\u0E19\u0E35\u0E49\u0E44\u0E14\u0E49" });
      return;
    }
    if (!friend.guestbook) friend.guestbook = [];
    const entry = {
      id: `gb_${crypto.randomUUID()}`,
      fromUserId: me.id,
      fromName: me.displayName,
      sticker,
      message,
      createdAtMs: Date.now()
    };
    friend.guestbook.push(entry);
    if (friend.guestbook.length > 40) {
      friend.guestbook = friend.guestbook.slice(-40);
    }
    saveDb();
    if (friend.id !== me.id) {
      notifyUser(friend.id, { type: "notify:event", tone: "ok", text: `${me.displayName} \u0E1D\u0E32\u0E01\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E44\u0E27\u0E49\u0E43\u0E19\u0E2A\u0E21\u0E38\u0E14\u0E40\u0E22\u0E35\u0E48\u0E22\u0E21\u0E1F\u0E32\u0E23\u0E4C\u0E21` });
    }
    res.status(201).json({
      ok: true,
      entry,
      guestbook: [...friend.guestbook].slice(-30).reverse()
    });
  });
  wss.on("connection", (ws) => {
    let client = null;
    const connId = crypto.randomUUID();
    const authTimer = setTimeout(() => {
      if (!client && ws.readyState === WebSocket.OPEN) {
        ws.close(4001, "Auth timeout");
      }
    }, 1e4);
    ws.on("message", (rawBuf) => {
      let msg;
      try {
        msg = JSON.parse(rawBuf.toString("utf8"));
      } catch {
        return;
      }
      const type = msg?.type;
      if (type === "auth") {
        const token = typeof msg.token === "string" ? msg.token.trim() : "";
        const sess = token.length >= 16 ? sessions.get(hashToken(token)) : null;
        if (!sess || sess.expiresAtMs < Date.now()) {
          wsSend(ws, { type: "auth:error", error: "\u0E40\u0E0B\u0E2A\u0E0A\u0E31\u0E19\u0E2B\u0E21\u0E14\u0E2D\u0E32\u0E22\u0E38\u0E2B\u0E23\u0E37\u0E2D\u0E44\u0E21\u0E48\u0E16\u0E39\u0E01\u0E15\u0E49\u0E2D\u0E07" });
          ws.close(4001, "Unauthorized");
          return;
        }
        const user = db.users.find((u) => u.id === sess.userId && !u.isNpc);
        if (!user) {
          wsSend(ws, { type: "auth:error", error: "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E40\u0E0A\u0E37\u0E48\u0E2D\u0E21\u0E15\u0E48\u0E2D\u0E44\u0E14\u0E49" });
          ws.close(4003, "Forbidden");
          return;
        }
        const banInfo = getUserBanInfo(user);
        if (banInfo.isBanned) {
          wsSend(ws, {
            type: "auth:error",
            code: "ACCOUNT_SUSPENDED",
            error: banInfo.banReason ? `\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A: ${banInfo.banReason}` : "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E19\u0E35\u0E49\u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A\u0E42\u0E14\u0E22\u0E1C\u0E39\u0E49\u0E14\u0E39\u0E41\u0E25\u0E23\u0E30\u0E1A\u0E1A",
            ban: banInfo
          });
          ws.close(4003, "Forbidden");
          return;
        }
        clearTimeout(authTimer);
        user.lastSeenMs = Date.now();
        const userPhone = user.isNpc ? LUNG_PHONE_NUMBER : user.phoneNumber || derivePhoneNumber(user.id);
        user.phoneNumber = userPhone;
        const pendingTimer = callDisconnectTimers.get(user.id);
        if (pendingTimer) {
          clearTimeout(pendingTimer);
          callDisconnectTimers.delete(user.id);
        }
        client = {
          ws,
          connId,
          userId: user.id,
          username: user.username,
          displayName: user.displayName,
          farmName: user.farmName,
          level: user.level,
          role: user.role || "player",
          avatarColor: pickAvatarColor(user.id),
          phoneNumber: userPhone,
          room: "lobby",
          pos: { x: 10, z: 12 },
          connectedAtMs: Date.now(),
          lastChatMs: 0,
          lastDmMs: 0,
          lastMoveMs: 0
        };
        liveClients.set(connId, client);
        const players = getPresenceList();
        const dmSummary = getDmSummaryForUser(user.id);
        const existingCall = findUserActiveCall(user.id);
        wsSend(ws, {
          type: "init",
          selfUserId: user.id,
          selfPhoneNumber: userPhone,
          onlineCount: players.length,
          players,
          chat: db.chat.filter((m) => m.room === "global").slice(-50),
          market: getActiveMarketListings().slice(0, 50),
          announcement: getActiveAnnouncement(),
          pendingCoins: user.pendingCoins || 0,
          unreadMailboxCount: getUnreadMailboxCount(user),
          dmUnreadByPeer: dmSummary.dmUnreadByPeer,
          dmLastByPeer: dmSummary.dmLastByPeer,
          activeCall: existingCall ? {
            callId: existingCall.callId,
            callerId: existingCall.callerId,
            callerName: existingCall.callerName,
            callerPhone: existingCall.callerPhone,
            callerAvatar: existingCall.callerAvatar,
            calleeId: existingCall.calleeId,
            calleeName: existingCall.calleeName,
            calleePhone: existingCall.calleePhone,
            status: existingCall.status,
            heldByUserId: existingCall.heldByUserId,
            acceptedAtMs: existingCall.acceptedAtMs
          } : null
        });
        broadcastAll({ type: "presence:snapshot", players, onlineCount: players.length });
        return;
      }
      if (!client) {
        wsSend(ws, { type: "error", error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E40\u0E02\u0E49\u0E32\u0E2A\u0E39\u0E48\u0E23\u0E30\u0E1A\u0E1A\u0E01\u0E48\u0E2D\u0E19" });
        return;
      }
      const me = db.users.find((u) => u.id === client.userId && !u.isNpc);
      if (!me || me.banned) {
        disconnectUser(client.userId, "\u0E1A\u0E31\u0E0D\u0E0A\u0E35\u0E16\u0E39\u0E01\u0E23\u0E30\u0E07\u0E31\u0E1A");
        return;
      }
      if (type === "ping") {
        wsSend(ws, { type: "pong", ts: Date.now() });
        return;
      }
      if (type === "room:join") {
        const nextRoomRaw = sanitizeText(msg.room, 80);
        const nextRoom = nextRoomRaw.startsWith("farm:") ? nextRoomRaw : "lobby";
        client.room = nextRoom;
        client.pos = { x: 10, z: 12 };
        broadcastAll({ type: "presence:snapshot", players: getPresenceList(), onlineCount: getPresenceList().length });
        return;
      }
      if (type === "presence:move") {
        const now = Date.now();
        if (now - client.lastMoveMs < 80) return;
        client.lastMoveMs = now;
        const x = Math.max(0, Math.min(19, Number(msg.x) || 10));
        const z = Math.max(0, Math.min(19, Number(msg.z) || 12));
        client.pos = { x, z };
        broadcastRoom(
          client.room,
          { type: "presence:move", userId: client.userId, displayName: client.displayName, room: client.room, x, z, avatarColor: client.avatarColor },
          client.connId
        );
        return;
      }
      if (type === "chat:send") {
        const now = Date.now();
        if (me.mutedUntilMs && me.mutedUntilMs > now) {
          const leftMin = Math.ceil((me.mutedUntilMs - now) / 6e4);
          wsSend(ws, { type: "chat:error", error: `\u0E04\u0E38\u0E13\u0E16\u0E39\u0E01\u0E1B\u0E34\u0E14\u0E41\u0E0A\u0E17\u0E2D\u0E35\u0E01\u0E1B\u0E23\u0E30\u0E21\u0E32\u0E13 ${leftMin} \u0E19\u0E32\u0E17\u0E35` });
          return;
        }
        if (now - client.lastChatMs < 750) {
          wsSend(ws, { type: "chat:error", error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E2A\u0E48\u0E07\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E0A\u0E49\u0E32\u0E25\u0E07\u0E40\u0E25\u0E47\u0E01\u0E19\u0E49\u0E2D\u0E22" });
          return;
        }
        const text = sanitizeText(msg.text, 200);
        if (!text) return;
        const sticker = typeof msg.sticker === "string" && ALLOWED_STICKERS.has(msg.sticker) ? msg.sticker : void 0;
        const room = "global";
        client.lastChatMs = now;
        const entry = {
          id: `cm_${crypto.randomUUID()}`,
          room,
          fromUserId: me.id,
          username: me.username,
          displayName: me.displayName,
          role: me.role || "player",
          sticker,
          text,
          createdAtMs: now
        };
        db.chat.push(entry);
        if (db.chat.length > MAX_GLOBAL_CHAT + MAX_ROOM_CHAT) {
          db.chat = db.chat.slice(-MAX_GLOBAL_CHAT);
        }
        saveDb();
        broadcastAll({ type: "chat:message", message: entry });
        return;
      }
      if (type === "dm:history") {
        const peerId = sanitizeText(msg.peerId, 80);
        if (!peerId) return;
        const convId = makeConversationId(me.id, peerId);
        const list = (Array.isArray(db.directMessages) ? db.directMessages : []).filter((m) => m.conversationId === convId).slice(-80);
        wsSend(ws, { type: "dm:history", peerId, conversationId: convId, messages: list });
        return;
      }
      if (type === "dm:send") {
        const now = Date.now();
        if (me.mutedUntilMs && me.mutedUntilMs > now) {
          const leftMin = Math.ceil((me.mutedUntilMs - now) / 6e4);
          wsSend(ws, { type: "dm:error", error: `\u0E04\u0E38\u0E13\u0E16\u0E39\u0E01\u0E1B\u0E34\u0E14\u0E41\u0E0A\u0E17\u0E2D\u0E35\u0E01\u0E1B\u0E23\u0E30\u0E21\u0E32\u0E13 ${leftMin} \u0E19\u0E32\u0E17\u0E35` });
          return;
        }
        if (now - client.lastDmMs < 250) {
          wsSend(ws, { type: "dm:error", error: "\u0E01\u0E23\u0E38\u0E13\u0E32\u0E2A\u0E48\u0E07\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E0A\u0E49\u0E32\u0E25\u0E07\u0E40\u0E25\u0E47\u0E01\u0E19\u0E49\u0E2D\u0E22" });
          return;
        }
        const toUserId = sanitizeText(msg.toUserId, 80);
        const text = sanitizeText(msg.text, 400);
        const stickerId = typeof msg.stickerId === "string" ? sanitizeText(msg.stickerId, 32) : void 0;
        const clientMsgId = typeof msg.clientMsgId === "string" ? sanitizeText(msg.clientMsgId, 64) : void 0;
        let invite;
        if (msg.invite && typeof msg.invite === "object") {
          const rawInv = msg.invite;
          if (rawInv.type === "visit_farm" || rawInv.type === "buy_stand") {
            invite = {
              type: rawInv.type,
              farmName: sanitizeText(rawInv.farmName, 60) || me.farmName,
              level: Math.max(1, Math.min(999, Number(rawInv.level) || me.level || 1))
            };
          }
        }
        if (!toUserId || toUserId === me.id || toUserId === NPC_LUNG_ID) return;
        if (!text && !stickerId && !invite) return;
        const target = db.users.find((u) => u.id === toUserId && !u.isNpc && !u.banned);
        if (!target) {
          wsSend(ws, { type: "dm:error", error: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E1B\u0E25\u0E32\u0E22\u0E17\u0E32\u0E07" });
          return;
        }
        if ((target.blocked || []).includes(me.id) || (me.blocked || []).includes(target.id)) {
          wsSend(ws, { type: "dm:error", error: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E2A\u0E48\u0E07\u0E02\u0E49\u0E2D\u0E04\u0E27\u0E32\u0E21\u0E16\u0E36\u0E07\u0E1C\u0E39\u0E49\u0E40\u0E25\u0E48\u0E19\u0E19\u0E35\u0E49\u0E44\u0E14\u0E49" });
          return;
        }
        if (!Array.isArray(db.directMessages)) db.directMessages = [];
        if (clientMsgId) {
          const existing = db.directMessages.find(
            (m) => m.senderId === me.id && m.clientMsgId === clientMsgId
          );
          if (existing) {
            wsSend(ws, { type: "dm:message", message: existing });
            return;
          }
        }
        client.lastDmMs = now;
        const peerOnline = isUserOnline(target.id);
        const entry = {
          id: `dm_${crypto.randomUUID()}`,
          ...clientMsgId ? { clientMsgId } : {},
          conversationId: makeConversationId(me.id, target.id),
          senderId: me.id,
          senderName: me.displayName,
          receiverId: target.id,
          receiverName: target.displayName,
          text,
          ...stickerId ? { stickerId } : {},
          ...invite ? { invite } : {},
          createdAtMs: now,
          status: peerOnline ? "delivered" : "sent",
          isRead: false
        };
        db.directMessages.push(entry);
        if (db.directMessages.length > MAX_DIRECT_MESSAGES) {
          db.directMessages = db.directMessages.slice(-MAX_DIRECT_MESSAGES);
        }
        saveDb();
        notifyUser(me.id, { type: "dm:message", message: entry });
        notifyUser(target.id, { type: "dm:message", message: entry });
        return;
      }
      if (type === "dm:read") {
        const peerId = sanitizeText(msg.peerId, 80);
        if (!peerId) return;
        const convId = makeConversationId(me.id, peerId);
        let changed = false;
        const readAtMs = Date.now();
        if (Array.isArray(db.directMessages)) {
          for (const m of db.directMessages) {
            if (m.conversationId === convId && m.receiverId === me.id && !m.isRead) {
              m.isRead = true;
              m.status = "read";
              changed = true;
            }
          }
        }
        if (changed) {
          saveDb();
          notifyUser(peerId, { type: "dm:read", byUserId: me.id, peerId: me.id, conversationId: convId, readAtMs });
        }
        return;
      }
      if (type === "dm:typing") {
        const toUserId = sanitizeText(msg.toUserId, 80);
        const isTyping = Boolean(msg.isTyping);
        if (!toUserId || toUserId === me.id || toUserId === NPC_LUNG_ID) return;
        notifyUser(toUserId, { type: "dm:typing", fromUserId: me.id, isTyping });
        return;
      }
      if (type === "call:invite") {
        const targetId = sanitizeText(msg.toUserId, 80);
        const dialNumber = sanitizeText(msg.dialNumber, 24);
        const target = findUserByIdOrPhone(targetId || void 0, dialNumber || void 0);
        if (!target) {
          wsSend(ws, { type: "call:unavailable", reason: "not_found", message: "\u0E44\u0E21\u0E48\u0E1E\u0E1A\u0E2B\u0E21\u0E32\u0E22\u0E40\u0E25\u0E02\u0E1B\u0E25\u0E32\u0E22\u0E17\u0E32\u0E07" });
          return;
        }
        if (target.id === me.id) {
          wsSend(ws, { type: "call:unavailable", reason: "self", message: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E42\u0E17\u0E23\u0E2B\u0E32\u0E40\u0E1A\u0E2D\u0E23\u0E4C\u0E15\u0E31\u0E27\u0E40\u0E2D\u0E07\u0E44\u0E14\u0E49" });
          return;
        }
        if (target.id === NPC_LUNG_ID) {
          wsSend(ws, { type: "call:unavailable", reason: "ai_local", message: "\u0E01\u0E33\u0E25\u0E31\u0E07\u0E40\u0E0A\u0E37\u0E48\u0E2D\u0E21\u0E15\u0E48\u0E2D\u0E2A\u0E32\u0E22\u0E25\u0E38\u0E07\u0E21\u0E2D\u0E21\u0E41\u0E21\u0E21 (AI)" });
          return;
        }
        if ((target.blocked || []).includes(me.id) || (me.blocked || []).includes(target.id)) {
          wsSend(ws, { type: "call:unavailable", reason: "blocked", message: "\u0E44\u0E21\u0E48\u0E2A\u0E32\u0E21\u0E32\u0E23\u0E16\u0E15\u0E34\u0E14\u0E15\u0E48\u0E2D\u0E1B\u0E25\u0E32\u0E22\u0E17\u0E32\u0E07\u0E44\u0E14\u0E49" });
          return;
        }
        if (!isUserOnline(target.id)) {
          wsSend(ws, {
            type: "call:unavailable",
            reason: "offline",
            targetId: target.id,
            targetName: target.displayName,
            targetPhone: target.phoneNumber || derivePhoneNumber(target.id),
            message: `${target.displayName} \u0E2D\u0E2D\u0E1F\u0E44\u0E25\u0E19\u0E4C\u0E2D\u0E22\u0E39\u0E48`
          });
          return;
        }
        if (findUserActiveCall(me.id)) {
          wsSend(ws, { type: "call:unavailable", reason: "caller_busy", message: "\u0E04\u0E38\u0E13\u0E01\u0E33\u0E25\u0E31\u0E07\u0E2D\u0E22\u0E39\u0E48\u0E43\u0E19\u0E2A\u0E32\u0E22\u0E2D\u0E37\u0E48\u0E19" });
          return;
        }
        if (findUserActiveCall(target.id)) {
          wsSend(ws, {
            type: "call:unavailable",
            reason: "busy",
            targetId: target.id,
            targetName: target.displayName,
            message: `${target.displayName} \u0E01\u0E33\u0E25\u0E31\u0E07\u0E15\u0E34\u0E14\u0E2A\u0E32\u0E22\u0E2D\u0E37\u0E48\u0E19`
          });
          return;
        }
        const callId = `call_${crypto.randomUUID()}`;
        const callerPhone = me.phoneNumber || derivePhoneNumber(me.id);
        const calleePhone = target.phoneNumber || derivePhoneNumber(target.id);
        const call = {
          callId,
          callerId: me.id,
          callerName: me.displayName,
          callerPhone,
          callerAvatar: me.role === "admin" ? "\u{1F6E1}\uFE0F" : "\u{1F9D1}\u200D\u{1F33E}",
          calleeId: target.id,
          calleeName: target.displayName,
          calleePhone,
          status: "ringing",
          heldByUserId: null,
          createdAtMs: Date.now(),
          acceptedAtMs: null,
          ringTimeout: setTimeout(() => {
            const current = activeCalls.get(callId);
            if (current && current.status === "ringing") {
              terminateServerCall(callId, "missed");
            }
          }, 35e3)
        };
        activeCalls.set(callId, call);
        notifyUser(me.id, {
          type: "call:ringing",
          callId,
          peerId: target.id,
          peerName: target.displayName,
          peerPhone: calleePhone,
          peerAvatar: target.role === "admin" ? "\u{1F6E1}\uFE0F" : "\u{1F9D1}\u200D\u{1F33E}"
        });
        notifyUser(target.id, {
          type: "call:incoming",
          callId,
          callerId: me.id,
          callerName: me.displayName,
          callerPhone,
          callerAvatar: call.callerAvatar
        });
        return;
      }
      if (type === "call:accept") {
        const callId = sanitizeText(msg.callId, 80);
        const call = activeCalls.get(callId);
        if (!call || call.calleeId !== me.id || call.status !== "ringing") return;
        clearCallTimer(call);
        call.status = "active";
        call.acceptedAtMs = Date.now();
        notifyUser(call.callerId, { type: "call:accepted", callId, byUserId: me.id, acceptedAtMs: call.acceptedAtMs });
        notifyUser(call.calleeId, { type: "call:accepted", callId, byUserId: me.id, acceptedAtMs: call.acceptedAtMs });
        return;
      }
      if (type === "call:reject") {
        const callId = sanitizeText(msg.callId, 80);
        const call = activeCalls.get(callId);
        if (!call || call.calleeId !== me.id && call.callerId !== me.id) return;
        terminateServerCall(callId, call.calleeId === me.id ? "declined" : "ended");
        return;
      }
      if (type === "call:hold") {
        const callId = sanitizeText(msg.callId, 80);
        const held = Boolean(msg.held);
        const call = activeCalls.get(callId);
        if (!call || call.status !== "active" || call.callerId !== me.id && call.calleeId !== me.id) return;
        if (held) {
          call.heldByUserId = me.id;
        } else if (call.heldByUserId === me.id || !call.heldByUserId) {
          call.heldByUserId = null;
        }
        const payload = {
          type: "call:hold",
          callId,
          held: Boolean(call.heldByUserId),
          heldByUserId: call.heldByUserId,
          byUserId: me.id
        };
        notifyUser(call.callerId, payload);
        notifyUser(call.calleeId, payload);
        return;
      }
      if (type === "call:end") {
        const callId = sanitizeText(msg.callId, 80);
        const call = activeCalls.get(callId);
        if (!call || call.callerId !== me.id && call.calleeId !== me.id) return;
        terminateServerCall(callId, "ended");
        return;
      }
      if (type === "rtc:offer" || type === "rtc:answer" || type === "rtc:ice") {
        const callId = sanitizeText(msg.callId, 80);
        const call = activeCalls.get(callId);
        if (!call || call.callerId !== me.id && call.calleeId !== me.id) return;
        const peerId = call.callerId === me.id ? call.calleeId : call.callerId;
        notifyUser(peerId, {
          type,
          callId,
          fromUserId: me.id,
          sdp: type !== "rtc:ice" ? msg.sdp : void 0,
          candidate: type === "rtc:ice" ? msg.candidate : void 0
        });
        return;
      }
    });
    ws.on("close", () => {
      clearTimeout(authTimer);
      if (client) {
        const disconnectedUserId = client.userId;
        liveClients.delete(connId);
        broadcastAll({ type: "presence:snapshot", players: getPresenceList(), onlineCount: getPresenceList().length });
        if (countUserSockets(disconnectedUserId) === 0 && findUserActiveCall(disconnectedUserId)) {
          const prevTimer = callDisconnectTimers.get(disconnectedUserId);
          if (prevTimer) clearTimeout(prevTimer);
          const timer = setTimeout(() => {
            callDisconnectTimers.delete(disconnectedUserId);
            if (countUserSockets(disconnectedUserId) === 0) {
              const call = findUserActiveCall(disconnectedUserId);
              if (call) terminateServerCall(call.callId, "disconnected");
            }
          }, 1e4);
          callDisconnectTimers.set(disconnectedUserId, timer);
        }
      }
    });
    ws.on("error", () => {
      clearTimeout(authTimer);
      liveClients.delete(connId);
    });
  });
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.path.startsWith("/api/") || req.path === "/ws") return next();
      res.sendFile(path.resolve(distDir, "index.html"));
    });
  }
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Sunnyvale Farm 3D server + WebSocket listening on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
