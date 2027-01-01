export type GameMode = 'title' | 'playing' | 'paused';

export type ToolMode =
  | 'interact'
  | 'plant'
  | 'harvest'
  | 'edit'
  | 'place';

export type ItemCategory = 'crop' | 'animal_product' | 'processed';
export type StorageType = 'silo' | 'barn';

export type CropId =
  | 'wheat'
  | 'corn'
  | 'carrot'
  | 'sugarcane'
  | 'pumpkin'
  | 'mushroom'
  | 'watermelon'
  | 'golden_wheat'
  | 'truffle'
  | 'crystal_melon';

export type CropRarity = 'common' | 'rare' | 'epic';

export type FertilizerId = 'quick_grow' | 'super_bloom' | 'golden_fertilizer';

export interface FertilizerDef {
  id: FertilizerId;
  name: string;
  desc: string;
  cost: number;
  unlockLevel: number;
  speedCutPct: number; // 0.5 = -50% remaining time, 1.0 = instant ready
  guaranteeMutation?: boolean;
  badgeText: string;
  color: string;
  accent: string;
}
export type FruitKind = 'apple_tree' | 'orange_tree' | 'strawberry_bush';
export type PetKind = 'pet_dog' | 'pet_cat' | 'pet_shiba' | 'pet_persian';
export type AnimalKind = 'chicken' | 'cow' | 'pig' | 'sheep' | 'turkey' | 'fish';
export type MachineKind =
  | 'feed_mill'
  | 'bakery'
  | 'dairy'
  | 'juice_press'
  | 'cake_oven'
  | 'sugar_mill'
  | 'loom'
  | 'bbq_grill';

export interface MachineMasteryState {
  /** Total completed production cycles/units for this machine kind */
  producedCount: number;
  /** Accumulated production duration in seconds */
  totalProdSec: number;
}
export type DecoKind =
  | 'fence'
  | 'path_stone'
  | 'flower_bed'
  | 'lantern'
  | 'bench'
  | 'arch'
  | 'tree_oak'
  | 'tree_pine'
  | 'bush'
  | 'rock'
  | 'fountain'
  | 'sakura_tree'
  | 'gazebo'
  | 'golden_rooster'
  | 'mommanday_m1'
  | 'mommanday_o'
  | 'mommanday_m2'
  | 'mommanday_m3'
  | 'mommanday_a1'
  | 'mommanday_n'
  | 'mommanday_d'
  | 'mommanday_a2'
  | 'mommanday_y'
  | 'neon_sign'
  | 'xmas_tree'
  | 'xmas_gifts'
  | 'xmas_fence'
  | 'xmas_lantern'
  | 'xmas_stocking'
  | 'dead_bush'
  | 'boulder'
  | 'swamp';
export type LandmarkKind = 'barn' | 'silo' | 'windmill' | 'decor_shed';

export type SpecialZoneId = 'roadside_shop' | 'mine' | 'fishing_lake' | 'town';

export type OreId = 'coal' | 'iron' | 'silver' | 'gold' | 'platinum';

export interface SpecialZoneDef {
  id: SpecialZoneId;
  name: string;
  nameEn: string;
  unlockLevel: number;
  desc: string;
  descEn: string;
  color: string;
}

export interface TomOffer {
  materialId?: MaterialId;
  productId?: ProductId;
  qty: number;
  coinCost: number;
  createdAtMs: number;
}

export interface TomHelperState {
  hiredUntilMs: number;
  nextFetchAtMs: number;
  pendingOffer?: TomOffer | null;
}

export type PlaceableKind =
  | 'plot'
  | FruitKind
  | PetKind
  | 'coop_chicken'
  | 'pen_cow'
  | 'pen_pig'
  | 'pen_sheep'
  | 'pen_turkey'
  | 'fish_pond'
  | MachineKind
  | DecoKind
  | LandmarkKind;

export type ProductId =
  | CropId
  | 'apple'
  | 'orange'
  | 'strawberry'
  | 'egg'
  | 'milk'
  | 'bacon'
  | 'wool'
  | 'turkey_egg'
  | 'fish'
  | 'feed_chicken'
  | 'feed_cow'
  | 'feed_pig'
  | 'feed_sheep'
  | 'feed_turkey'
  | 'feed_fish'
  | 'bread'
  | 'cornbread'
  | 'sugar_loaf'
  | 'butter'
  | 'cheese'
  | 'apple_juice'
  | 'orange_juice'
  | 'berry_juice'
  | 'strawberry_cake'
  | 'apple_pie'
  | 'brown_sugar'
  | 'syrup'
  | 'honey_bread'
  | 'berry_smoothie'
  | 'glazed_cake'
  | 'yarn'
  | 'scarf'
  | 'sweater'
  | 'bacon_and_eggs'
  | 'grilled_corn'
  | 'grilled_pumpkin';

export type ZoneId =
  | 'starter'
  | 'east_meadow'
  | 'west_glade'
  | 'north_orchard'
  | 'south_pasture'
  | 'east_ext_1'
  | 'east_ext_2'
  | 'east_ext_3'
  | 'east_ext_4'
  | 'south_road_1'
  | 'south_road_2'
  | 'south_road_3'
  | 'south_road_4'
  | 'east_road_1'
  | 'east_road_2'
  | 'south_deep_1'
  | 'south_deep_2'
  | 'south_deep_3'
  | 'south_deep_4'
  | 'east_deep_1'
  | 'east_deep_2'
  | 'east_north_1'
  | 'east_north_2'
  | 'east_south_1'
  | 'east_south_2'
  | 'south_far_estate';

export interface CropDef {
  id: CropId;
  name: string;
  enName: string;
  seedCost: number;
  sellPrice: number;
  growSeconds: number;
  exp: number;
  unlockLevel: number;
  color: string;
  accent: string;
  rarity?: CropRarity;
  desc?: string;
}

export interface ProductDef {
  id: ProductId;
  name: string;
  storage: StorageType;
  category: ItemCategory;
  sellPrice: number;
  color: string;
}

export interface RecipeDef {
  id: string;
  machine: MachineKind;
  output: ProductId;
  outputQty: number;
  inputs: Partial<Record<ProductId, number>>;
  durationSec: number;
  exp: number;
  unlockLevel: number;
  name: string;
}

export interface PlaceableDef {
  kind: PlaceableKind;
  name: string;
  shopTab: 'farm' | 'orchard' | 'animal' | 'fish' | 'machine' | 'pet' | 'deco' | 'xmas' | 'landmark';
  width: number;
  depth: number;
  cost: number;
  currency?: 'coin' | 'diamond';
  unlockLevel: number;
  rotatable: boolean;
  storable: boolean;
  exclusiveAdminOnly?: boolean;
  accountBound?: boolean;
  nameEn?: string;
  animalKind?: AnimalKind;
  maxAnimals?: number;
  machineKind?: MachineKind;
  fruitProduct?: ProductId;
  fruitDurationSec?: number;
  fruitExp?: number;
  desc: string;
  color: string;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  nameEn?: string;
  side?: 'main' | 'across_road';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  unlockLevel: number;
  cost: number;
  expReward?: number;
  isRoadside?: boolean;
  requiresPermit?: boolean;
  hiddenDecor?: {
    kind: PlaceableKind;
    relX: number;
    relZ: number;
    rotation?: number;
  };
  materials?: Partial<Record<MaterialId, number>>;
}

export interface CropPlotState {
  cropId: CropId;
  plantedAt: number; // simulation time in seconds
  readyAt: number;   // simulation time in seconds
  mutation?: 1 | 2 | 3 | 4; // ระดับสถานะกลายพันธุ์ตามฤดูกาล (x1..x4)
  fertilized?: FertilizerId;
}

export interface OrchardState {
  readyAt: number; // simulation time when fruit is ripe
  harvestCount: number;
}

export interface AnimalSlotState {
  id: string;
  kind: AnimalKind;
  fed: boolean;
  readyAt: number; // 0 when unfed or hungry
  produced: boolean;
}

export interface ProductionJob {
  id: string;
  recipeId: string;
  startedAt: number;
  readyAt: number;
}

export type MaterialId =
  | 'nail'
  | 'screw'
  | 'wood_panel'
  | 'bolt'
  | 'plank'
  | 'tape'
  | 'land_deed'
  | 'mallet'
  | 'marker_stake'
  | 'expansion_permit'
  | 'axe'
  | 'saw'
  | 'dynamite'
  | 'tnt'
  | 'shovel'
  | 'pickaxe';

export interface MaterialDef {
  id: MaterialId;
  name: string;
  nameEn?: string;
  desc: string;
  diamondCost: number;
  color: string;
  category?: 'silo' | 'barn' | 'expansion' | 'tool';
}

export type NpcInquiryMode = 'buy' | 'price_check';
export type NpcPersonality = 'generous' | 'balanced' | 'thrifty';

export interface NpcVisitor {
  id: string;
  name: string;
  productId: ProductId;
  qty: number;
  coinOffer: number;
  expReward: number;
  arrivedAt: number;
  // Enhanced NPC AI fields (optional for backwards save compatibility)
  inquiryMode?: NpcInquiryMode;
  personality?: NpcPersonality;
  askingText?: string;
  maxWillingPrice?: number;
  counterOffer?: number | null;
  haggled?: boolean;
  shirtHex?: string;
  hatHex?: string;
  ribbonHex?: string;
}

export interface PlacedItem {
  id: string;
  kind: PlaceableKind;
  x: number; // grid tile X (top-left anchor)
  z: number; // grid tile Z (top-left anchor)
  rotation: number; // 0, 1, 2, 3 (multiples of 90 deg)
  plot?: CropPlotState | null;
  orchard?: OrchardState | null;
  animals?: AnimalSlotState[];
  queue?: ProductionJob[];
  maxSlots?: number; // production queue slots (default 2, unlockable up to 5)
  isObstacle?: boolean; // natural clearable tree/rock that can be removed with tools
}

export interface OrderItem {
  productId: ProductId;
  qty: number;
}

export interface FarmOrder {
  id: string;
  slotIndex?: number;
  customer: string;
  customerColor?: string;
  customerInitial?: string;
  title: string;
  items: OrderItem[];
  coinReward: number;
  expReward: number;
  isSpecial?: boolean;
  specialType?: 'jewelry_bar' | 'double_event';
  bonusMaterial?: MaterialId;
  bonusVouchers?: number;
  createdAtMs?: number;
}

export interface OrderDiscardSlot {
  slotIndex: number;
  expiresAtMs: number;
  totalCooldownSec: number;
}

export interface TruckQueueState {
  departedAtMs: number;
  returnsAtMs: number;
  durationMs: number;
  pendingOrders: number;
  stackedCoins: number;
  stackedExp: number;
  stackedMaterials: Partial<Record<MaterialId, number>>;
  stackedVouchers: number;
  readyToCollect: boolean;
}

export interface MaterialDropTracker {
  dayKey: string;
  actionsCount: number;
  dropsToday: number;
  nextDropAtActions: number;
}

export interface MysteryBoxQuotaState {
  dayKey: string;
  lastResetDate?: string;
  openedToday: number;
  lastResetAtMs: number;
  mysteryBoxLastOpenedAt?: number;
  mysteryBoxNextResetTime?: number;
  extraPaidToday?: number;
}

export interface RoadsideSlot {
  id: string;
  productId: ProductId | null;
  materialId?: MaterialId | null;
  qty: number;
  price: number;
  listedAt: number;
  listedAtMs?: number;
  sellsAt: number;
  sold: boolean;
  advertised?: boolean;
  buyerName?: string;
  discountPct?: number;
}

export type QuestMetric =
  | 'harvests'
  | 'mutationsFound'
  | 'animalCollected'
  | 'fishCollected'
  | 'fruitHarvests'
  | 'itemsProduced'
  | 'ordersCompleted'
  | 'friendHelps'
  | 'petPats';

export interface QuestDef {
  id: string;
  title: string;
  desc: string;
  metric: QuestMetric;
  target: number;
  coinReward: number;
  diamondReward: number;
  expReward: number;
}

export interface LevelUpInfo {
  oldLevel: number;
  newLevel: number;
  coinsReward: number;
  diamondsReward: number;
  unlocks: string[];
}

export interface SaveState {
  version: number;
  saveVersion?: number; // เลขเวอร์ชันสำหรับรองรับ Migration
  savedAtMs: number;
  simTime: number;
  coins: number;
  diamonds: number;
  exp: number;
  level: number;
  siloCapacity: number;
  barnCapacity: number;
  unlockedZones: ZoneId[];
  unlockedSpecialZones?: SpecialZoneId[];
  inventory: Partial<Record<ProductId, number>>;
  materials: Partial<Record<MaterialId, number>>;
  ores?: Partial<Record<OreId, number>>;
  lures?: number;
  townVisitorsServed?: number;
  mysteryBoxesOpened?: number;
  mysteryBoxQuota?: MysteryBoxQuotaState;
  mysteryBoxSpotIndex?: number;
  tomHelper?: TomHelperState;
  dailyDirtAdvertAtMs?: number;
  economyConfig?: import('../shared/economyConfig').GlobalEconomyConfig;
  fertilizers?: Partial<Record<FertilizerId, number>>;
  storedDecor: Partial<Record<PlaceableKind, number>>;
  items: PlacedItem[];
  orders: FarmOrder[];
  discardedOrderSlots?: OrderDiscardSlot[];
  truckQueue?: TruckQueueState;
  materialDropTracker?: MaterialDropTracker;
  vouchers?: number;
  barnUpgradeTier?: number;
  siloUpgradeTier?: number;
  roadside: RoadsideSlot[];
  npcVisitor: NpcVisitor | null;
  stats: {
    harvests: number;
    wheatHarvests?: number;
    mutationsFound?: number;
    animalCollected?: number;
    fishCollected?: number;
    fruitHarvests?: number;
    ordersCompleted: number;
    itemsProduced: number;
    coinsEarned: number;
    npcTrades: number;
    friendHelps?: number;
    petPats?: number;
    obstaclesCleared?: number;
    oreMined?: number;
  };
  dailyQuestDayKey?: string;
  dailyQuestProgress?: Partial<Record<QuestMetric, number>>;
  dailyQuestClaimed?: string[];
  dailyBonusClaimed?: boolean;
  achievementsClaimed?: string[];
  petDogExpDayKey?: string;
  petDogExpCount?: number;
  /** Optional per-machine mastery progress (backward compatible with older saves) */
  machineMastery?: Partial<Record<MachineKind, MachineMasteryState>>;
  settings: {
    dayNightEnabled: boolean;
    timeOfDay: number; // 0..1 (0.3 = sunny morning, 0.5 = noon, 0.78 = sunset, 0.0 = midnight)
    timeSpeed: number; // 1 (ห้ามเร่งเวลา)
    muted: boolean;
    sfxMuted?: boolean;
    musicEnabled: boolean;
    ambientEnabled?: boolean;
    showGrid: boolean;
    freeRotate: boolean;
    lang?: 'th' | 'en';
    fpHotbar?: Array<{ slot_index: number; item_id: string | null; count: number }>;
    fpInventory?: Array<{ slot_index: number; item_id: string | null; count: number }>;
    fpActiveSlot?: number;
  };
}

export interface FloatingPopup {
  id: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  text: string;
  color: string;
  createdAt: number;
  duration: number;
}

export interface WorldBadgeData {
  itemId: string;
  x: number; // screen px
  y: number; // screen px
  visible: boolean;
  kind: 'crop_growing' | 'crop_ready' | 'animal_hungry' | 'animal_working' | 'animal_ready' | 'machine_working' | 'machine_ready';
  label: string;
  progress: number; // 0..1
  color: string;
  count?: number;
  mutation?: 1 | 2 | 3 | 4;
  masteryStars?: 0 | 1 | 2 | 3;
}

export interface GhostPreviewState {
  kind: PlaceableKind;
  x: number;
  z: number;
  rotation: number;
  valid: boolean;
  movingItemId?: string;
}

export interface LayoutJsonPayload {
  format: 'sunnyvale_farm_layout_v1';
  exportedAt: string;
  items: Array<{
    kind: PlaceableKind;
    x: number;
    z: number;
    rotation: number;
  }>;
}
