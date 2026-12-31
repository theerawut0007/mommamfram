import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCropEncyclopedia,
  computeCropEncyclopediaRow,
  formatGrowDuration,
} from './cropEncyclopedia';
import { CROP_LIST, CROPS } from '../game/data';

test('formatGrowDuration renders seconds and minutes cleanly', () => {
  assert.equal(formatGrowDuration(18), '18s');
  assert.equal(formatGrowDuration(60), '1m');
  assert.equal(formatGrowDuration(80), '1m 20s');
  assert.equal(formatGrowDuration(110), '1m 50s');
});

test('computeCropEncyclopediaRow handles free Wheat and paid crops accurately', () => {
  const wheat = computeCropEncyclopediaRow(CROPS.wheat);
  assert.equal(wheat.yieldPerPlot, 2);
  assert.equal(wheat.revenuePerPlot, 12);
  assert.equal(wheat.profitPerPlot, 12);
  assert.equal(wheat.profitMarginPct, null);
  assert.equal(wheat.coinsPerMin, 40);

  const corn = computeCropEncyclopediaRow(CROPS.corn);
  assert.equal(corn.revenuePerPlot, 24);
  assert.equal(corn.profitPerPlot, 19);
  assert.equal(corn.profitMarginPct, 380);
});

test('buildCropEncyclopedia filters and sorts all crops correctly', () => {
  const allRows = buildCropEncyclopedia(CROP_LIST);
  assert.equal(allRows.length, CROP_LIST.length);

  const searchRows = buildCropEncyclopedia(CROP_LIST, { query: 'truffle' });
  assert.equal(searchRows.length, 1);
  assert.equal(searchRows[0].crop.id, 'truffle');

  const byProfit = buildCropEncyclopedia(CROP_LIST, { sortBy: 'profitPerPlot', sortDir: 'desc' });
  assert.ok(byProfit[0].profitPerPlot >= byProfit[byProfit.length - 1].profitPerPlot);
  assert.equal(byProfit[0].crop.id, 'crystal_melon');
});
