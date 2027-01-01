import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  StudioAsset,
  StudioBuiltModel,
  StudioFarmPlacement,
  addStudioFarmPlacement,
  buildStudioThreeGroup,
  clearStudioFarmPlacements,
  getStudioAssetByKind,
  isStudioPlaceableKind,
  loadStudioAssets,
  loadStudioFarmPlacements,
  removeStudioFarmPlacement,
  updateStudioFarmPlacement,
} from '../shared/studioAssets';
import { STUDIO_MODELS_READY_EVENT } from '../shared/studioModelSpecs';
import {
  applyExternalModelPresentation,
  ensureExternalModelLoaded,
  getCachedExternalModel,
} from './studioModelStore';
import { farmAudio } from './audio';
import { recordDebugLog } from './phoneSocial';
import {
  classifyShaderLinkFailure,
  computeComposerDimensions,
  supportsHalfFloatRenderTarget,
} from './webglGuard';
import {
  GRAPHICS_PRESETS,
  GraphicsSettings,
  PerformanceTelemetry,
  getDefaultGraphicsSettings,
  loadGraphicsSettings,
  saveGraphicsSettings,
} from './graphics';
import {
  BRIDGE_ARCH_HEIGHT,
  BRIDGE_CENTER_X,
  BRIDGE_SPAN_LEN,
  CROPS,
  FERTILIZERS,
  GRID_H,
  GRID_H_MAIN,
  GRID_W,
  GRID_W_BASE,
  MATERIALS,
  ORE_IDS,
  PLACEABLES,
  PRODUCTS,
  ROAD_BASE_Y,
  ROAD_WORLD_WIDTH,
  ROAD_Z_MAX,
  ROAD_Z_MIN,
  STREAM_CENTER_X,
  STREAM_CENTER_Z,
  STREAM_ROT_Y,
  STREAM_WIDTH,
  TILE_SIZE,
  ZONES,
  createInitialSaveState,
  createStarterNpcVisitor,
  getRoadDeckSlope,
  getRoadDeckY,
} from './data';
import { NPC_LUNG_ID, saveNpcUncleMommamData } from './npcFriend';
import {
  FarmMaterials,
  buildBankKiosk,
  buildBush,
  buildButterfly,
  buildCropMesh,
  buildFishingDock,
  buildMineEntrance,
  buildMysteryToolbox,
  buildNpcVisitor,
  buildOakTree,
  buildOrderBoard,
  buildPineTree,
  buildPickupTruck,
  buildPlaceableModel,
  buildPondFish,
  buildRoadBridge,
  buildRoadsideStand,
  buildRock,
  buildScytheMesh,
  buildSkyBird,
  buildTownStation,
  createFarmMaterials,
} from './models';
import {
  acceptNpcVisitor,
  acceptTomOffer,
  addExp,
  addMaterial,
  addProduct,
  adminClearAllDebris,
  adminFillAllMachines,
  adminInjectItem,
  adminInstantFinishAllTimers,
  advanceSimulation,
  applyFertilizerToAllPlots,
  applyFertilizerToPlot,
  applyOfflineProgress,
  buyFertilizer,
  canPlaceItem,
  checkUncleAutoBuyRoadside,
  checkZoneUnlockEligibility,
  claimAchievement,
  claimDailyQuest,
  clearObstacle,
  canFulfillOrder,
  collectAnimalProducts,
  collectReadyProduction,
  collectTruckRewardStack,
  craftLure,
  discardOrderSlot,
  dismissTomOffer,
  ensureDailyQuestDay,
  ensureOrderBoardSlots,
  ensureTruckQueue,
  exportLayoutJson,
  feedAnimalsInPen,
  fetchWithTom,
  fishAtLake,
  fulfillOrder,
  generateNpcVisitor,
  getCropStage,
  getFenceConnections,
  resolvePlaceableDef,
  getFootprint,
  getLevelUnlocks,
  getMachineMasteryInfo,
  getMysteryBoxRemainingFree,
  getProductMasteryCoinMultiplier,
  getRequiredMaterialForObstacle,
  getStorageUsed,
  getZoneAt,
  haggleNpcVisitor,
  harvestOrchardTree,
  harvestPlot,
  hireTom,
  mineExtract,
  openMysteryBoxWithQuota,
  parseAndValidateLayoutJson,
  plantCropOnPlot,
  quoteNpcPrice,
  recordFarmingActionAndRollDrop,
  recordQuestMetric,
  refreshAllOrdersNow,
  refreshExpiredOrderSlots,
  resetMysteryBoxQuota,
  sellOnRoadsideCustom,
  sendTruckOrder,
  serveTownVisitor,
  skipDiscardedOrderSlot,
  speedUpMachineJob,
  speedUpPen,
  speedUpPlot,
  startProduction,
  syncMysteryBoxQuota,
  syncTruckQueueStatus,
  toggleZoneForAdmin,
  unlockAllAreasForAdmin,
  unlockMachineSlot,
  unlockZoneWithMaterials,
  upgradeStorageWithCoins,
  upgradeStorageWithParts,
} from './rules';
import type { MysteryBoxRewardResult } from './rules';
import {
  type EditModeSnapshot,
  type EditModeUiState,
  canStoreInEditTray,
  captureEditSnapshot,
  commitOptionalTrayItemsToStorage,
  isMovableInEditMode,
  isPaintableKind,
  restoreEditSnapshot,
  validateEditModeBeforeSave,
} from '../shared/farmEditMode';
import { loadGlobalEconomyConfig, saveGlobalEconomyConfig, type GlobalEconomyConfig } from '../shared/economyConfig';
import {
  HdriPresetId,
  ProceduralHdriBank,
  createPhysicalSkyDomeMaterial,
  createProceduralHdriBank,
} from './skyHdri';
import {
  AnimalActorState,
  PenBounds,
  createAnimalActorState,
  stepAnimalGroupPhysics,
  stepFreeRoamingPets,
  triggerActorImpulse,
} from './animalPhysics';
import {
  MeadowScatterSystem,
  applyGrassGroundShader,
  createMeadowScatter,
} from './meadowScatter';
import {
  CameraViewMode,
  FirstPersonCollisionWorld,
  FirstPersonController,
  FpInteractTarget,
  SolidRect,
  TourSpot,
} from './firstPersonController';
import {
  HOTBAR_SIZE,
  SlotRef,
  consumeActiveItem,
  dropSlotItem,
  ensureAndSyncInventory,
  moveSlot,
  resolveItemMeta,
} from './inventorySystem';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  DayPhase,
  ServerClockSnapshot,
  WEATHER_META,
  WeatherKind,
  computeWorldClock,
} from '../shared/worldClock';
import {
  CropId,
  FertilizerId,
  FloatingPopup,
  GameMode,
  LevelUpInfo,
  MaterialId,
  OreId,
  PetKind,
  PlaceableKind,
  PlacedItem,
  ProductId,
  SaveState,
  ToolMode,
  WorldBadgeData,
  ZoneId,
} from './types';

function isPetKind(kind: PlaceableKind): kind is PetKind {
  return kind === 'pet_dog' || kind === 'pet_shiba' || kind === 'pet_cat' || kind === 'pet_persian';
}

function isDogPetKind(kind: PlaceableKind): boolean {
  return kind === 'pet_dog' || kind === 'pet_shiba';
}

function petSpeciesName(kind: PetKind): 'dog' | 'shiba' | 'cat' | 'persian' {
  switch (kind) {
    case 'pet_shiba':
      return 'shiba';
    case 'pet_cat':
      return 'cat';
    case 'pet_persian':
      return 'persian';
    default:
      return 'dog';
  }
}

function ensureStarterCompanionPets(state: SaveState) {
  const hasShiba =
    state.items.some((i) => i.kind === 'pet_shiba') || (state.storedDecor?.pet_shiba || 0) > 0;
  if (!hasShiba) {
    state.items.push({ id: 'shiba_init_1', kind: 'pet_shiba', x: 8, z: 11, rotation: 0 });
  }
  const hasPersian =
    state.items.some((i) => i.kind === 'pet_persian') || (state.storedDecor?.pet_persian || 0) > 0;
  if (!hasPersian) {
    state.items.push({ id: 'persian_init_1', kind: 'pet_persian', x: 8, z: 8, rotation: 0 });
  }
}

function ensureDecorationShed(state: SaveState) {
  if (state.items.some((i) => i.kind === 'decor_shed')) return;
  if (canPlaceItem(state, 'decor_shed', 4, 4, 0)) {
    state.items.push({ id: 'decor_shed_1', kind: 'decor_shed', x: 4, z: 4, rotation: 0 });
    return;
  }
  for (let z = 4; z <= 14; z++) {
    for (let x = 4; x <= 14; x++) {
      if (canPlaceItem(state, 'decor_shed', x, z, 0)) {
        state.items.push({ id: 'decor_shed_1', kind: 'decor_shed', x, z, rotation: 0 });
        return;
      }
    }
  }
  // Fallback onto the north-west corner beside the silo even if starter zone is full
  state.items.push({ id: 'decor_shed_1', kind: 'decor_shed', x: 4, z: 4, rotation: 0 });
}

export const SAVE_STORAGE_KEY = 'sunnyvale_farm_save_v1';

// Pre-allocated math helpers for zero GC inside render loop
const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

const FARM_ORIGIN_X = -(GRID_W_BASE * TILE_SIZE) / 2;
const FARM_ORIGIN_Z = -(GRID_H_MAIN * TILE_SIZE) / 2;

export function gridToWorldCenter(x: number, z: number, w = 1, d = 1): { wx: number; wz: number } {
  return {
    wx: FARM_ORIGIN_X + (x + w / 2) * TILE_SIZE,
    wz: FARM_ORIGIN_Z + (z + d / 2) * TILE_SIZE,
  };
}

export function worldToGridTile(wx: number, wz: number): { gx: number; gz: number } {
  return {
    gx: Math.floor((wx - FARM_ORIGIN_X) / TILE_SIZE),
    gz: Math.floor((wz - FARM_ORIGIN_Z) / TILE_SIZE),
  };
}

export interface NpcBubblePos {
  x: number;
  y: number;
  visible: boolean;
}

export interface RadialPlotPrompt {
  itemId: string;
  x: number;
  y: number;
  mode?: 'plant' | 'fertilize';
}

export interface DecorActionPrompt {
  itemId: string;
  kind: PlaceableKind;
  x: number;
  y: number;
}

export interface EngineCallbacks {
  onStateChange: (snapshot: SaveState) => void;
  onBadgesUpdate: (
    badges: WorldBadgeData[],
    popups: ScreenPopup[],
    npcBubble: NpcBubblePos | null
  ) => void;
  onOpenMachine: (itemId: string) => void;
  onOpenAnimalPen: (itemId: string) => void;
  onOpenOrders: () => void;
  onOpenRoadside: () => void;
  onOpenBank?: () => void;
  onBankAutoDeductEarnings?: (grossCoins: number, source: 'truck' | 'roadside') => number;
  onOpenStorage?: (tab: 'barn' | 'silo') => void;
  onOpenDecorStorage?: () => void;
  onOpenExpandZone?: (zoneId: ZoneId) => void;
  onOpenSpecialZone?: (zoneId: 'mine' | 'fishing_lake' | 'town') => void;
  onOpenMysteryBox?: () => void;
  onRadialPlot: (prompt: RadialPlotPrompt | null) => void;
  onDecorAction?: (prompt: DecorActionPrompt | null) => void;
  onToolModeChange?: (tool: ToolMode) => void;
  onToast: (message: string, tone?: 'ok' | 'warn' | 'gold') => void;
  onSelectionChange: (selectedItemId: string | null) => void;
  onOfflineSummary: (elapsedSec: number) => void;
  onLevelUp?: (info: LevelUpInfo) => void;
  onPerfUpdate?: (telemetry: PerformanceTelemetry) => void;
  onCameraModeChange?: (mode: CameraViewMode) => void;
  onFpTargetChange?: (target: FpInteractTarget | null) => void;
  onToggleFpInventory?: () => void;
  onContextLost?: (lost: boolean) => void;
  onEditModeChange?: (editState: EditModeUiState) => void;
}

export interface ScreenPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
  gravity: number;
}

interface SmokeParticle {
  active: boolean;
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  age: number;
  life: number;
}

export interface ActiveToolState {
  tool: ToolMode;
  selectedCrop: CropId;
  placingKind: PlaceableKind | null;
  placeFromStorage: boolean;
  rotation: number;
  movingItemId: string | null;
}

export class FarmEngine {
  private container: HTMLElement;
  private cb: EngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private textures!: ProceduralTextures;
  private mats!: FarmMaterials;
  private isSoftwareGl = false;

  // Post-processing & Graphics Settings
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private graphics: GraphicsSettings = loadGraphicsSettings();
  private effectiveDpr = 1;
  private bloomFallbackDisabled = false;
  private shadowFallbackDisabled = false;
  private shaderEmptyFailLogged = false;

  // Lights & sky
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private moonLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private sunDisc!: THREE.Mesh;
  private sunHaloSprite!: THREE.Sprite;
  private moonDisc!: THREE.Mesh;
  private moonHaloSprite!: THREE.Sprite;
  private shadowCasterActive: 'sun' | 'moon' = 'sun';
  private skyDome!: THREE.Mesh;
  private skyDomeMat!: THREE.ShaderMaterial;
  private stars!: THREE.Points;
  private clouds: THREE.Group[] = [];
  private cloudMat!: THREE.MeshPhysicalMaterial;
  private hdriBank: ProceduralHdriBank | null = null;
  private activeHdriId: HdriPresetId = 'day';
  private waterMesh!: THREE.Mesh;
  private meadowMat!: THREE.MeshStandardMaterial;
  private meadowShader: { setRainWetness: (w: number) => void } | null = null;
  private rimBorderMat!: THREE.MeshStandardMaterial;
  private rimBorderShader: { setRainWetness: (w: number) => void } | null = null;
  private meadowScatter: MeadowScatterSystem | null = null;
  private grassRainWetness = 0;
  private roadMat!: THREE.MeshStandardMaterial;
  private drivewayMat!: THREE.MeshStandardMaterial;
  private hillMat1!: THREE.MeshStandardMaterial;
  private hillMat2!: THREE.MeshStandardMaterial;

  // World groups
  private itemsGroup = new THREE.Group();
  private studioPreviewGroup = new THREE.Group();
  private studioBuiltModels: StudioBuiltModel[] = [];
  private studioItemBuiltModels = new Map<string, StudioBuiltModel>();
  private zoneOverlayGroup = new THREE.Group();
  private gridHelperGroup = new THREE.Group();
  private editGridOverlayGroup = new THREE.Group();
  private editHighlightGroup = new THREE.Group();
  private ghostGroup = new THREE.Group();
  private ghostBox!: THREE.Mesh;
  private ghostWire!: THREE.LineSegments;
  private ambientTrees: THREE.Group[] = [];
  private lanternLights: THREE.PointLight[] = [];
  private landmarkGlowSprites: THREE.Sprite[] = [];

  // Special roadside props & ambient wildlife
  private truckGroup!: THREE.Group;
  private roadsideMesh!: THREE.Group;
  private bankKioskMesh!: THREE.Group;
  private orderBoardMesh!: THREE.Group;
  private mineMesh!: THREE.Group;
  private fishingDockMesh!: THREE.Group;
  private townStationMesh!: THREE.Group;
  private roadBridgeMesh!: THREE.Group;
  private mysteryBoxMesh: THREE.Group | null = null;
  private mysteryBoxSparkleTimer = 0;
  private mysteryBoxLastDayKey = '';
  private mysteryBoxIsOpening = false;
  private mysteryBoxExecuting = false;
  private uncleBuyerCheckTimer = 0;
  private readonly mysteryBoxSpots: Array<[number, number]> = [
    [-16.2, 3.6],   // Near west pond south bank
    [-15.6, -8.8],  // Upper west lawn near reeds
    [-12.6, -11.4], // North-west woods edge
    [11.8, -11.2],  // North-east woods edge
    [13.4, -4.6],   // East pathway border
    [13.2, 8.6],    // East lawn border
    [-10.8, 10.6],  // South-west lawn pathway
    [-3.5, 13.8],   // Along south road verge
    [5.8, 13.4],    // Beside main farm road
    [-8.5, 13.6],   // South-west road verge
  ];
  private npcMesh!: THREE.Group;
  private scytheMesh!: THREE.Group;
  private scytheAnimT = -1;
  private butterflies: Array<{ mesh: THREE.Group; cx: number; cz: number; phase: number }> = [];
  private skyBirds: Array<{ mesh: THREE.Group; phase: number; speed: number; alt: number }> = [];
  private pondFish: Array<{ mesh: THREE.Group; phase: number; radius: number }> = [];
  private pondRipples: Array<{ mesh: THREE.Mesh; phase: number }> = [];
  private animalPhysicsMap = new Map<string, { actors: AnimalActorState[]; bounds: PenBounds }>();
  private petActorsMap = new Map<string, AnimalActorState>();
  private petRoamList: AnimalActorState[] = [];
  private npcRespawnTimer = 0;
  private npcAiState: 'hidden' | 'approaching' | 'browsing' | 'asking' | 'celebrating' | 'leaving' = 'asking';
  private npcWalkX = -1.3;
  private npcTargetX = -1.3;
  private npcBrowseTimer = 0;
  private npcActionTimer = 0;
  private npcExitDir = 1;
  private npcAppliedId = '';
  private truckTripActive = false;
  private truckTripT = 0; // 0..1
  private truckDustTimer = 0;
  private lastOrderSyncMs = 0;
  private dropOrbs: Array<{
    mesh: THREE.Group;
    startPos: THREE.Vector3;
    t: number;
    duration: number;
    spinSpeed: number;
  }> = [];

  // Map of placed item ID -> Three.Group + squash animation state
  private itemMeshes = new Map<string, THREE.Group>();
  private squashAnims = new Map<string, { t: number; strength: number }>();

  // Particles
  private particleMesh!: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;
  private smokePool: SmokeParticle[] = [];
  private smokeTimer = 0;
  private popups: FloatingPopup[] = [];
  private popupSeq = 1;

  // State
  private state: SaveState;
  private gameMode: GameMode = 'title';
  private toolState: ActiveToolState = {
    tool: 'interact',
    selectedCrop: 'wheat',
    placingKind: null,
    placeFromStorage: false,
    rotation: 0,
    movingItemId: null,
  };
  private selectedItemId: string | null = null;

  // Interaction flags
  private isPointerDown = false;
  private pointerDownPos = { x: 0, y: 0 };
  private isDragAction = false;
  private dragActionMode: 'plant' | 'harvest' | 'edit_paint' | 'edit_move' | null = null;
  private lastDragPlotId: string | null = null;
  private lastPaintTileKey = '';
  private activeTouchIds = new Set<number>();
  private hadMultiTouch = false;
  private hoverTile = { gx: -1, gz: -1 };
  private lastRaycastAt = 0;

  // Hay Day-style Full Edit Mode state
  private editModeActive = false;
  private editSnapshot: EditModeSnapshot | null = null;
  private editTrayItems: PlacedItem[] = [];
  private editPaintMode = false;
  private editPlacingFromTrayKind: PlaceableKind | null = null;
  private editValidationError = false;
  private editMissingMandatoryIds: string[] = [];
  private editDragOrigPos: { x: number; z: number; rot: number } | null = null;

  // Loop & FPS pacing
  private frameId = 0;
  private lastFrameMs = 0;
  private lastRenderAttemptMs = 0;
  private smoothedDt = 1 / 60;
  private smoothedFps = 60;
  private smoothedFrameMs = 16.6;
  private lastPerfEmitMs = 0;
  private lowFpsAccumSec = 0;
  private autoScaledOnce = false;
  private forceTelemetryStream = false;
  private elapsedClock = 0;
  private lastSaveMs = 0;
  private lastStateEmitMs = 0;
  private lastBadgeEmitMs = 0;
  private disposed = false;
  private contextLost = false;
  private resizeObserver: ResizeObserver | null = null;

  // Weather particle system & authoritative server clock
  private weatherPoints!: THREE.Points;
  private weatherPositions!: Float32Array;
  private weatherKindRendered: WeatherKind | 'clear' | null = null;
  private serverOffsetMs = 0;
  private activeClock: ServerClockSnapshot = computeWorldClock(Date.now());
  private frozenLightingTime: number | null = null;
  private thumbnailCache: Record<string, string> | null = null;

  // Read-only Friend Farm Visit Mode
  private ownStateBackup: SaveState | null = null;
  private isVisitingFriend = false;
  // Unrestricted Admin NPC Farm Edit Mode (saves directly to npcUncleMommamData)
  private isNpcAdminEditMode = false;
  private npcAdminEditId: string | null = null;

  // Camera transition & First-Person Tour mode
  private titleAngle = 0.68;
  private cameraViewMode: CameraViewMode = 'orbit';
  private fpController = new FirstPersonController();
  private savedOrbitState: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private fpLookPointerId: number | null = null;
  private fpLastLookPos = { x: 0, y: 0 };
  private fpDownPos = { x: 0, y: 0 };
  private fpTarget: FpInteractTarget | null = null;
  private fpTargetKey = '';
  private lastFpScanMs = 0;
  private lastFpInteractMs = 0;
  private fpInventoryOpen = false;
  private truckBounceT = -1;
  private pondSplashT = 0;
  private fpCollisionWorld: FirstPersonCollisionWorld = {
    solids: [],
    pond: { x: -22.5, z: -2.5, rx: 5.5, rz: 7.4 },
    bounds: { minX: -38, maxX: 38, minZ: -32, maxZ: 32 },
  };
  private camPresetTarget: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, initialMode: GameMode = 'title') {
    this.container = container;
    this.cb = callbacks;
    this.gameMode = initialMode;

    // Load saved state or initialize fresh farm
    const loaded = this.loadFromStorage();
    this.state = loaded.state;
    farmAudio.setMuted(this.state.settings.muted);
    farmAudio.setMusicEnabled(!!this.state.settings.musicEnabled);

    try {
      this.initRendererAndScene();
      this.buildEnvironment();
      this.buildGridAndGhost();
      this.buildParticles();
      this.buildWeatherSystem();
      this.rebuildZoneOverlays();
      this.rebuildAllItemMeshes();
      this.rebuildStudioPreviewMeshes();
      this.bindEvents();
    } catch (err) {
      this.dispose();
      throw err;
    }

    // Emit initial state & offline toast if applicable
    this.emitStateSnapshot(true);
    if (loaded.offlineElapsed > 5) {
      this.cb.onOfflineSummary(loaded.offlineElapsed);
    }

    if (this.gameMode === 'playing') {
      this.setCameraToFarmView(true);
    }

    this.lastFrameMs = performance.now();
    this.lastRenderAttemptMs = this.lastFrameMs;
    this.lastSaveMs = this.lastFrameMs;
    this.scheduleNextFrame();
  }

  private detectSoftwareGlFromContext(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private createRendererWithFallback(): THREE.WebGLRenderer {
    // Use a fresh canvas per WebGL2 fallback attempt: per HTML5 spec, calling getContext()
    // again on the same canvas returns the previous (possibly failed) context or null when
    // switching types. Three.js >= r163 (0.188 installed) supports WebGL 2 only.
    let lastStatusMsg = '';

    const configs: Array<{
      contextAttrs: WebGLContextAttributes;
      precision?: 'highp' | 'mediump' | 'lowp';
    }> = [
      {
        contextAttrs: {
          antialias: true,
          powerPreference: 'high-performance',
          failIfMajorPerformanceCaveat: false,
          preserveDrawingBuffer: false,
          depth: true,
          stencil: false,
          alpha: false,
        },
      },
      {
        contextAttrs: {
          antialias: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
          preserveDrawingBuffer: false,
          depth: true,
          stencil: false,
          alpha: false,
        },
      },
      {
        contextAttrs: {
          antialias: false,
          powerPreference: 'low-power',
          failIfMajorPerformanceCaveat: false,
          preserveDrawingBuffer: false,
          depth: true,
          stencil: false,
          alpha: false,
        },
        precision: 'mediump',
      },
    ];

    let lastErr: unknown;
    for (const cfg of configs) {
      const canvas = document.createElement('canvas');
      let statusMsg = '';
      const onCreationError = (e: Event) => {
        const msg = (e as WebGLContextEvent).statusMessage;
        if (msg) {
          statusMsg = msg;
          lastStatusMsg = msg;
        }
      };
      canvas.addEventListener('webglcontextcreationerror', onCreationError, false);
      try {
        const gl = canvas.getContext('webgl2', cfg.contextAttrs) as WebGL2RenderingContext | null;
        if (!gl || gl.isContextLost()) {
          if (/blocked|disabled/i.test(statusMsg)) {
            break;
          }
          continue;
        }
        const attrs = gl.getContextAttributes();
        if (!attrs) {
          continue;
        }
        return new THREE.WebGLRenderer({
          canvas,
          context: gl,
          ...(cfg.precision ? { precision: cfg.precision } : {}),
        });
      } catch (err) {
        lastErr = err;
        if (/blocked|disabled/i.test(statusMsg)) {
          break;
        }
      } finally {
        canvas.removeEventListener('webglcontextcreationerror', onCreationError, false);
      }
    }

    const reason = lastStatusMsg ? ` (${lastStatusMsg})` : '';
    throw lastErr instanceof Error
      ? new Error(`${lastErr.message}${reason}`)
      : new Error(`WEBGL_UNAVAILABLE: ไม่สามารถเริ่มต้นระบบกราฟิก WebGL 2 ได้${reason}`);
  }

  private initRendererAndScene() {
    this.graphics = loadGraphicsSettings();
    // Create the single WebGLRenderer directly (never create/destroy a throwaway probe context,
    // because calling WEBGL_lose_context on a probe causes Chromium to count context loss and block the page).
    this.renderer = this.createRendererWithFallback();
    this.isSoftwareGl = this.detectSoftwareGlFromContext(this.renderer.getContext());
    this.installShaderErrorGuard();

    if (this.isSoftwareGl) {
      // Automatically keep scene cost gentle on software WebGL without touching saved user prefs
      this.graphics = {
        ...this.graphics,
        bloomEnabled: false,
      };
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.graphics.quality === 'ultra' ? 1.12 : 1.08;
    this.effectiveDpr = this.computeEffectiveDpr();
    this.renderer.setPixelRatio(this.effectiveDpr);
    this.renderer.shadowMap.enabled =
      !this.isSoftwareGl && !this.shadowFallbackDisabled && this.graphics.shadowQuality !== 'off';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bd7f5);
    this.scene.fog = new THREE.Fog(0xbce4f7, 42, 108);

    // Procedural HalfFloat Equirectangular HDRI Bank (Day / Golden Hour / Overcast / Starlit Night)
    // Provides real >1.0 HDR sun radiance for crisp specular glints on metal, glass, clearcoat & water.
    this.hdriBank = createProceduralHdriBank(this.renderer);
    const glAfterHdri = this.renderer.getContext();
    if (glAfterHdri?.isContextLost?.()) {
      this.contextLost = true;
      this.cb.onContextLost?.(true);
    }
    this.activeHdriId = 'day';
    if (this.hdriBank?.maps.day) {
      this.scene.environment = this.hdriBank.maps.day;
    }
    (this.scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.52;

    const maxAniso = this.renderer.capabilities?.getMaxAnisotropy?.() || 1;
    this.textures = createProceduralTextures(this.getTargetAnisotropy(maxAniso));
    this.mats = createFarmMaterials(this.textures);
    this.mats.setPbrQuality(this.graphics.quality);

    const aspect = w / h;
    const fov = aspect < 1 ? Math.min(64, 36 / Math.sqrt(aspect)) : 36;
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.2, 240);
    this.camera.position.set(16, 17, 29);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.075;
    this.controls.minPolarAngle = 0.42;
    this.controls.maxPolarAngle = 1.24;
    this.controls.minDistance = 10;
    this.controls.maxDistance = aspect < 1 ? 92 : 80;
    this.controls.target.set(0, 0.6, 3.2);
    this.controls.screenSpacePanning = false;
    this.controls.addEventListener('start', () => {
      this.camPresetTarget = null;
    });

    // Lighting rig: strong directional key + restrained cool HemisphereLight for deep realistic shadows
    this.hemiLight = new THREE.HemisphereLight(0x8cbef0, 0x2c421a, 0.32);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1c9, 2.55);
    this.sunLight.position.set(18, 28, 16);
    this.sunLight.castShadow =
      !this.isSoftwareGl && !this.shadowFallbackDisabled && this.graphics.shadowQuality !== 'off';
    const shadowSize = this.getShadowMapSize();
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.radius =
      this.graphics.shadowQuality === 'ultra' ? 2.9 : this.graphics.shadowQuality === 'high' ? 2.4 : 2.0;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 96;
    const sd = 21.5;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.00028;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Restrained grazing rim light outlines silhouettes without washing out shadow sides
    this.rimLight = new THREE.DirectionalLight(0x8ec4ff, this.graphics.quality === 'low' ? 0 : 0.16);
    this.rimLight.position.set(-24, 10, -26);
    this.scene.add(this.rimLight);

    // Directional silvery-blue Moonlight (takes over primary shadow caster smoothly at night)
    this.moonLight = new THREE.DirectionalLight(0xa8c8ff, 0.0);
    this.moonLight.position.set(-24, 24, -18);
    this.moonLight.castShadow = false;
    this.moonLight.shadow.mapSize.set(Math.min(1024, shadowSize), Math.min(1024, shadowSize));
    this.moonLight.shadow.radius = 2.6;
    this.moonLight.shadow.camera.near = 2;
    this.moonLight.shadow.camera.far = 90;
    this.moonLight.shadow.camera.left = -sd;
    this.moonLight.shadow.camera.right = sd;
    this.moonLight.shadow.camera.top = sd;
    this.moonLight.shadow.camera.bottom = -sd;
    this.moonLight.shadow.bias = -0.0004;
    this.moonLight.shadow.normalBias = 0.024;
    this.scene.add(this.moonLight);
    this.scene.add(this.moonLight.target);

    // Lazily setup Post-Processing Bloom only when enabled on real GPUs
    if (!this.isSoftwareGl && this.graphics.bloomEnabled) {
      this.ensurePostProcessing(w, h);
    }

    // 4 subtle unshadowed warm lantern lights at key spots (ramps up at night)
    const lanternSpots = [
      gridToWorldCenter(8, 13),
      gridToWorldCenter(10, 13),
      gridToWorldCenter(10, 8),
      gridToWorldCenter(9, 6),
    ];
    lanternSpots.forEach((p) => {
      const pl = new THREE.PointLight(0xffb84d, 0, 9, 1.6);
      pl.position.set(p.wx, 1.65, p.wz);
      this.scene.add(pl);
      this.lanternLights.push(pl);
    });

    this.scene.add(this.zoneOverlayGroup);
    this.scene.add(this.editGridOverlayGroup);
    this.scene.add(this.gridHelperGroup);
    this.scene.add(this.itemsGroup);
    this.scene.add(this.studioPreviewGroup);
    this.scene.add(this.editHighlightGroup);
    this.scene.add(this.ghostGroup);
  }

  private buildEnvironment() {
    // Extended meadow ground (never a floating square box!) — 4K-tier dual-scale PBR grass
    const meadowGeo = new THREE.CircleGeometry(158, 64);
    const meadowUv = meadowGeo.attributes.uv as THREE.BufferAttribute;
    const meadowUvScale = 316 / 180;
    for (let i = 0; i < meadowUv.count; i++) {
      meadowUv.setXY(
        i,
        (meadowUv.getX(i) - 0.5) * meadowUvScale + 0.5,
        (meadowUv.getY(i) - 0.5) * meadowUvScale + 0.5
      );
    }
    meadowUv.needsUpdate = true;
    this.meadowMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.grass.map,
      normalMap: this.textures.grass.normalMap,
      normalScale: new THREE.Vector2(1.55, 1.55),
      roughnessMap: this.textures.grass.roughnessMap,
      roughness: 1.0,
      aoMap: this.textures.grass.aoMap,
      aoMapIntensity: 0.78,
      metalness: 0,
    });
    this.meadowShader = applyGrassGroundShader(this.meadowMat, {
      macroStrength: 0.28,
      microDetail: 0.38,
      tileScale: 0.1,
    });
    const meadow = new THREE.Mesh(meadowGeo, this.meadowMat);
    meadow.rotation.x = -Math.PI / 2;
    meadow.position.y = -0.04;
    meadow.receiveShadow = true;
    this.scene.add(meadow);

    // Playable farm floor plateaus split symmetrically on both sides of the road (NO grass under the road!)
    const mainD = GRID_H_MAIN * TILE_SIZE;
    const southD = (GRID_H - (ROAD_Z_MAX + 1)) * TILE_SIZE;
    const fullW = GRID_W * TILE_SIZE;
    this.rimBorderMat = new THREE.MeshStandardMaterial({
      color: 0xf4ffe6,
      map: this.textures.grass.map,
      normalMap: this.textures.grass.normalMap,
      normalScale: new THREE.Vector2(1.42, 1.42),
      roughnessMap: this.textures.grass.roughnessMap,
      roughness: 1.0,
      aoMap: this.textures.grass.aoMap,
      aoMapIntensity: 0.72,
      metalness: 0,
    });
    this.rimBorderShader = applyGrassGroundShader(this.rimBorderMat, {
      macroStrength: 0.16,
      microDetail: 0.42,
      tileScale: 0.1,
    });
    const addGrassPatch = (w: number, d: number, cx: number, cz: number) => {
      const geo = new THREE.PlaneGeometry(w, d);
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(
          i,
          (uv.getX(i) - 0.5) * (w / 180) + 0.5,
          (uv.getY(i) - 0.5) * (d / 180) + 0.5
        );
      }
      uv.needsUpdate = true;
      const m = new THREE.Mesh(geo, this.rimBorderMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(cx, 0.0, cz);
      m.receiveShadow = true;
      this.scene.add(m);
    };
    // Exact symmetrical Main Farm plateau (x=0..31, z=0..19 → 32×20)
    addGrassPatch(fullW + 0.35, mainD + 0.18, FARM_ORIGIN_X + fullW / 2, FARM_ORIGIN_Z + mainD / 2);
    // Exact symmetrical Across-the-Road plateau (x=0..31, z=22..41 → 32×20)
    addGrassPatch(
      fullW + 0.35,
      southD + 0.18,
      FARM_ORIGIN_X + fullW / 2,
      FARM_ORIGIN_Z + (ROAD_Z_MAX + 1) * TILE_SIZE + southD / 2
    );

    // Elevated Dirt road mathematically centered between Main Farm (z 0..19 → 14.0) and Across-the-Road (z 22..41 → 16.8)
    // Split cleanly around the 3D arched bridge spanning the west stream so road never clips through water.
    const roadZ = FARM_ORIGIN_Z + mainD + TILE_SIZE;
    this.roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.dirtRoad.map,
      normalMap: this.textures.dirtRoad.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: this.textures.dirtRoad.roughnessMap,
      roughness: 1.0,
      aoMap: this.textures.dirtRoad.aoMap,
      aoMapIntensity: 0.72,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const roadW = ROAD_WORLD_WIDTH;
    const bridgeWestEdge = BRIDGE_CENTER_X - BRIDGE_SPAN_LEN / 2;
    const bridgeEastEdge = BRIDGE_CENTER_X + BRIDGE_SPAN_LEN / 2;
    const roadSegments: Array<[number, number]> = [
      [-94, bridgeWestEdge + 0.08],
      [bridgeEastEdge - 0.08, 120],
    ];
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xc8bca6, roughness: 0.88 });
    roadSegments.forEach(([x0, x1]) => {
      const segLen = x1 - x0;
      const segCx = (x0 + x1) / 2;
      const roadGeo = new THREE.PlaneGeometry(segLen, roadW);
      const uv = roadGeo.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) {
        uv.setX(i, (uv.getX(i) * segLen) / 210);
      }
      uv.needsUpdate = true;
      const road = new THREE.Mesh(roadGeo, this.roadMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set(segCx, ROAD_BASE_Y, roadZ);
      road.receiveShadow = true;
      this.scene.add(road);

      // Stone road curbs flush along north & south edges meeting the bridge abutments cleanly
      const curbGeo = new THREE.BoxGeometry(segLen, 0.075, 0.18);
      [-1, 1].forEach((side) => {
        const curb = new THREE.Mesh(curbGeo, curbMat);
        curb.position.set(segCx, 0.045, roadZ + side * (roadW / 2 + 0.07));
        curb.receiveShadow = true;
        this.scene.add(curb);
      });
    });

    // Detailed Low-Poly 3D Arched Wooden & Stone Bridge spanning the west stream channel
    this.roadBridgeMesh = buildRoadBridge(
      this.mats,
      BRIDGE_SPAN_LEN,
      roadW,
      ROAD_BASE_Y,
      BRIDGE_ARCH_HEIGHT
    );
    this.roadBridgeMesh.position.set(BRIDGE_CENTER_X, 0, roadZ);
    this.scene.add(this.roadBridgeMesh);

    // Cobblestone crosswalk connecting the Main Farm driveway arch across the elevated road
    const crosswalkX = gridToWorldCenter(8, 15, 2, 1).wx;
    const crossMat = new THREE.MeshStandardMaterial({
      color: 0xded3be,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    for (let si = 0; si < 4; si++) {
      const stone = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.03, 0.34), crossMat);
      stone.position.set(crosswalkX, 0.075, roadZ - 0.85 + si * 0.56);
      stone.receiveShadow = true;
      this.scene.add(stone);
    }

    // Small connecting gravel driveway from wooden arch to road — full PBR river gravel
    const archCenter = gridToWorldCenter(8, 15, 2, 1);
    this.drivewayMat = new THREE.MeshStandardMaterial({
      color: 0xf2e4cc,
      map: this.textures.gravel.map,
      normalMap: this.textures.gravel.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: this.textures.gravel.roughnessMap,
      roughness: 1.0,
      aoMap: this.textures.gravel.aoMap,
      aoMapIntensity: 0.68,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const driveway = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 7.6), this.drivewayMat);
    driveway.rotation.x = -Math.PI / 2;
    driveway.position.set(archCenter.wx, 0.045, roadZ - 3.6);
    driveway.receiveShadow = true;
    this.scene.add(driveway);

    // Roadside stand (south-west front of road, tucked cleanly in camera frame)
    this.roadsideMesh = buildRoadsideStand(this.mats);
    this.roadsideMesh.position.set(-4.6, 0, roadZ - 1.9);
    this.roadsideMesh.userData.special = 'roadside';
    this.scene.add(this.roadsideMesh);

    // Autonomous Global Bank kiosk beside the roadside stand
    this.bankKioskMesh = buildBankKiosk(this.mats);
    this.bankKioskMesh.position.set(-8.2, 0, roadZ - 1.9);
    this.bankKioskMesh.userData.special = 'bank';
    this.scene.add(this.bankKioskMesh);

    // Order board (south-east of arch)
    this.orderBoardMesh = buildOrderBoard(this.mats);
    this.orderBoardMesh.position.set(2.8, 0, roadZ - 1.85);
    this.orderBoardMesh.userData.special = 'order_board';
    this.scene.add(this.orderBoardMesh);

    // 3D Pickup Truck parked along the elevated dirt road
    this.truckGroup = buildPickupTruck(this.mats);
    this.truckGroup.position.set(5.2, 0.065, roadZ - 0.15);
    this.truckGroup.userData.special = 'order_board';
    this.scene.add(this.truckGroup);

    // Level 14: The Mine (north-west mountain cliff entrance)
    this.mineMesh = buildMineEntrance(this.mats);
    this.mineMesh.position.set(-18.5, 0, -15.0);
    this.mineMesh.rotation.y = Math.PI * 0.18;
    this.scene.add(this.mineMesh);

    // Level 27: Fishing Lake Dock (east edge of the west koi pond)
    this.fishingDockMesh = buildFishingDock(this.mats);
    this.fishingDockMesh.position.set(-17.0, 0, -2.5);
    this.fishingDockMesh.rotation.y = -Math.PI / 2;
    this.scene.add(this.fishingDockMesh);

    // Level 34: The Town Station (positioned cleanly east of the symmetrical 32×20 Main Farm boundary)
    this.townStationMesh = buildTownStation(this.mats);
    this.townStationMesh.position.set(35.4, 0, roadZ - 4.0);
    this.scene.add(this.townStationMesh);

    // Red Mystery Box (spawns only when daily quota > 0 and on a verified safe walkable spot)
    this.ensureMysteryBoxSpawned();

    // Collect warm glow halo sprites across landmarks (and road bridge corner lanterns) for evening/night ramp
    [
      this.roadsideMesh,
      this.bankKioskMesh,
      this.mineMesh,
      this.fishingDockMesh,
      this.townStationMesh,
      this.roadBridgeMesh,
    ].forEach((grp) => {
      grp?.traverse((obj) => {
        if (obj.userData.isGlowSprite && (obj as THREE.Sprite).isSprite) {
          this.landmarkGlowSprites.push(obj as THREE.Sprite);
        }
      });
    });

    // Cozy pond on the distant west flank + curving brook/stream
    const pondGroup = new THREE.Group();
    pondGroup.position.set(-22.5, 0, -2.5);
    const bank = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.8, 0.14, 24), this.mats.stone);
    bank.scale.set(1.0, 1, 1.35);
    bank.position.y = 0.02;
    pondGroup.add(bank);
    // Recessed pebble bed under translucent water gives convincing pond depth
    const pondBed = new THREE.Mesh(
      new THREE.CylinderGeometry(4.55, 4.55, 0.12, 24),
      new THREE.MeshStandardMaterial({
        color: 0x1e5c72,
        map: this.textures.gravel.map,
        normalMap: this.textures.gravel.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughness: 0.78,
        metalness: 0.04,
      })
    );
    pondBed.scale.set(1.0, 1, 1.32);
    pondBed.position.y = 0.022;
    pondGroup.add(pondBed);

    // Submerged river pebbles visible through the translucent water
    const subPebbleMat1 = new THREE.MeshStandardMaterial({ color: 0x5c7c89, roughness: 0.85, flatShading: true });
    const subPebbleMat2 = new THREE.MeshStandardMaterial({ color: 0x7b8f8c, roughness: 0.82, flatShading: true });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (i % 3) * 0.25;
      const rr = 1.4 + ((i * 7) % 10) * 0.26;
      const peb = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.18 + (i % 4) * 0.055, 0),
        i % 2 === 0 ? subPebbleMat1 : subPebbleMat2
      );
      peb.scale.set(1.25, 0.36, 0.92);
      peb.position.set(Math.cos(a) * rr, 0.072, Math.sin(a) * rr * 1.24);
      peb.rotation.y = i * 1.2;
      pondGroup.add(peb);
    }

    this.waterMesh = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 0.16, 24), this.mats.water);
    this.waterMesh.scale.set(1.0, 1, 1.32);
    this.waterMesh.position.y = 0.045;
    pondGroup.add(this.waterMesh);

    // Natural varied-size stone edging around pond rim (leave dock entry on east edge clear)
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const ex = Math.cos(a) * 4.95;
      const ez = Math.sin(a) * 6.55;
      // Leave clear gap around dock approach (east side, ex > 3.6 && |ez| < 1.8)
      if (ex > 3.5 && Math.abs(ez) < 1.9) continue;
      const r = 0.38 + (i % 4) * 0.14;
      const rock = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 0),
        i % 3 === 0 ? this.mats.stoneDark : this.mats.stone
      );
      rock.scale.set(1.2 + (i % 2) * 0.28, 0.56 + (i % 3) * 0.16, 1.0);
      rock.position.set(ex + (i % 2 === 0 ? 0.15 : -0.1), 0.12, ez);
      rock.rotation.set((i % 3) * 0.15, i * 0.9, (i % 2) * 0.1);
      rock.castShadow = true;
      rock.receiveShadow = true;
      pondGroup.add(rock);
    }

    // Shoreline reeds, cattails & grass tufts clustering at bank spots
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x4d8b31, roughness: 0.78 });
    const grassTuftMat = new THREE.MeshStandardMaterial({ color: 0x6ea645, roughness: 0.82 });
    const cattailMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
    const bankClusters: Array<[number, number, boolean]> = [
      [-4.2, -3.4, true],
      [-4.6, 2.2, true],
      [-1.4, -5.8, true],
      [2.6, -5.2, false],
      [1.8, 5.9, true],
      [-2.2, 5.6, false],
    ];
    bankClusters.forEach(([cx, cz, hasCattails], ci) => {
      for (let b = 0; b < 5; b++) {
        const ang = (b / 5) * Math.PI * 2 + ci * 0.7;
        const h = b % 2 === 0 ? 0.95 : 0.62;
        const blade = new THREE.Mesh(
          new THREE.ConeGeometry(0.045, h, 4),
          b % 2 === 0 ? reedMat : grassTuftMat
        );
        blade.position.set(cx + Math.cos(ang) * 0.26, h / 2 + 0.04, cz + Math.sin(ang) * 0.26);
        blade.rotation.z = Math.cos(ang) * -0.18;
        blade.rotation.x = Math.sin(ang) * 0.18;
        pondGroup.add(blade);
        if (hasCattails && b === 0) {
          const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.18, 4, 5), cattailMat);
          head.position.set(cx + Math.cos(ang) * 0.28, h + 0.02, cz + Math.sin(ang) * 0.28);
          pondGroup.add(head);
        }
      }
    });

    // Floating notched lily pads & pink/cream lotus flowers
    const padDarkMat = new THREE.MeshStandardMaterial({ color: 0x3f8a36, roughness: 0.7 });
    const padLightMat = new THREE.MeshStandardMaterial({ color: 0x5ca844, roughness: 0.68 });
    const lotusPinkMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, roughness: 0.48 });
    const lotusCreamMat = new THREE.MeshStandardMaterial({ color: 0xfff7ed, roughness: 0.5 });
    const lilySpots: Array<[number, number, number, number, boolean, boolean]> = [
      [-2.1, -2.5, 0.44, 0.4, true, true],
      [-2.7, -1.7, 0.34, 1.8, false, false],
      [-1.4, 3.2, 0.46, 2.5, true, false],
      [-2.1, 3.9, 0.32, 0.9, false, false],
      [0.4, -3.6, 0.38, 1.1, false, false],
      [1.3, 3.6, 0.36, 3.2, true, true],
    ];
    lilySpots.forEach(([lx, lz, r, rot, hasLotus, isCream], idx) => {
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.03, 10, 1, false, 0.22, Math.PI * 1.84),
        idx % 2 === 0 ? padDarkMat : padLightMat
      );
      pad.position.set(lx, 0.132, lz);
      pad.rotation.y = rot;
      pondGroup.add(pad);
      if (hasLotus) {
        const lMat = isCream ? lotusCreamMat : lotusPinkMat;
        for (let p = 0; p < 6; p++) {
          const pa = (p / 6) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.15, 4), lMat);
          petal.position.set(lx + Math.cos(pa) * 0.075, 0.185, lz + Math.sin(pa) * 0.075);
          petal.rotation.z = Math.cos(pa) * -0.7;
          petal.rotation.x = Math.sin(pa) * 0.7;
          pondGroup.add(petal);
        }
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.048, 6, 5),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 })
        );
        core.position.set(lx, 0.18, lz);
        pondGroup.add(core);
      }
    });

    // Swimming koi fish in the pond (refined with dorsal, pectoral & forked tail fins)
    [0xff8552, 0xffd166, 0xffffff].forEach((col, i) => {
      const fish = buildPondFish(col);
      fish.position.y = 0.09;
      pondGroup.add(fish);
      this.pondFish.push({ mesh: fish, phase: i * 2.1, radius: 1.8 + i * 0.8 });
    });

    // Translucent animated water ripple rings glistening on the pond surface
    const rippleCoords: Array<[number, number]> = [
      [-0.9, -1.4],
      [1.1, 0.6],
      [0.1, 2.1],
      [-2.1, -2.5],
      [1.5, -2.2],
    ];
    rippleCoords.forEach(([rx, rz], i) => {
      const ringGeo = new THREE.RingGeometry(0.42, 0.54, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xe6f9ff,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(rx, 0.135, rz);
      pondGroup.add(ring);
      this.pondRipples.push({ mesh: ring, phase: i * 0.85 });
    });
    this.scene.add(pondGroup);

    // Subtle meandering brook flowing south-west out of the pond directly underneath the 3D arched road bridge
    // Water surface sits cleanly at y = +0.02 (above meadow -0.04, safely below road 0.06 & bridge arch peak 0.62).
    const streamLen = 62;
    const streamShift = (streamLen - 28) / 2;
    const streamCenterX = STREAM_CENTER_X + streamShift * Math.sin(STREAM_ROT_Y);
    const streamCenterZ = STREAM_CENTER_Z + streamShift * Math.cos(STREAM_ROT_Y);
    const stream = new THREE.Mesh(new THREE.BoxGeometry(STREAM_WIDTH, 0.1, streamLen), this.mats.water);
    stream.position.set(streamCenterX, -0.03, streamCenterZ);
    stream.rotation.y = STREAM_ROT_Y;
    this.scene.add(stream);

    // 3D Expressive NPC Visitor walking along the front entrance
    this.npcMesh = buildNpcVisitor(this.mats);
    this.npcMesh.position.set(-1.3, 0, roadZ - 1.15);
    this.npcMesh.rotation.y = 0.28;
    this.npcMesh.userData.special = 'npc_visitor';
    this.npcMesh.visible = !!this.state.npcVisitor;
    if (this.state.npcVisitor) {
      this.npcAiState = 'asking';
      this.npcWalkX = -1.3;
      this.npcTargetX = -1.3;
      this.applyNpcPersonaColors();
    } else {
      this.npcAiState = 'hidden';
    }
    this.scene.add(this.npcMesh);

    // 3D Curved Scythe Mesh (sweeps over plot when harvesting!)
    this.scytheMesh = buildScytheMesh(this.mats);
    this.scytheMesh.visible = false;
    this.scene.add(this.scytheMesh);

    // Butterflies / bees fluttering over flower beds & meadow
    const bColors = [0xffd166, 0xf26a8d, 0x90e0ef, 0xffffff, 0xffb703];
    const bSpots = [
      [-4.2, 5.2],
      [0.8, 5.2],
      [-2.5, 0.2],
      [3.5, -1.8],
      [-1.0, 2.5],
    ];
    bSpots.forEach(([cx, cz], i) => {
      const bf = buildButterfly(bColors[i % bColors.length]);
      bf.position.set(cx, 1.3, cz);
      this.scene.add(bf);
      this.butterflies.push({ mesh: bf, cx, cz, phase: i * 1.4 });
    });

    // Sky birds gliding high overhead
    for (let i = 0; i < 4; i++) {
      const bird = buildSkyBird();
      bird.position.set(-20 + i * 14, 15 + (i % 2) * 2.5, -10 + i * 4);
      this.scene.add(bird);
      this.skyBirds.push({ mesh: bird, phase: i * 1.8, speed: 3.4 + (i % 2) * 0.9, alt: 14.5 + (i % 3) * 1.6 });
    }

    // Distant low rolling hills (>60% smaller than old mountains) pushed far beyond
    // the playable & across-the-road grid boundaries; zero hills on the south camera side.
    this.hillMat1 = new THREE.MeshStandardMaterial({
      color: 0x8ad158,
      map: this.textures.foliage.map,
      normalMap: this.textures.grass.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: this.textures.grass.roughnessMap,
      roughness: 1.0,
    });
    this.hillMat2 = new THREE.MeshStandardMaterial({
      color: 0x67b048,
      map: this.textures.foliage.map,
      normalMap: this.textures.grass.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughnessMap: this.textures.grass.roughnessMap,
      roughness: 1.0,
    });
    const hillDefs = [
      [-56, -58, 19, 2.4, this.hillMat1],
      [-14, -68, 22, 2.7, this.hillMat2],
      [34, -64, 20, 2.3, this.hillMat1],
      [92, -48, 18, 2.0, this.hillMat2],
      [98, -10, 17, 1.8, this.hillMat1],
      [-66, -22, 18, 2.0, this.hillMat2],
      [-68, 14, 16, 1.6, this.hillMat1],
    ] as const;
    hillDefs.forEach(([x, z, r, h, mat]) => {
      const hill = new THREE.Mesh(
        new THREE.SphereGeometry(r, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        mat
      );
      hill.scale.set(1.25, h / r, 1.05);
      hill.position.set(x, -0.35, z);
      hill.receiveShadow = true;
      this.scene.add(hill);
    });

    // Scenic low-poly forest perimeter (varied pines, rounded oaks, bushes & small rocks)
    // kept at moderate height so the camera always keeps a clear unobstructed view of
    // the entire farm and all across-the-road expansion zones.
    const forestRand = (() => {
      let seed = 42071;
      return () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
    })();
    const eastMaxX = FARM_ORIGIN_X + GRID_W * TILE_SIZE;
    const southMaxZ = FARM_ORIGIN_Z + GRID_H * TILE_SIZE;
    const isClearForestSpot = (x: number, z: number): boolean => {
      // Keep generous clearance around both symmetrical 32×20 farm plateaus & road corridor
      if (x > -17.2 && x < eastMaxX + 2.8 && z > -16.8 && z < southMaxZ + 2.8) return false;
      // Dirt road & bridge corridor extending left & right
      if (Math.abs(z - roadZ) < 3.6) return false;
      // Mine entrance & approach
      if (Math.hypot(x - -18.5, z - -15.0) < 5.6) return false;
      // West koi pond & fishing dock
      if (((x - -22.5) / 7.2) ** 2 + ((z - -2.5) / 8.8) ** 2 < 1) return false;
      // Extended brook/stream corridor on west side
      const sdx = x - streamCenterX;
      const sdz = z - streamCenterZ;
      const ca = Math.cos(STREAM_ROT_Y);
      const sa = Math.sin(STREAM_ROT_Y);
      const lx = sdx * ca - sdz * sa;
      const lz = sdx * sa + sdz * ca;
      if (Math.abs(lx) < 3.8 && Math.abs(lz) < streamLen / 2 + 2.0) return false;
      // Town Station platform & railway (moved east of x=31)
      if (Math.hypot(x - 35.4, z - (roadZ - 4.0)) < 5.9) return false;
      return true;
    };

    const placedTrees: Array<{ x: number; z: number; r: number }> = [];
    const canPlaceTree = (x: number, z: number, minGap: number): boolean => {
      if (!isClearForestSpot(x, z)) return false;
      for (const pt of placedTrees) {
        if (Math.hypot(x - pt.x, z - pt.z) < pt.r + minGap) return false;
      }
      return true;
    };
    const addForestTree = (x: number, z: number, type: 'oak' | 'pine', scale: number) => {
      const t = type === 'oak' ? buildOakTree(this.mats, scale) : buildPineTree(this.mats, scale);
      t.position.set(x, 0, z);
      t.rotation.y = forestRand() * Math.PI * 2;
      this.scene.add(t);
      this.ambientTrees.push(t);
      placedTrees.push({ x, z, r: 1.55 * scale });
    };

    // Curated inner frame trees hugging the outer edges (low-to-moderate scale)
    const innerGrove: Array<[number, number, 'oak' | 'pine', number]> = [
      // North edge behind barn/silo/orchard
      [-21, -21, 'pine', 0.96],
      [-15, -20.5, 'oak', 0.92],
      [-9.5, -19.5, 'pine', 0.9],
      [-3.5, -20.8, 'oak', 1.02],
      [2.5, -20.2, 'pine', 0.95],
      [8.5, -20.6, 'oak', 0.94],
      [14.5, -19.8, 'pine', 1.0],
      [20.5, -18.8, 'oak', 0.92],
      [26.5, -16.5, 'pine', 0.96],
      [32.0, -14.2, 'oak', 0.94],
      // East woodland edge pushed past extended rightward zones (x > 33)
      [34.5, -8.5, 'pine', 0.98],
      [35.2, -1.5, 'oak', 0.95],
      [34.8, 5.5, 'pine', 0.92],
      [35.4, 21.8, 'oak', 0.88],
      [35.2, 28.5, 'pine', 0.9],
      // West woodland edge (framing pond & stream)
      [-26.5, -17.5, 'pine', 1.0],
      [-31.2, -9.0, 'oak', 0.96],
      [-31.5, -0.5, 'pine', 0.94],
      [-32.5, 8.5, 'oak', 0.92],
      [-20.8, 22.5, 'oak', 0.86],
      [-21.5, 29.0, 'pine', 0.88],
      // South across-the-road edge — sparse & shorter so camera view stays completely open
      [-14.5, southMaxZ + 5.2, 'oak', 0.78],
      [31.8, southMaxZ + 5.0, 'pine', 0.82],
    ];
    innerGrove.forEach(([x, z, type, s]) => {
      if (canPlaceTree(x, z, 1.35)) addForestTree(x, z, type, s);
    });

    // Procedural outer forest belt replacing the oversized north/east/west mountains
    const tryBand = (
      count: number,
      xMin: number,
      xMax: number,
      zMin: number,
      zMax: number,
      scaleMin: number,
      scaleMax: number,
      pineBias: number
    ) => {
      for (let i = 0; i < count; i++) {
        for (let attempt = 0; attempt < 10; attempt++) {
          const x = xMin + forestRand() * (xMax - xMin);
          const z = zMin + forestRand() * (zMax - zMin);
          const s = scaleMin + forestRand() * (scaleMax - scaleMin);
          if (canPlaceTree(x, z, 1.95 * s)) {
            const type = forestRand() < pineBias ? 'pine' : 'oak';
            addForestTree(x, z, type, s);
            break;
          }
        }
      }
    };
    // North forest backdrop (spanning across the extended farm width)
    tryBand(34, -42, 54, -38, -20, 0.8, 1.12, 0.58);
    // East forest meadow border pushed past x = 36 and Town Station
    tryBand(22, 37, 60, -24, southMaxZ + 2, 0.78, 1.06, 0.48);
    // West forest border behind pond & mine
    tryBand(16, -45, -24, -28, southMaxZ + 2, 0.78, 1.08, 0.55);
    // Distant open south corners (leaving central sightline wide open for across-the-road zones)
    tryBand(6, -34, -17, southMaxZ + 4.5, southMaxZ + 11.5, 0.7, 0.9, 0.45);
    tryBand(8, 34, 52, southMaxZ + 4.5, southMaxZ + 11.5, 0.7, 0.9, 0.45);

    // Forest understory bushes & small mossy rocks hugging groves and south perimeter
    const addBushOrRock = (x: number, z: number, kind: 'bush' | 'rock', scale: number) => {
      const prop = kind === 'bush' ? buildBush(this.mats, scale) : buildRock(this.mats, scale);
      prop.position.set(x, 0, z);
      prop.rotation.y = forestRand() * Math.PI * 2;
      this.scene.add(prop);
    };
    for (let i = 0; i < placedTrees.length; i++) {
      const pt = placedTrees[i];
      if (forestRand() < 0.42) {
        const ang = forestRand() * Math.PI * 2;
        const dist = 1.15 + forestRand() * 1.45;
        const bx = pt.x + Math.cos(ang) * dist;
        const bz = pt.z + Math.sin(ang) * dist;
        if (isClearForestSpot(bx, bz)) {
          addBushOrRock(bx, bz, 'bush', 0.8 + forestRand() * 0.45);
        }
      }
      if (forestRand() < 0.24) {
        const ang = forestRand() * Math.PI * 2;
        const dist = 1.2 + forestRand() * 1.6;
        const rx = pt.x + Math.cos(ang) * dist;
        const rz = pt.z + Math.sin(ang) * dist;
        if (isClearForestSpot(rx, rz)) {
          addBushOrRock(rx, rz, 'rock', 0.68 + forestRand() * 0.48);
        }
      }
    }
    // Low accent bushes & small rocks framing the open south across-the-road edge (zero height occlusion)
    const southEdgeProps: Array<[number, number, 'bush' | 'rock', number]> = [
      [-11.5, southMaxZ + 3.6, 'bush', 0.95],
      [-5.2, southMaxZ + 3.9, 'rock', 0.72],
      [0.4, southMaxZ + 4.1, 'bush', 0.82],
      [6.2, southMaxZ + 3.8, 'rock', 0.68],
      [11.4, southMaxZ + 3.6, 'bush', 0.92],
      [18.2, southMaxZ + 3.8, 'rock', 0.74],
      [24.5, southMaxZ + 3.6, 'bush', 0.9],
      [29.8, southMaxZ + 3.9, 'rock', 0.7],
    ];
    southEdgeProps.forEach(([x, z, kind, s]) => addBushOrRock(x, z, kind, s));

    // Lush 3D wind-swaying meadow ecosystem (grass tufts, clover, wildflowers, lavender,
    // woodland ferns, pond cattails, forest mushrooms, pebbles, mossy boulders & dynamic empty-tile tufts)
    this.meadowScatter = createMeadowScatter({
      gridW: GRID_W,
      gridH: GRID_H_MAIN,
      tileSize: TILE_SIZE,
      originX: FARM_ORIGIN_X,
      originZ: FARM_ORIGIN_Z,
      roadZ,
      southFarmMaxZ: FARM_ORIGIN_Z + GRID_H * TILE_SIZE,
      drivewayX: archCenter.wx,
      drivewayZMin: roadZ - 7.4,
      pondCenter: { x: -22.5, z: -2.5, rx: 5.5, rz: 7.4 },
      streamCenter: { x: streamCenterX, z: streamCenterZ, width: STREAM_WIDTH + 0.25, length: streamLen, rotY: STREAM_ROT_Y },
      avoidSpots: [
        { x: -4.6, z: roadZ - 1.9, r: 2.1 }, // roadside stand
        { x: 2.8, z: roadZ - 1.85, r: 1.8 }, // order board
        { x: 5.2, z: roadZ - 0.15, r: 2.0 }, // pickup truck
        { x: 35.4, z: roadZ - 3.35, r: 4.5 }, // town station platform & tracks
        { x: BRIDGE_CENTER_X, z: roadZ, r: BRIDGE_SPAN_LEN / 2 + 1.0 }, // 3D arched bridge & stone abutments
      ],
      quality: this.graphics.quality,
    });
    this.scene.add(this.meadowScatter.group);
    this.refreshMeadowOccupancy();

    // Physically-based Rayleigh/Mie atmospheric Sky Dome with volumetric-look FBM clouds,
    // Belt of Venus twilight arch, solar corona, and Milky Way night stars.
    this.skyDomeMat = createPhysicalSkyDomeMaterial();
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(162, 32, 24), this.skyDomeMat);
    this.skyDome.visible = this.graphics.atmosphereEnabled;
    this.scene.add(this.skyDome);

    // Sun disc + soft atmospheric corona halo
    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(2.8, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xffefc0 })
    );
    this.sunHaloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.sunHalo,
        color: 0xffe094,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.sunHaloSprite.scale.set(22, 22, 1);
    this.sunHaloSprite.visible = this.graphics.atmosphereEnabled;
    this.sunDisc.add(this.sunHaloSprite);
    this.scene.add(this.sunDisc);

    // Procedural cratered Moon disc + cool silver atmospheric moon halo
    this.moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(2.5, 20, 16),
      new THREE.MeshBasicMaterial({
        map: this.textures.moonMap,
        color: 0xe6f0ff,
        fog: false,
      })
    );
    this.moonHaloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.moonHalo,
        color: 0xaed0ff,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.moonHaloSprite.scale.set(17, 17, 1);
    this.moonHaloSprite.visible = this.graphics.atmosphereEnabled;
    this.moonDisc.add(this.moonHaloSprite);
    this.moonDisc.visible = false;
    this.scene.add(this.moonDisc);

    this.cloudMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.94,
      metalness: 0,
      sheen: 0.65,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color(0xfff1d6),
      transparent: true,
      opacity: 0.86,
      envMapIntensity: 0.55,
    });
    for (let i = 0; i < 8; i++) {
      const c = new THREE.Group();
      const puffs = 3 + (i % 2);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1.4 + (p % 2) * 0.55, 1),
          this.cloudMat
        );
        m.position.set((p - puffs / 2) * 1.45, Math.sin(p) * 0.35, (p % 2) * 0.4);
        m.scale.y = 0.62;
        c.add(m);
      }
      c.position.set(-36 + i * 11, 19 + (i % 3) * 3.5, -24 + (i % 4) * 12);
      this.scene.add(c);
      this.clouds.push(c);
    }

    // Stars for night cycle
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.42 + 0.08;
      const rad = 75;
      starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = rad * Math.cos(phi) + 8;
      starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfff8dc, size: 0.75, transparent: true, opacity: 0 })
    );
    this.scene.add(this.stars);
  }

  private buildGridAndGhost() {
    const linePts: number[] = [];
    // Draw two exact symmetrical 32×20 buildable grids parallel to the north and south road edges
    const gridRects: Array<[number, number, number, number]> = [
      [0, GRID_W, 0, ROAD_Z_MIN], // Full Main Farm (32×20)
      [0, GRID_W, ROAD_Z_MAX + 1, GRID_H], // Full Across-the-Road side (32×20)
    ];
    for (const [xStart, xEnd, zStart, zEnd] of gridRects) {
      const worldX0 = FARM_ORIGIN_X + xStart * TILE_SIZE;
      const worldX1 = FARM_ORIGIN_X + xEnd * TILE_SIZE;
      const worldZ0 = FARM_ORIGIN_Z + zStart * TILE_SIZE;
      const worldZ1 = FARM_ORIGIN_Z + zEnd * TILE_SIZE;
      for (let i = xStart; i <= xEnd; i++) {
        const x = FARM_ORIGIN_X + i * TILE_SIZE;
        linePts.push(x, 0.045, worldZ0, x, 0.045, worldZ1);
      }
      for (let j = zStart; j <= zEnd; j++) {
        const z = FARM_ORIGIN_Z + j * TILE_SIZE;
        linePts.push(worldX0, 0.045, z, worldX1, 0.045, z);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
    const lines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.48 })
    );
    this.gridHelperGroup.add(lines);
    this.gridHelperGroup.visible = this.state.settings.showGrid;

    // Ghost bounding box for placement/edit mode
    const boxGeo = new THREE.BoxGeometry(1, 0.65, 1);
    const boxMat = new THREE.MeshBasicMaterial({
      color: 0x39d353,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.ghostBox = new THREE.Mesh(boxGeo, boxMat);
    this.ghostWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(boxGeo),
      new THREE.LineBasicMaterial({ color: 0xffffff })
    );
    this.ghostGroup.add(this.ghostBox);
    this.ghostGroup.add(this.ghostWire);
    this.ghostGroup.visible = false;

    // Selection highlight ring for Edit Mode
    const selGeo = new THREE.BoxGeometry(1, 0.22, 1);
    const selFill = new THREE.Mesh(
      selGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    const selWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({ color: 0xfef08a })
    );
    selWire.name = 'selWire';
    selFill.name = 'selFill';
    this.editHighlightGroup.add(selFill);
    this.editHighlightGroup.add(selWire);
    this.editHighlightGroup.visible = false;

    this.rebuildEditGridOverlay();
  }

  private rebuildEditGridOverlay() {
    while (this.editGridOverlayGroup.children.length > 0) {
      const child = this.editGridOverlayGroup.children.pop()!;
      child.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.LineSegments).isLineSegments) {
          (obj as THREE.Mesh).geometry?.dispose();
          const m = (obj as THREE.Mesh).material;
          if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
          else m?.dispose();
        }
      });
    }

    const fillMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const borderMat = new THREE.LineBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.78,
    });
    const gridPts: number[] = [];

    for (const zDef of ZONES) {
      if (!this.state.unlockedZones.includes(zDef.id)) continue;
      const wTiles = zDef.maxX - zDef.minX + 1;
      const dTiles = zDef.maxZ - zDef.minZ + 1;
      const w = wTiles * TILE_SIZE;
      const d = dTiles * TILE_SIZE;
      const center = gridToWorldCenter(zDef.minX, zDef.minZ, wTiles, dTiles);

      const fill = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.04, d - 0.04), fillMat);
      fill.rotation.x = -Math.PI / 2;
      fill.position.set(center.wx, 0.036, center.wz);
      this.editGridOverlayGroup.add(fill);

      const x0 = center.wx - w / 2;
      const x1 = center.wx + w / 2;
      const z0 = center.wz - d / 2;
      const z1 = center.wz + d / 2;
      for (let i = 0; i <= wTiles; i++) {
        const x = x0 + i * TILE_SIZE;
        gridPts.push(x, 0.052, z0, x, 0.052, z1);
      }
      for (let j = 0; j <= dTiles; j++) {
        const z = z0 + j * TILE_SIZE;
        gridPts.push(x0, 0.052, z, x1, 0.052, z);
      }
    }

    if (gridPts.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3));
      this.editGridOverlayGroup.add(new THREE.LineSegments(geo, borderMat));
    }
    this.editGridOverlayGroup.visible = this.editModeActive;
  }

  private updateEditSelectionHighlight() {
    if (!this.editModeActive || !this.selectedItemId) {
      this.editHighlightGroup.visible = false;
      return;
    }
    const item = this.state.items.find((i) => i.id === this.selectedItemId);
    if (!item) {
      this.editHighlightGroup.visible = false;
      return;
    }
    const fp = getFootprint(item.kind, item.rotation);
    const center = gridToWorldCenter(item.x, item.z, fp.w, fp.d);
    const sx = fp.w * TILE_SIZE + 0.08;
    const sz = fp.d * TILE_SIZE + 0.08;
    const selFill = this.editHighlightGroup.getObjectByName('selFill') as THREE.Mesh | undefined;
    const selWire = this.editHighlightGroup.getObjectByName('selWire') as THREE.LineSegments | undefined;
    if (selFill) {
      selFill.position.set(center.wx, 0.11, center.wz);
      selFill.scale.set(sx, 1, sz);
    }
    if (selWire) {
      selWire.position.set(center.wx, 0.52, center.wz);
      selWire.scale.set(sx, 1.0, sz);
    }
    this.editHighlightGroup.visible = true;
  }

  private buildParticles() {
    const count = 96;
    const geo = new THREE.DodecahedronGeometry(0.11, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, count);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < count; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        age: 0,
        life: 0.6,
        size: 1,
        color: new THREE.Color(0xffffff),
        gravity: 9.8,
      });
      _scale.setScalar(0);
      _mat4.compose(_vec3.set(0, -50, 0), _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.set(0xffffff));
    }
    this.scene.add(this.particleMesh);

    // Pooled smoke sprites for Bakery / Feed Mill / Dairy chimneys
    for (let i = 0; i < 22; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.textures.smokePuff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      sp.visible = false;
      this.scene.add(sp);
      this.smokePool.push({
        active: false,
        sprite: sp,
        vel: new THREE.Vector3(),
        age: 0,
        life: 2.2,
      });
    }
  }

  private createExpansionSign(
    zoneId: ZoneId,
    label: string,
    eligible: boolean,
    requiresPermit: boolean,
    hasHiddenDecor: boolean,
    unlockLevel: number
  ): THREE.Group {
    const sign = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.85 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), postMat);
    post.position.y = 0.675;
    post.userData.lockedZone = zoneId;
    post.userData.isExpansionSign = true;
    sign.add(post);

    const frameMat = new THREE.MeshStandardMaterial({
      color: requiresPermit ? 0xb45309 : eligible ? 0x5c391b : 0x4b5563,
      roughness: 0.72,
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.04, 0.14), frameMat);
    board.position.set(0, 1.48, 0);
    board.userData.lockedZone = zoneId;
    board.userData.isExpansionSign = true;
    sign.add(board);

    // Canvas face showing zone name, status, and icon
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 154;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = eligible ? (requiresPermit ? '#fef3c7' : '#fff8ea') : '#e5e7eb';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = eligible ? (requiresPermit ? '#d97706' : '#8b5a2b') : '#6b7280';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

      ctx.fillStyle = eligible ? (requiresPermit ? '#92400e' : '#3d2614') : '#374151';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(eligible ? (requiresPermit ? '★ PERMIT ZONE' : 'ขยายพื้นที่') : '🔒 LOCKED', 128, 44);

      ctx.font = 'bold 22px sans-serif';
      ctx.fillStyle = eligible ? '#5c391b' : '#4b5563';
      const shortLabel = label.length > 16 ? label.slice(0, 15) + '…' : label;
      ctx.fillText(shortLabel, 128, 86);

      ctx.font = 'bold 20px sans-serif';
      ctx.fillStyle = eligible ? '#2d7a32' : '#991b1b';
      ctx.fillText(
        hasHiddenDecor ? `LV.${unlockLevel} · ★ ของพิเศษ` : `LV.${unlockLevel}`,
        128,
        122
      );
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const faceMat = new THREE.MeshBasicMaterial({ map: tex });
    const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.9), faceMat);
    faceFront.position.set(0, 1.48, 0.08);
    faceFront.userData.lockedZone = zoneId;
    faceFront.userData.isExpansionSign = true;
    sign.add(faceFront);

    const faceBack = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.9), faceMat);
    faceBack.position.set(0, 1.48, -0.08);
    faceBack.rotation.y = Math.PI;
    faceBack.userData.lockedZone = zoneId;
    faceBack.userData.isExpansionSign = true;
    sign.add(faceBack);

    sign.traverse((o) => {
      o.userData.lockedZone = zoneId;
      o.userData.isExpansionSign = true;
    });
    return sign;
  }

  private rebuildZoneOverlays() {
    while (this.zoneOverlayGroup.children.length > 0) {
      const c = this.zoneOverlayGroup.children.pop()!;
      c.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          const m = mesh.material;
          if (!Array.isArray(m) && (m as THREE.MeshBasicMaterial).map) {
            (m as THREE.MeshBasicMaterial).map?.dispose();
            m.dispose();
          }
        }
      });
    }

    const tintEligibleMat = new THREE.MeshBasicMaterial({
      color: 0x3b5924,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const tintLockedMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const stakeMat = new THREE.MeshStandardMaterial({ color: 0xb08968, roughness: 0.85 });
    const tapeYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
    const tapeRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 });
    const tapeGoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.3 });

    for (const zDef of ZONES) {
      if (this.state.unlockedZones.includes(zDef.id)) continue;
      const elig = checkZoneUnlockEligibility(this.state, zDef.id);
      const w = (zDef.maxX - zDef.minX + 1) * TILE_SIZE;
      const d = (zDef.maxZ - zDef.minZ + 1) * TILE_SIZE;
      const center = gridToWorldCenter(zDef.minX, zDef.minZ, zDef.maxX - zDef.minX + 1, zDef.maxZ - zDef.minZ + 1);

      const overlay = new THREE.Mesh(
        new THREE.PlaneGeometry(w - 0.12, d - 0.12),
        elig.eligible ? tintEligibleMat : tintLockedMat
      );
      overlay.rotation.x = -Math.PI / 2;
      overlay.position.set(center.wx, 0.032, center.wz);
      overlay.userData.lockedZone = zDef.id;
      this.zoneOverlayGroup.add(overlay);

      // Wooden boundary stakes + caution tape strips along perimeter
      const corners: Array<[number, number]> = [
        [center.wx - w / 2 + 0.35, center.wz - d / 2 + 0.35],
        [center.wx + w / 2 - 0.35, center.wz - d / 2 + 0.35],
        [center.wx + w / 2 - 0.35, center.wz + d / 2 - 0.35],
        [center.wx - w / 2 + 0.35, center.wz + d / 2 - 0.35],
      ];
      corners.forEach(([cx, cz]) => {
        const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.82, 6), stakeMat);
        stake.position.set(cx, 0.41, cz);
        stake.userData.lockedZone = zDef.id;
        this.zoneOverlayGroup.add(stake);
      });

      for (let i = 0; i < 4; i++) {
        const [ax, az] = corners[i];
        const [bx, bz] = corners[(i + 1) % 4];
        const len = Math.hypot(bx - ax, bz - az);
        const segCount = Math.max(2, Math.floor(len / 0.9));
        for (let s = 0; s < segCount; s++) {
          const t0 = s / segCount;
          const t1 = (s + 1) / segCount;
          const mx = ax + (bx - ax) * ((t0 + t1) / 2);
          const mz = az + (bz - az) * ((t0 + t1) / 2);
          const stripLen = len / segCount;
          const tape = new THREE.Mesh(
            new THREE.BoxGeometry(stripLen * 0.98, 0.08, 0.04),
            zDef.requiresPermit ? (s % 2 === 0 ? tapeGoldMat : tapeRedMat) : s % 2 === 0 ? tapeYellowMat : tapeRedMat
          );
          tape.position.set(mx, 0.62, mz);
          tape.rotation.y = -Math.atan2(bz - az, bx - ax);
          tape.userData.lockedZone = zDef.id;
          this.zoneOverlayGroup.add(tape);
        }
      }

      // Clickable 3D wooden Expansion Sign at the center of each locked zone
      const sign = this.createExpansionSign(
        zDef.id,
        zDef.name,
        elig.eligible,
        Boolean(zDef.requiresPermit),
        Boolean(zDef.hiddenDecor),
        zDef.unlockLevel
      );
      sign.position.set(center.wx, 0, center.wz + (zDef.hiddenDecor ? 1.35 : 0));
      this.zoneOverlayGroup.add(sign);

      // Hidden Special Decoration preview (locked until the zone is purchased!)
      let decorCenter: { wx: number; wz: number } | null = null;
      if (zDef.hiddenDecor) {
        const fp = getFootprint(zDef.hiddenDecor.kind, zDef.hiddenDecor.rotation || 0);
        decorCenter = gridToWorldCenter(
          zDef.minX + zDef.hiddenDecor.relX,
          zDef.minZ + zDef.hiddenDecor.relZ,
          fp.w,
          fp.d
        );
        const pedestal = new THREE.Mesh(
          new THREE.RingGeometry(0.95, 1.25, 20),
          new THREE.MeshBasicMaterial({
            color: 0xfde047,
            transparent: true,
            opacity: 0.72,
            side: THREE.DoubleSide,
          })
        );
        pedestal.rotation.x = -Math.PI / 2;
        pedestal.position.set(decorCenter.wx, 0.055, decorCenter.wz);
        pedestal.userData.lockedZone = zDef.id;
        this.zoneOverlayGroup.add(pedestal);

        const hiddenMesh = buildPlaceableModel(zDef.hiddenDecor.kind, this.mats);
        hiddenMesh.position.set(decorCenter.wx, 0, decorCenter.wz);
        hiddenMesh.rotation.y = (zDef.hiddenDecor.rotation || 0) * (Math.PI / 2);
        hiddenMesh.traverse((o) => {
          o.userData.lockedZone = zDef.id;
        });
        this.zoneOverlayGroup.add(hiddenMesh);
      }

      // Scattered decorative locked obstacles (trees/bushes/boulders) avoiding sign & hidden decor
      const cols = zDef.maxX - zDef.minX + 1;
      const rows = zDef.maxZ - zDef.minZ + 1;
      const propCount = Math.min(12, Math.max(2, Math.floor((cols * rows) / 16)));
      for (let p = 0; p < propCount; p++) {
        const px = center.wx + ((((p * 37) % 100) / 100) - 0.5) * (w - 1.6);
        const pz = center.wz + ((((p * 61 + 19) % 100) / 100) - 0.5) * (d - 1.6);
        if (Math.hypot(px - sign.position.x, pz - sign.position.z) < 1.7) continue;
        if (decorCenter && Math.hypot(px - decorCenter.wx, pz - decorCenter.wz) < 2.2) continue;
        const kind = p % 3 === 0 ? 'tree_oak' : p % 3 === 1 ? 'boulder' : 'dead_bush';
        const prop = buildPlaceableModel(kind, this.mats);
        prop.position.set(px, 0, pz);
        prop.scale.setScalar(0.84 + (p % 2) * 0.14);
        prop.userData.lockedZone = zDef.id;
        this.zoneOverlayGroup.add(prop);
      }
    }
  }

  private refreshMeadowOccupancy() {
    if (this.meadowScatter) {
      const rects = this.state.items.map((item) => {
        const fp = getFootprint(item.kind, item.rotation);
        return { x: item.x, z: item.z, w: fp.w, d: fp.d };
      });
      this.meadowScatter.updateFarmOccupancy(rects);
    }
    this.rebuildFpSolids();
  }

  private rebuildFpSolids() {
    const solids: SolidRect[] = [];
    const roadZ = FARM_ORIGIN_Z + GRID_H_MAIN * TILE_SIZE + TILE_SIZE;
    // Static roadside props
    solids.push({ minX: -6.1, maxX: -3.1, minZ: roadZ - 2.9, maxZ: roadZ - 0.9 }); // roadside stand
    solids.push({ minX: 1.9, maxX: 3.7, minZ: roadZ - 2.4, maxZ: roadZ - 1.3 }); // order board
    solids.push({ minX: 3.0, maxX: 7.4, minZ: roadZ - 1.3, maxZ: roadZ + 1.0 }); // parked pickup truck
    solids.push({ minX: 31.6, maxX: 39.2, minZ: roadZ - 5.35, maxZ: roadZ - 1.35 }); // town station & tracks

    const walkableKinds = new Set<PlaceableKind>([
      'plot',
      'path_stone',
      'flower_bed',
      'arch',
      'pet_dog',
      'pet_shiba',
      'pet_cat',
      'pet_persian',
    ]);

    for (const item of this.state.items) {
      if (walkableKinds.has(item.kind)) continue;
      const fp = getFootprint(item.kind, item.rotation);
      const { wx, wz } = gridToWorldCenter(item.x, item.z, fp.w, fp.d);
      const isFence = item.kind === 'fence' || item.kind === 'xmas_fence';
      const inset = isFence ? 0.42 : 0.14;
      const halfW = Math.max(0.18, (fp.w * TILE_SIZE) / 2 - inset);
      const halfD = Math.max(0.18, (fp.d * TILE_SIZE) / 2 - inset);
      solids.push({
        minX: wx - halfW,
        maxX: wx + halfW,
        minZ: wz - halfD,
        maxZ: wz + halfD,
      });
    }
    this.fpCollisionWorld.solids = solids;
  }

  private rebuildAllItemMeshes() {
    this.itemMeshes.forEach((mesh) => this.itemsGroup.remove(mesh));
    this.itemMeshes.clear();
    this.studioItemBuiltModels.forEach((b) => b.dispose());
    this.studioItemBuiltModels.clear();
    this.animalPhysicsMap.clear();
    this.petActorsMap.clear();

    for (const item of this.state.items) {
      this.createOrReplaceItemMesh(item);
    }
    this.refreshMeadowOccupancy();
  }

  private createOrReplaceItemMesh(item: PlacedItem) {
    const existing = this.itemMeshes.get(item.id);
    if (existing) {
      this.itemsGroup.remove(existing);
    }
    const existingStudio = this.studioItemBuiltModels.get(item.id);
    if (existingStudio) {
      existingStudio.dispose();
      this.studioItemBuiltModels.delete(item.id);
    }

    let mesh: THREE.Group;
    if (isStudioPlaceableKind(item.kind)) {
      const asset = getStudioAssetByKind(item.kind);
      if (asset) {
        const built = this.buildStudioAssetRenderGroup(asset);
        this.studioItemBuiltModels.set(item.id, built);
        mesh = built.group;
      } else {
        mesh = new THREE.Group();
        const fallback = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.9, 0.9),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7 })
        );
        fallback.position.y = 0.45;
        mesh.add(fallback);
      }
    } else {
      const conn = getFenceConnections(this.state.items, item);
      mesh = buildPlaceableModel(item.kind, this.mats, conn);
    }

    const fp = getFootprint(item.kind, item.rotation);
    const pos = gridToWorldCenter(item.x, item.z, fp.w, fp.d);
    mesh.position.set(pos.wx, 0, pos.wz);
    mesh.rotation.y = item.kind === 'fence' || item.kind === 'xmas_fence' ? 0 : (item.rotation * Math.PI) / 2;
    mesh.userData.itemId = item.id;
    this.itemsGroup.add(mesh);
    this.itemMeshes.set(item.id, mesh);

    if (item.kind === 'plot') {
      this.syncPlotVisual(item, mesh);
    }
  }

  private refreshFenceNeighbors(x: number, z: number) {
    for (const item of this.state.items) {
      if (item.kind !== 'fence' && item.kind !== 'xmas_fence') continue;
      if (Math.abs(item.x - x) <= 1 && Math.abs(item.z - z) <= 1) {
        this.createOrReplaceItemMesh(item);
      }
    }
  }

  private syncPlotVisual(item: PlacedItem, mesh: THREE.Group) {
    const holder = mesh.userData.cropHolder as THREE.Group | undefined;
    const readyGlow = mesh.userData.readyGlow as THREE.Sprite | undefined;
    if (!holder) return;

    const info = getCropStage(item.plot, this.state.simTime);
    const key = item.plot ? `${item.plot.cropId}_${info.stage}` : 'empty';
    if (mesh.userData.currentCropKey !== key) {
      mesh.userData.currentCropKey = key;
      while (holder.children.length > 0) holder.remove(holder.children[0]);
      if (item.plot && info.stage >= 1) {
        holder.add(buildCropMesh(item.plot.cropId, info.stage as 1 | 2 | 3, this.mats));
      }
    }
    const soilMesh = mesh.userData.soilMesh as THREE.Mesh | undefined;
    if (soilMesh) {
      const targetMat =
        item.plot?.fertilized
          ? this.mats.soilFertilized
          : item.plot && info.stage >= 1 && info.stage <= 2
            ? this.mats.soilWet
            : this.mats.soil;
      if (soilMesh.material !== targetMat) {
        soilMesh.material = targetMat;
      }
    }
    if (readyGlow) {
      const mat = readyGlow.material as THREE.SpriteMaterial;
      if (info.stage === 3) {
        mat.opacity = 0.42 + Math.sin(this.elapsedClock * 4 + item.x * 0.8 + item.z * 0.5) * 0.16;
      } else {
        mat.opacity = 0;
      }
    }
  }

  // ---------- PUBLIC API FOR REACT HUD ----------

  public setGameMode(mode: GameMode) {
    const prev = this.gameMode;
    this.gameMode = mode;
    if (mode === 'title' && this.cameraViewMode !== 'orbit') {
      this.setCameraViewMode('orbit');
    } else if (mode === 'paused') {
      this.clearFpInputs();
      this.setFpTarget(null);
      farmAudio.resetCombo();
    }
    if (mode === 'playing' && prev === 'title') {
      this.setCameraToFarmView(false);
    }
  }

  public getCameraViewMode(): CameraViewMode {
    return this.cameraViewMode;
  }

  public setCameraViewMode(mode: CameraViewMode) {
    if (this.cameraViewMode === mode) return;
    this.cameraViewMode = mode;
    this.fpController.clearInputs();
    this.fpLookPointerId = null;
    this.camPresetTarget = null;

    if (mode === 'first_person') {
      this.savedOrbitState = {
        pos: this.camera.position.clone(),
        target: this.controls.target.clone(),
      };
      this.controls.enabled = false;
      this.isDragAction = false;
      this.dragActionMode = null;
      this.lastDragPlotId = null;
      this.gridHelperGroup.visible = false;
      this.ghostGroup.visible = false;
      this.setSelectedItem(null);
      this.cb.onRadialPlot(null);
      this.cb.onBadgesUpdate([], [], null);
      this.rebuildFpSolids();
      this.fpController.resetToSpot('gate', this.fpCollisionWorld);
      this.camera.fov = 62;
      this.camera.updateProjectionMatrix();
      this.fpController.update(0.016, this.camera, this.fpCollisionWorld);
      this.updateFpInteractTarget();
    } else {
      this.setFpTarget(null);
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      const aspect = w / h;
      this.camera.fov = aspect < 1 ? Math.min(64, 36 / Math.sqrt(aspect)) : 36;
      this.camera.updateProjectionMatrix();
      this.controls.enabled = true;
      if (this.savedOrbitState) {
        this.camera.position.copy(this.savedOrbitState.pos);
        this.controls.target.copy(this.savedOrbitState.target);
        this.savedOrbitState = null;
      }
      this.controls.update();
      this.gridHelperGroup.visible =
        this.state.settings.showGrid ||
        this.toolState.tool === 'edit' ||
        this.toolState.tool === 'place';
    }
    this.cb.onCameraModeChange?.(mode);
  }

  public clearFpInputs() {
    this.fpController.clearInputs();
    this.fpLookPointerId = null;
  }

  public setFpStickInput(x: number, y: number) {
    this.fpController.setStickInput(x, y);
  }

  public triggerFpJump() {
    this.fpController.jump();
  }

  public setFpSprint(active: boolean) {
    this.fpController.setSprintToggle(active);
  }

  public setFpTurnInput(dir: number) {
    this.fpController.setTurnInput(dir);
  }

  public setFpInventoryOpen(open: boolean) {
    this.fpInventoryOpen = open;
    if (open) {
      this.clearFpInputs();
      this.setFpTarget(null);
    }
  }

  public getActiveFpItemId(): string | null {
    const { hotbar, activeSlot } = ensureAndSyncInventory(this.state);
    return hotbar[activeSlot]?.item_id || null;
  }

  public setFpActiveSlot(idx: number) {
    const nextIdx = Math.max(0, Math.min(HOTBAR_SIZE - 1, Math.floor(idx)));
    const { hotbar } = ensureAndSyncInventory(this.state);
    this.state.settings.fpActiveSlot = nextIdx;
    const activeItemId = hotbar[nextIdx]?.item_id;
    const meta = resolveItemMeta(activeItemId);
    if (meta?.source === 'seed') {
      this.toolState.selectedCrop = meta.subId as CropId;
    }
    this.updateFpInteractTarget();
    this.saveAndEmit();
  }

  public moveFpSlot(from: SlotRef, to: SlotRef) {
    const { hotbar, inventory } = ensureAndSyncInventory(this.state);
    const res = moveSlot(hotbar, inventory, from, to);
    if (!res.changed) return;
    this.state.settings.fpHotbar = res.hotbar;
    this.state.settings.fpInventory = res.inventory;
    farmAudio.playClick();
    this.updateFpInteractTarget();
    this.saveAndEmit();
  }

  public dropFpSlotItem(ref: SlotRef, qty = 1) {
    if (this.isVisitingFriend) return;
    const res = dropSlotItem(this.state, ref, qty);
    if (!res.ok || !res.itemId) {
      farmAudio.playError();
      this.cb.onToast('ไม่สามารถทิ้งเครื่องมือหลักหรือเมล็ดเริ่มต้นได้', 'warn');
      return;
    }
    const meta = resolveItemMeta(res.itemId);
    farmAudio.playClick();
    this.cb.onToast(`ทิ้ง ${meta?.name || 'ไอเทม'} ×${res.dropped}`, 'ok');
    this.updateFpInteractTarget();
    this.saveAndEmit();
  }

  public useFpInventorySlot(ref: SlotRef) {
    const { hotbar, inventory, activeSlot } = ensureAndSyncInventory(this.state);
    const srcArr = ref.area === 'hotbar' ? hotbar : inventory;
    const slot = srcArr[ref.slot_index];
    if (!slot || !slot.item_id) return;
    const meta = resolveItemMeta(slot.item_id);
    if (!meta) return;

    // Decor items switch smoothly into Orbit placement mode from storage
    if (meta.source === 'decor') {
      this.fpInventoryOpen = false;
      this.setCameraViewMode('orbit');
      this.setToolState({
        tool: 'place',
        placingKind: meta.subId as PlaceableKind,
        placeFromStorage: true,
        movingItemId: null,
      });
      this.cb.onToast(`เลือกวาง ${meta.name} จากคลัง`, 'ok');
      return;
    }

    if (ref.area === 'inventory') {
      const moved = moveSlot(hotbar, inventory, ref, { area: 'hotbar', slot_index: activeSlot });
      this.state.settings.fpHotbar = moved.hotbar;
      this.state.settings.fpInventory = moved.inventory;
    } else {
      this.state.settings.fpActiveSlot = ref.slot_index;
    }
    if (meta.source === 'seed') {
      this.toolState.selectedCrop = meta.subId as CropId;
    }
    farmAudio.playClick();
    this.cb.onToast(`ถือ ${meta.name} แล้ว`, 'ok');
    this.updateFpInteractTarget();
    this.saveAndEmit();
  }

  public teleportFpSpot(spotId: TourSpot['id']) {
    if (this.cameraViewMode !== 'first_person') return;
    this.fpController.resetToSpot(spotId, this.fpCollisionWorld);
    this.fpController.update(0.016, this.camera, this.fpCollisionWorld);
    this.updateFpInteractTarget();
  }

  public triggerFpInteract() {
    if (this.cameraViewMode !== 'first_person' || this.gameMode !== 'playing') return;
    const target = this.fpTarget || this.raycastFpTarget(0, 0);
    if (target) {
      this.executeFpTarget(target);
      this.updateFpInteractTarget();
    }
  }

  public setCameraToFarmView(instant = false) {
    const target = new THREE.Vector3(-0.3, 0.4, 4.2);
    const pos = new THREE.Vector3(11.8, 21.0, 35.5);
    if (instant) {
      this.controls.target.copy(target);
      this.camera.position.copy(pos);
      this.controls.update();
      this.camPresetTarget = null;
    } else {
      this.camPresetTarget = { pos, target };
    }
  }

  public setToolState(next: Partial<ActiveToolState>) {
    this.toolState = { ...this.toolState, ...next };
    if (this.toolState.tool !== 'edit' && this.toolState.tool !== 'place') {
      this.toolState.movingItemId = null;
      this.ghostGroup.visible = false;
      this.setSelectedItem(null);
    }
    this.gridHelperGroup.visible =
      this.state.settings.showGrid ||
      this.editModeActive ||
      this.toolState.tool === 'edit' ||
      this.toolState.tool === 'place';
    this.editGridOverlayGroup.visible = this.editModeActive;
    this.updateEditSelectionHighlight();
  }

  private emitEditModeState() {
    this.cb.onEditModeChange?.({
      active: this.editModeActive,
      trayItems: this.editTrayItems.map((it) => ({ ...it })),
      paintMode: this.editPaintMode,
      placingFromTrayKind: this.editPlacingFromTrayKind,
      movingItemId: this.toolState.movingItemId,
      missingMandatoryIds: [...this.editMissingMandatoryIds],
      validationError: this.editValidationError,
    });
  }

  public enterFarmEditMode(): boolean {
    if (this.isVisitingFriend) {
      this.cb.onToast('โหมดเยี่ยมชมฟาร์มเพื่อนไม่สามารถจัดผังได้', 'warn');
      return false;
    }
    if (this.editModeActive) return true;
    if (this.cameraViewMode === 'first_person') {
      this.setCameraViewMode('orbit');
    }
    this.editSnapshot = captureEditSnapshot(this.state);
    this.editTrayItems = [];
    this.editPaintMode = false;
    this.editPlacingFromTrayKind = null;
    this.editValidationError = false;
    this.editMissingMandatoryIds = [];
    this.editDragOrigPos = null;
    this.editModeActive = true;
    this.toolState.tool = 'edit';
    this.toolState.movingItemId = null;
    this.toolState.placingKind = null;
    this.toolState.placeFromStorage = false;
    this.cb.onRadialPlot(null);
    this.cb.onDecorAction?.(null);
    this.setSelectedItem(null);
    this.rebuildEditGridOverlay();
    this.editGridOverlayGroup.visible = true;
    this.gridHelperGroup.visible = true;
    this.ghostGroup.visible = false;
    this.cb.onToolModeChange?.('edit');
    farmAudio.playClick();
    this.emitEditModeState();
    return true;
  }

  public cancelFarmEditMode() {
    if (!this.editModeActive) return;
    if (this.editSnapshot) {
      restoreEditSnapshot(this.state, this.editSnapshot);
    }
    this.editSnapshot = null;
    this.editTrayItems = [];
    this.editPaintMode = false;
    this.editPlacingFromTrayKind = null;
    this.editValidationError = false;
    this.editMissingMandatoryIds = [];
    this.editDragOrigPos = null;
    this.editModeActive = false;
    this.toolState.tool = 'interact';
    this.toolState.movingItemId = null;
    this.toolState.placingKind = null;
    this.toolState.placeFromStorage = false;
    this.ghostGroup.visible = false;
    this.editGridOverlayGroup.visible = false;
    this.gridHelperGroup.visible = this.state.settings.showGrid;
    this.setSelectedItem(null);
    this.rebuildAllItemMeshes();
    this.cb.onToolModeChange?.('interact');
    this.emitEditModeState();
    this.emitStateSnapshot(true);
    farmAudio.playClick();
  }

  public saveFarmEditMode(): { ok: boolean; missingCount: number } {
    if (!this.editModeActive) return { ok: true, missingCount: 0 };
    const validation = validateEditModeBeforeSave(this.editTrayItems);
    if (!validation.ok) {
      this.editValidationError = true;
      this.editMissingMandatoryIds = validation.missingMandatory.map((i) => i.id);
      farmAudio.playError();
      this.emitEditModeState();
      return { ok: false, missingCount: validation.missingMandatory.length };
    }
    commitOptionalTrayItemsToStorage(this.state, this.editTrayItems);
    this.editSnapshot = null;
    this.editTrayItems = [];
    this.editPaintMode = false;
    this.editPlacingFromTrayKind = null;
    this.editValidationError = false;
    this.editMissingMandatoryIds = [];
    this.editDragOrigPos = null;
    this.editModeActive = false;
    this.toolState.tool = 'interact';
    this.toolState.movingItemId = null;
    this.toolState.placingKind = null;
    this.toolState.placeFromStorage = false;
    this.ghostGroup.visible = false;
    this.editGridOverlayGroup.visible = false;
    this.gridHelperGroup.visible = this.state.settings.showGrid;
    this.setSelectedItem(null);
    this.refreshMeadowOccupancy();
    this.cb.onToolModeChange?.('interact');
    this.saveAndEmit();
    this.emitEditModeState();
    farmAudio.playLevelUp();
    return { ok: true, missingCount: 0 };
  }

  public storeItemIntoEditTray(itemId: string): boolean {
    if (!this.editModeActive) return this.storeItemById(itemId);
    const idx = this.state.items.findIndex((i) => i.id === itemId);
    if (idx === -1) return false;
    const item = this.state.items[idx];
    if (!canStoreInEditTray(item)) {
      this.cb.onToast('อาคารหลักเก็บเข้าแถบไม่ได้ (ย้ายและหมุนได้)', 'warn');
      farmAudio.playError();
      return false;
    }
    const [removed] = this.state.items.splice(idx, 1);
    this.editTrayItems.push(removed);
    const mesh = this.itemMeshes.get(removed.id);
    if (mesh) {
      this.itemsGroup.remove(mesh);
      this.itemMeshes.delete(removed.id);
    }
    this.animalPhysicsMap.delete(removed.id);
    this.petActorsMap.delete(removed.id);
    if (removed.kind === 'fence' || removed.kind === 'xmas_fence') {
      this.refreshFenceNeighbors(removed.x, removed.z);
    }
    this.refreshMeadowOccupancy();
    if (this.selectedItemId === removed.id) this.setSelectedItem(null);
    if (this.toolState.movingItemId === removed.id) {
      this.toolState.movingItemId = null;
      this.toolState.placingKind = null;
      this.toolState.tool = 'edit';
      this.ghostGroup.visible = false;
    }
    farmAudio.playPlace();
    this.emitEditModeState();
    this.emitStateSnapshot(true);
    return true;
  }

  public storeAllToEditTray(): number {
    if (!this.editModeActive) return 0;
    const remaining: PlacedItem[] = [];
    let swept = 0;
    for (const item of this.state.items) {
      if (canStoreInEditTray(item)) {
        this.editTrayItems.push(item);
        swept += 1;
      } else {
        remaining.push(item);
      }
    }
    this.state.items = remaining;
    this.setSelectedItem(null);
    this.toolState.movingItemId = null;
    this.toolState.placingKind = null;
    this.toolState.tool = 'edit';
    this.editPlacingFromTrayKind = null;
    this.ghostGroup.visible = false;
    this.editValidationError = false;
    this.editMissingMandatoryIds = [];
    this.rebuildAllItemMeshes();
    farmAudio.playPlace();
    this.emitEditModeState();
    this.emitStateSnapshot(true);
    return swept;
  }

  public startPlacingFromEditTray(kind: PlaceableKind): boolean {
    if (!this.editModeActive) return false;
    const hasInTray = this.editTrayItems.some((i) => i.kind === kind);
    const hasInStorage = (this.state.storedDecor[kind] || 0) > 0;
    if (!hasInTray && !hasInStorage) return false;
    this.setSelectedItem(null);
    this.toolState.movingItemId = null;
    this.toolState.placingKind = kind;
    this.toolState.placeFromStorage = true;
    this.toolState.tool = 'place';
    this.editPlacingFromTrayKind = kind;
    if (!isPaintableKind(kind)) {
      this.editPaintMode = false;
    }
    this.updateGhostVisual();
    this.emitEditModeState();
    farmAudio.playClick();
    return true;
  }

  public cancelEditTrayPlacement() {
    if (!this.editModeActive) return;
    this.editPlacingFromTrayKind = null;
    this.toolState.movingItemId = null;
    this.toolState.placingKind = null;
    this.toolState.placeFromStorage = false;
    this.toolState.tool = 'edit';
    this.ghostGroup.visible = false;
    this.updateEditSelectionHighlight();
    this.emitEditModeState();
  }

  public setEditPaintMode(enabled: boolean) {
    if (!this.editModeActive) return;
    this.editPaintMode = enabled;
    this.lastPaintTileKey = '';
    farmAudio.playClick();
    this.emitEditModeState();
  }

  public rotatePlacement() {
    this.toolState.rotation = (this.toolState.rotation + 1) % 4;
    farmAudio.playClick();
    this.updateGhostVisual();
  }

  public setSelectedItem(itemId: string | null) {
    this.selectedItemId = itemId;
    this.updateEditSelectionHighlight();
    this.cb.onSelectionChange(itemId);
  }

  public rotateSelectedItem() {
    if (this.toolState.tool === 'place' && this.toolState.placingKind) {
      this.rotatePlacement();
      return;
    }
    if (!this.selectedItemId) return;
    const item = this.state.items.find((i) => i.id === this.selectedItemId);
    if (!item) return;
    if (!this.editModeActive && !this.isNpcAdminEditMode && !resolvePlaceableDef(item.kind)?.rotatable) return;
    const nextRot = (item.rotation + 1) % 4;
    if (!canPlaceItem(this.state, item.kind, item.x, item.z, nextRot, item.id)) {
      this.cb.onToast('หมุนไม่ได้: พื้นที่ติดสิ่งปลูกสร้างอื่น', 'warn');
      farmAudio.playError();
      return;
    }
    item.rotation = nextRot;
    this.createOrReplaceItemMesh(item);
    this.updateEditSelectionHighlight();
    this.triggerSquash(item.id, 0.2);
    farmAudio.playPlace();
    this.saveAndEmit();
  }

  public storeItemById(itemId: string): boolean {
    const idx = this.state.items.findIndex((i) => i.id === itemId);
    if (idx === -1) return false;
    const item = this.state.items[idx];
    const def = resolvePlaceableDef(item.kind);
    if (!def || !def.storable) {
      this.cb.onToast('อาคารหลักเก็บเข้าคลังไม่ได้', 'warn');
      farmAudio.playError();
      return false;
    }
    if (item.kind === 'plot' && item.plot) {
      this.cb.onToast('เก็บเกี่ยวพืชในแปลงก่อนเก็บเข้าคลัง', 'warn');
      farmAudio.playError();
      return false;
    }
    this.state.items.splice(idx, 1);
    this.state.storedDecor[item.kind] = (this.state.storedDecor[item.kind] || 0) + 1;
    const mesh = this.itemMeshes.get(item.id);
    if (mesh) {
      this.itemsGroup.remove(mesh);
      this.itemMeshes.delete(item.id);
    }
    const studioBuilt = this.studioItemBuiltModels.get(item.id);
    if (studioBuilt) {
      studioBuilt.dispose();
      this.studioItemBuiltModels.delete(item.id);
    }
    this.animalPhysicsMap.delete(item.id);
    this.petActorsMap.delete(item.id);
    if (item.kind === 'fence' || item.kind === 'xmas_fence') {
      this.refreshFenceNeighbors(item.x, item.z);
    }
    this.refreshMeadowOccupancy();
    if (this.selectedItemId === item.id) {
      this.setSelectedItem(null);
    }
    this.cb.onDecorAction?.(null);
    farmAudio.playPlace();
    this.cb.onToast(`เก็บ ${def.name} เข้าคลังของตกแต่งแล้ว`, 'ok');
    this.saveAndEmit();
    return true;
  }

  public storeSelectedItem() {
    if (!this.selectedItemId) return;
    if (this.editModeActive) {
      this.storeItemIntoEditTray(this.selectedItemId);
      return;
    }
    this.storeItemById(this.selectedItemId);
  }

  public rotateItemById(itemId: string) {
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item) return;
    const def = resolvePlaceableDef(item.kind);
    if (!def || !def.rotatable) {
      this.cb.onToast('สิ่งนี้หมุนไม่ได้', 'warn');
      return;
    }
    const nextRot = (item.rotation + 1) % 4;
    if (!canPlaceItem(this.state, item.kind, item.x, item.z, nextRot, item.id)) {
      this.cb.onToast('พื้นที่ไม่พอสำหรับหมุน', 'warn');
      farmAudio.playError();
      return;
    }
    item.rotation = nextRot;
    this.createOrReplaceItemMesh(item);
    this.triggerSquash(item.id, 0.2);
    farmAudio.playPlace();
    this.saveAndEmit();
  }

  public startMovingItemById(itemId: string) {
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item) return;
    this.setSelectedItem(item.id);
    this.cb.onDecorAction?.(null);
    this.toolState.movingItemId = item.id;
    this.toolState.placingKind = item.kind;
    this.toolState.rotation = item.rotation;
    this.toolState.tool = 'place';
    this.gridHelperGroup.visible = true;
    this.updateGhostVisual();
    this.cb.onToolModeChange?.('place');
    this.cb.onToast('คลิกตำแหน่งใหม่บนกริดเพื่อย้าย', 'ok');
  }

  public startMovingSelectedItem() {
    if (!this.selectedItemId) return;
    this.startMovingItemById(this.selectedItemId);
  }

  public fastForward(seconds: number) {
    advanceSimulation(this.state, seconds);
    this.state.items.forEach((it) => {
      if (it.kind === 'plot') {
        const m = this.itemMeshes.get(it.id);
        if (m) this.syncPlotVisual(it, m);
      }
    });
    farmAudio.playClick();
    this.cb.onToast(`เร่งเวลา +${seconds} วินาที`, 'gold');
    this.saveAndEmit();
  }

  public updateSettings(patch: Partial<SaveState['settings']>) {
    this.state.settings = { ...this.state.settings, ...patch };
    if (patch.muted !== undefined) {
      farmAudio.setMuted(patch.muted);
    }
    if (patch.musicEnabled !== undefined) {
      farmAudio.setMusicEnabled(patch.musicEnabled);
    }
    if (patch.showGrid !== undefined) {
      this.gridHelperGroup.visible =
        this.state.settings.showGrid ||
        this.toolState.tool === 'edit' ||
        this.toolState.tool === 'place';
    }
    this.saveAndEmit();
  }

  // ---------- GRAPHICS QUALITY & FPS API ----------

  private computeEffectiveDpr(): number {
    if (this.isSoftwareGl) return 1;
    const baseDpr = Math.min(window.devicePixelRatio || 1, 2);
    // Treat resolutionScale as a sharp target clamped safely between 0.65 and 2.0
    const raw =
      this.graphics.resolutionScale >= 1.5
        ? Math.max(baseDpr, this.graphics.resolutionScale * 0.92)
        : this.graphics.resolutionScale;
    return THREE.MathUtils.clamp(raw, 0.65, 2.0);
  }

  private getTargetAnisotropy(maxAniso: number): number {
    if (this.graphics.quality === 'low') return 1;
    if (this.graphics.quality === 'medium') return Math.min(4, maxAniso);
    if (this.graphics.quality === 'high') return Math.min(8, maxAniso);
    return maxAniso;
  }

  private getShadowMapSize(): number {
    const maxTex = this.renderer?.capabilities?.maxTextureSize || 2048;
    const isDesktop = typeof window !== 'undefined' && window.innerWidth > 1024;
    if (this.graphics.shadowQuality === 'ultra') {
      return isDesktop && maxTex >= 8192 ? 4096 : Math.min(2048, maxTex);
    }
    if (this.graphics.shadowQuality === 'high') return Math.min(2048, maxTex);
    return 1024;
  }

  private disposePostProcessing() {
    if (this.bloomPass) {
      this.bloomPass.dispose();
      this.bloomPass = null;
    }
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
  }

  private installShaderErrorGuard() {
    this.renderer.debug.checkShaderErrors = true;
    this.renderer.debug.onShaderError = (gl, program, glVertexShader, glFragmentShader) => {
      const contextLost = typeof gl.isContextLost === 'function' ? gl.isContextLost() : false;
      const programLog = contextLost ? '' : gl.getProgramInfoLog(program) || '';
      const vertexLog = contextLost ? '' : gl.getShaderInfoLog(glVertexShader) || '';
      const fragmentLog = contextLost ? '' : gl.getShaderInfoLog(glFragmentShader) || '';
      const kind = classifyShaderLinkFailure({
        contextLost,
        programLog,
        vertexLog,
        fragmentLog,
      });

      if (kind === 'context_lost') {
        if (!this.contextLost) {
          this.contextLost = true;
          cancelAnimationFrame(this.frameId);
          clearTimeout(this.frameId);
          this.disposePostProcessing();
          this.cb.onContextLost?.(true);
        }
        return;
      }

      if (kind === 'empty_link_failure') {
        // Silent GPU/driver rejection (LINK_STATUS false with empty logs).
        // Fall back cleanly from multi-pass HalfFloat bloom & shadow maps to keep rendering alive.
        if (!this.shaderEmptyFailLogged) {
          this.shaderEmptyFailLogged = true;
          const glErr = gl.getError();
          console.warn(
            `[FarmEngine] WebGL program link returned empty log (error ${glErr}); falling back to direct rendering.`
          );
          recordDebugLog(
            'warn',
            `WebGL program link returned empty log (error ${glErr}); disabled bloom/shadows fallback`,
            undefined,
            'FarmEngine.shaderGuard'
          );
        }
        if (this.composer || this.graphics.bloomEnabled) {
          this.bloomFallbackDisabled = true;
          this.disposePostProcessing();
          this.graphics = { ...this.graphics, bloomEnabled: false };
        }
        if (!this.shadowFallbackDisabled) {
          this.shadowFallbackDisabled = true;
          this.renderer.shadowMap.enabled = false;
          if (this.sunLight) this.sunLight.castShadow = false;
          if (this.moonLight) this.moonLight.castShadow = false;
        }
        return;
      }

      const glErr = gl.getError();
      const validate = gl.getProgramParameter(program, gl.VALIDATE_STATUS);
      const msg = [
        `THREE.WebGLProgram: Shader Error ${glErr} - VALIDATE_STATUS ${validate}`,
        programLog.trim() ? `Program Info Log:\n${programLog.trim()}` : '',
        vertexLog.trim() ? `Vertex Shader Log:\n${vertexLog.trim()}` : '',
        fragmentLog.trim() ? `Fragment Shader Log:\n${fragmentLog.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');
      console.error(msg);
      recordDebugLog('error', msg, undefined, 'FarmEngine.shader');
    };
  }

  private ensurePostProcessing(width: number, height: number) {
    if (this.isSoftwareGl || this.contextLost || this.bloomFallbackDisabled) return;
    if (this.composer && this.bloomPass) return;
    const gl = this.renderer.getContext();
    if (!supportsHalfFloatRenderTarget(gl)) {
      this.bloomFallbackDisabled = true;
      this.graphics = { ...this.graphics, bloomEnabled: false };
      return;
    }

    const dims = computeComposerDimensions(width, height, this.effectiveDpr);
    let rt: THREE.WebGLRenderTarget | null = null;
    const prevTarget = this.renderer.getRenderTarget();
    try {
      // Pre-allocate at capped <= 1.0x pixel ratio (avoids wasteful 2x Retina FBO allocation).
      rt = new THREE.WebGLRenderTarget(dims.rtWidth, dims.rtHeight, {
        type: THREE.HalfFloatType,
        depthBuffer: true,
      });
      rt.texture.name = 'EffectComposer.rt1';

      // Verify framebuffer completeness before enabling multi-pass rendering.
      this.renderer.setRenderTarget(rt);
      const fbStatus = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      if (fbStatus !== gl.FRAMEBUFFER_COMPLETE) {
        rt.dispose();
        rt = null;
        this.bloomFallbackDisabled = true;
        this.graphics = { ...this.graphics, bloomEnabled: false };
        return;
      }

      const composer = new EffectComposer(this.renderer, rt);
      rt = null; // owned by composer now
      composer.setPixelRatio(dims.pixelRatio);
      composer.setSize(dims.width, dims.height);
      composer.addPass(new RenderPass(this.scene, this.camera));
      const bloom = new UnrealBloomPass(
        new THREE.Vector2(dims.bloomWidth, dims.bloomHeight),
        this.graphics.quality === 'ultra' ? 0.16 : 0.12,
        0.38,
        0.94
      );
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
      this.composer = composer;
      this.bloomPass = bloom;
    } catch {
      rt?.dispose();
      this.disposePostProcessing();
      this.bloomFallbackDisabled = true;
      this.graphics = { ...this.graphics, bloomEnabled: false };
    } finally {
      if (!gl.isContextLost()) {
        try {
          this.renderer.setRenderTarget(prevTarget);
        } catch {
          // Ignore restore error if context dropped during composer init
        }
      }
    }
  }

  public getGraphicsSettings(): GraphicsSettings {
    return { ...this.graphics };
  }

  public setTelemetryStream(enabled: boolean) {
    this.forceTelemetryStream = enabled;
    if (enabled) {
      this.emitPerfTelemetry();
    }
  }

  public updateGraphicsSettings(patch: Partial<GraphicsSettings>, persist = true): GraphicsSettings {
    const next: GraphicsSettings = { ...this.graphics, ...patch };
    if (patch.quality && !patch.resolutionScale && !patch.shadowQuality) {
      const preset = GRAPHICS_PRESETS[patch.quality];
      Object.assign(next, preset.settings);
    }
    const prevShadow = this.graphics.shadowQuality;
    const prevRes = this.graphics.resolutionScale;
    this.graphics = next;
    this.autoScaledOnce = false;
    this.lowFpsAccumSec = 0;

    if (persist) {
      saveGraphicsSettings(this.graphics);
    }
    this.applyGraphicsSettings(prevShadow !== next.shadowQuality, prevRes !== next.resolutionScale);
    this.emitPerfTelemetry();
    return { ...this.graphics };
  }

  public resetGraphicsSettings(): GraphicsSettings {
    const def = getDefaultGraphicsSettings();
    return this.updateGraphicsSettings(def, true);
  }

  private applyGraphicsSettings(shadowChanged: boolean, resChanged: boolean) {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.effectiveDpr = this.computeEffectiveDpr();
    this.renderer.setPixelRatio(this.effectiveDpr);
    this.renderer.toneMappingExposure =
      this.graphics.quality === 'ultra'
        ? 1.12
        : this.graphics.quality === 'low'
          ? 1.04
          : 1.08;

    if (resChanged) {
      this.renderer.setSize(w, h);
    }

    // Lazily create or free EffectComposer based on bloom toggle
    if (!this.isSoftwareGl && !this.bloomFallbackDisabled && this.graphics.bloomEnabled) {
      this.ensurePostProcessing(w, h);
      if (this.composer) {
        const dims = computeComposerDimensions(w, h, this.effectiveDpr);
        this.composer.setPixelRatio(dims.pixelRatio);
        this.composer.setSize(dims.width, dims.height);
        if (this.bloomPass) {
          this.bloomPass.resolution.set(dims.bloomWidth, dims.bloomHeight);
        }
      }
    } else {
      this.disposePostProcessing();
    }

    // Update texture anisotropy & PBR normal/env intensity for crispness at grazing angles
    if (this.textures) {
      this.textures.setAnisotropy(
        this.getTargetAnisotropy(this.renderer.capabilities.getMaxAnisotropy())
      );
    }
    if (this.mats) {
      this.mats.setPbrQuality(this.graphics.quality);
    }
    if (this.meadowScatter) {
      this.meadowScatter.setQuality(this.graphics.quality);
    }
    if (this.meadowMat && this.rimBorderMat) {
      const gNorm =
        this.graphics.quality === 'ultra'
          ? 1.75
          : this.graphics.quality === 'high'
            ? 1.55
            : this.graphics.quality === 'medium'
              ? 1.15
              : 0.65;
      this.meadowMat.normalScale.set(gNorm, gNorm);
      this.rimBorderMat.normalScale.set(gNorm * 0.92, gNorm * 0.92);
    }

    // Shadows — keep only the active celestial light casting shadows
    const shadowsEnabled =
      !this.isSoftwareGl && !this.shadowFallbackDisabled && this.graphics.shadowQuality !== 'off';
    this.renderer.shadowMap.enabled = shadowsEnabled;
    this.sunLight.castShadow = shadowsEnabled && this.shadowCasterActive === 'sun';
    this.moonLight.castShadow = shadowsEnabled && this.shadowCasterActive === 'moon';
    if (shadowChanged && shadowsEnabled) {
      const sz = this.getShadowMapSize();
      if (this.sunLight.shadow.mapSize.x !== sz) {
        this.sunLight.shadow.mapSize.set(sz, sz);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      const moonSz = Math.min(1024, sz);
      if (this.moonLight.shadow.mapSize.x !== moonSz) {
        this.moonLight.shadow.mapSize.set(moonSz, moonSz);
        this.moonLight.shadow.map?.dispose();
        this.moonLight.shadow.map = null;
      }
      this.sunLight.shadow.radius =
        this.graphics.shadowQuality === 'ultra'
          ? 2.9
          : this.graphics.shadowQuality === 'high'
            ? 2.4
            : 2.0;
      this.moonLight.shadow.radius = 2.8;
      this.sunLight.shadow.needsUpdate = true;
      this.moonLight.shadow.needsUpdate = true;
    }

    // Atmosphere & sky dome
    if (this.skyDome) {
      this.skyDome.visible = this.graphics.atmosphereEnabled;
    }
    if (this.sunHaloSprite) {
      this.sunHaloSprite.visible = this.graphics.atmosphereEnabled;
    }
    if (this.moonHaloSprite) {
      this.moonHaloSprite.visible = this.graphics.atmosphereEnabled;
    }
    if (this.rimLight) {
      this.rimLight.intensity = this.graphics.quality === 'low' ? 0 : this.graphics.quality === 'ultra' ? 0.24 : 0.16;
    }

    // PBR dual-normal water reflection toggle
    if (this.mats?.water) {
      const wr = this.graphics.waterReflections;
      this.mats.water.normalScale.set(wr ? 0.58 : 0.08, wr ? 0.58 : 0.08);
      this.mats.water.clearcoat = wr ? 1.0 : 0.0;
      this.mats.water.clearcoatNormalScale.set(wr ? 0.38 : 0.0, wr ? 0.38 : 0.0);
      this.mats.water.roughness = wr ? 0.06 : 0.32;
      this.mats.water.envMapIntensity = wr ? 1.55 : 0.35;
    }
  }

  public getPerformanceTelemetry(): PerformanceTelemetry {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    return {
      fps: Math.round(this.smoothedFps),
      frameMs: Math.round(this.smoothedFrameMs * 10) / 10,
      renderWidth: Math.round(w * this.effectiveDpr),
      renderHeight: Math.round(h * this.effectiveDpr),
      effectiveDpr: Math.round(this.effectiveDpr * 100) / 100,
      bloomActive: !this.isSoftwareGl && this.graphics.bloomEnabled && !!this.composer,
      isSoftwareGl: this.isSoftwareGl,
      drawCalls: this.renderer.info.render.calls,
    };
  }

  private emitPerfTelemetry() {
    this.cb.onPerfUpdate?.(this.getPerformanceTelemetry());
  }

  public syncServerClock(clock: ServerClockSnapshot) {
    this.serverOffsetMs = clock.serverNowMs - Date.now();
    this.activeClock = clock;
    ensureDailyQuestDay(this.state, clock.dayKey);
  }

  private emitLevelUpFrom(oldLevel: number, newLevel: number) {
    if (newLevel <= oldLevel) return;
    let coinsReward = 0;
    let diamondsReward = 0;
    for (let l = oldLevel + 1; l <= newLevel; l++) {
      coinsReward += l * 50;
      diamondsReward += l % 5 === 0 ? 5 : Math.min(5, Math.max(1, 1 + Math.floor(l / 6)));
    }
    // 3D Golden Star Burst above the farmhouse/barn!
    const barn = this.state.items.find((it) => it.kind === 'barn');
    const pos = barn ? gridToWorldCenter(barn.x, barn.z, 2, 2) : { wx: 0, wz: 0 };
    this.spawnBurst(pos.wx, 3.6, pos.wz, 36, 0xffd700);
    this.spawnBurst(pos.wx, 3.2, pos.wz, 20, 0xfff59d);
    this.addPopup(pos.wx, 4.4, pos.wz, `⭐ LEVEL ${newLevel}!`, '#ffe066');
    this.cb.onLevelUp?.({
      oldLevel,
      newLevel,
      coinsReward,
      diamondsReward,
      unlocks: getLevelUnlocks(oldLevel, newLevel),
    });
  }

  public applyFriendInteractReward(action: 'like' | 'water', coins: number, exp: number) {
    const target = this.ownStateBackup || this.state;
    const oldLevel = target.level;
    target.coins += coins;
    target.stats.coinsEarned += coins;
    target.stats.friendHelps = (target.stats.friendHelps || 0) + 1;
    recordQuestMetric(target, 'friendHelps', 1, this.activeClock.dayKey);
    const lvl = addExp(target, exp);
    farmAudio.playCoin();
    this.spawnBurst(0, 1.8, 0, 22, action === 'water' ? 0x6bd5fa : 0xff7aa8);
    this.addPopup(0, 2.3, 0, action === 'water' ? `รดน้ำช่วยเพื่อน! +${coins}🪙 +${exp}XP` : `ถูกใจแล้ว! +${coins}🪙 +${exp}XP`, action === 'water' ? '#9ef0ff' : '#ff99bd');
    if (lvl.leveledUp && !this.isVisitingFriend) {
      farmAudio.playLevelUp();
      this.emitLevelUpFrom(oldLevel, target.level);
    } else if (lvl.leveledUp && lvl.levelUpInfo) {
      this.cb.onLevelUp?.(lvl.levelUpInfo);
    }
    if (this.ownStateBackup) {
      this.saveOwnBackupToStorage();
      this.emitStateSnapshot(true);
    } else {
      this.saveAndEmit();
    }
  }

  public applyFriendStandPurchase(productId: ProductId, qty: number, price: number): { ok: boolean; error?: string } {
    const target = this.ownStateBackup || this.state;
    if (target.coins < price) {
      return { ok: false, error: 'เหรียญไม่พอซื้อสินค้านี้' };
    }
    if (!addProduct(target, productId, qty)) {
      return { ok: false, error: 'โรงนา (Barn) เต็มแล้ว! กรุณาขายหรืออัปเกรดโรงนา' };
    }
    target.coins -= price;
    farmAudio.playCoin();
    this.spawnBurst(0, 1.5, 0, 12, 0xffd166);
    if (this.ownStateBackup) {
      this.saveOwnBackupToStorage();
      this.emitStateSnapshot(true);
    } else {
      this.saveAndEmit();
    }
    return { ok: true };
  }

  public applyFriendStandMaterialPurchase(
    materialId: MaterialId,
    qty: number,
    price: number
  ): { ok: boolean; error?: string } {
    const target = this.ownStateBackup || this.state;
    if (target.coins < price) {
      return { ok: false, error: 'เหรียญไม่พอซื้ออุปกรณ์นี้' };
    }
    if (!addMaterial(target, materialId, qty, true)) {
      return { ok: false, error: 'โรงนา (Barn) เต็มแล้ว! กรุณาเคลียร์พื้นที่ก่อนซื้อ' };
    }
    target.coins -= price;
    farmAudio.playCoin();
    this.spawnBurst(0, 1.5, 0, 12, 0x9ef0ff);
    if (this.ownStateBackup) {
      this.saveOwnBackupToStorage();
      this.emitStateSnapshot(true);
    } else {
      this.saveAndEmit();
    }
    return { ok: true };
  }

  public applyMarketConsume(productId: ProductId, qty: number): boolean {
    const target = this.ownStateBackup || this.state;
    const have = target.inventory[productId] || 0;
    if (qty <= 0 || have < qty) return false;
    target.inventory[productId] = have - qty;
    if (this.ownStateBackup) {
      this.saveOwnBackupToStorage();
      this.emitStateSnapshot(true);
    } else {
      this.saveAndEmit();
    }
    return true;
  }

  public applyMarketRefund(productId: ProductId, qty: number) {
    if (qty <= 0) return;
    const target = this.ownStateBackup || this.state;
    target.inventory[productId] = (target.inventory[productId] || 0) + qty;
    if (this.ownStateBackup) {
      this.saveOwnBackupToStorage();
      this.emitStateSnapshot(true);
    } else {
      this.saveAndEmit();
    }
  }

  public applyCoinsGrant(coins: number) {
    if (!coins) return;
    const target = this.ownStateBackup || this.state;
    target.coins = Math.max(0, target.coins + coins);
    farmAudio.playCoin();
    this.spawnBurst(0, 1.8, 0, 16, 0xffd166);
    if (this.ownStateBackup) {
      this.saveOwnBackupToStorage();
      this.emitStateSnapshot(true);
    } else {
      this.saveAndEmit();
    }
  }

  public applyAdminGrant(diamonds = 0, level: number | null = null) {
    const target = this.ownStateBackup || this.state;
    if (diamonds) {
      target.diamonds = Math.max(0, (target.diamonds || 0) + diamonds);
    }
    if (typeof level === 'number' && level >= 1 && level <= 500) {
      target.level = level;
    }
    farmAudio.playLevelUp();
    this.spawnBurst(0, 2.0, 0, 18, 0x6bd5fa);
    if (this.ownStateBackup) {
      this.saveOwnBackupToStorage();
      this.emitStateSnapshot(true);
    } else {
      this.saveAndEmit();
    }
  }

  public applyAdminStateSync(patch: {
    level?: number;
    exp?: number;
    coins?: number;
    diamonds?: number;
    barnCapacity?: number;
    siloCapacity?: number;
    lures?: number;
    vouchers?: number;
    inventory?: Record<string, number>;
    materials?: Record<string, number>;
    ores?: Record<string, number>;
    fertilizers?: Record<string, number>;
    storedDecor?: Record<string, number>;
  }) {
    const target = this.ownStateBackup || this.state;
    if (typeof patch.level === 'number' && Number.isFinite(patch.level)) {
      target.level = Math.max(1, Math.min(500, Math.round(patch.level)));
    }
    if (typeof patch.exp === 'number' && Number.isFinite(patch.exp)) {
      target.exp = Math.max(0, Math.round(patch.exp));
    }
    if (typeof patch.coins === 'number' && Number.isFinite(patch.coins)) {
      target.coins = Math.max(0, Math.round(patch.coins));
    }
    if (typeof patch.diamonds === 'number' && Number.isFinite(patch.diamonds)) {
      target.diamonds = Math.max(0, Math.round(patch.diamonds));
    }
    if (typeof patch.barnCapacity === 'number' && Number.isFinite(patch.barnCapacity)) {
      target.barnCapacity = Math.max(25, Math.min(10_000, Math.round(patch.barnCapacity)));
    }
    if (typeof patch.siloCapacity === 'number' && Number.isFinite(patch.siloCapacity)) {
      target.siloCapacity = Math.max(25, Math.min(10_000, Math.round(patch.siloCapacity)));
    }
    if (typeof patch.lures === 'number' && Number.isFinite(patch.lures)) {
      target.lures = Math.max(0, Math.round(patch.lures));
    }
    if (typeof patch.vouchers === 'number' && Number.isFinite(patch.vouchers)) {
      target.vouchers = Math.max(0, Math.round(patch.vouchers));
    }

    const replaceMap = (raw: Record<string, number>) => {
      const clean: Record<string, number> = {};
      for (const [k, v] of Object.entries(raw || {})) {
        const n = Math.floor(Number(v) || 0);
        if (n > 0) clean[k] = n;
      }
      return clean;
    };
    if (patch.inventory) target.inventory = replaceMap(patch.inventory);
    if (patch.materials) target.materials = replaceMap(patch.materials);
    if (patch.ores) target.ores = replaceMap(patch.ores);
    if (patch.fertilizers) target.fertilizers = replaceMap(patch.fertilizers);
    if (patch.storedDecor) target.storedDecor = replaceMap(patch.storedDecor);

    if (this.ownStateBackup) {
      this.saveOwnBackupToStorage();
      this.emitStateSnapshot(true);
    } else {
      this.saveAndEmit();
    }
  }

  public applyAdminRevokeLocal(opts: {
    coins?: number;
    diamonds?: number;
    lures?: number;
    vouchers?: number;
    bucket?: 'inventory' | 'materials' | 'ores' | 'fertilizers' | 'storedDecor';
    itemId?: string;
    qty?: number;
    removeAll?: boolean;
  }): { ok: boolean; summary: string } {
    const target = this.ownStateBackup || this.state;
    const parts: string[] = [];
    const subPos = (val: unknown) => Math.max(0, Math.floor(Number(val) || 0));

    const coinsDeduct = subPos(opts.coins);
    if (coinsDeduct > 0) {
      const before = Math.max(0, Math.round(target.coins || 0));
      target.coins = Math.max(0, before - coinsDeduct);
      parts.push(`coins -${before - target.coins}`);
    }
    const diamondsDeduct = subPos(opts.diamonds);
    if (diamondsDeduct > 0) {
      const before = Math.max(0, Math.round(target.diamonds || 0));
      target.diamonds = Math.max(0, before - diamondsDeduct);
      parts.push(`diamonds -${before - target.diamonds}`);
    }
    const luresDeduct = subPos(opts.lures);
    if (luresDeduct > 0) {
      const before = Math.max(0, Math.round(target.lures || 0));
      target.lures = Math.max(0, before - luresDeduct);
      parts.push(`lures -${before - target.lures}`);
    }
    const vouchersDeduct = subPos(opts.vouchers);
    if (vouchersDeduct > 0) {
      const before = Math.max(0, Math.round(target.vouchers || 0));
      target.vouchers = Math.max(0, before - vouchersDeduct);
      parts.push(`vouchers -${before - target.vouchers}`);
    }
    if (opts.bucket && opts.itemId) {
      const holder = target as unknown as Record<string, Record<string, number> | undefined>;
      const mapObj = (holder[opts.bucket] ||= {});
      const before = Math.max(0, Math.floor(Number(mapObj[opts.itemId]) || 0));
      const next = opts.removeAll ? 0 : Math.max(0, before - Math.max(1, subPos(opts.qty || 1)));
      if (next <= 0) {
        delete mapObj[opts.itemId];
      } else {
        mapObj[opts.itemId] = next;
      }
      parts.push(`${opts.bucket}.${opts.itemId} ${before}->${next}`);
    }

    if (parts.length === 0) {
      return { ok: false, summary: '' };
    }
    if (this.ownStateBackup) {
      this.saveOwnBackupToStorage();
      this.emitStateSnapshot(true);
    } else {
      this.saveAndEmit();
    }
    return { ok: true, summary: parts.join(', ') };
  }

  public applyMailboxReward(rewards: {
    coins?: number;
    diamonds?: number;
    exp?: number;
    level?: number;
    lures?: number;
    ores?: Partial<Record<OreId, number>>;
    products?: Record<string, number>;
    materials?: Record<string, number>;
    placeables?: Record<string, number>;
  }) {
    const target = this.ownStateBackup || this.state;
    const prevLevel = target.level;
    if (typeof rewards.coins === 'number' && rewards.coins > 0) {
      target.coins = Math.max(0, (target.coins || 0) + Math.round(rewards.coins));
    }
    if (typeof rewards.diamonds === 'number' && rewards.diamonds > 0) {
      target.diamonds = Math.max(0, (target.diamonds || 0) + Math.round(rewards.diamonds));
    }
    if (typeof rewards.lures === 'number' && rewards.lures > 0) {
      target.lures = Math.max(0, (target.lures || 0) + Math.round(rewards.lures));
    }
    if (typeof rewards.level === 'number' && rewards.level > target.level && rewards.level <= 500) {
      target.level = Math.round(rewards.level);
    }
    if (typeof rewards.exp === 'number' && rewards.exp > 0) {
      const gained = addExp(target, Math.round(rewards.exp));
      if (gained.leveledUp) this.emitLevelUpFrom(prevLevel, target.level);
    } else if (target.level > prevLevel) {
      this.emitLevelUpFrom(prevLevel, target.level);
    }
    if (rewards.products) {
      for (const [id, qtyRaw] of Object.entries(rewards.products)) {
        const qty = Math.max(0, Math.round(Number(qtyRaw) || 0));
        if (qty > 0 && id in PRODUCTS) {
          const pid = id as ProductId;
          target.inventory[pid] = (target.inventory[pid] || 0) + qty;
        }
      }
    }
    if (rewards.materials) {
      for (const [id, qtyRaw] of Object.entries(rewards.materials)) {
        const qty = Math.max(0, Math.round(Number(qtyRaw) || 0));
        if (qty > 0 && id in MATERIALS) {
          const mid = id as MaterialId;
          target.materials[mid] = (target.materials[mid] || 0) + qty;
        }
      }
    }
    if (rewards.ores) {
      if (!target.ores) target.ores = {};
      for (const [id, qtyRaw] of Object.entries(rewards.ores)) {
        const qty = Math.max(0, Math.round(Number(qtyRaw) || 0));
        if (qty > 0 && ORE_IDS.includes(id as OreId)) {
          const oid = id as OreId;
          target.ores[oid] = (target.ores[oid] || 0) + qty;
        }
      }
    }
    if (rewards.placeables) {
      for (const [kind, qtyRaw] of Object.entries(rewards.placeables)) {
        const qty = Math.max(0, Math.round(Number(qtyRaw) || 0));
        if (qty > 0 && kind in PLACEABLES) {
          const pk = kind as PlaceableKind;
          target.storedDecor[pk] = (target.storedDecor[pk] || 0) + qty;
        }
      }
    }
    farmAudio.playLevelUp();
    this.spawnBurst(0, 2.2, 0, 26, 0xffd65c);
    if (this.ownStateBackup) {
      this.saveOwnBackupToStorage();
      this.emitStateSnapshot(true);
    } else {
      this.saveAndEmit();
    }
  }

  public triggerClaimDailyQuest(questId: string) {
    const target = this.ownStateBackup || this.state;
    const res = claimDailyQuest(target, questId, this.activeClock.dayKey);
    if (res.ok) {
      farmAudio.playLevelUp();
      this.spawnBurst(0, 2.0, 0, 18, 0xffe066);
      this.cb.onToast(`รับรางวัลภารกิจ: +${res.coins} เหรียญ +${res.diamonds} เพชร!`, 'gold');
      if (res.levelUpInfo) this.cb.onLevelUp?.(res.levelUpInfo);
      if (this.ownStateBackup) {
        this.saveOwnBackupToStorage();
        this.emitStateSnapshot(true);
      } else {
        this.saveAndEmit();
      }
    }
  }

  public triggerClaimAchievement(achId: string) {
    const target = this.ownStateBackup || this.state;
    const res = claimAchievement(target, achId);
    if (res.ok) {
      farmAudio.playLevelUp();
      this.spawnBurst(0, 2.0, 0, 22, 0x6bd5fa);
      this.cb.onToast(`สำเร็จความสำเร็จ: +${res.coins} เหรียญ +${res.diamonds} เพชร!`, 'gold');
      if (res.levelUpInfo) this.cb.onLevelUp?.(res.levelUpInfo);
      if (this.ownStateBackup) {
        this.saveOwnBackupToStorage();
        this.emitStateSnapshot(true);
      } else {
        this.saveAndEmit();
      }
    }
  }

  private cloneState(src: SaveState): SaveState {
    return {
      ...src,
      inventory: { ...src.inventory },
      materials: { ...src.materials },
      fertilizers: { ...(src.fertilizers || {}) },
      storedDecor: { ...src.storedDecor },
      items: src.items.map((it) => ({ ...it })),
      orders: [...src.orders],
      roadside: src.roadside.map((r) => ({ ...r })),
      npcVisitor: src.npcVisitor ? { ...src.npcVisitor } : null,
      settings: { ...src.settings },
      stats: { ...src.stats },
      dailyQuestProgress: { ...(src.dailyQuestProgress || {}) },
      dailyQuestClaimed: [...(src.dailyQuestClaimed || [])],
      achievementsClaimed: [...(src.achievementsClaimed || [])],
    };
  }

  public getStateSnapshot(): SaveState {
    return this.cloneState(this.ownStateBackup || this.state);
  }

  public applyCloudState(nextState: SaveState) {
    if (this.isVisitingFriend) return;
    const base = createInitialSaveState();
    const merged: SaveState = {
      ...base,
      ...nextState,
      inventory: { ...(nextState.inventory || {}) },
      materials: { ...(nextState.materials || {}) },
      settings: { ...base.settings, ...(nextState.settings || {}) },
    };
    merged.siloCapacity = Math.max(merged.siloCapacity || 0, base.siloCapacity, getStorageUsed(merged, 'silo'));
    merged.barnCapacity = Math.max(merged.barnCapacity || 0, base.barnCapacity, getStorageUsed(merged, 'barn'));
    ensureStarterCompanionPets(merged);
    ensureDecorationShed(merged);
    syncMysteryBoxQuota(merged, Date.now());
    this.state = merged;
    this.rebuildZoneOverlays();
    this.rebuildAllItemMeshes();
    this.setSelectedItem(null);
    this.saveAndEmit();
  }

  public applyCloudEconomySync(patch: {
    coins?: number;
    inventory?: Partial<Record<ProductId, number>>;
    materials?: Partial<Record<MaterialId, number>>;
    storedDecor?: Partial<Record<PlaceableKind, number>>;
  }) {
    const target = this.ownStateBackup || this.state;
    if (typeof patch.coins === 'number' && Number.isFinite(patch.coins)) {
      target.coins = Math.max(0, Math.round(patch.coins));
    }
    if (patch.inventory && typeof patch.inventory === 'object') {
      target.inventory = { ...patch.inventory };
    }
    if (patch.materials && typeof patch.materials === 'object') {
      target.materials = { ...patch.materials };
    }
    if (patch.storedDecor && typeof patch.storedDecor === 'object') {
      target.storedDecor = { ...patch.storedDecor };
    }
    if (this.ownStateBackup) {
      this.saveOwnBackupToStorage();
      this.emitStateSnapshot(true);
    } else {
      this.saveAndEmit();
    }
  }

  public applyDailyReward(reward: {
    day: number;
    coins: number;
    diamonds: number;
    material?: MaterialId;
    materialQty?: number;
  }) {
    if (this.isVisitingFriend) return;
    this.state.coins += reward.coins;
    this.state.diamonds += reward.diamonds;
    if (reward.material && reward.materialQty) {
      this.state.materials[reward.material] =
        (this.state.materials[reward.material] || 0) + reward.materialQty;
    }
    farmAudio.playLevelUp();
    this.spawnBurst(0, 2.0, 0, 20, 0xffd65c);
    this.saveAndEmit();
  }

  public enterVisitMode(snapshot: {
    items: PlacedItem[];
    unlockedZones: ZoneId[];
    level: number;
  }) {
    if (!this.isVisitingFriend) {
      this.ownStateBackup = this.getStateSnapshot();
    }
    this.isVisitingFriend = true;
    this.setSelectedItem(null);
    this.cb.onRadialPlot(null);
    this.toolState.tool = 'interact';
    this.toolState.placingKind = null;
    this.ghostGroup.visible = false;
    this.state = {
      ...this.state,
      level: snapshot.level,
      unlockedZones: [...snapshot.unlockedZones],
      items: snapshot.items.map((it) => ({ ...it })),
    };
    this.rebuildZoneOverlays();
    this.rebuildAllItemMeshes();
    this.despawnMysteryBox();
    this.setCameraToFarmView(false);
    this.emitStateSnapshot(true);
  }

  public exitVisitMode() {
    if (!this.isVisitingFriend || !this.ownStateBackup) return;
    this.state = this.ownStateBackup;
    this.ownStateBackup = null;
    this.isVisitingFriend = false;
    this.mysteryBoxIsOpening = false;
    this.mysteryBoxExecuting = false;
    this.rebuildZoneOverlays();
    this.rebuildAllItemMeshes();
    this.ensureMysteryBoxSpawned();
    this.setCameraToFarmView(false);
    this.emitStateSnapshot(true);
  }

  public isEditingNpcFarm(): boolean {
    return this.isNpcAdminEditMode;
  }

  public enterNpcAdminEditMode(npcId: string, npcState: SaveState) {
    if (this.editModeActive) {
      this.editModeActive = false;
      this.editSnapshot = null;
      this.editTrayItems = [];
      this.editGridOverlayGroup.visible = false;
    }
    if (!this.isVisitingFriend && !this.isNpcAdminEditMode) {
      this.ownStateBackup = this.getStateSnapshot();
    }
    this.isVisitingFriend = false;
    this.isNpcAdminEditMode = true;
    this.npcAdminEditId = npcId;
    this.state = this.cloneState(npcState);
    const allZones: ZoneId[] = ZONES.map((z) => z.id);
    this.state.unlockedZones = [...new Set([...(this.state.unlockedZones || []), ...allZones])];
    this.setSelectedItem(null);
    this.cb.onRadialPlot(null);
    this.cb.onDecorAction?.(null);
    this.toolState.movingItemId = null;
    this.toolState.placingKind = null;
    this.toolState.placeFromStorage = false;
    this.toolState.tool = 'edit';
    this.ghostGroup.visible = false;
    this.gridHelperGroup.visible = true;
    this.rebuildZoneOverlays();
    this.rebuildAllItemMeshes();
    this.despawnMysteryBox();
    this.setCameraToFarmView(false);
    this.emitStateSnapshot(true);
  }

  public exitNpcAdminEditMode(): SaveState | null {
    if (!this.isNpcAdminEditMode) return null;
    const savedNpc = saveNpcUncleMommamData(this.cloneState(this.state));
    this.isNpcAdminEditMode = false;
    this.npcAdminEditId = null;
    this.setSelectedItem(null);
    this.toolState.movingItemId = null;
    this.toolState.placingKind = null;
    this.toolState.placeFromStorage = false;
    this.toolState.tool = 'interact';
    this.ghostGroup.visible = false;
    this.gridHelperGroup.visible = Boolean(this.state.settings?.showGrid);
    if (this.ownStateBackup) {
      this.state = this.ownStateBackup;
      this.ownStateBackup = null;
    }
    this.rebuildZoneOverlays();
    this.rebuildAllItemMeshes();
    this.ensureMysteryBoxSpawned();
    this.setCameraToFarmView(false);
    this.emitStateSnapshot(true);
    return savedNpc;
  }

  public startAdminFreePlacement(kind: PlaceableKind): boolean {
    if (!this.isNpcAdminEditMode) return false;
    this.setSelectedItem(null);
    this.toolState.movingItemId = null;
    this.toolState.placingKind = kind;
    this.toolState.placeFromStorage = false;
    this.toolState.tool = 'place';
    this.gridHelperGroup.visible = true;
    this.updateGhostVisual();
    farmAudio.playClick();
    return true;
  }

  public cancelAdminPlacement() {
    if (!this.isNpcAdminEditMode) return;
    this.toolState.movingItemId = null;
    this.toolState.placingKind = null;
    this.toolState.placeFromStorage = false;
    this.toolState.tool = 'edit';
    this.ghostGroup.visible = false;
    this.updateEditSelectionHighlight();
  }

  public deleteItemByIdInNpcAdmin(itemId: string): boolean {
    if (!this.isNpcAdminEditMode) return false;
    const idx = this.state.items.findIndex((i) => i.id === itemId);
    if (idx === -1) return false;
    const [item] = this.state.items.splice(idx, 1);
    const mesh = this.itemMeshes.get(item.id);
    if (mesh) {
      this.itemsGroup.remove(mesh);
      this.itemMeshes.delete(item.id);
    }
    const studioBuilt = this.studioItemBuiltModels.get(item.id);
    if (studioBuilt) {
      studioBuilt.dispose();
      this.studioItemBuiltModels.delete(item.id);
    }
    this.animalPhysicsMap.delete(item.id);
    this.petActorsMap.delete(item.id);
    if (item.kind === 'fence' || item.kind === 'xmas_fence') {
      this.refreshFenceNeighbors(item.x, item.z);
    }
    this.refreshMeadowOccupancy();
    if (this.selectedItemId === item.id) this.setSelectedItem(null);
    farmAudio.playPlace();
    this.saveAndEmit();
    return true;
  }

  public storeItemByIdInNpcAdmin(itemId: string): boolean {
    if (!this.isNpcAdminEditMode) return false;
    const idx = this.state.items.findIndex((i) => i.id === itemId);
    if (idx === -1) return false;
    const [item] = this.state.items.splice(idx, 1);
    this.state.storedDecor[item.kind] = (this.state.storedDecor[item.kind] || 0) + 1;
    const mesh = this.itemMeshes.get(item.id);
    if (mesh) {
      this.itemsGroup.remove(mesh);
      this.itemMeshes.delete(item.id);
    }
    const studioBuilt = this.studioItemBuiltModels.get(item.id);
    if (studioBuilt) {
      studioBuilt.dispose();
      this.studioItemBuiltModels.delete(item.id);
    }
    this.animalPhysicsMap.delete(item.id);
    this.petActorsMap.delete(item.id);
    if (item.kind === 'fence' || item.kind === 'xmas_fence') {
      this.refreshFenceNeighbors(item.x, item.z);
    }
    this.refreshMeadowOccupancy();
    if (this.selectedItemId === item.id) this.setSelectedItem(null);
    farmAudio.playPlace();
    this.saveAndEmit();
    return true;
  }

  public updateGhostFromClientPos(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointer, this.camera);
    if (_raycaster.ray.intersectPlane(_groundPlane, _vec3)) {
      const { gx, gz } = worldToGridTile(_vec3.x, _vec3.z);
      this.hoverTile.gx = gx;
      this.hoverTile.gz = gz;
      this.updateGhostVisual();
    }
  }

  /**
   * Renders authentic transparent-background isometric PNG thumbnails for all
   * Shop items & seed crops using the EXISTING WebGLRenderer (1 context total).
   * Cached once in memory so opening the Shop is instant with zero stutter.
   */
  public getShopThumbnails(): Record<string, string> {
    if (this.thumbnailCache) return this.thumbnailCache;
    if (this.disposed || this.contextLost || !this.renderer) return {};
    const gl = this.renderer.getContext();
    if (!gl || gl.isContextLost()) return {};

    const size = 144;
    const rt = new THREE.WebGLRenderTarget(size, size, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
    });
    const thumbScene = new THREE.Scene();
    const amb = new THREE.HemisphereLight(0xfffdf5, 0x8ba870, 1.45);
    thumbScene.add(amb);
    const key = new THREE.DirectionalLight(0xfff2d2, 1.85);
    key.position.set(6, 10, 7);
    thumbScene.add(key);
    const rim = new THREE.DirectionalLight(0xbbe4ff, 0.75);
    rim.position.set(-6, 5, -5);
    thumbScene.add(rim);

    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
    const pixels = new Uint8Array(size * size * 4);
    const canvas2d = document.createElement('canvas');
    canvas2d.width = size;
    canvas2d.height = size;
    const ctx = canvas2d.getContext('2d');
    const out: Record<string, string> = {};

    const prevTarget = this.renderer.getRenderTarget();
    const prevClearColor = this.renderer.getClearColor(new THREE.Color());
    const prevClearAlpha = this.renderer.getClearAlpha();
    const prevShadowAuto = this.renderer.shadowMap.autoUpdate;

    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.setRenderTarget(rt);
    this.renderer.setClearColor(0x000000, 0);

    const renderObject = (keyName: string, obj: THREE.Group | undefined) => {
      if (!obj || this.disposed || this.contextLost || gl.isContextLost()) return;
      // Hide shadow discs & soft glow sprites in thumbnails for crisp cutout
      obj.traverse((child) => {
        if (child.userData.isShadowDisc || child.userData.isGlowSprite) {
          child.visible = false;
        }
      });
      thumbScene.add(obj);
      const box = new THREE.Box3().setFromObject(obj);
      const center = box.getCenter(new THREE.Vector3());
      const boxSize = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(boxSize.x, boxSize.y, boxSize.z, 0.5);
      const half = maxDim * 0.78;
      cam.left = -half;
      cam.right = half;
      cam.top = half;
      cam.bottom = -half;
      cam.updateProjectionMatrix();
      cam.position.set(center.x + 7.5, center.y + 6.4, center.z + 7.8);
      cam.lookAt(center);

      this.renderer.clear(true, true, true);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return;
      this.renderer.render(thumbScene, cam);
      this.renderer.readRenderTargetPixels(rt, 0, 0, size, size, pixels);

      if (ctx) {
        const imgData = ctx.createImageData(size, size);
        // Flip Y from WebGL bottom-left origin to 2D canvas top-left origin
        for (let y = 0; y < size; y++) {
          const srcRow = (size - 1 - y) * size * 4;
          const dstRow = y * size * 4;
          for (let x = 0; x < size * 4; x++) {
            imgData.data[dstRow + x] = pixels[srcRow + x];
          }
        }
        ctx.putImageData(imgData, 0, 0);
        out[keyName] = canvas2d.toDataURL('image/png');
      }
      thumbScene.remove(obj);
    };

    try {
      const kinds = Object.keys(PLACEABLES) as PlaceableKind[];
      for (const k of kinds) {
        if (this.disposed || this.contextLost || gl.isContextLost()) break;
        if (PLACEABLES[k].shopTab === 'landmark') continue;
        const model = buildPlaceableModel(k, this.mats, { n: false, e: true, s: false, w: true });
        renderObject(k, model);
      }
      // Also render mature crop thumbnails for the Seeds tab
      const crops: CropId[] = Object.keys(CROPS) as CropId[];
      for (const c of crops) {
        if (this.disposed || this.contextLost || gl.isContextLost()) break;
        const wrap = new THREE.Group();
        const plotBase = buildPlaceableModel('plot', this.mats);
        wrap.add(plotBase);
        wrap.add(buildCropMesh(c, 3, this.mats));
        renderObject(`seed_${c}`, wrap);
      }
    } catch {
      return out;
    } finally {
      if (!gl.isContextLost()) {
        try {
          this.renderer.setRenderTarget(prevTarget);
          this.renderer.setClearColor(prevClearColor, prevClearAlpha);
        } catch {
          // Ignore restore error if context dropped during thumbnail capture
        }
      }
      this.renderer.shadowMap.autoUpdate = prevShadowAuto;
      rt.dispose();
    }

    if (Object.keys(out).length > 0 && !gl.isContextLost()) {
      this.thumbnailCache = out;
    }
    return out;
  }

  private buildWeatherSystem() {
    const count = 240;
    this.weatherPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.weatherPositions[i * 3 + 1] = Math.random() * 18;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.weatherPositions, 3));
    const createParticleTexture = (kind: 'petal' | 'dot' | 'drop') => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 64;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 64, 64);
        if (kind === 'petal') {
          ctx.translate(32, 32);
          ctx.rotate(-0.45);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 'drop') {
          const g = ctx.createLinearGradient(32, 6, 32, 58);
          g.addColorStop(0, 'rgba(255,255,255,0.1)');
          g.addColorStop(0.7, 'rgba(255,255,255,0.95)');
          g.addColorStop(1, 'rgba(255,255,255,0.3)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(32, 32, 6, 25, 0.14, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
          g.addColorStop(0, 'rgba(255,255,255,1)');
          g.addColorStop(0.55, 'rgba(255,255,255,0.75)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(32, 32, 28, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.needsUpdate = true;
      return tex;
    };

    const texDot = createParticleTexture('dot');
    const texPetal = createParticleTexture('petal');
    const texDrop = createParticleTexture('drop');

    const mat = new THREE.PointsMaterial({
      color: 0xffffff,
      map: texDot,
      size: 0.42,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      alphaTest: 0.04,
    });
    mat.userData = { texDot, texPetal, texDrop };
    this.weatherPoints = new THREE.Points(geo, mat);
    this.scene.add(this.weatherPoints);
  }

  private updateWeatherVisuals(dt: number, weather: WeatherKind | 'clear') {
    if (weather === 'clear') {
      this.weatherKindRendered = 'clear';
      this.weatherPoints.visible = false;
      return;
    }
    this.weatherPoints.visible = true;
    if (this.weatherKindRendered !== weather) {
      this.weatherKindRendered = weather;
      const mat = this.weatherPoints.material as THREE.PointsMaterial;
      const { texDot, texPetal, texDrop } = mat.userData as {
        texDot: THREE.Texture;
        texPetal: THREE.Texture;
        texDrop: THREE.Texture;
      };
      if (weather === 'rain') {
        mat.map = texDrop;
        mat.color.setHex(0xbbe4ff);
        mat.size = 0.65;
        mat.opacity = 0.72;
      } else if (weather === 'snow') {
        mat.map = texDot;
        mat.color.setHex(0xffffff);
        mat.size = 0.45;
        mat.opacity = 0.92;
      } else if (weather === 'spring') {
        mat.map = texPetal;
        mat.color.setHex(0xffa6c9);
        mat.size = 0.46;
        mat.opacity = 0.88;
      } else {
        // heat shimmer dust
        mat.map = texDot;
        mat.color.setHex(0xffe184);
        mat.size = 0.34;
        mat.opacity = 0.45;
      }
      mat.needsUpdate = true;
    }

    const arr = this.weatherPositions;
    const count = arr.length / 3;
    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      if (weather === 'rain') {
        arr[ix + 1] -= dt * 16.5;
        arr[ix] -= dt * 2.4;
      } else if (weather === 'snow') {
        arr[ix + 1] -= dt * 2.2;
        arr[ix] += Math.sin(this.elapsedClock * 1.4 + i) * dt * 0.9;
      } else if (weather === 'spring') {
        arr[ix + 1] -= dt * 1.4;
        arr[ix] += (0.8 + Math.sin(this.elapsedClock + i) * 0.6) * dt;
      } else {
        arr[ix + 1] += Math.sin(this.elapsedClock * 0.8 + i) * dt * 0.45;
        arr[ix] += dt * 0.35;
      }
      if (arr[ix + 1] < 0) arr[ix + 1] = 17 + Math.random() * 2;
      if (arr[ix + 1] > 19) arr[ix + 1] = 0.5;
      if (arr[ix] > 22) arr[ix] = -22;
      if (arr[ix] < -22) arr[ix] = 22;
    }
    this.weatherPoints.geometry.attributes.position.needsUpdate = true;
  }

  public plantCropById(itemId: string, cropId: CropId) {
    if (this.isVisitingFriend) return;
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item || item.kind !== 'plot' || item.plot) return;
    const res = plantCropOnPlot(this.state, item, cropId);
    if (res.ok) {
      const pos = gridToWorldCenter(item.x, item.z, 1, 1);
      this.spawnBurst(pos.wx, 0.28, pos.wz, 7, 0x8d5b34);
      this.triggerSquash(item.id, 0.28);
      farmAudio.playComboHarvest('plant');
      const mesh = this.itemMeshes.get(item.id);
      if (mesh) this.syncPlotVisual(item, mesh);
      this.cb.onRadialPlot(null);
      this.saveAndEmit();
    } else {
      farmAudio.playError();
      this.cb.onToast(
        res.reason === 'no_coins'
          ? 'เหรียญไม่พอซื้อเมล็ดพันธุ์'
          : `เมล็ด ${CROPS[cropId].name} ปลดล็อกที่ LV.${CROPS[cropId].unlockLevel}`,
        'warn'
      );
    }
  }

  public buyFertilizerItem(fertId: FertilizerId, qty = 1) {
    if (this.isVisitingFriend) return;
    const res = buyFertilizer(this.state, fertId, qty);
    const def = FERTILIZERS[fertId];
    if (res.ok) {
      farmAudio.playCoin();
      this.cb.onToast(`ซื้อ ${def.name} ×${res.qty} สำเร็จ (-${res.totalCost} 🪙)`, 'gold');
      this.saveAndEmit();
    } else {
      farmAudio.playError();
      this.cb.onToast(
        res.reason === 'locked'
          ? `${def.name} ปลดล็อกที่ LV.${def.unlockLevel}`
          : 'เหรียญไม่พอซื้อปุ๋ยเร่งโต',
        'warn'
      );
    }
  }

  public applyFertilizer(itemId: string, fertId: FertilizerId) {
    if (this.isVisitingFriend) return;
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item || item.kind !== 'plot' || !item.plot) return;
    const res = applyFertilizerToPlot(this.state, item, fertId);
    const def = FERTILIZERS[fertId];
    if (res.ok) {
      const pos = gridToWorldCenter(item.x, item.z, 1, 1);
      const hex = new THREE.Color(def.color).getHex();
      this.spawnBurst(pos.wx, 0.55, pos.wz, 16, hex);
      this.triggerSquash(item.id, 0.28);
      const label = res.upgradedMutation
        ? `โตทันที! ×${res.upgradedMutation}`
        : res.instantReady
          ? 'โตพร้อมเก็บ!'
          : `-${res.savedSec}s`;
      this.addPopup(pos.wx, 1.35, pos.wz, label, def.accent);
      farmAudio.playHarvest();
      const mesh = this.itemMeshes.get(item.id);
      if (mesh) this.syncPlotVisual(item, mesh);
      this.cb.onRadialPlot(null);
      this.cb.onToast(`ใส่ ${def.name} เรียบร้อย (${label})`, res.upgradedMutation ? 'gold' : 'ok');
      this.saveAndEmit();
    } else {
      farmAudio.playError();
      this.cb.onToast(
        res.reason === 'no_stock'
          ? `ไม่มี ${def.name} ในคลัง กรุณาซื้อที่ร้านค้า`
          : 'แปลงนี้โตเต็มที่แล้ว เก็บเกี่ยวได้เลย',
        'warn'
      );
    }
  }

  public applyFertilizerAll(fertId: FertilizerId) {
    if (this.isVisitingFriend) return;
    const res = applyFertilizerToAllPlots(this.state, fertId);
    const def = FERTILIZERS[fertId];
    if (res.ok) {
      const hex = new THREE.Color(def.color).getHex();
      for (const it of this.state.items) {
        if (it.kind === 'plot' && it.plot?.fertilized === fertId) {
          const mesh = this.itemMeshes.get(it.id);
          if (mesh) this.syncPlotVisual(it, mesh);
        }
      }
      this.spawnBurst(0, 1.2, 0, 18, hex);
      farmAudio.playLevelUp();
      this.cb.onToast(
        `ใส่ ${def.name} ให้ ${res.appliedCount} แปลง (โตทันที ${res.instantReadyCount} แปลง)`,
        'gold'
      );
      this.saveAndEmit();
    } else {
      farmAudio.playError();
      this.cb.onToast(
        res.reason === 'no_growing'
          ? 'ยังไม่มีแปลงพืชที่กำลังเติบโต'
          : `ไม่มี ${def.name} ในคลัง`,
        'warn'
      );
    }
  }

  private applyNpcPersonaColors() {
    const npc = this.state.npcVisitor;
    if (!npc || this.npcAppliedId === npc.id) return;
    this.npcAppliedId = npc.id;
    const shirt = this.npcMesh.userData.shirtMat as THREE.MeshStandardMaterial | undefined;
    const hat = this.npcMesh.userData.hatMat as THREE.MeshStandardMaterial | undefined;
    const ribbon = this.npcMesh.userData.ribbonMat as THREE.MeshStandardMaterial | undefined;
    if (shirt && npc.shirtHex) shirt.color.set(npc.shirtHex);
    if (hat && npc.hatHex) hat.color.set(npc.hatHex);
    if (ribbon && npc.ribbonHex) ribbon.color.set(npc.ribbonHex);
  }

  private startNpcDeparture(celebrate: boolean) {
    this.npcExitDir = this.npcWalkX >= -0.5 ? 1 : -1;
    if (celebrate) {
      this.npcAiState = 'celebrating';
      this.npcActionTimer = 1.2;
    } else {
      this.npcAiState = 'leaving';
      this.npcActionTimer = 0;
    }
    this.npcRespawnTimer = celebrate ? 14 : 11;
  }

  public triggerAcceptNpc() {
    if (!this.state.npcVisitor) return;
    const oldLevel = this.state.level;
    const npcName = this.state.npcVisitor.name;
    const res = acceptNpcVisitor(this.state);
    if (res.ok && res.coins) {
      farmAudio.playCoin();
      this.spawnBurst(this.npcMesh.position.x, 1.35, this.npcMesh.position.z, 18, 0xffd166);
      this.addPopup(
        this.npcMesh.position.x,
        2.15,
        this.npcMesh.position.z,
        `+${res.coins} 🪙  +${res.exp} XP`,
        '#ffe066'
      );
      this.startNpcDeparture(true);
      this.cb.onToast(`ขายของให้ ${npcName} สำเร็จ!`, 'gold');
      if (res.leveledUp) {
        farmAudio.playLevelUp();
        this.emitLevelUpFrom(oldLevel, this.state.level);
      }
      this.saveAndEmit();
    } else {
      farmAudio.playError();
      this.cb.onToast('สินค้าในคลังไม่พอสำหรับคำขอนี้', 'warn');
    }
  }

  public triggerHaggleNpc() {
    if (!this.state.npcVisitor) return;
    const res = haggleNpcVisitor(this.state, 0.18);
    if (res.ok) {
      farmAudio.playClick();
      this.spawnBurst(this.npcMesh.position.x, 1.45, this.npcMesh.position.z, 10, 0xffe066);
      this.cb.onToast(res.message, res.outcome === 'accepted' ? 'gold' : 'ok');
      this.saveAndEmit();
    } else if (res.outcome === 'walk_away') {
      farmAudio.playError();
      this.cb.onToast(res.message, 'warn');
      this.state.npcVisitor = null;
      this.startNpcDeparture(false);
      this.saveAndEmit();
    } else {
      this.cb.onToast(res.message, 'warn');
    }
  }

  public triggerQuoteNpcPrice(quotedPrice: number) {
    if (!this.state.npcVisitor) return;
    const oldLevel = this.state.level;
    const res = quoteNpcPrice(this.state, quotedPrice);
    if (res.outcome === 'deal' && res.coins !== undefined) {
      farmAudio.playCoin();
      this.spawnBurst(this.npcMesh.position.x, 1.4, this.npcMesh.position.z, 20, 0xffd166);
      this.addPopup(
        this.npcMesh.position.x,
        2.15,
        this.npcMesh.position.z,
        `+${res.coins} 🪙  +${res.exp} XP`,
        '#ffe066'
      );
      this.startNpcDeparture(true);
      this.cb.onToast(res.message, 'gold');
      if (res.leveledUp) {
        farmAudio.playLevelUp();
        this.emitLevelUpFrom(oldLevel, this.state.level);
      }
      this.saveAndEmit();
    } else if (res.outcome === 'counter') {
      farmAudio.playClick();
      this.cb.onToast(res.message, 'ok');
      this.saveAndEmit();
    } else if (res.outcome === 'missing_item') {
      farmAudio.playError();
      this.cb.onToast(res.message, 'warn');
    } else {
      farmAudio.playError();
      this.cb.onToast(res.message, 'warn');
      this.state.npcVisitor = null;
      this.startNpcDeparture(false);
      this.saveAndEmit();
    }
  }

  public triggerDeclineNpc() {
    this.state.npcVisitor = null;
    this.startNpcDeparture(false);
    farmAudio.playClick();
    this.saveAndEmit();
  }

  public triggerUnlockMachineSlot(itemId: string) {
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item) return;
    const res = unlockMachineSlot(this.state, item);
    if (res.ok) {
      farmAudio.playLevelUp();
      this.cb.onToast(`ปลดล็อกช่องผลิตที่ ${res.newSlots} แล้ว!`, 'gold');
      this.saveAndEmit();
    } else {
      farmAudio.playError();
      this.cb.onToast(
        res.reason === 'no_diamonds' ? 'เพชรไม่พอ (ได้เพิ่มเมื่อเลเวลอัป)' : 'ปลดล็อกครบแล้ว',
        'warn'
      );
    }
  }

  private triggerScytheSweep(wx: number, wz: number) {
    this.scytheMesh.position.set(wx, 0.25, wz);
    this.scytheMesh.visible = true;
    this.scytheAnimT = 0;
    farmAudio.playScythe();
  }

  private syncRoadsideCrates() {
    const crates = this.roadsideMesh?.userData.crates as THREE.Group[] | undefined;
    if (!crates) return;
    this.state.roadside.forEach((slot, i) => {
      const cg = crates[i];
      if (!cg) return;
      cg.visible = !!slot.productId;
      if (slot.productId && cg.userData.moundMat) {
        (cg.userData.moundMat as THREE.MeshStandardMaterial).color.set(
          slot.sold ? '#ffe066' : PRODUCTS[slot.productId].color
        );
      }
    });
  }

  public triggerProduceRecipe(itemId: string, recipeId: string) {
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item) return;
    const res = startProduction(this.state, item, recipeId);
    if (res.ok) {
      farmAudio.playProduce();
      this.triggerSquash(item.id, 0.25);
      const pos = gridToWorldCenter(item.x, item.z, 2, 2);
      this.spawnBurst(pos.wx, 1.5, pos.wz, 8, 0xffd166);
      this.cb.onToast('เพิ่มเข้าคิวผลิตแล้ว!', 'ok');
      this.saveAndEmit();
    } else {
      farmAudio.playError();
      const msg =
        res.reason === 'missing_inputs'
          ? 'วัตถุดิบไม่เพียงพอ'
          : res.reason === 'queue_full'
          ? `คิวผลิตเต็มแล้ว (${item.maxSlots ?? 2} ช่อง · ปลดล็อกเพิ่มด้วยเพชรได้)`
          : 'ไม่สามารถผลิตได้';
      this.cb.onToast(msg, 'warn');
    }
  }

  public triggerCollectProduction(itemId: string) {
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item) return;
    const oldLevel = this.state.level;
    const res = collectReadyProduction(this.state, item);
    if (res.ok) {
      const producedQty = res.collected.reduce((acc, c) => acc + c.qty, 0);
      recordQuestMetric(this.state, 'itemsProduced', producedQty, this.activeClock.dayKey);
      farmAudio.playComboHarvest('machine');
      this.triggerSquash(item.id, 0.34);
      const pos = gridToWorldCenter(item.x, item.z, 2, 2);
      this.spawnBurst(pos.wx, 1.7, pos.wz, 14, 0xffdd55);
      const summary = res.collected.map((c) => `${PRODUCTS[c.productId].name} x${c.qty}`).join(', ');
      const starPrefix = res.masteryStars && res.masteryStars > 0 ? `${'★'.repeat(res.masteryStars)} ` : '';
      const expSuffix = res.exp > 0 ? ` · +${res.exp} EXP` : '';
      this.addPopup(pos.wx, 2.5, pos.wz, `${starPrefix}+${summary}${expSuffix}`, '#ffe066');
      if (res.masteryLeveledUp && res.masteryStars) {
        const mDef = resolvePlaceableDef(item.kind);
        farmAudio.playMasteryStarUp();
        this.spawnBurst(pos.wx, 2.2, pos.wz, 18, 0xfde047);
        this.cb.onToast(`⭐ ${mDef?.name || 'เครื่องผลิต'} เลื่อนเป็น Mastery ดาว ${res.masteryStars}!`, 'gold');
      }
      this.handleActionMaterialDrop(pos.wx, 1.5, pos.wz, this.state.stats.itemsProduced * 31 + 7);
      if (res.leveledUp) {
        farmAudio.playLevelUp();
        this.emitLevelUpFrom(oldLevel, this.state.level);
      }
      this.saveAndEmit();
    } else if (res.reason === 'barn_full') {
      farmAudio.playError();
      this.cb.onToast('โรงนา (Barn) เต็มแล้ว! กรุณาขายหรืออัปเกรด', 'warn');
    }
  }

  public triggerFeedPen(itemId: string) {
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item) return;
    const res = feedAnimalsInPen(this.state, item);
    if (res.ok) {
      const kind = item.animals?.[0]?.kind || 'chicken';
      farmAudio.playAnimal(kind);
      const entry = this.animalPhysicsMap.get(item.id);
      if (entry) triggerActorImpulse(entry.actors, 'feed', 0, entry.bounds.maxZ * 0.55);
      this.triggerSquash(item.id, 0.16);
      const fp = getFootprint(item.kind, item.rotation);
      const pos = gridToWorldCenter(item.x, item.z, fp.w, fp.d);
      this.spawnBurst(pos.wx, 1.0, pos.wz, 14, 0xf2c14e);
      this.spawnBurst(pos.wx, 1.2, pos.wz, 8, 0x9ef06e);
      this.addPopup(pos.wx, 1.8, pos.wz, `ให้อาหาร ${res.fedCount} ตัว`, '#9ef06e');
      this.saveAndEmit();
    } else {
      farmAudio.playError();
      this.cb.onToast(
        res.reason === 'no_feed' ? 'ไม่มีอาหารสัตว์ในคลัง! ผลิตได้ที่โรงสี' : 'สัตว์อิ่มแล้ว',
        'warn'
      );
    }
  }

  public triggerCollectPen(itemId: string) {
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item) return;
    const oldLevel = this.state.level;
    const res = collectAnimalProducts(this.state, item);
    if (res.ok && res.productId) {
      const kind = item.animals?.[0]?.kind || 'chicken';
      farmAudio.playAnimal(kind);
      farmAudio.playComboHarvest('animal');
      const entry = this.animalPhysicsMap.get(item.id);
      if (entry) triggerActorImpulse(entry.actors, 'collect');
      this.triggerSquash(item.id, 0.28);
      const fp = getFootprint(item.kind, item.rotation);
      const pos = gridToWorldCenter(item.x, item.z, fp.w, fp.d);
      this.spawnBurst(pos.wx, 1.2, pos.wz, 13, 0xfff3b0);
      const expSuffix = res.exp > 0 ? ` · +${res.exp} EXP` : '';
      this.addPopup(pos.wx, 2.0, pos.wz, `+${PRODUCTS[res.productId].name} x${res.qty}${expSuffix}`, '#ffe066');
      this.handleActionMaterialDrop(pos.wx, 1.15, pos.wz, (this.state.stats.animalCollected || 0) * 19 + 3);
      if (res.leveledUp) {
        farmAudio.playLevelUp();
        this.emitLevelUpFrom(oldLevel, this.state.level);
      }
      this.saveAndEmit();
    } else if (res.reason === 'barn_full') {
      farmAudio.playError();
      this.cb.onToast('โรงนา (Barn) เต็มแล้ว!', 'warn');
    }
  }

  public triggerFulfillOrder(orderId: string) {
    const res = sendTruckOrder(this.state, orderId, Date.now());
    if (res.ok && res.order) {
      recordQuestMetric(this.state, 'ordersCompleted', 1, this.activeClock.dayKey);
      farmAudio.playTruck();
      farmAudio.playCoin();
      if (res.startedNewTrip) {
        this.startTruckTrip();
      } else {
        this.truckBounceT = 0;
      }
      const pending = res.truckQueue?.pendingOrders || 1;
      const bonusNote = res.order.bonusMaterial
        ? ` +${MATERIALS[res.order.bonusMaterial].name}`
        : '';
      this.addPopup(
        this.truckGroup.position.x,
        2.3,
        this.truckGroup.position.z,
        `โหลดแล้ว #${pending}! +${res.order.coinReward}🪙${bonusNote}`,
        '#ffe066'
      );
      this.spawnBurst(this.truckGroup.position.x, 1.4, this.truckGroup.position.z, 18, 0xffd166);
      this.cb.onToast(
        res.startedNewTrip
          ? `รถกระบะออกส่งออเดอร์ให้ ${res.order.customer} แล้ว! ส่งเพิ่มต่อได้ทันที`
          : `โหลดออเดอร์ ${res.order.customer} เข้าคิวรถ (รวม ${pending} ออเดอร์)`,
        'gold'
      );
      this.syncOrderBoardVisuals();
      this.saveAndEmit();
    } else {
      farmAudio.playError();
      this.cb.onToast('สินค้าไม่พอสำหรับคำสั่งซื้อนี้', 'warn');
    }
  }

  public triggerDiscardOrder(orderId: string) {
    const res = discardOrderSlot(this.state, orderId, Date.now());
    if (res.ok && res.cooldownSec !== undefined) {
      farmAudio.playClick();
      const mins = Math.floor(res.cooldownSec / 60);
      const secs = res.cooldownSec % 60;
      const label = mins > 0 ? `${mins} นาที${secs > 0 ? ` ${secs} วิ` : ''}` : `${secs} วินาที`;
      this.cb.onToast(`ฉีกใบออเดอร์ออกแล้ว รอใบใหม่ใน ${label}`, 'ok');
      this.syncOrderBoardVisuals();
      this.saveAndEmit();
    } else {
      farmAudio.playError();
    }
  }

  public triggerSkipDiscardedOrder(slotIndex: number) {
    const res = skipDiscardedOrderSlot(this.state, slotIndex, Date.now());
    if (res.ok) {
      farmAudio.playCoin();
      this.cb.onToast(`ใช้ ${res.cost} เพชร เรียกออเดอร์ใหม่ทันที!`, 'gold');
      this.syncOrderBoardVisuals();
      this.saveAndEmit();
    } else if (res.reason === 'no_diamonds') {
      farmAudio.playError();
      this.cb.onToast(`เพชรไม่พอ (ต้องการ ${res.cost || 1} เพชร)`, 'warn');
    }
  }

  public triggerCollectTruckRewards() {
    const oldLevel = this.state.level;
    const res = collectTruckRewardStack(this.state, Date.now());
    if (res.ok) {
      farmAudio.playRewardFanfare();
      farmAudio.playCoin();
      this.truckBounceT = 0;
      const tx = this.truckGroup.position.x;
      const tz = this.truckGroup.position.z;
      this.spawnBurst(tx, 1.85, tz, 28, 0xffd166);
      this.spawnBurst(tx, 2.05, tz, 18, 0x9ef0ff);
      const parts: string[] = [];
      if (res.coins) parts.push(`+${res.coins} 🪙`);
      if (res.exp) parts.push(`+${res.exp} XP`);
      if (res.vouchers) parts.push(`+${res.vouchers} บัตรกำนัล`);
      for (const [mid, qty] of Object.entries(res.materials || {})) {
        if (qty && qty > 0) {
          parts.push(`+${qty} ${MATERIALS[mid as MaterialId].name}`);
          this.spawnMaterialDropOrb(tx, 1.7, tz, mid as MaterialId);
        }
      }
      const autoDeducted =
        res.coins && res.coins > 0 && this.cb.onBankAutoDeductEarnings
          ? Math.max(0, Math.min(this.state.coins, this.cb.onBankAutoDeductEarnings(res.coins, 'truck')))
          : 0;
      if (autoDeducted > 0) {
        this.state.coins = Math.max(0, this.state.coins - autoDeducted);
        parts.push(`หักหนี้ -${autoDeducted} 🏦`);
      }
      this.addPopup(tx, 2.55, tz, parts.join(' '), '#ffe066');
      this.cb.onToast(
        `รับรางวัลจากรถกระบะครบ ${res.ordersCount} ออเดอร์: ${parts.join(' · ')}`,
        autoDeducted > 0 ? 'warn' : 'gold'
      );
      if (res.leveledUp) {
        farmAudio.playLevelUp();
        this.emitLevelUpFrom(oldLevel, this.state.level);
      }
      this.syncOrderBoardVisuals();
      this.saveAndEmit();
    } else if (res.reason === 'truck_away') {
      farmAudio.playClick();
      this.cb.onOpenOrders();
    }
  }

  public adminRefreshAllOrders() {
    refreshAllOrdersNow(this.state, Date.now());
    farmAudio.playDropChime();
    this.syncOrderBoardVisuals();
    this.saveAndEmit();
    this.cb.onToast('รีเฟรชกระดานออเดอร์ทั้ง 9 ใบทันทีแล้ว!', 'gold');
  }

  public triggerSellMaterialOnRoadside(slotId: string, materialId: MaterialId, qty: number, customPrice: number) {
    const slot = this.state.roadside.find((s) => s.id === slotId);
    if (!slot || slot.productId || slot.materialId) return;
    const have = this.state.materials[materialId] || 0;
    const cleanQty = Math.max(1, Math.min(have, Math.round(qty)));
    if (have < cleanQty || cleanQty <= 0) {
      farmAudio.playError();
      this.cb.onToast('อุปกรณ์ในคลังไม่เพียงพอ', 'warn');
      return;
    }
    const maxPrice = MATERIALS[materialId].diamondCost * 60 * cleanQty;
    const price = Math.max(1, Math.min(maxPrice, Math.round(customPrice || maxPrice)));
    const next = have - cleanQty;
    if (next <= 0) delete this.state.materials[materialId];
    else this.state.materials[materialId] = next;

    slot.productId = null;
    slot.materialId = materialId;
    slot.qty = cleanQty;
    slot.price = price;
    slot.listedAt = this.state.simTime;
    slot.listedAtMs = Date.now();
    slot.sellsAt = this.state.simTime + 10 + cleanQty * 2;
    slot.sold = false;
    slot.buyerName = undefined;
    farmAudio.playPlace();
    this.cb.onToast(`วางขาย ${MATERIALS[materialId].name} ×${cleanQty} (${price}🪙) แล้ว`, 'gold');
    this.saveAndEmit();
  }

  private handleActionMaterialDrop(wx: number, wy: number, wz: number, seedVal: number) {
    const drop = recordFarmingActionAndRollDrop(this.state, this.activeClock.dayKey, seedVal);
    if (drop.dropped && drop.materialId) {
      farmAudio.playDropChime();
      this.spawnMaterialDropOrb(wx, wy, wz, drop.materialId);
      const def = MATERIALS[drop.materialId];
      this.addPopup(wx, wy + 0.9, wz, `+1 ${def.nameEn}!`, '#9ef0ff');
      this.cb.onToast(`+1 ${def.name} (${def.nameEn}) found! (${drop.dropsToday}/${drop.dailyCap})`, 'gold');
    } else if (drop.storageFull && drop.materialId) {
      this.cb.onToast(`ยุ้งฉางเต็ม! พลาดดรอป ${MATERIALS[drop.materialId].name}`, 'warn');
    }
  }

  private spawnMaterialDropOrb(wx: number, wy: number, wz: number, materialId: MaterialId) {
    const orb = new THREE.Group();
    const matDef = MATERIALS[materialId];
    const colorHex = new THREE.Color(matDef?.color || '#ffd166');
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.26, 0),
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.7,
        roughness: 0.2,
        metalness: 0.55,
      })
    );
    orb.add(core);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 10, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    orb.add(halo);
    const startPos = new THREE.Vector3(wx, wy + 0.35, wz);
    orb.position.copy(startPos);
    this.scene.add(orb);
    this.dropOrbs.push({
      mesh: orb,
      startPos,
      t: 0,
      duration: 1.15,
      spinSpeed: 8.5,
    });
    this.spawnBurst(wx, wy + 0.3, wz, 10, colorHex.getHex());
  }

  private updateDropOrbs(dt: number) {
    if (this.dropOrbs.length === 0) return;
    // Target top-left HUD Barn icon projected slightly in front of camera
    const ndcTarget = new THREE.Vector3(-0.78, 0.78, 0.5).unproject(this.camera);
    const dir = ndcTarget.sub(this.camera.position).normalize();
    const worldTarget = this.camera.position.clone().add(dir.multiplyScalar(9));

    for (let i = this.dropOrbs.length - 1; i >= 0; i--) {
      const orb = this.dropOrbs[i];
      orb.t += dt / orb.duration;
      if (orb.t >= 1) {
        this.scene.remove(orb.mesh);
        orb.mesh.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
            if (child.material instanceof THREE.Material) child.material.dispose();
          }
        });
        this.dropOrbs.splice(i, 1);
        continue;
      }
      const p = orb.t;
      orb.mesh.rotation.y += dt * orb.spinSpeed;
      orb.mesh.rotation.x += dt * (orb.spinSpeed * 0.55);
      if (p < 0.35) {
        // Pop up & glow so player clearly sees the dropped material!
        const hp = p / 0.35;
        const easeOut = 1 - Math.pow(1 - hp, 2);
        orb.mesh.position.set(
          orb.startPos.x,
          orb.startPos.y + easeOut * 1.45,
          orb.startPos.z
        );
        const s = 0.7 + easeOut * 0.65;
        orb.mesh.scale.setScalar(s);
      } else {
        // Smooth arc toward Barn HUD icon
        const fp = (p - 0.35) / 0.65;
        const easeIn = fp * fp;
        const peak = new THREE.Vector3(orb.startPos.x, orb.startPos.y + 1.45, orb.startPos.z);
        orb.mesh.position.lerpVectors(peak, worldTarget, easeIn);
        orb.mesh.position.y += Math.sin(fp * Math.PI) * 1.1;
        orb.mesh.scale.setScalar(Math.max(0.18, 1.35 * (1 - fp * 0.78)));
      }
    }
  }

  private syncOrderBoardVisuals() {
    if (!this.orderBoardMesh) return;
    const slips = this.orderBoardMesh.userData.orderSlips as THREE.Mesh[] | undefined;
    if (!slips || slips.length === 0) return;
    const discardedSet = new Set((this.state.discardedOrderSlots || []).map((d) => d.slotIndex));
    for (let slot = 0; slot < slips.length; slot++) {
      const mesh = slips[slot];
      if (discardedSet.has(slot)) {
        mesh.visible = false;
        continue;
      }
      const ord = this.state.orders.find((o) => o.slotIndex === slot);
      if (!ord) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (canFulfillOrder(this.state, ord)) {
        mat.color.setHex(0x86efac);
        mat.emissive.setHex(0x16a34a);
        mat.emissiveIntensity = 0.2;
      } else if (ord.isSpecial) {
        mat.color.setHex(0xfde047);
        mat.emissive.setHex(0xd97706);
        mat.emissiveIntensity = 0.22;
      } else {
        mat.color.setHex(0xfff8ea);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }
  }

  public sellOnRoadside(slotId: string, productId: ProductId, qty: number) {
    const slot = this.state.roadside.find((s) => s.id === slotId);
    if (!slot || slot.productId || slot.materialId) return;
    if ((this.state.inventory[productId] || 0) < qty || qty <= 0) {
      farmAudio.playError();
      this.cb.onToast('สินค้าในคลังไม่พอ', 'warn');
      return;
    }
    this.state.inventory[productId] = (this.state.inventory[productId] || 0) - qty;
    if (this.state.inventory[productId] === 0) delete this.state.inventory[productId];
    slot.productId = productId;
    slot.qty = qty;
    slot.price = PRODUCTS[productId].sellPrice * qty;
    slot.listedAt = this.state.simTime;
    slot.listedAtMs = Date.now();
    slot.sellsAt = this.state.simTime + 10 + qty * 2;
    slot.sold = false;
    slot.buyerName = undefined;
    farmAudio.playPlace();
    this.cb.onToast(`วางขาย ${PRODUCTS[productId].name} x${qty} แล้ว`, 'ok');
    this.saveAndEmit();
  }

  public collectRoadsideSlot(slotId: string) {
    const slot = this.state.roadside.find((s) => s.id === slotId);
    if (!slot || !slot.sold) return;
    const masteryMult = slot.productId ? getProductMasteryCoinMultiplier(this.state, slot.productId) : 1;
    const masteryBonus = masteryMult > 1 ? Math.max(1, Math.round(slot.price * (masteryMult - 1))) : 0;
    const earned = slot.price + masteryBonus;
    const autoDeducted =
      earned > 0 && this.cb.onBankAutoDeductEarnings
        ? Math.max(0, Math.min(earned, this.cb.onBankAutoDeductEarnings(earned, 'roadside')))
        : 0;
    const netEarned = Math.max(0, earned - autoDeducted);
    this.state.coins += netEarned;
    this.state.stats.coinsEarned += earned;
    slot.productId = null;
    slot.materialId = null;
    slot.qty = 0;
    slot.price = 0;
    slot.sold = false;
    farmAudio.playCoin();
    this.spawnBurst(this.roadsideMesh.position.x, 1.8, this.roadsideMesh.position.z, 12, 0xffd166);
    const bonusTag = masteryBonus > 0 ? ` (★+${masteryBonus})` : '';
    this.addPopup(
      this.roadsideMesh.position.x,
      2.3,
      this.roadsideMesh.position.z,
      autoDeducted > 0 ? `+${netEarned} (หักหนี้ -${autoDeducted})` : `+${earned} 🪙${bonusTag}`,
      autoDeducted > 0 ? '#fca5a5' : '#ffe066'
    );
    if (autoDeducted > 0) {
      this.cb.onToast(`ธนาคารหักหนี้เกินกำหนดอัตโนมัติ -${autoDeducted.toLocaleString()} เหรียญ`, 'warn');
    }
    this.saveAndEmit();
  }

  public upgradeStorage(
    storage: 'silo' | 'barn',
    method: 'coins' | 'parts' = 'coins',
    useDiamondsForMissing = false
  ) {
    const label = storage === 'silo' ? 'ยุ้งฉาง (Silo)' : 'โรงนา (Barn)';
    const res =
      method === 'parts'
        ? upgradeStorageWithParts(this.state, storage, useDiamondsForMissing)
        : upgradeStorageWithCoins(this.state, storage);
    if (!res.ok) {
      farmAudio.playError();
      this.cb.onToast(
        res.reason === 'no_diamonds'
          ? 'เพชรไม่พอสำหรับเติมส่วนที่ขาด'
          : res.reason === 'missing_parts' || res.reason === 'no_parts'
            ? `ชิ้นส่วนในยุ้งฉางไม่พอสำหรับอัปเกรด${label}`
            : 'เหรียญไม่เพียงพอ',
        'warn'
      );
      return;
    }
    farmAudio.playLevelUp();
    this.cb.onToast(`อัปเกรด${label} +${res.gain ?? 20} ช่องแล้ว! (ความจุ ${res.newCap ?? ''})`, 'gold');
    this.saveAndEmit();
  }

  public unlockZone(zoneId: ZoneId, useDiamondsForMissing = false): boolean {
    const zDef = ZONES.find((z) => z.id === zoneId);
    if (!zDef || this.state.unlockedZones.includes(zoneId)) return false;
    const res = unlockZoneWithMaterials(this.state, zoneId, useDiamondsForMissing);
    if (!res.ok) {
      farmAudio.playError();
      if (res.reason === 'need_main_roadside') {
        this.cb.onToast('ต้องปลดล็อกพื้นที่ติดถนนฝั่งฟาร์มหลักก่อน (หรือถึงเลเวล 22)', 'warn');
      } else if (res.reason === 'not_adjacent') {
        this.cb.onToast('ต้องปลดล็อกพื้นที่ที่ติดกันก่อน', 'warn');
      } else if (res.reason === 'level_locked') {
        this.cb.onToast(`ต้องถึงเลเวล ${zDef.unlockLevel} เพื่อปลดล็อก ${zDef.name}`, 'warn');
      } else if (res.reason === 'no_coins') {
        this.cb.onToast(`เหรียญไม่พอ (ต้องใช้ ${zDef.cost} เหรียญ)`, 'warn');
      } else if (res.reason === 'no_diamonds') {
        this.cb.onToast('เพชรไม่พอสำหรับปลดล็อกพื้นที่', 'warn');
      } else {
        this.cb.onToast(`ขาดเอกสารขยายที่ดินสำหรับ ${zDef.name}`, 'warn');
      }
      return false;
    }
    const center = gridToWorldCenter(
      zDef.minX,
      zDef.minZ,
      zDef.maxX - zDef.minX + 1,
      zDef.maxZ - zDef.minZ + 1
    );
    // Celebratory 3D dust & golden sparkle burst!
    this.spawnBurst(center.wx, 1.2, center.wz, 28, 0xd6c7a9);
    this.spawnBurst(center.wx, 1.8, center.wz, 26, 0xfde047);
    this.spawnBurst(center.wx, 1.5, center.wz, 18, 0x86efac);
    const expText = res.expEarned ? ` +${res.expEarned} EXP` : '';
    this.addPopup(center.wx, 2.7, center.wz, `ปลดล็อก ${zDef.name}!${expText}`, '#ffe066');
    this.rebuildZoneOverlays();
    this.rebuildAllItemMeshes();
    this.rebuildEditGridOverlay();
    this.refreshMeadowOccupancy();
    farmAudio.playLevelUp();
    if (res.unlockedDecorKind) {
      const decorName = PLACEABLES[res.unlockedDecorKind]?.name || res.unlockedDecorKind;
      this.cb.onToast(`ปลดล็อก ${zDef.name} สำเร็จ! ได้รับของตกแต่งพิเศษ: ${decorName}`, 'gold');
    } else {
      this.cb.onToast(`ปลดล็อก ${zDef.name} สำเร็จ!${expText}`, 'gold');
    }
    if (res.leveledUp && res.levelUpInfo) {
      this.cb.onLevelUp?.(res.levelUpInfo);
    }
    this.saveAndEmit();
    return true;
  }

  public adminToggleZone(zoneId: ZoneId, unlock: boolean) {
    if (zoneId === 'starter') return;
    toggleZoneForAdmin(this.state, zoneId, unlock);
    this.rebuildZoneOverlays();
    this.rebuildAllItemMeshes();
    this.rebuildEditGridOverlay();
    this.refreshMeadowOccupancy();
    const zDef = ZONES.find((z) => z.id === zoneId);
    this.cb.onToast(
      `Admin: ${unlock ? 'ปลดล็อก' : 'ล็อก'} ${zDef?.name || zoneId} แล้ว`,
      unlock ? 'gold' : 'warn'
    );
    this.saveAndEmit();
  }

  public triggerSellRoadsideCustom(
    slotId: string,
    productId: ProductId,
    qty: number,
    customPrice: number,
    advertise: boolean,
    useDiamondForAd = false
  ) {
    const res = sellOnRoadsideCustom(this.state, slotId, productId, qty, customPrice, advertise, useDiamondForAd);
    if (!res.ok) {
      farmAudio.playError();
      if (res.reason === 'level_locked') {
        this.cb.onToast('แผงขายของริมทางปลดล็อกที่เลเวล 7', 'warn');
      } else if (res.reason === 'no_diamonds') {
        this.cb.onToast('เพชรไม่พอสำหรับโฆษณา Daily Dirt', 'warn');
      } else {
        this.cb.onToast('ไม่สามารถวางขายได้ กรุณาตรวจสอบจำนวนสินค้า', 'warn');
      }
      return;
    }
    farmAudio.playPlace();
    this.cb.onToast(
      `วางขาย ${PRODUCTS[productId].name} ×${qty} ราคา ${customPrice} เหรียญ${advertise ? ' (โฆษณา Daily Dirt!)' : ''}`,
      'ok'
    );
    this.saveAndEmit();
  }

  public triggerSpeedUpPlot(itemId: string) {
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item) return;
    const res = speedUpPlot(this.state, item);
    if (!res.ok) {
      farmAudio.playError();
      this.cb.onToast(res.reason === 'no_diamonds' ? 'เพชรไม่พอสำหรับเร่งเวลา' : 'พืชโตพร้อมเก็บแล้ว', 'warn');
      return;
    }
    const pos = gridToWorldCenter(item.x, item.z, 1, 1);
    this.spawnBurst(pos.wx, 0.8, pos.wz, 14, 0x38bdf8);
    this.addPopup(pos.wx, 1.4, pos.wz, `เร่งโตทันที (-${res.cost}💎)`, '#7dd3fc');
    farmAudio.playLevelUp();
    const mesh = this.itemMeshes.get(item.id);
    if (mesh) this.syncPlotVisual(item, mesh);
    this.saveAndEmit();
  }

  public triggerSpeedUpPen(itemId: string) {
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item) return;
    const res = speedUpPen(this.state, item);
    if (!res.ok) {
      farmAudio.playError();
      this.cb.onToast(res.reason === 'no_diamonds' ? 'เพชรไม่พอสำหรับเร่งเวลา' : 'ไม่มีสัตว์ที่กำลังรอผลผลิต', 'warn');
      return;
    }
    const fp = getFootprint(item.kind, item.rotation);
    const pos = gridToWorldCenter(item.x, item.z, fp.w, fp.d);
    this.spawnBurst(pos.wx, 1.2, pos.wz, 16, 0x38bdf8);
    farmAudio.playLevelUp();
    this.cb.onToast(`เร่งผลผลิตสัตว์ ${res.count} ตัวสำเร็จ (-${res.cost}💎)`, 'gold');
    this.saveAndEmit();
  }

  public triggerSpeedUpMachine(itemId: string, jobId?: string) {
    const item = this.state.items.find((i) => i.id === itemId);
    if (!item) return;
    const res = speedUpMachineJob(this.state, item, jobId);
    if (!res.ok) {
      farmAudio.playError();
      this.cb.onToast(res.reason === 'no_diamonds' ? 'เพชรไม่พอสำหรับเร่งเวลา' : 'ไม่มีคิวที่กำลังผลิต', 'warn');
      return;
    }
    const pos = gridToWorldCenter(item.x, item.z, 2, 2);
    this.spawnBurst(pos.wx, 1.8, pos.wz, 16, 0x38bdf8);
    farmAudio.playLevelUp();
    this.cb.onToast(`เร่งคิวผลิตเสร็จทันที (-${res.cost}💎)`, 'gold');
    this.saveAndEmit();
  }

  public triggerMineExtract(tool: 'shovel' | 'dynamite' | 'tnt' | 'pickaxe') {
    const oldLevel = this.state.level;
    const res = mineExtract(this.state, tool);
    if (!res.ok) {
      farmAudio.playError();
      this.cb.onToast(
        res.reason === 'level_locked' ? 'เหมืองแร่ปลดล็อกที่เลเวล 14' : `ไม่มี ${MATERIALS[tool].name} เพียงพอ`,
        'warn'
      );
      return;
    }
    farmAudio.playClearObstacle(tool);
    this.spawnBurst(this.mineMesh.position.x, 1.5, this.mineMesh.position.z + 1.2, 20, 0xfbbf24);
    const oreSummary = Object.entries(res.ores || {})
      .map(([k, v]) => `${k.toUpperCase()}×${v}`)
      .join(', ');
    this.addPopup(
      this.mineMesh.position.x,
      2.6,
      this.mineMesh.position.z + 1.2,
      res.diamondsFound ? `+${oreSummary} +${res.diamondsFound}💎` : `+${oreSummary}`,
      '#fde047'
    );
    this.cb.onToast(
      `ขุดเหมืองได้ ${oreSummary}${res.diamondsFound ? ` และพบเพชร +${res.diamondsFound}💎!` : ''}`,
      res.diamondsFound ? 'gold' : 'ok'
    );
    if (res.leveledUp) {
      farmAudio.playLevelUp();
      this.emitLevelUpFrom(oldLevel, this.state.level);
    }
    this.saveAndEmit();
  }

  public triggerCraftLure() {
    const res = craftLure(this.state);
    if (!res.ok) {
      farmAudio.playError();
      this.cb.onToast(res.reason === 'level_locked' ? 'บ่อตกปลาปลดล็อกที่เลเวล 27' : 'เหรียญไม่พอทำเหยื่อ', 'warn');
      return;
    }
    farmAudio.playPlace();
    this.cb.onToast(`ทำเหยื่อล่อสำเร็จ! (มี ${res.lures} ชิ้น)`, 'ok');
    this.saveAndEmit();
  }

  public triggerFishAtLake() {
    const oldLevel = this.state.level;
    const res = fishAtLake(this.state);
    if (!res.ok) {
      farmAudio.playError();
      const msg =
        res.reason === 'level_locked'
          ? 'บ่อตกปลาปลดล็อกที่เลเวล 27'
          : res.reason === 'barn_full'
            ? 'โรงนาเต็มแล้ว!'
            : 'ไม่มีเหยื่อล่อ กรุณาทำเหยื่อก่อน';
      this.cb.onToast(msg, 'warn');
      return;
    }
    farmAudio.playAnimal('fish');
    this.spawnBurst(this.fishingDockMesh.position.x - 1.2, 0.8, this.fishingDockMesh.position.z, 16, 0x38bdf8);
    this.cb.onToast(`ตกปลาสดได้ +${res.qty} ตัว!`, 'gold');
    if (res.leveledUp) {
      farmAudio.playLevelUp();
      this.emitLevelUpFrom(oldLevel, this.state.level);
    }
    this.saveAndEmit();
  }

  public triggerServeTown(building: 'grocery' | 'diner') {
    const oldLevel = this.state.level;
    const res = serveTownVisitor(this.state, building);
    if (!res.ok) {
      farmAudio.playError();
      const msg =
        res.reason === 'level_locked'
          ? 'เมืองริมทะเลปลดล็อกที่เลเวล 34'
          : building === 'grocery'
            ? 'ต้องใช้ขนมปัง (Bread) ×1'
            : 'ต้องใช้น้ำแอปเปิล (Apple Juice) ×1';
      this.cb.onToast(msg, 'warn');
      return;
    }
    farmAudio.playCoin();
    this.spawnBurst(this.townStationMesh.position.x, 1.8, this.townStationMesh.position.z, 20, 0xfbbf24);
    this.cb.onToast(`เสิร์ฟลูกค้าเมืองริมทะเลสำเร็จ! +${res.coins} เหรียญ +${res.exp} EXP`, 'gold');
    if (res.leveledUp) {
      farmAudio.playLevelUp();
      this.emitLevelUpFrom(oldLevel, this.state.level);
    }
    this.saveAndEmit();
  }

  public triggerHireTom(mode: 'trial' | 'day') {
    const res = hireTom(this.state, mode);
    if (!res.ok) {
      farmAudio.playError();
      this.cb.onToast('เพชรไม่พอสำหรับจ้าง Tom', 'warn');
      return;
    }
    farmAudio.playLevelUp();
    this.cb.onToast(mode === 'trial' ? 'จ้าง Tom ทดลอง 1 ชม. สำเร็จ!' : 'จ้าง Tom 24 ชม. สำเร็จ!', 'gold');
    this.saveAndEmit();
  }

  public triggerFetchWithTom(target: { materialId?: import('./types').MaterialId; productId?: ProductId }) {
    const res = fetchWithTom(this.state, target);
    if (!res.ok) {
      farmAudio.playError();
      this.cb.onToast(
        res.reason === 'cooldown' ? 'Tom กำลังพักเหนื่อย กรุณารอรอบถัดไป' : 'กรุณาจ้าง Tom ก่อนใช้งาน',
        'warn'
      );
      return;
    }
    farmAudio.playCoin();
    this.cb.onToast('Tom หาของราคาพิเศษกลับมาให้แล้ว!', 'gold');
    this.saveAndEmit();
  }

  public triggerAcceptTomOffer() {
    const res = acceptTomOffer(this.state);
    if (!res.ok) {
      farmAudio.playError();
      this.cb.onToast(res.reason === 'no_coins' ? 'เหรียญไม่พอซื้อข้อเสนอจาก Tom' : 'พื้นที่เก็บไม่พอ', 'warn');
      return;
    }
    farmAudio.playCoin();
    this.cb.onToast('ซื้อของจาก Tom สำเร็จ!', 'gold');
    this.saveAndEmit();
  }

  public triggerDismissTomOffer() {
    dismissTomOffer(this.state);
    this.saveAndEmit();
  }

  private isSafeMysteryBoxSpot(wx: number, wz: number): boolean {
    // Keep away from west koi pond water basin & fishing dock
    const pondDx = (wx - -22.5) / 5.9;
    const pondDz = (wz - -2.5) / 7.8;
    if (pondDx * pondDx + pondDz * pondDz < 1.0) return false;
    if (Math.hypot(wx - -17.0, wz - -2.5) < 2.4) return false;
    // Keep away from roadside stand, order board, truck driveway, mine & town station
    if (this.roadsideMesh && Math.hypot(wx - this.roadsideMesh.position.x, wz - this.roadsideMesh.position.z) < 2.6) return false;
    if (this.bankKioskMesh && Math.hypot(wx - this.bankKioskMesh.position.x, wz - this.bankKioskMesh.position.z) < 2.8) return false;
    if (this.orderBoardMesh && Math.hypot(wx - this.orderBoardMesh.position.x, wz - this.orderBoardMesh.position.z) < 2.2) return false;
    if (this.mineMesh && Math.hypot(wx - this.mineMesh.position.x, wz - this.mineMesh.position.z) < 3.6) return false;
    if (this.townStationMesh && Math.hypot(wx - this.townStationMesh.position.x, wz - this.townStationMesh.position.z) < 4.6) return false;

    const { gx, gz } = worldToGridTile(wx, wz);
    // If inside the farm tile grid, must be inside an unlocked zone
    if (gx >= 0 && gx < GRID_W && gz >= 0 && gz < GRID_H) {
      const z = getZoneAt(gx, gz);
      if (z && !this.state.unlockedZones.includes(z)) return false;
    }

    // Must not overlap any placed building, crop plot, pen, machine, or decor (+clearance)
    const pad = 0.75 * TILE_SIZE;
    for (const item of this.state.items) {
      const fp = getFootprint(item.kind, item.rotation);
      const minX = FARM_ORIGIN_X + item.x * TILE_SIZE - pad;
      const maxX = FARM_ORIGIN_X + (item.x + fp.w) * TILE_SIZE + pad;
      const minZ = FARM_ORIGIN_Z + item.z * TILE_SIZE - pad;
      const maxZ = FARM_ORIGIN_Z + (item.z + fp.d) * TILE_SIZE + pad;
      if (wx >= minX && wx <= maxX && wz >= minZ && wz <= maxZ) {
        return false;
      }
    }
    return true;
  }

  private pickSafeMysteryBoxSpot(avoidIndex?: number): { idx: number; pos: [number, number] } {
    const validIndices: number[] = [];
    for (let i = 0; i < this.mysteryBoxSpots.length; i++) {
      const [sx, sz] = this.mysteryBoxSpots[i];
      if (this.isSafeMysteryBoxSpot(sx, sz)) {
        validIndices.push(i);
      }
    }
    const pool = validIndices.length > 0 ? validIndices : [6, 7, 8]; // South perimeter grassy verge guaranteed clear
    const filtered =
      pool.length > 1 && avoidIndex !== undefined ? pool.filter((i) => i !== avoidIndex) : pool;
    const chosenIdx = filtered[Math.floor(Math.random() * filtered.length)];
    return { idx: chosenIdx, pos: this.mysteryBoxSpots[chosenIdx] };
  }

  private despawnMysteryBox() {
    if (!this.mysteryBoxMesh) return;
    const mesh = this.mysteryBoxMesh;
    this.mysteryBoxMesh = null;
    mesh.visible = false;
    delete mesh.userData.special;
    mesh.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry?.dispose?.();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((mat) => mat?.dispose?.());
        } else {
          obj.material?.dispose?.();
        }
      }
    });
    if (mesh.parent) {
      mesh.parent.remove(mesh);
    } else {
      this.scene.remove(mesh);
    }
    this.mysteryBoxSparkleTimer = 0;
  }

  private ensureMysteryBoxSpawned(forceRelocate = false) {
    if (this.isVisitingFriend || this.mysteryBoxIsOpening) return;
    const quota = getMysteryBoxRemainingFree(this.state, Date.now());
    if (quota.remaining <= 0) {
      this.despawnMysteryBox();
      return;
    }
    if (this.mysteryBoxMesh && !forceRelocate) {
      // Verify current spot is still safe after player placement/edits
      const cur = this.mysteryBoxMesh.position;
      if (this.isSafeMysteryBoxSpot(cur.x, cur.z)) return;
    }
    const avoid = forceRelocate ? this.state.mysteryBoxSpotIndex : undefined;
    const picked = this.pickSafeMysteryBoxSpot(avoid);
    this.state.mysteryBoxSpotIndex = picked.idx;

    if (!this.mysteryBoxMesh) {
      this.mysteryBoxMesh = buildMysteryToolbox(this.mats);
      this.scene.add(this.mysteryBoxMesh);
    }
    this.mysteryBoxMesh.userData.special = 'mystery_box';
    this.mysteryBoxMesh.visible = true;
    this.mysteryBoxMesh.position.set(picked.pos[0], 0.04, picked.pos[1]);
    this.mysteryBoxMesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
  }

  private updateMysteryBox(dt: number) {
    if (this.isVisitingFriend) {
      if (this.mysteryBoxMesh) this.despawnMysteryBox();
      return;
    }

    const now = Date.now();
    // Periodically check Uncle Mhom-Maem reverse roadside shop buyer bot
    this.uncleBuyerCheckTimer += dt;
    if (this.uncleBuyerCheckTimer >= 5.0) {
      this.uncleBuyerCheckTimer = 0;
      const bought = checkUncleAutoBuyRoadside(this.state, now);
      if (bought.bought) {
        farmAudio.playCoin();
        this.cb.onToast(
          `ลุงมอมแมมช่วยซื้อ ${bought.itemLabel || 'สินค้า'} ที่แผงขายริมทางของคุณแล้ว (+${bought.price || 0}🪙)`,
          'gold'
        );
        this.saveAndEmit();
      }
    }

    const prevOpened = this.state.mysteryBoxQuota?.openedToday ?? 0;
    const prevResetTime = this.state.mysteryBoxQuota?.mysteryBoxNextResetTime ?? 0;
    const prevDayKey = this.state.mysteryBoxQuota?.dayKey || '';
    const quota = getMysteryBoxRemainingFree(this.state, now);
    const nextQ = this.state.mysteryBoxQuota;
    const dayKey = nextQ?.dayKey || '';
    const didRollover =
      (this.mysteryBoxLastDayKey && this.mysteryBoxLastDayKey !== dayKey) ||
      (prevDayKey && prevDayKey !== dayKey) ||
      (prevResetTime > 0 && now >= prevResetTime && nextQ && nextQ.mysteryBoxNextResetTime !== prevResetTime) ||
      (prevOpened > 0 && quota.used === 0);
    if (didRollover) {
      this.saveAndEmit();
    }
    this.mysteryBoxLastDayKey = dayKey;

    if (quota.remaining <= 0) {
      if (this.mysteryBoxMesh) this.despawnMysteryBox();
      return;
    }

    if (!this.mysteryBoxMesh) {
      if (!this.mysteryBoxIsOpening) {
        this.ensureMysteryBoxSpawned();
      }
      return;
    }

    const ringMat = this.mysteryBoxMesh.userData.glowRingMat as THREE.MeshBasicMaterial | undefined;
    const ring = this.mysteryBoxMesh.userData.glowRing as THREE.Mesh | undefined;
    const bodyMat = this.mysteryBoxMesh.userData.bodyMat as THREE.MeshStandardMaterial | undefined;
    const t = this.elapsedClock;

    // Lively bounce + gentle sway + pulsing glow ring + golden sparkles
    const bounce = Math.abs(Math.sin(t * 2.35)) * 0.14;
    this.mysteryBoxMesh.position.y = 0.03 + bounce;
    this.mysteryBoxMesh.rotation.z = Math.sin(t * 3.1) * 0.045;
    if (ringMat) {
      ringMat.opacity = 0.45 + Math.sin(t * 4.0) * 0.25;
      ringMat.color.setHex(0xfde047);
    }
    if (ring) {
      const s = 0.94 + Math.sin(t * 3.4) * 0.12;
      ring.scale.set(s, s, 1);
    }
    if (bodyMat) {
      bodyMat.emissiveIntensity = 0.28 + Math.sin(t * 3.2) * 0.12;
    }
    this.mysteryBoxSparkleTimer += dt;
    if (this.mysteryBoxSparkleTimer >= 1.15) {
      this.mysteryBoxSparkleTimer = 0;
      const p = this.mysteryBoxMesh.position;
      this.spawnBurst(p.x, 0.55, p.z, 5, Math.random() < 0.5 ? 0xfde047 : 0xffffff);
    }
  }

  public syncMysteryBoxResetIfDue() {
    const prevOpened = this.state.mysteryBoxQuota?.openedToday;
    const prevResetTime = this.state.mysteryBoxQuota?.mysteryBoxNextResetTime;
    const q = syncMysteryBoxQuota(this.state, Date.now());
    if (q.openedToday !== prevOpened || q.mysteryBoxNextResetTime !== prevResetTime) {
      this.mysteryBoxLastDayKey = q.dayKey;
      if (!this.isVisitingFriend) {
        this.ensureMysteryBoxSpawned();
      }
      this.saveAndEmit();
    }
  }

  public releaseMysteryBoxLock() {
    this.mysteryBoxIsOpening = false;
    this.mysteryBoxExecuting = false;
    if (!this.isVisitingFriend) {
      this.ensureMysteryBoxSpawned();
    }
  }

  public triggerOpenMysteryBox() {
    if (this.isVisitingFriend || this.mysteryBoxIsOpening || !this.mysteryBoxMesh) return;
    const quota = getMysteryBoxRemainingFree(this.state, Date.now());
    if (quota.remaining <= 0) {
      this.despawnMysteryBox();
      this.cb.onToast(
        `You have opened all ${quota.limit} mystery boxes for today. Come back tomorrow!`,
        'warn'
      );
      farmAudio.playError();
      this.saveAndEmit();
      return;
    }

    // Lock interaction immediately so double-clicking cannot trigger duplicate rewards
    this.mysteryBoxIsOpening = true;
    if (this.cb.onOpenMysteryBox) {
      farmAudio.playClick();
      this.cb.onOpenMysteryBox();
      return;
    }
    this.executeOpenMysteryBox(false);
    this.releaseMysteryBoxLock();
  }

  public executeOpenMysteryBox(useDiamonds = false): MysteryBoxRewardResult {
    const quotaCheck = getMysteryBoxRemainingFree(this.state, Date.now());
    if (this.mysteryBoxExecuting) {
      return {
        ok: false,
        reason: 'daily_limit',
        diamonds: 0,
        coins: 0,
        vouchers: 0,
        rarity: 'common',
        usedToday: quotaCheck.used,
        dailyLimit: quotaCheck.limit,
        remainingFree: quotaCheck.remaining,
      };
    }

    this.mysteryBoxExecuting = true;
    try {
      const result = openMysteryBoxWithQuota(this.state, { useDiamonds });
      if (!result.ok) {
        if (result.reason === 'daily_limit') {
          this.despawnMysteryBox();
          this.cb.onToast(
            `You have opened all ${result.dailyLimit} mystery boxes for today. Come back tomorrow!`,
            'warn'
          );
        } else if (result.reason === 'no_diamonds') {
          this.cb.onToast('เพชรไม่พอสำหรับเปิดกล่องเพิ่ม', 'warn');
        }
        farmAudio.playError();
        this.saveAndEmit();
        return result;
      }

      const burstPos = this.mysteryBoxMesh
        ? this.mysteryBoxMesh.position.clone()
        : new THREE.Vector3(0, 0.5, 0);
      const burstColor =
        result.rarity === 'epic' ? 0x7dd3fc : result.rarity === 'rare' ? 0xfbbf24 : 0xfde047;
      this.spawnBurst(burstPos.x, 0.85, burstPos.z, 26, burstColor);

      // Cleanly despawn the opened box mesh/collider immediately from scene
      this.despawnMysteryBox();

      if (result.rarity === 'epic' || result.diamonds > 0) {
        farmAudio.playLevelUp();
      } else {
        farmAudio.playRewardFanfare();
        farmAudio.playDropChime();
      }

      if (result.diamonds > 0) {
        this.addPopup(burstPos.x, 1.6, burstPos.z, `+${result.diamonds} 💎`, '#7dd3fc');
        this.cb.onToast(
          `กล่องลึกลับ! ได้เพชร +${result.diamonds}💎 (เปิดฟรีเหลือ ${result.remainingFree}/${result.dailyLimit})`,
          'gold'
        );
      } else if (result.vouchers > 0) {
        this.addPopup(burstPos.x, 1.6, burstPos.z, `+${result.vouchers} Voucher`, '#f9a8d4');
        this.cb.onToast(
          `กล่องลึกลับ! ได้ Voucher ×${result.vouchers} (เปิดฟรีเหลือ ${result.remainingFree}/${result.dailyLimit})`,
          'gold'
        );
      } else if (result.materialId) {
        const mName = MATERIALS[result.materialId].name;
        this.addPopup(burstPos.x, 1.6, burstPos.z, `+1 ${mName}`, '#fde047');
        this.cb.onToast(
          `กล่องลึกลับ! ได้ ${mName} ×1 (เปิดฟรีเหลือ ${result.remainingFree}/${result.dailyLimit})`,
          'gold'
        );
      } else {
        this.addPopup(burstPos.x, 1.6, burstPos.z, `+${result.coins} เหรียญ`, '#ffe066');
        this.cb.onToast(
          `กล่องลึกลับ! ได้ +${result.coins} เหรียญ (เปิดฟรีเหลือ ${result.remainingFree}/${result.dailyLimit})`,
          'gold'
        );
      }

      // Advance spot index so next spawned box appears in a fresh safe location
      this.state.mysteryBoxSpotIndex = this.pickSafeMysteryBoxSpot(this.state.mysteryBoxSpotIndex).idx;
      this.saveAndEmit();
      return result;
    } finally {
      this.mysteryBoxExecuting = false;
      this.mysteryBoxIsOpening = false;
    }
  }

  public adminResetMysteryBoxQuota() {
    resetMysteryBoxQuota(this.state, Date.now());
    this.mysteryBoxIsOpening = false;
    this.mysteryBoxExecuting = false;
    this.ensureMysteryBoxSpawned(true);
    if (this.mysteryBoxMesh) {
      const p = this.mysteryBoxMesh.position;
      this.spawnBurst(p.x, 0.85, p.z, 22, 0xfde047);
    }
    farmAudio.playDropChime();
    this.cb.onToast('Admin: รีเซ็ตโควตากล่องแดงลึกลับวันนี้เรียบร้อย!', 'gold');
    this.saveAndEmit();
  }

  public adminForceSpawnMysteryBox() {
    resetMysteryBoxQuota(this.state, Date.now());
    this.mysteryBoxIsOpening = false;
    this.mysteryBoxExecuting = false;
    this.ensureMysteryBoxSpawned(true);
    if (this.mysteryBoxMesh) {
      const p = this.mysteryBoxMesh.position;
      this.spawnBurst(p.x, 1.0, p.z, 28, 0xef4444);
    }
    farmAudio.playDropChime();
    this.saveAndEmit();
  }

  public adminInstantFinishAll() {
    const res = adminInstantFinishAllTimers(this.state, Date.now());
    this.rebuildAllItemMeshes();
    this.spawnBurst(0, 2.0, 0, 26, 0xfde047);
    farmAudio.playLevelUp();
    this.saveAndEmit();
    return res;
  }

  public adminClearAllDebris() {
    const removed = adminClearAllDebris(this.state);
    this.rebuildAllItemMeshes();
    this.spawnBurst(0, 1.5, 0, 24, 0x86efac);
    farmAudio.playDropChime();
    this.saveAndEmit();
    return removed;
  }

  public adminFillAllMachines() {
    const filled = adminFillAllMachines(this.state);
    this.rebuildAllItemMeshes();
    this.spawnBurst(0, 1.8, 0, 20, 0x38bdf8);
    farmAudio.playDropChime();
    this.saveAndEmit();
    return filled;
  }

  public adminInjectItem(target: {
    kind: 'product' | 'material' | 'ore' | 'lure' | 'placeable';
    id: string;
    qty: number;
    storage?: 'auto' | 'barn' | 'silo' | 'decor';
  }) {
    const res = adminInjectItem(this.state, target);
    if (res.ok) {
      farmAudio.playDropChime();
      this.saveAndEmit();
    }
    return res;
  }

  public adminEditPlayerStats(patch: {
    level?: number;
    exp?: number;
    coins?: number;
    diamonds?: number;
    barnCapacity?: number;
    siloCapacity?: number;
  }) {
    if (patch.level !== undefined && Number.isFinite(patch.level)) {
      this.state.level = Math.max(1, Math.min(500, Math.round(patch.level)));
    }
    if (patch.exp !== undefined && Number.isFinite(patch.exp)) {
      this.state.exp = Math.max(0, Math.round(patch.exp));
    }
    if (patch.coins !== undefined && Number.isFinite(patch.coins)) {
      this.state.coins = Math.max(0, Math.round(patch.coins));
    }
    if (patch.diamonds !== undefined && Number.isFinite(patch.diamonds)) {
      this.state.diamonds = Math.max(0, Math.round(patch.diamonds));
    }
    if (patch.barnCapacity !== undefined && Number.isFinite(patch.barnCapacity)) {
      this.state.barnCapacity = Math.max(25, Math.min(10000, Math.round(patch.barnCapacity)));
    }
    if (patch.siloCapacity !== undefined && Number.isFinite(patch.siloCapacity)) {
      this.state.siloCapacity = Math.max(25, Math.min(10000, Math.round(patch.siloCapacity)));
    }
    this.saveAndEmit();
  }

  public adminImportFullState(nextState: SaveState) {
    this.state = nextState;
    this.setSelectedItem(null);
    this.rebuildZoneOverlays();
    this.rebuildAllItemMeshes();
    this.saveAndEmit();
  }

  public setEconomyConfig(cfg: GlobalEconomyConfig) {
    const saved = saveGlobalEconomyConfig(cfg);
    this.state.economyConfig = saved;
    if (saved.unlockAllAreasOverride) {
      unlockAllAreasForAdmin(this.state);
      this.rebuildZoneOverlays();
    }
    if (!saved.worldTimeFrozen) {
      this.frozenLightingTime = null;
    }
    this.saveAndEmit();
  }

  public adminUnlockAllAreas() {
    unlockAllAreasForAdmin(this.state);
    this.rebuildZoneOverlays();
    this.rebuildAllItemMeshes();
    this.rebuildEditGridOverlay();
    this.refreshMeadowOccupancy();
    farmAudio.playLevelUp();
    this.spawnBurst(0, 2.2, 0, 32, 0x86efac);
    this.cb.onToast('Admin: ปลดล็อกทุกพื้นที่และโซนพิเศษเรียบร้อย!', 'gold');
    this.saveAndEmit();
  }

  private disposeStudioPreviewModels() {
    while (this.studioPreviewGroup.children.length > 0) {
      this.studioPreviewGroup.remove(this.studioPreviewGroup.children[0]);
    }
    this.studioBuiltModels.forEach((b) => b.dispose());
    this.studioBuiltModels = [];
  }

  public rebuildStudioPreviewMeshes() {
    this.disposeStudioPreviewModels();
    // Also refresh any real placed studio:<assetId> items so edits reflect live!
    for (const item of this.state.items) {
      if (isStudioPlaceableKind(item.kind)) {
        this.createOrReplaceItemMesh(item);
      }
    }
    const placements = loadStudioFarmPlacements();
    if (placements.length === 0) return;
    const library = loadStudioAssets();
    const byId = new Map(library.map((a) => [a.id, a]));
    for (const p of placements) {
      const asset = byId.get(p.assetId);
      if (!asset) continue;
      const built = this.buildStudioAssetRenderGroup(asset);
      const center = gridToWorldCenter(p.gx, p.gz, asset.meta.footprint[0], asset.meta.footprint[1]);
      built.group.position.set(center.wx, 0.02, center.wz);
      built.group.rotation.y = THREE.MathUtils.degToRad(p.rotationDeg || 0);
      built.group.scale.setScalar(p.scale || 1);
      built.group.userData.studioPlacementId = p.id;
      this.studioPreviewGroup.add(built.group);
      this.studioBuiltModels.push(built);
    }
  }

  private buildStudioAssetRenderGroup(asset: StudioAsset): StudioBuiltModel {
    if (asset.externalModel) {
      const extMeta = asset.externalModel;
      const cached = getCachedExternalModel(extMeta.storageKey);
      if (cached) {
        const { wrapper, materials } = applyExternalModelPresentation(cached, extMeta);
        return {
          group: wrapper,
          partMeshes: new Map(),
          animatedEntries: [],
          pointLights: [],
          triangleCount: extMeta.triangles,
          dispose: () => {
            materials.forEach((m) => m.dispose());
          },
        };
      }
      void ensureExternalModelLoaded(extMeta.storageKey);
      const phGroup = new THREE.Group();
      const phGeo = new THREE.BoxGeometry(
        Math.max(0.4, extMeta.fittedSize[0]),
        Math.max(0.4, extMeta.fittedSize[1]),
        Math.max(0.4, extMeta.fittedSize[2])
      );
      const phMat = new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        transparent: true,
        opacity: 0.45,
        roughness: 0.7,
      });
      const phMesh = new THREE.Mesh(phGeo, phMat);
      phMesh.position.y = Math.max(0.4, extMeta.fittedSize[1]) / 2;
      phGroup.add(phMesh);
      return {
        group: phGroup,
        partMeshes: new Map(),
        animatedEntries: [],
        pointLights: [],
        triangleCount: extMeta.triangles,
        dispose: () => {
          phGeo.dispose();
          phMat.dispose();
        },
      };
    }
    return buildStudioThreeGroup(asset);
  }

  private updateStudioPreviewAnimations(dt: number) {
    if (this.studioBuiltModels.length === 0 && this.studioItemBuiltModels.size === 0) return;
    const t = this.elapsedClock;
    const tickBuilt = (built: StudioBuiltModel) => {
      for (const entry of built.animatedEntries) {
        if (entry.anim.spinX) entry.mesh.rotation.x += entry.anim.spinX * dt;
        if (entry.anim.spinY) entry.mesh.rotation.y += entry.anim.spinY * dt;
        if (entry.anim.spinZ) entry.mesh.rotation.z += entry.anim.spinZ * dt;
        if (entry.anim.bobAmp && entry.anim.bobAmp > 0) {
          entry.mesh.position.y =
            entry.baseY + Math.sin(t * (entry.anim.bobSpeed || 2.2)) * entry.anim.bobAmp;
        }
        if (entry.anim.pulseAmp && entry.anim.pulseAmp > 0) {
          const pulse = 1 + Math.sin(t * (entry.anim.bobSpeed || 2.6)) * entry.anim.pulseAmp;
          entry.mesh.scale.set(
            entry.baseScale.x * pulse,
            entry.baseScale.y * pulse,
            entry.baseScale.z * pulse
          );
        }
      }
    };
    for (const built of this.studioBuiltModels) {
      tickBuilt(built);
    }
    this.studioItemBuiltModels.forEach(tickBuilt);
  }

  public adminSpawnStudioAsset(asset: StudioAsset): { ok: boolean; msg: string } {
    const occupied = new Set<string>();
    for (const it of this.state.items) {
      const fp = getFootprint(it.kind, it.rotation);
      for (let dz = 0; dz < fp.d; dz++) {
        for (let dx = 0; dx < fp.w; dx++) {
          occupied.add(`${it.x + dx},${it.z + dz}`);
        }
      }
    }
    const existingPlacements = loadStudioFarmPlacements();
    for (const p of existingPlacements) {
      occupied.add(`${p.gx},${p.gz}`);
    }
    let targetGx = 9;
    let targetGz = 13;
    let found = false;
    for (let r = 0; r <= 8 && !found; r++) {
      for (let dz = -r; dz <= r && !found; dz++) {
        for (let dx = -r; dx <= r && !found; dx++) {
          const gx = 9 + dx;
          const gz = 12 + dz;
          if (gx < 1 || gx >= GRID_W - 1 || gz < 1 || gz >= GRID_H - 1) continue;
          if (!occupied.has(`${gx},${gz}`)) {
            targetGx = gx;
            targetGz = gz;
            found = true;
          }
        }
      }
    }
    addStudioFarmPlacement(asset.id, targetGx, targetGz, 0, 1);
    this.rebuildStudioPreviewMeshes();
    const pos = gridToWorldCenter(targetGx, targetGz, asset.meta.footprint[0], asset.meta.footprint[1]);
    this.spawnBurst(pos.wx, 1.0, pos.wz, 22, 0xfde047);
    farmAudio.playDropChime();
    return {
      ok: true,
      msg: `วาง "${asset.meta.nameTh}" ทดสอบในฟาร์มช่อง (${targetGx}, ${targetGz}) แล้ว!`,
    };
  }

  public adminUpdateStudioPlacement(
    placementId: string,
    patch: Partial<Pick<StudioFarmPlacement, 'gx' | 'gz' | 'rotationDeg' | 'scale'>>
  ) {
    updateStudioFarmPlacement(placementId, patch);
    this.rebuildStudioPreviewMeshes();
  }

  public adminRemoveStudioPlacement(placementId: string) {
    removeStudioFarmPlacement(placementId);
    this.rebuildStudioPreviewMeshes();
  }

  public adminFocusStudioPlacement(placementId: string) {
    const p = loadStudioFarmPlacements().find((it) => it.id === placementId);
    if (!p) return;
    const pos = gridToWorldCenter(p.gx, p.gz, 1, 1);
    this.controls.target.set(pos.wx, 0.8, pos.wz);
    this.camera.position.set(pos.wx + 5.5, 6.5, pos.wz + 6.5);
    this.controls.update();
    this.spawnBurst(pos.wx, 1.2, pos.wz, 14, 0x38bdf8);
  }

  public adminClearStudioAssets() {
    clearStudioFarmPlacements();
    this.disposeStudioPreviewModels();
  }

  public adminAdjustResources(delta: {
    coins?: number;
    diamonds?: number;
    exp?: number;
    level?: number;
    materials?: Partial<Record<import('./types').MaterialId, number>>;
  }) {
    if (typeof delta.coins === 'number') {
      this.state.coins = Math.max(0, Math.round(this.state.coins + delta.coins));
    }
    if (typeof delta.diamonds === 'number') {
      this.state.diamonds = Math.max(0, Math.round((this.state.diamonds || 0) + delta.diamonds));
    }
    if (typeof delta.level === 'number' && delta.level >= 1) {
      this.state.level = Math.min(200, Math.round(delta.level));
    }
    if (typeof delta.exp === 'number' && delta.exp !== 0) {
      if (delta.exp > 0) addExp(this.state, delta.exp);
      else this.state.exp = Math.max(0, this.state.exp + delta.exp);
    }
    if (delta.materials) {
      for (const [k, v] of Object.entries(delta.materials)) {
        const mid = k as import('./types').MaterialId;
        const cur = this.state.materials[mid] || 0;
        const next = Math.max(0, cur + Math.round(v || 0));
        if (next === 0) delete this.state.materials[mid];
        else this.state.materials[mid] = next;
      }
    }
    this.saveAndEmit();
  }

  public applyBankWalletDelta(deltaCoins: number, deltaDiamonds = 0): boolean {
    const nextCoins = Math.round(this.state.coins + deltaCoins);
    const nextDiamonds = Math.round((this.state.diamonds || 0) + deltaDiamonds);
    if (nextCoins < 0 || nextDiamonds < 0) return false;
    this.state.coins = nextCoins;
    this.state.diamonds = nextDiamonds;
    this.saveAndEmit();
    return true;
  }

  public sellEconomyItem(params: {
    itemKind: 'product' | 'material';
    itemId: string;
    quantity: number;
    rewardType: 'coins' | 'diamonds';
    rewardAmount: number;
  }): boolean {
    const qty = Math.max(1, Math.floor(params.quantity));
    if (params.itemKind === 'product') {
      const pid = params.itemId as ProductId;
      const owned = this.state.inventory[pid] || 0;
      if (owned < qty) return false;
      const left = owned - qty;
      if (left <= 0) delete this.state.inventory[pid];
      else this.state.inventory[pid] = left;
    } else {
      const mid = params.itemId as MaterialId;
      const owned = this.state.materials[mid] || 0;
      if (owned < qty) return false;
      const left = owned - qty;
      if (left <= 0) delete this.state.materials[mid];
      else this.state.materials[mid] = left;
    }
    const reward = Math.max(0, Math.round(params.rewardAmount));
    if (params.rewardType === 'coins') {
      this.state.coins += reward;
      this.state.stats.coinsEarned += reward;
    } else {
      this.state.diamonds = (this.state.diamonds || 0) + reward;
    }
    farmAudio.playCoin();
    this.saveAndEmit();
    return true;
  }

  public exportLayout(): string {
    return exportLayoutJson(this.state);
  }

  public importLayout(raw: string): { ok: boolean; error?: string } {
    const res = parseAndValidateLayoutJson(raw, this.state.unlockedZones);
    if (!res.ok) return { ok: false, error: res.error };
    this.state.items = res.items;
    this.rebuildAllItemMeshes();
    this.setSelectedItem(null);
    farmAudio.playLevelUp();
    this.cb.onToast('โหลดเลย์เอาต์ฟาร์มสำเร็จ!', 'gold');
    this.saveAndEmit();
    return { ok: true };
  }

  public resetFarm() {
    this.state = createInitialSaveState();
    this.setSelectedItem(null);
    this.rebuildZoneOverlays();
    this.rebuildAllItemMeshes();
    this.saveAndEmit();
    this.cb.onToast('รีเซ็ตฟาร์มเรียบร้อย', 'ok');
  }

  // ---------- TRUCK ----------

  private startTruckTrip() {
    this.truckTripActive = true;
    this.truckTripT = 0;
    const cargo = this.truckGroup.userData.cargo as THREE.Group | undefined;
    if (cargo) cargo.visible = true;
    const rewardStack = this.truckGroup.userData.rewardStack as THREE.Group | undefined;
    if (rewardStack) rewardStack.visible = false;
  }

  private updateTruck(dt: number) {
    const roadZ = FARM_ORIGIN_Z + GRID_H_MAIN * TILE_SIZE + TILE_SIZE;
    const homeX = 5.4;
    const nowMs = Date.now();

    // Periodically refresh expired order discard slots & board slip highlights
    if (nowMs - this.lastOrderSyncMs > 1000) {
      this.lastOrderSyncMs = nowMs;
      const refreshed = refreshExpiredOrderSlots(this.state, nowMs);
      const becameReady = syncTruckQueueStatus(this.state, nowMs);
      this.syncOrderBoardVisuals();
      if (becameReady) {
        farmAudio.playDropChime();
        this.spawnBurst(homeX, 1.7, roadZ - 0.1, 20, 0xffd166);
        this.addPopup(homeX, 2.5, roadZ - 0.1, 'รถกระบะกลับมาแล้ว! กดรับรางวัล', '#ffe066');
        this.cb.onToast('รถกระบะส่งของกลับมาแล้ว! คลิกที่รถหรือกองกล่องทองเพื่อรับรางวัล', 'gold');
      }
      if (refreshed > 0 || becameReady) {
        this.saveAndEmit();
      }
    }

    const q = ensureTruckQueue(this.state);
    const cargo = this.truckGroup.userData.cargo as THREE.Group | undefined;
    const rewardStack = this.truckGroup.userData.rewardStack as THREE.Group | undefined;
    const wheels = (this.truckGroup.userData.wheels as THREE.Object3D[]) || [];

    const isAway = q.pendingOrders > 0 && !q.readyToCollect && nowMs < q.returnsAtMs;
    if (!isAway) {
      this.truckTripActive = false;
      this.truckTripT = 0;
      if (cargo) cargo.visible = false;
      if (rewardStack) {
        const showStack = q.pendingOrders > 0 && q.readyToCollect;
        rewardStack.visible = showStack;
        if (showStack) {
          rewardStack.position.y = 2.02 + Math.sin(this.elapsedClock * 4.2) * 0.16;
          rewardStack.rotation.y += dt * 1.9;
        }
      }

      let hopY = 0;
      if (this.truckBounceT >= 0) {
        this.truckBounceT += dt * 4.5;
        if (this.truckBounceT >= 1) {
          this.truckBounceT = -1;
          this.truckGroup.rotation.z = 0;
        } else {
          const decay = 1 - this.truckBounceT;
          hopY = Math.abs(Math.sin(this.truckBounceT * Math.PI * 2)) * 0.16 * decay;
          this.truckGroup.rotation.z = Math.sin(this.truckBounceT * Math.PI * 4) * 0.03 * decay;
        }
      } else {
        this.truckGroup.rotation.z = 0;
      }
      this.truckGroup.position.set(homeX, 0.065 + Math.sin(this.elapsedClock * 11) * 0.004 + hopY, roadZ - 0.1);
      return;
    }

    // Authentic 3-phase round trip from exact timestamps:
    // 0.00–0.33: driving out (~4s), 0.33–0.66: off-screen (~4s), 0.66–1.00: returning (~4s)
    const dur = Math.max(800, q.durationMs || 12000);
    const pTotal = Math.max(0, Math.min(1, (nowMs - q.departedAtMs) / dur));
    this.truckTripActive = true;
    this.truckTripT = pTotal;
    if (rewardStack) rewardStack.visible = false;

    const rollSpeed = pTotal < 0.34 ? 12 + pTotal * 14 : 15 * (1 - Math.max(0, pTotal - 0.66) * 2.1);
    wheels.forEach((w) => {
      w.rotation.z -= dt * Math.max(2, rollSpeed);
    });

    if (pTotal < 0.33) {
      if (cargo) cargo.visible = true;
      const p = pTotal / 0.33;
      const tx = homeX + p * p * 38;
      const deckY = getRoadDeckY(tx);
      const slope = getRoadDeckSlope(tx);
      this.truckGroup.position.x = tx;
      this.truckGroup.position.y = deckY + 0.005 + Math.abs(Math.sin(this.elapsedClock * 20)) * 0.04;
      this.truckGroup.rotation.z = Math.atan(slope);
      this.truckDustTimer += dt;
      if (this.truckDustTimer > 0.075) {
        this.truckDustTimer = 0;
        this.spawnBurst(tx - 1.55, deckY + 0.2, this.truckGroup.position.z, 2, 0xd9c29c);
      }
    } else if (pTotal < 0.67) {
      if (cargo) cargo.visible = false;
      this.truckGroup.position.x = 68; // Off-screen delivering past extended right map!
      this.truckGroup.rotation.z = 0;
    } else {
      if (cargo) cargo.visible = false;
      const p = (pTotal - 0.67) / 0.33;
      const eased = 1 - Math.pow(1 - p, 2);
      const tx = -36 + eased * (homeX + 36);
      const deckY = getRoadDeckY(tx);
      const slope = getRoadDeckSlope(tx);
      this.truckGroup.position.x = tx;
      this.truckGroup.position.y = deckY + 0.005 + Math.abs(Math.sin(this.elapsedClock * 18)) * 0.03;
      this.truckGroup.rotation.z = Math.atan(slope);
      this.truckDustTimer += dt;
      if (this.truckDustTimer > 0.09) {
        this.truckDustTimer = 0;
        this.spawnBurst(tx - 1.55, deckY + 0.16, this.truckGroup.position.z, 2, 0xd9c29c);
      }
    }
  }

  // ---------- NPC VISITOR AI ----------

  private updateNpcAi(dt: number) {
    const roadZ = FARM_ORIGIN_Z + GRID_H_MAIN * TILE_SIZE + TILE_SIZE;
    const zBase = roadZ - 1.15;
    const leftLeg = this.npcMesh.userData.leftLeg as THREE.Group | undefined;
    const rightLeg = this.npcMesh.userData.rightLeg as THREE.Group | undefined;
    const leftArm = this.npcMesh.userData.leftArm as THREE.Group | undefined;
    const rightArm = this.npcMesh.userData.rightArm as THREE.Group | undefined;
    const bodyGroup = this.npcMesh.userData.bodyGroup as THREE.Group | undefined;
    const headGroup = this.npcMesh.userData.headGroup as THREE.Group | undefined;

    const resetLimbs = (smooth = 10) => {
      const k = Math.min(1, dt * smooth);
      if (leftLeg) leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, k);
      if (rightLeg) rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, k);
      if (leftArm) {
        leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0, k);
        leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, 0, k);
      }
      if (rightArm) {
        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, 0, k);
        rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0, k);
      }
    };

    const applyWalkCycle = (phase: number, amp = 0.55) => {
      const swing = Math.sin(phase) * amp;
      if (leftLeg) leftLeg.rotation.x = swing;
      if (rightLeg) rightLeg.rotation.x = -swing;
      if (leftArm) {
        leftArm.rotation.x = -swing * 0.72;
        leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.06, Math.min(1, dt * 10));
      }
      if (rightArm) {
        // Carry basket slightly steadier than empty arm
        rightArm.rotation.x = swing * 0.35 - 0.12;
        rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.08, Math.min(1, dt * 10));
      }
      if (bodyGroup) {
        bodyGroup.position.y = Math.abs(Math.sin(phase)) * 0.065;
        bodyGroup.rotation.z = Math.sin(phase) * 0.04;
      }
      if (headGroup) {
        headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, 0, Math.min(1, dt * 6));
      }
    };

    // Handle external state hydration (e.g. cloud save loaded while hidden)
    if (this.state.npcVisitor && this.npcAiState === 'hidden') {
      this.npcWalkX = -1.3;
      this.npcTargetX = -1.3;
      this.npcAiState = 'asking';
      this.applyNpcPersonaColors();
      this.npcMesh.visible = true;
    }

    if (this.npcAiState === 'hidden') {
      this.npcMesh.visible = false;
      if (this.gameMode === 'playing' && !this.isVisitingFriend && !this.state.npcVisitor) {
        this.npcRespawnTimer -= dt;
        if (this.npcRespawnTimer <= 0) {
          this.state.npcVisitor = generateNpcVisitor(this.state, Math.floor(this.state.simTime + Math.random() * 100));
          this.applyNpcPersonaColors();
          const fromLeft = Math.random() < 0.5;
          this.npcWalkX = fromLeft ? -14 : 14;
          this.npcTargetX = -2.8 + Math.random() * 3.6;
          this.npcAiState = 'approaching';
          this.npcMesh.visible = true;
          this.npcMesh.position.set(this.npcWalkX, 0, zBase);
          this.saveAndEmit();
        }
      }
      return;
    }

    this.npcMesh.visible = true;

    if (this.npcAiState === 'approaching') {
      const dx = this.npcTargetX - this.npcWalkX;
      const step = 2.35 * dt;
      const dir = Math.sign(dx) || 1;
      if (Math.abs(dx) <= step) {
        this.npcWalkX = this.npcTargetX;
        this.npcAiState = 'browsing';
        this.npcBrowseTimer = 1.6 + Math.random() * 1.2;
      } else {
        this.npcWalkX += dir * step;
      }
      this.npcMesh.position.set(this.npcWalkX, Math.max(0, getRoadDeckY(this.npcWalkX) - ROAD_BASE_Y), zBase);
      this.npcMesh.rotation.y = THREE.MathUtils.lerp(this.npcMesh.rotation.y, dir > 0 ? Math.PI / 2 : -Math.PI / 2, Math.min(1, dt * 8));
      applyWalkCycle(this.elapsedClock * 8.5);
      return;
    }

    if (this.npcAiState === 'browsing') {
      this.npcBrowseTimer -= dt;
      this.npcMesh.position.set(this.npcWalkX, 0, zBase);
      // Turn gently toward the farm / roadside stand to inspect products
      this.npcMesh.rotation.y = THREE.MathUtils.lerp(this.npcMesh.rotation.y, Math.PI * 0.92, Math.min(1, dt * 5));
      resetLimbs(8);
      if (bodyGroup) {
        bodyGroup.position.y = Math.sin(this.elapsedClock * 2.6) * 0.015;
        bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, 0, Math.min(1, dt * 8));
      }
      if (headGroup) {
        headGroup.rotation.y = Math.sin(this.elapsedClock * 2.2) * 0.48;
      }
      if (this.npcBrowseTimer <= 0) {
        this.npcAiState = 'asking';
      }
      return;
    }

    if (this.npcAiState === 'asking') {
      if (!this.state.npcVisitor) {
        this.startNpcDeparture(false);
        return;
      }
      this.applyNpcPersonaColors();
      this.npcMesh.position.set(this.npcWalkX, 0, zBase);
      // Face camera slightly so player sees smile & waving hand clearly
      this.npcMesh.rotation.y = THREE.MathUtils.lerp(this.npcMesh.rotation.y, 0.22, Math.min(1, dt * 6));
      if (leftLeg) leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, Math.min(1, dt * 8));
      if (rightLeg) rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, Math.min(1, dt * 8));
      if (rightArm) {
        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, -0.18, Math.min(1, dt * 8));
        rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.1, Math.min(1, dt * 8));
      }
      // Periodically wave left arm to get the farmer's attention
      const waveWindow = (this.elapsedClock % 3.6) < 1.5;
      if (leftArm) {
        const targetZ = waveWindow ? -2.32 + Math.sin(this.elapsedClock * 11) * 0.28 : -0.12;
        leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0, Math.min(1, dt * 8));
        leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, targetZ, Math.min(1, dt * 9));
      }
      if (bodyGroup) {
        bodyGroup.position.y = Math.sin(this.elapsedClock * 3.1) * 0.025;
        bodyGroup.rotation.z = Math.sin(this.elapsedClock * 1.8) * 0.025;
      }
      if (headGroup) {
        headGroup.rotation.y = Math.sin(this.elapsedClock * 1.5) * 0.18;
      }
      return;
    }

    if (this.npcAiState === 'celebrating') {
      this.npcActionTimer -= dt;
      const bounce = Math.abs(Math.sin(this.elapsedClock * 12)) * 0.28;
      this.npcMesh.position.set(this.npcWalkX, bounce, zBase);
      this.npcMesh.rotation.y = THREE.MathUtils.lerp(this.npcMesh.rotation.y, 0, Math.min(1, dt * 10));
      if (leftArm) {
        leftArm.rotation.x = 0;
        leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -2.55 + Math.sin(this.elapsedClock * 16) * 0.2, Math.min(1, dt * 14));
      }
      if (rightArm) {
        rightArm.rotation.x = 0;
        rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 2.35 - Math.sin(this.elapsedClock * 16) * 0.2, Math.min(1, dt * 14));
      }
      if (leftLeg) leftLeg.rotation.x = Math.sin(this.elapsedClock * 12) * 0.22;
      if (rightLeg) rightLeg.rotation.x = -Math.sin(this.elapsedClock * 12) * 0.22;
      if (this.npcActionTimer <= 0) {
        this.npcAiState = 'leaving';
      }
      return;
    }

    // 'leaving'
    const exitTarget = this.npcExitDir * 15;
    this.npcWalkX += this.npcExitDir * 2.75 * dt;
    this.npcMesh.position.set(this.npcWalkX, Math.max(0, getRoadDeckY(this.npcWalkX) - ROAD_BASE_Y), zBase);
    this.npcMesh.rotation.y = THREE.MathUtils.lerp(
      this.npcMesh.rotation.y,
      this.npcExitDir > 0 ? Math.PI / 2 : -Math.PI / 2,
      Math.min(1, dt * 10)
    );
    applyWalkCycle(this.elapsedClock * 10.0, 0.65);
    if ((this.npcExitDir > 0 && this.npcWalkX >= exitTarget) || (this.npcExitDir < 0 && this.npcWalkX <= exitTarget)) {
      this.npcAiState = 'hidden';
      this.npcMesh.visible = false;
      this.npcAppliedId = '';
      if (this.npcRespawnTimer <= 0) this.npcRespawnTimer = 11;
    }
  }

  // ---------- PARTICLES & POPUPS ----------

  private spawnBurst(x: number, y: number, z: number, count: number, hexColor: number) {
    const qScale =
      this.graphics.quality === 'low' ? 0.45 : this.graphics.quality === 'medium' ? 0.72 : 1;
    const scaledCount = Math.max(count > 0 ? 2 : 0, Math.round(count * qScale));
    for (let i = 0; i < scaledCount; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      p.active = true;
      p.pos.set(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 2.8;
      p.vel.set(Math.cos(ang) * spd, 2.8 + Math.random() * 3.0, Math.sin(ang) * spd);
      p.age = 0;
      p.life = 0.45 + Math.random() * 0.35;
      p.size = 0.7 + Math.random() * 0.9;
      p.color.setHex(hexColor);
      p.gravity = 9.5;
    }
  }

  private emitSmoke(worldX: number, worldY: number, worldZ: number) {
    const slot = this.smokePool.find((s) => !s.active);
    if (!slot) return;
    slot.active = true;
    slot.age = 0;
    slot.life = 2.4 + Math.random() * 0.8;
    slot.sprite.position.set(worldX, worldY, worldZ);
    slot.sprite.scale.setScalar(0.32);
    slot.sprite.visible = true;
    slot.vel.set(0.32 + Math.random() * 0.18, 0.95 + Math.random() * 0.3, -0.15);
  }

  private triggerSquash(itemId: string, strength = 0.25) {
    this.squashAnims.set(itemId, { t: 0, strength });
  }

  private addPopup(worldX: number, worldY: number, worldZ: number, text: string, color: string) {
    const maxPopups = this.graphics.quality === 'low' ? 10 : this.graphics.quality === 'medium' ? 14 : 20;
    this.popups.push({
      id: this.popupSeq++,
      worldX,
      worldY,
      worldZ,
      text,
      color,
      createdAt: this.elapsedClock,
      duration: 1.25,
    });
    while (this.popups.length > maxPopups) this.popups.shift();
  }

  // ---------- INTERACTION & RAYCASTING ----------

  private getPointerWorldHit(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointer, this.camera);
    const out = new THREE.Vector3();
    return _raycaster.ray.intersectPlane(_groundPlane, out);
  }

  private findItemAtTile(gx: number, gz: number): PlacedItem | null {
    for (const item of this.state.items) {
      const fp = getFootprint(item.kind, item.rotation);
      if (gx >= item.x && gx < item.x + fp.w && gz >= item.z && gz < item.z + fp.d) {
        return item;
      }
    }
    return null;
  }

  private findSpecialHit(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointer, this.camera);
    const targets: THREE.Object3D[] = [
      this.roadsideMesh,
      this.bankKioskMesh,
      this.orderBoardMesh,
      this.truckGroup,
      this.mineMesh,
      this.fishingDockMesh,
      this.townStationMesh,
    ].filter(Boolean);
    if (
      this.mysteryBoxMesh &&
      this.mysteryBoxMesh.visible &&
      this.mysteryBoxMesh.parent === this.scene &&
      !this.mysteryBoxIsOpening &&
      !this.isVisitingFriend
    ) {
      targets.push(this.mysteryBoxMesh);
    }
    const hits = _raycaster.intersectObjects(targets, true);
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur) {
        if (cur.userData.special) return cur.userData.special as string;
        cur = cur.parent;
      }
    }
    return null;
  }

  private findPetHit(clientX: number, clientY: number): PlacedItem | null {
    if (this.toolState.tool !== 'interact' && this.toolState.tool !== 'harvest') return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointer, this.camera);
    const petTargets: THREE.Object3D[] = [];
    for (const item of this.state.items) {
      if (!isPetKind(item.kind)) continue;
      const g = this.itemMeshes.get(item.id);
      if (g) petTargets.push(g);
    }
    if (petTargets.length === 0) return null;
    const hits = _raycaster.intersectObjects(petTargets, true);
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur) {
        if (typeof cur.userData.itemId === 'string') {
          const found = this.state.items.find((it) => it.id === cur!.userData.itemId);
          if (found && isPetKind(found.kind)) return found;
        }
        cur = cur.parent;
      }
    }
    return null;
  }

  private findLockedZoneSignHit(clientX: number, clientY: number): ZoneId | null {
    if (this.toolState.tool !== 'interact') return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointer, this.camera);
    const hits = _raycaster.intersectObjects(this.zoneOverlayGroup.children, true);
    for (const h of hits) {
      let cur: THREE.Object3D | null = h.object;
      while (cur) {
        if (cur.userData.lockedZone && cur.userData.isExpansionSign) {
          return cur.userData.lockedZone as ZoneId;
        }
        cur = cur.parent;
      }
    }
    return null;
  }

  private handleLockedZoneClick(zoneId: ZoneId) {
    const elig = checkZoneUnlockEligibility(this.state, zoneId);
    if (!elig.eligible) {
      farmAudio.playError();
      this.cb.onToast(elig.message || 'ยังไม่สามารถปลดล็อกพื้นที่นี้ได้', 'warn');
      return;
    }
    if (this.cb.onOpenExpandZone) {
      this.cb.onOpenExpandZone(zoneId);
    } else {
      this.unlockZone(zoneId);
    }
  }

  private findInteractiveItemHit(clientX: number, clientY: number): PlacedItem | null {
    if (this.toolState.tool !== 'interact' && !this.editModeActive) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_pointer, this.camera);
    const targets: THREE.Object3D[] = [];
    for (const item of this.state.items) {
      if (this.editModeActive) {
        if (!isMovableInEditMode(item)) continue;
      } else {
        if (isPetKind(item.kind)) continue;
        const def = resolvePlaceableDef(item.kind);
        const isDirectBuilding =
          item.kind === 'barn' ||
          item.kind === 'silo' ||
          item.kind === 'decor_shed' ||
          Boolean(def?.machineKind) ||
          Boolean(item.animals) ||
          Boolean(def?.fruitProduct);
        if (!isDirectBuilding) continue;
      }
      const g = this.itemMeshes.get(item.id);
      if (g) targets.push(g);
    }
    if (targets.length === 0) return null;
    const hits = _raycaster.intersectObjects(targets, true);
    if (hits.length > 0) {
      let cur: THREE.Object3D | null = hits[0].object;
      while (cur) {
        if (typeof cur.userData.itemId === 'string') {
          const found = this.state.items.find((it) => it.id === cur!.userData.itemId);
          if (found) return found;
        }
        cur = cur.parent;
      }
    }
    return null;
  }

  private computePetRoamBounds(): PenBounds {
    let minGx = 4;
    let maxGx = 15;
    let minGz = 4;
    let maxGz = 15;
    for (const zDef of ZONES) {
      if (this.state.unlockedZones.includes(zDef.id)) {
        minGx = Math.min(minGx, zDef.minX);
        maxGx = Math.max(maxGx, zDef.maxX);
        minGz = Math.min(minGz, zDef.minZ);
        maxGz = Math.max(maxGz, zDef.maxZ);
      }
    }
    return {
      minX: FARM_ORIGIN_X + minGx * TILE_SIZE + 0.3,
      maxX: FARM_ORIGIN_X + (maxGx + 1) * TILE_SIZE - 0.3,
      minZ: FARM_ORIGIN_Z + minGz * TILE_SIZE + 0.3,
      maxZ: FARM_ORIGIN_Z + (maxGz + 1) * TILE_SIZE - 0.3,
      baseY: 0,
    };
  }

  private handlePetInteract(item: PlacedItem) {
    if (!isPetKind(item.kind)) return;
    const oldLevel = this.state.level;
    this.state.stats.petPats = (this.state.stats.petPats || 0) + 1;
    recordQuestMetric(this.state, 'petPats', 1, this.activeClock.dayKey);

    const mesh = this.itemMeshes.get(item.id);
    const petActor = this.petActorsMap.get(item.id);
    const wx = petActor ? petActor.x : mesh ? mesh.position.x : gridToWorldCenter(item.x, item.z, 1, 1).wx;
    const wz = petActor ? petActor.z : mesh ? mesh.position.z : gridToWorldCenter(item.x, item.z, 1, 1).wz;

    this.spawnBurst(wx, 0.85, wz, 14, 0xff7aa8);
    this.spawnBurst(wx, 1.05, wz, 6, 0xffe066);
    if (petActor) triggerActorImpulse([petActor], 'pet');
    farmAudio.playAnimal(petSpeciesName(item.kind));

    const isDog = isDogPetKind(item.kind);
    let grantExp = true;
    let dogCountLabel = '';
    if (isDog) {
      const DAILY_DOG_EXP_LIMIT = 5;
      if (this.state.petDogExpDayKey !== this.activeClock.dayKey) {
        this.state.petDogExpDayKey = this.activeClock.dayKey;
        this.state.petDogExpCount = 0;
      }
      const used = this.state.petDogExpCount || 0;
      if (used < DAILY_DOG_EXP_LIMIT) {
        this.state.petDogExpCount = used + 1;
        dogCountLabel = ` (${used + 1}/${DAILY_DOG_EXP_LIMIT})`;
      } else {
        grantExp = false;
        this.cb.onToast('สุนัขให้ EXP ครบ 5/5 ครั้งสำหรับวันนี้แล้ว (พรุ่งนี้กดรับได้อีก)', 'ok');
      }
    }

    const barkText =
      item.kind === 'pet_shiba'
        ? `บ็อกๆ! ชิบะดีใจ ♥ +3 XP${dogCountLabel}`
        : item.kind === 'pet_persian'
          ? 'เมี้ยว~ ♥ +3 XP'
          : item.kind === 'pet_dog'
            ? `โฮ่ง! ♥ +3 XP${dogCountLabel}`
            : 'เมี้ยว! ♥ +3 XP';

    if (grantExp) {
      const lvl = addExp(this.state, 3);
      this.addPopup(wx, 1.35, wz, barkText, '#ff99bd');
      this.handleActionMaterialDrop(wx, 0.9, wz, (this.state.stats.petPats || 0) * 13 + 5);
      if (lvl.leveledUp) {
        farmAudio.playLevelUp();
        this.emitLevelUpFrom(oldLevel, this.state.level);
      }
    } else {
      const maxedText = item.kind === 'pet_shiba' ? 'บ็อก! ♥ (ครบ 5/5)' : 'โฮ่ง! ♥ (ครบ 5/5)';
      this.addPopup(wx, 1.35, wz, maxedText, '#ffd6e6');
    }
    this.saveAndEmit();
  }

  private setFpTarget(next: FpInteractTarget | null) {
    const key = next ? `${next.id}|${next.label}|${next.action}` : '';
    if (key === this.fpTargetKey) return;
    this.fpTargetKey = key;
    this.fpTarget = next;
    this.cb.onFpTargetChange?.(next);
  }

  private describeItemForFp(item: PlacedItem): FpInteractTarget | null {
    const def = resolvePlaceableDef(item.kind);
    if (!def) return null;
    if (item.kind === 'plot') {
      if (!item.plot) {
        return {
          id: item.id,
          kind: 'item',
          itemId: item.id,
          label: 'แปลงปลูกว่าง',
          action: `ปลูก${CROPS[this.toolState.selectedCrop].name}`,
        };
      }
      const st = getCropStage(item.plot, this.state.simTime);
      const cropName = CROPS[item.plot.cropId].name;
      if (st.stage === 3) {
        return {
          id: item.id,
          kind: 'item',
          itemId: item.id,
          label: cropName,
          action: 'เก็บเกี่ยว',
        };
      }
      const activeMeta = resolveItemMeta(this.getActiveFpItemId());
      if (activeMeta?.source === 'fertilizer' && !item.plot.fertilized) {
        return {
          id: item.id,
          kind: 'item',
          itemId: item.id,
          label: cropName,
          action: `ใส่${activeMeta.name}`,
        };
      }
      if (activeMeta?.source === 'builtin' && activeMeta.subId === 'water') {
        return {
          id: item.id,
          kind: 'item',
          itemId: item.id,
          label: cropName,
          action: 'รดน้ำสดชื่น',
        };
      }
      return {
        id: item.id,
        kind: 'item',
        itemId: item.id,
        label: cropName,
        action: `ดูอาการ (${Math.ceil(st.remaining)}s)`,
      };
    }

    if (def.fruitProduct && def.fruitDurationSec) {
      const ready = !item.orchard || this.state.simTime >= item.orchard.readyAt;
      const left = item.orchard ? Math.ceil(Math.max(0, item.orchard.readyAt - this.state.simTime)) : 0;
      return {
        id: item.id,
        kind: 'item',
        itemId: item.id,
        label: def.name,
        action: ready ? 'เก็บผลผลิต' : `เขย่าต้น (${left}s)`,
      };
    }

    if (isPetKind(item.kind)) {
      return {
        id: item.id,
        kind: 'item',
        itemId: item.id,
        label: def.name,
        action: 'ลูบหัวทักทาย',
      };
    }

    if (item.isObstacle) {
      const needTool = getRequiredMaterialForObstacle(item.kind);
      return {
        id: item.id,
        kind: 'item',
        itemId: item.id,
        label: def.name,
        action: needTool ? `เคลียร์ (${MATERIALS[needTool].name})` : 'เคลียร์',
      };
    }

    if (item.animals) {
      const anyReady = item.animals.some((a) => a.produced);
      const anyHungry = item.animals.some((a) => !a.fed && !a.produced);
      return {
        id: item.id,
        kind: 'item',
        itemId: item.id,
        label: def.name,
        action: anyReady ? 'เก็บผลผลิต' : anyHungry ? 'ให้อาหารสัตว์' : 'เปิดดูคอกสัตว์',
      };
    }

    if (def.machineKind) {
      const anyReady = (item.queue || []).some((j) => this.state.simTime >= j.readyAt);
      return {
        id: item.id,
        kind: 'item',
        itemId: item.id,
        label: def.name,
        action: anyReady ? 'เก็บของเสร็จ' : 'เปิดเครื่องผลิต',
      };
    }

    if (item.kind === 'barn' || item.kind === 'silo') {
      return {
        id: item.id,
        kind: 'item',
        itemId: item.id,
        label: def.name,
        action: 'เปิดคลัง',
      };
    }
    if (item.kind === 'decor_shed') {
      return {
        id: item.id,
        kind: 'item',
        itemId: item.id,
        label: def.name,
        action: 'เปิดคลังของตกแต่ง',
      };
    }

    if (item.kind === 'fountain') {
      return { id: item.id, kind: 'item', itemId: item.id, label: 'น้ำพุ', action: 'โยนเหรียญอธิษฐาน' };
    }
    if (item.kind === 'windmill') {
      return { id: item.id, kind: 'item', itemId: item.id, label: 'กังหันลม', action: 'รับลมชมวิว' };
    }
    if (item.kind === 'bench' || item.kind === 'gazebo') {
      return { id: item.id, kind: 'item', itemId: item.id, label: def.name, action: 'พักผ่อนชมวิว' };
    }
    if (item.kind === 'lantern' || item.kind === 'xmas_lantern') {
      return { id: item.id, kind: 'item', itemId: item.id, label: def.name, action: 'จุดไฟประกาย' };
    }
    if (item.kind === 'golden_rooster') {
      return { id: item.id, kind: 'item', itemId: item.id, label: def.name, action: 'ลูบรับโชค' };
    }
    if (
      item.kind === 'tree_oak' ||
      item.kind === 'tree_pine' ||
      item.kind === 'sakura_tree' ||
      item.kind === 'bush' ||
      item.kind === 'xmas_tree'
    ) {
      return { id: item.id, kind: 'item', itemId: item.id, label: def.name, action: 'เขย่าต้นไม้' };
    }
    if (item.kind === 'neon_sign') {
      return { id: item.id, kind: 'item', itemId: item.id, label: def.name, action: 'ส่องดูป้ายไฟ' };
    }
    return null;
  }

  private raycastFpTarget(ndcX: number, ndcY: number): FpInteractTarget | null {
    _pointer.set(ndcX, ndcY);
    _raycaster.setFromCamera(_pointer, this.camera);
    const MAX_REACH = 7.2;

    // 1. Check special landmarks first
    const specials: THREE.Object3D[] = [this.roadsideMesh, this.bankKioskMesh, this.orderBoardMesh, this.truckGroup].filter(Boolean);
    if (this.state.npcVisitor && this.npcMesh.visible) {
      specials.push(this.npcMesh);
    }
    const specialHits = _raycaster.intersectObjects(specials, true);
    let bestSpecial: { dist: number; target: FpInteractTarget } | null = null;
    if (specialHits.length > 0 && specialHits[0].distance <= MAX_REACH) {
      let cur: THREE.Object3D | null = specialHits[0].object;
      let sp: string | null = null;
      while (cur) {
        if (cur === this.truckGroup) {
          sp = 'truck';
          break;
        }
        if (cur.userData.special) {
          sp = cur.userData.special as string;
          break;
        }
        cur = cur.parent;
      }
      if (sp === 'npc_visitor') {
        bestSpecial = {
          dist: specialHits[0].distance,
          target: { id: 'special:npc', kind: 'special', special: sp, label: 'ลูกค้าฟาร์ม', action: 'คุย/ขายของ' },
        };
      } else if (sp === 'roadside') {
        bestSpecial = {
          dist: specialHits[0].distance,
          target: { id: 'special:roadside', kind: 'special', special: sp, label: 'ร้านริมทาง', action: 'เปิดร้าน' },
        };
      } else if (sp === 'bank') {
        bestSpecial = {
          dist: specialHits[0].distance,
          target: { id: 'special:bank', kind: 'special', special: sp, label: 'ธนาคารสากล', action: 'เปิดธนาคาร' },
        };
      } else if (sp === 'order_board') {
        bestSpecial = {
          dist: specialHits[0].distance,
          target: { id: 'special:orders', kind: 'special', special: sp, label: 'กระดานออเดอร์', action: 'ดูออเดอร์' },
        };
      } else if (sp === 'truck') {
        bestSpecial = {
          dist: specialHits[0].distance,
          target: { id: 'special:truck', kind: 'special', special: sp, label: 'รถกระบะ', action: 'บีบแตร!' },
        };
      }
    }

    // 2. Check placed items
    const itemHits = _raycaster.intersectObjects(this.itemsGroup.children, true);
    let bestItem: { dist: number; target: FpInteractTarget } | null = null;
    for (let i = 0; i < itemHits.length; i++) {
      const h = itemHits[i];
      if (h.distance > MAX_REACH) break;
      let cur: THREE.Object3D | null = h.object;
      let itemId: string | null = null;
      while (cur) {
        if (typeof cur.userData.itemId === 'string') {
          itemId = cur.userData.itemId;
          break;
        }
        cur = cur.parent;
      }
      if (!itemId) continue;
      const item = this.state.items.find((it) => it.id === itemId);
      if (!item) continue;
      const desc = this.describeItemForFp(item);
      if (desc) {
        bestItem = { dist: h.distance, target: desc };
        break;
      }
    }

    // 3. Check west koi pond
    const pondHits = _raycaster.intersectObject(this.waterMesh, false);
    let bestPond: { dist: number; target: FpInteractTarget } | null = null;
    if (pondHits.length > 0 && pondHits[0].distance <= 8.5) {
      bestPond = {
        dist: pondHits[0].distance,
        target: { id: 'pond:koi', kind: 'pond', label: 'บ่อปลาคราฟ', action: 'โยนอาหารปลา' },
      };
    }

    let winner: { dist: number; target: FpInteractTarget } | null = bestSpecial;
    if (bestItem && (!winner || bestItem.dist < winner.dist)) winner = bestItem;
    if (bestPond && (!winner || bestPond.dist < winner.dist)) winner = bestPond;
    return winner ? winner.target : null;
  }

  private updateFpInteractTarget() {
    if (this.cameraViewMode !== 'first_person' || this.gameMode !== 'playing') {
      this.setFpTarget(null);
      return;
    }
    this.setFpTarget(this.raycastFpTarget(0, 0));
  }

  private executeFpTarget(target: FpInteractTarget) {
    const now = performance.now();
    // Prevent double-firing / stacked jitter on rapid mobile taps or held keys
    if (now - this.lastFpInteractMs < 220) return;
    this.lastFpInteractMs = now;

    if (target.kind === 'special') {
      if (target.special === 'npc_visitor') {
        this.fpController.triggerInteractPulse(0.75);
        this.clearFpInputs();
        this.triggerAcceptNpc();
      } else if (target.special === 'roadside') {
        this.fpController.triggerInteractPulse(0.65);
        this.clearFpInputs();
        this.cb.onOpenRoadside();
      } else if (target.special === 'bank') {
        this.fpController.triggerInteractPulse(0.65);
        this.clearFpInputs();
        this.cb.onOpenBank?.();
      } else if (target.special === 'order_board') {
        this.fpController.triggerInteractPulse(0.65);
        this.clearFpInputs();
        this.cb.onOpenOrders();
      } else if (target.special === 'truck') {
        this.fpController.triggerInteractPulse(1.0);
        const q = ensureTruckQueue(this.state);
        if (q.pendingOrders > 0 && q.readyToCollect) {
          this.triggerCollectTruckRewards();
          return;
        }
        this.truckBounceT = 0;
        farmAudio.playTruck();
        this.spawnBurst(this.truckGroup.position.x, 1.4, this.truckGroup.position.z, 12, 0xfff3b0);
        this.addPopup(this.truckGroup.position.x, 2.2, this.truckGroup.position.z, 'ปี๊น ปี๊น!', '#ffe066');
        this.cb.onToast('ปี๊น ปี๊น! รถกระบะพร้อมส่งของแล้ว', 'ok');
      }
      return;
    }

    if (target.kind === 'pond') {
      this.fpController.triggerInteractPulse(0.85);
      this.pondSplashT = 1.8;
      const activeSlot = Math.max(0, Math.min(HOTBAR_SIZE - 1, this.state.settings.fpActiveSlot ?? 0));
      const activeMeta = resolveItemMeta(this.getActiveFpItemId());
      if (activeMeta?.source === 'product' && activeMeta.category === 'crops' && !this.isVisitingFriend) {
        const consumed = consumeActiveItem(this.state, activeSlot, 1);
        if (consumed.ok) {
          this.pondSplashT = 2.6;
          farmAudio.playProduce();
          this.spawnBurst(-22.5, 0.4, -2.5, 22, 0xffe066);
          this.addPopup(-22.5, 1.25, -2.5, `ให้${activeMeta.name}!`, '#ffe066');
          this.cb.onToast(`โยน${activeMeta.name}ให้ปลาคราฟ ปลาดีใจมาก!`, 'gold');
          this.saveAndEmit();
          return;
        }
      }
      farmAudio.playProduce();
      this.spawnBurst(-22.5, 0.35, -2.5, 18, 0x8be9ff);
      this.addPopup(-22.5, 1.15, -2.5, 'โยนอาหารปลา!', '#9ef0ff');
      this.cb.onToast('โยนอาหารปลาคราฟแล้ว ปลาว่ายมากันเพียบ!', 'ok');
      return;
    }

    if (!target.itemId) return;
    const item = this.state.items.find((it) => it.id === target.itemId);
    if (!item) return;

    const fp = getFootprint(item.kind, item.rotation);
    const pos = gridToWorldCenter(item.x, item.z, fp.w, fp.d);

    // Direct plot handling in FPV driven by active Hotbar item
    if (item.kind === 'plot') {
      if (this.isVisitingFriend) {
        this.cb.onToast('โหมดเยี่ยมชมฟาร์มเพื่อน (อ่านอย่างเดียว)', 'ok');
        return;
      }
      if (!item.plot) {
        const res = plantCropOnPlot(this.state, item, this.toolState.selectedCrop);
        if (res.ok) {
          this.fpController.triggerInteractPulse(0.7);
          this.spawnBurst(pos.wx, 0.28, pos.wz, 8, 0x8d5b34);
          this.triggerSquash(item.id, 0.28);
          farmAudio.playComboHarvest('plant');
          const mesh = this.itemMeshes.get(item.id);
          if (mesh) this.syncPlotVisual(item, mesh);
          this.cb.onToast(`ปลูก${CROPS[this.toolState.selectedCrop].name}แล้ว`, 'ok');
          this.saveAndEmit();
        } else {
          farmAudio.playError();
          this.cb.onToast(
            res.reason === 'no_coins'
              ? 'เหรียญไม่พอซื้อเมล็ดพันธุ์'
              : `เมล็ด ${CROPS[this.toolState.selectedCrop].name} ปลดล็อกเลเวล ${CROPS[this.toolState.selectedCrop].unlockLevel}`,
            'warn'
          );
        }
        return;
      }
      const st = getCropStage(item.plot, this.state.simTime);
      if (st.stage === 3) {
        this.fpController.triggerInteractPulse(0.95);
        this.handleTileAction(item.x, item.z, false);
        return;
      }
      const activeMeta = resolveItemMeta(this.getActiveFpItemId());
      if (activeMeta?.source === 'fertilizer' && !item.plot.fertilized) {
        this.fpController.triggerInteractPulse(0.85);
        this.applyFertilizer(item.id, activeMeta.subId as FertilizerId);
        return;
      }
      if (activeMeta?.source === 'builtin' && activeMeta.subId === 'water') {
        this.fpController.triggerInteractPulse(0.7);
        farmAudio.playProduce();
        this.spawnBurst(pos.wx, 0.42, pos.wz, 14, 0x7fd8ff);
        this.addPopup(pos.wx, 1.05, pos.wz, 'รดน้ำแล้ว!', '#8be9ff');
        this.triggerSquash(item.id, 0.14);
        return;
      }
      farmAudio.playClick();
      this.spawnBurst(pos.wx, 0.35, pos.wz, 6, 0x88e1ff);
      this.cb.onToast(`${CROPS[item.plot.cropId].name} กำลังโต (เหลือ ${Math.ceil(st.remaining)} วินาที)`, 'ok');
      return;
    }

    // Fun interactive props & scenery
    if (item.kind === 'fountain') {
      this.fpController.triggerInteractPulse(0.8);
      farmAudio.playCoin();
      this.spawnBurst(pos.wx, 1.45, pos.wz, 16, 0x8be9ff);
      this.addPopup(pos.wx, 2.0, pos.wz, 'ขอพร!', '#9ef0ff');
      this.triggerSquash(item.id, 0.08);
      this.cb.onToast('โยนเหรียญอธิษฐานลงน้ำพุแล้ว ขอให้ฟาร์มอุดมสมบูรณ์!', 'gold');
      return;
    }
    if (item.kind === 'windmill') {
      this.fpController.triggerInteractPulse(0.6);
      farmAudio.playProduce();
      this.spawnBurst(pos.wx, 3.0, pos.wz, 12, 0xe8f9ff);
      this.addPopup(pos.wx, 3.4, pos.wz, 'ลมเย็นสบาย~', '#e8f9ff');
      this.cb.onToast('ลมเย็นพัดผ่านกังหันลม สดชื่นมาก!', 'ok');
      return;
    }
    if (item.kind === 'bench' || item.kind === 'gazebo') {
      this.fpController.triggerInteractPulse(0.55);
      farmAudio.playClick();
      this.spawnBurst(pos.wx, 1.0, pos.wz, 10, 0xffd6e6);
      this.addPopup(pos.wx, 1.5, pos.wz, 'พักผ่อน~ ♥', '#ffd6e6');
      this.cb.onToast(`พักหายใจที่${PLACEABLES[item.kind].name} บรรยากาศดีจัง`, 'ok');
      return;
    }
    if (item.kind === 'lantern' || item.kind === 'xmas_lantern') {
      this.fpController.triggerInteractPulse(0.65);
      farmAudio.playMutationChime(2);
      this.spawnBurst(pos.wx, 1.2, pos.wz, 12, 0xffe066);
      this.addPopup(pos.wx, 1.65, pos.wz, 'ส่องสว่าง ✨', '#ffe066');
      this.cb.onToast(`${PLACEABLES[item.kind].name}ส่องแสงอบอุ่น`, 'gold');
      return;
    }
    if (item.kind === 'golden_rooster') {
      this.fpController.triggerInteractPulse(0.95);
      farmAudio.playAnimal('chicken');
      this.spawnBurst(pos.wx, 1.2, pos.wz, 16, 0xffd700);
      this.addPopup(pos.wx, 1.75, pos.wz, 'โชคดี! ✦', '#ffd700');
      this.triggerSquash(item.id, 0.16);
      this.cb.onToast('เอกอี๊เอ๊กเอ้ก! ไก่ทองคำอวยพรให้โชคดี', 'gold');
      return;
    }
    if (
      item.kind === 'tree_oak' ||
      item.kind === 'tree_pine' ||
      item.kind === 'sakura_tree' ||
      item.kind === 'bush' ||
      item.kind === 'xmas_tree'
    ) {
      this.fpController.triggerInteractPulse(0.85);
      farmAudio.playClick();
      const burstColor =
        item.kind === 'sakura_tree'
          ? 0xffb3c6
          : item.kind === 'xmas_tree'
            ? 0xfff3b0
            : 0x80ed99;
      this.spawnBurst(pos.wx, 1.75, pos.wz, 14, burstColor);
      this.triggerSquash(item.id, 0.14);
      return;
    }
    if (item.kind === 'neon_sign') {
      this.fpController.triggerInteractPulse(0.6);
      farmAudio.playClick();
      this.spawnBurst(pos.wx, 1.6, pos.wz, 10, 0x9ef0ff);
      this.addPopup(pos.wx, 2.0, pos.wz, 'สว่างไสว!', '#9ef0ff');
      this.cb.onToast('ป้ายไฟฟาร์มสว่างไสว!', 'ok');
      return;
    }

    // Any interaction that might open a modal clears FPV inputs first
    this.fpController.triggerInteractPulse(0.9);
    if (
      item.animals ||
      resolvePlaceableDef(item.kind)?.machineKind ||
      item.kind === 'barn' ||
      item.kind === 'silo' ||
      item.kind === 'decor_shed'
    ) {
      this.clearFpInputs();
    }
    const prevTool = this.toolState.tool;
    this.toolState.tool = 'interact';
    this.handleTileAction(item.x, item.z, false);
    this.toolState.tool = prevTool;
  }

  private updateGhostVisual() {
    if (this.toolState.tool !== 'place' || !this.toolState.placingKind || this.hoverTile.gx < 0) {
      this.ghostGroup.visible = false;
      return;
    }
    const fp = getFootprint(this.toolState.placingKind, this.toolState.rotation);
    const valid = canPlaceItem(
      this.state,
      this.toolState.placingKind,
      this.hoverTile.gx,
      this.hoverTile.gz,
      this.toolState.rotation,
      this.toolState.movingItemId || undefined
    );
    const center = gridToWorldCenter(this.hoverTile.gx, this.hoverTile.gz, fp.w, fp.d);
    this.ghostGroup.position.set(center.wx, 0.34, center.wz);
    this.ghostBox.scale.set(fp.w * TILE_SIZE - 0.08, 0.65, fp.d * TILE_SIZE - 0.08);
    this.ghostWire.scale.copy(this.ghostBox.scale);
    (this.ghostBox.material as THREE.MeshBasicMaterial).color.setHex(valid ? 0x39d353 : 0xe5484d);
    this.ghostGroup.visible = true;
  }

  private handleTileAction(gx: number, gz: number, isDrag: boolean) {
    if (this.isVisitingFriend) {
      if (!isDrag) {
        this.cb.onToast('โหมดเยี่ยมชมฟาร์มเพื่อน (อ่านอย่างเดียว)', 'ok');
      }
      return;
    }
    // 1. Place / Move / Edit-Tray Place mode
    if (this.toolState.tool === 'place' && this.toolState.placingKind && (!isDrag || (this.editModeActive && this.editPaintMode && isPaintableKind(this.toolState.placingKind)))) {
      const kind = this.toolState.placingKind;
      const def = resolvePlaceableDef(kind);
      if (!def) {
        if (!isDrag) this.cb.onToast('ไม่พบข้อมูลไอเทมนี้', 'warn');
        return;
      }
      const movingId = this.toolState.movingItemId;

      if (!canPlaceItem(this.state, kind, gx, gz, this.toolState.rotation, movingId || undefined)) {
        if (!isDrag) {
          farmAudio.playError();
          this.cb.onToast('วางไม่ได้: ทับสิ่งของอื่นหรืออยู่นอกเขตที่ปลดล็อก', 'warn');
        }
        return;
      }

      if (movingId) {
        const item = this.state.items.find((i) => i.id === movingId);
        if (item) {
          const oldX = item.x;
          const oldZ = item.z;
          item.x = gx;
          item.z = gz;
          item.rotation = this.toolState.rotation;
          this.createOrReplaceItemMesh(item);
          if (item.kind === 'fence' || item.kind === 'xmas_fence') {
            this.refreshFenceNeighbors(oldX, oldZ);
            this.refreshFenceNeighbors(gx, gz);
          }
          this.refreshMeadowOccupancy();
          this.triggerSquash(item.id, 0.25);
          farmAudio.playPlace();
          this.toolState.movingItemId = null;
          this.toolState.placingKind = null;
          this.toolState.tool = 'edit';
          this.ghostGroup.visible = false;
          this.updateEditSelectionHighlight();
          if (this.editModeActive) {
            this.emitEditModeState();
            this.emitStateSnapshot(true);
          } else {
            this.saveAndEmit();
          }
        }
        return;
      }

      // Edit Mode: pull real PlacedItem objects from temporary Edit Storage Tray first (preserves crops/queues/animals!)
      if (this.editModeActive && this.editPlacingFromTrayKind === kind) {
        const trayIdx = this.editTrayItems.findIndex((i) => i.kind === kind);
        let placedItem: PlacedItem | null = null;
        if (trayIdx !== -1) {
          const [fromTray] = this.editTrayItems.splice(trayIdx, 1);
          fromTray.x = gx;
          fromTray.z = gz;
          fromTray.rotation = this.toolState.rotation;
          placedItem = fromTray;
          this.editMissingMandatoryIds = this.editMissingMandatoryIds.filter((id) => id !== fromTray.id);
          if (this.editValidationError && validateEditModeBeforeSave(this.editTrayItems).ok) {
            this.editValidationError = false;
          }
        } else if ((this.state.storedDecor[kind] || 0) > 0) {
          this.state.storedDecor[kind] = (this.state.storedDecor[kind] || 0) - 1;
          if (this.state.storedDecor[kind] === 0) delete this.state.storedDecor[kind];
          placedItem = {
            id: `${kind}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
            kind,
            x: gx,
            z: gz,
            rotation: this.toolState.rotation,
          };
          if (kind === 'plot') placedItem.plot = null;
          if (def.fruitProduct && def.fruitDurationSec) {
            placedItem.orchard = { readyAt: this.state.simTime + def.fruitDurationSec, harvestCount: 0 };
          }
          if (def.machineKind) placedItem.queue = [];
          if (def.animalKind && def.maxAnimals) {
            placedItem.animals = Array.from({ length: def.maxAnimals }, (_, ai) => ({
              id: `${placedItem!.id}_a_${ai}`,
              kind: def.animalKind!,
              fed: false,
              readyAt: 0,
              produced: false,
            }));
          }
        } else {
          if (!isDrag) this.cb.onToast('ไม่มีของชิ้นนี้ในแถบแล้ว', 'warn');
          this.cancelEditTrayPlacement();
          return;
        }
        this.state.items.push(placedItem);
        this.createOrReplaceItemMesh(placedItem);
        if (kind === 'fence' || kind === 'xmas_fence') this.refreshFenceNeighbors(gx, gz);
        this.refreshMeadowOccupancy();
        this.triggerSquash(placedItem.id, 0.25);
        const pos = gridToWorldCenter(gx, gz, getFootprint(kind, placedItem.rotation).w, getFootprint(kind, placedItem.rotation).d);
        this.spawnBurst(pos.wx, 0.35, pos.wz, 8, 0xfff3b0);
        farmAudio.playPlace();

        const stillHasMore =
          this.editTrayItems.some((i) => i.kind === kind) || (this.state.storedDecor[kind] || 0) > 0;
        if (!stillHasMore) {
          this.editPlacingFromTrayKind = null;
          this.toolState.placingKind = null;
          this.toolState.placeFromStorage = false;
          this.toolState.tool = 'edit';
          this.ghostGroup.visible = false;
        }
        this.emitEditModeState();
        this.emitStateSnapshot(true);
        return;
      }

      // Check cost vs stored decor (bypassed entirely in free Admin NPC Edit Mode!)
      if (this.isNpcAdminEditMode) {
        // Infinite free Admin Decoration Palette — zero cost, zero level lock
      } else if (this.toolState.placeFromStorage) {
        if ((this.state.storedDecor[kind] || 0) <= 0) {
          this.cb.onToast('ไม่มีของชิ้นนี้ในคลังแล้ว', 'warn');
          return;
        }
        this.state.storedDecor[kind] = (this.state.storedDecor[kind] || 0) - 1;
        if (this.state.storedDecor[kind] === 0) delete this.state.storedDecor[kind];
      } else {
        if (this.state.level < def.unlockLevel) {
          farmAudio.playError();
          this.cb.onToast(`ปลดล็อกที่เลเวล ${def.unlockLevel}`, 'warn');
          return;
        }
        if (def.currency === 'diamond') {
          if (this.state.diamonds < def.cost) {
            farmAudio.playError();
            this.cb.onToast(`เพชรไม่พอ (ต้องใช้ ${def.cost} เพชร)`, 'warn');
            return;
          }
          this.state.diamonds -= def.cost;
        } else {
          if (this.state.coins < def.cost) {
            farmAudio.playError();
            this.cb.onToast('เหรียญไม่พอซื้อสิ่งนี้', 'warn');
            return;
          }
          this.state.coins -= def.cost;
        }
      }

      const newItem: PlacedItem = {
        id: `${kind}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        kind,
        x: gx,
        z: gz,
        rotation: this.toolState.rotation,
      };
      if (kind === 'plot') newItem.plot = null;
      if (def.fruitProduct && def.fruitDurationSec) {
        newItem.orchard = { readyAt: this.state.simTime + def.fruitDurationSec, harvestCount: 0 };
      }
      if (def.machineKind) newItem.queue = [];
      if (def.animalKind && def.maxAnimals) {
        newItem.animals = Array.from({ length: def.maxAnimals }, (_, ai) => ({
          id: `${newItem.id}_a_${ai}`,
          kind: def.animalKind!,
          fed: false,
          readyAt: 0,
          produced: false,
        }));
      }
      this.state.items.push(newItem);
      this.createOrReplaceItemMesh(newItem);
      if (kind === 'fence' || kind === 'xmas_fence') this.refreshFenceNeighbors(gx, gz);
      this.refreshMeadowOccupancy();
      this.triggerSquash(newItem.id, 0.3);
      const pos = gridToWorldCenter(gx, gz, getFootprint(kind, newItem.rotation).w, getFootprint(kind, newItem.rotation).d);
      this.spawnBurst(pos.wx, 0.35, pos.wz, 10, 0xfff3b0);
      farmAudio.playPlace();

      // Keep placing repeatable cheap tiles/fences/plots when from shop, exit if from storage depleted
      if (this.toolState.placeFromStorage && !(this.state.storedDecor[kind] || 0)) {
        this.toolState.placingKind = null;
        this.toolState.tool = 'interact';
        this.ghostGroup.visible = false;
        this.cb.onToolModeChange?.('interact');
      }
      this.saveAndEmit();
      return;
    }

    // 2. Edit Mode select item
    if (this.toolState.tool === 'edit' && !isDrag) {
      const hitItem = this.findItemAtTile(gx, gz);
      if (hitItem && (this.isNpcAdminEditMode || isMovableInEditMode(hitItem))) {
        this.setSelectedItem(hitItem.id);
        farmAudio.playClick();
        this.triggerSquash(hitItem.id, 0.14);
      } else {
        this.setSelectedItem(null);
      }
      return;
    }
    if (this.editModeActive) {
      return;
    }

    // Check locked expansion zone tap — enforce prerequisite toast before opening Expand Land modal
    const zoneId = getZoneAt(gx, gz);
    if (zoneId && !this.state.unlockedZones.includes(zoneId) && !isDrag) {
      this.handleLockedZoneClick(zoneId);
      return;
    }

    const item = this.findItemAtTile(gx, gz);
    if (!item) {
      if (!isDrag) {
        this.cb.onRadialPlot(null);
        this.cb.onDecorAction?.(null);
      }
      return;
    }

    if (item.kind !== 'plot' && !isDrag) {
      this.cb.onRadialPlot(null);
    }
    if (!isDrag) {
      this.cb.onDecorAction?.(null);
    }

    // 3. Plot planting / harvesting (with 3D scythe sweep + bonus material drop + radial menu!)
    if (item.kind === 'plot') {
      const stage = getCropStage(item.plot, this.state.simTime).stage;
      if (stage === 3 && (this.toolState.tool === 'harvest' || this.toolState.tool === 'interact')) {
        const oldLevel = this.state.level;
        const res = harvestPlot(this.state, item);
        if (res.ok && res.cropId) {
          recordQuestMetric(this.state, 'harvests', 1, this.activeClock.dayKey);
          const pos = gridToWorldCenter(item.x, item.z, 1, 1);
          this.triggerScytheSweep(pos.wx, pos.wz);
          this.spawnBurst(pos.wx, 0.45, pos.wz, 11, 0xffd166);
          this.triggerSquash(item.id, 0.34);
          const expTag = res.exp && res.exp > 0 ? ` · +${res.exp} EXP` : '';
          this.addPopup(pos.wx, 1.35, pos.wz, `+${CROPS[res.cropId].name} x${res.qty}${expTag}`, '#ffe066');
          if (res.bonusDrop) {
            this.addPopup(
              pos.wx,
              1.9,
              pos.wz,
              `โบนัส! +${MATERIALS[res.bonusDrop].name}`,
              '#9ef0ff'
            );
            this.cb.onToast(`ดรอปไอเทมพิเศษ: ${MATERIALS[res.bonusDrop].name}!`, 'gold');
          }
          this.handleActionMaterialDrop(pos.wx, 0.7, pos.wz, this.state.stats.harvests * 23 + 11);
          farmAudio.playComboHarvest('crop');
          const mesh = this.itemMeshes.get(item.id);
          if (mesh) this.syncPlotVisual(item, mesh);
          if (res.leveledUp) {
            farmAudio.playLevelUp();
            this.emitLevelUpFrom(oldLevel, this.state.level);
          }
          this.saveAndEmit();
        } else if (res.reason === 'barn_full' && !isDrag) {
          farmAudio.playError();
          this.cb.onToast('โรงนา (Barn) เต็มแล้ว! กรุณาขายหรืออัปเกรดโรงนา', 'warn');
        }
        return;
      }

      if (!item.plot && !isDrag && this.toolState.tool === 'interact') {
        const mesh = this.itemMeshes.get(item.id);
        if (mesh) {
          const w = this.container.clientWidth || window.innerWidth;
          const h = this.container.clientHeight || window.innerHeight;
          _vec3.set(mesh.position.x, 0.9, mesh.position.z).project(this.camera);
          this.cb.onRadialPlot({
            itemId: item.id,
            x: ((_vec3.x + 1) / 2) * w,
            y: (-(_vec3.y - 1) / 2) * h,
            mode: 'plant',
          });
          farmAudio.playClick();
        }
        return;
      }

      if (item.plot && stage < 3 && !isDrag && this.toolState.tool === 'interact') {
        const mesh = this.itemMeshes.get(item.id);
        if (mesh) {
          const w = this.container.clientWidth || window.innerWidth;
          const h = this.container.clientHeight || window.innerHeight;
          _vec3.set(mesh.position.x, 0.95, mesh.position.z).project(this.camera);
          this.cb.onRadialPlot({
            itemId: item.id,
            x: ((_vec3.x + 1) / 2) * w,
            y: (-(_vec3.y - 1) / 2) * h,
            mode: 'fertilize',
          });
          farmAudio.playClick();
        }
        return;
      }

      if (!item.plot && this.toolState.tool === 'plant') {
        const res = plantCropOnPlot(this.state, item, this.toolState.selectedCrop);
        if (res.ok) {
          const pos = gridToWorldCenter(item.x, item.z, 1, 1);
          this.spawnBurst(pos.wx, 0.28, pos.wz, 7, 0x8d5b34);
          this.triggerSquash(item.id, 0.28);
          farmAudio.playComboHarvest('plant');
          const mesh = this.itemMeshes.get(item.id);
          if (mesh) this.syncPlotVisual(item, mesh);
          this.saveAndEmit();
        } else if (!isDrag) {
          farmAudio.playError();
          this.cb.onToast(
            res.reason === 'no_coins'
              ? 'เหรียญไม่พอซื้อเมล็ดพันธุ์'
              : `เมล็ด ${CROPS[this.toolState.selectedCrop].name} ปลดล็อกเลเวล ${CROPS[this.toolState.selectedCrop].unlockLevel}`,
            'warn'
          );
        }
        return;
      }
      return;
    }

    if (isDrag) return;

    // 3a. Regrowable Fruit Trees & Berry Bushes!
    const itemDef = resolvePlaceableDef(item.kind);
    if (itemDef?.fruitProduct && itemDef.fruitDurationSec) {
      const oldLevel = this.state.level;
      const res = harvestOrchardTree(this.state, item);
      if (res.ok && res.productId) {
        recordQuestMetric(this.state, 'fruitHarvests', 1, this.activeClock.dayKey);
        const pos = gridToWorldCenter(item.x, item.z, 1, 1);
        this.spawnBurst(pos.wx, 1.25, pos.wz, 12, 0xff9f68);
        this.triggerSquash(item.id, 0.3);
        const expTag = res.exp && res.exp > 0 ? ` · +${res.exp} EXP` : '';
        this.addPopup(pos.wx, 1.9, pos.wz, `+${PRODUCTS[res.productId].name} x${res.qty}${expTag}`, '#ffe066');
        this.handleActionMaterialDrop(pos.wx, 1.25, pos.wz, (this.state.stats.fruitHarvests || 0) * 17 + 9);
        farmAudio.playComboHarvest('crop');
        if (res.leveledUp) {
          farmAudio.playLevelUp();
          this.emitLevelUpFrom(oldLevel, this.state.level);
        }
        this.saveAndEmit();
      } else if (res.reason === 'barn_full') {
        farmAudio.playError();
        this.cb.onToast('โรงนา (Barn) เต็มแล้ว! กรุณาขายหรืออัปเกรดโรงนา', 'warn');
      } else if (res.reason === 'growing' && item.orchard) {
        const left = Math.ceil(Math.max(0, item.orchard.readyAt - this.state.simTime));
        this.cb.onToast(`${itemDef.name} กำลังออกผลใหม่ (${left}s)`, 'ok');
      }
      return;
    }

    // 3a-2. Cute Free-Roaming Pet interaction (dog EXP limited to 5 times per day!)
    if (isPetKind(item.kind)) {
      this.handlePetInteract(item);
      return;
    }

    // 3b. Clearable natural obstacle (bush / rock) using axe/saw/dynamite!
    if (item.isObstacle) {
      const needTool = getRequiredMaterialForObstacle(item.kind);
      const res = clearObstacle(this.state, item);
      if (res.ok && res.tool) {
        const pos = gridToWorldCenter(item.x, item.z, 1, 1);
        farmAudio.playClearObstacle(res.tool as 'axe' | 'saw' | 'dynamite');
        this.spawnBurst(pos.wx, 0.6, pos.wz, 16, res.tool === 'dynamite' ? 0xff9f43 : 0x80ed99);
        this.addPopup(pos.wx, 1.5, pos.wz, `+${res.rewardCoins} 🪙`, '#ffe066');
        const mesh = this.itemMeshes.get(item.id);
        if (mesh) {
          this.itemsGroup.remove(mesh);
          this.itemMeshes.delete(item.id);
        }
        this.cb.onToast(`เคลียร์สำเร็จ! ใช้ ${MATERIALS[res.tool].name} ได้รับ +${res.rewardCoins} เหรียญ`, 'gold');
        this.saveAndEmit();
      } else if (needTool) {
        farmAudio.playError();
        this.cb.onToast(`ต้องใช้ ${MATERIALS[needTool].name} เพื่อเคลียร์สิ่งนี้ (ดรอปจากการเก็บเกี่ยว)`, 'warn');
      }
      return;
    }

    // 4. Animal pens — open feeding & collection modal directly on click
    if (item.animals) {
      if (item.animals.length > 0) {
        farmAudio.playAnimal(item.animals[0].kind);
      } else {
        farmAudio.playClick();
      }
      this.cb.onOpenAnimalPen(item.id);
      return;
    }

    // 5. Production machines — open crafting & production queue modal directly on click
    if (resolvePlaceableDef(item.kind)?.machineKind) {
      farmAudio.playClick();
      this.cb.onOpenMachine(item.id);
      return;
    }

    // 6. Landmarks open their respective storage tab directly
    if (item.kind === 'barn' || item.kind === 'silo') {
      farmAudio.playClick();
      if (this.cb.onOpenStorage) {
        this.cb.onOpenStorage(item.kind);
      } else {
        this.cb.onToast(`กดปุ่ม "คลัง" ด้านล่างเพื่อเปิด${PLACEABLES[item.kind].name}`, 'ok');
      }
      return;
    }

    // 6b. Decoration Shed opens Decoration Storage immediately (works with HUD hidden or shown)
    if (item.kind === 'decor_shed') {
      farmAudio.playClick();
      this.cb.onOpenDecorStorage?.();
      return;
    }

    // 7. Placed storable decorations open contextual Store popup directly in Interact mode
    const def = resolvePlaceableDef(item.kind);
    if (
      !isDrag &&
      this.toolState.tool === 'interact' &&
      !this.isVisitingFriend &&
      def?.storable &&
      !item.isObstacle &&
      !isPetKind(item.kind) &&
      !def.fruitProduct &&
      !def.machineKind &&
      !item.animals
    ) {
      const mesh = this.itemMeshes.get(item.id);
      const fp = getFootprint(item.kind, item.rotation);
      const pos = gridToWorldCenter(item.x, item.z, fp.w, fp.d);
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      const anchorX = mesh ? mesh.position.x : pos.wx;
      const anchorZ = mesh ? mesh.position.z : pos.wz;
      _vec3.set(anchorX, 1.35, anchorZ).project(this.camera);
      farmAudio.playClick();
      this.triggerSquash(item.id, 0.14);
      this.cb.onDecorAction?.({
        itemId: item.id,
        kind: item.kind,
        x: (_vec3.x * 0.5 + 0.5) * w,
        y: (-_vec3.y * 0.5 + 0.5) * h,
      });
    }
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.style.touchAction = 'none';

    const unlockAudio = () => {
      farmAudio.unlock();
    };

    const resetDragState = () => {
      this.isPointerDown = false;
      this.isDragAction = false;
      this.dragActionMode = null;
      this.lastDragPlotId = null;
      this.lastPaintTileKey = '';
      this.controls.enabled = true;
    };

    const onPointerDown = (e: PointerEvent) => {
      unlockAudio();
      if (this.gameMode !== 'playing') return;
      if (this.cameraViewMode === 'first_person') {
        if (this.fpInventoryOpen) return;
        // Block right/middle click from initiating look-drag or tap interactions
        if (e.pointerType === 'mouse' && e.button !== 0) {
          return;
        }
        if (this.fpLookPointerId === null) {
          this.fpLookPointerId = e.pointerId;
          this.fpLastLookPos = { x: e.clientX, y: e.clientY };
          this.fpDownPos = { x: e.clientX, y: e.clientY };
        }
        return;
      }
      if (e.pointerType === 'touch') {
        this.activeTouchIds.add(e.pointerId);
        if (this.activeTouchIds.size > 1) {
          this.hadMultiTouch = true;
          this.isDragAction = false;
          this.dragActionMode = null;
          this.controls.enabled = true;
          return;
        }
        this.hadMultiTouch = false;
      }

      this.isPointerDown = true;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      this.isDragAction = false;
      this.dragActionMode = null;
      this.lastDragPlotId = null;

      const isPrimary = e.pointerType !== 'mouse' || e.button === 0;
      if (
        isPrimary &&
        this.editModeActive &&
        this.editPaintMode &&
        this.toolState.tool === 'place' &&
        this.toolState.placingKind &&
        isPaintableKind(this.toolState.placingKind)
      ) {
        const hit = this.getPointerWorldHit(e.clientX, e.clientY);
        if (hit) {
          const { gx, gz } = worldToGridTile(hit.x, hit.z);
          this.isDragAction = true;
          this.dragActionMode = 'edit_paint';
          this.lastPaintTileKey = `${gx}_${gz}`;
          this.controls.enabled = false;
          this.hoverTile = { gx, gz };
          this.updateGhostVisual();
          this.handleTileAction(gx, gz, true);
          return;
        }
      }
      if (
        isPrimary &&
        this.editModeActive &&
        this.toolState.tool === 'edit' &&
        this.selectedItemId
      ) {
        const hitItem = this.findInteractiveItemHit(e.clientX, e.clientY);
        if (hitItem && hitItem.id === this.selectedItemId && isMovableInEditMode(hitItem)) {
          this.editDragOrigPos = { x: hitItem.x, z: hitItem.z, rot: hitItem.rotation };
          this.isDragAction = true;
          this.dragActionMode = 'edit_move';
          this.toolState.movingItemId = hitItem.id;
          this.toolState.placingKind = hitItem.kind;
          this.toolState.rotation = hitItem.rotation;
          this.toolState.tool = 'place';
          this.controls.enabled = false;
          this.hoverTile = { gx: hitItem.x, gz: hitItem.z };
          this.updateGhostVisual();
          return;
        }
      }
      if (isPrimary && (this.toolState.tool === 'plant' || this.toolState.tool === 'harvest')) {
        const hit = this.getPointerWorldHit(e.clientX, e.clientY);
        if (hit) {
          const { gx, gz } = worldToGridTile(hit.x, hit.z);
          const item = this.findItemAtTile(gx, gz);
          if (item && item.kind === 'plot') {
            this.isDragAction = true;
            this.dragActionMode = this.toolState.tool;
            this.controls.enabled = false;
            this.handleTileAction(gx, gz, false);
            this.lastDragPlotId = item.id;
          }
        }
      } else if (isPrimary && this.toolState.tool === 'interact' && !this.editModeActive && !this.isVisitingFriend) {
        // Swipe directly across ready crop plots to harvest smoothly while keeping grass/building drags on camera pan!
        const hit = this.getPointerWorldHit(e.clientX, e.clientY);
        if (hit) {
          const { gx, gz } = worldToGridTile(hit.x, hit.z);
          const item = this.findItemAtTile(gx, gz);
          if (item && item.kind === 'plot' && getCropStage(item.plot, this.state.simTime).stage === 3) {
            this.isDragAction = true;
            this.dragActionMode = 'harvest';
            this.controls.enabled = false;
            this.handleTileAction(gx, gz, false);
            this.lastDragPlotId = item.id;
          }
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.gameMode !== 'playing') return;
      if (this.cameraViewMode === 'first_person') {
        if (this.fpLookPointerId === e.pointerId) {
          if (e.pointerType === 'mouse' && e.buttons === 0) {
            this.fpLookPointerId = null;
            return;
          }
          const dx = e.clientX - this.fpLastLookPos.x;
          const dy = e.clientY - this.fpLastLookPos.y;
          this.fpLastLookPos = { x: e.clientX, y: e.clientY };
          this.fpController.addLookDelta(dx, dy);
        }
        return;
      }
      if (this.activeTouchIds.size > 1) return;
      const now = performance.now();
      if (!this.isDragAction && now - this.lastRaycastAt < 40) return;
      this.lastRaycastAt = now;

      const hit = this.getPointerWorldHit(e.clientX, e.clientY);
      if (!hit) return;
      const { gx, gz } = worldToGridTile(hit.x, hit.z);
      this.hoverTile = { gx, gz };
      this.updateGhostVisual();

      if (this.isPointerDown && this.isDragAction && this.dragActionMode) {
        if (this.dragActionMode === 'edit_paint') {
          const key = `${gx}_${gz}`;
          if (key !== this.lastPaintTileKey && this.toolState.placingKind) {
            this.lastPaintTileKey = key;
            this.handleTileAction(gx, gz, true);
          }
        } else if (this.dragActionMode === 'edit_move') {
          this.updateGhostVisual();
        } else {
          const item = this.findItemAtTile(gx, gz);
          if (item && item.kind === 'plot' && item.id !== this.lastDragPlotId) {
            const stage = getCropStage(item.plot, this.state.simTime).stage;
            const validSweep =
              (this.dragActionMode === 'harvest' && stage === 3) ||
              (this.dragActionMode === 'plant' && !item.plot);
            if (validSweep) {
              this.lastDragPlotId = item.id;
              this.handleTileAction(gx, gz, true);
            }
          }
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (this.cameraViewMode === 'first_person') {
        if (this.fpLookPointerId === e.pointerId) {
          this.fpLookPointerId = null;
          const dist = Math.hypot(e.clientX - this.fpDownPos.x, e.clientY - this.fpDownPos.y);
          const tapThreshold = e.pointerType === 'touch' ? 14 : 9;
          const isPrimary = e.pointerType !== 'mouse' || e.button === 0;
          if (this.gameMode === 'playing' && isPrimary && dist < tapThreshold) {
            const rect = this.renderer.domElement.getBoundingClientRect();
            const ndcX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
            const ndcY = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
            const hit = this.raycastFpTarget(ndcX, ndcY);
            if (hit) {
              this.executeFpTarget(hit);
              this.updateFpInteractTarget();
            }
          }
        }
        return;
      }
      if (e.pointerType === 'touch') {
        this.activeTouchIds.delete(e.pointerId);
      }
      if (this.gameMode !== 'playing') {
        resetDragState();
        return;
      }
      const wasDragAction = this.isDragAction;
      const wasDragMode = this.dragActionMode;
      const wasMultiTouch = this.hadMultiTouch;
      if (this.activeTouchIds.size === 0) {
        resetDragState();
        this.hadMultiTouch = false;
      }

      if (wasMultiTouch) return;
      // Finish drag-to-move drop in Edit Mode
      if (wasDragMode === 'edit_move' && this.editModeActive && this.toolState.movingItemId) {
        const movingId = this.toolState.movingItemId;
        const orig = this.editDragOrigPos;
        this.editDragOrigPos = null;
        const hit = this.getPointerWorldHit(e.clientX, e.clientY);
        if (hit && this.toolState.placingKind) {
          const { gx, gz } = worldToGridTile(hit.x, hit.z);
          if (canPlaceItem(this.state, this.toolState.placingKind, gx, gz, this.toolState.rotation, movingId)) {
            this.handleTileAction(gx, gz, false);
            return;
          }
        }
        // Revert to original spot if dropped on invalid tile or barely moved
        if (orig) {
          const item = this.state.items.find((i) => i.id === movingId);
          if (item) {
            item.x = orig.x;
            item.z = orig.z;
            item.rotation = orig.rot;
            this.createOrReplaceItemMesh(item);
          }
        }
        this.toolState.movingItemId = null;
        this.toolState.placingKind = null;
        this.toolState.tool = 'edit';
        this.ghostGroup.visible = false;
        this.updateEditSelectionHighlight();
        this.emitEditModeState();
        return;
      }
      if (wasDragMode === 'edit_paint') {
        return;
      }
      const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
      const tapThreshold = e.pointerType === 'touch' ? 14 : 8;
      const isPrimary = e.pointerType !== 'mouse' || e.button === 0;
      if (!wasDragAction && isPrimary && dist < tapThreshold) {
        // In Edit Mode, block all normal gameplay clicks so players can freely pick up/move/rotate any item!
        if (this.editModeActive) {
          this.cb.onRadialPlot(null);
          this.cb.onDecorAction?.(null);
          const hitEditItem = this.findInteractiveItemHit(e.clientX, e.clientY);
          if (hitEditItem) {
            if (this.toolState.tool === 'place' && this.toolState.movingItemId) {
              this.handleTileAction(hitEditItem.x, hitEditItem.z, false);
            } else if (this.toolState.tool === 'place' && this.toolState.placingKind) {
              this.handleTileAction(hitEditItem.x, hitEditItem.z, false);
            } else {
              this.setSelectedItem(hitEditItem.id);
              farmAudio.playClick();
              this.triggerSquash(hitEditItem.id, 0.14);
            }
            return;
          }
          const hit = this.getPointerWorldHit(e.clientX, e.clientY);
          if (hit) {
            const { gx, gz } = worldToGridTile(hit.x, hit.z);
            this.handleTileAction(gx, gz, false);
          } else if (this.toolState.tool === 'edit') {
            this.setSelectedItem(null);
          }
          return;
        }
        // Check NPC visitor / roadside stand / order board / pickup truck first
        const special = this.findSpecialHit(e.clientX, e.clientY);
        if (special) {
          this.cb.onRadialPlot(null);
          this.cb.onDecorAction?.(null);
        }
        if (special === 'npc_visitor') {
          this.triggerAcceptNpc();
          return;
        }
        if (special === 'roadside') {
          this.cb.onOpenRoadside();
          return;
        }
        if (special === 'bank') {
          this.cb.onOpenBank?.();
          return;
        }
        if (special === 'truck_rewards') {
          this.triggerCollectTruckRewards();
          return;
        }
        if (special === 'order_board') {
          const q = ensureTruckQueue(this.state);
          if (q.pendingOrders > 0 && q.readyToCollect) {
            this.triggerCollectTruckRewards();
            return;
          }
          this.cb.onOpenOrders();
          return;
        }
        if (special === 'mine') {
          this.cb.onOpenSpecialZone?.('mine');
          return;
        }
        if (special === 'fishing_lake') {
          this.cb.onOpenSpecialZone?.('fishing_lake');
          return;
        }
        if (special === 'town') {
          this.cb.onOpenSpecialZone?.('town');
          return;
        }
        if (special === 'mystery_box') {
          this.triggerOpenMysteryBox();
          return;
        }

        // Check free-roaming living pets directly at their live 3D world position!
        const hitPet = this.findPetHit(e.clientX, e.clientY);
        if (hitPet) {
          this.cb.onRadialPlot(null);
          this.cb.onDecorAction?.(null);
          this.handlePetInteract(hitPet);
          return;
        }

        // Direct 3D mesh raycast for tall buildings (Barn, Silo, Decoration Shed, machines, pens, fruit trees)
        const hitBuilding = this.findInteractiveItemHit(e.clientX, e.clientY);
        if (hitBuilding) {
          this.cb.onRadialPlot(null);
          this.cb.onDecorAction?.(null);
          this.handleTileAction(hitBuilding.x, hitBuilding.z, false);
          return;
        }

        // Direct 3D raycast for clickable Expansion Signs & locked zone props
        const hitLockedZone = this.findLockedZoneSignHit(e.clientX, e.clientY);
        if (hitLockedZone) {
          this.cb.onRadialPlot(null);
          this.cb.onDecorAction?.(null);
          this.handleLockedZoneClick(hitLockedZone);
          return;
        }

        const hit = this.getPointerWorldHit(e.clientX, e.clientY);
        if (hit) {
          const { gx, gz } = worldToGridTile(hit.x, hit.z);
          this.handleTileAction(gx, gz, false);
        } else {
          this.cb.onRadialPlot(null);
          this.cb.onDecorAction?.(null);
        }
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (this.fpLookPointerId === e.pointerId) {
        this.fpLookPointerId = null;
      }
      if (e.pointerType === 'touch') {
        this.activeTouchIds.delete(e.pointerId);
      }
      if (this.activeTouchIds.size === 0) {
        this.hadMultiTouch = false;
        if (this.cameraViewMode === 'orbit') resetDragState();
      }
    };

    const onWindowBlur = () => {
      this.activeTouchIds.clear();
      this.hadMultiTouch = false;
      this.clearFpInputs();
      if (this.cameraViewMode === 'orbit') resetDragState();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        onWindowBlur();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      unlockAudio();
      if (this.gameMode !== 'playing') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyV') {
        this.setCameraViewMode(this.cameraViewMode === 'orbit' ? 'first_person' : 'orbit');
        return;
      }
      if (this.cameraViewMode === 'first_person') {
        if (e.code === 'KeyI' || e.code === 'KeyE') {
          e.preventDefault();
          if (!e.repeat) {
            this.clearFpInputs();
            this.cb.onToggleFpInventory?.();
          }
          return;
        }
        if (this.fpInventoryOpen) {
          // Let Escape close Inventory in App.tsx without exiting FPV
          return;
        }
        if (e.code === 'Escape') {
          this.setCameraViewMode('orbit');
          return;
        }
        // Number keys 1..9 switch Hotbar active slot immediately
        if (e.code.startsWith('Digit') && e.code.length === 6) {
          const n = Number(e.code.charAt(5));
          if (n >= 1 && n <= HOTBAR_SIZE) {
            e.preventDefault();
            this.setFpActiveSlot(n - 1);
            return;
          }
        }
        // OS shortcuts (Cmd/Ctrl/Alt) swallow keyup events — prevent stuck walking!
        if (e.ctrlKey || e.metaKey || e.altKey) {
          this.fpController.clearKeysOnly();
          return;
        }
        if (e.code === 'Space') {
          e.preventDefault();
          if (!e.repeat) this.fpController.jump();
          return;
        }
        if (e.code === 'KeyF') {
          e.preventDefault();
          if (!e.repeat) this.triggerFpInteract();
          return;
        }
        if (
          e.code === 'ArrowUp' ||
          e.code === 'ArrowDown' ||
          e.code === 'ArrowLeft' ||
          e.code === 'ArrowRight'
        ) {
          e.preventDefault();
        }
        this.fpController.setKey(e.code, true);
        return;
      }
      if (e.code === 'KeyR') {
        if (this.toolState.tool === 'place') this.rotatePlacement();
        else if (this.selectedItemId) this.rotateSelectedItem();
      } else if (e.code === 'KeyG') {
        this.updateSettings({ showGrid: !this.state.settings.showGrid });
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Meta' || e.key === 'Control' || e.key === 'Alt') {
        this.fpController.clearKeysOnly();
        return;
      }
      this.fpController.setKey(e.code, false);
    };

    const onContextMenu = (e: MouseEvent) => {
      if (this.cameraViewMode === 'first_person') {
        e.preventDefault();
        e.stopPropagation();
        this.fpLookPointerId = null;
        return;
      }
      if (this.toolState.tool === 'place') {
        e.preventDefault();
        this.setToolState({ tool: 'interact', placingKind: null, movingItemId: null });
        this.cb.onToolModeChange?.('interact');
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.disposePostProcessing();
      this.cb.onContextLost?.(true);
    };
    const onContextRestored = () => {
      if (this.disposed) return;
      const gl = this.renderer?.getContext();
      if (!gl || gl.isContextLost()) return;
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.contextLost = false;
      this.bloomFallbackDisabled = false;
      this.shadowFallbackDisabled = false;
      this.shaderEmptyFailLogged = false;
      this.thumbnailCache = null;
      this.cb.onContextLost?.(false);
      try {
        this.applyGraphicsSettings(true, true);
        this.renderScene();
      } catch {
        // Ignore transient restore error; next frame will retry cleanly
      }
      this.scheduleNextFrame();
    };

    const onWheel = (e: WheelEvent) => {
      if (this.cameraViewMode !== 'first_person' || this.gameMode !== 'playing' || this.fpInventoryOpen) {
        return;
      }
      if (Math.abs(e.deltaY) < 4) return;
      e.preventDefault();
      const dir = e.deltaY > 0 ? 1 : -1;
      const cur = Math.max(0, Math.min(HOTBAR_SIZE - 1, this.state.settings.fpActiveSlot ?? 0));
      const next = (cur + dir + HOTBAR_SIZE) % HOTBAR_SIZE;
      this.setFpActiveSlot(next);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('touchstart', unlockAudio, { passive: true });
    dom.addEventListener('webglcontextlost', onContextLost, false);
    dom.addEventListener('webglcontextrestored', onContextRestored, false);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('pagehide', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('contextmenu', onContextMenu, true);

    this.resizeObserver = new ResizeObserver(() => {
      if (this.disposed || this.contextLost) return;
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      const aspect = w / h;
      this.camera.aspect = aspect;
      if (this.cameraViewMode === 'orbit') {
        this.camera.fov = aspect < 1 ? Math.min(64, 36 / Math.sqrt(aspect)) : 36;
      }
      this.controls.maxDistance = aspect < 1 ? 92 : 80;
      this.camera.updateProjectionMatrix();
      this.effectiveDpr = this.computeEffectiveDpr();
      this.renderer.setPixelRatio(this.effectiveDpr);
      this.renderer.setSize(w, h);
      if (this.composer) {
        this.composer.setPixelRatio(Math.min(this.effectiveDpr, 1.0));
        this.composer.setSize(w, h);
      }
      if (this.bloomPass) {
        this.bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
      }
      this.renderScene();
    });
    this.resizeObserver.observe(this.container);

    const onStudioModelReady = () => {
      if (!this.disposed) this.rebuildStudioPreviewMeshes();
    };
    window.addEventListener(STUDIO_MODELS_READY_EVENT, onStudioModelReady);
    this.cleanupListeners = () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('touchstart', unlockAudio);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('blur', onWindowBlur);
      window.removeEventListener('pagehide', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('contextmenu', onContextMenu, true);
      window.removeEventListener(STUDIO_MODELS_READY_EVENT, onStudioModelReady);
      this.resizeObserver?.disconnect();
    };
  }

  private cleanupListeners: () => void = () => {};

  // ---------- DAY / NIGHT CYCLE ----------

  private updateLighting(dt: number) {
    // Authoritative 5-min day cycle (Morning -> Noon -> Evening) & 20-min Weather (active 3 min per roll)
    // Optional user HDRI sky override from GraphicsModal lets players inspect every mood immediately.
    const clock = computeWorldClock(Date.now() + this.serverOffsetMs);
    this.activeClock = clock;
    const econ = this.state.economyConfig;
    const mode = this.graphics.lightingMode || 'auto';
    const timeOv = econ?.worldTimeOverride && econ.worldTimeOverride !== 'auto' ? econ.worldTimeOverride : null;
    const weatherOv =
      econ?.worldWeatherOverride && econ.worldWeatherOverride !== 'auto' ? econ.worldWeatherOverride : null;

    let t = clock.lightingTime;
    if (timeOv) {
      t =
        timeOv === 'morning'
          ? 0.3
          : timeOv === 'noon'
            ? 0.5
            : timeOv === 'golden'
              ? 0.72
              : 0.02;
    } else if (econ?.worldTimeFrozen) {
      if (this.frozenLightingTime === null) this.frozenLightingTime = clock.lightingTime;
      t = this.frozenLightingTime;
    } else {
      this.frozenLightingTime = null;
      t =
        mode === 'day'
          ? 0.5
          : mode === 'golden'
            ? 0.72
            : mode === 'overcast'
              ? 0.44
              : mode === 'night'
                ? 0.02
                : clock.lightingTime;
    }

    const weather: WeatherKind | 'clear' = weatherOv
      ? weatherOv
      : mode === 'overcast'
        ? 'rain'
        : mode === 'day' || mode === 'golden' || mode === 'night'
          ? 'clear'
          : clock.weatherEffective;
    this.updateWeatherVisuals(dt, weatherOv ? weatherOv : mode === 'overcast' ? clock.weatherEffective : weather);

    // Realistic tilted celestial arc across the sky (East -> High South -> West)
    // lightingTime flows continuously 0.24 (dawn) -> 0.50 (noon) -> 0.76 (dusk) -> 0.0 (midnight) -> 0.24
    const sunAngle = (t - 0.25) * Math.PI * 2;
    const moonAngle = sunAngle + Math.PI;
    const arcTilt = 0.46; // ~26 deg latitude tilt so shadows swing naturally across the farm

    const sunElev = Math.sin(sunAngle); // -1..1
    const moonElev = Math.sin(moonAngle); // opposite sun

    // Normalized celestial directions
    const sunDirX = Math.cos(sunAngle);
    const sunDirY = sunElev;
    const sunDirZ = Math.sin(arcTilt) * (0.45 + Math.abs(Math.sin(sunAngle)) * 0.55) * -1.0;

    const moonDirX = Math.cos(moonAngle);
    const moonDirY = moonElev;
    const moonDirZ = Math.sin(arcTilt) * (0.45 + Math.abs(Math.sin(moonAngle)) * 0.55) * -0.85;

    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.12) / 0.42, 0, 1);
    const nightFactor = THREE.MathUtils.clamp((-sunElev + 0.08) / 0.36, 0, 1);
    const twilightFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.08) / 0.24, 0, 1);

    // Position Sun light & Sun disc on smooth orbital sphere
    const sunRadius = 42;
    const sx = sunDirX * sunRadius;
    const sy = Math.max(5.5, sunElev * sunRadius);
    const sz = Math.abs(sunDirZ) * 28 + 6;
    this.sunLight.position.set(sx, sy, sz);
    this.sunDisc.position.set(sunDirX * 82, sunDirY * 72 + 4, -52 + sunDirZ * 26);
    this.sunDisc.visible = sunElev > -0.06 && weather !== 'rain' && weather !== 'snow';

    // Position Moon light & Cratered Moon disc opposite the sun
    const mx = moonDirX * sunRadius;
    const my = Math.max(7.0, moonElev * sunRadius);
    const mz = Math.abs(moonDirZ) * 26 - 8;
    this.moonLight.position.set(mx, my, mz);
    this.moonDisc.position.set(moonDirX * 80, moonDirY * 68 + 6, -54 + moonDirZ * 24);
    this.moonDisc.visible = moonElev > -0.04 && weather !== 'rain';
    this.moonDisc.lookAt(0, 0, 0);

    // Select matching procedural HDRI environment map cleanly (zero per-frame baking!)
    const targetHdri: HdriPresetId =
      mode === 'overcast' || (mode === 'auto' && weather === 'rain')
        ? 'overcast'
        : nightFactor > 0.55
          ? 'night'
          : twilightFactor > 0.38
            ? 'golden'
            : 'day';
    const nextEnv = this.hdriBank?.maps[targetHdri];
    if (nextEnv && this.activeHdriId !== targetHdri) {
      this.activeHdriId = targetHdri;
      this.scene.environment = nextEnv;
    }

    // Switch single active shadow caster seamlessly between Sun (day) and Moon (night)
    const shadowsEnabled = !this.isSoftwareGl && this.graphics.shadowQuality !== 'off';
    const wantMoonShadow = sunElev <= 0.02;
    if (shadowsEnabled) {
      if (wantMoonShadow && this.shadowCasterActive !== 'moon') {
        this.shadowCasterActive = 'moon';
        this.sunLight.castShadow = false;
        this.moonLight.castShadow = true;
      } else if (!wantMoonShadow && this.shadowCasterActive !== 'sun') {
        this.shadowCasterActive = 'sun';
        this.moonLight.castShadow = false;
        this.sunLight.castShadow = true;
      }
    } else {
      this.sunLight.castShadow = false;
      this.moonLight.castShadow = false;
    }

    // Sky / horizon color blending modulated by Weather
    const skyDay = _color.setHex(
      weather === 'rain' ? 0x5d768c : weather === 'snow' ? 0xb8d0e4 : weather === 'heat' ? 0x7cbde6 : 0x7ec6f2
    );
    const skyTwilight = new THREE.Color(weather === 'snow' ? 0xa48da8 : 0xf08c48);
    const skyNight = new THREE.Color(0x0d1936);
    const targetSky = skyNight.clone().lerp(skyDay, dayFactor).lerp(skyTwilight, twilightFactor * 0.78);

    (this.scene.background as THREE.Color).copy(targetSky);
    (this.scene.fog as THREE.Fog).color.copy(targetSky);
    (this.scene.fog as THREE.Fog).near =
      weather === 'rain' ? 28 : weather === 'snow' ? 32 : THREE.MathUtils.lerp(36, 48, dayFactor);
    (this.scene.fog as THREE.Fog).far =
      weather === 'rain' ? 82 : weather === 'snow' ? 88 : THREE.MathUtils.lerp(96, 120, dayFactor);

    // Rich crisp sunlight with warm/cool Kelvin balance & golden-hour long shadows
    const sunColDay = new THREE.Color(
      weather === 'rain' ? 0xcad8e8 : weather === 'snow' ? 0xebf2ff : weather === 'heat' ? 0xffdd94 : 0xfff4d6
    );
    const sunColSet = new THREE.Color(0xff8438);
    this.sunLight.color.copy(sunColDay).lerp(sunColSet, twilightFactor * 0.86);
    const wMult = weather === 'rain' ? 0.62 : weather === 'snow' ? 0.88 : weather === 'heat' ? 1.14 : 1.0;
    this.sunLight.intensity = dayFactor * 2.65 * wMult;

    // Sky-to-ground hemisphere bounce light matching the exact Rayleigh sky & green meadow
    const hemiSkyDay = new THREE.Color(weather === 'rain' ? 0x758ca1 : 0x8cc2f5);
    const hemiSkyTwilight = new THREE.Color(0xf09c6e);
    const hemiSkyNight = new THREE.Color(0x284375);
    this.hemiLight.color
      .copy(hemiSkyNight)
      .lerp(hemiSkyDay, dayFactor)
      .lerp(hemiSkyTwilight, twilightFactor * 0.42);
    this.hemiLight.groundColor.setHex(
      weather === 'snow' ? 0x6c7c8c : dayFactor > 0.3 ? 0x354d1e : 0x111a26
    );
    this.hemiLight.intensity =
      (0.18 + dayFactor * 0.28 + twilightFactor * 0.08) *
      (weather === 'snow' ? 1.18 : weather === 'rain' ? 1.15 : 1.0);

    // Crisp silvery-blue directional moonlight at night
    const moonVis = THREE.MathUtils.clamp((moonElev + 0.05) / 0.32, 0, 1);
    const moonWeatherMult = weather === 'rain' ? 0.45 : weather === 'snow' ? 1.18 : 1.0;
    this.moonLight.intensity = nightFactor * moonVis * 0.84 * moonWeatherMult;
    this.moonLight.color.setHex(weather === 'snow' ? 0xd4e6ff : 0xaacbff);

    // Subtle atmospheric silhouette rim light
    if (this.rimLight) {
      const rimBase = this.graphics.quality === 'low' ? 0 : this.graphics.quality === 'ultra' ? 0.24 : 0.16;
      this.rimLight.intensity = rimBase * (0.35 + dayFactor * 0.65);
      this.rimLight.color.setHex(twilightFactor > 0.35 ? 0xffb380 : 0x8ec4ff);
    }

    // HDRI Environment IBL intensity + gentle ACES Filmic exposure adaptation
    const envWeatherMult = weather === 'rain' ? 0.92 : weather === 'snow' ? 1.14 : 1.0;
    (this.scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity =
      (0.28 + dayFactor * 0.44 + twilightFactor * 0.14) * envWeatherMult;
    const baseExp = this.graphics.quality === 'ultra' ? 1.08 : this.graphics.quality === 'low' ? 1.04 : 1.06;
    this.renderer.toneMappingExposure =
      baseExp + nightFactor * 0.14 + (weather === 'rain' ? 0.08 : 0);

    // Subtle rain wetness on meadow, dirt road, gravel driveway, and 3D grass foliage
    if (this.meadowMat && this.roadMat && this.drivewayMat) {
      const targetWet = weather === 'rain' ? 1.0 : 0.0;
      const targetGrassRough = weather === 'rain' ? 0.56 : 1.0;
      const targetRoadRough = weather === 'rain' ? 0.54 : 1.0;
      const targetDriveRough = weather === 'rain' ? 0.58 : 1.0;
      const damp = 1 - Math.exp(-2.2 * dt);
      this.grassRainWetness = THREE.MathUtils.lerp(this.grassRainWetness, targetWet, damp);
      this.meadowMat.roughness = THREE.MathUtils.lerp(this.meadowMat.roughness, targetGrassRough, damp);
      if (this.rimBorderMat) {
        this.rimBorderMat.roughness = THREE.MathUtils.lerp(this.rimBorderMat.roughness, targetGrassRough, damp);
      }
      this.roadMat.roughness = THREE.MathUtils.lerp(this.roadMat.roughness, targetRoadRough, damp);
      this.drivewayMat.roughness = THREE.MathUtils.lerp(this.drivewayMat.roughness, targetDriveRough, damp);
      this.meadowShader?.setRainWetness(this.grassRainWetness);
      this.rimBorderShader?.setRainWetness(this.grassRainWetness);
      this.meadowScatter?.setRainWetness(this.grassRainWetness);
      this.meadowScatter?.setSunDir(this.sunDisc.position);
    }

    // Physically-based Sky Dome uniforms (Rayleigh/Mie + Volumetric FBM Clouds + Belt of Venus + Milky Way)
    if (this.skyDome && this.skyDomeMat) {
      this.skyDome.visible = this.graphics.atmosphereEnabled;
      const zenithDay = _vec3.set(
        weather === 'rain' ? 0.25 : weather === 'snow' ? 0.48 : 0.12,
        weather === 'rain' ? 0.34 : weather === 'snow' ? 0.62 : 0.42,
        weather === 'rain' ? 0.46 : weather === 'snow' ? 0.78 : 0.88
      );
      const zenithNight = _vec3b.set(0.018, 0.036, 0.115);
      const u = this.skyDomeMat.uniforms;
      u.uTime.value = this.elapsedClock;
      u.topColor.value
        .setRGB(zenithNight.x, zenithNight.y, zenithNight.z)
        .lerp(new THREE.Color(zenithDay.x, zenithDay.y, zenithDay.z), dayFactor)
        .lerp(new THREE.Color(0x3a2d5e), twilightFactor * 0.6);
      u.horizonColor.value.copy(targetSky);
      u.groundColor.value.setHex(dayFactor > 0.25 ? 0x3b6326 : 0x0c1424);
      u.sunDir.value.copy(this.sunDisc.position).normalize();
      u.sunColor.value.copy(this.sunLight.color);
      u.sunGlowIntensity.value = this.sunDisc.visible ? 0.48 + twilightFactor * 0.86 : 0.0;
      u.moonDir.value.copy(this.moonDisc.position).normalize();
      u.moonColor.value.setHex(0xb8d4ff);
      u.moonGlowIntensity.value = this.moonDisc.visible ? nightFactor * moonVis * 0.95 : 0.0;
      u.uTwilight.value = twilightFactor;
      u.uNight.value = nightFactor;
      u.uCloudCoverage.value =
        weather === 'rain' ? 0.82 : weather === 'snow' ? 0.68 : weather === 'heat' ? 0.28 : 0.46;
      u.uCloudOpacity.value =
        weather === 'rain' ? 0.92 : nightFactor > 0.6 ? 0.35 : 0.82;
      u.uCloudTint.value
        .setHex(weather === 'rain' ? 0x9aa8b8 : 0xfffdf8)
        .lerp(new THREE.Color(0xffb580), twilightFactor * 0.72)
        .lerp(new THREE.Color(0x3b5073), nightFactor * 0.82);
      u.uCloudShadow.value
        .setHex(weather === 'rain' ? 0x4b5b6e : 0x7b9cc2)
        .lerp(new THREE.Color(0x7c516b), twilightFactor * 0.62)
        .lerp(new THREE.Color(0x162238), nightFactor * 0.85);
    }

    // Harmonize 3D drifting clouds with sky dome sun/twilight/rain/night tints
    if (this.cloudMat) {
      this.cloudMat.color
        .setHex(weather === 'rain' ? 0x9aa8b8 : 0xffffff)
        .lerp(new THREE.Color(0xffcaa0), twilightFactor * 0.58)
        .lerp(new THREE.Color(0x3a4d6d), nightFactor * 0.76);
      this.cloudMat.sheenColor.copy(this.sunLight.color);
      this.cloudMat.opacity = nightFactor > 0.7 ? 0.52 : weather === 'rain' ? 0.9 : 0.84;
    }

    if (this.sunHaloSprite) {
      this.sunHaloSprite.visible = this.graphics.atmosphereEnabled && this.sunDisc.visible;
      (this.sunHaloSprite.material as THREE.SpriteMaterial).color.copy(this.sunLight.color);
      (this.sunHaloSprite.material as THREE.SpriteMaterial).opacity =
        0.58 + twilightFactor * 0.36;
    }
    if (this.moonHaloSprite) {
      this.moonHaloSprite.visible = this.graphics.atmosphereEnabled && this.moonDisc.visible;
      (this.moonHaloSprite.material as THREE.SpriteMaterial).opacity =
        nightFactor * moonVis * 0.84;
    }

    // Dual-layer crossed water normal scrolling for shimmering PBR reflections
    if (this.graphics.waterReflections && this.textures?.waterNormal) {
      this.textures.waterNormal.offset.x = (this.textures.waterNormal.offset.x + dt * 0.042) % 1;
      this.textures.waterNormal.offset.y = (this.textures.waterNormal.offset.y + dt * 0.028) % 1;
      this.textures.waterNormal2.offset.x = (this.textures.waterNormal2.offset.x - dt * 0.031 + 1) % 1;
      this.textures.waterNormal2.offset.y = (this.textures.waterNormal2.offset.y + dt * 0.037) % 1;
    }

    // Gently twinkling stars during dusk/night
    const starAlpha = THREE.MathUtils.clamp((0.42 - dayFactor) * 2.2, 0, 0.95);
    const starTwinkle = 0.88 + Math.sin(this.elapsedClock * 3.1) * 0.12;
    (this.stars.material as THREE.PointsMaterial).opacity = starAlpha * starTwinkle;

    // Warm glowing lanterns, windows & headlights during evening/night
    const eveningGlow = THREE.MathUtils.clamp(twilightFactor * 0.55 + nightFactor * 1.0, 0, 1);
    this.mats.windowGlow.emissiveIntensity = 0.12 + eveningGlow * 2.5;
    this.mats.lanternBulb.emissiveIntensity = 0.35 + eveningGlow * 3.4;
    this.mats.headlightGlow.emissiveIntensity = 0.18 + eveningGlow * 2.4;
    const beamMat = this.truckGroup?.userData.headlightBeamMat as THREE.MeshBasicMaterial | undefined;
    if (beamMat) {
      beamMat.opacity = eveningGlow * 0.2;
    }
    if (this.bloomPass) {
      const baseStrength = this.graphics.quality === 'ultra' ? 0.15 : 0.11;
      this.bloomPass.strength = baseStrength + eveningGlow * 0.22 + twilightFactor * 0.07;
    }
    this.lanternLights.forEach((pl) => {
      pl.intensity = eveningGlow * 12.5;
    });
    this.landmarkGlowSprites.forEach((sp) => {
      (sp.material as THREE.SpriteMaterial).opacity = 0.08 + eveningGlow * 0.72;
    });
    this.itemMeshes.forEach((g) => {
      const sp = g.userData.lanternGlow as THREE.Sprite | undefined;
      if (sp) {
        (sp.material as THREE.SpriteMaterial).opacity = 0.18 + eveningGlow * 0.85;
      }
      g.traverse((obj) => {
        if (obj.userData.isGlowSprite && (obj as THREE.Sprite).isSprite && obj !== sp) {
          ((obj as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.08 + eveningGlow * 0.72;
        }
      });
      const jet = g.userData.fountainJet as THREE.Group | undefined;
      if (jet) {
        jet.rotation.y += dt * 1.8;
        jet.position.y = Math.sin(this.elapsedClock * 6) * 0.05;
      }
    });
  }

  // ---------- MAIN LOOP ----------

  private afterDraw(cb: () => void) {
    if (this.disposed || this.contextLost || !this.renderer) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext | null;
    if (!gl || gl.isContextLost() || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 90);
      return;
    }
    let sync: WebGLSync | null = null;
    try {
      sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    } catch {
      this.frameId = window.setTimeout(cb, 90);
      return;
    }
    if (!sync) {
      this.frameId = window.setTimeout(cb, 90);
      return;
    }
    const poll = () => {
      if (this.disposed || this.contextLost || gl.isContextLost()) {
        if (sync && !gl.isContextLost()) {
          try {
            gl.deleteSync(sync);
          } catch {
            // Context already lost
          }
        }
        return;
      }
      let st: unknown = null;
      try {
        st = gl.getSyncParameter(sync!, gl.SYNC_STATUS);
      } catch {
        this.frameId = window.setTimeout(cb, 90);
        return;
      }
      if (st === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 8);
      } else {
        try {
          gl.deleteSync(sync!);
        } catch {
          // Ignore deleteSync error on context drop
        }
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 8);
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.contextLost) {
      this.frameId = window.setTimeout(this.tick, 200);
      return;
    }
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private renderScene() {
    if (this.disposed || this.contextLost || !this.renderer) return;
    const gl = this.renderer.getContext();
    if (!gl || gl.isContextLost()) return;
    if (!this.isSoftwareGl && this.graphics.bloomEnabled && this.composer) {
      try {
        this.composer.render();
        return;
      } catch {
        this.disposePostProcessing();
        this.graphics = { ...this.graphics, bloomEnabled: false };
      }
    }
    try {
      this.renderer.render(this.scene, this.camera);
    } catch {
      if (gl.isContextLost()) {
        this.contextLost = true;
        this.disposePostProcessing();
        this.cb.onContextLost?.(true);
      }
    }
  }

  public captureScreenshot(): string | null {
    try {
      if (this.disposed || this.contextLost || !this.renderer) return null;
      const gl = this.renderer.getContext();
      if (!gl || gl.isContextLost()) return null;
      this.renderScene();
      const src = this.renderer.domElement;
      if (!src || src.width === 0 || src.height === 0) return null;
      const maxW = 640;
      const scale = Math.min(1, maxW / src.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(src.width * scale));
      canvas.height = Math.max(1, Math.round(src.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.72);
    } catch (err) {
      recordDebugLog(
        'error',
        `captureScreenshot failed: ${err instanceof Error ? err.message : String(err)}`,
        err instanceof Error ? err.stack : undefined,
        'FarmEngine.captureScreenshot'
      );
      return null;
    }
  }

  public consumeProductForFeedListing(productId: ProductId, qty: number): { ok: boolean; error?: string } {
    const cleanQty = Math.max(1, Math.floor(qty));
    const have = this.state.inventory[productId] || 0;
    if (have < cleanQty) {
      return { ok: false, error: 'สินค้าในโรงนาไม่พอ' };
    }
    this.state.inventory[productId] = have - cleanQty;
    if (this.state.inventory[productId] === 0) delete this.state.inventory[productId];
    this.saveAndEmit();
    return { ok: true };
  }

  public buyProductFromFeedListing(
    productId: ProductId,
    qty: number,
    price: number
  ): { ok: boolean; error?: string } {
    const cleanQty = Math.max(1, Math.floor(qty));
    const cleanPrice = Math.max(0, Math.round(price));
    if (this.state.coins < cleanPrice) {
      farmAudio.playError();
      return { ok: false, error: 'เหรียญไม่พอซื้อรายการนี้' };
    }
    const targetStorage = PRODUCTS[productId]?.storage === 'silo' ? 'silo' : 'barn';
    const capacity = targetStorage === 'silo' ? this.state.siloCapacity : this.state.barnCapacity;
    const used = getStorageUsed(this.state, targetStorage);
    if (used + cleanQty > capacity) {
      farmAudio.playError();
      return {
        ok: false,
        error:
          targetStorage === 'silo'
            ? 'ยุ้งฉางเต็มแล้ว กรุณาขายของหรืออัปเกรด'
            : 'โรงนาเต็มแล้ว กรุณาขายของหรืออัปเกรด',
      };
    }
    this.state.coins -= cleanPrice;
    this.state.inventory[productId] = (this.state.inventory[productId] || 0) + cleanQty;
    this.state.stats.npcTrades = (this.state.stats.npcTrades || 0) + 1;
    farmAudio.playCoin();
    this.saveAndEmit();
    return { ok: true };
  }

  private tick = () => {
    if (this.disposed) return;
    if (this.contextLost) {
      this.frameId = window.setTimeout(this.tick, 200);
      return;
    }
    const now = performance.now();

    // Smooth FPS cap limiter on real GPUs (with 1.2ms epsilon to align cleanly with 60/90/120Hz displays)
    if (!this.isSoftwareGl && this.graphics.fpsCap > 0) {
      const targetInterval = 1000 / this.graphics.fpsCap;
      if (now - this.lastRenderAttemptMs < targetInterval - 1.2) {
        this.frameId = requestAnimationFrame(this.tick);
        return;
      }
    }
    this.lastRenderAttemptMs = now;

    const rawDtMs = Math.max(1, now - this.lastFrameMs);
    this.lastFrameMs = now;
    const rawDt = Math.min(rawDtMs / 1000, 0.05);
    // Exponentially smoothed delta removes micro-jitter for silky motion & camera damping
    this.smoothedDt = THREE.MathUtils.lerp(this.smoothedDt, rawDt, 0.28);
    const dt = this.smoothedDt;
    this.elapsedClock += dt;

    // EMA FPS telemetry tracker
    const instFps = 1000 / rawDtMs;
    this.smoothedFps = THREE.MathUtils.lerp(this.smoothedFps, Math.min(240, instFps), 0.14);
    this.smoothedFrameMs = THREE.MathUtils.lerp(this.smoothedFrameMs, Math.min(120, rawDtMs), 0.14);

    // Optional Auto Smooth FPS adaptive fallback on real GPUs
    if (!this.isSoftwareGl && this.graphics.autoSmoothFps && !this.autoScaledOnce) {
      const threshold = this.graphics.fpsCap > 0 ? this.graphics.fpsCap * 0.65 : 34;
      if (this.smoothedFps < threshold && this.elapsedClock > 4.0) {
        this.lowFpsAccumSec += rawDt;
        if (this.lowFpsAccumSec > 3.5) {
          this.lowFpsAccumSec = 0;
          this.autoScaledOnce = true;
          if (this.graphics.bloomEnabled) {
            this.updateGraphicsSettings({ bloomEnabled: false }, false);
            this.cb.onToast('ปรับเอฟเฟกต์อัตโนมัติเพื่อให้เฟรมเรตลื่นไหลขึ้น', 'ok');
          } else if (this.graphics.resolutionScale > 1.0) {
            this.updateGraphicsSettings({ resolutionScale: 1.0 }, false);
            this.cb.onToast('ปรับความคมชัดเป็น 1.0× อัตโนมัติเพื่อให้เฟรมเรตนิ่ง', 'ok');
          }
        }
      } else {
        this.lowFpsAccumSec = Math.max(0, this.lowFpsAccumSec - rawDt * 0.5);
      }
    }

    // 1. Simulation step (paused in 'paused' mode or read-only friend visit; modulated by active server weather)
    if (this.gameMode === 'playing' && !this.isVisitingFriend) {
      const weatherSpeed = this.activeClock.weatherActive
        ? WEATHER_META[this.activeClock.weather].cropSpeedMult
        : 1;
      advanceSimulation(this.state, dt * weatherSpeed);
    }

    // 2. Title screen smooth orbital tour OR First-Person walk OR damped Orbit camera preset
    if (this.gameMode === 'title') {
      this.titleAngle += dt * 0.12;
      const rad = 32;
      this.camera.position.set(
        Math.sin(this.titleAngle) * rad,
        10.5 + Math.sin(this.titleAngle * 0.7) * 0.9,
        Math.cos(this.titleAngle) * rad + 2.5
      );
      this.camera.lookAt(0, 2.2, 2.2);
    } else if (this.cameraViewMode === 'first_person') {
      if (this.gameMode === 'playing') {
        this.fpController.update(dt, this.camera, this.fpCollisionWorld);
        if (now - this.lastFpScanMs > 85) {
          this.lastFpScanMs = now;
          this.updateFpInteractTarget();
        }
      }
    } else {
      if (this.camPresetTarget) {
        const damp = 1 - Math.exp(-5.5 * dt);
        this.camera.position.lerp(this.camPresetTarget.pos, damp);
        this.controls.target.lerp(this.camPresetTarget.target, damp);
        if (this.camera.position.distanceTo(this.camPresetTarget.pos) < 0.08) {
          this.camPresetTarget = null;
        }
      }
      this.controls.update();
      // Clamp pan target inside symmetrical extended farm & west bridge boundaries
      this.controls.target.x = THREE.MathUtils.clamp(this.controls.target.x, -28, 34);
      this.controls.target.z = THREE.MathUtils.clamp(this.controls.target.z, -14, 42);
      this.controls.target.y = THREE.MathUtils.clamp(this.controls.target.y, 0, 2.5);
    }

    // 3. Ambient animations (windmill, clouds, tree sway, water ripple, butterflies, birds, fish, scythe, npc, crates)
    this.updateLighting(dt);
    this.updateTruck(dt);
    this.updateDropOrbs(dt);
    this.updateMysteryBox(dt);
    this.updateStudioPreviewAnimations(dt);
    this.syncRoadsideCrates();

    // Scythe arc sweep animation
    if (this.scytheAnimT >= 0) {
      this.scytheAnimT += dt * 4.2;
      if (this.scytheAnimT >= 1) {
        this.scytheMesh.visible = false;
        this.scytheAnimT = -1;
      } else {
        this.scytheMesh.rotation.y = -1.2 + this.scytheAnimT * 2.6;
        this.scytheMesh.rotation.z = Math.sin(this.scytheAnimT * Math.PI) * 0.35;
      }
    }

    // Butterflies fluttering with buoyant wingbeat lift impulses
    this.butterflies.forEach((b) => {
      const t = this.elapsedClock * 1.15 + b.phase;
      const flapPhase = this.elapsedClock * 19 + b.phase * 2.1;
      const flap = Math.sin(flapPhase) * 0.85;
      const liftBob = Math.cos(flapPhase) * 0.045;
      const nx = b.cx + Math.cos(t) * 1.45 + Math.sin(t * 2.3) * 0.35;
      const nz = b.cz + Math.sin(t * 0.72) * 1.25 + Math.cos(t * 1.9) * 0.28;
      const dx = nx - b.mesh.position.x;
      const dz = nz - b.mesh.position.z;
      b.mesh.position.set(
        nx,
        1.18 + Math.sin(t * 1.8) * 0.34 + liftBob,
        nz
      );
      if (Math.abs(dx) + Math.abs(dz) > 0.0002) {
        b.mesh.rotation.y = Math.atan2(dx, dz);
        b.mesh.rotation.x = 0.22;
      }
      (b.mesh.userData.leftWing as THREE.Mesh).rotation.y = flap;
      (b.mesh.userData.rightWing as THREE.Mesh).rotation.y = -flap;
    });

    // Sky birds alternating energetic wingbeat climbs & smooth banked thermal glides
    this.skyBirds.forEach((bird) => {
      const glideCycle = Math.sin(this.elapsedClock * 0.75 + bird.phase);
      const isFlapping = glideCycle > -0.15;
      bird.mesh.position.x += dt * bird.speed * (isFlapping ? 1.08 : 0.92);
      bird.mesh.position.y = bird.alt + Math.sin(this.elapsedClock * 1.1 + bird.phase) * 0.65;
      bird.mesh.position.z += Math.sin(this.elapsedClock * 0.55 + bird.phase) * dt * 0.9;
      if (bird.mesh.position.x > 44) bird.mesh.position.x = -44;
      const flap = isFlapping
        ? Math.sin(this.elapsedClock * 7.2 + bird.phase) * 0.44
        : 0.08 + Math.sin(this.elapsedClock * 1.5 + bird.phase) * 0.04;
      bird.mesh.rotation.z = Math.sin(this.elapsedClock * 0.55 + bird.phase) * 0.16;
      bird.mesh.rotation.x = isFlapping ? -0.05 : 0.06;
      (bird.mesh.userData.leftWing as THREE.Mesh).rotation.z = flap;
      (bird.mesh.userData.rightWing as THREE.Mesh).rotation.z = -flap;
    });

    // Pond koi fish undulating smoothly with glide-and-burst speed & tail propulsion
    this.pondFish.forEach((f) => {
      const burst = 0.65 + 0.45 * Math.max(0, Math.sin(this.elapsedClock * 1.6 + f.phase));
      const ang = this.elapsedClock * 0.56 + f.phase + Math.sin(this.elapsedClock * 0.9 + f.phase) * 0.25;
      const nx = Math.cos(ang) * f.radius;
      const nz = Math.sin(ang) * (f.radius * 1.2);
      const dx = nx - f.mesh.position.x;
      const dz = nz - f.mesh.position.z;
      f.mesh.position.set(nx, 0.085 + Math.sin(this.elapsedClock * 1.3 + f.phase) * 0.015, nz);
      if (Math.abs(dx) + Math.abs(dz) > 0.0001) {
        f.mesh.rotation.y = Math.atan2(dx, dz);
      }
      const tailPivot = f.mesh.userData.tailPivot as THREE.Group | undefined;
      if (tailPivot) {
        tailPivot.rotation.y = Math.sin(this.elapsedClock * (7.5 + burst * 6.5) + f.phase) * (0.38 + burst * 0.24);
      }
      f.mesh.rotation.z = Math.sin(this.elapsedClock * (3.2 + burst * 2.5) + f.phase) * 0.08;
    });
    if (this.pondSplashT > 0) {
      this.pondSplashT = Math.max(0, this.pondSplashT - dt);
    }
    const rippleBoost = this.pondSplashT > 0 ? 1 + (this.pondSplashT / 1.8) * 1.15 : 1;
    this.pondRipples.forEach((r) => {
      const cyc = (this.elapsedClock * 0.42 * rippleBoost + r.phase) % 1;
      const sc = 0.55 + cyc * (2.6 + (rippleBoost - 1) * 0.9);
      r.mesh.scale.set(sc, sc, 1);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.85, (1 - cyc) * (0.45 + (rippleBoost - 1) * 0.35));
    });

    // NPC Visitor AI: walks in from roadside, browses near stand, waves & asks price/buy, celebrates & walks away
    this.updateNpcAi(dt);

    this.clouds.forEach((c, i) => {
      c.position.x += dt * (0.45 + (i % 3) * 0.15);
      if (c.position.x > 46) c.position.x = -46;
    });

    this.waterMesh.position.y = 0.04 + Math.sin(this.elapsedClock * 1.8) * 0.02;

    this.ambientTrees.forEach((t, i) => {
      const sway = t.userData.swayGroup as THREE.Group | undefined;
      if (sway) {
        sway.rotation.z = Math.sin(this.elapsedClock * 1.3 + i * 0.7) * 0.04;
      }
    });

    this.meadowScatter?.setWindTime(this.elapsedClock);

    this.smokeTimer += dt;
    const emitSmokeNow = this.smokeTimer > 0.42;
    if (emitSmokeNow) this.smokeTimer = 0;

    for (const item of this.state.items) {
      const g = this.itemMeshes.get(item.id);
      if (!g) continue;

      // Squash & stretch juice (free-roaming pets use physics spring squash instead)
      const sq = this.squashAnims.get(item.id);
      if (sq && !isPetKind(item.kind)) {
        sq.t += dt * 4.5;
        if (sq.t >= 1) {
          g.scale.set(1, 1, 1);
          this.squashAnims.delete(item.id);
        } else {
          const w = Math.sin(sq.t * Math.PI * 2) * (1 - sq.t) * sq.strength;
          g.scale.set(1 - w * 0.65, 1 + w, 1 - w * 0.65);
        }
      }

      if (item.kind === 'windmill') {
        const blades = g.userData.windmillBlades as THREE.Group | undefined;
        if (blades) blades.rotation.z -= dt * 0.85;
      } else if (item.kind === 'tree_oak' || item.kind === 'tree_pine' || item.kind === 'sakura_tree') {
        const sway = g.userData.swayGroup as THREE.Group | undefined;
        if (sway) sway.rotation.z = Math.sin(this.elapsedClock * 1.6 + item.x + item.z) * 0.045;
      } else if (item.kind === 'plot') {
        this.syncPlotVisual(item, g);
        const st = getCropStage(item.plot, this.state.simTime).stage;
        const holder = g.userData.cropHolder as THREE.Group | undefined;
        if (holder && st === 3) {
          // Gentle joyful bounce when ready to harvest!
          const b = 1 + Math.sin(this.elapsedClock * 5 + item.x + item.z) * 0.05;
          holder.scale.set(b, 1 + Math.sin(this.elapsedClock * 5 + item.x + item.z) * 0.09, b);
        } else if (holder) {
          holder.scale.set(1, 1, 1);
        }
      } else if (item.kind === 'apple_tree' || item.kind === 'orange_tree' || item.kind === 'strawberry_bush') {
        const ready = !item.orchard || this.state.simTime >= item.orchard.readyAt;
        const fruits = g.userData.fruits as THREE.Group | undefined;
        if (fruits) {
          fruits.visible = ready;
          if (ready) {
            const pulse = 1 + Math.sin(this.elapsedClock * 4.5 + item.x) * 0.06;
            fruits.scale.setScalar(pulse);
          }
        }
      } else if (isPetKind(item.kind)) {
        let petActor = this.petActorsMap.get(item.id);
        if (!petActor || petActor.mesh !== g) {
          const sp = petSpeciesName(item.kind);
          const startPos = gridToWorldCenter(item.x, item.z, 1, 1);
          petActor = createAnimalActorState(
            g,
            sp,
            startPos.wx,
            0,
            startPos.wz,
            item.x * 1.3 + item.z * 0.9 + (sp === 'shiba' ? 2.1 : sp === 'persian' ? 4.3 : 0.7)
          );
          this.petActorsMap.set(item.id, petActor);
        }
        this.petRoamList.push(petActor);
      } else if (item.animals) {
        const rawActors = (g.userData.animalActors as Array<{ mesh: THREE.Group; phase: number; homeX: number; homeZ: number }>) || [];
        let entry = this.animalPhysicsMap.get(item.id);
        if (!entry || entry.actors.length !== rawActors.length || (rawActors[0] && entry.actors[0]?.mesh !== rawActors[0].mesh)) {
          const def = PLACEABLES[item.kind];
          const fp = getFootprint(item.kind, 0);
          const W = fp.w * TILE_SIZE;
          const D = fp.d * TILE_SIZE;
          const penBounds: PenBounds = (g.userData.penBounds as PenBounds | undefined) || {
            minX: -W * 0.4,
            maxX: W * 0.4,
            minZ: -D * 0.32,
            maxZ: D * 0.38,
            baseY: 0.06,
          };
          const animalKind = item.animals[0]?.kind || def?.animalKind || 'chicken';
          const actors = rawActors.map((ra, idx) =>
            createAnimalActorState(
              ra.mesh,
              item.animals?.[idx]?.kind || animalKind,
              ra.homeX,
              penBounds.baseY,
              ra.homeZ,
              ra.phase
            )
          );
          entry = { actors, bounds: penBounds };
          this.animalPhysicsMap.set(item.id, entry);
        }
        const statuses = item.animals.map((slot) => ({
          isHungry: !slot.fed && !slot.produced,
          isReady: slot.produced,
        }));
        stepAnimalGroupPhysics(entry.actors, entry.bounds, dt, this.elapsedClock, statuses);
      } else if (item.queue) {
        const working = item.queue.some((j) => this.state.simTime < j.readyAt);
        const spinner = g.userData.spinner as THREE.Group | undefined;
        if (spinner && working) {
          spinner.rotation.y += dt * 3.2;
        }
        const smokeOrig = g.userData.smokeOrigin as THREE.Vector3 | undefined;
        if (emitSmokeNow && smokeOrig && (working || item.kind === 'bakery')) {
          _vec3.copy(smokeOrig).applyMatrix4(g.matrixWorld);
          this.emitSmoke(_vec3.x, _vec3.y, _vec3.z);
        }
      }
    }

    // 3b. Step all free-roaming living pets together across the entire unlocked farm
    if (this.petRoamList.length > 0) {
      const petBounds = this.computePetRoamBounds();
      const playerWorldPos =
        this.cameraViewMode === 'first_person'
          ? { x: this.camera.position.x, z: this.camera.position.z }
          : null;
      stepFreeRoamingPets(
        this.petRoamList,
        petBounds,
        this.fpCollisionWorld.solids,
        dt,
        this.elapsedClock,
        playerWorldPos
      );
      this.petRoamList.length = 0;
    }

    // 4. Update particles
    let dirtyMat = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirtyMat = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        _scale.setScalar(0);
        _mat4.compose(_vec3.set(0, -50, 0), _quat, _scale);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.05) {
        p.pos.y = 0.05;
        p.vel.y *= -0.35;
      }
      const s = p.size * (1 - p.age / p.life);
      _scale.setScalar(Math.max(0.01, s));
      _mat4.compose(p.pos, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (dirtyMat) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Update smoke sprites
    this.smokePool.forEach((s) => {
      if (!s.active) return;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        s.sprite.visible = false;
        return;
      }
      const p = s.age / s.life;
      s.sprite.position.addScaledVector(s.vel, dt);
      s.sprite.scale.setScalar(0.32 + p * 0.9);
      (s.sprite.material as THREE.SpriteMaterial).opacity = (1 - p) * 0.55;
    });

    // 5. Render (uses EffectComposer + Bloom on real GPUs when enabled)
    this.renderScene();

    // 6. Throttled UI updates (<= 10Hz)
    if (now - this.lastBadgeEmitMs > 100) {
      this.lastBadgeEmitMs = now;
      this.emitProjectedBadges();
    }
    if ((this.graphics.showFpsCounter || this.forceTelemetryStream) && now - this.lastPerfEmitMs > 450) {
      this.lastPerfEmitMs = now;
      this.emitPerfTelemetry();
    }
    if (now - this.lastStateEmitMs > 850) {
      this.lastStateEmitMs = now;
      this.emitStateSnapshot(false);
    }
    if (now - this.lastSaveMs > 10000) {
      this.lastSaveMs = now;
      this.saveToStorage();
    }

    this.scheduleNextFrame();
  };

  private emitProjectedBadges() {
    if (this.gameMode !== 'playing') {
      this.cb.onBadgesUpdate([], [], null);
      return;
    }
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    // In First-Person View keep world clutter hidden, but still project crisp 3D interaction popups!
    if (this.cameraViewMode === 'first_person') {
      const fpPopups: ScreenPopup[] = [];
      this.popups = this.popups.filter((p) => this.elapsedClock - p.createdAt < p.duration);
      for (const p of this.popups) {
        const ratio = (this.elapsedClock - p.createdAt) / p.duration;
        _vec3b.set(p.worldX, p.worldY + ratio * 1.15, p.worldZ).project(this.camera);
        if (_vec3b.z < -1 || _vec3b.z > 1) continue;
        if (_vec3b.x < -1.1 || _vec3b.x > 1.1 || _vec3b.y < -1.1 || _vec3b.y > 1.1) continue;
        fpPopups.push({
          id: p.id,
          x: ((_vec3b.x + 1) / 2) * w,
          y: (-(_vec3b.y - 1) / 2) * h,
          text: p.text,
          color: p.color,
          alpha: 1 - Math.pow(ratio, 2),
        });
      }
      this.cb.onBadgesUpdate([], fpPopups, null);
      return;
    }
    const badges: WorldBadgeData[] = [];

    for (const item of this.state.items) {
      const g = this.itemMeshes.get(item.id);
      if (!g) continue;
      let badge: Omit<WorldBadgeData, 'x' | 'y' | 'visible'> | null = null;
      let anchorY = 1.6;

      if (item.kind === 'plot' && item.plot) {
        const st = getCropStage(item.plot, this.state.simTime);
        anchorY = 1.25;
        if (st.stage === 3) {
          badge = {
            itemId: item.id,
            kind: 'crop_ready',
            label: CROPS[item.plot.cropId].name,
            progress: 1,
            color: CROPS[item.plot.cropId].color,
          };
        } else if (st.progress < 1 && st.remaining > 0) {
          // Only show subtle bar for actively growing plots near hover or first few
          badge = {
            itemId: item.id,
            kind: 'crop_growing',
            label: `${Math.ceil(st.remaining)}s`,
            progress: st.progress,
            color: CROPS[item.plot.cropId].color,
          };
        }
      } else if (item.kind === 'apple_tree' || item.kind === 'orange_tree' || item.kind === 'strawberry_bush') {
        const def = PLACEABLES[item.kind];
        const ready = !item.orchard || this.state.simTime >= item.orchard.readyAt;
        anchorY = item.kind === 'strawberry_bush' ? 1.15 : 2.15;
        if (ready && def.fruitProduct) {
          badge = {
            itemId: item.id,
            kind: 'crop_ready',
            label: PRODUCTS[def.fruitProduct].name,
            progress: 1,
            color: def.color,
          };
        }
      } else if (item.animals) {
        anchorY = 1.85;
        const readyCount = item.animals.filter((a) => a.produced).length;
        const hungryCount = item.animals.filter((a) => !a.fed && !a.produced).length;
        if (readyCount > 0) {
          badge = {
            itemId: item.id,
            kind: 'animal_ready',
            label: 'เก็บผลผลิต',
            progress: 1,
            color: '#ffe066',
            count: readyCount,
          };
        } else if (hungryCount > 0) {
          badge = {
            itemId: item.id,
            kind: 'animal_hungry',
            label: 'หิว',
            progress: 0,
            color: '#ff7b7b',
            count: hungryCount,
          };
        }
      } else if (item.queue && item.queue.length > 0) {
        anchorY = 2.65;
        const readyCount = item.queue.filter((j) => this.state.simTime >= j.readyAt).length;
        if (readyCount > 0) {
          const mk = resolvePlaceableDef(item.kind)?.machineKind;
          const mStars = mk ? getMachineMasteryInfo(this.state, mk).stars : 0;
          badge = {
            itemId: item.id,
            kind: 'machine_ready',
            label: 'เสร็จแล้ว!',
            progress: 1,
            color: '#86e056',
            count: readyCount,
            masteryStars: mStars > 0 ? mStars : undefined,
          };
        } else {
          const j = item.queue[0];
          const prog = Math.min(1, Math.max(0, (this.state.simTime - j.startedAt) / Math.max(1, j.readyAt - j.startedAt)));
          badge = {
            itemId: item.id,
            kind: 'machine_working',
            label: `${Math.max(1, Math.ceil(j.readyAt - this.state.simTime))}s`,
            progress: prog,
            color: '#ffcf5c',
          };
        }
      }

      if (!badge) continue;
      _vec3.set(g.position.x, anchorY, g.position.z).project(this.camera);
      const visible = _vec3.z >= -1 && _vec3.z <= 1 && _vec3.x >= -1.05 && _vec3.x <= 1.05 && _vec3.y >= -1.05 && _vec3.y <= 1.05;
      if (!visible) continue;
      badges.push({
        ...badge,
        x: ((_vec3.x + 1) / 2) * w,
        y: (-(_vec3.y - 1) / 2) * h,
        visible: true,
      });
    }

    // Project floating popups
    const screenPopups: ScreenPopup[] = [];
    this.popups = this.popups.filter((p) => this.elapsedClock - p.createdAt < p.duration);
    for (const p of this.popups) {
      const ratio = (this.elapsedClock - p.createdAt) / p.duration;
      _vec3b.set(p.worldX, p.worldY + ratio * 1.4, p.worldZ).project(this.camera);
      if (_vec3b.z < -1 || _vec3b.z > 1) continue;
      screenPopups.push({
        id: p.id,
        x: ((_vec3b.x + 1) / 2) * w,
        y: (-(_vec3b.y - 1) / 2) * h,
        text: p.text,
        color: p.color,
        alpha: 1 - Math.pow(ratio, 2),
      });
    }

    let npcBubble: NpcBubblePos | null = null;
    if (this.state.npcVisitor && this.npcMesh.visible && this.npcAiState === 'asking') {
      _vec3b.set(this.npcMesh.position.x, 2.05, this.npcMesh.position.z).project(this.camera);
      if (_vec3b.z >= -1 && _vec3b.z <= 1) {
        npcBubble = {
          x: ((_vec3b.x + 1) / 2) * w,
          y: (-(_vec3b.y - 1) / 2) * h,
          visible: true,
        };
      }
    }

    this.cb.onBadgesUpdate(badges, screenPopups, npcBubble);
  }

  // ---------- PERSISTENCE ----------

  private loadFromStorage(): { state: SaveState; offlineElapsed: number } {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SaveState;
        if (parsed && parsed.version === 1 && Array.isArray(parsed.items)) {
          // Graceful migration for saves created before diamonds / materials / NPC visitor
          if (parsed.diamonds === undefined) parsed.diamonds = 12;
          if (!parsed.materials) {
            parsed.materials = { screw: 2, plank: 2, tape: 1, axe: 2, saw: 1, dynamite: 1 };
          }
          if (parsed.npcVisitor === undefined) {
            parsed.npcVisitor = createStarterNpcVisitor(parsed.simTime || 100);
          }
          if (parsed.settings.musicEnabled === undefined) parsed.settings.musicEnabled = false;
          if (!parsed.dailyQuestProgress) parsed.dailyQuestProgress = {};
          if (!Array.isArray(parsed.dailyQuestClaimed)) parsed.dailyQuestClaimed = [];
          if (!Array.isArray(parsed.achievementsClaimed)) parsed.achievementsClaimed = [];
          if (parsed.petDogExpCount === undefined) parsed.petDogExpCount = 0;
          if (!parsed.stats) {
            parsed.stats = {
              harvests: 0,
              fruitHarvests: 0,
              ordersCompleted: 0,
              itemsProduced: 0,
              coinsEarned: 0,
              npcTrades: 0,
              friendHelps: 0,
              petPats: 0,
            };
          } else {
            if (parsed.stats.fruitHarvests === undefined) parsed.stats.fruitHarvests = 0;
            if (parsed.stats.friendHelps === undefined) parsed.stats.friendHelps = 0;
            if (parsed.stats.petPats === undefined) parsed.stats.petPats = 0;
          }
          // Clean out any legacy/removed placeable IDs from saved farm and storage
          parsed.items = parsed.items.filter((item) => Boolean(item && item.kind in PLACEABLES));
          if (parsed.storedDecor && typeof parsed.storedDecor === 'object') {
            const cleanDecor: typeof parsed.storedDecor = {};
            for (const [k, v] of Object.entries(parsed.storedDecor)) {
              const qty = Math.max(0, Math.floor(Number(v) || 0));
              if (qty > 0 && k in PLACEABLES) {
                cleanDecor[k as PlaceableKind] = qty;
              }
            }
            parsed.storedDecor = cleanDecor;
          }
          parsed.siloCapacity = Math.max(parsed.siloCapacity || 0, 30, getStorageUsed(parsed, 'silo'));
          parsed.barnCapacity = Math.max(parsed.barnCapacity || 0, 80, getStorageUsed(parsed, 'barn'));
          ensureOrderBoardSlots(parsed, Date.now());
          ensureTruckQueue(parsed);
          syncMysteryBoxQuota(parsed, Date.now());
          ensureStarterCompanionPets(parsed);
          ensureDecorationShed(parsed);
          const storedEcon = loadGlobalEconomyConfig();
          if (storedEcon) parsed.economyConfig = storedEcon;
          const offlineElapsed = applyOfflineProgress(parsed, Date.now());
          return { state: parsed, offlineElapsed };
        }
      }
    } catch (err) {
      recordDebugLog(
        'error',
        `loadFromStorage failed: ${err instanceof Error ? err.message : String(err)}`,
        err instanceof Error ? err.stack : undefined,
        'FarmEngine.loadFromStorage'
      );
    }
    return { state: createInitialSaveState(), offlineElapsed: 0 };
  }

  private saveOwnBackupToStorage() {
    if (!this.ownStateBackup) return;
    try {
      this.ownStateBackup.savedAtMs = Date.now();
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(this.ownStateBackup));
    } catch (err) {
      recordDebugLog(
        'error',
        `saveOwnBackupToStorage failed: ${err instanceof Error ? err.message : String(err)}`,
        err instanceof Error ? err.stack : undefined,
        'FarmEngine.saveOwnBackup'
      );
    }
  }

  private saveToStorage() {
    if (this.isNpcAdminEditMode && this.npcAdminEditId === NPC_LUNG_ID) {
      saveNpcUncleMommamData(this.cloneState(this.state));
      this.saveOwnBackupToStorage();
      return;
    }
    if (this.isVisitingFriend) {
      this.saveOwnBackupToStorage();
      return;
    }
    try {
      const toSave =
        this.editModeActive && this.editSnapshot
          ? {
              ...this.state,
              items: this.editSnapshot.items,
              storedDecor: this.editSnapshot.storedDecor,
              savedAtMs: Date.now(),
            }
          : { ...this.state, savedAtMs: Date.now() };
      this.state.savedAtMs = toSave.savedAtMs;
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(toSave));
    } catch (err) {
      recordDebugLog(
        'error',
        `saveToStorage failed: ${err instanceof Error ? err.message : String(err)}`,
        err instanceof Error ? err.stack : undefined,
        'FarmEngine.saveToStorage'
      );
    }
  }

  private saveAndEmit() {
    if (this.isVisitingFriend) return;
    this.saveToStorage();
    this.emitStateSnapshot(true);
  }

  private emitStateSnapshot(force: boolean) {
    if (force) this.lastStateEmitMs = performance.now();
    // While visiting a friend, emit the player's own backup state so HUD & modals always show own coins/diamonds/quests
    const src = this.isVisitingFriend && this.ownStateBackup ? this.ownStateBackup : this.state;
    ensureAndSyncInventory(src);
    this.cb.onStateChange(this.cloneState(src));
  }

  public dispose() {
    this.disposed = true;
    this.contextLost = true;
    farmAudio.setMusicEnabled(false);
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.state) {
      this.saveToStorage();
    }
    this.cleanupListeners?.();
    this.controls?.dispose();
    if (this.skyDome) {
      this.skyDome.geometry?.dispose();
      this.skyDomeMat?.dispose();
    }
    if (this.sunHaloSprite) {
      this.sunHaloSprite.material?.dispose();
    }
    if (this.moonDisc) {
      this.moonDisc.geometry?.dispose();
      (this.moonDisc.material as THREE.Material | undefined)?.dispose();
    }
    if (this.moonHaloSprite) {
      this.moonHaloSprite.material?.dispose();
    }
    this.disposePostProcessing();
    this.hdriBank?.dispose();
    this.hdriBank = null;
    this.meadowScatter?.dispose();
    this.meadowScatter = null;
    this.rimBorderMat?.dispose();
    this.cloudMat?.dispose();
    if (this.weatherPoints) {
      const wMat = this.weatherPoints.material as THREE.PointsMaterial | undefined;
      if (wMat) {
        const ud = wMat.userData as {
          texDot?: THREE.Texture;
          texPetal?: THREE.Texture;
          texDrop?: THREE.Texture;
        };
        ud?.texDot?.dispose();
        ud?.texPetal?.dispose();
        ud?.texDrop?.dispose();
        wMat.dispose();
      }
      this.weatherPoints.geometry?.dispose();
      this.scene?.remove(this.weatherPoints);
    }
    this.sunLight?.shadow?.map?.dispose();
    this.moonLight?.shadow?.map?.dispose();
    this.studioItemBuiltModels.forEach((b) => b.dispose());
    this.studioItemBuiltModels.clear();
    this.disposeStudioPreviewModels();
    this.mats?.dispose();
    this.textures?.dispose();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
