import type React from 'react';

// Customizable UI Layout Manager (persisted in localStorage, 100% client-side)
// Supports both panel-level layout customization and per-button customization for every HUD control.

export type UiWidgetId = 'status' | 'topActions' | 'dock' | 'fps' | 'announcement';

export type UiOrientation = 'row' | 'column';

export type UiButtonGroup = 'status' | 'topActions' | 'dock';

export type UiButtonTint = 'default' | 'gold' | 'green' | 'blue' | 'rose' | 'purple' | 'dark';

export type UiButtonId =
  // Status cluster (3)
  | 'status_level'
  | 'status_coins'
  | 'status_diamonds'
  // Top actions & clock (20)
  | 'top_clock'
  | 'top_lang'
  | 'top_tom'
  | 'top_mine'
  | 'top_lake'
  | 'top_town'
  | 'top_quests'
  | 'top_daily'
  | 'top_mailbox'
  | 'top_multiplayer'
  | 'top_admin'
  | 'top_friends'
  | 'top_account'
  | 'top_fpv'
  | 'top_grid'
  | 'top_graphics'
  | 'top_layout_json'
  | 'top_music'
  | 'top_mute'
  | 'top_pause'
  // Bottom control dock (9)
  | 'dock_interact'
  | 'dock_plant'
  | 'dock_harvest'
  | 'dock_edit'
  | 'dock_shop'
  | 'dock_storage'
  | 'dock_orders'
  | 'dock_roadside'
  | 'dock_bag';

export interface UiWidgetConfig {
  id: UiWidgetId;
  /** Whether the widget uses custom free-floating coordinates (false = native responsive anchor) */
  detached: boolean;
  /** Center X position in viewport percentage (4..96) */
  xPct: number;
  /** Center Y position in viewport percentage (4..96) */
  yPct: number;
  /** Scale factor (0.6..1.5) */
  scale: number;
  /** Opacity factor (0.4..1.0) */
  opacity: number;
  /** Whether the widget is visible during normal gameplay */
  visible: boolean;
  /** Layout direction for multi-button clusters */
  orientation: UiOrientation;
  /** Hide text labels on icon buttons where supported */
  compactLabels?: boolean;
  /** Lock widget against accidental dragging in edit mode */
  locked?: boolean;
}

export interface UiButtonConfig {
  id: UiButtonId;
  /** Whether the button is freely positioned anywhere on screen (outside its bar) */
  detached: boolean;
  /** Center X position in viewport percentage (4..96) when detached */
  xPct: number;
  /** Center Y position in viewport percentage (4..96) when detached */
  yPct: number;
  /** Scale factor (0.5..1.8) */
  scale: number;
  /** Opacity factor (0.3..1.0) */
  opacity: number;
  /** Whether the button is visible */
  visible: boolean;
  /** Sort order within its parent group when docked */
  order: number;
  /** Explicit label visibility (undefined = inherit parent bar setting) */
  showLabel?: boolean;
  /** Optional custom short display label */
  customLabel?: string;
  /** Optional color theme override */
  tint?: UiButtonTint;
  /** Lock button against accidental dragging in edit mode */
  locked?: boolean;
}

export interface UiLayoutConfig {
  snapToGrid: boolean;
  gridSizePct: number;
  widgets: Record<UiWidgetId, UiWidgetConfig>;
  buttons: Record<UiButtonId, UiButtonConfig>;
}

export interface UiLayoutProfile {
  id: string;
  name: string;
  builtIn?: boolean;
  updatedAtMs: number;
  config: UiLayoutConfig;
}

export interface UiLayoutStoreState {
  activeProfileId: string;
  current: UiLayoutConfig;
  customProfiles: UiLayoutProfile[];
}

export interface UiButtonMeta {
  id: UiButtonId;
  group: UiButtonGroup;
  labelTh: string;
  labelEn: string;
  shortTh: string;
  shortEn: string;
  defaultOrder: number;
  defaultX: number;
  defaultY: number;
  supportsLabel: boolean;
  supportsTint: boolean;
}

export const UI_LAYOUT_STORAGE_KEY = 'sunnyvale_ui_layout_v1';

export const UI_WIDGET_META: Record<
  UiWidgetId,
  {
    id: UiWidgetId;
    labelTh: string;
    labelEn: string;
    supportsOrientation: boolean;
    supportsCompactLabels: boolean;
    previewW: number;
    previewH: number;
  }
> = {
  status: {
    id: 'status',
    labelTh: 'แถบสถานะ (LV/เหรียญ/เพชร)',
    labelEn: 'Status Bar (LV/Coins/Gems)',
    supportsOrientation: true,
    supportsCompactLabels: false,
    previewW: 26,
    previewH: 10,
  },
  topActions: {
    id: 'topActions',
    labelTh: 'แถบปุ่มลัด & เวลาด้านบน',
    labelEn: 'Top Clock & Action Bar',
    supportsOrientation: true,
    supportsCompactLabels: true,
    previewW: 54,
    previewH: 11,
  },
  dock: {
    id: 'dock',
    labelTh: 'แถบเครื่องมือหลัก',
    labelEn: 'Main Control Dock',
    supportsOrientation: true,
    supportsCompactLabels: true,
    previewW: 48,
    previewH: 13,
  },
  fps: {
    id: 'fps',
    labelTh: 'ตัวนับ FPS',
    labelEn: 'FPS Counter',
    supportsOrientation: false,
    supportsCompactLabels: false,
    previewW: 12,
    previewH: 7,
  },
  announcement: {
    id: 'announcement',
    labelTh: 'แบนเนอร์ประกาศ',
    labelEn: 'Announcement Banner',
    supportsOrientation: false,
    supportsCompactLabels: false,
    previewW: 42,
    previewH: 8,
  },
};

export const UI_WIDGET_ORDER: UiWidgetId[] = [
  'status',
  'topActions',
  'dock',
  'fps',
  'announcement',
];

export const UI_BUTTON_META_LIST: UiButtonMeta[] = [
  // Status cluster (3)
  { id: 'status_level', group: 'status', labelTh: 'เลเวล & EXP', labelEn: 'Level & EXP', shortTh: 'LV/EXP', shortEn: 'LV', defaultOrder: 0, defaultX: 9, defaultY: 6, supportsLabel: false, supportsTint: true },
  { id: 'status_coins', group: 'status', labelTh: 'เหรียญทอง', labelEn: 'Coins', shortTh: 'เหรียญ', shortEn: 'Coins', defaultOrder: 1, defaultX: 20, defaultY: 6, supportsLabel: false, supportsTint: true },
  { id: 'status_diamonds', group: 'status', labelTh: 'เพชร', labelEn: 'Diamonds', shortTh: 'เพชร', shortEn: 'Gems', defaultOrder: 2, defaultX: 27, defaultY: 6, supportsLabel: false, supportsTint: true },

  // Top actions (20)
  { id: 'top_clock', group: 'topActions', labelTh: 'นาฬิกา & สภาพอากาศ', labelEn: 'Clock & Weather', shortTh: 'เวลา', shortEn: 'Clock', defaultOrder: 0, defaultX: 40, defaultY: 6, supportsLabel: true, supportsTint: true },
  { id: 'top_lang', group: 'topActions', labelTh: 'สลับภาษา TH/EN', labelEn: 'Language TH/EN', shortTh: 'ภาษา', shortEn: 'Lang', defaultOrder: 1, defaultX: 50, defaultY: 6, supportsLabel: true, supportsTint: true },
  { id: 'top_tom', group: 'topActions', labelTh: 'ผู้ช่วย Tom', labelEn: 'Tom Helper', shortTh: 'Tom', shortEn: 'Tom', defaultOrder: 2, defaultX: 56, defaultY: 6, supportsLabel: true, supportsTint: true },
  { id: 'top_mine', group: 'topActions', labelTh: 'เหมืองแร่', labelEn: 'The Mine', shortTh: 'เหมือง', shortEn: 'Mine', defaultOrder: 3, defaultX: 62, defaultY: 6, supportsLabel: true, supportsTint: true },
  { id: 'top_lake', group: 'topActions', labelTh: 'บ่อตกปลา', labelEn: 'Fishing Lake', shortTh: 'ตกปลา', shortEn: 'Lake', defaultOrder: 4, defaultX: 68, defaultY: 6, supportsLabel: true, supportsTint: true },
  { id: 'top_town', group: 'topActions', labelTh: 'เมืองริมทะเล', labelEn: 'The Town', shortTh: 'เมือง', shortEn: 'Town', defaultOrder: 5, defaultX: 74, defaultY: 6, supportsLabel: true, supportsTint: true },
  { id: 'top_quests', group: 'topActions', labelTh: 'ภารกิจ & ความสำเร็จ', labelEn: 'Quests', shortTh: 'ภารกิจ', shortEn: 'Quests', defaultOrder: 6, defaultX: 80, defaultY: 6, supportsLabel: false, supportsTint: true },
  { id: 'top_daily', group: 'topActions', labelTh: 'รางวัลล็อกอิน', labelEn: 'Daily Login', shortTh: 'ล็อกอิน', shortEn: 'Daily', defaultOrder: 7, defaultX: 84, defaultY: 6, supportsLabel: false, supportsTint: true },
  { id: 'top_mailbox', group: 'topActions', labelTh: 'กล่องข้อความ', labelEn: 'Mailbox', shortTh: 'จดหมาย', shortEn: 'Mail', defaultOrder: 8, defaultX: 88, defaultY: 6, supportsLabel: false, supportsTint: true },
  { id: 'top_multiplayer', group: 'topActions', labelTh: 'ศูนย์รวมออนไลน์', labelEn: 'Online Hub', shortTh: 'ออนไลน์', shortEn: 'Online', defaultOrder: 9, defaultX: 93, defaultY: 6, supportsLabel: false, supportsTint: true },
  { id: 'top_admin', group: 'topActions', labelTh: 'ปุ่ม Admin', labelEn: 'Admin Panel', shortTh: 'Admin', shortEn: 'Admin', defaultOrder: 10, defaultX: 52, defaultY: 13, supportsLabel: false, supportsTint: true },
  { id: 'top_friends', group: 'topActions', labelTh: 'เพื่อนบ้าน', labelEn: 'Friends', shortTh: 'เพื่อน', shortEn: 'Friends', defaultOrder: 11, defaultX: 58, defaultY: 13, supportsLabel: false, supportsTint: true },
  { id: 'top_account', group: 'topActions', labelTh: 'บัญชีผู้ใช้', labelEn: 'Account', shortTh: 'บัญชี', shortEn: 'Acct', defaultOrder: 12, defaultX: 64, defaultY: 13, supportsLabel: true, supportsTint: true },
  { id: 'top_fpv', group: 'topActions', labelTh: 'เดินชมฟาร์ม (FPV)', labelEn: 'First-Person Walk', shortTh: 'เดินชม', shortEn: 'Walk', defaultOrder: 13, defaultX: 71, defaultY: 13, supportsLabel: true, supportsTint: true },
  { id: 'top_grid', group: 'topActions', labelTh: 'เส้นกริด', labelEn: 'Grid Toggle', shortTh: 'กริด', shortEn: 'Grid', defaultOrder: 14, defaultX: 78, defaultY: 13, supportsLabel: false, supportsTint: true },
  { id: 'top_graphics', group: 'topActions', labelTh: 'ตั้งค่า & เลเอาต์', labelEn: 'Settings', shortTh: 'ตั้งค่า', shortEn: 'Set', defaultOrder: 15, defaultX: 82, defaultY: 13, supportsLabel: false, supportsTint: true },
  { id: 'top_layout_json', group: 'topActions', labelTh: 'JSON แผนผังฟาร์ม', labelEn: 'Farm Layout JSON', shortTh: 'JSON', shortEn: 'JSON', defaultOrder: 16, defaultX: 86, defaultY: 13, supportsLabel: false, supportsTint: true },
  { id: 'top_music', group: 'topActions', labelTh: 'ดนตรีประกอบ', labelEn: 'Music', shortTh: 'เพลง', shortEn: 'Music', defaultOrder: 17, defaultX: 90, defaultY: 13, supportsLabel: false, supportsTint: true },
  { id: 'top_mute', group: 'topActions', labelTh: 'เปิด/ปิดเสียง', labelEn: 'Sound Mute', shortTh: 'เสียง', shortEn: 'SFX', defaultOrder: 18, defaultX: 93, defaultY: 13, supportsLabel: false, supportsTint: true },
  { id: 'top_pause', group: 'topActions', labelTh: 'พักเกม', labelEn: 'Pause', shortTh: 'พัก', shortEn: 'Pause', defaultOrder: 19, defaultX: 96, defaultY: 13, supportsLabel: false, supportsTint: true },

  // Bottom dock (9)
  { id: 'dock_interact', group: 'dock', labelTh: 'ปุ่มทั่วไป', labelEn: 'Interact', shortTh: 'ทั่วไป', shortEn: 'Hand', defaultOrder: 0, defaultX: 18, defaultY: 91, supportsLabel: true, supportsTint: true },
  { id: 'dock_plant', group: 'dock', labelTh: 'ปุ่มปลูกผัก', labelEn: 'Plant', shortTh: 'ปลูกผัก', shortEn: 'Plant', defaultOrder: 1, defaultX: 26, defaultY: 91, supportsLabel: true, supportsTint: true },
  { id: 'dock_harvest', group: 'dock', labelTh: 'ปุ่มเก็บเกี่ยว', labelEn: 'Harvest', shortTh: 'เก็บเกี่ยว', shortEn: 'Crop', defaultOrder: 2, defaultX: 34, defaultY: 91, supportsLabel: true, supportsTint: true },
  { id: 'dock_edit', group: 'dock', labelTh: 'ปุ่มตกแต่ง', labelEn: 'Decorate', shortTh: 'ตกแต่ง', shortEn: 'Edit', defaultOrder: 3, defaultX: 42, defaultY: 91, supportsLabel: true, supportsTint: true },
  { id: 'dock_shop', group: 'dock', labelTh: 'ปุ่มร้านค้า', labelEn: 'Shop', shortTh: 'ร้านค้า', shortEn: 'Shop', defaultOrder: 4, defaultX: 50, defaultY: 91, supportsLabel: true, supportsTint: true },
  { id: 'dock_storage', group: 'dock', labelTh: 'ปุ่มคลังเก็บของ', labelEn: 'Storage', shortTh: 'คลัง', shortEn: 'Barn', defaultOrder: 5, defaultX: 58, defaultY: 91, supportsLabel: true, supportsTint: true },
  { id: 'dock_orders', group: 'dock', labelTh: 'ปุ่มออเดอร์รถ', labelEn: 'Orders', shortTh: 'ออเดอร์', shortEn: 'Order', defaultOrder: 6, defaultX: 66, defaultY: 91, supportsLabel: true, supportsTint: true },
  { id: 'dock_roadside', group: 'dock', labelTh: 'ปุ่มแผงขายของ', labelEn: 'Roadside Shop', shortTh: 'แผงขาย', shortEn: 'Stand', defaultOrder: 7, defaultX: 74, defaultY: 91, supportsLabel: true, supportsTint: true },
  { id: 'dock_bag', group: 'dock', labelTh: 'ปุ่มกระเป๋าของตกแต่ง', labelEn: 'Decor Bag', shortTh: 'กระเป๋า', shortEn: 'Bag', defaultOrder: 8, defaultX: 82, defaultY: 91, supportsLabel: true, supportsTint: true },
];

export const UI_BUTTON_ORDER: UiButtonId[] = UI_BUTTON_META_LIST.map((m) => m.id);

export const UI_BUTTON_META: Record<UiButtonId, UiButtonMeta> = UI_BUTTON_META_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<UiButtonId, UiButtonMeta>
);

export const UI_BUTTON_TINT_OPTIONS: {
  id: UiButtonTint;
  labelTh: string;
  labelEn: string;
  swatch: string;
  bg: string;
  border: string;
  color: string;
}[] = [
  { id: 'default', labelTh: 'เดิม', labelEn: 'Default', swatch: '#f5e4c3', bg: '', border: '', color: '' },
  { id: 'gold', labelTh: 'ทอง', labelEn: 'Gold', swatch: '#facc15', bg: '#fef08a', border: '#a16207', color: '#422006' },
  { id: 'green', labelTh: 'เขียว', labelEn: 'Green', swatch: '#4ade80', bg: '#dcfce7', border: '#15803d', color: '#14532d' },
  { id: 'blue', labelTh: 'ฟ้า', labelEn: 'Blue', swatch: '#38bdf8', bg: '#e0f2fe', border: '#0369a1', color: '#0c4a6e' },
  { id: 'rose', labelTh: 'ชมพู', labelEn: 'Rose', swatch: '#fb7185', bg: '#ffe4e6', border: '#be123c', color: '#881337' },
  { id: 'purple', labelTh: 'ม่วง', labelEn: 'Purple', swatch: '#c084fc', bg: '#f3e8ff', border: '#7e22ce', color: '#581c87' },
  { id: 'dark', labelTh: 'เข้ม', labelEn: 'Dark', swatch: '#44403c', bg: '#44403c', border: '#1c1917', color: '#fff8e7' },
];

export function createDefaultButtons(): Record<UiButtonId, UiButtonConfig> {
  const map = {} as Record<UiButtonId, UiButtonConfig>;
  for (const m of UI_BUTTON_META_LIST) {
    map[m.id] = {
      id: m.id,
      detached: false,
      xPct: m.defaultX,
      yPct: m.defaultY,
      scale: 1,
      opacity: 1,
      visible: true,
      order: m.defaultOrder,
      showLabel: undefined,
      customLabel: '',
      tint: 'default',
      locked: false,
    };
  }
  return map;
}

export function cloneLayoutConfig(cfg: UiLayoutConfig): UiLayoutConfig {
  const buttons = {} as Record<UiButtonId, UiButtonConfig>;
  for (const id of UI_BUTTON_ORDER) {
    const base = UI_BUTTON_META[id];
    const src = cfg.buttons?.[id];
    buttons[id] = src
      ? { ...src }
      : {
          id,
          detached: false,
          xPct: base.defaultX,
          yPct: base.defaultY,
          scale: 1,
          opacity: 1,
          visible: true,
          order: base.defaultOrder,
          showLabel: undefined,
          customLabel: '',
          tint: 'default',
          locked: false,
        };
  }
  return {
    snapToGrid: Boolean(cfg.snapToGrid),
    gridSizePct: Math.max(1, Math.min(10, Math.round(cfg.gridSizePct) || 5)),
    widgets: {
      status: { ...cfg.widgets.status },
      topActions: { ...cfg.widgets.topActions },
      dock: { ...cfg.widgets.dock },
      fps: { ...cfg.widgets.fps },
      announcement: { ...cfg.widgets.announcement },
    },
    buttons,
  };
}

export function createDefaultLayoutConfig(): UiLayoutConfig {
  return {
    snapToGrid: true,
    gridSizePct: 5,
    widgets: {
      status: {
        id: 'status',
        detached: false,
        xPct: 16,
        yPct: 6,
        scale: 1,
        opacity: 1,
        visible: true,
        orientation: 'row',
        locked: false,
      },
      topActions: {
        id: 'topActions',
        detached: false,
        xPct: 68,
        yPct: 6,
        scale: 1,
        opacity: 1,
        visible: true,
        orientation: 'row',
        compactLabels: false,
        locked: false,
      },
      dock: {
        id: 'dock',
        detached: false,
        xPct: 50,
        yPct: 90,
        scale: 1,
        opacity: 1,
        visible: true,
        orientation: 'row',
        compactLabels: false,
        locked: false,
      },
      fps: {
        id: 'fps',
        detached: false,
        xPct: 8,
        yPct: 93,
        scale: 1,
        opacity: 1,
        visible: true,
        orientation: 'row',
        locked: false,
      },
      announcement: {
        id: 'announcement',
        detached: false,
        xPct: 50,
        yPct: 15,
        scale: 1,
        opacity: 1,
        visible: true,
        orientation: 'row',
        locked: false,
      },
    },
    buttons: createDefaultButtons(),
  };
}

export const BUILT_IN_UI_LAYOUT_PRESETS: UiLayoutProfile[] = [
  {
    id: 'preset_default',
    name: 'ค่าเริ่มต้น (Default)',
    builtIn: true,
    updatedAtMs: 0,
    config: createDefaultLayoutConfig(),
  },
  {
    id: 'preset_compact',
    name: 'กะทัดรัด (Compact)',
    builtIn: true,
    updatedAtMs: 0,
    config: {
      snapToGrid: true,
      gridSizePct: 5,
      widgets: {
        status: {
          id: 'status',
          detached: true,
          xPct: 14,
          yPct: 5,
          scale: 0.85,
          opacity: 0.95,
          visible: true,
          orientation: 'row',
        },
        topActions: {
          id: 'topActions',
          detached: true,
          xPct: 70,
          yPct: 5,
          scale: 0.85,
          opacity: 0.92,
          visible: true,
          orientation: 'row',
          compactLabels: true,
        },
        dock: {
          id: 'dock',
          detached: true,
          xPct: 50,
          yPct: 93,
          scale: 0.85,
          opacity: 0.95,
          visible: true,
          orientation: 'row',
          compactLabels: true,
        },
        fps: {
          id: 'fps',
          detached: true,
          xPct: 6,
          yPct: 94,
          scale: 0.85,
          opacity: 0.85,
          visible: true,
          orientation: 'row',
        },
        announcement: {
          id: 'announcement',
          detached: true,
          xPct: 50,
          yPct: 13,
          scale: 0.9,
          opacity: 0.95,
          visible: true,
          orientation: 'row',
        },
      },
      buttons: createDefaultButtons(),
    },
  },
  {
    id: 'preset_side_rail',
    name: 'แถบข้าง (Side Rail)',
    builtIn: true,
    updatedAtMs: 0,
    config: {
      snapToGrid: true,
      gridSizePct: 5,
      widgets: {
        status: {
          id: 'status',
          detached: true,
          xPct: 11,
          yPct: 13,
          scale: 0.9,
          opacity: 0.98,
          visible: true,
          orientation: 'column',
        },
        topActions: {
          id: 'topActions',
          detached: true,
          xPct: 92,
          yPct: 48,
          scale: 0.85,
          opacity: 0.95,
          visible: true,
          orientation: 'column',
          compactLabels: true,
        },
        dock: {
          id: 'dock',
          detached: true,
          xPct: 48,
          yPct: 91,
          scale: 0.95,
          opacity: 1,
          visible: true,
          orientation: 'row',
          compactLabels: false,
        },
        fps: {
          id: 'fps',
          detached: true,
          xPct: 7,
          yPct: 94,
          scale: 0.9,
          opacity: 0.9,
          visible: true,
          orientation: 'row',
        },
        announcement: {
          id: 'announcement',
          detached: true,
          xPct: 48,
          yPct: 7,
          scale: 0.95,
          opacity: 0.96,
          visible: true,
          orientation: 'row',
        },
      },
      buttons: createDefaultButtons(),
    },
  },
  {
    id: 'preset_minimal',
    name: 'จอโล่ง (Minimal)',
    builtIn: true,
    updatedAtMs: 0,
    config: {
      snapToGrid: true,
      gridSizePct: 5,
      widgets: {
        status: {
          id: 'status',
          detached: true,
          xPct: 15,
          yPct: 5,
          scale: 0.82,
          opacity: 0.82,
          visible: true,
          orientation: 'row',
        },
        topActions: {
          id: 'topActions',
          detached: true,
          xPct: 76,
          yPct: 5,
          scale: 0.8,
          opacity: 0.72,
          visible: true,
          orientation: 'row',
          compactLabels: true,
        },
        dock: {
          id: 'dock',
          detached: true,
          xPct: 50,
          yPct: 93,
          scale: 0.82,
          opacity: 0.85,
          visible: true,
          orientation: 'row',
          compactLabels: true,
        },
        fps: {
          id: 'fps',
          detached: false,
          xPct: 8,
          yPct: 93,
          scale: 0.85,
          opacity: 0.7,
          visible: false,
          orientation: 'row',
        },
        announcement: {
          id: 'announcement',
          detached: false,
          xPct: 50,
          yPct: 14,
          scale: 0.9,
          opacity: 0.9,
          visible: true,
          orientation: 'row',
        },
      },
      buttons: createDefaultButtons(),
    },
  },
];

export function clampPct(val: number): number {
  if (!Number.isFinite(val)) return 50;
  return Math.max(4, Math.min(96, Math.round(val * 10) / 10));
}

export function snapPct(val: number, snapToGrid: boolean, gridSizePct: number): number {
  const clamped = clampPct(val);
  if (!snapToGrid) return clamped;
  const step = Math.max(1, Math.min(10, gridSizePct || 5));
  return clampPct(Math.round(clamped / step) * step);
}

export function clampScale(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return Math.max(0.6, Math.min(1.5, Math.round(val * 100) / 100));
}

export function clampButtonScale(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return Math.max(0.5, Math.min(1.8, Math.round(val * 100) / 100));
}

export function clampOpacity(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return Math.max(0.4, Math.min(1, Math.round(val * 100) / 100));
}

export function clampButtonOpacity(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return Math.max(0.3, Math.min(1, Math.round(val * 100) / 100));
}

const VALID_TINTS = new Set<string>(UI_BUTTON_TINT_OPTIONS.map((t) => t.id));

export function sanitizeWidgetConfig(id: UiWidgetId, raw: unknown): UiWidgetConfig {
  const base = createDefaultLayoutConfig().widgets[id];
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;
  return {
    id,
    detached: Boolean(o.detached),
    xPct: clampPct(typeof o.xPct === 'number' ? o.xPct : base.xPct),
    yPct: clampPct(typeof o.yPct === 'number' ? o.yPct : base.yPct),
    scale: clampScale(typeof o.scale === 'number' ? o.scale : base.scale),
    opacity: clampOpacity(typeof o.opacity === 'number' ? o.opacity : base.opacity),
    visible: typeof o.visible === 'boolean' ? o.visible : base.visible,
    orientation: o.orientation === 'column' ? 'column' : 'row',
    compactLabels: typeof o.compactLabels === 'boolean' ? o.compactLabels : base.compactLabels,
    locked: Boolean(o.locked),
  };
}

export function sanitizeButtonConfig(id: UiButtonId, raw: unknown): UiButtonConfig {
  const meta = UI_BUTTON_META[id];
  const base: UiButtonConfig = {
    id,
    detached: false,
    xPct: meta.defaultX,
    yPct: meta.defaultY,
    scale: 1,
    opacity: 1,
    visible: true,
    order: meta.defaultOrder,
    showLabel: undefined,
    customLabel: '',
    tint: 'default',
    locked: false,
  };
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;
  const rawTint = typeof o.tint === 'string' && VALID_TINTS.has(o.tint) ? (o.tint as UiButtonTint) : 'default';
  return {
    id,
    detached: Boolean(o.detached),
    xPct: clampPct(typeof o.xPct === 'number' ? o.xPct : base.xPct),
    yPct: clampPct(typeof o.yPct === 'number' ? o.yPct : base.yPct),
    scale: clampButtonScale(typeof o.scale === 'number' ? o.scale : base.scale),
    opacity: clampButtonOpacity(typeof o.opacity === 'number' ? o.opacity : base.opacity),
    visible: typeof o.visible === 'boolean' ? o.visible : base.visible,
    order: typeof o.order === 'number' && Number.isFinite(o.order) ? Math.max(0, Math.min(99, Math.round(o.order))) : base.order,
    showLabel: typeof o.showLabel === 'boolean' ? o.showLabel : undefined,
    customLabel: typeof o.customLabel === 'string' ? o.customLabel.trim().slice(0, 16) : '',
    tint: rawTint,
    locked: Boolean(o.locked),
  };
}

export function sanitizeUiLayoutConfig(raw: unknown): UiLayoutConfig {
  const base = createDefaultLayoutConfig();
  if (!raw || typeof raw !== 'object') return base;
  const o = raw as Record<string, unknown>;
  const rawWidgets = (o.widgets && typeof o.widgets === 'object' ? o.widgets : {}) as Record<
    string,
    unknown
  >;
  const rawButtons = (o.buttons && typeof o.buttons === 'object' ? o.buttons : {}) as Record<
    string,
    unknown
  >;
  const buttons = {} as Record<UiButtonId, UiButtonConfig>;
  for (const id of UI_BUTTON_ORDER) {
    buttons[id] = sanitizeButtonConfig(id, rawButtons[id]);
  }
  return {
    snapToGrid: typeof o.snapToGrid === 'boolean' ? o.snapToGrid : base.snapToGrid,
    gridSizePct: Math.max(1, Math.min(10, Math.round(Number(o.gridSizePct) || base.gridSizePct))),
    widgets: {
      status: sanitizeWidgetConfig('status', rawWidgets.status),
      topActions: sanitizeWidgetConfig('topActions', rawWidgets.topActions),
      dock: sanitizeWidgetConfig('dock', rawWidgets.dock),
      fps: sanitizeWidgetConfig('fps', rawWidgets.fps),
      announcement: sanitizeWidgetConfig('announcement', rawWidgets.announcement),
    },
    buttons,
  };
}

export function createDefaultUiLayoutState(): UiLayoutStoreState {
  return {
    activeProfileId: 'preset_default',
    current: createDefaultLayoutConfig(),
    customProfiles: [],
  };
}

export function loadUiLayoutState(): UiLayoutStoreState {
  try {
    const raw = localStorage.getItem(UI_LAYOUT_STORAGE_KEY);
    if (!raw) return createDefaultUiLayoutState();
    const parsed = JSON.parse(raw) as Partial<UiLayoutStoreState>;
    const customProfiles: UiLayoutProfile[] = Array.isArray(parsed.customProfiles)
      ? parsed.customProfiles
          .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string')
          .slice(0, 20)
          .map((p) => ({
            id: p.id.slice(0, 64),
            name: p.name.trim().slice(0, 40) || 'Custom Layout',
            builtIn: false,
            updatedAtMs: Number(p.updatedAtMs) || Date.now(),
            config: sanitizeUiLayoutConfig(p.config),
          }))
      : [];
    return {
      activeProfileId:
        typeof parsed.activeProfileId === 'string' ? parsed.activeProfileId : 'preset_default',
      current: sanitizeUiLayoutConfig(parsed.current),
      customProfiles,
    };
  } catch {
    return createDefaultUiLayoutState();
  }
}

export function saveUiLayoutState(state: UiLayoutStoreState): void {
  try {
    localStorage.setItem(UI_LAYOUT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function exportUiLayoutJson(config: UiLayoutConfig, name = 'Sunnyvale UI Layout'): string {
  return JSON.stringify(
    {
      format: 'sunnyvale_ui_layout',
      version: 2,
      name,
      exportedAt: new Date().toISOString(),
      config: sanitizeUiLayoutConfig(config),
    },
    null,
    2
  );
}

export function importUiLayoutJson(
  raw: string
): { ok: true; config: UiLayoutConfig; name: string } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const cfgRaw =
      parsed && typeof parsed === 'object' && 'config' in parsed ? parsed.config : parsed;
    if (!cfgRaw || typeof cfgRaw !== 'object') {
      return { ok: false, error: 'Invalid layout format' };
    }
    const name =
      typeof parsed.name === 'string' && parsed.name.trim()
        ? parsed.name.trim().slice(0, 40)
        : 'Imported Layout';
    return { ok: true, config: sanitizeUiLayoutConfig(cfgRaw), name };
  } catch {
    return { ok: false, error: 'Invalid JSON syntax' };
  }
}

export function getDetachedWidgetStyle(w: UiWidgetConfig): React.CSSProperties {
  return {
    position: 'fixed',
    left: `${clampPct(w.xPct)}%`,
    top: `${clampPct(w.yPct)}%`,
    transform: `translate(-50%, -50%) scale(${clampScale(w.scale)})`,
    transformOrigin: 'center center',
    opacity: clampOpacity(w.opacity),
    maxWidth: '96vw',
    maxHeight: '90vh',
    zIndex: 25,
  };
}

export function getButtonTintStyle(tint?: UiButtonTint): React.CSSProperties | undefined {
  if (!tint || tint === 'default') return undefined;
  const opt = UI_BUTTON_TINT_OPTIONS.find((t) => t.id === tint);
  if (!opt) return undefined;
  return {
    backgroundColor: opt.bg,
    borderColor: opt.border,
    color: opt.color,
  };
}

export function getButtonStyle(btn: UiButtonConfig): React.CSSProperties {
  const tintStyle = getButtonTintStyle(btn.tint);
  const scale = clampButtonScale(btn.scale);
  const opacity = clampButtonOpacity(btn.opacity);
  if (btn.detached) {
    return {
      ...tintStyle,
      position: 'fixed',
      left: `${clampPct(btn.xPct)}%`,
      top: `${clampPct(btn.yPct)}%`,
      transform: `translate(-50%, -50%) scale(${scale})`,
      transformOrigin: 'center center',
      opacity,
      zIndex: 28,
    };
  }
  return {
    ...tintStyle,
    order: btn.order,
    transform: scale !== 1 ? `scale(${scale})` : undefined,
    transformOrigin: 'center center',
    opacity: opacity !== 1 ? opacity : undefined,
  };
}

export function shouldShowButtonLabel(btn: UiButtonConfig, parentCompact?: boolean): boolean {
  if (typeof btn.showLabel === 'boolean') return btn.showLabel;
  return !parentCompact;
}

export function reorderButtonInGroup(
  cfg: UiLayoutConfig,
  id: UiButtonId,
  delta: -1 | 1
): UiLayoutConfig {
  const next = cloneLayoutConfig(cfg);
  const group = UI_BUTTON_META[id].group;
  const members = UI_BUTTON_ORDER.filter((bId) => UI_BUTTON_META[bId].group === group)
    .map((bId) => next.buttons[bId])
    .sort((a, b) => a.order - b.order || UI_BUTTON_META[a.id].defaultOrder - UI_BUTTON_META[b.id].defaultOrder);

  const idx = members.findIndex((m) => m.id === id);
  const swapIdx = idx + delta;
  if (idx < 0 || swapIdx < 0 || swapIdx >= members.length) return next;

  const tmp = members[idx];
  members[idx] = members[swapIdx];
  members[swapIdx] = tmp;

  members.forEach((m, i) => {
    next.buttons[m.id] = { ...next.buttons[m.id], order: i };
  });
  return next;
}

export function resetSingleButton(cfg: UiLayoutConfig, id: UiButtonId): UiLayoutConfig {
  const next = cloneLayoutConfig(cfg);
  const def = createDefaultButtons()[id];
  next.buttons[id] = def;
  return next;
}

export function isAnyButtonCustomized(cfg: UiLayoutConfig): boolean {
  return UI_BUTTON_ORDER.some((id) => {
    const b = cfg.buttons?.[id];
    if (!b) return false;
    const def = UI_BUTTON_META[id];
    return (
      b.detached ||
      b.scale !== 1 ||
      b.opacity !== 1 ||
      !b.visible ||
      b.order !== def.defaultOrder ||
      typeof b.showLabel === 'boolean' ||
      Boolean(b.customLabel) ||
      (b.tint && b.tint !== 'default')
    );
  });
}

export function isAnyWidgetCustomized(cfg: UiLayoutConfig): boolean {
  return (
    UI_WIDGET_ORDER.some((id) => {
      const w = cfg.widgets[id];
      return (
        w.detached ||
        w.scale !== 1 ||
        w.opacity !== 1 ||
        !w.visible ||
        w.orientation !== 'row' ||
        Boolean(w.compactLabels)
      );
    }) || isAnyButtonCustomized(cfg)
  );
}
