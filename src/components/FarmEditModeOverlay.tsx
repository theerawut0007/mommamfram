import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArchiveRestore,
  Check,
  ChevronDown,
  ChevronUp,
  Eraser,
  Flower2,
  Grid3x3,
  Move,
  Paintbrush,
  RotateCw,
  Settings,
  Sprout,
  Trees,
  Warehouse,
  X,
} from 'lucide-react';
import { PLACEABLES } from '../game/data';
import type { PlaceableKind, PlacedItem, SaveState } from '../game/types';
import {
  EDIT_TRAY_CATEGORIES,
  type EditModeUiState,
  type EditTrayCategory,
  canStoreInEditTray,
  groupTrayItemsByCategory,
  isPaintableKind,
  validateEditModeBeforeSave,
} from '../shared/farmEditMode';

const CATEGORY_ICON: Record<EditTrayCategory, React.ComponentType<{ className?: string }>> = {
  fields: Sprout,
  machines: Settings,
  animals: Warehouse,
  trees: Trees,
  decor: Flower2,
};

export interface FarmEditModeOverlayProps {
  editState: EditModeUiState;
  farmState: SaveState;
  selectedItem: PlacedItem | null;
  lang: 'th' | 'en';
  onSave: () => void;
  onCancel: () => void;
  onStoreAll: () => void;
  onTogglePaintMode: () => void;
  onSelectTrayKind: (kind: PlaceableKind) => void;
  onCancelTrayPlacement: () => void;
  onMoveSelected: () => void;
  onRotateSelected: () => void;
  onStoreSelected: () => void;
  onRotatePlacement: () => void;
}

export const FarmEditModeOverlay: React.FC<FarmEditModeOverlayProps> = ({
  editState,
  farmState,
  selectedItem,
  lang,
  onSave,
  onCancel,
  onStoreAll,
  onTogglePaintMode,
  onSelectTrayKind,
  onCancelTrayPlacement,
  onMoveSelected,
  onRotateSelected,
  onStoreSelected,
  onRotatePlacement,
}) => {
  const en = lang === 'en';
  const [activeCategory, setActiveCategory] = useState<EditTrayCategory>('fields');
  const [trayOpen, setTrayOpen] = useState(true);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const validation = useMemo(
    () => validateEditModeBeforeSave(editState.trayItems),
    [editState.trayItems]
  );

  // Auto-jump to the first category with unplaced mandatory items when validation blocks Save
  useEffect(() => {
    if (!editState.validationError) return;
    setTrayOpen(true);
    const firstMissingCat = EDIT_TRAY_CATEGORIES.find(
      (c) => validation.mandatoryByCategory[c.id] > 0
    );
    if (firstMissingCat) {
      setActiveCategory(firstMissingCat.id);
    }
  }, [editState.validationError, editState.missingMandatoryIds.length, validation.mandatoryByCategory]);

  const entries = useMemo(
    () =>
      groupTrayItemsByCategory(
        editState.trayItems,
        farmState.storedDecor || {},
        activeCategory
      ),
    [editState.trayItems, farmState.storedDecor, activeCategory]
  );

  const categoryTotals = useMemo(() => {
    const totals: Record<EditTrayCategory, number> = {
      fields: 0,
      machines: 0,
      animals: 0,
      trees: 0,
      decor: 0,
    };
    for (const c of EDIT_TRAY_CATEGORIES) {
      const grouped = groupTrayItemsByCategory(
        editState.trayItems,
        farmState.storedDecor || {},
        c.id
      );
      totals[c.id] = grouped.reduce((sum, g) => sum + g.totalCount, 0);
    }
    return totals;
  }, [editState.trayItems, farmState.storedDecor]);

  const placingKind = editState.placingFromTrayKind;
  const placingDef = placingKind ? PLACEABLES[placingKind] : null;
  const canPaintCurrent = placingKind ? isPaintableKind(placingKind) : false;

  if (!editState.active) return null;

  return (
    <div
      className="fixed inset-0 z-40 pointer-events-none flex flex-col justify-between"
      data-testid="farm-edit-mode-overlay"
    >
      {/* ---------- TOP EDIT MODE ACTION BAR ---------- */}
      <div className="w-full pt-[max(0.75rem,env(safe-area-inset-top))] px-2 flex flex-col items-center gap-2">
        <div className="pointer-events-auto wood-panel rounded-2xl px-2.5 py-1.5 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 shadow-xl max-w-[96vw]">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#3d2614] text-[#ffe082] text-xs font-extrabold whitespace-nowrap">
            <Grid3x3 className="w-3.5 h-3.5 shrink-0" />
            <span>{en ? 'Edit Farm Mode' : 'โหมดจัดฟาร์ม'}</span>
          </div>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            data-testid="btn-edit-store-all"
            className="px-2.5 py-1.5 rounded-xl bg-[#e67e22] hover:bg-[#d35400] text-white border-2 border-[#6e3609] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-sm"
          >
            <Eraser className="w-3.5 h-3.5 shrink-0" />
            <span>{en ? 'Clear All to Tray' : 'เก็บสิ่งของทั้งหมดเข้าแถบ'}</span>
          </button>

          <button
            type="button"
            onClick={onTogglePaintMode}
            data-testid="btn-edit-paint-mode"
            title={
              en
                ? 'Drag across multiple tiles to place paths, fences, and plots rapidly'
                : 'ลากวางทางเดิน รั้ว และแปลงผักหลายช่องต่อเนื่อง'
            }
            className={`px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors ${
              editState.paintMode
                ? 'bg-[#0284c7] text-white border-[#0c4a6e] shadow-sm'
                : 'bg-[#fff8ea] text-[#4d2d18] border-[#9e7446] hover:bg-[#fef3c7]'
            }`}
          >
            <Paintbrush className="w-3.5 h-3.5 shrink-0" />
            <span>{en ? 'Paint Mode' : 'โหมดลากวาง'}</span>
          </button>

          <div className="w-[2px] h-6 bg-[#c4a173] hidden sm:block" />

          <button
            type="button"
            onClick={onCancel}
            data-testid="btn-edit-cancel"
            className="px-2.5 py-1.5 rounded-xl bg-[#d9534f] hover:bg-[#c9302c] text-white border-2 border-[#6e1f1c] text-[11px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-sm"
          >
            <X className="w-3.5 h-3.5 shrink-0" />
            <span>{en ? 'Cancel' : 'ยกเลิก'}</span>
          </button>

          <button
            type="button"
            onClick={onSave}
            data-testid="btn-edit-save"
            className={`px-3 py-1.5 rounded-xl border-2 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-sm ${
              validation.ok
                ? 'green-btn text-white border-[#1e4610]'
                : 'bg-amber-400 hover:bg-amber-500 text-[#3d2614] border-amber-700'
            }`}
          >
            {validation.ok ? (
              <Check className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {en ? 'Save Layout' : 'บันทึกผังฟาร์ม'}
              {!validation.ok ? ` (${validation.missingMandatory.length})` : ''}
            </span>
          </button>
        </div>

        {/* Inline confirmation popover for "Clear All to Tray" (no window.confirm) */}
        {confirmClearOpen ? (
          <div className="pointer-events-auto bg-[#fff8ea] border-2 border-[#8c5a2b] rounded-2xl px-3.5 py-2.5 shadow-2xl flex flex-col sm:flex-row items-center gap-2.5 max-w-[94vw]">
            <div className="flex items-center gap-2 text-xs font-bold text-[#3d2614]">
              <AlertTriangle className="w-4 h-4 text-[#d97706] shrink-0" />
              <span>
                {en
                  ? 'Sweep all movable items into the temporary tray? (Barn, Silo & obstacles stay on map)'
                  : 'เก็บแปลงผัก โรงงาน คอกสัตว์ ต้นไม้ และของตกแต่งทั้งหมดเข้าแถบชั่วคราวหรือไม่? (โรงนา ไซโล และสิ่งกีดขวางจะยังอยู่)'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="wood-btn px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer"
              >
                {en ? 'No' : 'ยกเลิก'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmClearOpen(false);
                  setTrayOpen(true);
                  onStoreAll();
                }}
                data-testid="btn-edit-confirm-store-all"
                className="px-2.5 py-1 rounded-xl bg-[#e67e22] hover:bg-[#d35400] text-white border border-[#6e3609] text-[11px] font-extrabold cursor-pointer"
              >
                {en ? 'Clear All' : 'ยืนยันเก็บทั้งหมด'}
              </button>
            </div>
          </div>
        ) : null}

        {/* Mandatory validation alert banner */}
        {!validation.ok && editState.validationError ? (
          <div
            data-testid="edit-validation-banner"
            className="pointer-events-auto bg-[#ffe4e6] border-2 border-[#be123c] text-[#881337] rounded-2xl px-3.5 py-1.5 shadow-lg text-[11px] sm:text-xs font-extrabold flex items-center gap-2 max-w-[94vw]"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#be123c]" />
            <span>
              {en
                ? `Place all mandatory structures before saving (${validation.missingMandatory.length} remaining in tray)`
                : `กรุณาวางสิ่งปลูกสร้างหลักให้ครบก่อนบันทึก (เหลืออีก ${validation.missingMandatory.length} ชิ้นในแถบ)`}
            </span>
          </div>
        ) : null}
      </div>

      {/* ---------- BOTTOM CONTEXTUAL STRIP + COLLAPSIBLE TEMPORARY STORAGE TRAY ---------- */}
      <div className="w-full flex flex-col items-center pointer-events-none pb-[max(0.5rem,env(safe-area-inset-bottom))] px-2 gap-1.5">
        {/* Contextual bar when placing from tray */}
        {placingKind && placingDef ? (
          <div className="pointer-events-auto wood-pill px-3 py-1.5 rounded-xl flex items-center gap-2 shadow-lg max-w-[96vw] overflow-x-auto no-scrollbar whitespace-nowrap">
            <span className="text-xs font-extrabold text-[#3d2614]">
              {en ? 'Placing:' : 'กำลังวาง:'} {placingDef.name}
            </span>
            {canPaintCurrent ? (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
                  editState.paintMode
                    ? 'bg-[#0284c7] text-white'
                    : 'bg-[#e7d6b8] text-[#5c391b]'
                }`}
              >
                {editState.paintMode
                  ? en
                    ? 'Drag to paint'
                    : 'ลากเพื่อวางต่อเนื่อง'
                  : en
                    ? 'Tap tile'
                    : 'แตะช่องเพื่อวาง'}
              </span>
            ) : null}
            <button
              type="button"
              onClick={onRotatePlacement}
              className="wood-btn px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{en ? 'Rotate 90°' : 'หมุน 90°'}</span>
            </button>
            <button
              type="button"
              onClick={onCancelTrayPlacement}
              className="px-2 py-1 rounded-lg bg-[#d9534f] text-white text-[11px] font-bold border border-[#6e1f1c] flex items-center gap-1 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>{en ? 'Stop' : 'หยุดวาง'}</span>
            </button>
          </div>
        ) : null}

        {/* Contextual bar when an item on the farm is selected */}
        {!placingKind && selectedItem ? (
          <div className="pointer-events-auto wood-pill px-3 py-1.5 rounded-xl flex items-center gap-1.5 shadow-lg max-w-[96vw] overflow-x-auto no-scrollbar whitespace-nowrap">
            <span className="text-xs font-extrabold text-[#3d2614] mr-1">
              {PLACEABLES[selectedItem.kind].name}
            </span>
            <button
              type="button"
              onClick={onMoveSelected}
              className="wood-btn px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Move className="w-3.5 h-3.5" />
              <span>{en ? 'Move' : 'ย้าย'}</span>
            </button>
            <button
              type="button"
              onClick={onRotateSelected}
              className="wood-btn px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{en ? 'Rotate 90°' : 'หมุน 90°'}</span>
            </button>
            {canStoreInEditTray(selectedItem) ? (
              <button
                type="button"
                onClick={onStoreSelected}
                className="px-2 py-1 rounded-lg bg-[#e67e22] text-white border border-[#6e3609] text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ArchiveRestore className="w-3.5 h-3.5" />
                <span>{en ? 'To Tray' : 'เก็บเข้าแถบ'}</span>
              </button>
            ) : (
              <span className="px-2 py-0.5 rounded-lg bg-[#efe2c6] text-[#6b4226] text-[10px] font-bold">
                {en ? 'Landmark (move/rotate only)' : 'อาคารหลัก (ย้าย/หมุนได้)'}
              </span>
            )}
          </div>
        ) : null}

        {/* Collapse / Expand Tray Handle */}
        <button
          type="button"
          onClick={() => setTrayOpen((v) => !v)}
          data-testid="btn-edit-tray-toggle"
          className="pointer-events-auto wood-pill px-3 py-1 rounded-t-xl rounded-b-md text-[11px] font-extrabold text-[#3d2614] flex items-center gap-1.5 shadow cursor-pointer"
        >
          {trayOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          <span>
            {en ? 'Temporary Storage Tray' : 'แถบเก็บของชั่วคราว'}
            {editState.trayItems.length > 0 ? ` (${editState.trayItems.length})` : ''}
          </span>
          {!validation.ok ? (
            <span className="px-1.5 py-0.2 rounded-full bg-[#be123c] text-white text-[10px]">
              !{validation.missingMandatory.length}
            </span>
          ) : null}
        </button>

        {/* Collapsible Temporary Storage Tray Drawer */}
        {trayOpen ? (
          <div
            data-testid="edit-storage-tray"
            className="pointer-events-auto wood-panel rounded-2xl w-full max-w-[940px] px-2.5 py-2 shadow-2xl flex flex-col gap-2"
          >
            {/* 5 Category Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {EDIT_TRAY_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICON[cat.id];
                const isActive = activeCategory === cat.id;
                const total = categoryTotals[cat.id];
                const missing = validation.mandatoryByCategory[cat.id];
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`relative px-2.5 py-1.5 rounded-xl border-2 text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[#3d2614] text-[#ffe082] border-[#1f1209]'
                        : missing > 0 && editState.validationError
                          ? 'bg-[#ffe4e6] text-[#881337] border-[#be123c]'
                          : 'bg-[#fff8ea] text-[#5c391b] border-[#c8a372] hover:bg-[#fef3c7]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{en ? cat.labelEn : cat.labelTh}</span>
                    {total > 0 ? (
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                          isActive
                            ? 'bg-[#ffe082] text-[#3d2614]'
                            : missing > 0
                              ? 'bg-[#be123c] text-white'
                              : 'bg-[#e7d6b8] text-[#4d2d18]'
                        }`}
                      >
                        {total}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Horizontal scrollable item cards */}
            <div className="flex items-stretch gap-2 overflow-x-auto pb-1 min-h-[78px]">
              {entries.length === 0 ? (
                <div className="w-full flex items-center justify-center text-xs font-bold text-[#7c5a37] py-4">
                  {en
                    ? 'No items in this category. Tap any object on the farm to move, rotate, or store it here.'
                    : 'ยังไม่มีสิ่งของในหมวดนี้ — แตะสิ่งของบนฟาร์มเพื่อย้าย หมุน หรือเก็บเข้าแถบ'}
                </div>
              ) : (
                entries.map((entry) => {
                  const isSelected = placingKind === entry.kind;
                  const isMissingError = editState.validationError && entry.mandatoryCount > 0;
                  return (
                    <button
                      key={entry.kind}
                      type="button"
                      onClick={() => onSelectTrayKind(entry.kind)}
                      className={`relative min-w-[96px] max-w-[116px] px-2 py-2 rounded-xl border-2 flex flex-col items-center justify-between gap-1 cursor-pointer shrink-0 transition-transform active:scale-95 ${
                        isSelected
                          ? 'bg-[#dcfce7] border-[#15803d] ring-2 ring-[#22c55e]'
                          : isMissingError
                            ? 'bg-[#ffe4e6] border-[#be123c]'
                            : 'bg-[#fff8ea] border-[#b89060] hover:bg-[#fef3c7]'
                      }`}
                    >
                      <span
                        className="w-8 h-8 rounded-lg border border-black/20 shadow-inner flex items-center justify-center text-white font-black text-xs"
                        style={{ backgroundColor: entry.color }}
                      >
                        {entry.name.slice(0, 1)}
                      </span>
                      <span className="text-[10px] leading-tight font-extrabold text-[#3d2614] text-center line-clamp-2">
                        {entry.name}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="px-1.5 py-0.2 rounded-full bg-[#3d2614] text-[#ffe082] text-[10px] font-extrabold tabular-nums">
                          ×{entry.totalCount}
                        </span>
                        {entry.paintable ? (
                          <Paintbrush className="w-3 h-3 text-[#0284c7]" />
                        ) : null}
                      </div>
                      {entry.mandatoryCount > 0 ? (
                        <span className="absolute -top-1.5 -left-1 px-1.5 py-0.2 rounded-full bg-[#be123c] text-white text-[9px] font-extrabold shadow">
                          {en ? 'Required' : 'ต้องวาง'}
                        </span>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
