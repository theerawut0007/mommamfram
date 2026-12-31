import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAY_CYCLE_SEC,
  PHASE_DURATION_SEC,
  WEATHER_ACTIVE_SEC,
  WEATHER_CYCLE_SEC,
  computeWorldClock,
  getThailandDayKey,
} from './worldClock.ts';

test('5-minute day cycle rotates through morning -> noon -> evening', () => {
  const baseMs = 1_700_000_000_000;
  // Align to exact cycle boundary
  const cycleStartMs = Math.floor(baseMs / (DAY_CYCLE_SEC * 1000)) * (DAY_CYCLE_SEC * 1000);

  const morning = computeWorldClock(cycleStartMs + 10_000);
  const noon = computeWorldClock(cycleStartMs + (PHASE_DURATION_SEC + 10) * 1000);
  const evening = computeWorldClock(cycleStartMs + (PHASE_DURATION_SEC * 2 + 10) * 1000);
  const nextMorning = computeWorldClock(cycleStartMs + (DAY_CYCLE_SEC + 10) * 1000);

  assert.equal(morning.phase, 'morning');
  assert.equal(morning.phaseLabel, 'เช้า');
  assert.equal(noon.phase, 'noon');
  assert.equal(noon.phaseLabel, 'กลางวัน');
  assert.equal(evening.phase, 'evening');
  assert.equal(evening.phaseLabel, 'เย็น');
  assert.equal(nextMorning.phase, 'morning');
});

test('20-minute weather cycle is active for only 3 minutes then returns to clear', () => {
  const baseMs = 1_760_000_000_000;
  const bucketStart = Math.floor(baseMs / (WEATHER_CYCLE_SEC * 1000)) * (WEATHER_CYCLE_SEC * 1000);

  const activeStart = computeWorldClock(bucketStart + 5_000);
  const activeEnd = computeWorldClock(bucketStart + (WEATHER_ACTIVE_SEC - 1) * 1000);
  const clearAfter3m = computeWorldClock(bucketStart + WEATHER_ACTIVE_SEC * 1000);
  const clearLate = computeWorldClock(bucketStart + 900_000);
  const nextBucket = computeWorldClock(bucketStart + WEATHER_CYCLE_SEC * 1000 + 5_000);

  assert.equal(WEATHER_CYCLE_SEC, 1200);
  assert.equal(WEATHER_ACTIVE_SEC, 180);
  assert.equal(activeStart.weather, activeEnd.weather);
  assert.equal(activeStart.weather, clearLate.weather);
  assert.ok(['rain', 'snow', 'spring', 'heat'].includes(activeStart.weather));

  // First 3 minutes: weather is active
  assert.equal(activeStart.weatherActive, true);
  assert.equal(activeStart.weatherEffective, activeStart.weather);
  assert.ok(activeStart.weatherRemainingSec <= WEATHER_ACTIVE_SEC);
  assert.ok(activeStart.weatherRemainingSec > activeEnd.weatherRemainingSec);
  assert.equal(activeEnd.weatherActive, true);

  // Remaining 17 minutes: weather clears back to normal multipliers
  assert.equal(clearAfter3m.weatherActive, false);
  assert.equal(clearAfter3m.weatherEffective, 'clear');
  assert.equal(clearAfter3m.weatherLabel, 'อากาศปกติ');
  assert.equal(clearAfter3m.weatherCropMult, 1);
  assert.equal(clearAfter3m.weatherCoinMult, 1);
  assert.equal(clearAfter3m.weatherAnimalBonusExp, 0);
  assert.equal(clearAfter3m.weatherRemainingSec, clearAfter3m.nextWeatherSec);
  assert.equal(clearLate.weatherActive, false);
  assert.ok(clearLate.nextWeatherSec < clearAfter3m.nextWeatherSec);

  // Next 20-minute roll starts active again
  assert.equal(nextBucket.weatherActive, true);
  assert.ok(nextBucket.weatherRemainingSec <= WEATHER_ACTIVE_SEC);
});

test('getThailandDayKey follows UTC+7 calendar day rollover', () => {
  // 2026-05-10 16:59:59 UTC == 2026-05-10 23:59:59 ICT (+7)
  const beforeMidnightICT = Date.UTC(2026, 4, 10, 16, 59, 59);
  // 2026-05-10 17:00:01 UTC == 2026-05-11 00:00:01 ICT (+7)
  const afterMidnightICT = Date.UTC(2026, 4, 10, 17, 0, 1);

  const r1 = getThailandDayKey(beforeMidnightICT);
  const r2 = getThailandDayKey(afterMidnightICT);

  assert.equal(r1.dayKey, '2026-05-10');
  assert.equal(r1.nextDailyResetSec, 1);
  assert.equal(r2.dayKey, '2026-05-11');
  assert.ok(r2.nextDailyResetSec > 86_000);
});
