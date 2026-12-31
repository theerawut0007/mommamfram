import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  STUDIO_COMPOUND_PROPS,
  STUDIO_PALETTE_THEMES,
  STUDIO_PRIMITIVE_LIST,
  applyPaletteThemeToAsset,
  buildPlaceableDefFromStudioAsset,
  buildStudioThreeGroup,
  centerEntireAssetXZ,
  checkStudioAssetHealth,
  createCompoundPropParts,
  createPrimitiveGeometry,
  createStudioPart,
  createStudioTemplates,
  duplicateStudioAsset,
  exportStudioBundleJson,
  fitAssetToFootprint,
  generateLinearArray,
  generateRadialArray,
  generateTypeScriptModelCode,
  getPublishedStudioShopItems,
  getStudioAssetIdFromKind,
  groundEntireAssetToZero,
  importStudioBundleJson,
  isStudioPlaceableKind,
  makeStudioPlaceableKind,
  mirrorStudioPart,
  resolveStudioShopTab,
  rotateEntireAssetY,
  sanitizeStudioAsset,
  scaleEntireAsset,
  slugifyStudioId,
  toPascalCase,
} from './studioAssets';

test('slugifyStudioId and toPascalCase produce clean identifiers', () => {
  assert.equal(slugifyStudioId('  Golden Lantern #1! '), 'golden_lantern_1');
  assert.equal(slugifyStudioId('   '), 'custom_item');
  assert.equal(toPascalCase('crystal_lantern'), 'CrystalLantern');
});

test('all built-in Studio templates have valid parts and finite transforms', () => {
  const templates = createStudioTemplates();
  assert.ok(templates.length >= 4);
  for (const tpl of templates) {
    assert.ok(tpl.parts.length >= 1, `${tpl.id} should have at least 1 part`);
    assert.ok(tpl.meta.footprint[0] >= 1 && tpl.meta.footprint[1] >= 1);
    for (const part of tpl.parts) {
      for (const v of [...part.position, ...part.rotationDeg, ...part.scale]) {
        assert.ok(Number.isFinite(v), `non-finite value in ${tpl.id}/${part.id}`);
      }
      assert.ok(part.scale[0] > 0 && part.scale[1] > 0 && part.scale[2] > 0);
    }
  }
});

test('all 16 Studio primitive geometries build valid vertex buffers', () => {
  assert.equal(STUDIO_PRIMITIVE_LIST.length, 16);
  for (const spec of STUDIO_PRIMITIVE_LIST) {
    const geo = createPrimitiveGeometry(spec.type);
    const pos = geo.getAttribute('position');
    assert.ok(pos && pos.count > 0, `primitive ${spec.type} should have vertices`);
    geo.dispose();
  }
});

test('compound prop stamps generate valid multi-part assemblies', () => {
  for (const prop of STUDIO_COMPOUND_PROPS) {
    const parts = createCompoundPropParts(prop.id);
    assert.ok(parts.length >= 3, `${prop.id} should create multiple parts`);
    parts.forEach((p) => assert.ok(p.id && p.name));
  }
});

test('mirror, linear array, and radial array clone parts accurately', () => {
  const base = createStudioPart('box', { name: 'Pillar', position: [1.2, 0.5, 0.4] });
  const mx = mirrorStudioPart(base, 'x');
  assert.equal(mx.position[0], -1.2);
  assert.notEqual(mx.id, base.id);

  const mz = mirrorStudioPart(base, 'z');
  assert.equal(mz.position[2], -0.4);

  const line = generateLinearArray(base, 3, [0.5, 0, 0]);
  assert.equal(line.length, 3);
  assert.equal(line[0].position[0], 1.7);
  assert.equal(line[2].position[0], 2.7);

  const ring = generateRadialArray(base, 6, 1.0);
  assert.equal(ring.length, 5);
  assert.ok(Math.hypot(ring[0].position[0], ring[0].position[2]) > 0.99);
});

test('whole-model ground, center, rotate, scale, fit, and palette tools work', () => {
  const tpl = createStudioTemplates()[0];
  const floating = {
    ...tpl,
    parts: tpl.parts.map((p) => ({ ...p, position: [p.position[0] + 3, p.position[1] + 2, p.position[2] - 1] as [number, number, number] })),
  };
  const grounded = groundEntireAssetToZero(centerEntireAssetXZ(floating));
  const built = buildStudioThreeGroup(grounded);
  const box = new THREE.Box3().setFromObject(built.group);
  built.dispose();
  assert.ok(Math.abs(box.min.y) < 0.05, `expected grounded minY ~ 0, got ${box.min.y}`);
  assert.ok(Math.abs((box.min.x + box.max.x) / 2) < 0.05);

  const scaled = scaleEntireAsset(grounded, 2);
  assert.equal(scaled.parts[0].scale[0], Number((grounded.parts[0].scale[0] * 2).toFixed(3)));

  const rotated = rotateEntireAssetY(grounded, 90);
  assert.equal(rotated.parts.length, grounded.parts.length);

  const fitted = fitAssetToFootprint(scaled, 0.88);
  const fb = buildStudioThreeGroup(fitted);
  const fbox = new THREE.Box3().setFromObject(fb.group);
  const fsize = new THREE.Vector3();
  fbox.getSize(fsize);
  fb.dispose();
  assert.ok(fsize.x <= fitted.meta.footprint[0] + 0.05);

  const recolored = applyPaletteThemeToAsset(grounded, STUDIO_PALETTE_THEMES[0].colors);
  assert.equal(recolored.parts[0].color, STUDIO_PALETTE_THEMES[0].colors[0]);
});

test('checkStudioAssetHealth catches floating models and economy arbitrage loops', () => {
  const tpl = createStudioTemplates()[0];
  const bad = {
    ...tpl,
    meta: { ...tpl.meta, buyPrice: 100, sellPrice: 500 },
    parts: tpl.parts.map((p) => ({ ...p, position: [p.position[0], p.position[1] + 1.5, p.position[2]] as [number, number, number] })),
  };
  const issues = checkStudioAssetHealth(bad);
  assert.ok(issues.some((i) => i.code === 'floating'));
  assert.ok(issues.some((i) => i.code === 'economy_arb'));
});

test('sanitizeStudioAsset clamps extreme numbers and preserves lights and recipes', () => {
  const clean = sanitizeStudioAsset({
    id: 'bad_asset',
    meta: {
      slug: '!!!Test Item!!!',
      category: 'not_a_category',
      footprint: [99, -2],
      buyPrice: -50,
      unlockLevel: 999,
      tags: ['ok', '', 123],
      recipe: [{ itemId: 'wood', qty: 5 }, { itemId: '', qty: 2 }],
    },
    parts: [
      {
        id: 'p1',
        type: 'unknown_shape',
        color: 'not-a-color',
        position: [100, Number.NaN, -100],
        scale: [0, 50, -1],
        opacity: 0.2,
        light: { enabled: true, color: '#ffeeaa', intensity: 99, distance: 50 },
      },
    ],
  });
  assert.ok(clean);
  assert.equal(clean.meta.slug, 'test_item');
  assert.equal(clean.meta.category, 'decor');
  assert.deepEqual(clean.meta.footprint, [6, 1]);
  assert.equal(clean.meta.buyPrice, 0);
  assert.equal(clean.meta.unlockLevel, 200);
  assert.deepEqual(clean.meta.tags, ['ok']);
  assert.deepEqual(clean.meta.recipe, [{ itemId: 'wood', qty: 5 }]);
  assert.equal(clean.parts[0].type, 'box');
  assert.equal(clean.parts[0].position[0], 20);
  assert.equal(clean.parts[0].position[1], 0.5);
  assert.equal(clean.parts[0].position[2], -20);
  assert.equal(clean.parts[0].scale[0], 0.04);
  assert.equal(clean.parts[0].scale[1], 15);
  assert.equal(clean.parts[0].transparent, true);
  assert.equal(clean.parts[0].light?.intensity, 8);
  assert.equal(clean.parts[0].light?.distance, 20);
});

test('duplicateStudioAsset creates independent copy with fresh IDs', () => {
  const src = createStudioTemplates()[0];
  const copy = duplicateStudioAsset(src);
  assert.notEqual(copy.id, src.id);
  assert.notEqual(copy.parts[0].id, src.parts[0].id);
  copy.parts[0].position[0] = 9.9;
  assert.notEqual(src.parts[0].position[0], 9.9);
});

test('JSON bundle export/import roundtrips cleanly and rejects garbage', () => {
  const templates = createStudioTemplates();
  const json = exportStudioBundleJson(templates);
  const res = importStudioBundleJson(json);
  assert.equal(res.ok, true);
  assert.equal(res.assets.length, templates.length);
  assert.equal(res.assets[0].meta.slug, templates[0].meta.slug);

  const bad = importStudioBundleJson('{not-json');
  assert.equal(bad.ok, false);
  const empty = importStudioBundleJson(JSON.stringify({ hello: 'world' }));
  assert.equal(empty.ok, false);
});

test('generateTypeScriptModelCode emits RoundedBox import, PointLight, and config snippet', () => {
  const asset = createStudioTemplates()[0];
  const code = generateTypeScriptModelCode(asset);
  assert.match(code, /export function buildCrystalLantern\(\): THREE\.Group/);
  assert.match(code, /MeshStandardMaterial/);
  assert.match(code, /PointLight/);
  assert.match(code, /CRYSTALLANTERN_PLACEABLE/);

  const trophy = createStudioTemplates().find((t) => t.id === 'tpl_gold_trophy')!;
  const tCode = generateTypeScriptModelCode(trophy);
  assert.match(tCode, /RoundedBoxGeometry/);
});

test('buildStudioThreeGroup creates meshes, PointLights, animations, and shading modes', () => {
  const asset = createStudioTemplates()[0];
  const built = buildStudioThreeGroup(asset, { shadingMode: 'clay', explodedAmount: 0.4 });
  assert.equal(built.partMeshes.size, asset.parts.length);
  assert.ok(built.triangleCount > 0);
  assert.ok(built.animatedEntries.length > 0);
  assert.ok(built.pointLights.length > 0);
  built.dispose();
});

test('createStudioPart initializes sensible PBR defaults per primitive', () => {
  const oct = createStudioPart('octahedron');
  assert.equal(oct.materialPreset, 'emissive_neon');
  assert.ok(oct.emissiveIntensity > 0);
  const plane = createStudioPart('plane');
  assert.equal(plane.castShadow, false);
  assert.equal(plane.rotationDeg[0], -90);
});

test('studio placeable kind helpers roundtrip cleanly', () => {
  const kind = makeStudioPlaceableKind('asset_abc123');
  assert.equal(kind, 'studio:asset_abc123');
  assert.equal(isStudioPlaceableKind(kind), true);
  assert.equal(isStudioPlaceableKind('barn'), false);
  assert.equal(isStudioPlaceableKind('studio:'), false);
  assert.equal(getStudioAssetIdFromKind(kind), 'asset_abc123');
  assert.equal(getStudioAssetIdFromKind('barn'), null);
});

test('sanitizeStudioAsset defaults publishedToShop to true and preserves explicit shop settings', () => {
  const defaultAsset = sanitizeStudioAsset({
    id: 'legacy_asset',
    meta: { slug: 'legacy_lamp', nameTh: 'โคมเก่า' },
    parts: [{ id: 'p1', type: 'box' }],
  });
  assert.ok(defaultAsset);
  assert.equal(defaultAsset.meta.publishedToShop, true);
  assert.equal(defaultAsset.meta.currency, 'coin');
  assert.equal(defaultAsset.meta.shopTab, undefined);

  const hiddenDiamond = sanitizeStudioAsset({
    id: 'vip_asset',
    meta: {
      slug: 'vip_gem',
      publishedToShop: false,
      currency: 'diamond',
      shopTab: 'machine',
    },
    parts: [{ id: 'p1', type: 'box' }],
  });
  assert.ok(hiddenDiamond);
  assert.equal(hiddenDiamond.meta.publishedToShop, false);
  assert.equal(hiddenDiamond.meta.currency, 'diamond');
  assert.equal(hiddenDiamond.meta.shopTab, 'machine');
});

test('resolveStudioShopTab maps categories, currencies, and overrides accurately', () => {
  assert.equal(resolveStudioShopTab({ category: 'decor' }), 'deco');
  assert.equal(resolveStudioShopTab({ category: 'building' }), 'machine');
  assert.equal(resolveStudioShopTab({ category: 'crop' }), 'farm');
  assert.equal(resolveStudioShopTab({ category: 'decor', currency: 'diamond' }), 'diamond');
  assert.equal(resolveStudioShopTab({ category: 'decor', shopTab: 'orchard' }), 'orchard');
  assert.equal(resolveStudioShopTab({ category: 'building', currency: 'diamond', shopTab: 'machine' }), 'diamond');
});

test('getPublishedStudioShopItems excludes hidden items and keeps published eventOnly items', () => {
  const templates = createStudioTemplates();
  const hidden = {
    ...templates[0],
    id: 'hidden_item',
    meta: { ...templates[0].meta, publishedToShop: false },
  };
  const eventPublished = {
    ...templates[1],
    id: 'event_item',
    meta: { ...templates[1].meta, eventOnly: true, publishedToShop: true },
  };
  const result = getPublishedStudioShopItems([hidden, eventPublished]);
  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'event_item');

  const starterPublished = getPublishedStudioShopItems(templates);
  assert.ok(starterPublished.some((t) => t.id === 'tpl_crystal_lantern'));
  assert.equal(starterPublished.some((t) => t.id === 'tpl_blank_cube'), false);
});

test('buildPlaceableDefFromStudioAsset converts metadata to valid shop definition', () => {
  const tpl = createStudioTemplates()[0];
  const asset = {
    ...tpl,
    id: 'custom_fountain',
    meta: {
      ...tpl.meta,
      nameTh: 'น้ำพุทดสอบ',
      nameEn: 'Test Fountain',
      buyPrice: 320,
      currency: 'diamond' as const,
      shopTab: 'diamond' as const,
      footprint: [2, 3] as [number, number],
      unlockLevel: 9,
      publishedToShop: true,
    },
  };
  const def = buildPlaceableDefFromStudioAsset(asset);
  assert.equal(def.kind, 'studio:custom_fountain');
  assert.equal(def.name, 'น้ำพุทดสอบ');
  assert.equal(def.nameEn, 'Test Fountain');
  assert.equal(def.cost, 320);
  assert.equal(def.currency, 'diamond');
  assert.equal(def.shopTab, 'deco');
  assert.equal(def.width, 2);
  assert.equal(def.depth, 3);
  assert.equal(def.unlockLevel, 9);
  assert.equal(def.isStudioCustom, true);
  assert.equal(def.studioAssetId, 'custom_fountain');
});

