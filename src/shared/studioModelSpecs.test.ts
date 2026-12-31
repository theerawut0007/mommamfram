import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyModelExtension,
  computeExternalModelFit,
  formatBytesCompact,
  getModelBudgetHealth,
  STUDIO_DEFAULT_FIT_MARGIN,
  STUDIO_MODEL_TILE_SIZE,
  SUPPORTED_MODEL_FORMATS,
} from './studioModelSpecs.ts';

test('classifyModelExtension accepts all 12 supported 3D formats and maps vrml to wrl', () => {
  for (const fmt of SUPPORTED_MODEL_FORMATS) {
    const res = classifyModelExtension(`my_barn_model.${fmt.ext.toUpperCase()}`);
    assert.equal(res.supported, true, `Expected .${fmt.ext} to be supported`);
    if (res.supported) {
      assert.equal(res.spec.ext, fmt.ext);
    }
  }
  const vrml = classifyModelExtension('legacy_scene.vrml');
  assert.equal(vrml.supported, true);
  if (vrml.supported) {
    assert.equal(vrml.spec.ext, 'wrl');
  }
});

test('classifyModelExtension returns helpful export hint for native .blend/.max/.ma files', () => {
  const blend = classifyModelExtension('farm_house.blend');
  assert.equal(blend.supported, false);
  if (!blend.supported) {
    assert.ok(blend.nativeHint);
    assert.equal(blend.nativeHint.software, 'Blender');
    assert.match(blend.nativeHint.exportTipTh, /\.glb/);
  }
  const maxFile = classifyModelExtension('tractor.max');
  assert.equal(maxFile.supported, false);
  if (!maxFile.supported) {
    assert.equal(maxFile.nativeHint?.software, '3ds Max');
  }
});

test('computeExternalModelFit scales uniformly inside TILE_SIZE * 0.88 and grounds minY to 0', () => {
  const fit = computeExternalModelFit([-2, -1.5, -1], [4, 6, 2], [1, 1]);
  const safeMax = STUDIO_MODEL_TILE_SIZE * STUDIO_DEFAULT_FIT_MARGIN;
  assert.ok(fit.fittedSize[0] <= safeMax + 0.005);
  assert.ok(fit.fittedSize[2] <= safeMax + 0.005);
  // Check uniform aspect ratio preserved (4:6:2 -> 2:3:1)
  assert.ok(Math.abs(fit.fittedSize[1] / fit.fittedSize[0] - 1.5) < 0.01);
  assert.ok(Math.abs(fit.fittedSize[0] / fit.fittedSize[2] - 2.0) < 0.01);
  // Grounded offset must lift originalMin.y (-1.5) * scaleFactor to 0
  assert.ok(Math.abs(-1.5 * fit.scaleFactor + fit.offset[1]) < 0.001);
  // X and Z centered (orig center is 0, 0)
  assert.equal(fit.offset[0], 0);
  assert.equal(fit.offset[2], 0);
});

test('computeExternalModelFit supports multi-tile footprints accurately', () => {
  const fit = computeExternalModelFit([0, 0, 0], [10, 5, 6], [3, 2]);
  const targetW = 3 * STUDIO_MODEL_TILE_SIZE;
  const targetD = 2 * STUDIO_MODEL_TILE_SIZE;
  assert.equal(fit.targetWorldSize[0], Number(targetW.toFixed(2)));
  assert.equal(fit.targetWorldSize[1], Number(targetD.toFixed(2)));
  assert.ok(fit.fittedSize[0] <= targetW * STUDIO_DEFAULT_FIT_MARGIN + 0.005);
  assert.ok(fit.fittedSize[2] <= targetD * STUDIO_DEFAULT_FIT_MARGIN + 0.005);
});

test('getModelBudgetHealth classifies optimal, heavy, and excessive polycounts', () => {
  assert.equal(getModelBudgetHealth(800, 2, 500_000, [1, 1]).level, 'ok');
  assert.equal(getModelBudgetHealth(8000, 3, 2_000_000, [1, 1]).level, 'warn');
  assert.equal(getModelBudgetHealth(95000, 10, 5_000_000, [2, 2]).level, 'error');
});

test('formatBytesCompact formats bytes cleanly', () => {
  assert.equal(formatBytesCompact(512), '512 B');
  assert.equal(formatBytesCompact(2048), '2.0 KB');
  assert.equal(formatBytesCompact(3 * 1024 * 1024), '3.00 MB');
});
