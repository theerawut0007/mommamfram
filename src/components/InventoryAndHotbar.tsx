import React, { useMemo, useState } from 'react';
import {
  Backpack,
  Droplets,
  Hand,
  Lock,
  Package,
  Scissors,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { FertilizerIcon, MaterialIcon, ProductIcon } from './Icons';
import {
  InventoryCategory,
  InventorySlot,
  SlotRef,
  resolveItemMeta,
} from '../game/inventorySystem';
import { CropId, FertilizerId, ProductId } from '../game/types';
import { isAccountBoundItem } from '../shared/mommandaySet';

export function FpItemIcon({
  itemId,
  className = 'w-6 h-6',
}: {
  itemId: string;
  className?: string;
}) {
  const meta = resolveItemMeta(itemId);
  if (!meta) return null;

  if (meta.source === 'builtin') {
    if (meta.subId === 'hand') return <Hand className={`${className} text-[#8f5829]`} />;
    if (meta.subId === 'harvest') return <Scissors className={`${className} text-[#c88211]`} />;
    if (meta.subId === 'water') return <Droplets className={`${className} text-[#2596d4]`} />;
    return <Sparkles className={`${className} text-[#8f5829]`} />;
  }
  if (meta.source === 'seed') {
    return <ProductIcon id={meta.subId as CropId} className={className} />;
  }
  if (meta.source === 'product') {
    return <ProductIcon id={meta.subId as ProductId} className={className} />;
  }
  if (meta.source === 'fertilizer') {
    return <FertilizerIcon id={meta.subId as FertilizerId} className={className} />;
  }
  if (meta.source === 'material') {
    return (
      <MaterialIcon
        id={meta.subId as 'screw' | 'plank' | 'tape' | 'axe' | 'saw' | 'dynamite'}
        className={className}
      />
    );
  }
  return (
    <div
      className={`${className} rounded-lg flex items-center justify-center`}
      style={{ backgroundColor: `${meta.color}33`, color: '#5b391d' }}
    >
      <Package className="w-4 h-4" />
    </div>
  );
}

interface FpHotbarProps {
  hotbar: InventorySlot[];
  activeSlot: number;
  onSelectSlot: (idx: number) => void;
  onToggleInventory: () => void;
}

export const FpHotbar: React.FC<FpHotbarProps> = ({
  hotbar,
  activeSlot,
  onSelectSlot,
  onToggleInventory,
}) => {
  const activeEntry = hotbar[activeSlot];
  const activeMeta = resolveItemMeta(activeEntry?.item_id);

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      className="pointer-events-none fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 z-30 max-w-[calc(100vw-0.75rem)]"
    >
      {/* Subtle active item pill label */}
      {activeMeta ? (
        <div className="px-2.5 py-0.5 rounded-full bg-[#fffaf0]/78 backdrop-blur-md border border-[#f5e7cb]/80 text-[11px] font-semibold text-[#4a2e16] shadow-sm whitespace-nowrap">
          {activeMeta.name}
          {!activeMeta.infinite && activeEntry?.count > 0 ? (
            <span className="ml-1.5 text-[#8a6035] tabular-nums">×{activeEntry.count}</span>
          ) : null}
        </div>
      ) : null}

      {/* Minimalist Glassmorphic Floating Dock */}
      <div className="pointer-events-auto flex items-center gap-1.5 px-2 py-1.5 rounded-2xl bg-[#fff9ec]/72 backdrop-blur-md border border-[#fff4dc]/80 shadow-[0_10px_28px_rgba(45,26,10,0.2)] max-w-full overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 sm:gap-1.5">
          {hotbar.map((slot, i) => {
            const meta = resolveItemMeta(slot.item_id);
            const active = i === activeSlot;
            return (
              <button
                key={slot.slot_index}
                type="button"
                data-testid={`fp-hotbar-slot-${i}`}
                onContextMenu={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  e.currentTarget.blur();
                  onSelectSlot(i);
                }}
                title={meta ? `${meta.name} (${i + 1})` : `ช่อง ${i + 1}`}
                aria-label={meta ? `ช่อง ${i + 1}: ${meta.name}` : `ช่องว่าง ${i + 1}`}
                className={`relative w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center cursor-pointer transition-all duration-150 shrink-0 touch-none ${
                  active
                    ? 'scale-105 bg-[#fff6d6]/95 ring-2 ring-[#f5b638] shadow-[0_0_16px_rgba(245,182,56,0.45)] z-10'
                    : 'bg-[#fffcf5]/55 border border-[#e9d9be]/70 hover:bg-[#fff7e3]/80'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-1 text-[8px] sm:text-[9px] font-bold leading-none ${
                    active ? 'text-[#a86a0c]' : 'text-[#8a6a4b]/75'
                  }`}
                >
                  {i + 1}
                </span>

                {meta && slot.item_id ? (
                  <FpItemIcon itemId={slot.item_id} className="w-5 h-5 sm:w-6 sm:h-6" />
                ) : null}

                {meta && !meta.infinite && slot.count > 0 ? (
                  <span className="absolute bottom-0.5 right-0.5 min-w-[15px] h-[14px] px-1 rounded-md bg-[#4a2e16]/80 text-[#fff8eb] text-[9px] font-bold leading-none flex items-center justify-center tabular-nums">
                    {slot.count}
                  </span>
                ) : meta?.source === 'seed' ? (
                  <span className="absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full bg-[#4eab2a]/90 border border-white/80" />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="w-px h-7 bg-[#d8c09c]/60 mx-0.5 shrink-0" />

        {/* Minimal Bag Toggle Button */}
        <button
          type="button"
          data-testid="btn-fp-inventory"
          onContextMenu={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            onToggleInventory();
          }}
          title="เปิดกระเป๋า (I / E)"
          aria-label="เปิดกระเป๋าเก็บของ"
          className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-[#fffcf5]/75 border border-[#e3cfa9]/85 hover:bg-[#ffebb8]/90 text-[#5c391b] flex flex-col items-center justify-center cursor-pointer transition-all duration-150 shrink-0 touch-none active:scale-95"
        >
          <Backpack className="w-4 h-4 sm:w-[1.15rem] sm:h-[1.15rem]" />
          <span className="text-[7px] sm:text-[8px] font-bold leading-none mt-0.5">I</span>
        </button>
      </div>
    </div>
  );
};

interface FpInventoryPanelProps {
  hotbar: InventorySlot[];
  inventory: InventorySlot[];
  activeSlot: number;
  onClose: () => void;
  onSelectHotbar: (idx: number) => void;
  onMoveSlot: (from: SlotRef, to: SlotRef) => void;
  onUseItem: (ref: SlotRef) => void;
  onDropItem: (ref: SlotRef) => void;
}

const CATEGORIES: Array<{ id: InventoryCategory; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'crops', label: 'พืช/เมล็ด' },
  { id: 'produce', label: 'ผลผลิต/อาหาร' },
  { id: 'tools', label: 'เครื่องมือ' },
  { id: 'decor', label: 'ของตกแต่ง' },
];

export const FpInventoryPanel: React.FC<FpInventoryPanelProps> = ({
  hotbar,
  inventory,
  activeSlot,
  onClose,
  onSelectHotbar,
  onMoveSlot,
  onUseItem,
  onDropItem,
}) => {
  const [category, setCategory] = useState<InventoryCategory>('all');
  const [selectedRef, setSelectedRef] = useState<SlotRef | null>({
    area: 'hotbar',
    slot_index: activeSlot,
  });
  const [dragRef, setDragRef] = useState<SlotRef | null>(null);

  const selectedSlot = useMemo(() => {
    if (!selectedRef) return null;
    const arr = selectedRef.area === 'hotbar' ? hotbar : inventory;
    return arr[selectedRef.slot_index] || null;
  }, [selectedRef, hotbar, inventory]);

  const selectedMeta = resolveItemMeta(selectedSlot?.item_id);

  const isSelected = (area: 'hotbar' | 'inventory', idx: number) =>
    selectedRef?.area === area && selectedRef?.slot_index === idx;

  const handleSlotTap = (ref: SlotRef, slot: InventorySlot) => {
    // Click-to-select, then click-destination to swap/stack (works seamlessly on mobile & PC!)
    if (!selectedRef) {
      setSelectedRef(slot.item_id ? ref : null);
      return;
    }
    if (selectedRef.area === ref.area && selectedRef.slot_index === ref.slot_index) {
      setSelectedRef(null);
      return;
    }
    const srcArr = selectedRef.area === 'hotbar' ? hotbar : inventory;
    const srcSlot = srcArr[selectedRef.slot_index];
    if (srcSlot?.item_id) {
      onMoveSlot(selectedRef, ref);
      setSelectedRef(ref);
      if (ref.area === 'hotbar') onSelectHotbar(ref.slot_index);
    } else {
      setSelectedRef(slot.item_id ? ref : null);
    }
  };

  const matchesCategory = (slot: InventorySlot) => {
    if (category === 'all') return true;
    const meta = resolveItemMeta(slot.item_id);
    return meta ? meta.category === category : false;
  };

  const renderSlot = (slot: InventorySlot, area: 'hotbar' | 'inventory') => {
    const meta = resolveItemMeta(slot.item_id);
    const dimmed = category !== 'all' && slot.item_id && !matchesCategory(slot);
    const selected = isSelected(area, slot.slot_index);
    const isActiveHb = area === 'hotbar' && slot.slot_index === activeSlot;

    return (
      <button
        key={`${area}-${slot.slot_index}`}
        type="button"
        draggable={!!slot.item_id}
        data-testid={`inv-${area}-${slot.slot_index}`}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={() => {
          if (slot.item_id) setDragRef({ area, slot_index: slot.slot_index });
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (dragRef) {
            onMoveSlot(dragRef, { area, slot_index: slot.slot_index });
            setSelectedRef({ area, slot_index: slot.slot_index });
            if (area === 'hotbar') onSelectHotbar(slot.slot_index);
            setDragRef(null);
          }
        }}
        onDragEnd={() => setDragRef(null)}
        onClick={() => handleSlotTap({ area, slot_index: slot.slot_index }, slot)}
        title={meta ? meta.name : 'ช่องว่าง'}
        className={`relative aspect-square rounded-xl flex items-center justify-center cursor-pointer transition-all duration-150 touch-none ${
          selected
            ? 'scale-105 bg-[#fff5d1]/95 ring-2 ring-[#f5b638] shadow-[0_0_14px_rgba(245,182,56,0.45)] z-10'
            : isActiveHb
              ? 'bg-[#fff9e6]/90 ring-1 ring-[#d8a136]/80'
              : 'bg-[#fffcf5]/65 border border-[#e7d6b8]/75 hover:bg-[#fff6de]/90'
        } ${dimmed ? 'opacity-30' : ''}`}
      >
        {area === 'hotbar' ? (
          <span className="absolute top-0.5 left-1 text-[8px] font-bold text-[#8a6a4b]/75 leading-none">
            {slot.slot_index + 1}
          </span>
        ) : null}

        {meta && slot.item_id ? (
          <FpItemIcon itemId={slot.item_id} className="w-6 h-6 sm:w-7 sm:h-7" />
        ) : null}

        {meta && !meta.infinite && slot.count > 0 ? (
          <span className="absolute bottom-0.5 right-0.5 min-w-[16px] h-[15px] px-1 rounded-md bg-[#4a2e16]/82 text-[#fff8eb] text-[9px] font-bold leading-none flex items-center justify-center tabular-nums">
            {slot.count}
          </span>
        ) : meta?.source === 'seed' ? (
          <span className="absolute bottom-1 right-1 w-2 h-2 rounded-full bg-[#4eab2a]/90 border border-white/80" />
        ) : null}
      </button>
    );
  };

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onClick={onClose}
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-[#261608]/35 backdrop-blur-[2px] select-none"
    >
      <div
        data-testid="fp-inventory-panel"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] max-h-[88vh] overflow-y-auto rounded-3xl bg-[#fff9ef]/86 backdrop-blur-lg border border-[#fff2d6]/90 shadow-[0_24px_56px_rgba(32,18,8,0.28)] p-4 sm:p-5 text-[#3d2614]"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-2xl bg-[#f5b638]/25 border border-[#f5b638]/50 flex items-center justify-center text-[#8a5708]">
              <Backpack className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg leading-tight">
                กระเป๋า (Inventory)
              </h2>
              <p className="text-[11px] text-[#7c5a37]">
                แตะเพื่อเลือกและย้ายสลับช่อง · หรือลากวาง (I / E / Esc)
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="btn-close-fp-inventory"
            onClick={onClose}
            aria-label="ปิดกระเป๋า"
            className="w-9 h-9 rounded-xl bg-[#fffcf5]/80 border border-[#e3cfa9] hover:bg-[#ffebb8] flex items-center justify-center cursor-pointer text-[#5c391b]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-2 mb-2 border-b border-[#e8d6b7]/70">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#4a2e16] text-[#fff8eb]'
                    : 'bg-[#fffcf5]/75 border border-[#e5d2b2]/80 text-[#6b4623] hover:bg-[#fff1cf]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Main 27-slot Inventory Grid */}
        <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5 mb-3">
          {inventory.map((slot) => renderSlot(slot, 'inventory'))}
        </div>

        {/* Selected Item Tooltip / Action Card */}
        <div className="rounded-2xl bg-[#fffcf5]/75 border border-[#e6d5b8]/80 px-3 py-2.5 mb-3 min-h-[64px] flex items-center justify-between gap-3">
          {selectedMeta && selectedSlot && selectedSlot.item_id ? (
            <>
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#fff3d2]/85 border border-[#efd9ab] flex items-center justify-center shrink-0">
                  <FpItemIcon itemId={selectedSlot.item_id} className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs sm:text-sm font-bold text-[#3d2614] truncate">
                      {selectedMeta.name}
                    </span>
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#f0e0c0]/80 text-[#6b4420] tabular-nums">
                      {selectedMeta.infinite
                        ? 'พร้อมใช้'
                        : `${selectedSlot.count}/${selectedMeta.max_stack}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#7a5837] line-clamp-2">
                    {selectedMeta.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {selectedRef ? (
                  <button
                    type="button"
                    data-testid="btn-inv-use"
                    onClick={() => onUseItem(selectedRef)}
                    className="green-btn px-3 py-1.5 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
                  >
                    ใช้งาน
                  </button>
                ) : null}
                {selectedRef &&
                !selectedMeta.infinite &&
                !(selectedMeta.source === 'decor' && isAccountBoundItem(selectedMeta.subId)) ? (
                  <button
                    type="button"
                    data-testid="btn-inv-drop"
                    onClick={() => onDropItem(selectedRef)}
                    title="ทิ้ง 1 ชิ้น"
                    aria-label="ทิ้งไอเทม 1 ชิ้น"
                    className="w-8 h-8 rounded-xl bg-[#fdeaea] border border-[#e6b3b3] text-[#a62d26] hover:bg-[#fcd4d4] flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : selectedRef &&
                  selectedMeta.source === 'decor' &&
                  isAccountBoundItem(selectedMeta.subId) ? (
                  <span
                    data-testid="badge-inv-account-bound"
                    title="ไอเทมเฉพาะบัญชี ห้ามขายหรือลบ"
                    className="px-2 py-1 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Lock className="w-3 h-3" />
                    ล็อกเฉพาะบัญชี
                  </span>
                ) : null}
              </div>
            </>
          ) : (
            <div className="text-[11px] text-[#8a6a4b] w-full text-center">
              เลือกช่องไอเทมเพื่อดูรายละเอียด ย้ายไปยัง Hotbar หรือใช้งาน
            </div>
          )}
        </div>

        {/* Mirrored 9-slot Hotbar inside Inventory for easy rearrangement */}
        <div>
          <div className="flex items-center justify-between text-[10px] font-bold text-[#7c5a37] mb-1.5 px-0.5">
            <span>ทางลัด Hotbar (1–9)</span>
            <span>ลากหรือแตะสลับกับกระเป๋าได้ทันที</span>
          </div>
          <div className="grid grid-cols-9 gap-1 sm:gap-1.5">
            {hotbar.map((slot) => renderSlot(slot, 'hotbar'))}
          </div>
        </div>
      </div>
    </div>
  );
};
