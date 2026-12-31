import type { PlaceableKind } from '../game/types';

export type MommandayKind =
  | 'mommanday_m1'
  | 'mommanday_o'
  | 'mommanday_m2'
  | 'mommanday_m3'
  | 'mommanday_a1'
  | 'mommanday_n'
  | 'mommanday_d'
  | 'mommanday_a2'
  | 'mommanday_y';

export type MommandayAnimalId = 'pig' | 'duck' | 'cat' | 'bunny' | 'chick' | 'puppy' | 'lamb';

export interface MommandayStatueMeta {
  kind: MommandayKind;
  letter: 'M' | 'O' | 'A' | 'N' | 'D' | 'Y';
  slotIndex: number; // 0..8 spelling M-O-M-M-A-N-D-A-Y
  animalId: MommandayAnimalId;
  animalTh: string;
  animalEn: string;
  poseLabelTh: string;
  poseLabelEn: string;
  nameTh: string;
  nameEn: string;
  descTh: string;
  accentHex: string;
  blossomHex: number;
  vineVariant: number;
}

export const MOMMANDAY_SET: readonly MommandayStatueMeta[] = [
  {
    kind: 'mommanday_m1',
    letter: 'M',
    slotIndex: 0,
    animalId: 'pig',
    animalTh: 'หมูน้อยยิ้มแฉ่ง',
    animalEn: 'Cheerful Pig',
    poseLabelTh: 'นั่งบนยอดซ้าย',
    poseLabelEn: 'Left peak',
    nameTh: 'รูปปั้นตัวอักษร M (MOMMANDAY #1)',
    nameEn: 'MOMMANDAY Statue "M" (#1)',
    descTh: 'รูปปั้นทองคำตัว M ตัวแรกบนฐานเสาหินกรีก ประดับเถาวัลย์ดอกซากุระและหมูน้อยนั่งบนยอดเสาซ้าย (เฉพาะแอดมิน • ห้ามขาย/ลบ)',
    accentHex: '#f48fb1',
    blossomHex: 0xf9a8d4,
    vineVariant: 0,
  },
  {
    kind: 'mommanday_o',
    letter: 'O',
    slotIndex: 1,
    animalId: 'duck',
    animalTh: 'เป็ดเหลืองจอมซน',
    animalEn: 'Sunny Duck',
    poseLabelTh: 'นั่งกลางวง O',
    poseLabelEn: 'Inside O',
    nameTh: 'รูปปั้นตัวอักษร O (MOMMANDAY)',
    nameEn: 'MOMMANDAY Statue "O"',
    descTh: 'รูปปั้นทองคำตัว O บนฐานเสาหินกรีก ประดับเถาวัลย์ดอกซากุระและลูกเป็ดเหลืองตัวน้อย (เฉพาะแอดมิน • ห้ามขาย/ลบ)',
    accentHex: '#fde047',
    blossomHex: 0xfbcfe8,
    vineVariant: 1,
  },
  {
    kind: 'mommanday_m2',
    letter: 'M',
    slotIndex: 2,
    animalId: 'bunny',
    animalTh: 'กระต่ายขาวหูยาว',
    animalEn: 'White Bunny',
    poseLabelTh: 'แอบดูตรงกลาง',
    poseLabelEn: 'Center valley',
    nameTh: 'รูปปั้นตัวอักษร M (MOMMANDAY #2)',
    nameEn: 'MOMMANDAY Statue "M" (#2)',
    descTh: 'รูปปั้นทองคำตัว M ตัวที่สองบนฐานเสาหินกรีก มีกระต่ายขาวหูยาวโผล่แอบดูตรงร่องกลางท่ามกลางดอกซากุระสีชมพูเข้ม (เฉพาะแอดมิน • ห้ามขาย/ลบ)',
    accentHex: '#f8fafc',
    blossomHex: 0xf472b6,
    vineVariant: 2,
  },
  {
    kind: 'mommanday_m3',
    letter: 'M',
    slotIndex: 3,
    animalId: 'chick',
    animalTh: 'ลูกเจี๊ยบปุยทอง',
    animalEn: 'Baby Chick',
    poseLabelTh: 'เกาะบนยอดขวา',
    poseLabelEn: 'Right peak',
    nameTh: 'รูปปั้นตัวอักษร M (MOMMANDAY #3)',
    nameEn: 'MOMMANDAY Statue "M" (#3)',
    descTh: 'รูปปั้นทองคำตัว M ตัวที่สามบนฐานเสาหินกรีก ประดับลูกเจี๊ยบปุยทองเกาะยอดเสาขวาและเถาวัลย์ดอกพาสเทล (เฉพาะแอดมิน • ห้ามขาย/ลบ)',
    accentHex: '#facc15',
    blossomHex: 0xfecdd3,
    vineVariant: 3,
  },
  {
    kind: 'mommanday_a1',
    letter: 'A',
    slotIndex: 4,
    animalId: 'cat',
    animalTh: 'แมวส้มนอนหลับ',
    animalEn: 'Sleeping Cat',
    poseLabelTh: 'นอนบนยอด A',
    poseLabelEn: 'Sleeping top',
    nameTh: 'รูปปั้นตัวอักษร A (MOMMANDAY #1)',
    nameEn: 'MOMMANDAY Statue "A" (#1)',
    descTh: 'รูปปั้นทองคำตัว A ตัวแรกบนฐานเสาหินกรีก มีแมวส้มนอนหลับปุ๋ยบนยอดตัว A ท่ามกลางดอกซากุระ (เฉพาะแอดมิน • ห้ามขาย/ลบ)',
    accentHex: '#fb923c',
    blossomHex: 0xf9a8d4,
    vineVariant: 0,
  },
  {
    kind: 'mommanday_n',
    letter: 'N',
    slotIndex: 5,
    animalId: 'puppy',
    animalTh: 'ลูกหมาขนทอง',
    animalEn: 'Golden Puppy',
    poseLabelTh: 'นั่งทักทายยอดขวา',
    poseLabelEn: 'Right crest',
    nameTh: 'รูปปั้นตัวอักษร N (MOMMANDAY)',
    nameEn: 'MOMMANDAY Statue "N"',
    descTh: 'รูปปั้นทองคำตัว N บนฐานเสาหินกรีก มีลูกหมาขนทองนั่งกระดิกหางอยู่บนยอดขวา (เฉพาะแอดมิน • ห้ามขาย/ลบ)',
    accentHex: '#d99b52',
    blossomHex: 0xfbcfe8,
    vineVariant: 1,
  },
  {
    kind: 'mommanday_d',
    letter: 'D',
    slotIndex: 6,
    animalId: 'lamb',
    animalTh: 'ลูกแกะขนปุย',
    animalEn: 'Fluffy Lamb',
    poseLabelTh: 'พักบนโค้งบน',
    poseLabelEn: 'Top arch',
    nameTh: 'รูปปั้นตัวอักษร D (MOMMANDAY)',
    nameEn: 'MOMMANDAY Statue "D"',
    descTh: 'รูปปั้นทองคำตัว D บนฐานเสาหินกรีก มีลูกแกะขนปุยพักผ่อนบนโค้งตัว D และเถาดอกไม้ (เฉพาะแอดมิน • ห้ามขาย/ลบ)',
    accentHex: '#f1f5f9',
    blossomHex: 0xf9a8d4,
    vineVariant: 2,
  },
  {
    kind: 'mommanday_a2',
    letter: 'A',
    slotIndex: 7,
    animalId: 'pig',
    animalTh: 'หมูน้อยขี้อ้อน',
    animalEn: 'Hugging Pig',
    poseLabelTh: 'กอดด้านข้างซ้าย',
    poseLabelEn: 'Side hug',
    nameTh: 'รูปปั้นตัวอักษร A (MOMMANDAY #2)',
    nameEn: 'MOMMANDAY Statue "A" (#2)',
    descTh: 'รูปปั้นทองคำตัว A ตัวที่สองบนฐานเสาหินกรีก มีหมูน้อยขี้อ้อนเกาะกอดด้านข้างและดอกซากุระบานสะพรั่ง (เฉพาะแอดมิน • ห้ามขาย/ลบ)',
    accentHex: '#f472b6',
    blossomHex: 0xf472b6,
    vineVariant: 3,
  },
  {
    kind: 'mommanday_y',
    letter: 'Y',
    slotIndex: 8,
    animalId: 'duck',
    animalTh: 'ลูกเป็ดน้อย',
    animalEn: 'Tiny Duckling',
    poseLabelTh: 'ซุกกลางง่าม Y',
    poseLabelEn: 'Inside fork',
    nameTh: 'รูปปั้นตัวอักษร Y (MOMMANDAY)',
    nameEn: 'MOMMANDAY Statue "Y"',
    descTh: 'รูปปั้นทองคำตัว Y บนฐานเสาหินกรีก มีลูกเป็ดน้อยซุกอยู่ในง่ามตัว Y ท่ามกลางดอกซากุระ (เฉพาะแอดมิน • ห้ามขาย/ลบ)',
    accentHex: '#fde047',
    blossomHex: 0xfecdd3,
    vineVariant: 0,
  },
] as const;

export const MOMMANDAY_KINDS: readonly MommandayKind[] = MOMMANDAY_SET.map((s) => s.kind);

const MOMMANDAY_KIND_SET = new Set<string>(MOMMANDAY_KINDS);

export function isMommandayKind(kind: string | null | undefined): kind is MommandayKind {
  return typeof kind === 'string' && MOMMANDAY_KIND_SET.has(kind);
}

/**
 * Returns true for exclusive decorations hidden from all normal shops,
 * roadside stands, mystery boxes, and player-to-player trading markets.
 */
export function isExclusiveDecoration(kind: string | null | undefined): boolean {
  return isMommandayKind(kind);
}

/**
 * Returns true for Account-Bound decorations that cannot be sold, traded,
 * trashed, or deleted by players.
 */
export function isAccountBoundItem(kind: string | null | undefined): boolean {
  return isMommandayKind(kind);
}

export function getMommandayMeta(kind: string | null | undefined): MommandayStatueMeta | null {
  if (!isMommandayKind(kind)) return null;
  return MOMMANDAY_SET.find((s) => s.kind === kind) || null;
}

export function getMommandayBundleRewards(qtyEach = 1): Partial<Record<PlaceableKind, number>> {
  const safeQty = Math.max(1, Math.min(10, Math.floor(qtyEach)));
  const out: Partial<Record<PlaceableKind, number>> = {};
  for (const kind of MOMMANDAY_KINDS) {
    out[kind] = safeQty;
  }
  return out;
}
