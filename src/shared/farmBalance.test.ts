import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FARM_BALANCE_CONFIG,
  calculateCropHarvestStats,
  calculateGroupYield,
  getMutationChance,
  rollCropMutation,
} from './farmBalance';

test('getMutationChance sums base + weather + favored bonus and caps at 0.85', () => {
  // mushroom: base 0.20 + rain bonus 0.12 + favored 0.25 = 0.57
  assert.equal(getMutationChance(FARM_BALANCE_CONFIG, 'mushroom', 'rain'), 0.57);
  // watermelon in heat: 0.16 + 0.10 + 0.24 = 0.50
  assert.equal(getMutationChance(FARM_BALANCE_CONFIG, 'watermelon', 'heat'), 0.5);
  // Extreme override must clamp to 0.85
  const extreme = structuredClone(FARM_BALANCE_CONFIG);
  extreme.crops.pumpkin.baseMutationChance = 0.9;
  assert.equal(getMutationChance(extreme, 'pumpkin', 'snow'), 0.85);
});

test('rollCropMutation obeys seeded rng thresholds (x2 65%, x3 27%, x4 8%)', () => {
  const seq = (values: number[]) => {
    let i = 0;
    return () => values[i++ % values.length];
  };
  // First rng >= chance -> normal x1
  assert.equal(rollCropMutation(FARM_BALANCE_CONFIG, 'pumpkin', 'rain', seq([0.99])), 1);
  // First rng < chance, second rng < 0.65 -> x2
  assert.equal(rollCropMutation(FARM_BALANCE_CONFIG, 'pumpkin', 'snow', seq([0.05, 0.3])), 2);
  // Second rng in [0.65, 0.92) -> x3
  assert.equal(rollCropMutation(FARM_BALANCE_CONFIG, 'pumpkin', 'snow', seq([0.05, 0.75])), 3);
  // Second rng >= 0.92 -> x4
  assert.equal(rollCropMutation(FARM_BALANCE_CONFIG, 'pumpkin', 'snow', seq([0.05, 0.95])), 4);
});

test('calculateCropHarvestStats picks faster favoredGrowthMultiplier and scales price x1..x4', () => {
  const rainMush = calculateCropHarvestStats(FARM_BALANCE_CONFIG, 'mushroom', 'rain', 4, 1.0);
  // mushroom base 50s * favored rain 0.70 = 35s
  assert.equal(rainMush.actualGrowSeconds, 35);
  assert.equal(rainMush.sellPrice, 34 * 4);
  assert.equal(rainMush.wateringMode, 'auto_watered');
  assert.equal(rainMush.mutationLabel, 'เห็ดคริสตัลสายรุ้ง');

  const heatMelon = calculateCropHarvestStats(FARM_BALANCE_CONFIG, 'watermelon', 'heat', 2, 1.0);
  // watermelon base 80s * favored heat 0.75 = 60s
  assert.equal(heatMelon.actualGrowSeconds, 60);
  assert.equal(heatMelon.sellPrice, Math.round(44 * 2 * 1.1));
});

test('calculateGroupYield clamps count 0..4 and reads fishCycleMultiplier from config', () => {
  const fishRain = calculateGroupYield(FARM_BALANCE_CONFIG, 'fish', 'rain', 99);
  assert.equal(fishRain.count, 4);
  assert.equal(fishRain.cycleSeconds, Math.round(70 * 0.85));
  assert.equal(fishRain.totalCoins, 4 * 26);

  const sheepNeg = calculateGroupYield(FARM_BALANCE_CONFIG, 'sheep', 'snow', -3);
  assert.equal(sheepNeg.count, 0);
  assert.equal(sheepNeg.totalCoins, 0);

  const turkeySpring = calculateGroupYield(FARM_BALANCE_CONFIG, 'turkey', 'spring', 4);
  assert.equal(turkeySpring.count, 4);
  assert.equal(turkeySpring.totalCoins, Math.round(4 * 48 * 1.05));
});

test('dailyQuests rewards stay within 13..18 diamonds/day cap', () => {
  const sumQuests = FARM_BALANCE_CONFIG.dailyQuests.quests.reduce(
    (acc, q) => acc + q.diamondReward,
    0
  );
  const totalWithBonus =
    sumQuests + FARM_BALANCE_CONFIG.dailyQuests.completionBonusReward.diamonds;
  assert.ok(totalWithBonus >= 13 && totalWithBonus <= 18, `Expected 13..18, got ${totalWithBonus}`);
});
