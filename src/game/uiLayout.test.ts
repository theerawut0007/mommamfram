import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILT_IN_UI_LAYOUT_PRESETS,
  UI_BUTTON_ORDER,
  clampButtonOpacity,
  clampButtonScale,
  clampOpacity,
  clampPct,
  clampScale,
  createDefaultLayoutConfig,
  exportUiLayoutJson,
  importUiLayoutJson,
  isAnyButtonCustomized,
  isAnyWidgetCustomized,
  reorderButtonInGroup,
  resetSingleButton,
  sanitizeUiLayoutConfig,
  shouldShowButtonLabel,
  snapPct,
} from './uiLayout';

test('UI layout clamps coordinates, scale, and opacity safely', () => {
  assert.equal(clampPct(-50), 4);
  assert.equal(clampPct(180), 96);
  assert.equal(clampPct(50.34), 50.3);
  assert.equal(clampScale(0.1), 0.6);
  assert.equal(clampScale(3), 1.5);
  assert.equal(clampButtonScale(0.1), 0.5);
  assert.equal(clampButtonScale(5), 1.8);
  assert.equal(clampOpacity(0.1), 0.4);
  assert.equal(clampOpacity(1.5), 1);
  assert.equal(clampButtonOpacity(0.05), 0.3);
  assert.equal(clampButtonOpacity(2), 1);
  assert.equal(snapPct(23, true, 5), 25);
  assert.equal(snapPct(23, false, 5), 23);
});

test('default UI layout reports not customized; built-in presets are valid', () => {
  const def = createDefaultLayoutConfig();
  assert.equal(isAnyWidgetCustomized(def), false);
  assert.equal(isAnyButtonCustomized(def), false);
  assert.equal(UI_BUTTON_ORDER.length, 32);
  const compact = BUILT_IN_UI_LAYOUT_PRESETS.find((p) => p.id === 'preset_compact')!;
  assert.ok(compact);
  assert.equal(isAnyWidgetCustomized(compact.config), true);
  const sideRail = BUILT_IN_UI_LAYOUT_PRESETS.find((p) => p.id === 'preset_side_rail')!;
  assert.equal(sideRail.config.widgets.topActions.orientation, 'column');
  assert.equal(sideRail.config.widgets.status.orientation, 'column');
});

test('UI layout JSON export/import round-trips cleanly and sanitizes invalid values', () => {
  const cfg = createDefaultLayoutConfig();
  cfg.widgets.dock = {
    ...cfg.widgets.dock,
    detached: true,
    xPct: 35,
    yPct: 80,
    scale: 1.25,
    opacity: 0.85,
    orientation: 'column',
    compactLabels: true,
    visible: true,
  };
  cfg.buttons.dock_plant = {
    ...cfg.buttons.dock_plant,
    detached: true,
    xPct: 18,
    yPct: 72,
    scale: 1.4,
    opacity: 0.75,
    tint: 'green',
    customLabel: 'ปลูก!',
    showLabel: true,
  };
  const json = exportUiLayoutJson(cfg, 'Test Layout');
  const imported = importUiLayoutJson(json);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.name, 'Test Layout');
    assert.equal(imported.config.widgets.dock.xPct, 35);
    assert.equal(imported.config.widgets.dock.scale, 1.25);
    assert.equal(imported.config.widgets.dock.orientation, 'column');
    assert.equal(imported.config.widgets.dock.compactLabels, true);
    assert.equal(imported.config.buttons.dock_plant.detached, true);
    assert.equal(imported.config.buttons.dock_plant.tint, 'green');
    assert.equal(imported.config.buttons.dock_plant.customLabel, 'ปลูก!');
    assert.equal(imported.config.buttons.dock_plant.scale, 1.4);
  }

  const bad = importUiLayoutJson('{oops');
  assert.equal(bad.ok, false);

  const sanitized = sanitizeUiLayoutConfig({
    snapToGrid: true,
    gridSizePct: 99,
    widgets: { dock: { xPct: 999, yPct: -20, scale: 9, opacity: 0 } },
    buttons: { dock_shop: { xPct: 200, scale: 9, opacity: 0, tint: 'invalid_color', customLabel: '12345678901234567890' } },
  });
  assert.equal(sanitized.gridSizePct, 10);
  assert.equal(sanitized.widgets.dock.xPct, 96);
  assert.equal(sanitized.widgets.dock.yPct, 4);
  assert.equal(sanitized.widgets.dock.scale, 1.5);
  assert.equal(sanitized.widgets.dock.opacity, 0.4);
  assert.equal(sanitized.buttons.dock_shop.xPct, 96);
  assert.equal(sanitized.buttons.dock_shop.scale, 1.8);
  assert.equal(sanitized.buttons.dock_shop.opacity, 0.3);
  assert.equal(sanitized.buttons.dock_shop.tint, 'default');
  assert.equal(sanitized.buttons.dock_shop.customLabel?.length, 16);
});

test('per-button reorder, reset, and label inheritance work cleanly', () => {
  const def = createDefaultLayoutConfig();
  assert.equal(def.buttons.dock_interact.order, 0);
  assert.equal(def.buttons.dock_plant.order, 1);

  const reordered = reorderButtonInGroup(def, 'dock_plant', -1);
  assert.equal(reordered.buttons.dock_plant.order, 0);
  assert.equal(reordered.buttons.dock_interact.order, 1);
  assert.equal(isAnyButtonCustomized(reordered), true);

  const reset = resetSingleButton(reordered, 'dock_plant');
  assert.equal(reset.buttons.dock_plant.order, 1);

  assert.equal(shouldShowButtonLabel(def.buttons.dock_plant, false), true);
  assert.equal(shouldShowButtonLabel(def.buttons.dock_plant, true), false);
  assert.equal(shouldShowButtonLabel({ ...def.buttons.dock_plant, showLabel: true }, true), true);
  assert.equal(shouldShowButtonLabel({ ...def.buttons.dock_plant, showLabel: false }, false), false);
});

