import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  Box,
  Camera,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Code2,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FolderOpen,
  Grid3x3,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Lock,
  Move,
  Paintbrush,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Rotate3d,
  RotateCcw,
  Save,
  Scaling,
  Search,
  Sparkles,
  Store,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  Wand2,
} from 'lucide-react';
import { PLACEABLES } from '../../game/data';
import { PlaceableKind } from '../../game/types';
import {
  STUDIO_CATEGORIES,
  STUDIO_COMPOUND_PROPS,
  STUDIO_MATERIAL_PRESETS,
  STUDIO_PALETTE_THEMES,
  STUDIO_PRIMITIVE_LIST,
  STUDIO_SHOP_TAB_LABELS,
  STUDIO_TEXTURE_PATTERNS,
  StudioAsset,
  StudioCompoundPropId,
  StudioFarmPlacement,
  StudioItemCategory,
  StudioMaterialPreset,
  StudioPart,
  StudioPrimitiveType,
  StudioShadingMode,
  StudioShopTab,
  StudioTexturePattern,
  applyPaletteThemeToAsset,
  centerEntireAssetXZ,
  checkStudioAssetHealth,
  clonePartWithNewId,
  createCompoundPropParts,
  createStudioPart,
  createStudioTemplates,
  deleteStudioAsset,
  duplicateStudioAsset,
  exportStudioBundleJson,
  fitAssetToFootprint,
  generateLinearArray,
  generateRadialArray,
  generateTypeScriptModelCode,
  groundEntireAssetToZero,
  importStudioBundleJson,
  loadStudioAssets,
  loadStudioFarmPlacements,
  makeStudioId,
  mirrorStudioPart,
  resolveStudioShopTab,
  rotateEntireAssetY,
  saveStudioAssets,
  scaleEntireAsset,
  slugifyStudioId,
  upsertStudioAsset,
} from '../../shared/studioAssets';
import { AdminLang } from './adminI18n';
import {
  StudioCameraPreset,
  StudioStats,
  StudioTransformMode,
  StudioTransformSpace,
  StudioViewport3D,
  StudioViewportBg,
  StudioViewportHandle,
} from './StudioViewport3D';
import { StudioDocWiki } from './StudioDocWiki';
import {
  deleteExternalModelRecord,
  importExternalModelFiles,
} from '../../game/studioModelStore';
import {
  computeExternalModelFit,
  formatBytesCompact,
  getModelBudgetHealth,
  MODEL_ACCEPT_ATTRIBUTE,
} from '../../shared/studioModelSpecs';

type StudioSubTab = 'builder' | 'item' | 'library' | 'inspect' | 'code' | 'wiki';
type LeftPanelTab = 'outliner' | 'add';
type RightPanelTab = 'transform' | 'material' | 'fx';
type ShopVisibilityFilter = 'all' | 'published' | 'hidden';

type MaterialClipboard = Pick<
  StudioPart,
  | 'materialPreset'
  | 'texturePattern'
  | 'textureRepeat'
  | 'color'
  | 'roughness'
  | 'metalness'
  | 'emissive'
  | 'emissiveIntensity'
  | 'opacity'
  | 'transparent'
  | 'flatShading'
  | 'wireframe'
>;

export interface AdminStudioTabProps {
  lang: AdminLang;
  onSpawnStudioInFarm?: (asset: StudioAsset) => { ok: boolean; msg: string };
  onClearStudioInFarm?: () => void;
  onSyncStudioInFarm?: () => void;
  onUpdateStudioPlacement?: (
    placementId: string,
    patch: Partial<Pick<StudioFarmPlacement, 'gx' | 'gz' | 'rotationDeg' | 'scale'>>
  ) => void;
  onRemoveStudioPlacement?: (placementId: string) => void;
  onFocusStudioPlacement?: (placementId: string) => void;
  onOpenShopTab?: (tab: 'deco' | 'diamond' | 'machine' | 'farm' | 'orchard' | 'all') => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}

function cloneAsset(a: StudioAsset): StudioAsset {
  return {
    ...a,
    meta: {
      ...a.meta,
      footprint: [...a.meta.footprint] as [number, number],
      tags: [...a.meta.tags],
      recipe: (a.meta.recipe || []).map((r) => ({ ...r })),
    },
    parts: a.parts.map((p) => ({
      ...p,
      position: [...p.position] as [number, number, number],
      rotationDeg: [...p.rotationDeg] as [number, number, number],
      scale: [...p.scale] as [number, number, number],
      anim: p.anim ? { ...p.anim } : undefined,
      light: p.light ? { ...p.light } : undefined,
    })),
    externalModel: a.externalModel
      ? {
          ...a.externalModel,
          originalSize: [...a.externalModel.originalSize] as [number, number, number],
          fittedSize: [...a.externalModel.fittedSize] as [number, number, number],
          offset: [...a.externalModel.offset] as [number, number, number],
          rotationOffsetDeg: [...a.externalModel.rotationOffsetDeg] as [number, number, number],
        }
      : undefined,
  };
}

function getShopTabLabel(tab: StudioShopTab, en: boolean): string {
  const found = STUDIO_SHOP_TAB_LABELS.find((t) => t.id === tab);
  return found ? (en ? found.labelEn : found.labelTh) : tab;
}

function getCategoryLabel(cat: StudioItemCategory, en: boolean): string {
  const found = STUDIO_CATEGORIES.find((c) => c.id === cat);
  return found ? (en ? found.labelEn : found.labelTh) : cat;
}

export const AdminStudioTab: React.FC<AdminStudioTabProps> = ({
  lang,
  onSpawnStudioInFarm,
  onClearStudioInFarm,
  onSyncStudioInFarm,
  onUpdateStudioPlacement,
  onRemoveStudioPlacement,
  onFocusStudioPlacement,
  onOpenShopTab,
  onToast,
}) => {
  const en = lang === 'en';
  const viewportRef = useRef<StudioViewportHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const externalModelInputRef = useRef<HTMLInputElement | null>(null);
  const [importingModel, setImportingModel] = useState(false);

  const [assets, setAssets] = useState<StudioAsset[]>(() => loadStudioAssets());
  const [activeAsset, setActiveAsset] = useState<StudioAsset>(() => {
    const initial = loadStudioAssets();
    return cloneAsset(initial[0] || createStudioTemplates()[0]);
  });
  const [selectedPartId, setSelectedPartId] = useState<string | null>(() => {
    const initial = loadStudioAssets();
    return initial[0]?.parts[0]?.id || null;
  });
  const [subTab, setSubTab] = useState<StudioSubTab>('builder');
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('outliner');
  const [rightTab, setRightTab] = useState<RightPanelTab>('transform');
  const [dirty, setDirty] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const [past, setPast] = useState<StudioAsset[]>([]);
  const [future, setFuture] = useState<StudioAsset[]>([]);

  const [transformMode, setTransformMode] = useState<StudioTransformMode>('translate');
  const [transformSpace, setTransformSpace] = useState<StudioTransformSpace>('world');
  const [snapStep, setSnapStep] = useState<number>(0.1);
  const [showGrid, setShowGrid] = useState(true);
  const [showAxes, setShowAxes] = useState(true);
  const [shadingMode, setShadingMode] = useState<StudioShadingMode>('shaded');
  const [explodedAmount, setExplodedAmount] = useState(0);
  const [exposure, setExposure] = useState(1.1);
  const [autoRotate, setAutoRotate] = useState(false);
  const [animatePreview, setAnimatePreview] = useState(true);
  const [bgPreset, setBgPreset] = useState<StudioViewportBg>('studio_dark');
  const [stats, setStats] = useState<StudioStats>({
    partCount: 0,
    triangles: 0,
    boundsSize: [0, 0, 0],
    minY: 0,
    lightCount: 0,
  });

  const [outlinerFilter, setOutlinerFilter] = useState('');
  const [matClipboard, setMatClipboard] = useState<MaterialClipboard | null>(null);
  const [arrayCount, setArrayCount] = useState(3);
  const [arrayStepX, setArrayStepX] = useState(0.6);
  const [arrayStepY, setArrayStepY] = useState(0);
  const [arrayStepZ, setArrayStepZ] = useState(0);
  const [radialCount, setRadialCount] = useState(6);
  const [radialRadius, setRadialRadius] = useState(0.8);

  const placeableKeys = useMemo(() => Object.keys(PLACEABLES) as PlaceableKind[], []);
  const [inspectKind, setInspectKind] = useState<PlaceableKind>(placeableKeys[0] || 'barn');
  const [inspectSearch, setInspectSearch] = useState('');

  const [libSearch, setLibSearch] = useState('');
  const [libCat, setLibCat] = useState<'all' | StudioItemCategory>('all');
  const [libShopFilter, setLibShopFilter] = useState<ShopVisibilityFilter>('all');
  const [confirmDeleteAssetId, setConfirmDeleteAssetId] = useState<string | null>(null);
  const [farmPlacements, setFarmPlacements] = useState<StudioFarmPlacement[]>(() =>
    loadStudioFarmPlacements()
  );

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [importText, setImportText] = useState('');
  const [tagDraft, setTagDraft] = useState('');
  const [recipeIdDraft, setRecipeIdDraft] = useState('wood_plank');
  const [recipeQtyDraft, setRecipeQtyDraft] = useState(2);

  const selectedPart = useMemo(
    () => activeAsset.parts.find((p) => p.id === selectedPartId) || null,
    [activeAsset.parts, selectedPartId]
  );

  const healthIssues = useMemo(() => checkStudioAssetHealth(activeAsset), [activeAsset]);
  const generatedCode = useMemo(() => generateTypeScriptModelCode(activeAsset), [activeAsset]);
  const bundleJson = useMemo(() => exportStudioBundleJson(assets), [assets]);

  const activeIsPublished = activeAsset.meta.publishedToShop !== false;
  const activeCurrency: 'coin' | 'diamond' = activeAsset.meta.currency === 'diamond' ? 'diamond' : 'coin';
  const activeShopTab = resolveStudioShopTab(activeAsset.meta);

  const commitChange = useCallback(
    (updater: (prev: StudioAsset) => StudioAsset, recordUndo = true) => {
      setActiveAsset((prev) => {
        if (recordUndo) {
          setPast((p) => [...p.slice(-39), cloneAsset(prev)]);
          setFuture([]);
        }
        const next = updater(cloneAsset(prev));
        next.updatedAtMs = Date.now();
        return next;
      });
      setDirty(true);
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [cloneAsset(activeAsset), ...f.slice(0, 39)]);
      setActiveAsset(previous);
      setDirty(true);
      return p.slice(0, -1);
    });
  }, [activeAsset]);

  const handleRedo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p.slice(-39), cloneAsset(activeAsset)]);
      setActiveAsset(next);
      setDirty(true);
      return f.slice(1);
    });
  }, [activeAsset]);

  const persistActiveAsset = useCallback(
    (withThumb = true): StudioAsset => {
      let thumb = activeAsset.thumbnailDataUrl;
      if (withThumb && subTab === 'builder' && viewportRef.current) {
        thumb = viewportRef.current.captureThumbnail() || thumb;
      }
      const nextAsset: StudioAsset = {
        ...activeAsset,
        thumbnailDataUrl: thumb,
        updatedAtMs: Date.now(),
      };
      const updated = upsertStudioAsset(assets, nextAsset);
      setAssets(updated);
      setActiveAsset(cloneAsset(nextAsset));
      setDirty(false);
      onSyncStudioInFarm?.();
      return nextAsset;
    },
    [activeAsset, assets, onSyncStudioInFarm, subTab]
  );

  const handleSaveAsset = useCallback(
    (withThumb = true) => {
      const saved = persistActiveAsset(withThumb);
      const tabName = getShopTabLabel(resolveStudioShopTab(saved.meta), en);
      const published = saved.meta.publishedToShop !== false;
      onToast(
        en
          ? published
            ? `Saved "${saved.meta.nameEn}" — live in ${tabName} shop`
            : `Saved "${saved.meta.nameEn}" (hidden from shop)`
          : published
            ? `บันทึก "${saved.meta.nameTh}" แล้ว — แสดงในแท็บ "${tabName}"`
            : `บันทึก "${saved.meta.nameTh}" แล้ว (ซ่อนจากร้านค้า)`,
        'ok'
      );
    },
    [en, onToast, persistActiveAsset]
  );

  const handleSaveAndOpenShop = useCallback(() => {
    const saved = persistActiveAsset(true);
    const targetTab = resolveStudioShopTab(saved.meta);
    if (saved.meta.publishedToShop === false) {
      onToast(
        en
          ? 'Item is hidden from shop. Enable "Show in Shop" to list it.'
          : 'ไอเทมนี้ถูกซ่อนไว้ เปิดสวิตช์ "เปิดขายในร้านค้าผู้เล่น" เพื่อให้แสดงในร้าน',
        'warn'
      );
    }
    onOpenShopTab?.(targetTab);
  }, [en, onOpenShopTab, onToast, persistActiveAsset]);

  const handleCaptureThumbnail = useCallback(() => {
    const thumb = viewportRef.current?.captureThumbnail();
    if (!thumb) {
      onToast(
        en ? 'Open 3D Builder to capture thumbnail' : 'สลับไปหน้าปั้นโมเดล 3D เพื่อถ่ายภาพปก',
        'warn'
      );
      return;
    }
    const nextAsset = { ...activeAsset, thumbnailDataUrl: thumb, updatedAtMs: Date.now() };
    setActiveAsset(nextAsset);
    setAssets(upsertStudioAsset(assets, nextAsset));
    setDirty(false);
    onToast(en ? 'Thumbnail captured!' : 'ถ่ายภาพปกโมเดลเรียบร้อย!', 'gold');
  }, [activeAsset, assets, en, onToast]);

  const handleNewAsset = useCallback(() => {
    const tpl = cloneAsset(
      createStudioTemplates().find((t) => t.id === 'tpl_blank_cube') || createStudioTemplates()[0]
    );
    tpl.id = makeStudioId('asset');
    tpl.meta.slug = `custom_${Math.random().toString(36).slice(2, 6)}`;
    tpl.meta.nameTh = 'ไอเทมใหม่';
    tpl.meta.nameEn = 'New Item';
    tpl.meta.publishedToShop = true;
    tpl.meta.currency = 'coin';
    tpl.meta.shopTab = 'deco';
    tpl.createdAtMs = Date.now();
    tpl.updatedAtMs = Date.now();
    setPast([]);
    setFuture([]);
    setActiveAsset(tpl);
    setSelectedPartId(tpl.parts[0]?.id || null);
    setExplodedAmount(0);
    setLeftTab('add');
    setDirty(true);
    setSubTab('builder');
  }, []);

  const handleLoadAsset = useCallback((asset: StudioAsset) => {
    const copy = cloneAsset(asset);
    setPast([]);
    setFuture([]);
    setActiveAsset(copy);
    setSelectedPartId(copy.parts[0]?.id || null);
    setExplodedAmount(0);
    setDirty(false);
    setSubTab('builder');
  }, []);

  const handleQuickSelectAsset = useCallback(
    (id: string) => {
      const target = assets.find((a) => a.id === id);
      if (!target) return;
      const copy = cloneAsset(target);
      setPast([]);
      setFuture([]);
      setActiveAsset(copy);
      setSelectedPartId(copy.parts[0]?.id || null);
      setExplodedAmount(0);
      setDirty(false);
    },
    [assets]
  );

  const handleDuplicateAsset = useCallback(
    (source: StudioAsset) => {
      const copy = duplicateStudioAsset(source);
      const next = upsertStudioAsset(assets, copy);
      setAssets(next);
      setActiveAsset(cloneAsset(copy));
      setSelectedPartId(copy.parts[0]?.id || null);
      setDirty(false);
      onToast(en ? 'Asset duplicated' : 'คัดลอกโมเดลเรียบร้อย', 'ok');
    },
    [assets, en, onToast]
  );

  const handleToggleLibraryShop = useCallback(
    (item: StudioAsset) => {
      const nextPublished = item.meta.publishedToShop === false;
      const updatedItem: StudioAsset = {
        ...item,
        meta: { ...item.meta, publishedToShop: nextPublished },
        updatedAtMs: Date.now(),
      };
      const nextAssets = upsertStudioAsset(assets, updatedItem);
      setAssets(nextAssets);
      if (activeAsset.id === item.id) {
        setActiveAsset(cloneAsset(updatedItem));
      }
      onToast(
        en
          ? nextPublished
            ? `"${item.meta.nameEn}" is now visible in shop`
            : `"${item.meta.nameEn}" hidden from shop`
          : nextPublished
            ? `เปิดขาย "${item.meta.nameTh}" ในร้านค้าแล้ว`
            : `ซ่อน "${item.meta.nameTh}" จากร้านค้าแล้ว`,
        nextPublished ? 'ok' : 'warn'
      );
    },
    [activeAsset.id, assets, en, onToast]
  );

  const handleDeleteAsset = useCallback(
    (id: string) => {
      const next = deleteStudioAsset(assets, id);
      const finalList = next.length > 0 ? next : createStudioTemplates();
      if (next.length === 0) saveStudioAssets(finalList);
      setAssets(finalList);
      setConfirmDeleteAssetId(null);
      if (activeAsset.id === id) {
        const fallback = cloneAsset(finalList[0]);
        setActiveAsset(fallback);
        setSelectedPartId(fallback.parts[0]?.id || null);
        setDirty(false);
      }
      onSyncStudioInFarm?.();
      onToast(en ? 'Asset deleted' : 'ลบโมเดลออกจากคลังแล้ว', 'warn');
    },
    [activeAsset.id, assets, en, onSyncStudioInFarm, onToast]
  );

  const handleAddPart = useCallback(
    (type: StudioPrimitiveType) => {
      const part = createStudioPart(type, {
        name: `${STUDIO_PRIMITIVE_LIST.find((p) => p.type === type)?.labelEn || type} ${activeAsset.parts.length + 1}`,
        position: [0, 0.5 + Math.min(2, activeAsset.parts.length * 0.08), 0],
      });
      commitChange((prev) => ({ ...prev, parts: [...prev.parts, part] }));
      setSelectedPartId(part.id);
    },
    [activeAsset.parts.length, commitChange]
  );

  const handleAddCompoundProp = useCallback(
    (propId: StudioCompoundPropId) => {
      const added = createCompoundPropParts(propId, 0);
      commitChange((prev) => ({ ...prev, parts: [...prev.parts, ...added].slice(0, 120) }));
      if (added[0]) setSelectedPartId(added[0].id);
      onToast(
        en ? `Added ${added.length} prop parts` : `เพิ่มชุดชิ้นส่วนสำเร็จรูป ${added.length} ชิ้น`,
        'ok'
      );
    },
    [commitChange, en, onToast]
  );

  const handleDuplicatePart = useCallback(
    (partId: string) => {
      const src = activeAsset.parts.find((p) => p.id === partId);
      if (!src) return;
      const copy = clonePartWithNewId(src, [0.35, 0, 0], ' Copy');
      commitChange((prev) => ({ ...prev, parts: [...prev.parts, copy] }));
      setSelectedPartId(copy.id);
    },
    [activeAsset.parts, commitChange]
  );

  const handleMirrorPart = useCallback(
    (axis: 'x' | 'z') => {
      if (!selectedPart) return;
      const mir = mirrorStudioPart(selectedPart, axis);
      commitChange((prev) => ({ ...prev, parts: [...prev.parts, mir] }));
      setSelectedPartId(mir.id);
      onToast(
        en ? `Mirrored part on ${axis.toUpperCase()}` : `สร้างคู่สมมาตรแกน ${axis.toUpperCase()} แล้ว`,
        'ok'
      );
    },
    [commitChange, en, onToast, selectedPart]
  );

  const handleLinearArray = useCallback(() => {
    if (!selectedPart) return;
    const copies = generateLinearArray(selectedPart, arrayCount, [arrayStepX, arrayStepY, arrayStepZ]);
    commitChange((prev) => ({ ...prev, parts: [...prev.parts, ...copies].slice(0, 120) }));
    onToast(
      en ? `Created ${copies.length} linear copies` : `สร้างแถวซ้ำ ${copies.length} ชิ้นแล้ว`,
      'gold'
    );
  }, [arrayCount, arrayStepX, arrayStepY, arrayStepZ, commitChange, en, onToast, selectedPart]);

  const handleRadialArray = useCallback(() => {
    if (!selectedPart) return;
    const copies = generateRadialArray(selectedPart, radialCount, radialRadius);
    commitChange((prev) => ({ ...prev, parts: [...prev.parts, ...copies].slice(0, 120) }));
    onToast(
      en ? `Created ${copies.length} radial copies` : `เรียงวงกลมเพิ่ม ${copies.length} ชิ้นแล้ว`,
      'gold'
    );
  }, [commitChange, en, onToast, radialCount, radialRadius, selectedPart]);

  const handleDeletePart = useCallback(
    (partId: string) => {
      if (activeAsset.parts.length <= 1) {
        onToast(
          en ? 'Keep at least 1 part in the model' : 'ต้องมีอย่างน้อย 1 ชิ้นส่วนในโมเดล',
          'warn'
        );
        return;
      }
      commitChange((prev) => ({ ...prev, parts: prev.parts.filter((p) => p.id !== partId) }));
      setSelectedPartId((cur) => {
        if (cur !== partId) return cur;
        const remaining = activeAsset.parts.filter((p) => p.id !== partId);
        return remaining[0]?.id || null;
      });
    },
    [activeAsset.parts, commitChange, en, onToast]
  );

  const handleMovePartOrder = useCallback(
    (partId: string, dir: -1 | 1) => {
      commitChange((prev) => {
        const idx = prev.parts.findIndex((p) => p.id === partId);
        const swap = idx + dir;
        if (idx < 0 || swap < 0 || swap >= prev.parts.length) return prev;
        const copy = [...prev.parts];
        const tmp = copy[idx];
        copy[idx] = copy[swap];
        copy[swap] = tmp;
        return { ...prev, parts: copy };
      });
    },
    [commitChange]
  );

  const updateSelectedPart = useCallback(
    (patch: Partial<StudioPart>, recordUndo = true) => {
      if (!selectedPartId) return;
      commitChange(
        (prev) => ({
          ...prev,
          parts: prev.parts.map((p) => (p.id === selectedPartId ? { ...p, ...patch } : p)),
        }),
        recordUndo
      );
    },
    [commitChange, selectedPartId]
  );

  const handleTransformPart = useCallback(
    (
      partId: string,
      next: {
        position: [number, number, number];
        rotationDeg: [number, number, number];
        scale: [number, number, number];
      }
    ) => {
      commitChange((prev) => ({
        ...prev,
        parts: prev.parts.map((p) => (p.id === partId ? { ...p, ...next } : p)),
      }));
    },
    [commitChange]
  );

  const handleApplyMaterialPreset = useCallback(
    (presetId: StudioMaterialPreset) => {
      const preset = STUDIO_MATERIAL_PRESETS[presetId];
      updateSelectedPart({
        materialPreset: presetId,
        texturePattern: preset.texturePattern,
        color: preset.color,
        roughness: preset.roughness,
        metalness: preset.metalness,
        emissive: preset.emissive,
        emissiveIntensity: preset.emissiveIntensity,
        opacity: preset.opacity,
        transparent: preset.transparent,
        flatShading: preset.flatShading,
      });
    },
    [updateSelectedPart]
  );

  const handleCopyMaterial = () => {
    if (!selectedPart) return;
    setMatClipboard({
      materialPreset: selectedPart.materialPreset,
      texturePattern: selectedPart.texturePattern,
      textureRepeat: selectedPart.textureRepeat,
      color: selectedPart.color,
      roughness: selectedPart.roughness,
      metalness: selectedPart.metalness,
      emissive: selectedPart.emissive,
      emissiveIntensity: selectedPart.emissiveIntensity,
      opacity: selectedPart.opacity,
      transparent: selectedPart.transparent,
      flatShading: selectedPart.flatShading,
      wireframe: selectedPart.wireframe,
    });
    onToast(en ? 'Material copied' : 'คัดลอกวัสดุแล้ว', 'ok');
  };

  const handlePasteMaterial = () => {
    if (!matClipboard || !selectedPart) return;
    updateSelectedPart({ ...matClipboard });
    onToast(en ? 'Material pasted' : 'วางวัสดุลงชิ้นส่วนนี้แล้ว', 'ok');
  };

  const handleGroundPart = useCallback(() => {
    if (!selectedPart) return;
    const halfH = Math.max(0.02, selectedPart.scale[1] * 0.5);
    updateSelectedPart({
      position: [selectedPart.position[0], Number(halfH.toFixed(3)), selectedPart.position[2]],
    });
  }, [selectedPart, updateSelectedPart]);

  const handleSpawnInFarm = useCallback(
    (targetAsset: StudioAsset) => {
      const saved = upsertStudioAsset(assets, targetAsset);
      setAssets(saved);
      setDirty(false);
      if (!onSpawnStudioInFarm) {
        onToast(en ? 'Farm engine not ready' : 'เอนจินฟาร์มยังไม่พร้อมใช้งาน', 'warn');
        return;
      }
      const res = onSpawnStudioInFarm(targetAsset);
      setFarmPlacements(loadStudioFarmPlacements());
      onToast(res.msg, res.ok ? 'gold' : 'warn');
    },
    [assets, en, onSpawnStudioInFarm, onToast]
  );

  const handleClearFarmPreviews = useCallback(() => {
    onClearStudioInFarm?.();
    setFarmPlacements([]);
    onToast(
      en ? 'Cleared Studio preview props from farm' : 'ล้างโมเดลทดสอบทั้งหมดออกจากฟาร์มแล้ว',
      'ok'
    );
  }, [en, onClearStudioInFarm, onToast]);

  const handleUpdatePlacement = (
    id: string,
    patch: Partial<Pick<StudioFarmPlacement, 'gx' | 'gz' | 'rotationDeg' | 'scale'>>
  ) => {
    onUpdateStudioPlacement?.(id, patch);
    setFarmPlacements(loadStudioFarmPlacements());
  };

  const handleRemovePlacement = (id: string) => {
    onRemoveStudioPlacement?.(id);
    setFarmPlacements(loadStudioFarmPlacements());
    onToast(en ? 'Removed prop from farm' : 'นำโมเดลทดสอบชิ้นนี้ออกจากฟาร์มแล้ว', 'ok');
  };

  const handleQuickFixIssue = useCallback(
    (code: string) => {
      if (code === 'floating' || code === 'sinking') {
        commitChange((prev) => groundEntireAssetToZero(prev));
        onToast(en ? 'Grounded model to Y=0' : 'วางโมเดลติดพื้นเรียบร้อย', 'ok');
      } else if (code === 'overflow_footprint') {
        commitChange((prev) => fitAssetToFootprint(prev));
        onToast(en ? 'Scaled model to fit footprint' : 'ปรับขนาดให้พอดีช่องเรียบร้อย', 'ok');
      } else if (code === 'economy_arb') {
        commitChange((prev) => ({
          ...prev,
          meta: { ...prev.meta, sellPrice: Math.floor(prev.meta.buyPrice * 0.5) },
        }));
        onToast(en ? 'Set sell price to 50% of buy price' : 'ปรับราคาขายเป็น 50% ของราคาซื้อแล้ว', 'ok');
      }
    },
    [commitChange, en, onToast]
  );

  const downloadFile = (filename: string, content: Blob | string, mime: string) => {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const runRealExport = async (kind: 'glb' | 'gltf' | 'obj' | 'stl' | 'png') => {
    if (!viewportRef.current) {
      onToast(
        en
          ? 'Switch to 3D Builder tab first to export 3D files'
          : 'กรุณาเปิดหน้า "ปั้นโมเดล 3D" ก่อนส่งออกไฟล์ 3D',
        'warn'
      );
      return;
    }
    setExportBusy(true);
    try {
      const slug = activeAsset.meta.slug || 'studio_model';
      if (kind === 'glb') {
        const blob = await viewportRef.current.exportGlb();
        downloadFile(`${slug}.glb`, blob, 'model/gltf-binary');
        onToast(en ? `Exported ${slug}.glb!` : `ส่งออกไฟล์ ${slug}.glb สำเร็จ!`, 'gold');
      } else if (kind === 'gltf') {
        const json = await viewportRef.current.exportGltf();
        downloadFile(`${slug}.gltf`, json, 'model/gltf+json');
        onToast(en ? `Exported ${slug}.gltf!` : `ส่งออกไฟล์ ${slug}.gltf สำเร็จ!`, 'gold');
      } else if (kind === 'obj') {
        const obj = viewportRef.current.exportObj();
        downloadFile(`${slug}.obj`, obj, 'text/plain');
        onToast(en ? `Exported ${slug}.obj!` : `ส่งออกไฟล์ ${slug}.obj สำเร็จ!`, 'gold');
      } else if (kind === 'stl') {
        const stl = viewportRef.current.exportStl();
        downloadFile(`${slug}.stl`, stl, 'text/plain');
        onToast(en ? `Exported ${slug}.stl!` : `ส่งออกไฟล์ ${slug}.stl สำเร็จ!`, 'gold');
      } else if (kind === 'png') {
        const url = viewportRef.current.captureHighResPng();
        if (!url) throw new Error('Snapshot failed');
        const a = document.createElement('a');
        a.href = url;
        a.download = `${slug}-render.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        onToast(
          en ? `Saved ${slug}-render.png!` : `บันทึกภาพเรนเดอร์ ${slug}-render.png สำเร็จ!`,
          'gold'
        );
      }
    } catch (err) {
      onToast(
        en
          ? `Export failed: ${err instanceof Error ? err.message : 'unknown'}`
          : `ส่งออกไม่สำเร็จ: ${err instanceof Error ? err.message : 'unknown'}`,
        'warn'
      );
    } finally {
      setExportBusy(false);
    }
  };

  const copyText = (text: string, key: string, msg: string) => {
    navigator.clipboard?.writeText(text).then(
      () => {
        setCopiedKey(key);
        onToast(msg, 'ok');
        window.setTimeout(() => setCopiedKey(null), 1600);
      },
      () => onToast(en ? 'Clipboard unavailable' : 'ไม่สามารถคัดลอกได้', 'warn')
    );
  };

  const handleImportJson = (raw: string) => {
    const res = importStudioBundleJson(raw);
    if (!res.ok) {
      onToast(res.error || (en ? 'Invalid JSON' : 'ไฟล์ JSON ไม่ถูกต้อง'), 'warn');
      return;
    }
    let nextAssets = [...assets];
    for (const item of res.assets) {
      nextAssets = upsertStudioAsset(nextAssets, item);
    }
    setAssets(nextAssets);
    const first = cloneAsset(res.assets[0]);
    setActiveAsset(first);
    setSelectedPartId(first.parts[0]?.id || null);
    setDirty(false);
    setImportText('');
    onSyncStudioInFarm?.();
    onToast(
      en
        ? `Imported ${res.assets.length} Studio asset(s)!`
        : `นำเข้าโมเดลสำเร็จ ${res.assets.length} รายการ!`,
      'gold'
    );
  };

  useEffect(() => {
    if (subTab !== 'builder') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && e.shiftKey) {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveAsset(true);
      } else if (mod && e.key.toLowerCase() === 'd' && selectedPartId) {
        e.preventDefault();
        handleDuplicatePart(selectedPartId);
      } else if (e.key.toLowerCase() === 'w') {
        setTransformMode('translate');
      } else if (e.key.toLowerCase() === 'e') {
        setTransformMode('rotate');
      } else if (e.key.toLowerCase() === 'r') {
        setTransformMode('scale');
      } else if (e.key.toLowerCase() === 'q') {
        setTransformSpace((s) => (s === 'world' ? 'local' : 'world'));
      } else if (e.key.toLowerCase() === 'f') {
        viewportRef.current?.focusSelection();
      } else if (e.key === '1') {
        viewportRef.current?.setCameraPreset('front');
      } else if (e.key === '3') {
        viewportRef.current?.setCameraPreset('side');
      } else if (e.key === '7') {
        viewportRef.current?.setCameraPreset('top');
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedPartId) {
        e.preventDefault();
        handleDeletePart(selectedPartId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    subTab,
    selectedPartId,
    handleUndo,
    handleRedo,
    handleSaveAsset,
    handleDuplicatePart,
    handleDeletePart,
  ]);

  const filteredOutlinerParts = useMemo(() => {
    const q = outlinerFilter.trim().toLowerCase();
    return activeAsset.parts
      .map((part, idx) => ({ part, idx }))
      .filter(
        ({ part }) =>
          !q || part.name.toLowerCase().includes(q) || part.type.toLowerCase().includes(q)
      );
  }, [activeAsset.parts, outlinerFilter]);

  const filteredPlaceables = useMemo(() => {
    const q = inspectSearch.trim().toLowerCase();
    return placeableKeys.filter((k) => {
      if (!q) return true;
      const d = PLACEABLES[k];
      return (
        k.toLowerCase().includes(q) ||
        d.name.toLowerCase().includes(q) ||
        d.shopTab.toLowerCase().includes(q)
      );
    });
  }, [inspectSearch, placeableKeys]);

  const filteredLibrary = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    return assets.filter((a) => {
      if (libCat !== 'all' && a.meta.category !== libCat) return false;
      const isPub = a.meta.publishedToShop !== false;
      if (libShopFilter === 'published' && !isPub) return false;
      if (libShopFilter === 'hidden' && isPub) return false;
      if (!q) return true;
      return (
        a.meta.nameTh.toLowerCase().includes(q) ||
        a.meta.nameEn.toLowerCase().includes(q) ||
        a.meta.slug.toLowerCase().includes(q) ||
        a.meta.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [assets, libCat, libSearch, libShopFilter]);

  const publishedCount = useMemo(
    () => assets.filter((a) => a.meta.publishedToShop !== false).length,
    [assets]
  );

  const SUB_TABS: Array<{
    id: StudioSubTab;
    labelTh: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'builder', labelTh: 'ปั้นโมเดล 3D', labelEn: '3D Builder', icon: Box },
    { id: 'item', labelTh: 'ตั้งค่า & ร้านค้า', labelEn: 'Shop & Item', icon: Wand2 },
    { id: 'library', labelTh: `คลัง (${assets.length})`, labelEn: `Library (${assets.length})`, icon: FolderOpen },
    { id: 'inspect', labelTh: 'โมเดลเกม', labelEn: 'Game Models', icon: Layers },
    { id: 'code', labelTh: 'ส่งออก', labelEn: 'Export', icon: Code2 },
    { id: 'wiki', labelTh: 'Doc Wiki', labelEn: 'Doc Wiki', icon: BookOpen },
  ];

  const handleImportExternalModelFiles = useCallback(
    async (files: FileList | File[]) => {
      setImportingModel(true);
      try {
        const res = await importExternalModelFiles(files, activeAsset.meta.footprint, {
          autoFit: true,
          useTileScale: true,
        });
        const cleanBase = res.meta.fileName.replace(/\.[^.]+$/, '').slice(0, 40) || 'imported_model';
        const slug = slugifyStudioId(cleanBase);
        const now = Date.now();
        const nextAsset: StudioAsset = {
          id: makeStudioId('ext'),
          version: 1,
          meta: {
            ...activeAsset.meta,
            slug,
            nameTh: cleanBase,
            nameEn: cleanBase,
            publishedToShop: true,
          },
          parts: [createStudioPart('box', { name: 'ExternalProxy', position: [0, 0.5, 0], visible: false })],
          externalModel: res.meta,
          createdAtMs: now,
          updatedAtMs: now,
        };
        setPast((p) => [...p.slice(-24), cloneAsset(activeAsset)]);
        setFuture([]);
        setActiveAsset(nextAsset);
        setSelectedPartId(null);
        setDirty(true);
        setSubTab('builder');
        const nextList = upsertStudioAsset(assets, nextAsset);
        setAssets(nextList);
        saveStudioAssets(nextList);
        const health = getModelBudgetHealth(
          res.meta.triangles,
          res.meta.meshCount,
          res.meta.fileSizeBytes,
          nextAsset.meta.footprint
        );
        onToast(
          en
            ? `Imported .${res.meta.format} (${res.meta.triangles.toLocaleString()} tris) — ${health.labelEn}`
            : `นำเข้า .${res.meta.format} สำเร็จ (${res.meta.triangles.toLocaleString()} tris) — ${health.labelTh}`,
          health.level === 'error' ? 'warn' : 'ok'
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        onToast(msg, 'warn');
      } finally {
        setImportingModel(false);
      }
    },
    [activeAsset, assets, en, onToast]
  );

  const handleUpdateExternalModel = useCallback(
    (patch: {
      convertZUp?: boolean;
      autoFit?: boolean;
      manualScale?: number;
      colorTint?: string;
      useCustomTint?: boolean;
      reFitToFootprint?: boolean;
    }) => {
      const ext = activeAsset.externalModel;
      if (!ext) return;
      const nextConvertZ = patch.convertZUp ?? ext.convertZUp;
      const nextAutoFit = patch.reFitToFootprint ? true : patch.autoFit ?? ext.autoFit;
      const fit = computeExternalModelFit(
        [-ext.originalSize[0] / 2, 0, -ext.originalSize[2] / 2],
        ext.originalSize,
        activeAsset.meta.footprint,
        {
          autoFit: nextAutoFit,
          manualScale: patch.manualScale ?? ext.scaleFactor,
          useTileScale: true,
        }
      );
      const nextExt = {
        ...ext,
        convertZUp: nextConvertZ,
        rotationOffsetDeg: (nextConvertZ ? [-90, 0, 0] : [0, 0, 0]) as [number, number, number],
        autoFit: nextAutoFit,
        scaleFactor: patch.manualScale !== undefined && !nextAutoFit ? patch.manualScale : fit.scaleFactor,
        fittedSize: fit.fittedSize,
        offset: fit.offset,
        colorTint: patch.colorTint ?? ext.colorTint,
        useCustomTint: patch.useCustomTint ?? ext.useCustomTint,
      };
      const updated = { ...activeAsset, externalModel: nextExt, updatedAtMs: Date.now() };
      setActiveAsset(updated);
      setDirty(true);
    },
    [activeAsset]
  );

  const handleClearExternalModel = useCallback(async () => {
    const ext = activeAsset.externalModel;
    if (!ext) return;
    await deleteExternalModelRecord(ext.storageKey);
    const updated: StudioAsset = {
      ...activeAsset,
      externalModel: undefined,
      parts:
        activeAsset.parts.length > 0 && activeAsset.parts.some((p) => p.visible)
          ? activeAsset.parts
          : [createStudioPart('rounded_box', { name: 'Base Block', position: [0, 0.5, 0] })],
      updatedAtMs: Date.now(),
    };
    setActiveAsset(updated);
    setSelectedPartId(updated.parts[0]?.id || null);
    setDirty(true);
    onToast(en ? 'Switched back to primitive Studio builder' : 'สลับกลับเป็นโหมดปั้นชิ้นส่วนปกติแล้ว', 'ok');
  }, [activeAsset, en, onToast]);

  const assetsById = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const groundStatus = Math.abs(stats.minY) <= 0.05 ? 'ok' : stats.minY > 0.05 ? 'float' : 'sink';
  const activeInLibrary = assetsById.has(activeAsset.id);

  return (
    <div className="space-y-3" data-testid="admin-studio-tab">
      {/* Unified Workspace Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-2.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Sub-navigation Tabs */}
          <div className="inline-flex rounded-md bg-slate-100 p-0.5 gap-0.5 overflow-x-auto max-w-full">
            {SUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`studio-subtab-${tab.id}`}
                  onClick={() => setSubTab(tab.id)}
                  className={`px-2.5 py-1.5 rounded text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {en ? tab.labelEn : tab.labelTh}
                </button>
              );
            })}
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-md border border-slate-200 overflow-hidden">
              <button
                type="button"
                onClick={handleUndo}
                disabled={past.length === 0}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="p-1.5 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-35 cursor-pointer border-r border-slate-200"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={future.length === 0}
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
                className="p-1.5 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-35 cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowHelp((v) => !v)}
              title={en ? 'Keyboard Shortcuts' : 'คีย์ลัด'}
              aria-label={en ? 'Keyboard Shortcuts' : 'คีย์ลัด'}
              className={`p-1.5 rounded border cursor-pointer ${
                showHelp
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              data-testid="studio-import-3d-btn"
              disabled={importingModel}
              onClick={() => externalModelInputRef.current?.click()}
              className="px-2.5 py-1.5 rounded border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-xs font-semibold text-indigo-800 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" />
              {importingModel
                ? en ? 'Importing...' : 'กำลังนำเข้า...'
                : en ? 'Import 3D' : 'นำเข้า 3D'}
            </button>
            <input
              ref={externalModelInputRef}
              type="file"
              multiple
              accept={MODEL_ACCEPT_ATTRIBUTE}
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void handleImportExternalModelFiles(e.target.files);
                }
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={handleNewAsset}
              className="px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {en ? 'New' : 'สร้างใหม่'}
            </button>
            <button
              type="button"
              data-testid="studio-save-btn"
              onClick={() => handleSaveAsset(true)}
              className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {en ? 'Save' : 'บันทึก'}
              {dirty ? <span className="text-amber-200">*</span> : null}
            </button>
            {onOpenShopTab ? (
              <button
                type="button"
                data-testid="studio-open-shop-btn"
                onClick={handleSaveAndOpenShop}
                className="px-2.5 py-1.5 rounded bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{en ? 'View in Shop' : 'ดูในร้านค้า'}</span>
              </button>
            ) : null}
            <button
              type="button"
              data-testid="studio-spawn-farm-btn"
              onClick={() => handleSpawnInFarm(activeAsset)}
              className="px-2.5 py-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{en ? 'Test in Farm' : 'วางทดสอบ'}</span>
            </button>
          </div>
        </div>

        {/* Active Asset Switcher Strip */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <label className="text-slate-500 whitespace-nowrap shrink-0" htmlFor="studio-asset-switcher">
              {en ? 'Active:' : 'กำลังแก้ไข:'}
            </label>
            <select
              id="studio-asset-switcher"
              value={activeInLibrary ? activeAsset.id : '__unsaved__'}
              onChange={(e) => {
                if (e.target.value !== '__unsaved__') handleQuickSelectAsset(e.target.value);
              }}
              className="px-2 py-1 rounded border border-slate-200 bg-slate-50 text-xs font-medium text-slate-900 min-w-[160px] max-w-[280px] truncate"
            >
              {!activeInLibrary ? (
                <option value="__unsaved__">
                  * {en ? activeAsset.meta.nameEn : activeAsset.meta.nameTh} ({en ? 'New' : 'ใหม่'})
                </option>
              ) : null}
              {assets.map((item) => (
                <option key={item.id} value={item.id}>
                  {en ? item.meta.nameEn : item.meta.nameTh} ({item.meta.footprint[0]}×{item.meta.footprint[1]})
                </option>
              ))}
            </select>
            <span className="hidden md:inline text-slate-500 truncate tabular-nums">
              {activeIsPublished
                ? `${en ? 'In Shop' : 'ขายในร้าน'} · ${getShopTabLabel(activeShopTab, en)} · ${activeAsset.meta.buyPrice.toLocaleString()} ${activeCurrency === 'diamond' ? (en ? 'Gems' : 'เพชร') : (en ? 'Coins' : 'เหรียญ')}`
                : en
                  ? 'Hidden from shop'
                  : 'ซ่อนจากร้านค้า'}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-slate-500 tabular-nums shrink-0">
            <span>
              {en ? `${publishedCount}/${assets.length} in shop` : `ขายอยู่ ${publishedCount}/${assets.length} รายการ`}
            </span>
            {dirty ? (
              <span className="text-amber-700 font-medium">
                {en ? '· Unsaved changes' : '· ยังไม่บันทึก'}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Shortcuts Help Bar */}
      {showHelp ? (
        <div className="bg-slate-900 text-slate-200 rounded-lg px-3 py-2 text-[11px] flex flex-wrap gap-x-4 gap-y-1">
          <span><kbd className="px-1 rounded bg-slate-700 font-mono">W</kbd> Move</span>
          <span><kbd className="px-1 rounded bg-slate-700 font-mono">E</kbd> Rotate</span>
          <span><kbd className="px-1 rounded bg-slate-700 font-mono">R</kbd> Scale</span>
          <span><kbd className="px-1 rounded bg-slate-700 font-mono">Q</kbd> World/Local</span>
          <span><kbd className="px-1 rounded bg-slate-700 font-mono">F</kbd> Focus</span>
          <span><kbd className="px-1 rounded bg-slate-700 font-mono">1/3/7</kbd> Front/Side/Top</span>
          <span><kbd className="px-1 rounded bg-slate-700 font-mono">Ctrl+Z/Y</kbd> Undo/Redo</span>
          <span><kbd className="px-1 rounded bg-slate-700 font-mono">Ctrl+D</kbd> Duplicate</span>
          <span><kbd className="px-1 rounded bg-slate-700 font-mono">Ctrl+S</kbd> Save</span>
          <span><kbd className="px-1 rounded bg-slate-700 font-mono">Del</kbd> Delete Part</span>
        </div>
      ) : null}

      {/* EXTERNAL IMPORTED MODEL CONTROLS BAR */}
      {subTab === 'builder' && activeAsset.externalModel ? (
        (() => {
          const ext = activeAsset.externalModel;
          const health = getModelBudgetHealth(
            ext.triangles,
            ext.meshCount,
            ext.fileSizeBytes,
            activeAsset.meta.footprint
          );
          return (
            <div className="bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-indigo-700 text-white font-mono text-[10px] font-bold uppercase">
                  .{ext.format}
                </span>
                <span className="font-bold text-indigo-950 truncate max-w-[180px]">{ext.fileName}</span>
                <span className="text-[11px] text-indigo-800 tabular-nums">
                  {formatBytesCompact(ext.fileSizeBytes)} · {ext.triangles.toLocaleString()} tris · {ext.meshCount} meshes
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    health.level === 'ok'
                      ? 'bg-emerald-100 text-emerald-800'
                      : health.level === 'warn'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {en ? health.labelEn : health.labelTh}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer bg-white px-2 py-1 rounded border border-indigo-200">
                  <input
                    type="checkbox"
                    checked={ext.convertZUp}
                    onChange={(e) => handleUpdateExternalModel({ convertZUp: e.target.checked })}
                  />
                  <span>Z→Y Up</span>
                </label>
                <label className="inline-flex items-center gap-1 text-[11px] text-slate-700 cursor-pointer bg-white px-2 py-1 rounded border border-indigo-200">
                  <input
                    type="checkbox"
                    checked={Boolean(ext.useCustomTint)}
                    onChange={(e) =>
                      handleUpdateExternalModel({
                        useCustomTint: e.target.checked,
                        colorTint: ext.colorTint || '#fde68a',
                      })
                    }
                  />
                  <span>{en ? 'Tint' : 'ย้อมสี'}</span>
                </label>
                {ext.useCustomTint ? (
                  <input
                    type="color"
                    value={ext.colorTint || '#fde68a'}
                    onChange={(e) => handleUpdateExternalModel({ colorTint: e.target.value })}
                    className="w-7 h-7 rounded border border-indigo-200 cursor-pointer"
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => handleUpdateExternalModel({ reFitToFootprint: true })}
                  className="px-2 py-1 rounded bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[11px] font-semibold cursor-pointer"
                >
                  {en ? 'Re-Fit Tile' : 'จัดพอดีช่อง'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleClearExternalModel()}
                  className="px-2 py-1 rounded bg-white hover:bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold cursor-pointer"
                >
                  {en ? 'Remove' : 'ถอดไฟล์'}
                </button>
              </div>
            </div>
          );
        })()
      ) : null}

      {/* 3D BUILDER & INSPECT SHARE LIVE VIEWPORT */}
      {subTab === 'builder' || subTab === 'inspect' ? (
        <div className="grid grid-cols-1 xl:grid-cols-[224px_minmax(0,1fr)_256px] gap-2.5 items-start">
          {/* LEFT PANEL */}
          {subTab === 'builder' ? (
            <aside className="bg-white border border-slate-200 rounded-lg overflow-hidden order-2 xl:order-1 flex flex-col">
              {/* Left panel 2-tab switcher */}
              <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 text-xs font-medium">
                <button
                  type="button"
                  data-testid="studio-left-outliner-tab"
                  onClick={() => setLeftTab('outliner')}
                  className={`py-2 px-2 cursor-pointer transition-colors ${
                    leftTab === 'outliner'
                      ? 'bg-white text-slate-900 border-b-2 border-slate-900'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {en ? `Parts (${activeAsset.parts.length})` : `ชิ้นส่วน (${activeAsset.parts.length})`}
                </button>
                <button
                  type="button"
                  data-testid="studio-left-add-tab"
                  onClick={() => setLeftTab('add')}
                  className={`py-2 px-2 cursor-pointer transition-colors ${
                    leftTab === 'add'
                      ? 'bg-white text-slate-900 border-b-2 border-slate-900'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {en ? '+ Add Shapes' : '+ เพิ่มรูปทรง'}
                </button>
              </div>

              {leftTab === 'outliner' ? (
                <div className="p-2.5 space-y-2 flex-1 flex flex-col">
                  <div className="flex items-center gap-1.5">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                      <input
                        value={outlinerFilter}
                        onChange={(e) => setOutlinerFilter(e.target.value)}
                        placeholder={en ? 'Filter parts...' : 'กรองชิ้นส่วน...'}
                        className="w-full pl-7 pr-2 py-1 rounded border border-slate-200 text-xs"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        commitChange((prev) => ({
                          ...prev,
                          parts: prev.parts.map((p) => ({ ...p, visible: true })),
                        }))
                      }
                      title={en ? 'Show all' : 'แสดงทั้งหมด'}
                      aria-label={en ? 'Show all' : 'แสดงทั้งหมด'}
                      className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        commitChange((prev) => ({
                          ...prev,
                          parts: prev.parts.map((p) => ({ ...p, locked: false })),
                        }))
                      }
                      title={en ? 'Unlock all' : 'ปลดล็อกทั้งหมด'}
                      aria-label={en ? 'Unlock all' : 'ปลดล็อกทั้งหมด'}
                      className="p-1.5 rounded border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1 max-h-[380px] overflow-y-auto pr-0.5 flex-1">
                    {filteredOutlinerParts.map(({ part, idx }) => {
                      const isSel = part.id === selectedPartId;
                      return (
                        <div
                          key={part.id}
                          onClick={() => setSelectedPartId(part.id)}
                          className={`flex items-center gap-1 px-2 py-1.5 rounded border text-xs cursor-pointer transition-colors ${
                            isSel
                              ? 'bg-sky-50 border-sky-400 text-sky-950 font-medium'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0 border border-black/20"
                            style={{ backgroundColor: part.color }}
                          />
                          <span className="flex-1 truncate text-[11px]">{part.name}</span>
                          {part.light?.enabled ? (
                            <Lightbulb className="w-3 h-3 text-amber-500 shrink-0" />
                          ) : null}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMovePartOrder(part.id, -1);
                            }}
                            disabled={idx === 0}
                            aria-label="Move up"
                            className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMovePartOrder(part.id, 1);
                            }}
                            disabled={idx === activeAsset.parts.length - 1}
                            aria-label="Move down"
                            className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              commitChange((prev) => ({
                                ...prev,
                                parts: prev.parts.map((p) =>
                                  p.id === part.id ? { ...p, visible: !p.visible } : p
                                ),
                              }));
                            }}
                            aria-label={part.visible ? 'Hide part' : 'Show part'}
                            className="p-0.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            {part.visible ? (
                              <Eye className="w-3 h-3" />
                            ) : (
                              <EyeOff className="w-3 h-3 text-slate-300" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              commitChange((prev) => ({
                                ...prev,
                                parts: prev.parts.map((p) =>
                                  p.id === part.id ? { ...p, locked: !p.locked } : p
                                ),
                              }));
                            }}
                            aria-label={part.locked ? 'Unlock part' : 'Lock part'}
                            className="p-0.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            {part.locked ? (
                              <Lock className="w-3 h-3 text-amber-600" />
                            ) : (
                              <Unlock className="w-3 h-3 text-slate-300" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    {selectedPart ? (
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => handleDuplicatePart(selectedPart.id)}
                          className="flex-1 px-2 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          {en ? 'Duplicate' : 'ทำสำเนา'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePart(selectedPart.id)}
                          aria-label={en ? 'Delete part' : 'ลบชิ้นส่วน'}
                          className="px-2.5 py-1.5 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-medium text-red-700 flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setLeftTab('add')}
                      className="w-full py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {en ? 'Add Primitive / Prop' : 'เพิ่มชิ้นส่วนใหม่'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-2.5 space-y-3 max-h-[505px] overflow-y-auto">
                  {/* Primitives */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-600">
                      {en
                        ? `Primitives (${STUDIO_PRIMITIVE_LIST.length})`
                        : `รูปทรงพื้นฐาน (${STUDIO_PRIMITIVE_LIST.length})`}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {STUDIO_PRIMITIVE_LIST.map((p) => (
                        <button
                          key={p.type}
                          type="button"
                          onClick={() => handleAddPart(p.type)}
                          className="px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-900 hover:text-white hover:border-slate-900 text-[11px] font-medium text-slate-700 transition-colors cursor-pointer truncate text-left"
                          title={en ? `Add ${p.labelEn}` : `เพิ่ม${p.labelTh}`}
                        >
                          + {en ? p.labelEn : p.labelTh}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Compound Prop Stamps */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-600">
                      {en ? 'Compound Props' : 'ชุดโมเดลสำเร็จรูป'}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {STUDIO_COMPOUND_PROPS.map((prop) => (
                        <button
                          key={prop.id}
                          type="button"
                          onClick={() => handleAddCompoundProp(prop.id)}
                          className="px-2 py-1.5 rounded border border-amber-200 bg-amber-50 hover:bg-amber-600 hover:text-white hover:border-amber-600 text-[11px] font-medium text-amber-900 transition-colors cursor-pointer truncate text-left"
                        >
                          + {en ? prop.labelEn : prop.labelTh}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Whole-Model Tools */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-600">
                      {en ? 'Whole-Model Tools' : 'จัดระเบียบทั้งโมเดล'}
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => commitChange((prev) => groundEntireAssetToZero(prev))}
                        className="px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium cursor-pointer"
                      >
                        {en ? 'Ground Y=0' : 'วางติดพื้น'}
                      </button>
                      <button
                        type="button"
                        onClick={() => commitChange((prev) => centerEntireAssetXZ(prev))}
                        className="px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium cursor-pointer"
                      >
                        {en ? 'Center XZ' : 'จัดกึ่งกลาง'}
                      </button>
                      <button
                        type="button"
                        onClick={() => commitChange((prev) => fitAssetToFootprint(prev))}
                        className="px-2 py-1.5 rounded border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-900 font-medium cursor-pointer"
                      >
                        {en ? 'Fit Footprint' : 'พอดีช่อง'}
                      </button>
                      <button
                        type="button"
                        onClick={() => commitChange((prev) => rotateEntireAssetY(prev, 90))}
                        className="px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium cursor-pointer"
                      >
                        {en ? 'Rotate +90°' : 'หมุน +90°'}
                      </button>
                      <button
                        type="button"
                        onClick={() => commitChange((prev) => scaleEntireAsset(prev, 0.85))}
                        className="px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium cursor-pointer font-mono"
                      >
                        ×0.85
                      </button>
                      <button
                        type="button"
                        onClick={() => commitChange((prev) => scaleEntireAsset(prev, 1.15))}
                        className="px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium cursor-pointer font-mono"
                      >
                        ×1.15
                      </button>
                    </div>
                  </div>

                  {/* Palette Themes */}
                  <div className="space-y-1.5 pt-2 border-t border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                      <Paintbrush className="w-3 h-3" />
                      {en ? 'Color Palette Theme' : 'ชุดสีด่วนทั้งโมเดล'}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {STUDIO_PALETTE_THEMES.map((theme) => (
                        <button
                          key={theme.id}
                          type="button"
                          onClick={() =>
                            commitChange((prev) => applyPaletteThemeToAsset(prev, theme.colors))
                          }
                          className="px-2 py-1.5 rounded border border-slate-200 hover:border-slate-900 text-[11px] flex items-center gap-1.5 cursor-pointer bg-white"
                        >
                          <span className="flex shrink-0">
                            {theme.colors.slice(0, 3).map((c) => (
                              <span
                                key={c}
                                className="w-2 h-2 rounded-full border border-black/15 -mr-0.5"
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </span>
                          <span className="truncate">{en ? theme.labelEn : theme.labelTh}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </aside>
          ) : (
            <section className="bg-white border border-slate-200 rounded-lg p-2.5 order-2 xl:order-1">
              <div className="text-xs font-semibold text-slate-700 mb-2">
                {en
                  ? `Built-in Models (${placeableKeys.length})`
                  : `โมเดลในเกมทั้งหมด (${placeableKeys.length})`}
              </div>
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  value={inspectSearch}
                  onChange={(e) => setInspectSearch(e.target.value)}
                  placeholder={en ? 'Search model...' : 'ค้นหาโมเดล...'}
                  className="w-full pl-7 pr-2 py-1.5 rounded border border-slate-200 text-xs"
                />
              </div>
              <div className="space-y-1 max-h-[460px] overflow-y-auto pr-0.5">
                {filteredPlaceables.map((key) => {
                  const def = PLACEABLES[key];
                  const active = inspectKind === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setInspectKind(key)}
                      className={`w-full text-left px-2 py-1.5 rounded border text-xs cursor-pointer transition-colors ${
                        active
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-medium truncate">{def.name}</div>
                      <div
                        className={`text-[10px] font-mono ${active ? 'text-slate-300' : 'text-slate-400'}`}
                      >
                        {key} · {def.width}×{def.depth}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* CENTER: LIVE 3D VIEWPORT */}
          <section className="bg-slate-900 border border-slate-300 rounded-lg overflow-hidden order-1 xl:order-2 flex flex-col">
            <div className="bg-slate-800 border-b border-slate-700 px-2 py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-200">
              <div className="flex flex-wrap items-center gap-1">
                {subTab === 'builder' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setTransformMode('translate')}
                      title="Move (W)"
                      className={`px-2 py-1 rounded flex items-center gap-1 cursor-pointer ${
                        transformMode === 'translate'
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-700/80 hover:bg-slate-700'
                      }`}
                    >
                      <Move className="w-3 h-3" /> W
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransformMode('rotate')}
                      title="Rotate (E)"
                      className={`px-2 py-1 rounded flex items-center gap-1 cursor-pointer ${
                        transformMode === 'rotate'
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-700/80 hover:bg-slate-700'
                      }`}
                    >
                      <Rotate3d className="w-3 h-3" /> E
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransformMode('scale')}
                      title="Scale (R)"
                      className={`px-2 py-1 rounded flex items-center gap-1 cursor-pointer ${
                        transformMode === 'scale'
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-700/80 hover:bg-slate-700'
                      }`}
                    >
                      <Scaling className="w-3 h-3" /> R
                    </button>
                    <button
                      type="button"
                      onClick={() => setTransformSpace((s) => (s === 'world' ? 'local' : 'world'))}
                      title="Space (Q)"
                      className="px-2 py-1 rounded bg-slate-700/80 hover:bg-slate-600 text-[10px] uppercase cursor-pointer"
                    >
                      {transformSpace}
                    </button>
                    <select
                      value={snapStep}
                      onChange={(e) => setSnapStep(Number(e.target.value))}
                      aria-label="Snap increment"
                      className="bg-slate-700 text-slate-100 rounded px-1.5 py-1 text-[10px] border border-slate-600"
                    >
                      <option value={0}>Snap Off</option>
                      <option value={0.05}>0.05m</option>
                      <option value={0.1}>0.10m</option>
                      <option value={0.25}>0.25m</option>
                      <option value={0.5}>0.50m</option>
                    </select>
                  </>
                ) : null}
                <button
                  type="button"
                  onClick={() => setShowGrid((v) => !v)}
                  title="Grid"
                  aria-label="Toggle grid"
                  className={`p-1 rounded cursor-pointer ${
                    showGrid ? 'bg-slate-600 text-white' : 'bg-slate-700/50 text-slate-400'
                  }`}
                >
                  <Grid3x3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowAxes((v) => !v)}
                  title="Axes"
                  className={`px-1.5 py-1 rounded cursor-pointer text-[10px] ${
                    showAxes ? 'bg-slate-600 text-white' : 'bg-slate-700/50 text-slate-400'
                  }`}
                >
                  XYZ
                </button>
                <select
                  value={shadingMode}
                  onChange={(e) => setShadingMode(e.target.value as StudioShadingMode)}
                  aria-label="Shading mode"
                  className="bg-slate-700 text-slate-100 rounded px-1.5 py-1 text-[10px] border border-slate-600"
                >
                  <option value="shaded">{en ? 'Shaded' : 'สีจริง'}</option>
                  <option value="wireframe">{en ? 'Wireframe' : 'โครงเส้น'}</option>
                  <option value="clay">{en ? 'Clay' : 'ดินปั้นเทา'}</option>
                  <option value="xray">{en ? 'X-Ray' : 'โปร่งใส'}</option>
                </select>
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  title="Turntable"
                  aria-label="Toggle turntable"
                  className={`p-1 rounded cursor-pointer ${
                    autoRotate ? 'bg-cyan-600 text-white' : 'bg-slate-700/60 text-slate-300'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                {subTab === 'builder' ? (
                  <button
                    type="button"
                    onClick={() => setAnimatePreview((v) => !v)}
                    className={`px-1.5 py-1 rounded flex items-center gap-1 cursor-pointer text-[10px] ${
                      animatePreview ? 'bg-violet-600 text-white' : 'bg-slate-700/60 text-slate-300'
                    }`}
                  >
                    <Play className="w-3 h-3" />
                    Anim
                  </button>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {(['iso', 'front', 'back', 'side', 'top'] as StudioCameraPreset[]).map((cam) => (
                  <button
                    key={cam}
                    type="button"
                    onClick={() => viewportRef.current?.setCameraPreset(cam)}
                    className="px-1.5 py-1 rounded bg-slate-700/80 hover:bg-slate-600 uppercase text-[10px] cursor-pointer"
                  >
                    {cam}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => viewportRef.current?.focusSelection()}
                  title="Focus (F)"
                  aria-label="Focus camera"
                  className="p-1 rounded bg-slate-700/80 hover:bg-slate-600 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
                <select
                  value={bgPreset}
                  onChange={(e) => setBgPreset(e.target.value as StudioViewportBg)}
                  aria-label="Studio background"
                  className="bg-slate-700 text-slate-100 rounded px-1.5 py-1 text-[10px] border border-slate-600"
                >
                  <option value="studio_dark">{en ? 'Dark' : 'มืด'}</option>
                  <option value="studio_light">{en ? 'Light' : 'สว่าง'}</option>
                  <option value="sunny_meadow">{en ? 'Meadow' : 'ทุ่งหญ้า'}</option>
                  <option value="sunset">{en ? 'Sunset' : 'เย็น'}</option>
                </select>
              </div>
            </div>

            {/* Secondary Strip */}
            <div className="bg-slate-900/95 border-b border-slate-800 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-300">
              {subTab === 'builder' ? (
                <label className="flex items-center gap-1.5 whitespace-nowrap">
                  <span>{en ? 'Explode' : 'แยกชิ้นส่วน'}</span>
                  <input
                    type="range"
                    min={0}
                    max={1.4}
                    step={0.05}
                    value={explodedAmount}
                    onChange={(e) => setExplodedAmount(Number(e.target.value))}
                    className="w-20 accent-sky-400"
                  />
                  <span className="font-mono w-7 tabular-nums">{explodedAmount.toFixed(2)}</span>
                </label>
              ) : (
                <span className="text-slate-400 whitespace-nowrap">
                  {en ? 'Game model preview' : 'กำลังดูโมเดลจริงจากในเกม'}
                </span>
              )}
              <div className="flex items-center gap-2 shrink-0">
                <label className="flex items-center gap-1.5 whitespace-nowrap">
                  <span>{en ? 'Exposure' : 'ความสว่าง'}</span>
                  <input
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.05}
                    value={exposure}
                    onChange={(e) => setExposure(Number(e.target.value))}
                    className="w-16 accent-amber-400"
                  />
                  <span className="font-mono w-7 tabular-nums">{exposure.toFixed(2)}</span>
                </label>
                {subTab === 'builder' ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleCaptureThumbnail}
                      title={en ? 'Capture thumbnail' : 'ถ่ายภาพปก'}
                      className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-white cursor-pointer flex items-center gap-1"
                    >
                      <Camera className="w-3 h-3" />
                      {en ? 'Snap' : 'ปก'}
                    </button>
                    <button
                      type="button"
                      disabled={exportBusy}
                      onClick={() => runRealExport('glb')}
                      className="px-2 py-0.5 rounded bg-emerald-700 hover:bg-emerald-600 text-white font-semibold cursor-pointer disabled:opacity-50"
                    >
                      .GLB
                    </button>
                    <button
                      type="button"
                      disabled={exportBusy}
                      onClick={() => runRealExport('png')}
                      className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-white cursor-pointer disabled:opacity-50"
                    >
                      .PNG
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Pure WebGL Mount */}
            <div className="relative w-full h-[420px] xl:h-[490px]">
              <StudioViewport3D
                ref={viewportRef}
                asset={subTab === 'builder' ? activeAsset : null}
                inspectKind={subTab === 'inspect' ? inspectKind : null}
                selectedPartId={subTab === 'builder' ? selectedPartId : null}
                onSelectPart={setSelectedPartId}
                onTransformPart={handleTransformPart}
                transformMode={transformMode}
                transformSpace={transformSpace}
                snapStep={snapStep}
                showGrid={showGrid}
                showAxes={showAxes}
                shadingMode={shadingMode}
                explodedAmount={subTab === 'builder' ? explodedAmount : 0}
                exposure={exposure}
                autoRotate={autoRotate}
                animatePreview={animatePreview}
                bgPreset={bgPreset}
                footprint={
                  subTab === 'inspect'
                    ? [PLACEABLES[inspectKind].width, PLACEABLES[inspectKind].depth]
                    : activeAsset.meta.footprint
                }
                onStats={setStats}
              />
            </div>

            {/* Bottom Readout Strip */}
            <div className="bg-slate-950 border-t border-slate-800 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 font-mono tabular-nums">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  {en ? 'Parts' : 'ชิ้น'}: <strong className="text-white">{stats.partCount}</strong>
                </span>
                <span>
                  Tris: <strong className="text-white">{stats.triangles.toLocaleString()}</strong>
                </span>
                <span>
                  {stats.boundsSize[0]}×{stats.boundsSize[1]}×{stats.boundsSize[2]}m
                </span>
                <span className={groundStatus === 'ok' ? 'text-emerald-400' : 'text-amber-400'}>
                  minY: {stats.minY >= 0 ? '+' : ''}
                  {stats.minY.toFixed(2)}m
                </span>
                {stats.lightCount > 0 ? (
                  <span className="text-amber-300 flex items-center gap-1">
                    <Lightbulb className="w-3 h-3" /> {stats.lightCount}
                  </span>
                ) : null}
              </div>
              {subTab === 'builder' && groundStatus !== 'ok' ? (
                <button
                  type="button"
                  onClick={() => commitChange((prev) => groundEntireAssetToZero(prev))}
                  className="px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-sans font-medium cursor-pointer"
                >
                  {groundStatus === 'float'
                    ? en
                      ? 'Floating · Fix Ground Y=0'
                      : 'ลอย · วางติดพื้น'
                    : en
                      ? 'Sinking · Fix Ground Y=0'
                      : 'จม · วางติดพื้น'}
                </button>
              ) : (
                <div className="text-slate-400 text-[10px] font-sans">
                  {en ? 'Grounded cleanly' : 'วางติดพื้นพอดี'}
                </div>
              )}
            </div>
          </section>

          {/* RIGHT PANEL */}
          {subTab === 'builder' ? (
            <aside className="bg-white border border-slate-200 rounded-lg overflow-hidden order-3 flex flex-col">
              {/* Right panel 3-tab inspector */}
              <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50 text-xs font-medium">
                {([
                  { id: 'transform', label: en ? 'Transform' : 'รูปทรง' },
                  { id: 'material', label: en ? 'Material' : 'วัสดุ' },
                  { id: 'fx', label: en ? 'FX / Light' : 'เอฟเฟกต์' },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`studio-right-${t.id}-tab`}
                    onClick={() => setRightTab(t.id)}
                    className={`py-2 px-1 cursor-pointer transition-colors whitespace-nowrap ${
                      rightTab === t.id
                        ? 'bg-white text-slate-900 border-b-2 border-slate-900'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="p-3 space-y-3 max-h-[505px] overflow-y-auto">
                {selectedPart ? (
                  <>
                    {/* Shared part name header */}
                    <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                      <input
                        value={selectedPart.name}
                        onChange={(e) => updateSelectedPart({ name: e.target.value }, false)}
                        aria-label={en ? 'Part Name' : 'ชื่อชิ้นส่วน'}
                        className="flex-1 min-w-0 px-2 py-1 rounded border border-slate-200 text-xs font-medium text-slate-900"
                      />
                      <span className="text-[10px] font-mono text-slate-500 shrink-0">
                        {selectedPart.type}
                      </span>
                    </div>

                    {rightTab === 'transform' ? (
                      <div className="space-y-3">
                        {/* Quick transform & mirror */}
                        <div className="grid grid-cols-4 gap-1 text-[11px]">
                          <button
                            type="button"
                            onClick={handleGroundPart}
                            className="px-1.5 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium cursor-pointer"
                          >
                            {en ? 'Floor' : 'ติดพื้น'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectedPart({ position: [0, selectedPart.position[1], 0] })
                            }
                            className="px-1.5 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium cursor-pointer"
                          >
                            {en ? 'Center' : 'กลาง'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMirrorPart('x')}
                            className="px-1.5 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium cursor-pointer flex items-center justify-center gap-0.5"
                          >
                            <FlipHorizontal2 className="w-3 h-3" /> X
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMirrorPart('z')}
                            className="px-1.5 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 font-medium cursor-pointer"
                          >
                            Mir Z
                          </button>
                        </div>

                        {/* Position / Rotation / Scale */}
                        {([
                          { key: 'position', label: en ? 'Position (m)' : 'ตำแหน่ง (m)', step: 0.1 },
                          { key: 'rotationDeg', label: en ? 'Rotation (°)' : 'การหมุน (°)', step: 5 },
                          { key: 'scale', label: en ? 'Scale' : 'ขนาดสเกล', step: 0.05 },
                        ] as const).map((grp) => (
                          <div key={grp.key} className="space-y-1">
                            <div className="text-[11px] font-medium text-slate-600">{grp.label}</div>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(['X', 'Y', 'Z'] as const).map((axis, ai) => (
                                <label
                                  key={axis}
                                  className="flex flex-col gap-0.5 text-[10px] text-slate-500"
                                >
                                  <span
                                    className={
                                      ai === 0
                                        ? 'text-rose-600 font-bold'
                                        : ai === 1
                                          ? 'text-emerald-600 font-bold'
                                          : 'text-sky-600 font-bold'
                                    }
                                  >
                                    {axis}
                                  </span>
                                  <input
                                    type="number"
                                    step={grp.step}
                                    value={selectedPart[grp.key][ai]}
                                    onChange={(e) => {
                                      const val = Number(e.target.value);
                                      if (!Number.isFinite(val)) return;
                                      const next = [...selectedPart[grp.key]] as [
                                        number,
                                        number,
                                        number,
                                      ];
                                      next[ai] = grp.key === 'scale' ? Math.max(0.04, val) : val;
                                      updateSelectedPart({ [grp.key]: next } as Partial<StudioPart>);
                                    }}
                                    className="w-full px-1.5 py-1 rounded border border-slate-200 text-[11px] font-mono tabular-nums"
                                  />
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}

                        {/* Array / Radial Clone */}
                        <div className="pt-2 border-t border-slate-100 space-y-2">
                          <div className="text-[11px] font-semibold text-slate-600">
                            {en ? 'Array / Radial Clone' : 'คัดลอกเรียงแถว / วงกลม'}
                          </div>
                          <div className="grid grid-cols-4 gap-1 text-[10px] text-slate-600">
                            <label>
                              N
                              <input
                                type="number"
                                min={1}
                                max={24}
                                value={arrayCount}
                                onChange={(e) =>
                                  setArrayCount(Math.max(1, Math.min(24, Number(e.target.value) || 1)))
                                }
                                className="w-full mt-0.5 px-1 py-1 rounded border border-slate-200 font-mono"
                              />
                            </label>
                            <label>
                              dX
                              <input
                                type="number"
                                step={0.1}
                                value={arrayStepX}
                                onChange={(e) => setArrayStepX(Number(e.target.value) || 0)}
                                className="w-full mt-0.5 px-1 py-1 rounded border border-slate-200 font-mono"
                              />
                            </label>
                            <label>
                              dY
                              <input
                                type="number"
                                step={0.1}
                                value={arrayStepY}
                                onChange={(e) => setArrayStepY(Number(e.target.value) || 0)}
                                className="w-full mt-0.5 px-1 py-1 rounded border border-slate-200 font-mono"
                              />
                            </label>
                            <label>
                              dZ
                              <input
                                type="number"
                                step={0.1}
                                value={arrayStepZ}
                                onChange={(e) => setArrayStepZ(Number(e.target.value) || 0)}
                                className="w-full mt-0.5 px-1 py-1 rounded border border-slate-200 font-mono"
                              />
                            </label>
                          </div>
                          <button
                            type="button"
                            onClick={handleLinearArray}
                            className="w-full py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-900 hover:text-white text-xs font-medium cursor-pointer"
                          >
                            {en ? `Linear Clone (+${arrayCount})` : `เรียงแนวตรง (+${arrayCount} ชิ้น)`}
                          </button>
                          <div className="grid grid-cols-3 gap-1.5 text-[10px] text-slate-600 pt-1">
                            <label>
                              {en ? 'Count' : 'จำนวน'}
                              <input
                                type="number"
                                min={2}
                                max={24}
                                value={radialCount}
                                onChange={(e) =>
                                  setRadialCount(Math.max(2, Math.min(24, Number(e.target.value) || 4)))
                                }
                                className="w-full mt-0.5 px-1 py-1 rounded border border-slate-200 font-mono"
                              />
                            </label>
                            <label>
                              {en ? 'Radius' : 'รัศมี'}
                              <input
                                type="number"
                                step={0.1}
                                min={0.1}
                                max={8}
                                value={radialRadius}
                                onChange={(e) =>
                                  setRadialRadius(Math.max(0.1, Number(e.target.value) || 0.8))
                                }
                                className="w-full mt-0.5 px-1 py-1 rounded border border-slate-200 font-mono"
                              />
                            </label>
                            <button
                              type="button"
                              onClick={handleRadialArray}
                              className="self-end py-1.5 rounded border border-sky-200 bg-sky-50 hover:bg-sky-600 hover:text-white text-sky-900 text-xs font-medium cursor-pointer"
                            >
                              {en ? 'Radial' : 'วงกลม'}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {rightTab === 'material' ? (
                      <div className="space-y-3">
                        {/* Copy / Paste Material */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={handleCopyMaterial}
                            className="px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3 h-3" /> {en ? 'Copy Mat' : 'คัดลอกวัสดุ'}
                          </button>
                          <button
                            type="button"
                            disabled={!matClipboard}
                            onClick={handlePasteMaterial}
                            className="px-2 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
                          >
                            <ClipboardPaste className="w-3 h-3" /> {en ? 'Paste Mat' : 'วางวัสดุ'}
                          </button>
                        </div>

                        {/* Presets */}
                        <div className="grid grid-cols-2 gap-1">
                          {(Object.keys(STUDIO_MATERIAL_PRESETS) as StudioMaterialPreset[]).map(
                            (pid) => {
                              const preset = STUDIO_MATERIAL_PRESETS[pid];
                              const active = selectedPart.materialPreset === pid;
                              return (
                                <button
                                  key={pid}
                                  type="button"
                                  onClick={() => handleApplyMaterialPreset(pid)}
                                  className={`px-2 py-1.5 rounded border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
                                    active
                                      ? 'border-slate-900 bg-slate-900 text-white'
                                      : 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                                    style={{ backgroundColor: preset.color }}
                                  />
                                  <span className="truncate">
                                    {en ? preset.labelEn : preset.labelTh}
                                  </span>
                                </button>
                              );
                            }
                          )}
                        </div>

                        {/* Texture Pattern */}
                        <div className="grid grid-cols-[1fr_64px] gap-1.5">
                          <select
                            value={selectedPart.texturePattern || 'none'}
                            onChange={(e) =>
                              updateSelectedPart({
                                texturePattern: e.target.value as StudioTexturePattern,
                              })
                            }
                            aria-label={en ? 'Texture pattern' : 'ลวดลายพื้นผิว'}
                            className="px-2 py-1.5 rounded border border-slate-200 text-xs bg-white"
                          >
                            {STUDIO_TEXTURE_PATTERNS.map((tp) => (
                              <option key={tp.id} value={tp.id}>
                                {en ? tp.labelEn : tp.labelTh}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            max={8}
                            step={1}
                            value={selectedPart.textureRepeat || 1}
                            title={en ? 'Texture Repeat' : 'จำนวนซ้ำลาย'}
                            aria-label={en ? 'Texture Repeat' : 'จำนวนซ้ำลาย'}
                            onChange={(e) =>
                              updateSelectedPart({
                                textureRepeat: Math.max(1, Math.min(8, Number(e.target.value) || 1)),
                              })
                            }
                            className="px-2 py-1.5 rounded border border-slate-200 text-xs font-mono"
                          />
                        </div>

                        {/* Color pickers */}
                        <div className="grid grid-cols-2 gap-2">
                          <label className="flex items-center gap-2 text-xs text-slate-700">
                            <input
                              type="color"
                              value={selectedPart.color}
                              onChange={(e) => updateSelectedPart({ color: e.target.value }, false)}
                              className="w-8 h-7 rounded border border-slate-200 cursor-pointer"
                            />
                            {en ? 'Base Color' : 'สีหลัก'}
                          </label>
                          <label className="flex items-center gap-2 text-xs text-slate-700">
                            <input
                              type="color"
                              value={selectedPart.emissive}
                              onChange={(e) =>
                                updateSelectedPart({ emissive: e.target.value }, false)
                              }
                              className="w-8 h-7 rounded border border-slate-200 cursor-pointer"
                            />
                            {en ? 'Emissive' : 'เรืองแสง'}
                          </label>
                        </div>

                        {/* Sliders */}
                        {([
                          { key: 'roughness', label: en ? 'Roughness' : 'ความด้าน', min: 0, max: 1, step: 0.02 },
                          { key: 'metalness', label: en ? 'Metalness' : 'ความเป็นโลหะ', min: 0, max: 1, step: 0.02 },
                          { key: 'opacity', label: en ? 'Opacity' : 'ความทึบแสง', min: 0.05, max: 1, step: 0.02 },
                          { key: 'emissiveIntensity', label: en ? 'Glow Power' : 'ความแรงแสง', min: 0, max: 4, step: 0.05 },
                        ] as const).map((sl) => (
                          <label key={sl.key} className="block space-y-0.5 text-xs text-slate-600">
                            <div className="flex justify-between">
                              <span>{sl.label}</span>
                              <span className="font-mono tabular-nums text-slate-900">
                                {selectedPart[sl.key].toFixed(2)}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={sl.min}
                              max={sl.max}
                              step={sl.step}
                              value={selectedPart[sl.key]}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                const patch: Partial<StudioPart> = { [sl.key]: val };
                                if (sl.key === 'opacity') patch.transparent = val < 0.99;
                                updateSelectedPart(patch, false);
                              }}
                              className="w-full accent-slate-900"
                            />
                          </label>
                        ))}

                        {/* Flags */}
                        <div className="grid grid-cols-2 gap-1.5 pt-1 text-xs text-slate-700">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedPart.flatShading}
                              onChange={(e) => updateSelectedPart({ flatShading: e.target.checked })}
                            />
                            {en ? 'Flat Shade' : 'เหลี่ยมคม'}
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedPart.wireframe}
                              onChange={(e) => updateSelectedPart({ wireframe: e.target.checked })}
                            />
                            {en ? 'Wireframe' : 'โครงเส้น'}
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedPart.castShadow}
                              onChange={(e) => updateSelectedPart({ castShadow: e.target.checked })}
                            />
                            {en ? 'Cast Shadow' : 'สร้างเงา'}
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedPart.receiveShadow}
                              onChange={(e) =>
                                updateSelectedPart({ receiveShadow: e.target.checked })
                              }
                            />
                            {en ? 'Recv Shadow' : 'รับเงา'}
                          </label>
                        </div>
                      </div>
                    ) : null}

                    {rightTab === 'fx' ? (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <div className="text-xs font-semibold text-slate-700">
                            {en ? 'Motion Animation' : 'แอนิเมชันเคลื่อนไหว'}
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-600">
                            <label>
                              Spin X
                              <input
                                type="number"
                                step={0.2}
                                value={selectedPart.anim?.spinX || 0}
                                onChange={(e) =>
                                  updateSelectedPart({
                                    anim: {
                                      ...(selectedPart.anim || {}),
                                      spinX: Number(e.target.value) || 0,
                                    },
                                  })
                                }
                                className="w-full mt-0.5 px-1.5 py-1 rounded border border-slate-200 font-mono"
                              />
                            </label>
                            <label>
                              Spin Y
                              <input
                                type="number"
                                step={0.2}
                                value={selectedPart.anim?.spinY || 0}
                                onChange={(e) =>
                                  updateSelectedPart({
                                    anim: {
                                      ...(selectedPart.anim || {}),
                                      spinY: Number(e.target.value) || 0,
                                    },
                                  })
                                }
                                className="w-full mt-0.5 px-1.5 py-1 rounded border border-slate-200 font-mono"
                              />
                            </label>
                            <label>
                              Spin Z
                              <input
                                type="number"
                                step={0.2}
                                value={selectedPart.anim?.spinZ || 0}
                                onChange={(e) =>
                                  updateSelectedPart({
                                    anim: {
                                      ...(selectedPart.anim || {}),
                                      spinZ: Number(e.target.value) || 0,
                                    },
                                  })
                                }
                                className="w-full mt-0.5 px-1.5 py-1 rounded border border-slate-200 font-mono"
                              />
                            </label>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600">
                            <label>
                              {en ? 'Bob Height (m)' : 'ระยะลอย (m)'}
                              <input
                                type="number"
                                step={0.02}
                                min={0}
                                max={2}
                                value={selectedPart.anim?.bobAmp || 0}
                                onChange={(e) =>
                                  updateSelectedPart({
                                    anim: {
                                      ...(selectedPart.anim || {}),
                                      bobAmp: Math.max(0, Number(e.target.value) || 0),
                                      bobSpeed: selectedPart.anim?.bobSpeed || 2.2,
                                    },
                                  })
                                }
                                className="w-full mt-0.5 px-1.5 py-1 rounded border border-slate-200 font-mono"
                              />
                            </label>
                            <label>
                              {en ? 'Pulse Scale' : 'ขยายเป็นจังหวะ'}
                              <input
                                type="number"
                                step={0.02}
                                min={0}
                                max={0.5}
                                value={selectedPart.anim?.pulseAmp || 0}
                                onChange={(e) =>
                                  updateSelectedPart({
                                    anim: {
                                      ...(selectedPart.anim || {}),
                                      pulseAmp: Math.max(
                                        0,
                                        Math.min(0.5, Number(e.target.value) || 0)
                                      ),
                                      bobSpeed: selectedPart.anim?.bobSpeed || 2.6,
                                    },
                                  })
                                }
                                className="w-full mt-0.5 px-1.5 py-1 rounded border border-slate-200 font-mono"
                              />
                            </label>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-slate-100 space-y-2">
                          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(selectedPart.light?.enabled)}
                              onChange={(e) =>
                                updateSelectedPart({
                                  light: e.target.checked
                                    ? {
                                        enabled: true,
                                        color: selectedPart.light?.color || '#ffd166',
                                        intensity: selectedPart.light?.intensity || 2.2,
                                        distance: selectedPart.light?.distance || 6,
                                      }
                                    : undefined,
                                })
                              }
                            />
                            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                            {en ? 'Emit Point Light' : 'ปล่อยแสงจริง (PointLight)'}
                          </label>
                          {selectedPart.light?.enabled ? (
                            <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-600">
                              <label>
                                {en ? 'Color' : 'สีไฟ'}
                                <input
                                  type="color"
                                  value={selectedPart.light.color}
                                  onChange={(e) =>
                                    updateSelectedPart(
                                      { light: { ...selectedPart.light!, color: e.target.value } },
                                      false
                                    )
                                  }
                                  className="w-full mt-0.5 h-7 rounded border border-slate-200 cursor-pointer"
                                />
                              </label>
                              <label>
                                {en ? 'Power' : 'ความแรง'}
                                <input
                                  type="number"
                                  step={0.2}
                                  min={0.1}
                                  max={8}
                                  value={selectedPart.light.intensity}
                                  onChange={(e) =>
                                    updateSelectedPart({
                                      light: {
                                        ...selectedPart.light!,
                                        intensity: Math.max(0.1, Number(e.target.value) || 2),
                                      },
                                    })
                                  }
                                  className="w-full mt-0.5 px-1.5 py-1 rounded border border-slate-200 font-mono"
                                />
                              </label>
                              <label>
                                {en ? 'Range' : 'ระยะ(m)'}
                                <input
                                  type="number"
                                  step={0.5}
                                  min={1}
                                  max={20}
                                  value={selectedPart.light.distance}
                                  onChange={(e) =>
                                    updateSelectedPart({
                                      light: {
                                        ...selectedPart.light!,
                                        distance: Math.max(1, Number(e.target.value) || 6),
                                      },
                                    })
                                  }
                                  className="w-full mt-0.5 px-1.5 py-1 rounded border border-slate-200 font-mono"
                                />
                              </label>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="text-xs text-slate-500 py-8 text-center">
                    {en
                      ? 'Select a part in the 3D viewport or list.'
                      : 'คลิกเลือกชิ้นส่วนในฉาก 3D หรือรายการด้านซ้าย'}
                  </div>
                )}
              </div>
            </aside>
          ) : (
            <section className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5 order-3 text-xs">
              <div className="text-xs font-semibold text-slate-500">
                {en ? 'Model Specs' : 'ข้อมูลโมเดลในเกม'}
              </div>
              <div className="text-base font-bold text-slate-900">{PLACEABLES[inspectKind].name}</div>
              <div className="font-mono text-[11px] text-slate-500">{inspectKind}</div>
              <p className="text-slate-600 leading-relaxed">{PLACEABLES[inspectKind].desc}</p>
              <dl className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                <div>
                  <dt className="text-slate-400">{en ? 'Category' : 'หมวดหมู่'}</dt>
                  <dd className="font-semibold text-slate-900">
                    {PLACEABLES[inspectKind].shopTab}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{en ? 'Footprint' : 'ขนาดพื้นที่'}</dt>
                  <dd className="font-semibold font-mono text-slate-900">
                    {PLACEABLES[inspectKind].width}×{PLACEABLES[inspectKind].depth}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{en ? 'Cost' : 'ราคา'}</dt>
                  <dd className="font-semibold font-mono text-slate-900 tabular-nums">
                    {PLACEABLES[inspectKind].cost.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{en ? 'Unlock LV' : 'ปลดล็อก LV'}</dt>
                  <dd className="font-semibold font-mono text-slate-900 tabular-nums">
                    {PLACEABLES[inspectKind].unlockLevel}
                  </dd>
                </div>
              </dl>
              <div className="pt-2 border-t border-slate-100 flex flex-col gap-1.5">
                <button
                  type="button"
                  disabled={exportBusy}
                  onClick={() => runRealExport('glb')}
                  className="w-full py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {en ? 'Export Game Model (.GLB)' : 'ส่งออกโมเดลเกมนี้ (.GLB)'}
                </button>
                <button
                  type="button"
                  disabled={exportBusy}
                  onClick={() => runRealExport('obj')}
                  className="w-full py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  {en ? 'Export .OBJ' : 'ส่งออก .OBJ'}
                </button>
              </div>
            </section>
          )}
        </div>
      ) : null}

      {/* ITEM CONFIG & SHOP PUBLISHING */}
      {subTab === 'item' ? (
        <div className="space-y-3">
          {/* Shop Publishing Card */}
          <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <Store className="w-4 h-4 text-sky-700" />
                  {en ? 'In-Game Shop Publishing' : 'การวางขายในร้านค้าผู้เล่น'}
                </div>
                <p className="text-xs text-slate-600">
                  {activeIsPublished
                    ? en
                      ? `Players will see this item in "${getShopTabLabel(activeShopTab, en)}" for ${activeAsset.meta.buyPrice.toLocaleString()} ${activeCurrency === 'diamond' ? 'Gems' : 'Coins'} (LV.${activeAsset.meta.unlockLevel}+).`
                      : `ผู้เล่นจะเห็นไอเทมนี้ในแท็บ "${getShopTabLabel(activeShopTab, en)}" ราคา ${activeAsset.meta.buyPrice.toLocaleString()} ${activeCurrency === 'diamond' ? 'เพชร' : 'เหรียญ'} (LV.${activeAsset.meta.unlockLevel}+)`
                    : en
                      ? 'Hidden from the shop. Players cannot buy it until enabled.'
                      : 'ซ่อนจากร้านค้า (จะยังวางทดสอบได้และไอเทมที่วางไปแล้วไม่หาย)'}
                </p>
              </div>

              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none shrink-0">
                <span className="text-xs font-semibold text-slate-800">
                  {en ? 'Show in Shop' : 'เปิดขายในร้านค้าผู้เล่น'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={activeIsPublished}
                  data-testid="studio-publish-toggle"
                  onClick={() =>
                    commitChange((p) => ({
                      ...p,
                      meta: { ...p.meta, publishedToShop: !(p.meta.publishedToShop !== false) },
                    }))
                  }
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                    activeIsPublished ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      activeIsPublished ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <label className="text-xs text-slate-600">
                {en ? 'Currency' : 'สกุลเงิน'}
                <select
                  data-testid="studio-currency-select"
                  value={activeCurrency}
                  onChange={(e) => {
                    const nextCur = e.target.value === 'diamond' ? 'diamond' : 'coin';
                    commitChange((p) => ({
                      ...p,
                      meta: {
                        ...p.meta,
                        currency: nextCur,
                        shopTab:
                          nextCur === 'diamond'
                            ? 'diamond'
                            : p.meta.shopTab === 'diamond'
                              ? 'deco'
                              : p.meta.shopTab,
                      },
                    }));
                  }}
                  className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-200 text-xs bg-white"
                >
                  <option value="coin">{en ? 'Coins' : 'เหรียญ (Coin)'}</option>
                  <option value="diamond">{en ? 'Diamonds' : 'เพชร (Diamond)'}</option>
                </select>
              </label>

              <label className="text-xs text-slate-600">
                {en ? 'Shop Tab' : 'แท็บร้านค้า'}
                <select
                  data-testid="studio-shoptab-select"
                  value={activeShopTab}
                  onChange={(e) => {
                    const nextTab = e.target.value as StudioShopTab;
                    commitChange((p) => ({
                      ...p,
                      meta: {
                        ...p.meta,
                        shopTab: nextTab,
                        currency: nextTab === 'diamond' ? 'diamond' : p.meta.currency === 'diamond' ? 'coin' : p.meta.currency,
                      },
                    }));
                  }}
                  className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-200 text-xs bg-white"
                >
                  {STUDIO_SHOP_TAB_LABELS.map((tab) => (
                    <option key={tab.id} value={tab.id}>
                      {en ? tab.labelEn : tab.labelTh}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs text-slate-600">
                {en ? 'Shop Price' : 'ราคาขายในร้าน'}
                <input
                  type="number"
                  min={0}
                  value={activeAsset.meta.buyPrice}
                  onChange={(e) =>
                    commitChange((p) => ({
                      ...p,
                      meta: { ...p.meta, buyPrice: Math.max(0, Number(e.target.value) || 0) },
                    }))
                  }
                  className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-200 text-xs font-mono tabular-nums"
                />
              </label>

              <div className="flex gap-2">
                {onOpenShopTab ? (
                  <button
                    type="button"
                    data-testid="studio-save-and-shop-btn"
                    onClick={handleSaveAndOpenShop}
                    className="w-full py-1.5 px-3 rounded bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {en ? 'Save & Open Shop' : 'บันทึกและเปิดดูในร้านค้า'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSaveAsset(true)}
                    className="w-full py-1.5 px-3 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    {en ? 'Save Changes' : 'บันทึกการตั้งค่า'}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Health Check with One-Click Fixes */}
          <section className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
            <div className="text-xs font-bold text-slate-900">
              {en ? 'Model Health & Readiness Check' : 'ตรวจสอบความสมบูรณ์ก่อนวางขาย'}
            </div>
            <div className="space-y-1.5">
              {healthIssues.map((issue) => {
                const canFix =
                  issue.code === 'floating' ||
                  issue.code === 'sinking' ||
                  issue.code === 'overflow_footprint' ||
                  issue.code === 'economy_arb';
                const fixLabel =
                  issue.code === 'floating' || issue.code === 'sinking'
                    ? en
                      ? 'Ground Y=0'
                      : 'วางติดพื้น Y=0'
                    : issue.code === 'overflow_footprint'
                      ? en
                        ? 'Fit Footprint'
                        : 'ปรับพอดีช่อง'
                      : en
                        ? 'Fix Price (50%)'
                        : 'ปรับราคาขาย = 50%';
                return (
                  <div
                    key={issue.code}
                    className={`flex flex-wrap items-center justify-between gap-2 text-xs px-2.5 py-1.5 rounded ${
                      issue.level === 'ok'
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-amber-50 text-amber-900'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {issue.level === 'ok' ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{en ? issue.messageEn : issue.messageTh}</span>
                    </div>
                    {canFix ? (
                      <button
                        type="button"
                        onClick={() => handleQuickFixIssue(issue.code)}
                        className="px-2 py-1 rounded bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 text-[11px] font-medium cursor-pointer"
                      >
                        {fixLabel}
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Identity, Footprint & Metadata */}
          <section className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                {en ? 'Item Identity & Economy' : 'ข้อมูลพื้นฐานและเศรษฐกิจ'}
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-xs text-slate-600">
                  {en ? 'Thai Name' : 'ชื่อภาษาไทย'}
                  <input
                    data-testid="studio-name-th-input"
                    value={activeAsset.meta.nameTh}
                    onChange={(e) =>
                      commitChange((p) => ({ ...p, meta: { ...p.meta, nameTh: e.target.value } }), false)
                    }
                    className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  {en ? 'English Name' : 'ชื่อภาษาอังกฤษ'}
                  <input
                    data-testid="studio-name-en-input"
                    value={activeAsset.meta.nameEn}
                    onChange={(e) =>
                      commitChange((p) => ({ ...p, meta: { ...p.meta, nameEn: e.target.value } }), false)
                    }
                    className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-xs text-slate-600">
                  {en ? 'ID Slug' : 'รหัสไอเทม (Slug)'}
                  <input
                    value={activeAsset.meta.slug}
                    onChange={(e) =>
                      commitChange(
                        (p) => ({ ...p, meta: { ...p.meta, slug: slugifyStudioId(e.target.value) } }),
                        false
                      )
                    }
                    className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-200 text-xs font-mono"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  {en ? 'Category' : 'หมวดหมู่โมเดล'}
                  <select
                    value={activeAsset.meta.category}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: { ...p.meta, category: e.target.value as StudioItemCategory },
                      }))
                    }
                    className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-200 text-xs bg-white"
                  >
                    {STUDIO_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {en ? c.labelEn : c.labelTh}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-xs text-slate-600">
                  {en ? 'Sell Price' : 'ราคาขายคืน'}
                  <input
                    type="number"
                    min={0}
                    value={activeAsset.meta.sellPrice}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: { ...p.meta, sellPrice: Math.max(0, Number(e.target.value) || 0) },
                      }))
                    }
                    className="w-full mt-1 px-2 py-1.5 rounded border border-slate-200 text-xs font-mono"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  EXP
                  <input
                    type="number"
                    min={0}
                    value={activeAsset.meta.expReward}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: { ...p.meta, expReward: Math.max(0, Number(e.target.value) || 0) },
                      }))
                    }
                    className="w-full mt-1 px-2 py-1.5 rounded border border-slate-200 text-xs font-mono"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  {en ? 'Unlock LV' : 'เลเวลปลดล็อก'}
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={activeAsset.meta.unlockLevel}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: {
                          ...p.meta,
                          unlockLevel: Math.max(1, Math.min(200, Number(e.target.value) || 1)),
                        },
                      }))
                    }
                    className="w-full mt-1 px-2 py-1.5 rounded border border-slate-200 text-xs font-mono"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <label className="text-xs text-slate-600">
                  {en ? 'Width (tiles)' : 'กว้าง (ช่อง)'}
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={activeAsset.meta.footprint[0]}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: {
                          ...p.meta,
                          footprint: [
                            Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                            p.meta.footprint[1],
                          ],
                        },
                      }))
                    }
                    className="w-full mt-1 px-2 py-1.5 rounded border border-slate-200 text-xs font-mono"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  {en ? 'Depth (tiles)' : 'ลึก (ช่อง)'}
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={activeAsset.meta.footprint[1]}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: {
                          ...p.meta,
                          footprint: [
                            p.meta.footprint[0],
                            Math.max(1, Math.min(6, Number(e.target.value) || 1)),
                          ],
                        },
                      }))
                    }
                    className="w-full mt-1 px-2 py-1.5 rounded border border-slate-200 text-xs font-mono"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  {en ? 'Stack Limit' : 'ซ้อนสูงสุด'}
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={activeAsset.meta.stackLimit}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: {
                          ...p.meta,
                          stackLimit: Math.max(1, Math.min(999, Number(e.target.value) || 99)),
                        },
                      }))
                    }
                    className="w-full mt-1 px-2 py-1.5 rounded border border-slate-200 text-xs font-mono"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  {en ? 'SFX' : 'เสียงวาง'}
                  <select
                    value={activeAsset.meta.soundEffect}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: {
                          ...p.meta,
                          soundEffect: e.target.value as StudioAsset['meta']['soundEffect'],
                        },
                      }))
                    }
                    className="w-full mt-1 px-2 py-1.5 rounded border border-slate-200 text-xs bg-white"
                  >
                    <option value="none">None</option>
                    <option value="pop">Pop</option>
                    <option value="chime">Chime</option>
                    <option value="wood">Wood</option>
                    <option value="bell">Bell</option>
                    <option value="coin">Coin</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap gap-3 pt-1 text-xs text-slate-700">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeAsset.meta.rotatable}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: { ...p.meta, rotatable: e.target.checked },
                      }))
                    }
                  />
                  {en ? 'Rotatable' : 'หมุนทิศได้'}
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeAsset.meta.storable}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: { ...p.meta, storable: e.target.checked },
                      }))
                    }
                  />
                  {en ? 'Storable' : 'เก็บเข้าคลังได้'}
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeAsset.meta.walkable}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: { ...p.meta, walkable: e.target.checked },
                      }))
                    }
                  />
                  {en ? 'Walkable' : 'เดินผ่านได้'}
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeAsset.meta.accountBound}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: { ...p.meta, accountBound: e.target.checked },
                      }))
                    }
                  />
                  {en ? 'Account Bound' : 'ผูกไอดี'}
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeAsset.meta.eventOnly}
                    onChange={(e) =>
                      commitChange((p) => ({
                        ...p,
                        meta: { ...p.meta, eventOnly: e.target.checked },
                      }))
                    }
                  />
                  {en ? 'Event Tag' : 'ป้ายอีเวนต์'}
                </label>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                {en ? 'Descriptions, Recipe & Tags' : 'คำอธิบาย สูตรคราฟต์ และแท็ก'}
              </h3>
              <label className="block text-xs text-slate-600">
                {en ? 'Thai Description' : 'คำอธิบายภาษาไทย'}
                <textarea
                  rows={2}
                  value={activeAsset.meta.descriptionTh}
                  onChange={(e) =>
                    commitChange(
                      (p) => ({ ...p, meta: { ...p.meta, descriptionTh: e.target.value } }),
                      false
                    )
                  }
                  className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                />
              </label>
              <label className="block text-xs text-slate-600">
                {en ? 'English Description' : 'คำอธิบายภาษาอังกฤษ'}
                <textarea
                  rows={2}
                  value={activeAsset.meta.descriptionEn}
                  onChange={(e) =>
                    commitChange(
                      (p) => ({ ...p, meta: { ...p.meta, descriptionEn: e.target.value } }),
                      false
                    )
                  }
                  className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-200 text-xs"
                />
              </label>

              {/* Recipe Builder */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span className="font-semibold">{en ? 'Crafting Recipe' : 'สูตรคราฟต์ / วัตถุดิบ'}</span>
                  <label className="flex items-center gap-1 text-[11px]">
                    {en ? 'Time(s)' : 'เวลา(วิ)'}:
                    <input
                      type="number"
                      min={0}
                      value={activeAsset.meta.craftTimeSec}
                      onChange={(e) =>
                        commitChange((p) => ({
                          ...p,
                          meta: {
                            ...p.meta,
                            craftTimeSec: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="w-16 px-1.5 py-0.5 rounded border border-slate-200 font-mono"
                    />
                  </label>
                </div>
                <div className="flex gap-1.5">
                  <input
                    value={recipeIdDraft}
                    onChange={(e) => setRecipeIdDraft(e.target.value)}
                    placeholder="material_id"
                    className="flex-1 px-2 py-1 rounded border border-slate-200 text-xs font-mono"
                  />
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={recipeQtyDraft}
                    onChange={(e) => setRecipeQtyDraft(Math.max(1, Number(e.target.value) || 1))}
                    className="w-16 px-2 py-1 rounded border border-slate-200 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const id = recipeIdDraft.trim();
                      if (!id) return;
                      commitChange((p) => ({
                        ...p,
                        meta: {
                          ...p.meta,
                          recipe: [...p.meta.recipe, { itemId: id, qty: recipeQtyDraft }].slice(0, 8),
                        },
                      }));
                    }}
                    className="px-2.5 py-1 rounded bg-slate-900 text-white text-xs cursor-pointer"
                  >
                    +
                  </button>
                </div>
                {activeAsset.meta.recipe.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {activeAsset.meta.recipe.map((r, idx) => (
                      <span
                        key={`${r.itemId}_${idx}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-mono"
                      >
                        {r.itemId} ×{r.qty}
                        <button
                          type="button"
                          onClick={() =>
                            commitChange((p) => ({
                              ...p,
                              meta: {
                                ...p.meta,
                                recipe: p.meta.recipe.filter((_, i) => i !== idx),
                              },
                            }))
                          }
                          className="text-amber-700 hover:text-red-600 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Tags */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="text-xs text-slate-600">{en ? 'Tags' : 'แท็กค้นหา'}</div>
                <div className="flex gap-1.5">
                  <input
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && tagDraft.trim()) {
                        e.preventDefault();
                        const tag = tagDraft.trim().slice(0, 24);
                        if (!activeAsset.meta.tags.includes(tag)) {
                          commitChange((p) => ({
                            ...p,
                            meta: { ...p.meta, tags: [...p.meta.tags, tag] },
                          }));
                        }
                        setTagDraft('');
                      }
                    }}
                    placeholder={en ? 'Add tag + Enter' : 'พิมพ์แท็กแล้วกด Enter'}
                    className="flex-1 px-2.5 py-1 rounded border border-slate-200 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const tag = tagDraft.trim().slice(0, 24);
                      if (tag && !activeAsset.meta.tags.includes(tag)) {
                        commitChange((p) => ({
                          ...p,
                          meta: { ...p.meta, tags: [...p.meta.tags, tag] },
                        }));
                      }
                      setTagDraft('');
                    }}
                    className="px-3 py-1 rounded bg-slate-900 text-white text-xs font-medium cursor-pointer"
                  >
                    {en ? 'Add' : 'เพิ่ม'}
                  </button>
                </div>
                {activeAsset.meta.tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {activeAsset.meta.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px]"
                      >
                        #{tag}
                        <button
                          type="button"
                          onClick={() =>
                            commitChange((p) => ({
                              ...p,
                              meta: {
                                ...p.meta,
                                tags: p.meta.tags.filter((t) => t !== tag),
                              },
                            }))
                          }
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {/* LIBRARY & LIVE FARM PLACEMENT MANAGER */}
      {subTab === 'library' ? (
        <section className="space-y-3">
          {/* Search & Shop Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={libSearch}
                  onChange={(e) => setLibSearch(e.target.value)}
                  placeholder={en ? 'Search Studio assets...' : 'ค้นหาโมเดลในสตูดิโอ...'}
                  className="pl-8 pr-2.5 py-1.5 rounded border border-slate-200 text-xs w-52"
                />
              </div>
              <select
                value={libCat}
                onChange={(e) => setLibCat(e.target.value as 'all' | StudioItemCategory)}
                aria-label={en ? 'Filter category' : 'กรองหมวดหมู่'}
                className="px-2.5 py-1.5 rounded border border-slate-200 text-xs bg-white"
              >
                <option value="all">{en ? 'All Categories' : 'ทุกหมวดหมู่'}</option>
                {STUDIO_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {en ? c.labelEn : c.labelTh}
                  </option>
                ))}
              </select>
              <div className="inline-flex rounded-md bg-slate-100 p-0.5 text-xs">
                {([
                  { id: 'all', label: en ? 'All' : 'ทั้งหมด' },
                  { id: 'published', label: en ? `In Shop (${publishedCount})` : `ขายในร้าน (${publishedCount})` },
                  { id: 'hidden', label: en ? `Hidden (${assets.length - publishedCount})` : `ซ่อนอยู่ (${assets.length - publishedCount})` },
                ] as const).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    data-testid={`studio-lib-filter-${f.id}`}
                    onClick={() => setLibShopFilter(f.id)}
                    className={`px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap cursor-pointer ${
                      libShopFilter === f.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const defaults = createStudioTemplates();
                const merged = [...assets];
                defaults.forEach((tpl) => {
                  if (!merged.some((a) => a.id === tpl.id)) merged.push(tpl);
                });
                saveStudioAssets(merged);
                setAssets(merged);
                onToast(en ? 'Starter templates restored' : 'กู้คืนเทมเพลตเริ่มต้นเรียบร้อย', 'ok');
              }}
              className="px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium cursor-pointer"
            >
              {en ? 'Restore Templates' : 'โหลดเทมเพลตเริ่มต้น'}
            </button>
          </div>

          {/* Asset Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredLibrary.map((item) => {
              const isActive = item.id === activeAsset.id;
              const isPub = item.meta.publishedToShop !== false;
              const itemTab = resolveStudioShopTab(item.meta);
              const isDiamond = item.meta.currency === 'diamond' || itemTab === 'diamond';
              return (
                <div
                  key={item.id}
                  data-testid={`studio-lib-card-${item.id}`}
                  className={`bg-white border rounded-lg overflow-hidden flex flex-col ${
                    isActive ? 'border-slate-900 ring-1 ring-slate-900' : 'border-slate-200'
                  }`}
                >
                  <div className="h-32 bg-slate-900 flex items-center justify-center relative overflow-hidden">
                    {item.thumbnailDataUrl ? (
                      <img
                        src={item.thumbnailDataUrl}
                        alt={item.meta.nameEn}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-slate-400 text-[11px]">
                        <div
                          className="w-10 h-10 rounded-lg border border-white/20 flex items-center justify-center"
                          style={{ backgroundColor: item.parts[0]?.color || '#334155' }}
                        >
                          <Box className="w-5 h-5 text-white/90" />
                        </div>
                        <span>
                          {item.parts.length} {en ? 'parts' : 'ชิ้น'}
                        </span>
                      </div>
                    )}
                    <span className="absolute top-1.5 right-1.5 text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-slate-950/80 text-slate-100">
                      {item.meta.footprint[0]}×{item.meta.footprint[1]}
                    </span>
                  </div>
                  <div className="p-2.5 space-y-1.5 flex-1 flex flex-col">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {en ? item.meta.nameEn : item.meta.nameTh}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums truncate">
                        {getCategoryLabel(item.meta.category, en)} ·{' '}
                        {item.meta.buyPrice.toLocaleString()}{' '}
                        {isDiamond ? (en ? 'Gems' : 'เพชร') : (en ? 'Coins' : 'เหรียญ')} · LV.
                        {item.meta.unlockLevel} · {item.parts.length} {en ? 'parts' : 'ชิ้น'}
                      </div>
                    </div>

                    <div
                      className={`text-[11px] font-medium truncate ${
                        isPub ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {isPub
                        ? en
                          ? `Shop: ${getShopTabLabel(itemTab, en)}`
                          : `แสดงในร้าน: ${getShopTabLabel(itemTab, en)}`
                        : en
                          ? 'Hidden from shop'
                          : 'ซ่อนจากร้านค้า'}
                    </div>

                    <div className="pt-1.5 mt-auto flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => handleLoadAsset(item)}
                        className="flex-1 px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-medium cursor-pointer"
                      >
                        {en ? 'Edit' : 'แก้ไข'}
                      </button>
                      <button
                        type="button"
                        data-testid={`studio-lib-toggle-${item.id}`}
                        onClick={() => handleToggleLibraryShop(item)}
                        title={
                          isPub
                            ? en
                              ? 'Hide from shop'
                              : 'ซ่อนจากร้านค้า'
                            : en
                              ? 'Publish to shop'
                              : 'เปิดขายในร้านค้า'
                        }
                        className={`px-2 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                          isPub
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {isPub ? (en ? 'Hide' : 'ซ่อน') : en ? 'Sell' : 'ขาย'}
                      </button>
                      {isPub && onOpenShopTab ? (
                        <button
                          type="button"
                          onClick={() => onOpenShopTab(itemTab)}
                          title={en ? 'Open in shop' : 'เปิดดูในร้านค้า'}
                          aria-label={en ? 'Open in shop' : 'เปิดดูในร้านค้า'}
                          className="px-2 py-1 rounded border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 cursor-pointer"
                        >
                          <Store className="w-3.5 h-3.5" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleSpawnInFarm(item)}
                        title={en ? 'Spawn in farm' : 'วางทดสอบในฟาร์ม'}
                        aria-label={en ? 'Spawn in farm' : 'วางทดสอบในฟาร์ม'}
                        className="px-2 py-1 rounded bg-amber-100 hover:bg-amber-200 text-amber-900 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateAsset(item)}
                        title={en ? 'Duplicate' : 'คัดลอก'}
                        aria-label={en ? 'Duplicate' : 'คัดลอก'}
                        className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteAssetId === item.id ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteAsset(item.id)}
                          className="px-2 py-1 rounded bg-red-600 text-white text-[10px] font-semibold cursor-pointer"
                        >
                          {en ? 'Confirm?' : 'ยืนยัน?'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAssetId(item.id)}
                          title={en ? 'Delete' : 'ลบ'}
                          aria-label={en ? 'Delete' : 'ลบ'}
                          className="px-2 py-1 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredLibrary.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-6 text-center text-xs text-slate-500">
              {en ? 'No matching Studio items found.' : 'ไม่พบโมเดลที่ตรงกับเงื่อนไขการค้นหา'}
            </div>
          ) : null}

          {/* Compact Live Props Editor */}
          <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-900">
                {en
                  ? `Preview Props in Farm (${farmPlacements.length})`
                  : `โมเดลทดสอบชั่วคราวในฟาร์ม (${farmPlacements.length})`}
              </div>
              {farmPlacements.length > 0 ? (
                <button
                  type="button"
                  onClick={handleClearFarmPreviews}
                  className="px-2.5 py-1 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium cursor-pointer"
                >
                  {en ? 'Clear All' : 'ล้างทั้งหมด'}
                </button>
              ) : (
                <span className="text-[11px] text-slate-500">
                  {en
                    ? 'Click "Test in Farm" on any item to preview before selling.'
                    : 'กด "วางทดสอบ" บนโมเดลใดก็ได้เพื่อดูขนาดจริงในฟาร์ม'}
                </span>
              )}
            </div>
            {farmPlacements.length > 0 ? (
              <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                {farmPlacements.map((p) => {
                  const a = assetsById.get(p.assetId);
                  return (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 text-xs"
                    >
                      <span className="font-semibold text-slate-900 min-w-[110px] truncate">
                        {a ? (en ? a.meta.nameEn : a.meta.nameTh) : p.assetId}
                      </span>
                      <label className="flex items-center gap-1 text-[11px]">
                        X
                        <input
                          type="number"
                          min={0}
                          max={17}
                          value={p.gx}
                          onChange={(e) => handleUpdatePlacement(p.id, { gx: Number(e.target.value) })}
                          className="w-12 px-1 py-0.5 rounded border border-slate-200 bg-white font-mono"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-[11px]">
                        Z
                        <input
                          type="number"
                          min={0}
                          max={15}
                          value={p.gz}
                          onChange={(e) => handleUpdatePlacement(p.id, { gz: Number(e.target.value) })}
                          className="w-12 px-1 py-0.5 rounded border border-slate-200 bg-white font-mono"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-[11px]">
                        °
                        <input
                          type="number"
                          step={15}
                          value={p.rotationDeg}
                          onChange={(e) =>
                            handleUpdatePlacement(p.id, { rotationDeg: Number(e.target.value) })
                          }
                          className="w-14 px-1 py-0.5 rounded border border-slate-200 bg-white font-mono"
                        />
                      </label>
                      <label className="flex items-center gap-1 text-[11px]">
                        ×
                        <input
                          type="number"
                          step={0.1}
                          min={0.2}
                          max={4}
                          value={p.scale}
                          onChange={(e) =>
                            handleUpdatePlacement(p.id, { scale: Number(e.target.value) })
                          }
                          className="w-14 px-1 py-0.5 rounded border border-slate-200 bg-white font-mono"
                        />
                      </label>
                      <div className="ml-auto flex gap-1">
                        <button
                          type="button"
                          onClick={() => onFocusStudioPlacement?.(p.id)}
                          className="px-2 py-1 rounded bg-sky-100 hover:bg-sky-200 text-sky-900 cursor-pointer flex items-center gap-1"
                        >
                          <Crosshair className="w-3 h-3" /> {en ? 'Focus' : 'ดู'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemovePlacement(p.id)}
                          aria-label={en ? 'Remove prop' : 'ลบโมเดลทดสอบ'}
                          className="p-1 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* EXPORT / CODE / JSON */}
      {subTab === 'code' ? (
        <div className="space-y-3">
          <section className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
            <div className="text-xs font-bold text-slate-900">
              {en ? 'Real 3D File & Render Exports' : 'ส่งออกไฟล์โมเดล 3D และภาพเรนเดอร์จริง'}
            </div>
            <p className="text-[11px] text-slate-500">
              {en
                ? 'Open .GLB/.GLTF/.OBJ directly in Blender, Unity, Godot, or Three.js. Switch to 3D Builder first if viewport is inactive.'
                : 'นำไฟล์ .GLB / .GLTF / .OBJ / .STL ไปเปิดใน Blender, Unity, Godot หรือเครื่องพิมพ์ 3D ได้ทันที (เปิดหน้าปั้นโมเดล 3D ก่อนส่งออก)'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={exportBusy}
                onClick={() => runRealExport('glb')}
                className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" /> .GLB (Binary GLTF)
              </button>
              <button
                type="button"
                disabled={exportBusy}
                onClick={() => runRealExport('gltf')}
                className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" /> .GLTF (JSON)
              </button>
              <button
                type="button"
                disabled={exportBusy}
                onClick={() => runRealExport('obj')}
                className="px-3 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" /> .OBJ
              </button>
              <button
                type="button"
                disabled={exportBusy}
                onClick={() => runRealExport('stl')}
                className="px-3 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" /> .STL
              </button>
              <button
                type="button"
                disabled={exportBusy}
                onClick={() => runRealExport('png')}
                className="px-3 py-1.5 rounded border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <ImageIcon className="w-3.5 h-3.5" /> .PNG (800×600)
              </button>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <section className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {en ? 'Generated Three.js TypeScript Code' : 'โค้ด TypeScript พร้อมวางในเกม'}
                  </h3>
                  <p className="text-[11px] text-slate-500">src/game/models.ts & data.ts</p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      copyText(
                        generatedCode,
                        'ts',
                        en ? 'TypeScript copied!' : 'คัดลอกโค้ด TypeScript แล้ว!'
                      )
                    }
                    className="px-2.5 py-1.5 rounded bg-slate-900 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'ts' ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {en ? 'Copy .ts' : 'คัดลอกโค้ด'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadFile(`${activeAsset.meta.slug}.model.ts`, generatedCode, 'text/typescript')
                    }
                    className="px-2.5 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> .ts
                  </button>
                </div>
              </div>
              <pre className="bg-slate-950 text-emerald-300 rounded-lg p-3 text-[11px] font-mono overflow-auto max-h-[340px] leading-relaxed">
                {generatedCode}
              </pre>
            </section>

            <section className="bg-white border border-slate-200 rounded-lg p-3 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {en ? 'JSON Bundle Export / Import' : 'ส่งออก / นำเข้าไฟล์ JSON สตูดิโอ'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {en
                    ? `Backup or share all ${assets.length} models.`
                    : `สำรองหรือแชร์โมเดลทั้งหมด ${assets.length} รายการ`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyText(bundleJson, 'json', en ? 'JSON copied!' : 'คัดลอกไฟล์ JSON แล้ว!')
                  }
                  className="px-3 py-1.5 rounded bg-slate-900 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'json' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {en ? 'Copy JSON' : 'คัดลอก JSON'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile('sunnyvale-studio-assets.json', bundleJson, 'application/json')
                  }
                  className="px-3 py-1.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> .json
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {en ? 'Import File' : 'นำเข้าไฟล์'}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => handleImportJson(String(reader.result || ''));
                    reader.readAsText(file);
                    e.target.value = '';
                  }}
                />
              </div>
              <textarea
                rows={7}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='{ "format": "sunnyvale_studio_bundle", "assets": [...] }'
                className="w-full px-2.5 py-2 rounded border border-slate-200 text-[11px] font-mono"
              />
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={() => handleImportJson(importText)}
                className="px-3.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                {en ? 'Import Pasted JSON' : 'นำเข้า JSON ที่วาง'}
              </button>
            </section>
          </div>
        </div>
      ) : null}

      {/* DOC WIKI TAB */}
      {subTab === 'wiki' ? (
        <StudioDocWiki
          lang={lang}
          onTriggerModelImport={() => externalModelInputRef.current?.click()}
          onCreateNewFromModel={(files) => void handleImportExternalModelFiles(files)}
          onCopyText={copyText}
          copiedKey={copiedKey}
        />
      ) : null}
    </div>
  );
};
