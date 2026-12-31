import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Grid3x3,
  Layers,
  LayoutDashboard,
  Lock,
  Move,
  Pin,
  PinOff,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { Lang } from '../game/i18n';
import {
  BUILT_IN_UI_LAYOUT_PRESETS,
  UI_BUTTON_META,
  UI_BUTTON_META_LIST,
  UI_BUTTON_ORDER,
  UI_BUTTON_TINT_OPTIONS,
  UI_WIDGET_META,
  UI_WIDGET_ORDER,
  UiButtonConfig,
  UiButtonGroup,
  UiButtonId,
  UiLayoutConfig,
  UiLayoutProfile,
  UiLayoutStoreState,
  UiWidgetId,
  clampButtonOpacity,
  clampButtonScale,
  clampOpacity,
  clampPct,
  clampScale,
  cloneLayoutConfig,
  createDefaultLayoutConfig,
  exportUiLayoutJson,
  importUiLayoutJson,
  reorderButtonInGroup,
  resetSingleButton,
  snapPct,
} from '../game/uiLayout';

interface UiLayoutSettingsTabProps {
  lang: Lang;
  layoutState: UiLayoutStoreState;
  onUpdateConfig: (next: UiLayoutConfig, activeProfileId?: string) => void;
  onSaveProfile: (name: string) => void;
  onDeleteProfile: (profileId: string) => void;
  onApplyProfile: (profile: UiLayoutProfile) => void;
  onEnterEditMode: (initialMode?: 'panels' | 'buttons') => void;
  onResetAll: () => void;
  onToast?: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
  showAdminControls?: boolean;
}

export const UiLayoutSettingsTab: React.FC<UiLayoutSettingsTabProps> = ({
  lang,
  layoutState,
  onUpdateConfig,
  onSaveProfile,
  onDeleteProfile,
  onApplyProfile,
  onEnterEditMode,
  onResetAll,
  onToast,
  showAdminControls = false,
}) => {
  const isEn = lang === 'en';
  const cfg = layoutState.current;
  const [editScope, setEditScope] = useState<'panels' | 'buttons'>('buttons');
  const [selectedId, setSelectedId] = useState<UiWidgetId>('dock');
  const [selectedBtnId, setSelectedBtnId] = useState<UiButtonId>('dock_plant');
  const [groupFilter, setGroupFilter] = useState<'all' | UiButtonGroup>('all');
  const [newProfileName, setNewProfileName] = useState('');
  const [showJson, setShowJson] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const draggingWidgetRef = useRef<UiWidgetId | null>(null);
  const draggingBtnRef = useRef<UiButtonId | null>(null);

  const sel = cfg.widgets[selectedId];
  const selMeta = UI_WIDGET_META[selectedId];
  const selBtn = cfg.buttons[selectedBtnId];
  const selBtnMeta = UI_BUTTON_META[selectedBtnId];

  const visibleButtonMetas = useMemo(
    () => (showAdminControls ? UI_BUTTON_META_LIST : UI_BUTTON_META_LIST.filter((m) => m.id !== 'top_admin')),
    [showAdminControls]
  );

  const filteredButtons = useMemo(() => {
    const list =
      groupFilter === 'all'
        ? visibleButtonMetas
        : visibleButtonMetas.filter((m) => m.group === groupFilter);
    return [...list].sort((a, b) => {
      if (a.group !== b.group) return a.group.localeCompare(b.group);
      return (cfg.buttons[a.id]?.order ?? a.defaultOrder) - (cfg.buttons[b.id]?.order ?? b.defaultOrder);
    });
  }, [groupFilter, cfg.buttons, visibleButtonMetas]);

  const updateWidget = (id: UiWidgetId, patch: Partial<UiLayoutConfig['widgets'][UiWidgetId]>) => {
    const next = cloneLayoutConfig(cfg);
    next.widgets[id] = { ...next.widgets[id], ...patch };
    onUpdateConfig(next, 'custom_unsaved');
  };

  const updateButton = (id: UiButtonId, patch: Partial<UiButtonConfig>) => {
    const next = cloneLayoutConfig(cfg);
    next.buttons[id] = { ...next.buttons[id], ...patch };
    onUpdateConfig(next, 'custom_unsaved');
  };

  const handleMiniWidgetDown = (e: React.PointerEvent, id: UiWidgetId) => {
    e.stopPropagation();
    setSelectedId(id);
    if (cfg.widgets[id].locked) return;
    draggingWidgetRef.current = id;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleMiniBtnDown = (e: React.PointerEvent, id: UiButtonId) => {
    e.stopPropagation();
    setSelectedBtnId(id);
    if (cfg.buttons[id].locked) return;
    draggingBtnRef.current = id;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleMiniPointerMove = (e: React.PointerEvent) => {
    const box = previewRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const xPct = snapPct(((e.clientX - rect.left) / rect.width) * 100, cfg.snapToGrid, cfg.gridSizePct);
    const yPct = snapPct(((e.clientY - rect.top) / rect.height) * 100, cfg.snapToGrid, cfg.gridSizePct);
    if (draggingWidgetRef.current) {
      updateWidget(draggingWidgetRef.current, { detached: true, xPct, yPct });
    } else if (draggingBtnRef.current) {
      updateButton(draggingBtnRef.current, { detached: true, xPct, yPct });
    }
  };

  const handleMiniPointerUp = () => {
    draggingWidgetRef.current = null;
    draggingBtnRef.current = null;
  };

  const handleSaveNewProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProfileName.trim();
    if (!trimmed) return;
    onSaveProfile(trimmed);
    setNewProfileName('');
    onToast?.(isEn ? `Saved layout "${trimmed}"` : `บันทึกเลเอาต์ "${trimmed}" แล้ว`, 'gold');
  };

  const handleOpenExport = () => {
    setJsonError(null);
    setJsonText(exportUiLayoutJson(cfg, isEn ? 'My Farm UI Layout' : 'เลเอาต์ฟาร์มของฉัน'));
    setShowJson(true);
  };

  const handleCopyJson = () => {
    navigator.clipboard?.writeText(jsonText).then(
      () => onToast?.(isEn ? 'Copied layout JSON' : 'คัดลอก JSON เลเอาต์แล้ว!', 'ok'),
      () => onToast?.(isEn ? 'Copy failed' : 'คัดลอกไม่สำเร็จ', 'warn')
    );
  };

  const handleImportJson = () => {
    const res = importUiLayoutJson(jsonText);
    if (!res.ok) {
      setJsonError(isEn ? res.error : 'รูปแบบ JSON ไม่ถูกต้อง');
      return;
    }
    setJsonError(null);
    onUpdateConfig(res.config, 'custom_unsaved');
    setShowJson(false);
    onToast?.(
      isEn ? `Imported layout "${res.name}"` : `นำเข้าเลเอาต์ "${res.name}" สำเร็จ!`,
      'gold'
    );
  };

  const allProfiles = [...BUILT_IN_UI_LAYOUT_PRESETS, ...layoutState.customProfiles];

  return (
    <div className="space-y-4">
      {/* Primary Action: Live Full-Screen Drag & Drop */}
      <div className="p-3 rounded-xl bg-[#eef9e6] border-2 border-[#6ca853] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="space-y-0.5">
          <div className="text-xs sm:text-sm font-bold text-[#245912] flex items-center gap-1.5">
            <Move className="w-4 h-4 shrink-0" />
            <span>
              {isEn ? 'Customize Every Button & Panel' : 'ปรับตำแหน่ง ขนาด สี และซ่อน/แสดงได้ทุกปุ่ม'}
            </span>
          </div>
          <p className="text-[11px] text-[#3d6b1e] leading-snug">
            {isEn
              ? 'Drag all 31 HUD buttons freely on screen, reorder them, change color/label, or move whole bars.'
              : 'ลากจัดวางได้ครบทั้ง 31 ปุ่มบนหน้าจอจริง สลับลำดับ ซ่อน/แสดง ปรับสี ขนาด และชื่อปุ่มได้อิสระ'}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="btn-open-layout-editor-buttons"
            onClick={() => onEnterEditMode('buttons')}
            className="green-btn px-3.5 py-2 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{isEn ? 'Drag Every Button' : 'ลากปรับทุกปุ่ม'}</span>
          </button>
          <button
            type="button"
            data-testid="btn-open-layout-editor"
            onClick={() => onEnterEditMode('panels')}
            className="wood-btn px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isEn ? 'Move Bars' : 'ย้ายทั้งแผง'}</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher: All Buttons vs Panels */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#e3cea7] border border-[#b58955]">
        <button
          type="button"
          data-testid="layout-scope-buttons"
          onClick={() => setEditScope('buttons')}
          className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            editScope === 'buttons'
              ? 'bg-[#fff8ea] border-2 border-[#6b4226] text-[#3d2614] shadow-sm'
              : 'text-[#6b4226] hover:bg-[#f0e2c6]'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>{isEn ? `Every Button (${UI_BUTTON_ORDER.length})` : `ปรับทีละปุ่ม (${UI_BUTTON_ORDER.length})`}</span>
        </button>
        <button
          type="button"
          data-testid="layout-scope-panels"
          onClick={() => setEditScope('panels')}
          className={`py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
            editScope === 'panels'
              ? 'bg-[#fff8ea] border-2 border-[#6b4226] text-[#3d2614] shadow-sm'
              : 'text-[#6b4226] hover:bg-[#f0e2c6]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{isEn ? 'HUD Panels (5)' : 'แผงรวม (5)'}</span>
        </button>
      </div>

      {/* Interactive Mini Preview Canvas */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#3d2614] flex items-center gap-1.5">
            <LayoutDashboard className="w-4 h-4 text-[#8c5a2b]" />
            <span>
              {editScope === 'buttons'
                ? isEn
                  ? 'Mini Button Preview (drag to float freely)'
                  : 'พรีวิวปุ่ม (ลากปุ่มเพื่อวางตำแหน่งอิสระ)'
                : isEn
                  ? 'Interactive Mini Preview'
                  : 'พรีวิวตำแหน่งแผง (ลากปรับได้ทันที)'}
            </span>
          </span>
          <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#5c391b] cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.snapToGrid}
              onChange={(e) =>
                onUpdateConfig({ ...cloneLayoutConfig(cfg), snapToGrid: e.target.checked }, 'custom_unsaved')
              }
              className="w-3.5 h-3.5 accent-[#4eab2a]"
            />
            <Grid3x3 className="w-3.5 h-3.5" />
            <span>{isEn ? 'Snap Grid' : 'ดูดเส้นกริด'}</span>
          </label>
        </div>
        <div
          ref={previewRef}
          onPointerMove={handleMiniPointerMove}
          onPointerUp={handleMiniPointerUp}
          onPointerCancel={handleMiniPointerUp}
          className="relative w-full aspect-[16/9] rounded-xl border-2 border-[#8f663c] overflow-hidden select-none touch-none"
          style={{
            background: 'linear-gradient(180deg, #9dd5ec 0%, #c8e9b5 48%, #7db856 100%)',
          }}
        >
          {cfg.snapToGrid ? (
            <div
              className="absolute inset-0 pointer-events-none opacity-30"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #3d2614 1px, transparent 1px), linear-gradient(to bottom, #3d2614 1px, transparent 1px)',
                backgroundSize: `${cfg.gridSizePct * 2}% ${cfg.gridSizePct * 2}%`,
              }}
            />
          ) : null}

          {editScope === 'panels'
            ? UI_WIDGET_ORDER.map((id) => {
                const w = cfg.widgets[id];
                const meta = UI_WIDGET_META[id];
                const isSel = selectedId === id;
                const isCol = w.orientation === 'column' && meta.supportsOrientation;
                const bw = isCol ? Math.max(9, meta.previewH * 0.95) : meta.previewW;
                const bh = isCol ? Math.max(22, meta.previewW * 0.72) : meta.previewH;
                return (
                  <button
                    key={id}
                    type="button"
                    onPointerDown={(e) => handleMiniWidgetDown(e, id)}
                    className={`absolute rounded-lg border-2 flex items-center justify-center px-1 text-[9px] font-bold cursor-grab active:cursor-grabbing ${
                      isSel
                        ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614] shadow-md z-20 ring-2 ring-white'
                        : w.visible
                          ? 'bg-[#fff8ea]/90 border-[#a37544] text-[#5c391b] z-10'
                          : 'bg-[#d9cbb3]/60 border-dashed border-[#7a5638] text-[#7a5638] z-10'
                    }`}
                    style={{
                      left: `${w.xPct}%`,
                      top: `${w.yPct}%`,
                      width: `${bw}%`,
                      height: `${bh}%`,
                      transform: `translate(-50%, -50%) scale(${Math.min(1.15, Math.max(0.75, w.scale))})`,
                      opacity: w.visible ? w.opacity : 0.45,
                    }}
                    title={isEn ? meta.labelEn : meta.labelTh}
                  >
                    <span className="truncate">{isEn ? id : meta.labelTh.split(' ')[0]}</span>
                  </button>
                );
              })
            : visibleButtonMetas.map((m) => {
                const b = cfg.buttons[m.id];
                const isSel = selectedBtnId === m.id;
                const show = groupFilter === 'all' || m.group === groupFilter || isSel || b.detached;
                if (!show) return null;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onPointerDown={(e) => handleMiniBtnDown(e, m.id)}
                    className={`absolute rounded-md border flex items-center justify-center px-1 text-[8px] font-bold cursor-grab active:cursor-grabbing whitespace-nowrap ${
                      isSel
                        ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614] z-30 ring-2 ring-white shadow-md'
                        : !b.visible
                          ? 'bg-[#3d2614]/40 border-dashed border-[#fff8ea] text-[#fff8ea] z-10'
                          : b.detached
                            ? 'bg-[#d9f5c9] border-[#2f7d24] text-[#1e4d18] z-20'
                            : 'bg-[#fff8ea]/90 border-[#a37544] text-[#5c391b] z-10'
                    }`}
                    style={{
                      left: `${b.xPct}%`,
                      top: `${b.yPct}%`,
                      transform: `translate(-50%, -50%) scale(${Math.min(1.2, Math.max(0.72, b.scale))})`,
                      opacity: b.visible ? Math.max(0.5, b.opacity) : 0.45,
                    }}
                    title={isEn ? m.labelEn : m.labelTh}
                  >
                    {b.customLabel || (isEn ? m.shortEn : m.shortTh)}
                  </button>
                );
              })}
        </div>
      </section>

      {/* Per-Button Fine Tuning */}
      {editScope === 'buttons' ? (
        <section className="p-3 rounded-xl bg-[#f0e2c6] border-2 border-[#b58955] space-y-3">
          {/* Group Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', isEn ? 'All (31)' : 'ทั้งหมด (31)'],
                ['status', isEn ? 'Status (3)' : 'แถบสถานะ (3)'],
                ['topActions', isEn ? 'Top Bar (20)' : 'ปุ่มด้านบน (20)'],
                ['dock', isEn ? 'Dock (8)' : 'แถบล่าง (8)'],
              ] as const
            ).map(([gid, label]) => (
              <button
                key={gid}
                type="button"
                onClick={() => setGroupFilter(gid)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  groupFilter === gid
                    ? 'bg-[#6b4226] border-[#3d2614] text-[#fff8ea]'
                    : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b] hover:bg-[#fae8c3]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Scrollable Button Picker */}
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-40 overflow-y-auto pr-1">
            {filteredButtons.map((m) => {
              const b = cfg.buttons[m.id];
              const active = selectedBtnId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`layout-pick-btn-${m.id}`}
                  onClick={() => setSelectedBtnId(m.id)}
                  className={`px-2 py-1.5 rounded-lg text-[10px] sm:text-[11px] font-bold border-2 cursor-pointer flex items-center justify-between gap-1 text-left ${
                    active
                      ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
                      : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b] hover:bg-[#fae8c3]'
                  } ${!b.visible ? 'opacity-55' : ''}`}
                >
                  <span className="truncate">{b.customLabel || (isEn ? m.shortEn : m.shortTh)}</span>
                  <span className="flex items-center gap-0.5 shrink-0">
                    {!b.visible ? <EyeOff className="w-3 h-3 text-[#b91c1c]" /> : null}
                    {b.detached ? <PinOff className="w-3 h-3 text-[#15803d]" /> : null}
                    {b.locked ? <Lock className="w-2.5 h-2.5 text-[#92400e]" /> : null}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Button Controls */}
          <div className="pt-2 border-t border-[#d4b68c] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-[#3d2614]">
                {isEn ? selBtnMeta.labelEn : selBtnMeta.labelTh}
                <span className="ml-1.5 text-[10px] text-[#7a5638]">
                  ({selBtn.detached ? (isEn ? 'Floating' : 'วางอิสระ') : isEn ? 'In Bar' : 'อยู่ในแถบ'})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateButton(selectedBtnId, { visible: !selBtn.visible })}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                    selBtn.visible
                      ? 'bg-[#d9f5c9] border-[#52a347] text-[#245912]'
                      : 'bg-[#ffe3e3] border-[#d9534f] text-[#7a211d]'
                  }`}
                >
                  {selBtn.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  <span>{selBtn.visible ? (isEn ? 'Shown' : 'แสดง') : isEn ? 'Hidden' : 'ซ่อน'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateButton(selectedBtnId, { detached: !selBtn.detached })}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                    selBtn.detached
                      ? 'bg-[#dcfce7] border-[#15803d] text-[#14532d]'
                      : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b]'
                  }`}
                  title={isEn ? 'Float button freely anywhere on screen' : 'แยกปุ่มไปวางตรงไหนก็ได้บนหน้าจอ'}
                >
                  {selBtn.detached ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                  <span>{selBtn.detached ? (isEn ? 'Return to Bar' : 'กลับเข้าแถบ') : isEn ? 'Detach' : 'วางอิสระ'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateButton(selectedBtnId, { locked: !selBtn.locked })}
                  className="px-2 py-1 rounded-lg border border-[#c8a372] bg-[#fff8ea] text-[#5c391b] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  title={isEn ? 'Lock/Unlock dragging' : 'ล็อก/ปลดล็อก'}
                >
                  {selBtn.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateConfig(reorderButtonInGroup(cfg, selectedBtnId, -1), 'custom_unsaved')}
                  className="px-1.5 py-1 rounded-lg border border-[#c8a372] bg-[#fff8ea] text-[#5c391b] cursor-pointer"
                  title={isEn ? 'Move earlier in bar' : 'เลื่อนไปข้างหน้า'}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateConfig(reorderButtonInGroup(cfg, selectedBtnId, 1), 'custom_unsaved')}
                  className="px-1.5 py-1 rounded-lg border border-[#c8a372] bg-[#fff8ea] text-[#5c391b] cursor-pointer"
                  title={isEn ? 'Move later in bar' : 'เลื่อนไปข้างหลัง'}
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateConfig(resetSingleButton(cfg, selectedBtnId), 'custom_unsaved')}
                  className="px-2 py-1 rounded-lg border border-[#b58955] bg-[#f7ebd4] text-[#5c391b] text-[11px] font-bold cursor-pointer"
                  title={isEn ? 'Reset this button' : 'รีเซ็ตเฉพาะปุ่มนี้'}
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] font-bold text-[#4a2e16]">
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>{isEn ? 'Horizontal (X)' : 'ตำแหน่งแนวนอน (X)'}</span>
                  <span className="tabular-nums">{Math.round(selBtn.xPct)}%</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={96}
                  step={1}
                  disabled={selBtn.locked}
                  value={selBtn.xPct}
                  onChange={(e) =>
                    updateButton(selectedBtnId, {
                      detached: true,
                      xPct: snapPct(Number(e.target.value), cfg.snapToGrid, cfg.gridSizePct),
                    })
                  }
                  className="w-full accent-[#8c5a2b]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>{isEn ? 'Vertical (Y)' : 'ตำแหน่งแนวตั้ง (Y)'}</span>
                  <span className="tabular-nums">{Math.round(selBtn.yPct)}%</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={96}
                  step={1}
                  disabled={selBtn.locked}
                  value={selBtn.yPct}
                  onChange={(e) =>
                    updateButton(selectedBtnId, {
                      detached: true,
                      yPct: snapPct(Number(e.target.value), cfg.snapToGrid, cfg.gridSizePct),
                    })
                  }
                  className="w-full accent-[#8c5a2b]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>{isEn ? 'Button Scale' : 'ขนาดปุ่ม (Scale)'}</span>
                  <span className="tabular-nums">{Math.round(selBtn.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={180}
                  step={5}
                  value={Math.round(selBtn.scale * 100)}
                  onChange={(e) =>
                    updateButton(selectedBtnId, { scale: clampButtonScale(Number(e.target.value) / 100) })
                  }
                  className="w-full accent-[#4eab2a]"
                />
              </label>
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span>{isEn ? 'Opacity' : 'ความทึบแสง (Opacity)'}</span>
                  <span className="tabular-nums">{Math.round(selBtn.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={100}
                  step={5}
                  value={Math.round(selBtn.opacity * 100)}
                  onChange={(e) =>
                    updateButton(selectedBtnId, { opacity: clampButtonOpacity(Number(e.target.value) / 100) })
                  }
                  className="w-full accent-[#0284c7]"
                />
              </label>
            </div>

            {/* Color Tint Picker */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#4a2e16] mr-1">
                {isEn ? 'Color:' : 'สีปุ่ม:'}
              </span>
              {UI_BUTTON_TINT_OPTIONS.map((tOpt) => {
                const active = (selBtn.tint || 'default') === tOpt.id;
                return (
                  <button
                    key={tOpt.id}
                    type="button"
                    onClick={() => updateButton(selectedBtnId, { tint: tOpt.id })}
                    className={`px-2 py-0.5 rounded-lg border-2 text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                      active ? 'border-[#3d2614] ring-1 ring-white bg-[#fff8ea]' : 'border-[#c8a372] bg-[#fff8ea]/70'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-[#5c391b]/50 shrink-0"
                      style={{ backgroundColor: tOpt.swatch }}
                    />
                    <span>{isEn ? tOpt.labelEn : tOpt.labelTh}</span>
                  </button>
                );
              })}
            </div>

            {/* Label Toggle & Custom Text */}
            {selBtnMeta.supportsLabel ? (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[11px] font-bold text-[#4a2e16] mr-1">
                    {isEn ? 'Label:' : 'ชื่อปุ่ม:'}
                  </span>
                  {(
                    [
                      [undefined, isEn ? 'Auto' : 'ตามแผง'],
                      [true, isEn ? 'Show' : 'แสดง'],
                      [false, isEn ? 'Icon' : 'ซ่อน'],
                    ] as const
                  ).map(([val, lbl]) => (
                    <button
                      key={String(val)}
                      type="button"
                      onClick={() => updateButton(selectedBtnId, { showLabel: val })}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                        selBtn.showLabel === val
                          ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614]'
                          : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={16}
                  value={selBtn.customLabel || ''}
                  onChange={(e) => updateButton(selectedBtnId, { customLabel: e.target.value })}
                  placeholder={isEn ? `Custom text (${selBtnMeta.shortEn})` : `เปลี่ยนชื่อ (${selBtnMeta.shortTh})`}
                  className="flex-1 min-w-0 px-2.5 py-1 rounded-lg bg-[#fffdf7] border border-[#c8a372] text-[11px] font-bold text-[#3d2614] focus:outline-none focus:border-[#6b4226]"
                />
              </div>
            ) : null}
          </div>
        </section>
      ) : (
        /* Per-Widget Fine Tuning (Panels) */
        <section className="p-3 rounded-xl bg-[#f0e2c6] border-2 border-[#b58955] space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {UI_WIDGET_ORDER.map((id) => {
              const meta = UI_WIDGET_META[id];
              const active = selectedId === id;
              const vis = cfg.widgets[id].visible;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedId(id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border-2 cursor-pointer flex items-center gap-1 ${
                    active
                      ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
                      : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b] hover:bg-[#fae8c3]'
                  } ${!vis ? 'opacity-60' : ''}`}
                >
                  {!vis ? <EyeOff className="w-3 h-3" /> : null}
                  <span>{isEn ? meta.labelEn.split(' (')[0] : meta.labelTh.split(' (')[0]}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#d4b68c]">
            <span className="text-xs font-bold text-[#3d2614]">
              {isEn ? selMeta.labelEn : selMeta.labelTh}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateWidget(selectedId, { visible: !sel.visible })}
                className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  sel.visible
                    ? 'bg-[#d9f5c9] border-[#52a347] text-[#245912]'
                    : 'bg-[#ffe3e3] border-[#d9534f] text-[#7a211d]'
                }`}
              >
                {sel.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{sel.visible ? (isEn ? 'Shown' : 'แสดง') : isEn ? 'Hidden' : 'ซ่อน'}</span>
              </button>
              <button
                type="button"
                onClick={() => updateWidget(selectedId, { locked: !sel.locked })}
                className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  sel.locked
                    ? 'bg-[#fef3c7] border-[#d97706] text-[#92400e]'
                    : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b]'
                }`}
              >
                {sel.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>{sel.locked ? (isEn ? 'Locked' : 'ล็อก') : isEn ? 'Unlocked' : 'ปลดล็อก'}</span>
              </button>
              {selMeta.supportsOrientation ? (
                <button
                  type="button"
                  onClick={() =>
                    updateWidget(selectedId, {
                      detached: true,
                      orientation: sel.orientation === 'row' ? 'column' : 'row',
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[#c8a372] bg-[#fff8ea] text-[#5c391b] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {sel.orientation === 'row' ? (
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {sel.orientation === 'row'
                      ? isEn
                        ? 'Horizontal'
                        : 'แนวนอน'
                      : isEn
                        ? 'Vertical'
                        : 'แนวตั้ง'}
                  </span>
                </button>
              ) : null}
              {selMeta.supportsCompactLabels ? (
                <button
                  type="button"
                  onClick={() => updateWidget(selectedId, { compactLabels: !sel.compactLabels })}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                    sel.compactLabels
                      ? 'bg-[#e0f2fe] border-[#0284c7] text-[#075985]'
                      : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b]'
                  }`}
                >
                  {sel.compactLabels
                    ? isEn
                      ? 'Icons Only'
                      : 'เฉพาะไอคอน'
                    : isEn
                      ? 'Show Labels'
                      : 'แสดงชื่อปุ่ม'}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  const def = createDefaultLayoutConfig().widgets[selectedId];
                  updateWidget(selectedId, def);
                }}
                className="px-2 py-1 rounded-lg border border-[#b58955] bg-[#f7ebd4] text-[#5c391b] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                title={isEn ? 'Reset this panel' : 'รีเซ็ตเฉพาะแผงนี้'}
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] font-bold text-[#4a2e16]">
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>{isEn ? 'Horizontal (X)' : 'ตำแหน่งแนวนอน (X)'}</span>
                <span className="tabular-nums">{Math.round(sel.xPct)}%</span>
              </div>
              <input
                type="range"
                min={4}
                max={96}
                step={1}
                disabled={sel.locked}
                value={sel.xPct}
                onChange={(e) =>
                  updateWidget(selectedId, {
                    detached: true,
                    xPct: snapPct(Number(e.target.value), cfg.snapToGrid, cfg.gridSizePct),
                  })
                }
                className="w-full accent-[#8c5a2b]"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>{isEn ? 'Vertical (Y)' : 'ตำแหน่งแนวตั้ง (Y)'}</span>
                <span className="tabular-nums">{Math.round(sel.yPct)}%</span>
              </div>
              <input
                type="range"
                min={4}
                max={96}
                step={1}
                disabled={sel.locked}
                value={sel.yPct}
                onChange={(e) =>
                  updateWidget(selectedId, {
                    detached: true,
                    yPct: snapPct(Number(e.target.value), cfg.snapToGrid, cfg.gridSizePct),
                  })
                }
                className="w-full accent-[#8c5a2b]"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>{isEn ? 'Scale Size' : 'ขนาด UI (Scale)'}</span>
                <span className="tabular-nums">{Math.round(sel.scale * 100)}%</span>
              </div>
              <input
                type="range"
                min={60}
                max={150}
                step={5}
                value={Math.round(sel.scale * 100)}
                onChange={(e) => updateWidget(selectedId, { scale: clampScale(Number(e.target.value) / 100) })}
                className="w-full accent-[#4eab2a]"
              />
            </label>
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>{isEn ? 'Opacity' : 'ความทึบแสง (Opacity)'}</span>
                <span className="tabular-nums">{Math.round(sel.opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={40}
                max={100}
                step={5}
                value={Math.round(sel.opacity * 100)}
                onChange={(e) =>
                  updateWidget(selectedId, { opacity: clampOpacity(Number(e.target.value) / 100) })
                }
                className="w-full accent-[#0284c7]"
              />
            </label>
          </div>
        </section>
      )}

      {/* Presets & Saved Custom Profiles */}
      <section className="space-y-2">
        <div className="text-xs font-bold text-[#3d2614]">
          {isEn ? 'Layout Presets & Saved Profiles' : 'โปรไฟล์เลเอาต์สำเร็จรูปและที่บันทึกไว้'}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {allProfiles.map((prof) => {
            const active = layoutState.activeProfileId === prof.id;
            return (
              <div
                key={prof.id}
                className={`rounded-xl border-2 p-2 flex flex-col gap-1.5 ${
                  active
                    ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614]'
                    : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b]'
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <button
                    type="button"
                    data-testid={`layout-profile-${prof.id}`}
                    onClick={() => onApplyProfile(prof)}
                    className="text-left text-[11px] font-bold leading-snug cursor-pointer flex-1 truncate"
                  >
                    {prof.name}
                  </button>
                  {!prof.builtIn ? (
                    <button
                      type="button"
                      onClick={() => onDeleteProfile(prof.id)}
                      className="text-[#b91c1c] hover:bg-[#fee2e2] rounded p-0.5 cursor-pointer shrink-0"
                      aria-label={isEn ? 'Delete profile' : 'ลบโปรไฟล์'}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  ) : null}
                </div>
                <div className="flex items-center justify-between text-[9px] opacity-80">
                  <span>{prof.builtIn ? (isEn ? 'Preset' : 'สำเร็จรูป') : isEn ? 'Custom' : 'กำหนดเอง'}</span>
                  {active ? <Check className="w-3 h-3 text-[#245912]" /> : null}
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSaveNewProfile} className="flex gap-2">
          <input
            type="text"
            maxLength={32}
            value={newProfileName}
            onChange={(e) => setNewProfileName(e.target.value)}
            placeholder={isEn ? 'New profile name...' : 'ตั้งชื่อโปรไฟล์เลเอาต์ใหม่...'}
            className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-[#fffdf7] border-2 border-[#c8a372] text-xs font-bold text-[#3d2614] focus:outline-none focus:border-[#6b4226]"
          />
          <button
            type="submit"
            disabled={!newProfileName.trim()}
            className="wood-btn px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isEn ? 'Save' : 'บันทึก'}</span>
          </button>
        </form>
      </section>

      {/* Export / Import JSON & Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={handleOpenExport}
            className="px-3 py-1.5 rounded-xl bg-[#fff8ea] hover:bg-[#fae8c3] border-2 border-[#c8a372] text-[11px] font-bold text-[#5c391b] flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isEn ? 'Export / Import JSON' : 'ส่งออก / นำเข้า JSON'}</span>
          </button>
          <button
            type="button"
            onClick={onResetAll}
            className="px-3 py-1.5 rounded-xl bg-[#f5e7cb] hover:bg-[#fff8ea] border-2 border-[#b58955] text-[11px] font-bold text-[#5c391b] flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isEn ? 'Reset UI Layout' : 'คืนค่าเลเอาต์เริ่มต้น'}</span>
          </button>
        </div>
      </div>

      {showJson ? (
        <div className="p-3 rounded-xl bg-[#f0e2c6] border-2 border-[#b58955] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#3d2614]">
              {isEn ? 'Layout JSON Data' : 'ข้อมูล JSON เลเอาต์ UI'}
            </span>
            <button
              type="button"
              onClick={() => setShowJson(false)}
              className="text-[#5c391b] hover:text-[#3d2614] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <textarea
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            className="w-full h-28 p-2 rounded-lg bg-[#fffdf7] border border-[#c8a372] font-mono text-[10px] text-[#3d2614] resize-none"
          />
          {jsonError ? <div className="text-[11px] font-bold text-[#b91c1c]">{jsonError}</div> : null}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCopyJson}
              className="wood-btn px-3 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>{isEn ? 'Copy' : 'คัดลอก'}</span>
            </button>
            <button
              type="button"
              onClick={handleImportJson}
              className="green-btn px-3 py-1 rounded-lg text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer ml-auto"
            >
              <Upload className="w-3 h-3" />
              <span>{isEn ? 'Import' : 'นำเข้าเลเอาต์นี้'}</span>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
};

interface UiLayoutEditOverlayProps {
  lang: Lang;
  draft: UiLayoutConfig;
  initialMode?: 'panels' | 'buttons';
  showAdminControls?: boolean;
  onChangeDraft: (next: UiLayoutConfig) => void;
  onSave: () => void;
  onCancel: () => void;
}

function captureLiveButtonPositions(): Partial<Record<UiButtonId, { xPct: number; yPct: number }>> {
  const result: Partial<Record<UiButtonId, { xPct: number; yPct: number }>> = {};
  if (typeof document === 'undefined' || typeof window === 'undefined') return result;
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);
  for (const id of UI_BUTTON_ORDER) {
    const el = document.querySelector(`[data-ui-btn="${id}"]`) as HTMLElement | null;
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) continue;
    result[id] = {
      xPct: clampPct(((rect.left + rect.width / 2) / vw) * 100),
      yPct: clampPct(((rect.top + rect.height / 2) / vh) * 100),
    };
  }
  return result;
}

export const UiLayoutEditOverlay: React.FC<UiLayoutEditOverlayProps> = ({
  lang,
  draft,
  initialMode = 'buttons',
  showAdminControls = false,
  onChangeDraft,
  onSave,
  onCancel,
}) => {
  const isEn = lang === 'en';
  const [editMode, setEditMode] = useState<'panels' | 'buttons'>(initialMode);
  const [selectedId, setSelectedId] = useState<UiWidgetId>('dock');
  const [selectedBtnId, setSelectedBtnId] = useState<UiButtonId>('dock_plant');
  const [draggingId, setDraggingId] = useState<UiWidgetId | null>(null);
  const [draggingBtnId, setDraggingBtnId] = useState<UiButtonId | null>(null);
  const [inspectorPos, setInspectorPos] = useState<'center' | 'top' | 'bottom'>('center');
  const [livePositions] = useState<Partial<Record<UiButtonId, { xPct: number; yPct: number }>>>(() =>
    captureLiveButtonPositions()
  );

  const sel = draft.widgets[selectedId];
  const selMeta = UI_WIDGET_META[selectedId];
  const selBtn = draft.buttons[selectedBtnId];
  const selBtnMeta = UI_BUTTON_META[selectedBtnId];

  const updateWidget = (id: UiWidgetId, patch: Partial<UiLayoutConfig['widgets'][UiWidgetId]>) => {
    const next = cloneLayoutConfig(draft);
    next.widgets[id] = { ...next.widgets[id], ...patch };
    onChangeDraft(next);
  };

  const updateButton = (id: UiButtonId, patch: Partial<UiButtonConfig>) => {
    const next = cloneLayoutConfig(draft);
    next.buttons[id] = { ...next.buttons[id], ...patch };
    onChangeDraft(next);
  };

  const handlePanelPointerDown = (e: React.PointerEvent, id: UiWidgetId) => {
    e.stopPropagation();
    setSelectedId(id);
    if (draft.widgets[id].locked) return;
    setDraggingId(id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleBtnPointerDown = (e: React.PointerEvent, id: UiButtonId) => {
    e.stopPropagation();
    setSelectedBtnId(id);
    if (draft.buttons[id].locked) return;
    setDraggingBtnId(id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const xPct = snapPct((e.clientX / Math.max(1, window.innerWidth)) * 100, draft.snapToGrid, draft.gridSizePct);
    const yPct = snapPct((e.clientY / Math.max(1, window.innerHeight)) * 100, draft.snapToGrid, draft.gridSizePct);
    if (draggingId) {
      updateWidget(draggingId, { detached: true, xPct, yPct });
    } else if (draggingBtnId) {
      updateButton(draggingBtnId, { detached: true, xPct, yPct });
    }
  };

  const handlePointerUp = () => {
    setDraggingId(null);
    setDraggingBtnId(null);
  };

  const inspectorPosClass =
    inspectorPos === 'top'
      ? 'top-4 left-1/2 -translate-x-1/2'
      : inspectorPos === 'bottom'
        ? 'bottom-4 left-1/2 -translate-x-1/2'
        : 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2';

  return (
    <div
      data-testid="ui-layout-edit-overlay"
      className="fixed inset-0 z-50 pointer-events-auto select-none touch-none"
      style={{ backgroundColor: 'rgba(26, 16, 8, 0.30)' }}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Snap Grid Overlay */}
      {draft.snapToGrid ? (
        <div
          className="absolute inset-0 pointer-events-none opacity-35"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,248,231,0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,248,231,0.55) 1px, transparent 1px)',
            backgroundSize: `${draft.gridSizePct}% ${draft.gridSizePct}%`,
          }}
        />
      ) : null}

      {/* Center Guide Crosshair */}
      <div className="absolute left-1/2 inset-y-0 w-[1px] bg-[#ffde7a]/45 pointer-events-none" />
      <div className="absolute top-1/2 inset-x-0 h-[1px] bg-[#ffde7a]/45 pointer-events-none" />

      {/* Draggable Handles */}
      {editMode === 'panels'
        ? UI_WIDGET_ORDER.map((id) => {
            const w = draft.widgets[id];
            const meta = UI_WIDGET_META[id];
            const isSel = selectedId === id;
            const isCol = w.orientation === 'column' && meta.supportsOrientation;
            const minW = isCol ? 78 : id === 'topActions' ? 240 : id === 'dock' ? 260 : id === 'fps' ? 92 : 180;
            const minH = isCol ? 180 : id === 'dock' ? 56 : id === 'fps' ? 32 : 42;
            return (
              <div
                key={id}
                data-testid={`drag-handle-${id}`}
                onPointerDown={(e) => handlePanelPointerDown(e, id)}
                className={`fixed rounded-2xl border-2 flex items-center justify-center gap-1.5 px-2.5 text-center ${
                  w.locked ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
                } ${
                  isSel
                    ? 'bg-[#ffde7a]/90 border-[#6b4226] text-[#3d2614] shadow-xl ring-2 ring-white z-20'
                    : w.visible
                      ? 'bg-[#fff8ea]/75 border-dashed border-[#6b4226] text-[#3d2614] z-10'
                      : 'bg-[#3d2614]/50 border-dashed border-[#fff8ea]/75 text-[#fff8ea] z-10'
                }`}
                style={{
                  left: `${clampPct(w.xPct)}%`,
                  top: `${clampPct(w.yPct)}%`,
                  minWidth: `${minW}px`,
                  minHeight: `${minH}px`,
                  transform: `translate(-50%, -50%) scale(${clampScale(w.scale)})`,
                  opacity: w.visible ? Math.max(0.6, w.opacity) : 0.65,
                }}
              >
                <Move className="w-3.5 h-3.5 shrink-0" />
                <div className="leading-tight">
                  <div className="text-[11px] font-bold whitespace-nowrap">
                    {isEn ? meta.labelEn.split(' (')[0] : meta.labelTh.split(' (')[0]}
                  </div>
                  <div className="text-[9px] font-mono opacity-80">
                    {Math.round(w.xPct)}%, {Math.round(w.yPct)}% · {Math.round(w.scale * 100)}%
                    {!w.visible ? ` · ${isEn ? 'HIDDEN' : 'ซ่อนอยู่'}` : ''}
                  </div>
                </div>
                {w.locked ? <Lock className="w-3 h-3 shrink-0" /> : null}
              </div>
            );
          })
        : (showAdminControls ? UI_BUTTON_META_LIST : UI_BUTTON_META_LIST.filter((m) => m.id !== 'top_admin')).map((m) => {
            const b = draft.buttons[m.id];
            const isSel = selectedBtnId === m.id;
            const livePos = livePositions[m.id];
            const x = b.detached ? b.xPct : (livePos?.xPct ?? m.defaultX);
            const y = b.detached ? b.yPct : (livePos?.yPct ?? m.defaultY);
            return (
              <div
                key={m.id}
                data-testid={`drag-btn-${m.id}`}
                onPointerDown={(e) => handleBtnPointerDown(e, m.id)}
                className={`fixed rounded-xl border-2 flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-bold whitespace-nowrap ${
                  b.locked ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
                } ${
                  isSel
                    ? 'bg-[#ffde7a]/95 border-[#6b4226] text-[#3d2614] shadow-xl ring-2 ring-white z-25'
                    : !b.visible
                      ? 'bg-[#3d2614]/55 border-dashed border-[#fff8ea] text-[#fff8ea] z-10'
                      : b.detached
                        ? 'bg-[#dcfce7]/90 border-[#15803d] text-[#14532d] z-20'
                        : 'bg-[#fff8ea]/80 border-dashed border-[#6b4226] text-[#3d2614] z-10'
                }`}
                style={{
                  left: `${clampPct(x)}%`,
                  top: `${clampPct(y)}%`,
                  transform: `translate(-50%, -50%) scale(${Math.min(1.5, Math.max(0.75, b.scale))})`,
                  opacity: b.visible ? Math.max(0.65, b.opacity) : 0.6,
                }}
              >
                <span className="truncate max-w-[78px]">
                  {b.customLabel || (isEn ? m.shortEn : m.shortTh)}
                </span>
                {b.locked ? <Lock className="w-2.5 h-2.5 shrink-0" /> : null}
                {!b.visible ? <EyeOff className="w-2.5 h-2.5 shrink-0" /> : null}
              </div>
            );
          })}

      {/* Floating Inspector Toolbar */}
      <div
        className={`fixed ${inspectorPosClass} z-40 wood-panel rounded-2xl p-3 w-[min(95vw,470px)] shadow-2xl space-y-2.5`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-[#c8a372]">
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#e3cea7] border border-[#b58955]">
            <button
              type="button"
              onClick={() => setEditMode('buttons')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                editMode === 'buttons' ? 'bg-[#fff8ea] text-[#3d2614] border border-[#6b4226]' : 'text-[#6b4226]'
              }`}
            >
              {isEn ? 'All Buttons' : 'ทุกปุ่ม'}
            </button>
            <button
              type="button"
              onClick={() => setEditMode('panels')}
              className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                editMode === 'panels' ? 'bg-[#fff8ea] text-[#3d2614] border border-[#6b4226]' : 'text-[#6b4226]'
              }`}
            >
              {isEn ? 'Panels' : 'แผงรวม'}
            </button>
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1 text-[11px] font-bold text-[#5c391b] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.snapToGrid}
                onChange={(e) => onChangeDraft({ ...cloneLayoutConfig(draft), snapToGrid: e.target.checked })}
                className="w-3.5 h-3.5 accent-[#4eab2a]"
              />
              <span>{isEn ? 'Grid' : 'กริด'}</span>
            </label>
            <button
              type="button"
              onClick={() =>
                setInspectorPos((p) => (p === 'center' ? 'bottom' : p === 'bottom' ? 'top' : 'center'))
              }
              className="px-2 py-0.5 rounded-lg bg-[#fff8ea] border border-[#c8a372] text-[10px] font-bold text-[#5c391b] cursor-pointer"
              title={isEn ? 'Move this toolbar' : 'ย้ายกล่องเครื่องมือนี้'}
            >
              {inspectorPos === 'center'
                ? isEn
                  ? 'Center'
                  : 'กลางจอ'
                : inspectorPos === 'top'
                  ? isEn
                    ? 'Top'
                    : 'บน'
                  : isEn
                    ? 'Bottom'
                    : 'ล่าง'}
            </button>
          </div>
        </div>

        {editMode === 'buttons' ? (
          <>
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#3d2614]">
              <span className="truncate">
                {isEn ? selBtnMeta.labelEn : selBtnMeta.labelTh}
                <span className="ml-1.5 text-[10px] font-mono opacity-75">
                  {Math.round(selBtn.xPct)}%, {Math.round(selBtn.yPct)}%
                </span>
              </span>
              <span className="text-[10px] text-[#6e492c] shrink-0">
                {selBtn.detached ? (isEn ? 'Floating' : 'วางอิสระ') : isEn ? 'In Bar' : 'ในแถบ'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-[11px] font-bold text-[#4a2e16]">
              <label className="space-y-0.5">
                <div className="flex justify-between">
                  <span>{isEn ? 'Size' : 'ขนาด'}</span>
                  <span className="tabular-nums">{Math.round(selBtn.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={180}
                  step={5}
                  value={Math.round(selBtn.scale * 100)}
                  onChange={(e) =>
                    updateButton(selectedBtnId, { scale: clampButtonScale(Number(e.target.value) / 100) })
                  }
                  className="w-full accent-[#4eab2a]"
                />
              </label>
              <label className="space-y-0.5">
                <div className="flex justify-between">
                  <span>{isEn ? 'Opacity' : 'ความทึบ'}</span>
                  <span className="tabular-nums">{Math.round(selBtn.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={100}
                  step={5}
                  value={Math.round(selBtn.opacity * 100)}
                  onChange={(e) =>
                    updateButton(selectedBtnId, { opacity: clampButtonOpacity(Number(e.target.value) / 100) })
                  }
                  className="w-full accent-[#0284c7]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {UI_BUTTON_TINT_OPTIONS.map((tOpt) => (
                <button
                  key={tOpt.id}
                  type="button"
                  onClick={() => updateButton(selectedBtnId, { tint: tOpt.id })}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                    (selBtn.tint || 'default') === tOpt.id
                      ? 'border-[#3d2614] ring-2 ring-white scale-110'
                      : 'border-[#a37544]'
                  }`}
                  style={{ backgroundColor: tOpt.swatch }}
                  title={isEn ? tOpt.labelEn : tOpt.labelTh}
                />
              ))}
              {selBtnMeta.supportsLabel ? (
                <button
                  type="button"
                  onClick={() =>
                    updateButton(selectedBtnId, {
                      showLabel: selBtn.showLabel === false ? true : selBtn.showLabel === true ? undefined : false,
                    })
                  }
                  className="ml-auto px-2 py-0.5 rounded-lg border border-[#c8a372] bg-[#fff8ea] text-[#5c391b] text-[10px] font-bold cursor-pointer"
                >
                  {selBtn.showLabel === false
                    ? isEn
                      ? 'Icon Only'
                      : 'ซ่อนชื่อ'
                    : selBtn.showLabel === true
                      ? isEn
                        ? 'Show Text'
                        : 'แสดงชื่อ'
                      : isEn
                        ? 'Auto Label'
                        : 'ชื่อตามแผง'}
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => updateButton(selectedBtnId, { visible: !selBtn.visible })}
                className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  selBtn.visible
                    ? 'bg-[#d9f5c9] border-[#52a347] text-[#245912]'
                    : 'bg-[#ffe3e3] border-[#d9534f] text-[#7a211d]'
                }`}
              >
                {selBtn.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                <span>{selBtn.visible ? (isEn ? 'Show' : 'แสดง') : isEn ? 'Hide' : 'ซ่อน'}</span>
              </button>
              <button
                type="button"
                onClick={() => updateButton(selectedBtnId, { detached: !selBtn.detached })}
                className="px-2 py-1 rounded-lg border border-[#c8a372] bg-[#fff8ea] text-[#5c391b] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {selBtn.detached ? <Pin className="w-3 h-3" /> : <PinOff className="w-3 h-3" />}
                <span>{selBtn.detached ? (isEn ? 'Dock' : 'เข้าแถบ') : isEn ? 'Float' : 'แยกวาง'}</span>
              </button>
              <button
                type="button"
                onClick={() => updateButton(selectedBtnId, { locked: !selBtn.locked })}
                className="px-2 py-1 rounded-lg border border-[#c8a372] bg-[#fff8ea] text-[#5c391b] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {selBtn.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={() => onChangeDraft(reorderButtonInGroup(draft, selectedBtnId, -1))}
                className="px-1.5 py-1 rounded-lg border border-[#c8a372] bg-[#fff8ea] text-[#5c391b] cursor-pointer"
                title={isEn ? 'Move left' : 'เลื่อนซ้าย'}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeDraft(reorderButtonInGroup(draft, selectedBtnId, 1))}
                className="px-1.5 py-1 rounded-lg border border-[#c8a372] bg-[#fff8ea] text-[#5c391b] cursor-pointer"
                title={isEn ? 'Move right' : 'เลื่อนขวา'}
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeDraft(resetSingleButton(draft, selectedBtnId))}
                className="px-2 py-1 rounded-lg border border-[#b58955] bg-[#f5e7cb] text-[#5c391b] text-[10px] font-bold cursor-pointer ml-auto"
                title={isEn ? 'Reset button' : 'รีเซ็ตปุ่มนี้'}
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-xs font-bold text-[#3d2614] truncate">
              {isEn ? selMeta.labelEn.split(' (')[0] : selMeta.labelTh.split(' (')[0]}
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-[11px] font-bold text-[#4a2e16]">
              <label className="space-y-0.5">
                <div className="flex justify-between">
                  <span>{isEn ? 'Size' : 'ขนาด'}</span>
                  <span className="tabular-nums">{Math.round(sel.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={150}
                  step={5}
                  value={Math.round(sel.scale * 100)}
                  onChange={(e) => updateWidget(selectedId, { scale: clampScale(Number(e.target.value) / 100) })}
                  className="w-full accent-[#4eab2a]"
                />
              </label>
              <label className="space-y-0.5">
                <div className="flex justify-between">
                  <span>{isEn ? 'Opacity' : 'ความทึบ'}</span>
                  <span className="tabular-nums">{Math.round(sel.opacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={100}
                  step={5}
                  value={Math.round(sel.opacity * 100)}
                  onChange={(e) =>
                    updateWidget(selectedId, { opacity: clampOpacity(Number(e.target.value) / 100) })
                  }
                  className="w-full accent-[#0284c7]"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateWidget(selectedId, { visible: !sel.visible })}
                className={`px-2 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  sel.visible
                    ? 'bg-[#d9f5c9] border-[#52a347] text-[#245912]'
                    : 'bg-[#ffe3e3] border-[#d9534f] text-[#7a211d]'
                }`}
              >
                {sel.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{sel.visible ? (isEn ? 'Show' : 'แสดง') : isEn ? 'Hide' : 'ซ่อน'}</span>
              </button>
              <button
                type="button"
                onClick={() => updateWidget(selectedId, { locked: !sel.locked })}
                className="px-2 py-1 rounded-lg border border-[#c8a372] bg-[#fff8ea] text-[#5c391b] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                {sel.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>{sel.locked ? (isEn ? 'Locked' : 'ล็อก') : isEn ? 'Unlock' : 'ปลดล็อก'}</span>
              </button>
              {selMeta.supportsOrientation ? (
                <button
                  type="button"
                  onClick={() =>
                    updateWidget(selectedId, {
                      detached: true,
                      orientation: sel.orientation === 'row' ? 'column' : 'row',
                    })
                  }
                  className="px-2 py-1 rounded-lg border border-[#c8a372] bg-[#fff8ea] text-[#5c391b] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  {sel.orientation === 'row' ? (
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowUpDown className="w-3.5 h-3.5" />
                  )}
                  <span>{sel.orientation === 'row' ? (isEn ? 'Row' : 'แนวนอน') : isEn ? 'Col' : 'แนวตั้ง'}</span>
                </button>
              ) : null}
            </div>
          </>
        )}

        <div className="flex items-center gap-2 pt-1 border-t border-[#d4b68c]">
          <button
            type="button"
            onClick={() => onChangeDraft(createDefaultLayoutConfig())}
            className="px-2.5 py-1.5 rounded-xl border-2 border-[#b58955] bg-[#f5e7cb] text-[#5c391b] text-[11px] font-bold flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{isEn ? 'Reset All' : 'รีเซ็ตทั้งหมด'}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="ml-auto px-3 py-1.5 rounded-xl bg-[#f5e7cb] hover:bg-[#fff8ea] border-2 border-[#b58955] text-xs font-bold text-[#5c391b] cursor-pointer"
          >
            {isEn ? 'Cancel' : 'ยกเลิก'}
          </button>
          <button
            type="button"
            data-testid="btn-save-layout-edit"
            onClick={onSave}
            className="green-btn px-4 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{isEn ? 'Save Layout' : 'บันทึกเลเอาต์'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
