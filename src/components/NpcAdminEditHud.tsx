import React, { useMemo, useState } from 'react';
import {
  Archive,
  ChevronDown,
  ChevronUp,
  Crown,
  Move,
  RotateCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { PLACEABLES } from '../game/data';
import { PlaceableKind, PlacedItem } from '../game/types';
import { isMommandayKind } from '../shared/mommandaySet';
import { AdminLang } from './admin/adminI18n';

type PaletteCat = 'all' | 'mommanday' | 'deco' | 'path_fence' | 'tree_plot' | 'building' | 'animal_pet';

function categorizePlaceable(kind: PlaceableKind): PaletteCat {
  if (isMommandayKind(kind)) return 'mommanday';
  if (kind.startsWith('path_') || kind.includes('fence')) return 'path_fence';
  const def = PLACEABLES[kind];
  if (!def) return 'deco';
  if (def.shopTab === 'orchard' || kind === 'plot' || kind.startsWith('tree_')) return 'tree_plot';
  if (def.shopTab === 'machine' || kind === 'barn' || kind === 'silo' || kind === 'windmill') return 'building';
  if (def.shopTab === 'animal' || def.shopTab === 'pet') return 'animal_pet';
  return 'deco';
}

const CAT_LABELS: Array<{ id: PaletteCat; th: string; en: string }> = [
  { id: 'all', th: 'ทั้งหมด', en: 'All' },
  { id: 'mommanday', th: 'MOMMANDAY', en: 'MOMMANDAY' },
  { id: 'deco', th: 'ของตกแต่ง', en: 'Decor' },
  { id: 'path_fence', th: 'ทางเดิน/รั้ว', en: 'Paths/Fences' },
  { id: 'tree_plot', th: 'ต้นไม้/แปลง', en: 'Trees/Plots' },
  { id: 'building', th: 'อาคาร/โรงงาน', en: 'Buildings' },
  { id: 'animal_pet', th: 'สัตว์/เลี้ยง', en: 'Animals/Pets' },
];

export const NpcAdminEditHud: React.FC<{
  lang: AdminLang;
  selectedItem: PlacedItem | null;
  placingKind: PlaceableKind | null;
  itemCount: number;
  onSaveAndReturn: () => void;
  onStartPlace: (kind: PlaceableKind) => void;
  onCancelPlace: () => void;
  onMoveSelected: (id: string) => void;
  onRotateSelected: () => void;
  onStoreSelected: (id: string) => void;
  onDeleteSelected: (id: string) => void;
}> = ({
  lang,
  selectedItem,
  placingKind,
  itemCount,
  onSaveAndReturn,
  onStartPlace,
  onCancelPlace,
  onMoveSelected,
  onRotateSelected,
  onStoreSelected,
  onDeleteSelected,
}) => {
  const en = lang === 'en';
  const [cat, setCat] = useState<PaletteCat>('all');
  const [search, setSearch] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(true);

  const catalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (Object.keys(PLACEABLES) as PlaceableKind[])
      .map((kind) => ({ kind, def: PLACEABLES[kind], cat: categorizePlaceable(kind) }))
      .filter((entry) => {
        if (cat !== 'all' && entry.cat !== cat) return false;
        if (!q) return true;
        return (
          entry.kind.toLowerCase().includes(q) ||
          entry.def.name.toLowerCase().includes(q) ||
          (entry.def.nameEn || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const am = isMommandayKind(a.kind) ? 0 : 1;
        const bm = isMommandayKind(b.kind) ? 0 : 1;
        if (am !== bm) return am - bm;
        return a.def.name.localeCompare(b.def.name, 'th');
      });
  }, [cat, search]);

  const selectedDef = selectedItem ? PLACEABLES[selectedItem.kind] : null;
  const placingDef = placingKind ? PLACEABLES[placingKind] : null;

  return (
    <div className="fixed inset-0 pointer-events-none z-[9990] flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Admin NPC Edit Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/95 border-2 border-amber-400 text-white rounded-xl px-3.5 py-2.5 shadow-xl pointer-events-auto">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
            <Crown className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold leading-tight truncate" data-testid="npc-edit-banner-title">
              {en
                ? 'Managing NPC Farm: Uncle Mommam (Admin Mode)'
                : 'กำลังจัดการฟาร์ม NPC: ลุงมอมแมม (โหมดแอดมิน)'}
            </div>
            <div className="text-[11px] text-amber-200 tabular-nums">
              {en
                ? `${itemCount} objects placed · Free unlimited placement · Auto-saves to npcUncleMommamData`
                : `วางแล้ว ${itemCount} ชิ้น · วางของฟรีไม่จำกัด · บันทึกถาวรลง npcUncleMommamData`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {placingKind ? (
            <button
              type="button"
              onClick={onCancelPlace}
              className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              {en ? `Cancel (${placingDef?.nameEn || placingDef?.name})` : `เลิกวาง (${placingDef?.name || placingKind})`}
            </button>
          ) : null}
          <button
            type="button"
            data-testid="btn-save-return-admin"
            onClick={onSaveAndReturn}
            className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow cursor-pointer whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            {en ? 'Save & Return to Admin' : 'บันทึกและกลับหน้าแอดมิน'}
          </button>
        </div>
      </div>

      {/* Bottom Stack: Selected Item Toolbar + Infinite Admin Decoration Palette */}
      <div className="flex flex-col items-center gap-2 pointer-events-none">
        {selectedItem && selectedDef ? (
          <div className="flex flex-wrap items-center gap-1.5 bg-white/95 border border-slate-300 rounded-xl px-3 py-2 shadow-lg pointer-events-auto">
            <span className="text-xs font-bold text-slate-900 pr-2 border-r border-slate-200">
              {en ? selectedDef.nameEn || selectedDef.name : selectedDef.name}
            </span>
            <button
              type="button"
              onClick={() => onMoveSelected(selectedItem.id)}
              className="px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <Move className="w-3.5 h-3.5" />
              {en ? 'Move' : 'ย้าย'}
            </button>
            <button
              type="button"
              onClick={onRotateSelected}
              className="px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              {en ? 'Rotate' : 'หมุน'}
            </button>
            <button
              type="button"
              onClick={() => onStoreSelected(selectedItem.id)}
              className="px-2.5 py-1 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              {en ? 'Store' : 'เก็บเข้าคลัง'}
            </button>
            <button
              type="button"
              onClick={() => onDeleteSelected(selectedItem.id)}
              className="px-2.5 py-1 rounded-md border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {en ? 'Delete' : 'ลบ'}
            </button>
          </div>
        ) : null}

        <div className="w-full max-w-5xl bg-white/95 border border-slate-300 rounded-xl shadow-2xl overflow-hidden pointer-events-auto">
          <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {CAT_LABELS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCat(c.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    cat === c.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {en ? c.en : c.th}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="relative hidden sm:block">
                <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={en ? 'Search items...' : 'ค้นหาของแต่ง...'}
                  className="pl-6 pr-2 py-1 w-36 rounded-md border border-slate-300 bg-white text-[11px] text-slate-900 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setPaletteOpen((o) => !o)}
                className="p-1 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                aria-label={paletteOpen ? 'Collapse palette' : 'Expand palette'}
              >
                {paletteOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {paletteOpen ? (
            <div className="p-2 flex gap-1.5 overflow-x-auto">
              {catalog.map(({ kind, def }) => {
                const active = placingKind === kind;
                const isMom = isMommandayKind(kind);
                return (
                  <button
                    key={kind}
                    type="button"
                    data-testid={`npc-palette-${kind}`}
                    onClick={() => onStartPlace(kind)}
                    className={`min-w-[104px] max-w-[120px] shrink-0 px-2 py-2 rounded-lg border text-left cursor-pointer transition-colors ${
                      active
                        ? 'border-amber-500 bg-amber-100 ring-2 ring-amber-400/50'
                        : isMom
                          ? 'border-amber-300 bg-amber-50 hover:bg-amber-100'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className="w-5 h-5 rounded border border-black/10 mb-1"
                      style={{ backgroundColor: def.color || '#f59e0b' }}
                    />
                    <div className="text-[11px] font-semibold text-slate-900 leading-tight line-clamp-2">
                      {en ? def.nameEn || def.name : def.name}
                    </div>
                    <div className="text-[10px] text-emerald-700 font-medium mt-0.5">
                      {def.width}×{def.depth} · {en ? 'FREE' : 'ฟรี'}
                    </div>
                  </button>
                );
              })}
              {catalog.length === 0 ? (
                <div className="py-3 px-4 text-xs text-slate-500">
                  {en ? 'No matching items.' : 'ไม่พบไอเทมที่ค้นหา'}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
