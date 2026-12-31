// Bilingual TH / EN localization helper for Hay Day economy, land expansion, zones, Tom & admin controls

export type Lang = 'th' | 'en';

export const LANG_STORAGE_KEY = 'sunnyvale_lang_v1';

export function getSavedLang(): Lang {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    if (raw === 'en' || raw === 'th') return raw;
  } catch {
    // ignore storage errors
  }
  return 'th';
}

export function saveLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}

export const UI_TEXT = {
  th: {
    coins: 'เหรียญ',
    diamonds: 'เพชร',
    exp: 'EXP',
    level: 'เลเวล',
    free: 'ฟรี',
    close: 'ปิด',
    unlock: 'ปลดล็อก',
    unlockWithDiamonds: 'ใช้เพชรเติมส่วนที่ขาด',
    speedUp: 'เร่งทันที',
    cancel: 'ยกเลิก',
    confirm: 'ยืนยัน',
    owned: 'มีแล้ว',
    required: 'ต้องการ',
    missing: 'ขาดอีก',
    lockedAtLevel: 'ปลดล็อกที่ LV.',
    ready: 'พร้อมเก็บ',
    expandLandTitle: 'ขยายพื้นที่ฟาร์ม',
    expandLandSubtitle: 'ใช้โฉนดที่ดิน ค้อนไม้ และหลักเขต เพื่อเคลียร์เสาเขตและเปิดพื้นที่สร้างฟาร์มเพิ่ม',
    clearObstacle: 'เคลียร์สิ่งกีดขวาง',
    areaUnlockedToast: 'ปลดล็อกพื้นที่ใหม่เรียบร้อย!',
    needLevel: 'ต้องถึงเลเวล',
    roadsideShop: 'แผงขายของริมทาง',
    roadsideLockedHint: 'ปลดล็อกแผงขายของริมทางเมื่อถึงเลเวล 7',
    advertiseDailyDirt: 'โฆษณาในหนังสือพิมพ์ Daily Dirt',
    advertiseFree: 'ฟรี (พร้อมใช้)',
    advertiseDiamond: 'โฆษณา (1 เพชร)',
    customPrice: 'ตั้งราคาขาย',
    maxPrice: 'สูงสุด',
    mine: 'เหมืองแร่',
    mineLockedHint: 'ปลดล็อกเหมืองแร่ภูเขาเมื่อถึงเลเวล 14 เพื่อขุดแร่เงิน ทอง แพลทินัม และเพชร',
    mineSubtitle: 'เลือกเครื่องมือขุดเพื่อสกัดแร่มีค่าและมีโอกาสพบเพชร!',
    oresOwned: 'แร่ในคลัง',
    fishingLake: 'บ่อตกปลา',
    fishingLockedHint: 'ปลดล็อกท่าเรือบ่อตกปลาเมื่อถึงเลเวล 27 เพื่อทำเหยื่อและตกปลา',
    fishingSubtitle: 'ผลิตเหยื่อล่อที่โต๊ะทำงานแล้วเหวี่ยงเบ็ดตกปลาสดๆ',
    craftLure: 'ทำเหยื่อล่อ',
    castLine: 'เหวี่ยงเบ็ดตกปลา',
    luresOwned: 'เหยื่อที่มี',
    town: 'เมืองริมทะเล',
    townLockedHint: 'ปลดล็อกสถานีรถไฟเมืองริมทะเลเมื่อถึงเลเวล 34',
    townSubtitle: 'ต้อนรับนักท่องเที่ยวที่ร้านขายของชำและร้านอาหารริมทะเล',
    groceryOrder: 'ร้านขายของชำ',
    dinerOrder: 'ร้านอาหาร Diner',
    serveVisitor: 'เสิร์ฟลูกค้า',
    tomHelper: 'เด็กส่งของ Tom',
    tomSubtitle: 'จ้าง Tom ให้วิ่งไปหาเครื่องมือหายากหรือสินค้าในราคาส่วนลด!',
    tomTrial: 'ทดลอง 1 ชม.',
    tomFullDay: 'จ้าง 24 ชม.',
    tomActive: 'กำลังทำงาน',
    tomCooldown: 'พักเหนื่อย',
    tomFetch: 'ส่ง Tom ไปหาของ',
    tomAcceptOffer: 'ซื้อข้อเสนอจาก Tom',
    tomDismissOffer: 'ไม่เอา',
    tomReadyHint: 'เลือกรายการที่ต้องการให้ Tom ไปหามาให้',
    mysteryBox: 'กล่องเครื่องมือลึกลับ',
    mysteryBoxOpened: 'เปิดกล่องเครื่องมือลึกลับได้รางวัล!',
    expandSlot: 'ขยายช่องผลิต',
    maxSlotsReached: 'ขยายครบสูงสุด 9 ช่องแล้ว',
    adminEconomyTab: 'เศรษฐกิจ & พื้นที่',
    adminGlobalTuning: 'ปรับจูนเศรษฐกิจทั้งเซิร์ฟเวอร์',
    adminExpMult: 'ตัวคูณ EXP ทั้งระบบ',
    adminCoinMult: 'ตัวคูณเหรียญทั้งระบบ',
    adminDropRate: 'อัตราดรอปของหายาก (%)',
    adminSpeedUpDiscount: 'ส่วนลดเพชรเร่งเวลา (%)',
    adminSaveConfig: 'บันทึกการตั้งค่า',
    adminUnlockAll: 'ปลดล็อกทุกพื้นที่และโซนพิเศษทันที',
    adminInjector: 'เพิ่ม/ลดทรัพยากรผู้เล่น',
    adminGrant: 'เพิ่ม',
    adminDeduct: 'ลด',
  },
  en: {
    coins: 'Coins',
    diamonds: 'Diamonds',
    exp: 'EXP',
    level: 'Level',
    free: 'FREE',
    close: 'Close',
    unlock: 'Unlock',
    unlockWithDiamonds: 'Fill missing with Diamonds',
    speedUp: 'Speed Up',
    cancel: 'Cancel',
    confirm: 'Confirm',
    owned: 'Owned',
    required: 'Needed',
    missing: 'Missing',
    lockedAtLevel: 'Unlocks at LV.',
    ready: 'Ready',
    expandLandTitle: 'Expand Farm Land',
    expandLandSubtitle: 'Use Land Deeds, Mallets, and Marker Stakes to remove boundary stakes and expand your farm.',
    clearObstacle: 'Clear Obstacle',
    areaUnlockedToast: 'New land unlocked!',
    needLevel: 'Requires Level',
    roadsideShop: 'Roadside Shop',
    roadsideLockedHint: 'Unlock the Roadside Shop at Level 7',
    advertiseDailyDirt: 'Advertise in Daily Dirt Newspaper',
    advertiseFree: 'Free (Available)',
    advertiseDiamond: 'Advertise (1 Diamond)',
    customPrice: 'Set Price',
    maxPrice: 'Max',
    mine: 'The Mine',
    mineLockedHint: 'Unlock The Mine at Level 14 to extract Silver, Gold, Platinum, and Diamonds.',
    mineSubtitle: 'Spend mining tools to extract valuable ores and occasional Diamonds!',
    oresOwned: 'Ores Stored',
    fishingLake: 'Fishing Lake',
    fishingLockedHint: 'Unlock the Fishing Lake dock at Level 27 to craft lures and catch fresh fish.',
    fishingSubtitle: 'Craft lures at the workbench and cast your line into the lake.',
    craftLure: 'Craft Lure',
    castLine: 'Cast Line',
    luresOwned: 'Lures',
    town: 'The Town',
    townLockedHint: 'Unlock the seaside train station at Level 34',
    townSubtitle: 'Serve seaside visitors at the Grocery Store and Diner.',
    groceryOrder: 'Grocery Store',
    dinerOrder: 'Diner',
    serveVisitor: 'Serve Visitor',
    tomHelper: 'Tom Errand Boy',
    tomSubtitle: 'Hire Tom to fetch rare tools, saws, or products at a Coin discount!',
    tomTrial: '1h Trial',
    tomFullDay: '24h Hire',
    tomActive: 'Active',
    tomCooldown: 'Resting',
    tomFetch: 'Send Tom',
    tomAcceptOffer: 'Buy Offer',
    tomDismissOffer: 'Skip',
    tomReadyHint: 'Pick an item for Tom to fetch at a discount',
    mysteryBox: 'Mystery Red Toolbox',
    mysteryBoxOpened: 'Opened Mystery Red Toolbox!',
    expandSlot: 'Add Queue Slot',
    maxSlotsReached: 'Max 9 queue slots unlocked',
    adminEconomyTab: 'Economy & Land',
    adminGlobalTuning: 'Global Economy Tuning',
    adminExpMult: 'Global EXP Multiplier',
    adminCoinMult: 'Global Coin Multiplier',
    adminDropRate: 'Rare Drop Rate (%)',
    adminSpeedUpDiscount: 'Speed-Up Diamond Discount (%)',
    adminSaveConfig: 'Save Tuning',
    adminUnlockAll: 'Unlock All Land & Special Zones',
    adminInjector: 'Player Economy & Inventory Injector',
    adminGrant: 'Grant',
    adminDeduct: 'Deduct',
  },
} as const;

export type UiTextKey = keyof typeof UI_TEXT.th;

export function t(lang: Lang, key: UiTextKey): string {
  return UI_TEXT[lang]?.[key] ?? UI_TEXT.th[key];
}

export const MATERIAL_EN: Record<string, { name: string; desc: string }> = {
  nail: { name: 'Nail', desc: 'Silo upgrade material' },
  screw: { name: 'Screw', desc: 'Silo upgrade material' },
  wood_panel: { name: 'Wood Panel', desc: 'Silo upgrade material' },
  bolt: { name: 'Bolt', desc: 'Barn upgrade material' },
  plank: { name: 'Plank', desc: 'Barn upgrade material' },
  tape: { name: 'Duct Tape', desc: 'Barn upgrade material' },
  land_deed: { name: 'Land Deed', desc: 'Land expansion document' },
  mallet: { name: 'Mallet', desc: 'Land expansion hammer' },
  marker_stake: { name: 'Marker Stake', desc: 'Boundary marker stake' },
  axe: { name: 'Axe', desc: 'Clears small trees & dead bushes' },
  saw: { name: 'Saw', desc: 'Clears large trees' },
  dynamite: { name: 'Dynamite', desc: 'Blasts small rocks & mines ore' },
  tnt: { name: 'TNT Barrel', desc: 'Blasts large boulders & deep mine veins' },
  shovel: { name: 'Shovel', desc: 'Clears swamps/mud & digs in the mine' },
  pickaxe: { name: 'Pickaxe', desc: 'Best tool for mining Silver, Gold & Diamonds' },
};

export const ORE_INFO: Record<string, { nameTh: string; nameEn: string; sellPrice: number; exp: number; color: string }> = {
  coal: { nameTh: 'ถ่านหิน', nameEn: 'Coal', sellPrice: 15, exp: 5, color: '#334155' },
  iron: { nameTh: 'แร่เหล็ก', nameEn: 'Iron Ore', sellPrice: 22, exp: 6, color: '#64748b' },
  silver: { nameTh: 'แร่เงิน', nameEn: 'Silver Ore', sellPrice: 36, exp: 8, color: '#cbd5e1' },
  gold: { nameTh: 'แร่ทองคำ', nameEn: 'Gold Ore', sellPrice: 55, exp: 10, color: '#f59e0b' },
  platinum: { nameTh: 'แร่แพลทินัม', nameEn: 'Platinum Ore', sellPrice: 80, exp: 14, color: '#38bdf8' },
};

export const ZONE_EN: Record<string, string> = {
  starter: 'Starter Farm',
  east_meadow: 'East Meadow',
  west_glade: 'West Glade',
  north_orchard: 'North Orchard',
  south_pasture: 'South Pasture',
};

export const SPECIAL_ZONE_EN: Record<string, { name: string; desc: string }> = {
  roadside_shop: { name: 'Roadside Shop', desc: 'Sell goods at custom prices and advertise in Daily Dirt' },
  mine: { name: 'The Mine', desc: 'Extract Coal, Iron, Silver, Gold, Platinum, and occasional Diamonds' },
  fishing_lake: { name: 'Fishing Lake', desc: 'Craft lures at the workbench and catch fresh fish at the dock' },
  town: { name: 'The Town', desc: 'Serve seaside visitors at the Grocery Store and Diner' },
};
