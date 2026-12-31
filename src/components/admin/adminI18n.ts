export type AdminLang = 'th' | 'en';

export type AdminTabId =
  | 'players'
  | 'spawner'
  | 'economy'
  | 'events'
  | 'world'
  | 'social'
  | 'studio'
  | 'audit';

export interface AdminNavItem {
  id: AdminTabId;
  labelTh: string;
  labelEn: string;
  shortTh: string;
  shortEn: string;
}

export const ADMIN_TABS: AdminNavItem[] = [
  {
    id: 'players',
    labelTh: 'จัดการผู้เล่นและบัญชี',
    labelEn: 'Accounts & Moderation',
    shortTh: 'ผู้เล่น',
    shortEn: 'Accounts',
  },
  {
    id: 'spawner',
    labelTh: 'เสกไอเทมและส่งของขวัญ',
    labelEn: 'Item Spawner & Gift Mail',
    shortTh: 'เสกของ',
    shortEn: 'Spawner',
  },
  {
    id: 'economy',
    labelTh: 'ควบคุมเศรษฐกิจและธนาคาร',
    labelEn: 'Economy & Bank Override',
    shortTh: 'เศรษฐกิจ',
    shortEn: 'Economy',
  },
  {
    id: 'events',
    labelTh: 'สร้างกิจกรรมและอีเวนต์',
    labelEn: 'Event & Activity Creator',
    shortTh: 'อีเวนต์',
    shortEn: 'Events',
  },
  {
    id: 'world',
    labelTh: 'โลก บอท และกล่องแดง',
    labelEn: 'World, NPC & Boxes',
    shortTh: 'โลก/NPC',
    shortEn: 'World',
  },
  {
    id: 'social',
    labelTh: 'โซเชียลและตรวจสอบระบบ',
    labelEn: 'Social & System Debug',
    shortTh: 'โซเชียล',
    shortEn: 'Social',
  },
  {
    id: 'studio',
    labelTh: 'สตูดิโอสร้างโมเดลและไอเทม',
    labelEn: '3D Model & Item Studio',
    shortTh: 'สตูดิโอ',
    shortEn: 'Studio',
  },
  {
    id: 'audit',
    labelTh: 'ประวัติการดำเนินการ (Audit Log)',
    labelEn: 'Admin Audit Log',
    shortTh: 'ประวัติ',
    shortEn: 'Audit',
  },
];

export const adminCopy = (lang: AdminLang) => {
  const en = lang === 'en';
  return {
    title: en ? 'Game Master Console' : 'คอนโซลผู้ดูแลเกม',
    subtitle: en ? 'Real-time controls, item spawning & diagnostics' : 'ควบคุม แก้ไข เสกไอเทม และตรวจสอบระบบเกมแบบเรียลไทม์',
    close: en ? 'Close' : 'ปิด',
    refresh: en ? 'Refresh' : 'รีเฟรช',
    lockServer: en ? 'Lock Server' : 'ล็อกเซิร์ฟเวอร์',
    unlockServer: en ? 'Server Admin' : 'สิทธิ์เซิร์ฟเวอร์',
    serverConnected: en ? 'Server Unlocked' : 'ปลดล็อกเซิร์ฟเวอร์แล้ว',
    serverLocked: en ? 'Local Mode (Server Locked)' : 'โหมดฟาร์มปัจจุบัน (เซิร์ฟเวอร์ล็อก)',
    save: en ? 'Save' : 'บันทึก',
    cancel: en ? 'Cancel' : 'ยกเลิก',
    apply: en ? 'Apply' : 'ใช้งาน',
    resetDefaults: en ? 'Reset Defaults' : 'คืนค่าเริ่มต้น',
    searchPlaceholder: en ? 'Search...' : 'ค้นหา...',
    empty: en ? 'No items found.' : 'ไม่พบข้อมูลที่ตรงกัน',
    confirmAction: en ? 'Confirm' : 'ยืนยัน',

    // Players tab
    activeFarmTitle: en ? 'Active Farm (Current Session)' : 'ฟาร์มที่กำลังเล่น (เซสชันปัจจุบัน)',
    registeredAccounts: en ? 'Registered Server Accounts' : 'บัญชีผู้เล่นทั้งหมดบนเซิร์ฟเวอร์',
    serverRequiredNote: en
      ? 'Unlock Server Admin above to view all registered accounts, ban/unban, reset passwords, wipe progress, or inspect remote farms.'
      : 'ปลดล็อกสิทธิ์เซิร์ฟเวอร์ด้านบนเพื่อดูบัญชีผู้เล่นทั้งหมด แบน/ปลดแบน รีเซ็ต PIN ล้างฟาร์ม หรือเข้าชมฟาร์มผู้เล่นอื่น',
    level: en ? 'Level' : 'เลเวล',
    exp: en ? 'EXP' : 'EXP',
    coins: en ? 'Coins' : 'เหรียญ',
    diamonds: en ? 'Diamonds' : 'เพชร',
    barnCap: en ? 'Barn Cap' : 'ความจุโรงนา',
    siloCap: en ? 'Silo Cap' : 'ความจุยุ้งฉาง',
    lastLogin: en ? 'Last Active' : 'เข้าใช้งานล่าสุด',
    online: en ? 'Online' : 'ออนไลน์',
    offline: en ? 'Offline' : 'ออฟไลน์',
    banned: en ? 'Banned' : 'ถูกระงับ',
    muted: en ? 'Muted' : 'ปิดแชท',
    applyStats: en ? 'Save Changes' : 'บันทึกค่า',
    inspectFarm: en ? 'Inspect Farm' : 'เข้าชมฟาร์ม 3D',
    ban: en ? 'Ban' : 'แบน',
    unban: en ? 'Unban' : 'ปลดแบน',
    mute: en ? 'Mute 15m' : 'ปิดแชท 15น.',
    unmute: en ? 'Unmute' : 'ปลดปิดแชท',
    kick: en ? 'Kick' : 'เตะ',
    resetPin: en ? 'Reset PIN' : 'รีเซ็ต PIN',
    wipeFarm: en ? 'Wipe to LV.1' : 'ล้างเป็น LV.1',
    confirmWipe: en ? 'Confirm wipe?' : 'ยืนยันล้างฟาร์ม?',
    makeAdmin: en ? 'Promote Admin' : 'ตั้งเป็น Admin',
    makePlayer: en ? 'Demote Player' : 'ลดเป็น Player',

    // Spawner tab
    itemCatalog: en ? 'Item Catalog' : 'คลังไอเทมทั้งหมด',
    targetPlayer: en ? 'Target Player' : 'ผู้รับเป้าหมาย',
    activePlayerOption: en ? 'Active Farm (Direct Inject)' : 'ฟาร์มปัจจุบัน (เสกเข้าคลังทันที)',
    allServerOption: en ? 'All Server Players (Global Mail)' : 'ผู้เล่นทุกคน (ส่งจดหมายรวม)',
    targetStorage: en ? 'Storage' : 'คลังปลายทาง',
    quantity: en ? 'Quantity' : 'จำนวน',
    injectNow: en ? 'Inject Now' : 'เสกเข้าคลังทันที',
    globalMailTitle: en ? 'Global Gift Mail Package' : 'ส่งจดหมายของขวัญให้ผู้เล่นทุกคน',
    mailSubject: en ? 'Subject' : 'หัวข้อจดหมาย',
    mailMessage: en ? 'Message' : 'ข้อความแนบ',
    sendMail: en ? 'Send Gift Mail' : 'ส่งพัสดุเข้ากล่องข้อความ',
    cartEmpty: en ? 'No items queued yet. Click any item above to add.' : 'ยังไม่มีไอเทมในพัสดุ กดเลือกจากรายการด้านบนได้เลย',
    clearCart: en ? 'Clear' : 'ล้างรายการ',

    // Economy tab
    speedMultipliers: en ? 'Growth & Production Speed' : 'ความเร็วการโตและการผลิต',
    growthSpeed: en ? 'Crop / Tree / Animal Growth' : 'ความเร็วโตพืช/ต้นไม้/สัตว์',
    prodSpeed: en ? 'Machine Production Speed' : 'ความเร็วผลิตเครื่องจักร',
    instantFinishAll: en ? 'Instant Finish All Timers' : 'เร่งเสร็จทุกตัวจับเวลาทันที',
    rewardMultipliers: en ? 'Reward Multipliers (EXP & Coins)' : 'ตัวคูณรางวัล (EXP และเหรียญ)',
    globalExp: en ? 'Global EXP' : 'EXP รวม',
    globalCoin: en ? 'Global Coins' : 'เหรียญรวม',
    truckExp: en ? 'Truck Orders EXP' : 'ออเดอร์รถบรรทุก EXP',
    truckCoin: en ? 'Truck Orders Coins' : 'ออเดอร์รถบรรทุก เหรียญ',
    boatExp: en ? 'Boat Orders EXP' : 'ออเดอร์เรือ EXP',
    boatCoin: en ? 'Boat Orders Coins' : 'ออเดอร์เรือ เหรียญ',
    visitorExp: en ? 'Visitors EXP' : 'ผู้มาเยือน/เมือง EXP',
    visitorCoin: en ? 'Visitors Coins' : 'ผู้มาเยือน/เมือง เหรียญ',
    dropRatesTitle: en ? 'Drop Rate Editor (%)' : 'ตั้งค่าโอกาสดรอป (%)',
    barnSiloDropRate: en ? 'Rare Bonus Drop %' : 'โอกาสดรอปชิ้นส่วนหายาก %',
    actionsPerDrop: en ? 'Actions per Barn/Silo Drop' : 'จำนวนการกระทำต่อการดรอป 1 ชิ้น',
    dailyDropCap: en ? 'Daily Barn/Silo Drop Cap' : 'ลิมิตดรอปต่อวัน',
    fishingDropRate: en ? 'Fishing Loot Drop %' : 'โอกาสดรอปของจากการตกปลา %',
    miningRareMult: en ? 'Mining Rare Ore Multiplier' : 'ตัวคูณแร่หายากในเหมือง',
    miningDiamondPct: en ? 'Mining Diamond Chance %' : 'โอกาสขุดได้เพชร %',
    speedUpDiscount: en ? 'Speed-Up Diamond Discount %' : 'ส่วนลดเพชรเร่งเวลา %',
    mysteryRatesTitle: en ? 'Red Mystery Box Reward Weights (%)' : 'สัดส่วนรางวัลกล่องแดงลึกลับ (%)',
    saveEconomy: en ? 'Save & Apply Config' : 'บันทึกและใช้งานทันที',
    fastTestMode: en ? 'Fast Test Mode (10x order & truck timers)' : 'โหมดทดสอบเร็ว (เร่งเวลาออเดอร์/รถบรรทุก 10x)',

    // World & NPC tab
    mysteryBoxTitle: en ? 'Red Mystery Box Manager' : 'จัดการกล่องแดงลึกลับ',
    dailyBoxLimit: en ? 'Daily Free Box Limit' : 'โควตาเปิดฟรีต่อวัน',
    boxCooldownMin: en ? 'Cooldown Between Boxes (min)' : 'คูลดาวน์ระหว่างกล่อง (นาที)',
    forceSpawnBox: en ? 'Force Spawn Box Now' : 'เสกกล่องแดงบนแมปทันที',
    resetBoxQuota: en ? 'Reset Daily Quota' : 'รีเซ็ตโควตาวันนี้',
    npcUncleTitle: en ? 'NPC Bot: Uncle Mhom-Maem' : 'บอท NPC: ลุงมอมแมม',
    npcBuyerDelay: en ? 'Auto-buy Unsold Player Items (min)' : 'ความเร็วช่วยซื้อของค้างแผง (นาที)',
    refreshUncleShop: en ? 'Force Refresh Shop' : 'รีเฟรชแผงลุงใหม่ทันที',
    levelUpUncle: en ? 'Grow Uncle Farm +5 LV' : 'อัปเกรดฟาร์มลุง +5 LV',
    addShopSlot: en ? 'Add Custom Item to Shop' : 'เพิ่มสินค้ากำหนดเองเข้าร้านลุง',
    envOverrideTitle: en ? 'Environment & Weather Override' : 'ควบคุมเวลากลางวัน/กลางคืนและสภาพอากาศ',
    timeOfDayLabel: en ? 'Day / Night Cycle' : 'ช่วงเวลาท้องฟ้า',
    freezeTime: en ? 'Freeze Time' : 'หยุดเวลา',
    weatherLabel: en ? 'Weather Override' : 'สภาพอากาศ',

    // Social tab
    announceTitle: en ? 'Global Announcement Broadcast' : 'ประกาศสดถึงผู้เล่น',
    announcePlaceholder: en ? 'Write announcement or event news...' : 'พิมพ์ข้อความประกาศหรือข่าวกิจกรรม...',
    displayBanner: en ? 'Banner' : 'แถบแบนเนอร์',
    displayPopup: en ? 'Pop-up News' : 'ป๊อปอัปข่าว',
    expireLabel: en ? 'Expires In' : 'หมดอายุใน',
    broadcastBtn: en ? 'Broadcast Announcement' : 'ส่งประกาศ',
    clearAnnBtn: en ? 'Clear Announcement' : 'ล้างประกาศ',
    socialFeedTitle: en ? 'Smartphone Social Feed Moderation' : 'จัดการฟีดโซเชียลในมือถือ',
    newOfficialPost: en ? 'Post & Pin Official Admin Notice' : 'โพสต์และปักหมุดประกาศทางการ',
    pinPost: en ? 'Pin' : 'ปักหมุด',
    unpinPost: en ? 'Unpin' : 'เลิกปักหมุด',
    deletePost: en ? 'Delete' : 'ลบโพสต์',
    serverChatMarket: en ? 'Server Chat & Global Market' : 'แชทเซิร์ฟเวอร์และตลาดโลก',

    // Debug tab
    localStorageUsage: en ? 'localStorage Memory Usage' : 'การใช้หน่วยความจำ localStorage',
    oneClickCheats: en ? 'One-Click Testing Cheats' : 'คำสั่งทดสอบด่วน',
    unlockAllZones: en ? 'Unlock All Land Zones' : 'ปลดล็อกทุกโซนและที่ดิน',
    clearAllDebris: en ? 'Clear All Debris / Trees' : 'เคลียร์หิน/ต้นไม้/พุ่มไม้ทั้งหมด',
    fillAllMachines: en ? 'Fill All Machines (Ready)' : 'เติมสินค้าทุกเครื่องจักร (พร้อมเก็บ)',
    refreshOrders: en ? 'Refresh All Orders' : 'รีเฟรชบอร์ดออเดอร์ทั้งหมด',
    backupTitle: en ? 'Full Game State JSON Backup / Restore' : 'สำรองและกู้คืนข้อมูลเกมทั้งหมด (JSON)',
    exportJson: en ? 'Download JSON Backup' : 'ดาวน์โหลดไฟล์ JSON',
    copyJson: en ? 'Copy JSON' : 'คัดลอก JSON',
    importJson: en ? 'Restore from JSON' : 'กู้คืนจาก JSON',
    errorLogs: en ? 'Runtime Error Logs' : 'บันทึก Error ในระบบ',
    bugReports: en ? 'Player Bug Reports' : 'รายงานบั๊กจากผู้เล่น',
  };
};
