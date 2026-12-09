import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  CheckoutDisplayState,
  CoopCustomerSnapshot,
  CoopPlayerInfo,
  CoopSimSnapshot,
  CoopStoreSnapshot,
  DailySalesRecord,
  DaySummaryData,
  GameHudState,
  GraphicsQuality,
  HeldBoxState,
  HoverTarget,
  PRODUCTS,
  PRODUCT_LIST,
  ProductId,
  SavedStoreState,
  ShelfCategory,
  ShelfStatusHud,
  ShelfTier,
  canPlaceProductInShelfCategory,
  createEmptyProductCounts,
  createInitialPrices,
  createInitialWholesalePrices,
  formatRupiah,
  getShelfCatalog,
  getShelfUpgradePrice,
} from '../types/game';
import { soundFX } from './audio';
import {
  CheckoutRig,
  CustomerMeshParts,
  ModelFactory,
  RemotePlayerMeshParts,
  ShelfSlotRef,
  createSurfaceMaterial,
} from './models';
import {
  MultiplayerClient,
  RoomJoinedPayload,
  StoreEventPayload,
} from './multiplayer';
import {
  ReactionTone,
  createCeilingTexture,
  createCeramicTileTexture,
  createCorkboardTexture,
  createPromoPosterTexture,
  createQueueDecalTexture,
  createSignTexture,
  createWallTexture,
  createWelcomeMatTexture,
  createWindowHoursDecalTexture,
  drawOpenClosedSignCanvas,
  drawPosScreenCanvas,
  drawReactionBubbleCanvas,
  setMobileTextureMode,
} from './textures';

interface CrateEntity {
  id: string;
  productId: ProductId;
  count: number;
  maxCount: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
}

interface CheckoutBeltItem {
  productId: ProductId;
  name: string;
  price: number;
  scanned: boolean;
  mesh: THREE.Group;
  hitMesh: THREE.Mesh;
  targetPos: THREE.Vector3;
}

type CustomerPhase = 'entering' | 'browsing' | 'picking' | 'queuing' | 'at_register' | 'paying' | 'leaving';

interface CustomerEntity {
  id: string;
  name: string;
  shirtColor: number;
  hairColor: number;
  parts: CustomerMeshParts;
  phase: CustomerPhase;
  waypoints: THREE.Vector3[];
  targetShelfSlot: ShelfSlotRef | null;
  visitedSlots: Set<ShelfSlotRef>;
  sawOverpriced: boolean;
  sawAboveRecommended: boolean;
  bestPriceTone: 'cheap' | 'fair' | 'pricey' | null;
  desiredCount: number;
  basket: { productId: ProductId; price: number }[];
  waitTimer: number;
  walkCycle: number;
  paymentMethod: 'cash' | 'card';
  cashGiven: number;
  queueIndex: number;
  reactionTimer: number;
  maxPatience: number;
  patienceRemaining: number;
  patienceWarned: boolean;
  lastReactionText?: string;
  lastReactionTone?: ReactionTone;
  targetPos?: THREE.Vector3;
  targetRotY?: number;
}

interface RemotePlayerEntity {
  id: string;
  name: string;
  color: string;
  isHost: boolean;
  parts: RemotePlayerMeshParts;
  targetPos: THREE.Vector3;
  targetYaw: number;
  walkCycle: number;
  heldBox: HeldBoxState | null;
}

interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface ShelfBayConfig {
  index: number;
  category: ShelfCategory;
  x: number;
  z: number;
  rotY: number;
  label: string;
  starterTier: ShelfTier | null;
}

interface InstalledShelfEntity {
  bayIndex: number;
  category: ShelfCategory;
  tier: ShelfTier;
  group: THREE.Group;
  signMesh: THREE.Mesh;
  slots: ShelfSlotRef[];
  collider: AABB;
  doorPivot?: THREE.Group;
  doorHitMesh?: THREE.Mesh;
  doorOpen?: boolean;
  doorAngle?: number;
  customerOpenTimer?: number;
  lastSlotVisible?: boolean;
}

const SHELF_BAYS: ShelfBayConfig[] = [
  { index: 0, category: 'general', x: -3.2, z: -3.6, rotY: 0, label: 'RAK 1 · SNACK', starterTier: 1 },
  { index: 1, category: 'general', x: 1.4, z: -3.6, rotY: 0, label: 'RAK 2 · SARAPAN', starterTier: 1 },
  { index: 2, category: 'general', x: -3.2, z: -0.2, rotY: 0, label: 'RAK 3 · HARIAN', starterTier: 1 },
  { index: 3, category: 'general', x: 1.1, z: -5.92, rotY: 0, label: 'RAK 4 · HEMAT', starterTier: null },
  { index: 4, category: 'general', x: 5.0, z: -1.1, rotY: -Math.PI / 2, label: 'RAK 5 · SPESIAL', starterTier: null },
  { index: 5, category: 'general', x: -3.2, z: 1.65, rotY: 0, label: 'RAK 6 · EKSTRA', starterTier: null },
  { index: 6, category: 'fruit', x: -6.92, z: -1.9, rotY: Math.PI / 2, label: 'RAK BUAH 1 · SEGAR', starterTier: 1 },
  { index: 7, category: 'fruit', x: -4.45, z: 5.82, rotY: Math.PI, label: 'RAK BUAH 2 · MANIS', starterTier: null },
  { index: 8, category: 'fruit', x: 3.9, z: 5.82, rotY: Math.PI, label: 'RAK BUAH 3 · PILIHAN', starterTier: null },
  { index: 9, category: 'fridge', x: -5.15, z: -5.98, rotY: 0, label: 'KULKAS 1 · DINGIN', starterTier: 1 },
  { index: 10, category: 'fridge', x: -3.75, z: -5.98, rotY: 0, label: 'KULKAS 2 · SEGAR', starterTier: null },
  { index: 11, category: 'fridge', x: -2.35, z: -5.98, rotY: 0, label: 'KULKAS 3 · MINUMAN', starterTier: null },
];

const CUSTOMER_NAMES = [
  'Budi',
  'Siti',
  'Andi',
  'Dewi',
  'Rizky',
  'Putri',
  'Hendra',
  'Maya',
  'Agus',
  'Nadia',
];

const SHIRT_COLORS = [0x2563eb, 0xdc2626, 0x059669, 0xd97706, 0x7c3aed, 0x0891b2, 0xe11d48];
const HAIR_COLORS = [0x1c1917, 0x451a03, 0x78350f, 0x27272a];

// Reusable math temporaries (zero per-frame GC)
const _centerNDC = new THREE.Vector2(0, 0);
const _tapNDC = new THREE.Vector2(0, 0);
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _toOther = new THREE.Vector3();
const _worldPos = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _instPos = new THREE.Vector3();
const _instQuat = new THREE.Quaternion();
const _instScale = new THREE.Vector3();
const _instMatrix = new THREE.Matrix4();
const _instLocalOffset = new THREE.Vector3();
const _instColor = new THREE.Color();
const _nearInteractables: THREE.Object3D[] = [];

interface LightKeyframe {
  minute: number;
  sky: number;
  fog: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  mobileHemiIntensity: number;
  pointIntensity: number;
  ledIntensity: number;
  envIntensity: number;
  exposure: number;
}

const LIGHT_KEYFRAMES: LightKeyframe[] = [
  {
    minute: 480,
    sky: 0xdbeafe,
    fog: 0xdbeafe,
    sunColor: 0xfff1d6,
    sunIntensity: 1.0,
    sunPos: [-4, 7.5, 8],
    hemiSky: 0xeef2f6,
    hemiGround: 0x9c8b78,
    hemiIntensity: 0.6,
    mobileHemiIntensity: 0.76,
    pointIntensity: 6.5,
    ledIntensity: 0.55,
    envIntensity: 0.94,
    exposure: 0.94,
  },
  {
    minute: 750,
    sky: 0xbae6fd,
    fog: 0xd0ebff,
    sunColor: 0xfffbeb,
    sunIntensity: 1.18,
    sunPos: [2, 11, 5.5],
    hemiSky: 0xf8fafc,
    hemiGround: 0xa89984,
    hemiIntensity: 0.68,
    mobileHemiIntensity: 0.84,
    pointIntensity: 5.5,
    ledIntensity: 0.45,
    envIntensity: 1.0,
    exposure: 0.96,
  },
  {
    minute: 990,
    sky: 0xfde68a,
    fog: 0xfde68a,
    sunColor: 0xfdba74,
    sunIntensity: 0.9,
    sunPos: [7, 5.8, 5],
    hemiSky: 0xfef3c7,
    hemiGround: 0x8a735e,
    hemiIntensity: 0.52,
    mobileHemiIntensity: 0.68,
    pointIntensity: 9.5,
    ledIntensity: 0.9,
    envIntensity: 0.82,
    exposure: 0.92,
  },
  {
    minute: 1095,
    sky: 0x6d4c73,
    fog: 0x614468,
    sunColor: 0xfb923c,
    sunIntensity: 0.4,
    sunPos: [9, 3.2, 4],
    hemiSky: 0x94a3b8,
    hemiGround: 0x615247,
    hemiIntensity: 0.38,
    mobileHemiIntensity: 0.58,
    pointIntensity: 13.5,
    ledIntensity: 1.25,
    envIntensity: 0.58,
    exposure: 0.89,
  },
  {
    minute: 1200,
    sky: 0x0f172a,
    fog: 0x0f172a,
    sunColor: 0x93c5fd,
    sunIntensity: 0.18,
    sunPos: [6, 8, -4],
    hemiSky: 0x334155,
    hemiGround: 0x574c43,
    hemiIntensity: 0.32,
    mobileHemiIntensity: 0.54,
    pointIntensity: 16.0,
    ledIntensity: 1.55,
    envIntensity: 0.42,
    exposure: 0.88,
  },
];

let cachedSoftwareGl: boolean | null = null;

function detectSoftwareWebGL(): boolean {
  if (cachedSoftwareGl !== null) return cachedSoftwareGl;
  try {
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 1;
    probeCanvas.height = 1;
    const gl = probeCanvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return cachedSoftwareGl;
  } catch {
    return false;
  }
}

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

export class SupermarketEngine {
  private container: HTMLElement;
  private onHudUpdate: (state: GameHudState) => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private fillLight: THREE.PointLight | null = null;
  private checkoutLight: THREE.PointLight | null = null;
  private ceilingLedMat: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial | null = null;
  private readonly _skyColor = new THREE.Color(0xdbeafe);
  private readonly _fogColor = new THREE.Color(0xdbeafe);
  private readonly _tempColorA = new THREE.Color();
  private readonly _tempColorB = new THREE.Color();
  private isSoftwareGl: boolean;
  private isTouchMode: boolean;
  private fastShader: boolean;
  private graphicsQuality: GraphicsQuality;
  private readonly graphicsStorageKey = 'toko_segar_graphics_v1';
  private envTexture: THREE.Texture | null = null;
  private modelFactory!: ModelFactory;
  private anisotropy = 1;

  private frameId = 0;
  private disposed = false;
  private initialized = false;
  private contextLost = false;
  private webglError: string | null = null;
  private lastTime = performance.now();
  private currentMaxDpr = 1.65;
  private perfSampleFrames = 0;
  private perfSampleTime = 0;
  private perfCooldown = 0;
  private raycastCooldown = 0;
  private staticTextures: THREE.Texture[] = [];
  private modalRenderSkip = 0;
  private lastRenderModal: GameHudState['activeModal'] = 'none';
  private lastRenderStarted = false;
  private savePendingTimer = 0;
  private saveUsingIdle = false;
  private cachedSalesHistory: DailySalesRecord[] = [];
  private salesHistoryDirty = true;
  private cachedShelfStockCounts: Record<ProductId, number> = createEmptyProductCounts();
  private cachedWarehouseBoxCounts: Record<ProductId, number> = createEmptyProductCounts();
  private cachedShelvesHud: ShelfStatusHud[] = [];
  private inventoryHudDirty = true;
  private cachedPricesHud: Record<ProductId, number> = createInitialPrices();
  private cachedMarketPricesHud: Record<ProductId, number> = createInitialPrices();
  private cachedWholesalePricesHud: Record<ProductId, number> = createInitialWholesalePrices();
  private cachedDayProductSalesHud: Record<ProductId, number> = createEmptyProductCounts();
  private pricesHudDirty = true;
  private productSalesHudDirty = true;
  private lastHudEmitTime = 0;

  // Player state
  private yaw = 0;
  private pitch = -0.05;
  private targetYaw = 0;
  private targetPitch = -0.05;
  private playerPos = new THREE.Vector3(0.4, 1.65, 3.8);
  private playerVelX = 0;
  private playerVelZ = 0;
  private keys: Record<string, boolean> = {};
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private isPointerLocked = false;
  private pointerLockSupported = true;
  private isDraggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private activeLookTouchId: number | null = null;
  private lastTouchX = 0;
  private lastTouchY = 0;
  private lookTouchStartX = 0;
  private lookTouchStartY = 0;
  private lookTouchStartTime = 0;
  private lookTouchMoved = false;
  private lastTouchTimestamp = 0;

  // Held box state
  private heldBox: { productId: ProductId; count: number; maxCount: number } | null = null;
  private heldBoxAnchor = new THREE.Group();
  private heldBoxVisual: THREE.Group | null = null;
  private heldBoxBobTime = 0;

  // Game economy & day cycle
  private hasStarted = false;
  private activeModal: GameHudState['activeModal'] = 'none';
  private balance = 500000;
  private day = 1;
  private minuteOfDay = 480; // 08:00
  private readonly closeMinute = 1200; // 20:00
  private isStoreClosing = false;
  private timeScale: 1 | 3 = 1;
  private dayRevenue = 0;
  private dayExpenses = 0;
  private dayOperatingCost = 0;
  private dayOperatingCostCharged = false;
  private dayCustomersServed = 0;
  private dayItemsSold = 0;
  private dayProductSales: Record<ProductId, number> = createEmptyProductCounts();
  private salesHistory: DailySalesRecord[] = [];
  private daySummary: DaySummaryData | null = null;
  private editingPriceProduct: ProductId | null = null;
  private storeRating = 4.2;

  private prices: Record<ProductId, number> = createInitialPrices();
  private marketPrices: Record<ProductId, number> = createInitialPrices();
  private wholesalePrices: Record<ProductId, number> = createInitialWholesalePrices();

  // World entities
  private colliders: AABB[] = [];
  private interactables: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private shelfSlots: ShelfSlotRef[] = [];
  private shelfSlotLookup = new Map<number, ShelfSlotRef>();
  private installedShelves: InstalledShelfEntity[] = [];
  private crates: CrateEntity[] = [];
  private productInstancedMeshes = new Map<string, THREE.InstancedMesh>();
  private productInstanceBuckets = new Map<
    string,
    { geo: THREE.BufferGeometry; mat: THREE.Material; matrices: number[]; colors: number[] | null; count: number }
  >();
  private productInstancesDirty = true;
  private checkoutRig!: CheckoutRig;
  private doorSignCanvas!: HTMLCanvasElement;
  private doorSignTexture!: THREE.CanvasTexture;
  private clockHourHand: THREE.Object3D | null = null;
  private clockMinuteHand: THREE.Object3D | null = null;
  private customers: CustomerEntity[] = [];
  private customerSpawnTimer = 4;
  private nextCrateId = 1;
  private nextCustomerId = 1;

  // Active checkout session
  private activeCustomer: CustomerEntity | null = null;
  private beltItems: CheckoutBeltItem[] = [];
  private cashDrawerBounce = 0;

  // Hover & Toast
  private currentHover: HoverTarget | null = null;
  private toastMessage: string | null = null;
  private toastTimer = 0;
  private hudSyncAccumulator = 0;
  private autoSaveAccumulator = 0;
  private hudDirty = true;
  private hasSavedProgress = false;
  private readonly storageKey = 'toko_segar_3d_save_v1';

  // Co-op multiplayer
  private coopClient!: MultiplayerClient;
  private coopPlayersList: CoopPlayerInfo[] = [];
  private coopConnected = false;
  private remotePlayers = new Map<string, RemotePlayerEntity>();
  private _incomingCustomerIds = new Set<string>();
  private coopSimEmitTimer = 0;
  private pendingCoopCallbacks: { onJoined?: () => void; onError?: (msg: string) => void } | null = null;

  // Door positions & queue layout
  private readonly doorOutsidePos = new THREE.Vector3(0, 0, 8.8);
  private readonly doorInsidePos = new THREE.Vector3(0, 0, 5.4);

  // Bound event listeners
  private handleResizeBound: () => void;
  private handleKeyDownBound: (e: KeyboardEvent) => void;
  private handleKeyUpBound: (e: KeyboardEvent) => void;
  private handleMouseMoveBound: (e: MouseEvent) => void;
  private handleMouseDownBound: (e: MouseEvent) => void;
  private handleMouseUpBound: () => void;
  private handleBlurBound: () => void;
  private handleVisibilityChangeBound: () => void;
  private handleTouchStartBound: (e: TouchEvent) => void;
  private handleTouchMoveBound: (e: TouchEvent) => void;
  private handleTouchEndBound: (e: TouchEvent) => void;
  private handleContextMenuBound: (e: MouseEvent) => void;
  private handlePointerLockChangeBound: () => void;
  private handlePointerLockErrorBound: () => void;
  private handleContextLostBound: (e: Event) => void;
  private handleContextRestoredBound: () => void;

  constructor(container: HTMLElement, onHudUpdate: (state: GameHudState) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.isTouchMode = detectTouchDevice();
    this.fastShader = this.isSoftwareGl || this.isTouchMode;
    setMobileTextureMode(this.isTouchMode);
    this.graphicsQuality = this.loadGraphicsQuality();
    if (this.isTouchMode) {
      this.pointerLockSupported = false;
    }

    this.handleResizeBound = this.onResize.bind(this);
    this.handleKeyDownBound = this.onKeyDown.bind(this);
    this.handleKeyUpBound = this.onKeyUp.bind(this);
    this.handleMouseMoveBound = this.onMouseMove.bind(this);
    this.handleMouseDownBound = this.onMouseDown.bind(this);
    this.handleMouseUpBound = this.onMouseUp.bind(this);
    this.handleBlurBound = this.clearInputs.bind(this);
    this.handleVisibilityChangeBound = this.onVisibilityChange.bind(this);
    this.handleTouchStartBound = this.onTouchStart.bind(this);
    this.handleTouchMoveBound = this.onTouchMove.bind(this);
    this.handleTouchEndBound = this.onTouchEnd.bind(this);
    this.handleContextMenuBound = (e) => e.preventDefault();
    this.handlePointerLockChangeBound = this.onPointerLockChange.bind(this);
    this.handlePointerLockErrorBound = this.onPointerLockError.bind(this);
    this.handleContextLostBound = (e: Event) => {
      e.preventDefault();
      this.contextLost = true;
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.clearInputs();
      this.showToast('Grafis 3D terjeda sementara, memulihkan...');
      this.emitHudState();
    };
    this.handleContextRestoredBound = () => {
      this.contextLost = false;
      this.lastTime = performance.now();
      this.showToast('Grafis 3D berhasil dipulihkan!');
      this.scheduleNextTick();
      this.emitHudState();
    };

    this.coopClient = new MultiplayerClient({
      onJoined: (payload) => this.handleCoopJoined(payload),
      onRoomError: (message) => this.handleCoopRoomError(message),
      onPlayerJoined: (player, players) => this.handleCoopPlayerJoined(player, players),
      onPlayerLeft: (payload) => this.handleCoopPlayerLeft(payload),
      onPlayerMoved: (payload) => this.handleCoopPlayerMoved(payload),
      onStoreEvent: (payload) => this.handleCoopStoreEvent(payload),
      onStoreRejected: (reason) => {
        soundFX.playError();
        this.showToast(reason);
      },
      onSimCustomerTook: (payload) => this.handleCoopCustomerTook(payload),
      onSimSnapshot: (snapshot) => this.applyCoopSimSnapshot(snapshot),
      onConnectionChange: (connected) => {
        this.coopConnected = connected;
        this.hudDirty = true;
      },
    });

    if (!this.initScene()) {
      this.emitHudState();
      return;
    }

    this.initialized = true;
    this.buildStoreEnvironment();
    this.syncSceneMaterialsForEnv(this.graphicsQuality === 'high' && !this.isSoftwareGl);
    if (!this.loadProgress()) {
      this.seedStarterStock();
      this.rollDailyMarketAndWholesalePrices(false);
    }
    this.updateDayLighting();
    this.refreshDoorSign();
    if (this.clockHourHand && this.clockMinuteHand) {
      const hours = (this.minuteOfDay / 60) % 12;
      const mins = this.minuteOfDay % 60;
      this.clockHourHand.rotation.z = -(hours / 12) * Math.PI * 2;
      this.clockMinuteHand.rotation.z = -(mins / 60) * Math.PI * 2;
    }
    this.bindEvents();
    this.emitHudState();

    // Avoid synchronous shader compile stalls on mobile GPUs / software GL
    if (!this.isSoftwareGl && !this.isTouchMode) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Ignore non-fatal pre-compile errors; shaders will compile on demand
      }
    }

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private createRendererWithFallback(_isMobilePerf: boolean): THREE.WebGLRenderer | null {
    const attempts: THREE.WebGLRendererParameters[] = [
      {
        antialias: !this.isSoftwareGl && !this.isTouchMode,
        alpha: false,
        stencil: false,
        powerPreference: 'high-performance',
      },
      {
        antialias: false,
        alpha: false,
        stencil: false,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
      },
    ];

    let lastError: unknown = null;
    for (const opts of attempts) {
      try {
        const renderer = new THREE.WebGLRenderer(opts);
        const gl = renderer.getContext();
        if (!gl || gl.isContextLost()) {
          renderer.dispose();
          continue;
        }
        return renderer;
      } catch (err) {
        lastError = err;
      }
    }

    const msg = lastError instanceof Error ? lastError.message : String(lastError ?? '');
    if (/context loss|blocked/i.test(msg)) {
      this.webglError =
        'Browser memblokir grafis WebGL sementara karena sesi sebelumnya terputus. Tutup lalu buka ulang tab ini atau muat ulang halaman untuk melanjutkan.';
    } else {
      this.webglError =
        'Perangkat atau browser gagal memulai grafis 3D WebGL. Pastikan akselerasi grafis aktif lalu coba muat ulang halaman.';
    }
    return null;
  }

  private loadGraphicsQuality(): GraphicsQuality {
    try {
      const saved = localStorage.getItem(this.graphicsStorageKey);
      if (saved === 'low' || saved === 'medium' || saved === 'high') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return this.isTouchMode ? 'medium' : 'high';
  }

  private getDprBounds(): { minDpr: number; maxDpr: number; nativeDpr: number } {
    const nativeDpr = window.devicePixelRatio || 1;
    if (this.isTouchMode) {
      if (this.graphicsQuality === 'low') {
        return {
          nativeDpr,
          minDpr: Math.min(nativeDpr, 0.8),
          maxDpr: Math.min(nativeDpr, 1.0),
        };
      }
      if (this.graphicsQuality === 'medium') {
        return {
          nativeDpr,
          minDpr: Math.min(nativeDpr, 0.95),
          maxDpr: Math.min(nativeDpr, 1.15),
        };
      }
      return {
        nativeDpr,
        minDpr: Math.min(nativeDpr, 1.1),
        maxDpr: Math.min(nativeDpr, 1.35),
      };
    }
    if (this.graphicsQuality === 'low') {
      return {
        nativeDpr,
        minDpr: Math.min(nativeDpr, 1.35),
        maxDpr: Math.min(nativeDpr, 1.5),
      };
    }
    if (this.graphicsQuality === 'medium') {
      return {
        nativeDpr,
        minDpr: Math.min(nativeDpr, 1.65),
        maxDpr: Math.min(nativeDpr, 2.0),
      };
    }
    return {
      nativeDpr,
      minDpr: Math.min(nativeDpr, 1.75),
      maxDpr: Math.min(nativeDpr, 2.0),
    };
  }

  private mergeStaticGeos(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
    const merged = mergeGeometries(geos, false);
    for (const g of geos) {
      g.dispose();
    }
    return merged ?? new THREE.BoxGeometry(0.1, 0.1, 0.1);
  }

  private syncSceneMaterialsForEnv(useEnv: boolean) {
    if (!this.scene) return;
    this.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial && !m.userData.shared) {
          if (m.userData.origMetalness === undefined) {
            m.userData.origMetalness = m.metalness;
          }
          m.metalness = useEnv
            ? m.userData.origMetalness
            : Math.min(m.userData.origMetalness as number, 0.25);
        }
      }
    });
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    if (this.graphicsQuality === quality) return;
    this.graphicsQuality = quality;
    try {
      localStorage.setItem(this.graphicsStorageKey, quality);
    } catch {
      // ignore storage errors
    }
    this.applyGraphicsQuality(true);
  }

  private surfaceMat(
    params: THREE.MeshStandardMaterialParameters
  ): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
    return createSurfaceMaterial(params, this.fastShader);
  }

  private getTargetAnisotropy(): number {
    if (this.isSoftwareGl || !this.renderer) return 1;
    const cap = this.isTouchMode
      ? this.graphicsQuality === 'high'
        ? 2
        : 1
      : 8;
    return Math.min(cap, this.renderer.capabilities.getMaxAnisotropy());
  }

  private freezeStaticTree(root: THREE.Object3D, skipSet?: Set<THREE.Object3D>) {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (skipSet?.has(obj)) return;
      obj.matrixAutoUpdate = false;
    });
  }

  private applyGraphicsQuality(showToast = true) {
    if (!this.renderer || !this.scene) return;
    const useHigh = this.graphicsQuality === 'high' && !this.isSoftwareGl;
    const useEnv = useHigh && !this.fastShader;

    if (useEnv) {
      if (!this.envTexture) {
        const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
        this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
        pmremGenerator.dispose();
      }
      this.scene.environment = this.envTexture;
    } else {
      this.scene.environment = null;
    }

    const targetAniso = this.getTargetAnisotropy();
    if (targetAniso !== this.anisotropy) {
      this.anisotropy = targetAniso;
      this.modelFactory?.updateAnisotropy(targetAniso);
      if (this.doorSignTexture) {
        this.doorSignTexture.anisotropy = targetAniso;
        this.doorSignTexture.needsUpdate = true;
      }
      if (this.checkoutRig?.posTexture) {
        this.checkoutRig.posTexture.anisotropy = targetAniso;
        this.checkoutRig.posTexture.needsUpdate = true;
      }
      if (this.checkoutRig?.conveyorTexture) {
        this.checkoutRig.conveyorTexture.anisotropy = targetAniso;
        this.checkoutRig.conveyorTexture.needsUpdate = true;
      }
      for (let i = 0; i < this.staticTextures.length; i++) {
        const tex = this.staticTextures[i];
        tex.anisotropy = targetAniso;
        tex.needsUpdate = true;
      }
    }

    this.modelFactory?.setEnvironmentActive(useEnv);
    this.syncSceneMaterialsForEnv(useEnv);

    this.renderer.shadowMap.enabled = useHigh;
    if (this.keyLight) {
      this.keyLight.castShadow = useHigh;
    }
    this.renderer.shadowMap.needsUpdate = true;

    if (this.fillLight) this.fillLight.visible = useHigh;
    if (this.checkoutLight) this.checkoutLight.visible = useHigh;

    const { maxDpr } = this.getDprBounds();
    this.currentMaxDpr = maxDpr;
    this.perfSampleFrames = 0;
    this.perfSampleTime = 0;
    this.perfCooldown = 2.0;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : this.currentMaxDpr);
    this.renderer.setSize(w, h, false);

    this.updateDayLighting();
    if (showToast) {
      const label =
        this.graphicsQuality === 'low'
          ? 'Ringan (FPS Maksimal)'
          : this.graphicsQuality === 'medium'
          ? 'Seimbang (Tajam & Lancar)'
          : 'Tajam HD (Efek Penuh)';
      this.showToast(`Grafis diubah ke ${label}`);
    }
    this.hudDirty = true;
    this.emitHudState();
  }

  private initScene(): boolean {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const isMobilePerf = this.isTouchMode;

    const renderer = this.createRendererWithFallback(isMobilePerf);
    if (!renderer) {
      return false;
    }

    this.renderer = renderer;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = this.fastShader ? THREE.LinearToneMapping : THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    const { maxDpr } = this.getDprBounds();
    this.currentMaxDpr = maxDpr;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : this.currentMaxDpr);
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = this.graphicsQuality === 'high' && !this.isSoftwareGl;
    this.renderer.shadowMap.type = isMobilePerf ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestoredBound);

    this.container.appendChild(this.renderer.domElement);

    this.anisotropy = this.getTargetAnisotropy();
    const useHigh = this.graphicsQuality === 'high' && !this.isSoftwareGl;
    this.modelFactory = new ModelFactory(this.anisotropy, useHigh && !this.fastShader, this.fastShader);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xdbeafe);
    this.scene.fog = new THREE.Fog(0xdbeafe, 16, 42);

    const aspect = width / Math.max(1, height);
    const fov = aspect < 0.85 ? 78 : 68;
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.08, 70);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.copy(this.playerPos);
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    // Held box attached to FPS camera
    this.heldBoxAnchor.position.set(0.36, -0.34, -0.58);
    this.heldBoxAnchor.rotation.set(0.12, -0.25, 0.05);
    this.camera.add(this.heldBoxAnchor);
    this.scene.add(this.camera);

    // Balanced lighting: point lights and RoomEnvironment IBL are enabled dynamically in 'high' mode
    this.hemiLight = new THREE.HemisphereLight(
      0xeef2f6,
      0x9c8b78,
      isMobilePerf ? 0.78 : 0.62
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff6e3, isMobilePerf ? 1.15 : 1.08);
    this.keyLight.position.set(4, 9, 6);
    this.keyLight.castShadow = useHigh;
    const shadowRes = isMobilePerf ? 512 : 1024;
    this.keyLight.shadow.mapSize.width = shadowRes;
    this.keyLight.shadow.mapSize.height = shadowRes;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 26;
    const d = 10;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.PointLight(0xffeed6, 8, 18, 1.5);
    this.fillLight.position.set(-2.5, 3.1, -1.5);
    this.fillLight.visible = useHigh;
    this.scene.add(this.fillLight);

    this.checkoutLight = new THREE.PointLight(0xfef3c7, 8, 13, 1.5);
    this.checkoutLight.position.set(3.4, 3.1, 2.5);
    this.checkoutLight.visible = useHigh;
    this.scene.add(this.checkoutLight);

    this.applyGraphicsQuality(false);
    this.raycaster.far = 3.8;
    return true;
  }

  private buildStoreEnvironment() {
    // 1. Warm sandstone-terrazzo tiled interior floor (15m x 13m) with soft satin matte finish
    const floorTex = createCeramicTileTexture(this.anisotropy);
    this.staticTextures.push(floorTex);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(15, 13),
      this.surfaceMat({
        map: floorTex,
        roughness: 0.44,
        metalness: 0.03,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.freezeStaticTree(floor);

    // Outdoor sidewalk & road beyond entrance
    const sidewalk = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 18),
      this.surfaceMat({ color: 0xcbd5e1, roughness: 0.9 })
    );
    sidewalk.rotation.x = -Math.PI / 2;
    sidewalk.position.set(0, -0.02, 15.5);
    sidewalk.receiveShadow = true;
    this.scene.add(sidewalk);
    this.freezeStaticTree(sidewalk);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(44, 10),
      this.surfaceMat({ color: 0x475569, roughness: 0.95 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.015, 16);
    this.scene.add(road);
    this.freezeStaticTree(road);

    // Stylized outdoor trees outside front window (merged across both trees)
    const trunkGeos: THREE.BufferGeometry[] = [];
    const crown1Geos: THREE.BufferGeometry[] = [];
    const crown2Geos: THREE.BufferGeometry[] = [];
    [-6.5, 6.5].forEach((tx) => {
      const tg = new THREE.CylinderGeometry(0.18, 0.24, 1.6, 8);
      tg.translate(tx, 0.8, 9.6);
      trunkGeos.push(tg);

      const c1 = new THREE.ConeGeometry(1.1, 1.8, 7);
      c1.translate(tx, 2.1, 9.6);
      crown1Geos.push(c1);

      const c2 = new THREE.ConeGeometry(0.85, 1.4, 7);
      c2.translate(tx, 2.9, 9.6);
      crown2Geos.push(c2);
    });
    const treeTrunks = new THREE.Mesh(
      this.mergeStaticGeos(trunkGeos),
      this.surfaceMat({ color: 0x78350f, roughness: 0.9 })
    );
    const treeCrowns1 = new THREE.Mesh(
      this.mergeStaticGeos(crown1Geos),
      this.surfaceMat({ color: 0x16a34a, roughness: 0.8 })
    );
    const treeCrowns2 = new THREE.Mesh(
      this.mergeStaticGeos(crown2Geos),
      this.surfaceMat({ color: 0x22c55e, roughness: 0.8 })
    );
    this.scene.add(treeTrunks, treeCrowns1, treeCrowns2);
    this.freezeStaticTree(treeTrunks);
    this.freezeStaticTree(treeCrowns1);
    this.freezeStaticTree(treeCrowns2);

    // Rich outdoor storefront awning, planters, bench, streetlamp, road markings & neighborhood buildings
    const outdoorStorefront = this.modelFactory.createOutdoorStorefront();
    this.scene.add(outdoorStorefront);
    this.freezeStaticTree(outdoorStorefront);

    // 2. Interior Walls, Baseboard Molding & Ceiling
    const wallTex = createWallTexture(this.anisotropy);
    this.staticTextures.push(wallTex);
    const wallMat = this.surfaceMat({
      map: wallTex,
      roughness: 0.78,
    });
    const baseboardMat = this.surfaceMat({
      color: 0x292524,
      roughness: 0.6,
      metalness: 0.15,
    });

    // Interior walls merged into a single draw call (back, left, right, front left/right/header)
    const backWallGeo = new THREE.BoxGeometry(15.2, 3.6, 0.2);
    backWallGeo.translate(0, 1.8, -6.5);
    const leftWallGeo = new THREE.BoxGeometry(0.2, 3.6, 13.2);
    leftWallGeo.translate(-7.5, 1.8, 0);
    const rightWallGeo = new THREE.BoxGeometry(0.2, 3.6, 13.2);
    rightWallGeo.translate(7.5, 1.8, 0);
    const frontLeftWallGeo = new THREE.BoxGeometry(6.2, 1.0, 0.2);
    frontLeftWallGeo.translate(-4.4, 0.5, 6.5);
    const frontRightWallGeo = new THREE.BoxGeometry(6.2, 1.0, 0.2);
    frontRightWallGeo.translate(4.4, 0.5, 6.5);
    const frontHeaderGeo = new THREE.BoxGeometry(15.2, 0.9, 0.24);
    frontHeaderGeo.translate(0, 3.15, 6.5);
    const interiorWallsMesh = new THREE.Mesh(
      this.mergeStaticGeos([
        backWallGeo,
        leftWallGeo,
        rightWallGeo,
        frontLeftWallGeo,
        frontRightWallGeo,
        frontHeaderGeo,
      ]),
      wallMat
    );
    interiorWallsMesh.receiveShadow = true;
    this.scene.add(interiorWallsMesh);
    this.freezeStaticTree(interiorWallsMesh);

    // Merged baseboards across back, left, and right walls
    const backBase = new THREE.BoxGeometry(15.0, 0.12, 0.05);
    backBase.translate(0, 0.06, -6.38);
    const leftBase = new THREE.BoxGeometry(0.05, 0.12, 13.0);
    leftBase.translate(-7.38, 0.06, 0);
    const rightBase = new THREE.BoxGeometry(0.05, 0.12, 13.0);
    rightBase.translate(7.38, 0.06, 0);
    const baseboardsMesh = new THREE.Mesh(this.mergeStaticGeos([backBase, leftBase, rightBase]), baseboardMat);
    this.scene.add(baseboardsMesh);
    this.freezeStaticTree(baseboardsMesh);

    const glassMat = this.surfaceMat({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.26,
      roughness: 0.08,
      metalness: 0.22,
      depthWrite: false,
    });
    const glassLGeo = new THREE.BoxGeometry(6.0, 1.7, 0.05);
    glassLGeo.translate(-4.4, 1.85, 6.5);
    const glassRGeo = new THREE.BoxGeometry(6.0, 1.7, 0.05);
    glassRGeo.translate(4.4, 1.85, 6.5);
    const windowGlassMesh = new THREE.Mesh(this.mergeStaticGeos([glassLGeo, glassRGeo]), glassMat);
    this.scene.add(windowGlassMesh);
    this.freezeStaticTree(windowGlassMesh);

    // Aluminum window mullions & sill trims (merged into single mesh)
    const mullionMat = this.surfaceMat({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.7,
    });
    const mullionGeos: THREE.BufferGeometry[] = [];
    [-5.4, -3.4, 3.4, 5.4].forEach((mx) => {
      const vBar = new THREE.BoxGeometry(0.08, 1.72, 0.14);
      vBar.translate(mx, 1.85, 6.5);
      mullionGeos.push(vBar);
    });
    [-4.4, 4.4].forEach((sx) => {
      const sill = new THREE.BoxGeometry(6.15, 0.07, 0.26);
      sill.translate(sx, 1.02, 6.5);
      mullionGeos.push(sill);

      const transom = new THREE.BoxGeometry(6.15, 0.07, 0.16);
      transom.translate(sx, 2.35, 6.5);
      mullionGeos.push(transom);
    });
    const mullionsMesh = new THREE.Mesh(this.mergeStaticGeos(mullionGeos), mullionMat);
    this.scene.add(mullionsMesh);
    this.freezeStaticTree(mullionsMesh);

    // Opening hours decal on front-left glass window
    const hoursTex = createWindowHoursDecalTexture(this.anisotropy);
    this.staticTextures.push(hoursTex);
    const hoursDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.62),
      this.surfaceMat({ map: hoursTex, roughness: 0.35, side: THREE.DoubleSide })
    );
    hoursDecal.position.set(-2.2, 1.66, 6.45);
    this.scene.add(hoursDecal);
    this.freezeStaticTree(hoursDecal);

    // Entrance door frame + BUKA sign (pillars merged)
    const frameMat = this.surfaceMat({
      color: 0x15803d,
      roughness: 0.35,
      metalness: 0.3,
    });
    const pLGeo = new THREE.BoxGeometry(0.14, 2.75, 0.26);
    pLGeo.translate(-1.32, 1.375, 6.5);
    const pRGeo = new THREE.BoxGeometry(0.14, 2.75, 0.26);
    pRGeo.translate(1.32, 1.375, 6.5);
    const doorPillarsMesh = new THREE.Mesh(this.mergeStaticGeos([pLGeo, pRGeo]), frameMat);
    this.scene.add(doorPillarsMesh);
    this.freezeStaticTree(doorPillarsMesh);

    const entranceSignTex = createSignTexture(
      'TOKO SEGAR',
      'Pintu Masuk & Keluar',
      '#15803d',
      '#ffffff',
      this.anisotropy
    );
    this.staticTextures.push(entranceSignTex);
    const entranceSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.52, 0.08),
      this.surfaceMat({ map: entranceSignTex, roughness: 0.4 })
    );
    entranceSign.position.set(0, 2.98, 6.4);
    this.scene.add(entranceSign);
    this.freezeStaticTree(entranceSign);

    // Hanging Interactive BUKA / TUTUP Door Sign inside entrance right glass
    this.doorSignCanvas = document.createElement('canvas');
    this.doorSignCanvas.width = 512;
    this.doorSignCanvas.height = 280;
    drawOpenClosedSignCanvas(this.doorSignCanvas, !this.isStoreClosing);
    this.doorSignTexture = new THREE.CanvasTexture(this.doorSignCanvas);
    this.doorSignTexture.colorSpace = THREE.SRGBColorSpace;
    this.doorSignTexture.anisotropy = this.anisotropy;
    if (this.fastShader) {
      this.doorSignTexture.minFilter = THREE.LinearMipmapNearestFilter;
    }

    const doorSignGroup = new THREE.Group();
    doorSignGroup.position.set(1.78, 1.56, 6.32);
    doorSignGroup.rotation.y = -0.14;

    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.46, 0.036),
      this.surfaceMat({ color: 0x1e293b, roughness: 0.45, metalness: 0.3 })
    );
    signBoard.userData = { interactType: 'door_sign' };
    doorSignGroup.add(signBoard);

    const signFaceMat = this.surfaceMat({
      map: this.doorSignTexture,
      roughness: 0.35,
    });
    const innerFace = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.41), signFaceMat);
    innerFace.position.z = -0.02;
    innerFace.rotation.y = Math.PI;
    innerFace.userData = { interactType: 'door_sign' };
    doorSignGroup.add(innerFace);

    const outerFace = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.41), signFaceMat);
    outerFace.position.z = 0.02;
    outerFace.userData = { interactType: 'door_sign' };
    doorSignGroup.add(outerFace);

    const cordMat = this.surfaceMat({ color: 0x475569, metalness: 0.5, roughness: 0.4 });
    const doorCordGeos = [-0.28, 0.28].map((cx) => {
      const g = new THREE.CylinderGeometry(0.008, 0.008, 0.42, 6);
      g.translate(cx, 0.42, 0);
      return g;
    });
    doorSignGroup.add(new THREE.Mesh(this.mergeStaticGeos(doorCordGeos), cordMat));

    this.scene.add(doorSignGroup);
    this.freezeStaticTree(doorSignGroup);
    this.interactables.push(signBoard, innerFace);

    // Ceiling, Warm Wood Structural Beams & Soft Warm LED Luminaires (merged)
    const ceilingTex = createCeilingTexture(this.anisotropy);
    this.staticTextures.push(ceilingTex);
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(15.2, 13.2),
      this.surfaceMat({ map: ceilingTex, roughness: 0.92 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 3.6;
    this.scene.add(ceiling);
    this.freezeStaticTree(ceiling);

    const beamMat = this.surfaceMat({ color: 0x6b4423, roughness: 0.75 });
    const beamGeos = [-4.3, -1.3, 1.7, 4.7].map((bz) => {
      const bg = new THREE.BoxGeometry(15.0, 0.14, 0.18);
      bg.translate(0, 3.53, bz);
      return bg;
    });
    const ceilingBeamsMesh = new THREE.Mesh(this.mergeStaticGeos(beamGeos), beamMat);
    this.scene.add(ceilingBeamsMesh);
    this.freezeStaticTree(ceilingBeamsMesh);

    const fixtureFrameMat = this.surfaceMat({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.65,
    });
    const ledMat = this.surfaceMat({
      color: 0xfff7ed,
      emissive: 0xfde68a,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    this.ceilingLedMat = ledMat;
    const housingGeos: THREE.BufferGeometry[] = [];
    const panelGeos: THREE.BufferGeometry[] = [];
    [
      [-3.2, -2.5],
      [2.2, -2.5],
      [-3.2, 2.0],
      [2.2, 2.0],
    ].forEach(([lx, lz]) => {
      const hg = new THREE.BoxGeometry(2.36, 0.08, 0.68);
      hg.translate(lx, 3.56, lz);
      housingGeos.push(hg);

      const pg = new THREE.BoxGeometry(2.2, 0.03, 0.54);
      pg.translate(lx, 3.52, lz);
      panelGeos.push(pg);
    });
    const ledHousingMesh = new THREE.Mesh(this.mergeStaticGeos(housingGeos), fixtureFrameMat);
    const ledPanelMesh = new THREE.Mesh(this.mergeStaticGeos(panelGeos), ledMat);
    this.scene.add(ledHousingMesh, ledPanelMesh);
    this.freezeStaticTree(ledHousingMesh);
    this.freezeStaticTree(ledPanelMesh);

    // Hanging Aisle Directional Banner near Center Aisle
    const aisleBannerTex = createSignTexture(
      'SEMBAKO & SARAPAN',
      'Kualitas Segar · Harga Jujur',
      '#15803d',
      '#fef9c3',
      this.anisotropy
    );
    this.staticTextures.push(aisleBannerTex);
    const aisleBannerGroup = new THREE.Group();
    aisleBannerGroup.position.set(-0.9, 2.86, -1.9);
    const aisleFrame = new THREE.Mesh(
      new THREE.BoxGeometry(2.34, 0.44, 0.04),
      fixtureFrameMat
    );
    aisleBannerGroup.add(aisleFrame);
    const aisleFaceMat = this.surfaceMat({ map: aisleBannerTex, roughness: 0.4 });
    const aisleFront = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 0.38), aisleFaceMat);
    aisleFront.position.z = 0.022;
    aisleBannerGroup.add(aisleFront);
    const aisleBack = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 0.38), aisleFaceMat);
    aisleBack.position.z = -0.022;
    aisleBack.rotation.y = Math.PI;
    aisleBannerGroup.add(aisleBack);
    const rodGeos = [-0.95, 0.95].map((rx) => {
      const rg = new THREE.CylinderGeometry(0.012, 0.012, 0.65, 6);
      rg.translate(rx, 0.52, 0);
      return rg;
    });
    aisleBannerGroup.add(new THREE.Mesh(this.mergeStaticGeos(rodGeos), cordMat));
    this.scene.add(aisleBannerGroup);
    this.freezeStaticTree(aisleBannerGroup);

    // 3. Warehouse / Delivery Drop Zone Floor Marking + Detailed Rolling Shutter
    const zoneCanvas = document.createElement('canvas');
    zoneCanvas.width = 512;
    zoneCanvas.height = 512;
    const zctx = zoneCanvas.getContext('2d')!;
    zctx.fillStyle = '#fef3c7';
    zctx.fillRect(0, 0, 512, 512);
    zctx.strokeStyle = '#d97706';
    zctx.lineWidth = 20;
    zctx.setLineDash([28, 16]);
    zctx.strokeRect(16, 16, 480, 480);
    zctx.fillStyle = '#92400e';
    zctx.font = '700 38px "Outfit", sans-serif';
    zctx.textAlign = 'center';
    zctx.fillText('AREA GUDANG', 256, 236);
    zctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    zctx.fillText('Kotak Stok Masuk', 256, 286);

    const zoneTex = new THREE.CanvasTexture(zoneCanvas);
    zoneTex.colorSpace = THREE.SRGBColorSpace;
    zoneTex.anisotropy = this.anisotropy;
    this.staticTextures.push(zoneTex);
    const zoneFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 2.4),
      this.surfaceMat({
        map: zoneTex,
        roughness: 0.7,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    zoneFloor.rotation.x = -Math.PI / 2;
    zoneFloor.position.set(-5.2, 0.012, 4.1);
    this.scene.add(zoneFloor);
    this.freezeStaticTree(zoneFloor);

    // Multi-part Warehouse Rolling Shutter Door on left wall
    const shutterMat = this.surfaceMat({ color: 0x64748b, roughness: 0.45, metalness: 0.55 });
    const shutterTrackMat = this.surfaceMat({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
    const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.45, 2.0), shutterMat);
    shutter.position.set(-7.38, 1.225, 4.1);
    this.scene.add(shutter);
    this.freezeStaticTree(shutter);

    // Horizontal rolling door ribs & side rails (merged into single mesh)
    const shutterTrackGeos: THREE.BufferGeometry[] = [];
    for (let sy = 0.25; sy < 2.35; sy += 0.22) {
      const sg = new THREE.BoxGeometry(0.03, 0.05, 1.94);
      sg.translate(-7.32, sy, 4.1);
      shutterTrackGeos.push(sg);
    }
    [3.08, 5.12].forEach((tz) => {
      const rg = new THREE.BoxGeometry(0.14, 2.52, 0.08);
      rg.translate(-7.36, 1.26, tz);
      shutterTrackGeos.push(rg);
    });
    const shutterTracksMesh = new THREE.Mesh(this.mergeStaticGeos(shutterTrackGeos), shutterTrackMat);
    this.scene.add(shutterTracksMesh);
    this.freezeStaticTree(shutterTracksMesh);
    const shutterHeaderTex = createSignTexture('GUDANG STOK', 'Pintu Bongkar Muat', '#d97706', '#ffffff', this.anisotropy);
    this.staticTextures.push(shutterHeaderTex);
    const shutterHeader = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.3),
      this.surfaceMat({ map: shutterHeaderTex, roughness: 0.45 })
    );
    shutterHeader.position.set(-7.35, 2.68, 4.1);
    shutterHeader.rotation.y = Math.PI / 2;
    this.scene.add(shutterHeader);
    this.freezeStaticTree(shutterHeader);

    // Fire Extinguisher (APAR) + Hand Trolley beside warehouse
    const apar = this.modelFactory.createFireExtinguisher();
    apar.position.set(-7.22, 0.72, 2.52);
    this.scene.add(apar);
    this.freezeStaticTree(apar);

    const trolley = this.modelFactory.createWarehouseTrolley();
    trolley.position.set(-6.98, 0, 1.65);
    trolley.rotation.y = Math.PI / 2;
    this.scene.add(trolley);
    this.freezeStaticTree(trolley);
    this.colliders.push({
      minX: -7.42,
      maxX: -6.54,
      minZ: 1.28,
      maxZ: 2.02,
    });

    // 4. Display Shelves (starter bays 0..2 active; expansion bays 3..5 purchasable in Computer)
    SHELF_BAYS.forEach((cfg) => {
      if (cfg.starterTier !== null) {
        this.installShelfUnit(cfg.index, cfg.starterTier);
      }
    });

    // 5. Checkout Counter (expanded sideways toward +X for unobstructed Cash Drawer & EDC Terminal)
    this.checkoutRig = this.modelFactory.createCheckoutCounter();
    this.checkoutRig.group.position.set(3.72, 0, 2.8);
    this.scene.add(this.checkoutRig.group);
    const checkoutSkip = new Set<THREE.Object3D>();
    this.checkoutRig.cashDrawerMesh.traverse((child) => checkoutSkip.add(child));
    this.freezeStaticTree(this.checkoutRig.group, checkoutSkip);
    this.interactables.push(
      this.checkoutRig.cashDrawerMesh,
      this.checkoutRig.cardTerminalMesh
    );
    this.colliders.push({
      minX: 3.72 - 1.78,
      maxX: 3.72 + 1.78,
      minZ: 2.8 - 0.52,
      maxZ: 2.8 + 0.52,
    });

    // 6. Computer Desk (Restock Terminal) + Swivel Chair + Corkboard
    const { group: deskGroup, monitorMesh } = this.modelFactory.createComputerDesk();
    deskGroup.position.set(5.4, 0, -5.0);
    deskGroup.rotation.y = -0.3;
    this.scene.add(deskGroup);
    this.freezeStaticTree(deskGroup);
    this.interactables.push(monitorMesh);
    this.colliders.push({
      minX: 5.4 - 0.85,
      maxX: 5.4 + 0.85,
      minZ: -5.0 - 0.52,
      maxZ: -5.0 + 0.52,
    });

    const chair = this.modelFactory.createOfficeChair();
    chair.position.set(6.55, 0, -4.62);
    chair.rotation.y = -0.75;
    this.scene.add(chair);
    this.freezeStaticTree(chair);
    this.colliders.push({ minX: 6.22, maxX: 6.88, minZ: -4.98, maxZ: -4.26 });

    // 7. Storefront & Interior Polish: Ice Cream Freezer, Basket Stack, Mats, Posters, Plants, Clock & AC
    const freezer = this.modelFactory.createIceCreamFreezer();
    freezer.position.set(6.92, 0, -1.1);
    freezer.rotation.y = -Math.PI / 2;
    this.scene.add(freezer);
    this.freezeStaticTree(freezer);
    this.colliders.push({ minX: 6.44, maxX: 7.45, minZ: -2.18, maxZ: -0.02 });

    const basketStack = this.modelFactory.createBasketStack();
    basketStack.position.set(-1.75, 0, 5.88);
    this.scene.add(basketStack);
    this.freezeStaticTree(basketStack);
    this.colliders.push({ minX: -2.05, maxX: -1.45, minZ: 5.58, maxZ: 6.18 });

    // Corner potted plants
    const plantBL = this.modelFactory.createIndoorPlant('tall');
    plantBL.position.set(-6.72, 0, -5.75);
    this.scene.add(plantBL);
    this.freezeStaticTree(plantBL);
    this.colliders.push({ minX: -7.1, maxX: -6.34, minZ: -6.15, maxZ: -5.35 });

    const plantFR = this.modelFactory.createIndoorPlant('tall');
    plantFR.position.set(6.78, 0, 5.75);
    this.scene.add(plantFR);
    this.freezeStaticTree(plantFR);
    this.colliders.push({ minX: 6.4, maxX: 7.16, minZ: 5.35, maxZ: 6.15 });

    const plantBR = this.modelFactory.createIndoorPlant('medium');
    plantBR.position.set(6.82, 0, -5.85);
    this.scene.add(plantBR);
    this.freezeStaticTree(plantBR);

    // Welcome mat inside front entrance + anti-fatigue mat behind checkout + queue floor stickers
    const welcomeMatTex = createWelcomeMatTexture(this.anisotropy);
    this.staticTextures.push(welcomeMatTex);
    const welcomeMat = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 0.92),
      this.surfaceMat({
        map: welcomeMatTex,
        roughness: 0.92,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    welcomeMat.rotation.x = -Math.PI / 2;
    welcomeMat.position.set(0, 0.014, 5.65);
    this.scene.add(welcomeMat);
    this.freezeStaticTree(welcomeMat);

    const cashierMat = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 0.76),
      this.surfaceMat({
        color: 0x1e293b,
        roughness: 0.95,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    cashierMat.rotation.x = -Math.PI / 2;
    cashierMat.position.set(3.95, 0.013, 3.82);
    this.scene.add(cashierMat);
    this.freezeStaticTree(cashierMat);

    const queueDecalTex = createQueueDecalTexture(this.anisotropy);
    this.staticTextures.push(queueDecalTex);
    const queueDecalMat = this.surfaceMat({
      map: queueDecalTex,
      transparent: true,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    [1.55, 0.45].forEach((qz) => {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.68), queueDecalMat);
      decal.rotation.x = -Math.PI / 2;
      decal.position.set(2.9, 0.014, qz);
      this.scene.add(decal);
      this.freezeStaticTree(decal);
    });

    // Wall-mounted Split AC + Analog Clock + Corkboard + Promo Posters
    const ac = this.modelFactory.createAcUnit();
    ac.position.set(0.15, 2.98, -6.26);
    this.scene.add(ac);
    this.freezeStaticTree(ac);

    const clock = this.modelFactory.createWallClock();
    clock.group.position.set(2.55, 2.6, -6.37);
    this.scene.add(clock.group);
    this.clockHourHand = clock.hourHand;
    this.clockMinuteHand = clock.minuteHand;
    const clockSkip = new Set<THREE.Object3D>();
    clock.hourHand.traverse((c) => clockSkip.add(c));
    clock.minuteHand.traverse((c) => clockSkip.add(c));
    this.freezeStaticTree(clock.group, clockSkip);

    const frameBoardMat = this.surfaceMat({ color: 0x78350f, roughness: 0.65 });
    const corkboardFrame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.84, 0.05), frameBoardMat);
    corkboardFrame.position.set(5.4, 2.42, -6.37);
    this.scene.add(corkboardFrame);
    this.freezeStaticTree(corkboardFrame);
    const corkboardTex = createCorkboardTexture(this.anisotropy);
    this.staticTextures.push(corkboardTex);
    const corkboard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.22, 0.74),
      this.surfaceMat({ map: corkboardTex, roughness: 0.85 })
    );
    corkboard.position.set(5.4, 2.42, -6.34);
    this.scene.add(corkboard);
    this.freezeStaticTree(corkboard);

    const posterDefs = [
      {
        x: -0.35,
        y: 1.88,
        z: -6.36,
        rotY: 0,
        badge: 'PROMO PAGI',
        title: 'SUSU & ROTI',
        subtitle: 'Segar Setiap Hari',
        accent: '#15803d',
        bg: '#f0fdf4',
      },
      {
        x: 7.36,
        y: 1.9,
        z: 1.45,
        rotY: -Math.PI / 2,
        badge: 'HEMAT',
        title: 'KOPI PILIHAN',
        subtitle: 'Aroma Nusantara',
        accent: '#b45309',
        bg: '#fffbeb',
      },
      {
        x: 7.36,
        y: 1.9,
        z: -3.45,
        rotY: -Math.PI / 2,
        badge: 'BARU!',
        title: 'ES KRIM DINGIN',
        subtitle: 'Manis & Menyegarkan',
        accent: '#0284c7',
        bg: '#f0f9ff',
      },
    ];
    const posterBorderMat = this.surfaceMat({ color: 0x1e293b, roughness: 0.4, metalness: 0.3 });
    posterDefs.forEach((p) => {
      const pGroup = new THREE.Group();
      pGroup.position.set(p.x, p.y, p.z);
      pGroup.rotation.y = p.rotY;

      const backing = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.1, 0.03), posterBorderMat);
      pGroup.add(backing);

      const posterTex = createPromoPosterTexture(p.badge, p.title, p.subtitle, p.accent, p.bg, this.anisotropy);
      this.staticTextures.push(posterTex);
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(0.76, 1.02),
        this.surfaceMat({
          map: posterTex,
          roughness: 0.45,
        })
      );
      face.position.z = 0.017;
      pGroup.add(face);
      this.scene.add(pGroup);
      this.freezeStaticTree(pGroup);
    });
  }

  private installShelfUnit(bayIndex: number, tier: ShelfTier): InstalledShelfEntity {
    const cfg = SHELF_BAYS[bayIndex];
    this.removeShelfUnit(bayIndex);

    let group: THREE.Group;
    let slots: ShelfSlotRef[];
    let height: number;
    let width: number;
    let depth: number;
    let doorPivot: THREE.Group | undefined;
    let doorHitMesh: THREE.Mesh | undefined;

    if (cfg.category === 'fridge') {
      const builtFridge = this.modelFactory.createFridgeUnit(bayIndex);
      group = builtFridge.group;
      slots = builtFridge.slots;
      height = builtFridge.height;
      width = builtFridge.width;
      depth = builtFridge.depth;
      doorPivot = builtFridge.doorPivot;
      doorHitMesh = builtFridge.doorHitMesh;
    } else {
      const built =
        cfg.category === 'fruit'
          ? this.modelFactory.createFruitShelfUnit(bayIndex, tier)
          : this.modelFactory.createShelfUnit(bayIndex, tier);
      group = built.group;
      slots = built.slots;
      height = built.height;
      width = built.width;
      depth = built.depth;
    }

    group.position.set(cfg.x, 0, cfg.z);
    group.rotation.y = cfg.rotY;

    const shelfDef = getShelfCatalog(cfg.category)[tier];
    const signTex = createSignTexture(
      cfg.label,
      `${shelfDef.shortName} · ${shelfDef.badge}`,
      shelfDef.accentHex,
      '#ffffff',
      this.anisotropy
    );
    this.staticTextures.push(signTex);
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(cfg.category === 'fridge' ? 1.14 : 1.78, cfg.category === 'fridge' ? 0.22 : 0.26),
      this.surfaceMat({ map: signTex, roughness: 0.4 })
    );
    signMesh.position.set(
      0,
      cfg.category === 'fruit' ? height + 0.12 : height + 0.14,
      cfg.category === 'fruit' ? -depth / 2 + 0.14 : 0.37
    );
    group.add(signMesh);

    this.scene.add(group);
    if (doorPivot) {
      const doorSkip = new Set<THREE.Object3D>();
      doorPivot.traverse((c) => doorSkip.add(c));
      this.freezeStaticTree(group, doorSkip);
      doorPivot.updateMatrixWorld(true);
    } else {
      this.freezeStaticTree(group);
    }

    slots.forEach((s) => {
      this.shelfSlots.push(s);
      this.shelfSlotLookup.set(s.shelfIndex * 32 + s.slotIndex, s);
      this.interactables.push(s.hitMesh, s.priceTagMesh);
    });
    if (doorHitMesh) {
      this.interactables.push(doorHitMesh);
    }

    const isRotatedSide = Math.abs(Math.sin(cfg.rotY)) > 0.7;
    const halfW = width / 2 + 0.05;
    const halfD = depth / 2 + 0.06;
    const halfX = isRotatedSide ? halfD : halfW;
    const halfZ = isRotatedSide ? halfW : halfD;
    const collider: AABB = {
      minX: cfg.x - halfX,
      maxX: cfg.x + halfX,
      minZ: cfg.z - halfZ,
      maxZ: cfg.z + halfZ,
    };
    this.colliders.push(collider);

    const entity: InstalledShelfEntity = {
      bayIndex,
      category: cfg.category,
      tier,
      group,
      signMesh,
      slots,
      collider,
      doorPivot,
      doorHitMesh,
      doorOpen: cfg.category === 'fridge' ? false : undefined,
      doorAngle: cfg.category === 'fridge' ? 0 : undefined,
      customerOpenTimer: cfg.category === 'fridge' ? 0 : undefined,
      lastSlotVisible: cfg.category === 'fridge' ? false : undefined,
    };
    this.installedShelves.push(entity);
    this.inventoryHudDirty = true;
    return entity;
  }

  private removeShelfUnit(bayIndex: number) {
    const idx = this.installedShelves.findIndex((s) => s.bayIndex === bayIndex);
    if (idx === -1) return;
    const existing = this.installedShelves[idx];

    existing.slots.forEach((slot) => {
      const slotIdx = this.shelfSlots.indexOf(slot);
      if (slotIdx !== -1) this.shelfSlots.splice(slotIdx, 1);
      this.shelfSlotLookup.delete(slot.shelfIndex * 32 + slot.slotIndex);
      const hitIdx = this.interactables.indexOf(slot.hitMesh);
      if (hitIdx !== -1) this.interactables.splice(hitIdx, 1);
      const tagIdx = this.interactables.indexOf(slot.priceTagMesh);
      if (tagIdx !== -1) this.interactables.splice(tagIdx, 1);
    });
    if (existing.doorHitMesh) {
      const doorHitIdx = this.interactables.indexOf(existing.doorHitMesh);
      if (doorHitIdx !== -1) this.interactables.splice(doorHitIdx, 1);
    }

    const signMat = existing.signMesh.material as
      | THREE.MeshStandardMaterial
      | THREE.MeshLambertMaterial;
    if (signMat.map) {
      const texIdx = this.staticTextures.indexOf(signMat.map);
      if (texIdx !== -1) this.staticTextures.splice(texIdx, 1);
      signMat.map.dispose();
    }

    this.scene.remove(existing.group);
    this.disposeEphemeralObject(existing.group);

    const colIdx = this.colliders.indexOf(existing.collider);
    if (colIdx !== -1) this.colliders.splice(colIdx, 1);

    this.installedShelves.splice(idx, 1);
    this.productInstancesDirty = true;
    this.inventoryHudDirty = true;
  }

  private seedStarterStock() {
    // Give starter stocked items on Shelf 0 & 1, Fruit Rack 6, and starter Fridge 9 so store is immediately lively
    const s0 = this.findSlot(0, 0);
    const s1 = this.findSlot(1, 0);
    const s2 = this.findSlot(1, 1);
    if (s0) this.placeItemOnSlot(s0, 'chips', 3);
    if (s1) this.placeItemOnSlot(s1, 'bread', 3);
    if (s2) this.placeItemOnSlot(s2, 'coffee', 2);

    const f0 = this.findSlot(6, 0);
    const f1 = this.findSlot(6, 1);
    if (f0) this.placeItemOnSlot(f0, 'apple', 3);
    if (f1) this.placeItemOnSlot(f1, 'orange', 3);

    const k0 = this.findSlot(9, 0);
    const k1 = this.findSlot(9, 1);
    const k2 = this.findSlot(9, 2);
    if (k0) this.placeItemOnSlot(k0, 'milk', 3);
    if (k1) this.placeItemOnSlot(k1, 'tea_bottle', 3);
    if (k2) this.placeItemOnSlot(k2, 'juice', 3);

    // Spawn starter wholesale boxes in the warehouse drop zone
    this.spawnCrate('milk');
    this.spawnCrate('bread');
    this.spawnCrate('juice');
    this.spawnCrate('apple');
  }

  private findNextWarehouseCratePos(): { x: number; y: number; z: number; rotY: number } {
    let slotIdx = 0;
    let autoX = -5.9;
    let autoY = 0;
    let autoZ = 3.45;
    let autoRotY = 0;
    while (slotIdx < 36) {
      const col = slotIdx % 3;
      const row = Math.floor(slotIdx / 3) % 3;
      const stackY = Math.floor(slotIdx / 9) * 0.38;
      const cx = -5.9 + col * 0.72;
      const cz = 3.45 + row * 0.65;
      const occupied = this.crates.some(
        (c) =>
          Math.abs(c.group.position.x - cx) < 0.35 &&
          Math.abs(c.group.position.z - cz) < 0.35 &&
          Math.abs(c.group.position.y - stackY) < 0.2
      );
      if (!occupied) {
        autoX = cx;
        autoY = stackY;
        autoZ = cz;
        autoRotY = ((slotIdx * 37) % 14 - 7) * 0.02;
        break;
      }
      slotIdx++;
    }
    if (slotIdx >= 36) {
      autoX = -5.9 + (this.crates.length % 3) * 0.72;
      autoY = Math.floor(this.crates.length / 9) * 0.38;
      autoZ = 3.45 + (Math.floor(this.crates.length / 3) % 3) * 0.65;
    }
    return { x: autoX, y: autoY, z: autoZ, rotY: autoRotY };
  }

  public spawnCrate(
    productId: ProductId,
    options?: { id?: string; count?: number; x?: number; y?: number; z?: number; rotY?: number }
  ) {
    const def = PRODUCTS[productId];
    const count = options?.count ?? def.itemsPerBox;
    const group = this.modelFactory.createCrateMesh(productId, count, true);

    const auto = options?.x === undefined ? this.findNextWarehouseCratePos() : null;
    const x = options?.x ?? auto!.x;
    const y = options?.y ?? auto!.y;
    const z = options?.z ?? auto!.z;
    group.position.set(x, y, z);
    group.rotation.y = options?.rotY ?? auto?.rotY ?? 0;

    const id = options?.id ?? `crate_${this.nextCrateId++}`;
    const hitMesh = new THREE.Mesh(
      this.modelFactory.getCrateHitGeo(),
      this.modelFactory.getHiddenHitMat()
    );
    hitMesh.position.y = 0.21;
    hitMesh.userData = { interactType: 'crate', crateId: id };
    group.add(hitMesh);

    this.scene.add(group);
    this.freezeStaticTree(group);
    this.interactables.push(hitMesh);

    this.crates.push({
      id,
      productId,
      count,
      maxCount: def.itemsPerBox,
      group,
      hitMesh,
    });
    this.productInstancesDirty = true;
    this.inventoryHudDirty = true;
    this.hudDirty = true;
  }

  private refreshCrateVisual(_crate: CrateEntity) {
    this.productInstancesDirty = true;
  }

  private placeItemOnSlot(slot: ShelfSlotRef, productId: ProductId, amount = 1): boolean {
    if (!canPlaceProductInShelfCategory(productId, slot.category)) {
      return false;
    }
    if (slot.productId && slot.productId !== productId && slot.count > 0) {
      return false;
    }
    if (slot.count >= slot.maxCount) return false;

    slot.productId = productId;
    const added = Math.min(amount, slot.maxCount - slot.count);
    slot.count += added;
    this.productInstancesDirty = true;
    this.inventoryHudDirty = true;

    this.refreshSlotPriceTag(slot);
    this.hudDirty = true;
    return true;
  }

  private removeOneItemFromSlot(slot: ShelfSlotRef): ProductId | null {
    if (!slot.productId || slot.count <= 0) return null;
    const pid = slot.productId;
    slot.count--;
    if (slot.count === 0) {
      slot.productId = null;
    }
    this.productInstancesDirty = true;
    this.inventoryHudDirty = true;
    this.refreshSlotPriceTag(slot);
    this.hudDirty = true;
    return pid;
  }

  private refreshSlotPriceTag(slot: ShelfSlotRef) {
    const prod = slot.productId ? PRODUCTS[slot.productId] : null;
    const price = slot.productId ? this.prices[slot.productId] : 0;
    this.modelFactory.updatePriceTagSlot(
      slot.atlasCellIndex,
      prod,
      price,
      slot.count,
      slot.maxCount
    );
  }

  private getOrCreateProductInstancedMesh(
    key: string,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    neededCount: number,
    hasColor: boolean
  ): THREE.InstancedMesh {
    const existing = this.productInstancedMeshes.get(key);
    if (
      existing &&
      existing.instanceMatrix.count >= neededCount &&
      Boolean(existing.instanceColor) === hasColor
    ) {
      return existing;
    }
    if (existing) {
      this.scene.remove(existing);
      existing.dispose();
    }
    const capacity = Math.max(32, neededCount + 16);
    const mesh = new THREE.InstancedMesh(geo, mat, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (hasColor) {
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    mesh.frustumCulled = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.count = 0;
    this.scene.add(mesh);
    this.productInstancedMeshes.set(key, mesh);
    return mesh;
  }

  private rebuildProductInstances() {
    this.productInstanceBuckets.forEach((bucket) => {
      bucket.count = 0;
    });

    const pushMatrix = (productId: ProductId, mat4: THREE.Matrix4) => {
      const templates = this.modelFactory.getProductPartTemplates(productId);
      const elems = mat4.elements;
      for (let t = 0; t < templates.length; t++) {
        const tpl = templates[t];
        const hasColor = tpl.colorHex !== undefined;
        let bucket = this.productInstanceBuckets.get(tpl.key);
        if (!bucket) {
          bucket = {
            geo: tpl.geo,
            mat: tpl.mat,
            matrices: [],
            colors: hasColor ? [] : null,
            count: 0,
          };
          this.productInstanceBuckets.set(tpl.key, bucket);
        }
        const offset = bucket.count * 16;
        for (let k = 0; k < 16; k++) {
          bucket.matrices[offset + k] = elems[k];
        }
        if (hasColor && bucket.colors) {
          _instColor.setHex(tpl.colorHex!);
          const cOffset = bucket.count * 3;
          bucket.colors[cOffset] = _instColor.r;
          bucket.colors[cOffset + 1] = _instColor.g;
          bucket.colors[cOffset + 2] = _instColor.b;
        }
        bucket.count += 1;
      }
    };

    for (let s = 0; s < this.shelfSlots.length; s++) {
      const slot = this.shelfSlots[s];
      if (!slot.productId || slot.count <= 0) continue;
      slot.group.updateWorldMatrix(true, false);
      slot.group.getWorldQuaternion(_instQuat);
      _instScale.setScalar(0.9);
      const itemCount = Math.min(slot.count, slot.itemAnchors.length);
      for (let i = 0; i < itemCount; i++) {
        _instPos.copy(slot.itemAnchors[i]).applyMatrix4(slot.group.matrixWorld);
        _instMatrix.compose(_instPos, _instQuat, _instScale);
        pushMatrix(slot.productId, _instMatrix);
      }
    }

    for (let c = 0; c < this.crates.length; c++) {
      const crate = this.crates[c];
      if (crate.count <= 0) continue;
      crate.group.updateWorldMatrix(true, false);
      crate.group.getWorldQuaternion(_instQuat);
      _instScale.setScalar(0.8);
      const maxDisplay = Math.min(crate.count, 6);
      for (let i = 0; i < maxDisplay; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        _instLocalOffset.set((col - 1) * 0.15, 0.03, (row - 0.5) * 0.15);
        _instPos.copy(_instLocalOffset).applyMatrix4(crate.group.matrixWorld);
        _instMatrix.compose(_instPos, _instQuat, _instScale);
        pushMatrix(crate.productId, _instMatrix);
      }
    }

    this.productInstanceBuckets.forEach((bucket, key) => {
      if (bucket.count === 0) {
        const existing = this.productInstancedMeshes.get(key);
        if (existing) {
          existing.count = 0;
          existing.visible = false;
        }
        return;
      }
      const hasColor = bucket.colors !== null;
      const mesh = this.getOrCreateProductInstancedMesh(
        key,
        bucket.geo,
        bucket.mat,
        bucket.count,
        hasColor
      );
      const arr = mesh.instanceMatrix.array as Float32Array;
      const len = bucket.count * 16;
      for (let k = 0; k < len; k++) {
        arr[k] = bucket.matrices[k];
      }
      if (hasColor && bucket.colors && mesh.instanceColor) {
        const cArr = mesh.instanceColor.array as Float32Array;
        const cLen = bucket.count * 3;
        for (let k = 0; k < cLen; k++) {
          cArr[k] = bucket.colors[k];
        }
        mesh.instanceColor.needsUpdate = true;
      }
      mesh.count = bucket.count;
      mesh.visible = true;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });

    this.productInstancesDirty = false;
  }

  private updateHeldBoxVisual() {
    while (this.heldBoxAnchor.children.length > 0) {
      this.heldBoxAnchor.remove(this.heldBoxAnchor.children[0]);
    }
    this.heldBoxVisual = null;
    if (!this.heldBox) return;

    const visual = this.modelFactory.createCrateMesh(this.heldBox.productId, this.heldBox.count);
    visual.scale.setScalar(0.58);
    // Remove contact shadow on held box
    visual.children.forEach((c) => {
      if (c instanceof THREE.Mesh && c.material instanceof THREE.MeshBasicMaterial && c.material.transparent) {
        c.visible = false;
      }
    });
    this.heldBoxAnchor.add(visual);
    this.heldBoxVisual = visual;
  }

  private handleBeforeUnloadBound = () => {
    if (this.hasStarted) {
      this.saveProgressSync();
    }
  };

  private bindEvents() {
    window.addEventListener('resize', this.handleResizeBound);
    window.visualViewport?.addEventListener('resize', this.handleResizeBound);
    document.addEventListener('fullscreenchange', this.handleResizeBound);
    document.addEventListener('webkitfullscreenchange', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    window.addEventListener('mousemove', this.handleMouseMoveBound);
    window.addEventListener('mouseup', this.handleMouseUpBound);
    window.addEventListener('blur', this.handleBlurBound);
    window.addEventListener('beforeunload', this.handleBeforeUnloadBound);
    document.addEventListener('visibilitychange', this.handleVisibilityChangeBound);
    this.renderer.domElement.addEventListener('mousedown', this.handleMouseDownBound);
    this.renderer.domElement.addEventListener('touchstart', this.handleTouchStartBound, { passive: true });
    this.renderer.domElement.addEventListener('touchmove', this.handleTouchMoveBound, { passive: true });
    this.renderer.domElement.addEventListener('touchend', this.handleTouchEndBound, { passive: true });
    this.renderer.domElement.addEventListener('touchcancel', this.handleTouchEndBound, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.handleContextMenuBound);
    document.addEventListener('pointerlockchange', this.handlePointerLockChangeBound);
    document.addEventListener('pointerlockerror', this.handlePointerLockErrorBound);
  }

  private clearInputs() {
    this.keys = {};
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.playerVelX = 0;
    this.playerVelZ = 0;
    this.isDraggingLook = false;
    this.activeLookTouchId = null;
  }

  private onVisibilityChange() {
    if (document.hidden) {
      this.clearInputs();
      if (this.hasStarted) {
        this.saveProgressSync();
      }
    } else {
      this.lastTime = performance.now();
    }
  }

  private disposeEphemeralObject(root: THREE.Object3D) {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!obj.geometry.userData.shared) {
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (!m.userData.shared) m.dispose();
          });
        } else if (!obj.material.userData.shared) {
          obj.material.dispose();
        }
      } else if (obj instanceof THREE.Sprite) {
        obj.material.dispose();
      }
    });
  }

  private cancelPendingSave() {
    if (!this.savePendingTimer) return;
    if (this.saveUsingIdle && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(this.savePendingTimer);
    } else {
      clearTimeout(this.savePendingTimer);
    }
    this.savePendingTimer = 0;
  }

  public saveProgress() {
    if (this.coopClient?.getRole() === 'guest') return;
    if (this.savePendingTimer) return;
    if (typeof window.requestIdleCallback === 'function') {
      this.saveUsingIdle = true;
      this.savePendingTimer = window.requestIdleCallback(
        () => {
          this.savePendingTimer = 0;
          this.saveProgressSync();
        },
        { timeout: 1200 }
      );
    } else {
      this.saveUsingIdle = false;
      this.savePendingTimer = window.setTimeout(() => {
        this.savePendingTimer = 0;
        this.saveProgressSync();
      }, 24);
    }
  }

  public saveProgressSync() {
    this.cancelPendingSave();
    if (this.coopClient?.getRole() === 'guest') return;
    try {
      const payload: SavedStoreState = {
        version: 1,
        fruitBalanceVersion: 2,
        balance: this.balance,
        day: this.day,
        minuteOfDay: this.minuteOfDay,
        isStoreClosing: this.isStoreClosing,
        storeRating: this.storeRating,
        dayRevenue: this.dayRevenue,
        dayExpenses: this.dayExpenses,
        dayOperatingCost: this.dayOperatingCost,
        dayOperatingCostCharged: this.dayOperatingCostCharged,
        dayCustomersServed: this.dayCustomersServed,
        dayItemsSold: this.dayItemsSold,
        dayProductSales: { ...this.dayProductSales },
        salesHistory: this.salesHistory.map((rec) => ({
          ...rec,
          productSales: { ...rec.productSales },
        })),
        prices: { ...this.prices },
        marketPrices: { ...this.marketPrices },
        wholesalePrices: { ...this.wholesalePrices },
        shelfTiers: SHELF_BAYS.map(
          (b) => this.installedShelves.find((s) => s.bayIndex === b.index)?.tier ?? null
        ),
        shelfSlots: this.shelfSlots.map((s) => ({
          shelfIndex: s.shelfIndex,
          slotIndex: s.slotIndex,
          productId: s.productId,
          count: s.count,
        })),
        crates: this.crates.map((c) => ({
          productId: c.productId,
          count: c.count,
          x: c.group.position.x,
          y: c.group.position.y,
          z: c.group.position.z,
          rotY: c.group.rotation.y,
        })),
        heldBox: this.heldBox ? { ...this.heldBox } : null,
      };
      localStorage.setItem(this.storageKey, JSON.stringify(payload));
      this.hasSavedProgress = true;
    } catch {
      // Ignore storage quota or private mode failures
    }
  }

  private loadProgress(): boolean {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return false;
      const data = JSON.parse(raw) as Partial<SavedStoreState>;
      if (!data || data.version !== 1 || typeof data.balance !== 'number') {
        return false;
      }

      this.balance = Math.max(0, data.balance);
      this.day = typeof data.day === 'number' && data.day >= 1 ? data.day : 1;
      this.minuteOfDay =
        typeof data.minuteOfDay === 'number'
          ? THREE.MathUtils.clamp(data.minuteOfDay, 480, this.closeMinute)
          : 480;
      this.isStoreClosing = Boolean(data.isStoreClosing) || this.minuteOfDay >= this.closeMinute;
      this.storeRating =
        typeof data.storeRating === 'number'
          ? THREE.MathUtils.clamp(data.storeRating, 1.0, 5.0)
          : 4.2;
      this.dayRevenue = typeof data.dayRevenue === 'number' ? data.dayRevenue : 0;
      this.dayExpenses = typeof data.dayExpenses === 'number' ? data.dayExpenses : 0;
      this.dayOperatingCost =
        typeof data.dayOperatingCost === 'number' ? data.dayOperatingCost : 0;
      this.dayOperatingCostCharged = Boolean(data.dayOperatingCostCharged);
      this.dayCustomersServed =
        typeof data.dayCustomersServed === 'number' ? data.dayCustomersServed : 0;
      this.dayItemsSold = typeof data.dayItemsSold === 'number' ? data.dayItemsSold : 0;

      this.dayProductSales = createEmptyProductCounts();
      if (data.dayProductSales) {
        PRODUCT_LIST.forEach((def) => {
          const val = data.dayProductSales?.[def.id];
          if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
            this.dayProductSales[def.id] = Math.floor(val);
          }
        });
      }

      this.salesHistory = [];
      if (Array.isArray(data.salesHistory)) {
        this.salesHistory = data.salesHistory
          .filter((rec) => rec && typeof rec.day === 'number' && rec.day >= 1)
          .map((rec) => {
            const productSales = createEmptyProductCounts();
            if (rec.productSales) {
              PRODUCT_LIST.forEach((def) => {
                const val = rec.productSales?.[def.id];
                if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
                  productSales[def.id] = Math.floor(val);
                }
              });
            }
            return {
              day: Math.floor(rec.day),
              revenue: typeof rec.revenue === 'number' ? rec.revenue : 0,
              expenses: typeof rec.expenses === 'number' ? rec.expenses : 0,
              operatingCost: typeof rec.operatingCost === 'number' ? rec.operatingCost : 0,
              netProfit: typeof rec.netProfit === 'number' ? rec.netProfit : 0,
              customersServed: typeof rec.customersServed === 'number' ? rec.customersServed : 0,
              itemsSold: typeof rec.itemsSold === 'number' ? rec.itemsSold : 0,
              productSales,
            };
          })
          .slice(-14);
      }
      this.salesHistoryDirty = true;

      if (data.prices) {
        PRODUCT_LIST.forEach((def) => {
          const val = data.prices?.[def.id];
          if (typeof val === 'number' && Number.isFinite(val)) {
            this.prices[def.id] = THREE.MathUtils.clamp(val, def.minPrice, def.maxPrice);
          }
        });
      }

      if (data.marketPrices) {
        PRODUCT_LIST.forEach((def) => {
          const val = data.marketPrices?.[def.id];
          if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
            this.marketPrices[def.id] = THREE.MathUtils.clamp(val, def.minPrice, def.maxPrice);
          } else {
            this.marketPrices[def.id] = def.basePrice;
          }
        });
      }

      if (data.wholesalePrices) {
        PRODUCT_LIST.forEach((def) => {
          const val = data.wholesalePrices?.[def.id];
          if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
            this.wholesalePrices[def.id] = val;
          } else {
            this.wholesalePrices[def.id] = def.wholesaleBoxPrice;
          }
        });
      }

      if (!data.wholesalePrices || !data.marketPrices) {
        this.rollDailyMarketAndWholesalePrices(false);
      } else {
        // Migrate pre-rebalance save price tables so tighter margins apply immediately
        const needsRebalance = PRODUCT_LIST.some(
          (def) => (this.wholesalePrices[def.id] ?? def.wholesaleBoxPrice) < def.wholesaleBoxPrice * 0.90
        );
        const needsFruitBalance = (data.fruitBalanceVersion ?? 0) < 2;
        if (needsRebalance) {
          PRODUCT_LIST.forEach((def) => {
            this.prices[def.id] = def.basePrice;
            this.marketPrices[def.id] = def.basePrice;
            this.wholesalePrices[def.id] = def.wholesaleBoxPrice;
          });
          this.rollDailyMarketAndWholesalePrices(false);
        } else if (needsFruitBalance) {
          PRODUCT_LIST.forEach((def) => {
            if (def.category !== 'fruit') return;
            this.prices[def.id] = def.basePrice;
            this.marketPrices[def.id] = def.basePrice;
            this.wholesalePrices[def.id] = def.wholesaleBoxPrice;
          });
        }
      }
      this.pricesHudDirty = true;
      this.productSalesHudDirty = true;

      if (Array.isArray(data.shelfTiers)) {
        SHELF_BAYS.forEach((cfg) => {
          const savedTier = data.shelfTiers?.[cfg.index];
          const validTier: ShelfTier | null =
            savedTier === 1 || savedTier === 2 || savedTier === 3
              ? savedTier
              : cfg.starterTier;
          if (validTier !== null) {
            this.installShelfUnit(cfg.index, validTier);
          } else {
            this.removeShelfUnit(cfg.index);
          }
        });
      }

      if (Array.isArray(data.shelfSlots)) {
        const incompatibleSaved: { productId: ProductId; count: number }[] = [];
        data.shelfSlots.forEach((savedSlot) => {
          const slot = this.findSlot(savedSlot.shelfIndex, savedSlot.slotIndex);
          if (
            slot &&
            savedSlot.productId &&
            savedSlot.productId in PRODUCTS &&
            savedSlot.count > 0
          ) {
            if (canPlaceProductInShelfCategory(savedSlot.productId, slot.category)) {
              this.placeItemOnSlot(slot, savedSlot.productId, savedSlot.count);
            } else {
              incompatibleSaved.push({
                productId: savedSlot.productId,
                count: savedSlot.count,
              });
            }
          }
        });

        // Migrate drinks previously saved on general shelves into open fridge slots or warehouse crates
        incompatibleSaved.forEach((item) => {
          let remaining = item.count;
          for (const targetSlot of this.shelfSlots) {
            if (remaining <= 0) break;
            if (!canPlaceProductInShelfCategory(item.productId, targetSlot.category)) continue;
            if (
              targetSlot.productId &&
              targetSlot.productId !== item.productId &&
              targetSlot.count > 0
            ) {
              continue;
            }
            const space = targetSlot.maxCount - targetSlot.count;
            if (space <= 0) continue;
            const toPlace = Math.min(remaining, space);
            if (this.placeItemOnSlot(targetSlot, item.productId, toPlace)) {
              remaining -= toPlace;
            }
          }
          if (remaining > 0) {
            this.spawnCrate(item.productId, { count: remaining });
          }
        });
      }

      if (Array.isArray(data.crates)) {
        data.crates.forEach((savedCrate) => {
          if (savedCrate.productId in PRODUCTS && savedCrate.count > 0) {
            this.spawnCrate(savedCrate.productId, {
              count: savedCrate.count,
              x: savedCrate.x,
              y: savedCrate.y,
              z: savedCrate.z,
              rotY: savedCrate.rotY,
            });
          }
        });
      }

      if (data.heldBox && data.heldBox.productId in PRODUCTS && data.heldBox.count > 0) {
        this.heldBox = {
          productId: data.heldBox.productId,
          count: data.heldBox.count,
          maxCount: PRODUCTS[data.heldBox.productId].itemsPerBox,
        };
        this.updateHeldBoxVisual();
      }

      this.hasSavedProgress = true;
      return true;
    } catch {
      return false;
    }
  }

  public openPauseMenu() {
    if (!this.hasStarted || this.activeModal === 'summary') return;
    soundFX.playClick();
    this.clearInputs();
    if (this.coopClient.getRole() !== 'guest') {
      this.saveProgressSync();
    }
    this.activeModal = 'paused';
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.hudDirty = true;
    this.emitHudState();
  }

  public resetStore() {
    if (this.coopClient.isActiveCoop()) {
      this.coopClient.leaveRoom();
      this.clearRemotePlayers();
      this.coopPlayersList = [];
      this.coopConnected = false;
    }
    try {
      localStorage.removeItem(this.storageKey);
    } catch {
      // ignore
    }

    // Clear active checkout items
    this.beltItems.forEach((item) => {
      this.checkoutRig.group.remove(item.mesh);
      this.disposeEphemeralObject(item.mesh);
      const idx = this.interactables.indexOf(item.hitMesh);
      if (idx !== -1) this.interactables.splice(idx, 1);
    });
    this.beltItems = [];
    this.activeCustomer = null;

    // Clear all NPC customers
    this.customers.forEach((cust) => {
      this.scene.remove(cust.parts.group);
      cust.parts.reactionTexture.dispose();
      this.disposeEphemeralObject(cust.parts.group);
    });
    this.customers = [];

    // Reset shelves back to starter 3 Tier-1 units
    SHELF_BAYS.forEach((cfg) => {
      if (cfg.starterTier !== null) {
        this.installShelfUnit(cfg.index, cfg.starterTier);
      } else {
        this.removeShelfUnit(cfg.index);
      }
    });

    // Clear all crates
    this.crates.forEach((crate) => {
      this.scene.remove(crate.group);
      this.disposeEphemeralObject(crate.group);
      const idx = this.interactables.indexOf(crate.hitMesh);
      if (idx !== -1) this.interactables.splice(idx, 1);
    });
    this.crates = [];
    this.productInstancesDirty = true;
    this.inventoryHudDirty = true;

    // Clear held box
    this.heldBox = null;
    this.updateHeldBoxVisual();

    // Reset economy, prices, time, and player position
    this.balance = 500000;
    this.day = 1;
    this.minuteOfDay = 480;
    this.isStoreClosing = false;
    this.timeScale = 1;
    this.dayRevenue = 0;
    this.dayExpenses = 0;
    this.dayOperatingCost = 0;
    this.dayOperatingCostCharged = false;
    this.dayCustomersServed = 0;
    this.dayItemsSold = 0;
    this.dayProductSales = createEmptyProductCounts();
    this.salesHistory = [];
    this.salesHistoryDirty = true;
    this.daySummary = null;
    this.storeRating = 4.2;
    this.customerSpawnTimer = 4;
    this.hasSavedProgress = false;

    PRODUCT_LIST.forEach((def) => {
      this.prices[def.id] = def.basePrice;
      this.marketPrices[def.id] = def.basePrice;
    });
    this.rollDailyMarketAndWholesalePrices(false);
    this.pricesHudDirty = true;
    this.productSalesHudDirty = true;

    this.playerPos.set(0.4, 1.65, 3.8);
    this.yaw = 0;
    this.pitch = -0.05;
    this.targetYaw = 0;
    this.targetPitch = -0.05;
    this.camera.position.copy(this.playerPos);
    this.camera.rotation.set(this.pitch, this.yaw, 0);

    this.seedStarterStock();
    this.updateDayLighting();
    this.refreshPosScreen();
    this.refreshDoorSign();
    this.saveProgress();

    this.activeModal = 'none';
    this.requestLock();
    soundFX.playDoorChime();
    this.showToast('Toko direset! Memulai ulang dari Hari ke-1.');
    this.hudDirty = true;
    this.emitHudState();
  }

  public startGame() {
    this.hasStarted = true;
    this.activeModal = 'none';
    soundFX.unlock();
    if (!this.isTouchMode) {
      this.requestLock();
    }
    soundFX.playClick();
    this.hudDirty = true;
    this.emitHudState();
  }

  public hostCoopGame(playerName: string): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      if (this.pendingCoopCallbacks?.onError) {
        this.pendingCoopCallbacks.onError('Koneksi room sebelumnya dibatalkan.');
      }
      this.pendingCoopCallbacks = {
        onJoined: () => {
          this.pendingCoopCallbacks = null;
          this.hasStarted = true;
          this.activeModal = 'none';
          soundFX.unlock();
          if (!this.isTouchMode) {
            this.requestLock();
          }
          soundFX.playDoorChime();
          this.hudDirty = true;
          this.emitHudState();
          resolve({ ok: true });
        },
        onError: (msg) => {
          this.pendingCoopCallbacks = null;
          resolve({ ok: false, error: msg });
        },
      };
      this.coopClient.createRoom(playerName, this.buildCoopStoreSnapshot());
    });
  }

  public joinCoopGame(roomCode: string, playerName: string): Promise<{ ok: boolean; error?: string }> {
    const cleanCode = roomCode.trim().toUpperCase();
    if (cleanCode.length < 4) {
      return Promise.resolve({ ok: false, error: 'Masukkan kode room yang valid (contoh: AB12C).' });
    }
    return new Promise((resolve) => {
      if (this.pendingCoopCallbacks?.onError) {
        this.pendingCoopCallbacks.onError('Koneksi room sebelumnya dibatalkan.');
      }
      this.pendingCoopCallbacks = {
        onJoined: () => {
          this.pendingCoopCallbacks = null;
          this.hasStarted = true;
          this.activeModal = 'none';
          soundFX.unlock();
          if (!this.isTouchMode) {
            this.requestLock();
          }
          soundFX.playDoorChime();
          this.hudDirty = true;
          this.emitHudState();
          resolve({ ok: true });
        },
        onError: (msg) => {
          this.pendingCoopCallbacks = null;
          resolve({ ok: false, error: msg });
        },
      };
      this.coopClient.joinRoom(cleanCode, playerName);
    });
  }

  public leaveCoopToSolo() {
    if (!this.coopClient.isActiveCoop()) return;
    const wasGuest = this.coopClient.getRole() === 'guest';
    this.coopClient.leaveRoom();
    this.clearRemotePlayers();
    this.coopPlayersList = [];
    this.coopConnected = false;

    if (wasGuest) {
      // Restore local solo store progress cleanly when a guest leaves a teammate's room
      this.beltItems.forEach((item) => {
        this.checkoutRig.group.remove(item.mesh);
        this.disposeEphemeralObject(item.mesh);
        const idx = this.interactables.indexOf(item.hitMesh);
        if (idx !== -1) this.interactables.splice(idx, 1);
      });
      this.beltItems = [];
      this.activeCustomer = null;
      this.customers.forEach((cust) => {
        this.scene.remove(cust.parts.group);
        cust.parts.reactionTexture.dispose();
        this.disposeEphemeralObject(cust.parts.group);
      });
      this.customers = [];
      this.crates.forEach((crate) => {
        this.scene.remove(crate.group);
        this.disposeEphemeralObject(crate.group);
        const idx = this.interactables.indexOf(crate.hitMesh);
        if (idx !== -1) this.interactables.splice(idx, 1);
      });
      this.crates = [];
      this.productInstancesDirty = true;
      this.inventoryHudDirty = true;
      this.heldBox = null;
      this.updateHeldBoxVisual();

      SHELF_BAYS.forEach((cfg) => {
        if (cfg.starterTier !== null) {
          this.installShelfUnit(cfg.index, cfg.starterTier);
        } else {
          this.removeShelfUnit(cfg.index);
        }
      });

      if (!this.loadProgress()) {
        this.balance = 500000;
        this.day = 1;
        this.minuteOfDay = 480;
        this.isStoreClosing = false;
        this.timeScale = 1;
        this.dayRevenue = 0;
        this.dayExpenses = 0;
        this.dayOperatingCost = 0;
        this.dayOperatingCostCharged = false;
        this.dayCustomersServed = 0;
        this.dayItemsSold = 0;
        this.dayProductSales = createEmptyProductCounts();
        this.salesHistory = [];
        this.salesHistoryDirty = true;
        this.daySummary = null;
        this.storeRating = 4.2;
        this.seedStarterStock();
        this.rollDailyMarketAndWholesalePrices(false);
        this.pricesHudDirty = true;
        this.productSalesHudDirty = true;
      }
      this.updateDayLighting();
      this.refreshDoorSign();
      this.refreshPosScreen();
    } else {
      this.saveProgress();
    }

    this.hasStarted = false;
    this.activeModal = 'none';
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.showToast('Keluar dari room Co-op.');
    this.hudDirty = true;
    this.emitHudState();
  }

  public setTouchMove(x: number, z: number) {
    this.touchMoveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMoveZ = THREE.MathUtils.clamp(z, -1, 1);
  }

  public triggerPrimaryAction() {
    if (!this.hasStarted || this.activeModal !== 'none') return;
    soundFX.unlock();
    this.handlePrimaryAction();
  }

  public triggerSecondaryAction() {
    if (!this.hasStarted || this.activeModal !== 'none') return;
    soundFX.unlock();
    this.handleInteractSecondary();
  }

  public triggerDropBox() {
    if (!this.hasStarted || this.activeModal !== 'none') return;
    soundFX.unlock();
    this.dropHeldBox();
  }

  public triggerTakeFromShelf() {
    if (!this.hasStarted || this.activeModal !== 'none') return;
    soundFX.unlock();
    this.handleTakeFromShelf();
  }

  public requestLock() {
    if (this.isTouchMode || !this.pointerLockSupported) return;
    try {
      const promise = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          this.pointerLockSupported = false;
        });
      }
    } catch {
      this.pointerLockSupported = false;
    }
  }

  public closeModal(relock = true) {
    this.activeModal = 'none';
    this.editingPriceProduct = null;
    if (relock && this.hasStarted && !this.isTouchMode) {
      this.requestLock();
    }
    this.hudDirty = true;
    this.emitHudState();
  }

  public orderBox(productId: ProductId): boolean {
    const cost = this.wholesalePrices[productId] ?? PRODUCTS[productId].wholesaleBoxPrice;
    if (this.balance < cost) {
      soundFX.playError();
      this.showToast('Saldo tidak cukup untuk memesan stok ini!');
      return false;
    }
    if (this.coopClient.isActiveCoop()) {
      const pos = this.findNextWarehouseCratePos();
      this.coopClient.sendAction({
        kind: 'order_box',
        productId,
        x: pos.x,
        y: pos.y,
        z: pos.z,
        rotY: pos.rotY,
      });
      return true;
    }
    this.balance -= cost;
    this.dayExpenses += cost;
    this.spawnCrate(productId);
    soundFX.playPop();
    this.saveProgress();
    this.showToast(`Kotak ${PRODUCTS[productId].shortName} tiba di Area Gudang!`);
    this.hudDirty = true;
    this.emitHudState();
    return true;
  }

  public buyShelf(tier: ShelfTier, category: ShelfCategory = 'general'): boolean {
    const emptyBay = SHELF_BAYS.find(
      (cfg) =>
        cfg.category === category &&
        !this.installedShelves.some((s) => s.bayIndex === cfg.index)
    );
    if (!emptyBay) {
      soundFX.playError();
      this.showToast(
        category === 'fruit'
          ? 'Semua lokasi rak buah di toko sudah terisi!'
          : category === 'fridge'
            ? 'Semua lokasi kulkas di toko sudah terisi!'
            : 'Semua lokasi rak umum di toko sudah terisi!'
      );
      return false;
    }

    const def = getShelfCatalog(category)[tier];
    if (this.balance < def.buyPrice) {
      soundFX.playError();
      this.showToast(`Saldo tidak cukup untuk membeli ${def.name}!`);
      return false;
    }

    if (this.coopClient.isActiveCoop()) {
      this.coopClient.sendAction({ kind: 'buy_shelf', tier, category });
      return true;
    }

    this.balance -= def.buyPrice;
    this.dayExpenses += def.buyPrice;
    const installed = this.installShelfUnit(emptyBay.index, tier);

    // Relocate any floor crates that happen to sit where the new shelf spawns
    const cBox = installed.collider;
    this.crates.forEach((crate) => {
      const cx = crate.group.position.x;
      const cz = crate.group.position.z;
      if (
        cx + 0.36 > cBox.minX &&
        cx - 0.36 < cBox.maxX &&
        cz + 0.36 > cBox.minZ &&
        cz - 0.36 < cBox.maxZ
      ) {
        const safe = this.findSafeCrateDropPositionFor(cx, cz);
        crate.group.position.set(safe.x, 0, safe.z);
        crate.group.updateMatrixWorld(true);
      }
    });

    soundFX.playCashRegister();
    this.saveProgress();
    this.showToast(`${def.name} (${def.badge}) dipasang di ${emptyBay.label}!`);
    this.hudDirty = true;
    this.emitHudState();
    return true;
  }

  public upgradeShelf(bayIndex: number, targetTier: ShelfTier): boolean {
    const existing = this.installedShelves.find((s) => s.bayIndex === bayIndex);
    const cfg = SHELF_BAYS[bayIndex];
    if (!existing || !cfg || targetTier <= existing.tier) return false;

    const cost = getShelfUpgradePrice(existing.tier, targetTier, cfg.category);
    if (this.balance < cost) {
      soundFX.playError();
      this.showToast('Saldo tidak cukup untuk upgrade rak ini!');
      return false;
    }

    if (this.coopClient.isActiveCoop()) {
      this.coopClient.sendAction({ kind: 'upgrade_shelf', bayIndex, targetTier });
      return true;
    }

    const savedSlots = existing.slots.map((s) => ({
      slotIndex: s.slotIndex,
      productId: s.productId,
      count: s.count,
    }));

    const customerSlotSnapshot = this.customers.map((cust) => ({
      cust,
      targetIdx:
        cust.targetShelfSlot?.shelfIndex === bayIndex ? cust.targetShelfSlot.slotIndex : null,
      visitedIdxList: Array.from(cust.visitedSlots)
        .filter((s) => s.shelfIndex === bayIndex)
        .map((s) => s.slotIndex),
    }));

    this.balance -= cost;
    this.dayExpenses += cost;
    const upgraded = this.installShelfUnit(bayIndex, targetTier);

    savedSlots.forEach((saved) => {
      if (saved.productId && saved.count > 0) {
        const nextSlot = upgraded.slots.find((s) => s.slotIndex === saved.slotIndex);
        if (nextSlot) {
          this.placeItemOnSlot(nextSlot, saved.productId, saved.count);
        }
      }
    });

    customerSlotSnapshot.forEach(({ cust, targetIdx, visitedIdxList }) => {
      if (targetIdx !== null) {
        const mapped = upgraded.slots.find((s) => s.slotIndex === targetIdx);
        if (mapped) cust.targetShelfSlot = mapped;
      }
      visitedIdxList.forEach((vIdx) => {
        const mapped = upgraded.slots.find((s) => s.slotIndex === vIdx);
        if (mapped) cust.visitedSlots.add(mapped);
      });
    });

    const def = getShelfCatalog(cfg.category)[targetTier];
    soundFX.playCashRegister();
    this.saveProgress();
    this.showToast(`${cfg.label} di-upgrade ke ${def.name} (${def.badge})!`);
    this.hudDirty = true;
    this.emitHudState();
    return true;
  }

  public setProductPrice(productId: ProductId, newPrice: number) {
    const def = PRODUCTS[productId];
    const clamped = Math.max(def.minPrice, Math.min(def.maxPrice, Math.round(newPrice / 500) * 500));
    if (this.coopClient.isActiveCoop()) {
      this.coopClient.sendAction({ kind: 'set_price', productId, newPrice: clamped });
      return;
    }
    this.prices[productId] = clamped;
    this.pricesHudDirty = true;
    this.shelfSlots.forEach((slot) => {
      if (slot.productId === productId) {
        this.refreshSlotPriceTag(slot);
      }
    });
    soundFX.playClick();
    this.saveProgress();
    this.showToast(`Harga ${def.shortName} diubah ke ${formatRupiah(clamped)}`);
    this.hudDirty = true;
    this.emitHudState();
  }

  private computeNextDayPriceRoll() {
    const wholesalePool = [-0.08, -0.05, -0.03, 0, 0, 0, 0.04, 0.07, 0.10];
    for (let i = wholesalePool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [wholesalePool[i], wholesalePool[j]] = [wholesalePool[j], wholesalePool[i]];
    }

    const retailPool = [-0.06, -0.03, 0, 0, 0, 0.04, 0.07, 0.10];
    for (let i = retailPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [retailPool[i], retailPool[j]] = [retailPool[j], retailPool[i]];
    }

    let wholesaleDiscountCount = 0;
    let wholesaleHikeCount = 0;
    let retailHikeCount = 0;
    let retailDropCount = 0;

    const nextWholesalePrices = { ...this.wholesalePrices };
    const nextMarketPrices = { ...this.marketPrices };
    const nextPrices = { ...this.prices };

    PRODUCT_LIST.forEach((def, idx) => {
      const wMod = wholesalePool[idx % wholesalePool.length] ?? 0;
      if (wMod < 0) wholesaleDiscountCount += 1;
      if (wMod > 0) wholesaleHikeCount += 1;
      const wRaw = def.wholesaleBoxPrice * (1 + wMod);
      nextWholesalePrices[def.id] = Math.max(12000, Math.round(wRaw / 1000) * 1000);

      const rMod = retailPool[idx % retailPool.length] ?? 0;
      if (rMod > 0) retailHikeCount += 1;
      if (rMod < 0) retailDropCount += 1;
      const prevMarket = this.marketPrices[def.id] || def.basePrice;
      const playerDelta = this.prices[def.id] - prevMarket;
      const nextMarket = Math.max(
        def.minPrice,
        Math.min(def.maxPrice, Math.round((def.basePrice * (1 + rMod)) / 500) * 500)
      );
      nextMarketPrices[def.id] = nextMarket;
      if (rMod > 0 && playerDelta === 0) {
        nextPrices[def.id] = nextMarket;
      } else {
        nextPrices[def.id] = Math.max(def.minPrice, Math.min(def.maxPrice, this.prices[def.id]));
      }
    });

    return {
      nextWholesalePrices,
      nextMarketPrices,
      nextPrices,
      wholesaleDiscountCount,
      wholesaleHikeCount,
      retailHikeCount,
      retailDropCount,
    };
  }

  private rollDailyMarketAndWholesalePrices(announceToast = false) {
    const rolled = this.computeNextDayPriceRoll();
    this.wholesalePrices = rolled.nextWholesalePrices;
    this.marketPrices = rolled.nextMarketPrices;
    this.prices = rolled.nextPrices;
    this.pricesHudDirty = true;

    this.shelfSlots.forEach((slot) => {
      if (slot.productId) {
        this.refreshSlotPriceTag(slot);
      }
    });

    if (announceToast) {
      this.showToast(
        `Hari ke-${this.day}! Rekomendasi jual: ${rolled.retailHikeCount} naik, ${rolled.retailDropCount} turun · Grosir: ${rolled.wholesaleDiscountCount} diskon, ${rolled.wholesaleHikeCount} naik.`
      );
    }
  }

  public nextDay() {
    if (this.coopClient.isActiveCoop()) {
      const rolled = this.computeNextDayPriceRoll();
      this.coopClient.sendAction({
        kind: 'next_day',
        nextMarketPrices: rolled.nextMarketPrices,
        nextWholesalePrices: rolled.nextWholesalePrices,
        nextPrices: rolled.nextPrices,
      });
      return;
    }
    this.day += 1;
    this.minuteOfDay = 480; // 08:00
    this.isStoreClosing = false;
    this.timeScale = 1;
    this.dayRevenue = 0;
    this.dayExpenses = 0;
    this.dayOperatingCost = 0;
    this.dayOperatingCostCharged = false;
    this.dayCustomersServed = 0;
    this.dayItemsSold = 0;
    this.dayProductSales = createEmptyProductCounts();
    this.productSalesHudDirty = true;
    this.daySummary = null;
    this.customerSpawnTimer = 3;
    this.activeModal = 'none';
    this.rollDailyMarketAndWholesalePrices(true);
    this.updateDayLighting();
    this.refreshDoorSign();
    this.saveProgress();
    this.requestLock();
    soundFX.playDoorChime();
    this.hudDirty = true;
    this.emitHudState();
  }

  private refreshDoorSign() {
    if (!this.doorSignCanvas || !this.doorSignTexture) return;
    drawOpenClosedSignCanvas(this.doorSignCanvas, !this.isStoreClosing);
    this.doorSignTexture.needsUpdate = true;
  }

  public toggleDoorSign() {
    if (this.minuteOfDay >= this.closeMinute) {
      soundFX.playError();
      this.showToast('Sudah lewat jam tutup (20:00). Layani pelanggan tersisa untuk tutup buku.');
      return;
    }

    if (this.coopClient.isActiveCoop()) {
      this.coopClient.sendAction({ kind: 'toggle_door' });
      return;
    }

    this.isStoreClosing = !this.isStoreClosing;
    this.refreshDoorSign();
    soundFX.playDoorChime();
    this.saveProgress();

    if (this.isStoreClosing) {
      if (this.customers.length === 0 && !this.activeCustomer) {
        this.showToast('Papan diubah ke TUTUP — tekan [T] atau klik Tutup Buku untuk akhiri hari.');
      } else {
        this.showToast('Papan diubah ke TUTUP — tidak ada pelanggan baru yang masuk.');
      }
    } else {
      this.showToast('Papan diubah ke BUKA — toko kembali menerima pelanggan!');
    }

    this.hudDirty = true;
    this.emitHudState();
  }

  public toggleTimeScale() {
    if (!this.hasStarted || this.activeModal === 'summary') return;
    if (this.coopClient.isActiveCoop()) {
      this.coopClient.sendAction({ kind: 'toggle_timescale' });
      return;
    }
    this.timeScale = this.timeScale === 1 ? 3 : 1;
    soundFX.playClick();
    this.showToast(
      this.timeScale === 3
        ? 'Kecepatan waktu 3x aktif — hari berjalan lebih cepat!'
        : 'Kecepatan waktu kembali normal (1x).'
    );
    this.hudDirty = true;
    this.emitHudState();
  }

  public closeDayEarly() {
    if (!this.hasStarted || this.activeModal === 'summary') return;
    if (this.customers.length > 0 || this.activeCustomer) {
      soundFX.playError();
      this.showToast('Layani atau tunggu pelanggan yang masih di toko keluar dahulu!');
      return;
    }
    if (this.coopClient.isActiveCoop()) {
      this.coopClient.sendAction({ kind: 'close_day' });
      return;
    }
    this.isStoreClosing = true;
    this.refreshDoorSign();
    soundFX.playClick();
    this.triggerEndOfDaySummary();
  }

  public completeCheckoutPayment(method: 'cash' | 'card') {
    if (!this.activeCustomer || this.activeCustomer.phase !== 'paying') return;
    if (!this.beltItems.every((i) => i.scanned)) {
      soundFX.playError();
      this.showToast('Pindai semua barang terlebih dahulu!');
      return;
    }
    if (method !== this.activeCustomer.paymentMethod) {
      soundFX.playError();
      const expected = this.activeCustomer.paymentMethod === 'cash' ? 'Laci Tunai' : 'Mesin EDC Kartu';
      this.showToast(`Pelanggan membayar pakai ${this.activeCustomer.paymentMethod === 'cash' ? 'Tunai' : 'Kartu'} — klik ${expected}!`);
      return;
    }

    if (method === 'cash') {
      // Open Cash Register Drawer UI for interactive change counting
      soundFX.playDrawerOpen();
      this.clearInputs();
      this.activeModal = 'cash_register';
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
      this.hudDirty = true;
      this.emitHudState();
      return;
    }

    // Open interactive EDC / ATM terminal UI so the player enters the total price manually
    soundFX.playClick();
    this.clearInputs();
    this.activeModal = 'card_terminal';
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.hudDirty = true;
    this.emitHudState();
  }

  public confirmCashRegisterCheckout() {
    if (!this.activeCustomer || this.activeCustomer.phase !== 'paying') return;
    this.activeModal = 'none';
    if (this.coopClient.isActiveCoop()) {
      this.coopClient.sendAction({ kind: 'complete_checkout', method: 'cash' });
      if (this.hasStarted) this.requestLock();
      this.hudDirty = true;
      this.emitHudState();
      return;
    }
    this.finalizeActiveCheckout('cash');
    if (this.hasStarted) {
      this.requestLock();
    }
  }

  public confirmCardTerminalCheckout() {
    if (!this.activeCustomer || this.activeCustomer.phase !== 'paying') return;
    this.activeModal = 'none';
    if (this.coopClient.isActiveCoop()) {
      this.coopClient.sendAction({ kind: 'complete_checkout', method: 'card' });
      if (this.hasStarted) this.requestLock();
      this.hudDirty = true;
      this.emitHudState();
      return;
    }
    this.finalizeActiveCheckout('card');
    if (this.hasStarted) {
      this.requestLock();
    }
  }

  private finalizeActiveCheckout(method: 'cash' | 'card') {
    if (!this.activeCustomer) return;

    const total = this.beltItems.reduce((acc, item) => acc + item.price, 0);
    this.balance += total;
    this.dayRevenue += total;
    this.dayCustomersServed += 1;
    this.dayItemsSold += this.beltItems.length;
    this.beltItems.forEach((item) => {
      this.dayProductSales[item.productId] = (this.dayProductSales[item.productId] ?? 0) + 1;
    });
    this.productSalesHudDirty = true;

    if (method === 'card') {
      soundFX.playCardApproved();
    } else {
      soundFX.playCashRegister();
    }
    this.cashDrawerBounce = 1;
    this.showToast(`Transaksi selesai! +${formatRupiah(total)}`);

    // Clear belt items
    this.beltItems.forEach((item) => {
      this.checkoutRig.group.remove(item.mesh);
      this.disposeEphemeralObject(item.mesh);
      const idx = this.interactables.indexOf(item.hitMesh);
      if (idx !== -1) this.interactables.splice(idx, 1);
    });
    this.beltItems = [];

    // Release customer to leave with happy reaction
    const leavingCust = this.activeCustomer;
    this.showCustomerReaction(leavingCust, 'Terima kasih!', 'good', 0.04);
    leavingCust.phase = 'leaving';
    leavingCust.parts.statusMesh.visible = false;
    leavingCust.parts.patienceGroup.visible = false;
    leavingCust.waypoints = [
      new THREE.Vector3(1.8, 0, 2.2),
      this.doorInsidePos.clone(),
      this.doorOutsidePos.clone(),
    ];
    this.activeCustomer = null;

    // Advance queue
    this.advanceCustomerQueue();
    this.refreshPosScreen();
    this.saveProgress();
    this.hudDirty = true;
    this.emitHudState();
  }

  // ==================== CO-OP MULTIPLAYER SYNC ====================

  private buildCoopStoreSnapshot(): CoopStoreSnapshot {
    return {
      balance: this.balance,
      day: this.day,
      minuteOfDay: this.minuteOfDay,
      isStoreClosing: this.isStoreClosing,
      storeRating: this.storeRating,
      timeScale: this.timeScale,
      dayRevenue: this.dayRevenue,
      dayExpenses: this.dayExpenses,
      dayOperatingCost: this.dayOperatingCost,
      dayOperatingCostCharged: this.dayOperatingCostCharged,
      dayCustomersServed: this.dayCustomersServed,
      dayItemsSold: this.dayItemsSold,
      dayProductSales: { ...this.dayProductSales },
      salesHistory: this.salesHistory.map((r) => ({ ...r, productSales: { ...r.productSales } })),
      prices: { ...this.prices },
      marketPrices: { ...this.marketPrices },
      wholesalePrices: { ...this.wholesalePrices },
      shelfTiers: SHELF_BAYS.map(
        (b) => this.installedShelves.find((s) => s.bayIndex === b.index)?.tier ?? null
      ),
      shelfSlots: this.shelfSlots.map((s) => ({
        shelfIndex: s.shelfIndex,
        slotIndex: s.slotIndex,
        productId: s.productId,
        count: s.count,
      })),
      crates: this.crates.map((c) => ({
        id: c.id,
        productId: c.productId,
        count: c.count,
        maxCount: c.maxCount,
        x: c.group.position.x,
        y: c.group.position.y,
        z: c.group.position.z,
        rotY: c.group.rotation.y,
      })),
    };
  }

  private applyFullCoopStoreState(store: CoopStoreSnapshot, sim: CoopSimSnapshot) {
    this.balance = store.balance;
    this.day = store.day;
    this.minuteOfDay = store.minuteOfDay;
    this.isStoreClosing = store.isStoreClosing;
    this.storeRating = store.storeRating;
    this.timeScale = store.timeScale === 3 ? 3 : 1;
    this.dayRevenue = store.dayRevenue;
    this.dayExpenses = store.dayExpenses;
    this.dayOperatingCost = store.dayOperatingCost;
    this.dayOperatingCostCharged = store.dayOperatingCostCharged;
    this.dayCustomersServed = store.dayCustomersServed;
    this.dayItemsSold = store.dayItemsSold;
    this.dayProductSales = { ...store.dayProductSales };
    this.salesHistory = store.salesHistory.map((r) => ({
      ...r,
      productSales: { ...r.productSales },
    }));
    this.prices = { ...store.prices };
    this.marketPrices = { ...store.marketPrices };
    this.wholesalePrices = { ...store.wholesalePrices };
    this.pricesHudDirty = true;
    this.productSalesHudDirty = true;
    this.daySummary = sim.daySummary ?? null;

    // Clear existing customers & belt items before applying room sim snapshot
    this.beltItems.forEach((item) => {
      this.checkoutRig.group.remove(item.mesh);
      this.disposeEphemeralObject(item.mesh);
      const idx = this.interactables.indexOf(item.hitMesh);
      if (idx !== -1) this.interactables.splice(idx, 1);
    });
    this.beltItems = [];
    this.activeCustomer = null;

    this.customers.forEach((cust) => {
      this.scene.remove(cust.parts.group);
      cust.parts.reactionTexture.dispose();
      this.disposeEphemeralObject(cust.parts.group);
    });
    this.customers = [];

    // Rebuild shelves cleanly from server tiers & slots
    SHELF_BAYS.forEach((cfg) => {
      const tier = store.shelfTiers[cfg.index];
      if (tier === 1 || tier === 2 || tier === 3) {
        this.installShelfUnit(cfg.index, tier);
      } else {
        this.removeShelfUnit(cfg.index);
      }
    });

    store.shelfSlots.forEach((savedSlot) => {
      const slot = this.findSlot(savedSlot.shelfIndex, savedSlot.slotIndex);
      if (slot && savedSlot.productId && savedSlot.count > 0) {
        this.placeItemOnSlot(slot, savedSlot.productId, savedSlot.count);
      }
    });

    // Rebuild crates using authoritative server IDs
    this.crates.forEach((crate) => {
      this.scene.remove(crate.group);
      this.disposeEphemeralObject(crate.group);
      const idx = this.interactables.indexOf(crate.hitMesh);
      if (idx !== -1) this.interactables.splice(idx, 1);
    });
    this.crates = [];
    this.productInstancesDirty = true;
    this.inventoryHudDirty = true;

    store.crates.forEach((c) => {
      if (c.productId in PRODUCTS && c.count > 0) {
        this.spawnCrate(c.productId, {
          id: c.id,
          count: c.count,
          x: c.x,
          y: c.y,
          z: c.z,
          rotY: c.rotY,
        });
      }
    });

    this.heldBox = null;
    this.updateHeldBoxVisual();
    this.updateDayLighting();
    this.refreshDoorSign();
    this.applyCoopSimSnapshot(sim);
    this.refreshPosScreen();
    this.hudDirty = true;
    this.emitHudState();
  }

  private handleCoopJoined(payload: RoomJoinedPayload) {
    this.coopConnected = true;
    this.coopPlayersList = payload.players;
    this.applyFullCoopStoreState(payload.store, payload.sim);
    this.syncRemotePlayersList(payload.players);
    this.showToast(
      payload.isHost
        ? `Room Co-op ${payload.roomCode} dibuat! Bagikan kode ke temanmu.`
        : `Bergabung ke Room Co-op ${payload.roomCode}!`
    );
    this.pendingCoopCallbacks?.onJoined?.();
    this.hudDirty = true;
    this.emitHudState();
  }

  private handleCoopRoomError(message: string) {
    soundFX.playError();
    if (this.pendingCoopCallbacks?.onError) {
      this.pendingCoopCallbacks.onError(message);
    } else {
      this.showToast(message);
    }
  }

  private handleCoopPlayerJoined(player: CoopPlayerInfo, players: CoopPlayerInfo[]) {
    this.coopPlayersList = players;
    this.syncRemotePlayersList(players);
    soundFX.playDoorChime();
    this.showToast(`${player.name} bergabung ke toko!`);
    this.hudDirty = true;
    this.emitHudState();
  }

  private handleCoopPlayerLeft(payload: {
    playerId: string;
    playerName: string;
    hostId: string;
    promotedHostId: string | null;
    players: CoopPlayerInfo[];
  }) {
    this.coopPlayersList = payload.players;
    this.syncRemotePlayersList(payload.players);
    if (payload.promotedHostId === this.coopClient.getPlayerId()) {
      this.showToast(`${payload.playerName} keluar. Kamu sekarang menjadi Host toko!`);
    } else {
      this.showToast(`${payload.playerName} keluar dari room.`);
    }
    this.hudDirty = true;
    this.emitHudState();
  }

  private handleCoopPlayerMoved(payload: {
    playerId: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    heldBox: HeldBoxState | null;
  }) {
    const remote = this.remotePlayers.get(payload.playerId);
    if (!remote) return;
    remote.targetPos.set(payload.x, 0, payload.z);
    remote.targetYaw = payload.yaw + Math.PI;
    this.updateRemotePlayerHeldBoxVisual(remote, payload.heldBox);
  }

  private syncRemotePlayersList(players: CoopPlayerInfo[]) {
    const myId = this.coopClient.getPlayerId();
    const activeIds = new Set<string>();

    players.forEach((p) => {
      if (p.id === myId) return;
      activeIds.add(p.id);
      let existing = this.remotePlayers.get(p.id);
      if (!existing) {
        const parts = this.modelFactory.createRemotePlayerModel(p.name, p.color);
        parts.group.position.set(p.x, 0, p.z);
        parts.group.rotation.y = p.yaw + Math.PI;
        this.scene.add(parts.group);
        existing = {
          id: p.id,
          name: p.name,
          color: p.color,
          isHost: p.isHost,
          parts,
          targetPos: new THREE.Vector3(p.x, 0, p.z),
          targetYaw: p.yaw + Math.PI,
          walkCycle: 0,
          heldBox: null,
        };
        this.remotePlayers.set(p.id, existing);
      } else {
        existing.isHost = p.isHost;
      }
      this.updateRemotePlayerHeldBoxVisual(existing, p.heldBox);
    });

    Array.from(this.remotePlayers.keys()).forEach((id) => {
      if (!activeIds.has(id)) {
        const rem = this.remotePlayers.get(id)!;
        this.scene.remove(rem.parts.group);
        rem.parts.nametagTexture.dispose();
        this.disposeEphemeralObject(rem.parts.group);
        this.remotePlayers.delete(id);
      }
    });
  }

  private clearRemotePlayers() {
    this.remotePlayers.forEach((rem) => {
      this.scene.remove(rem.parts.group);
      rem.parts.nametagTexture.dispose();
      this.disposeEphemeralObject(rem.parts.group);
    });
    this.remotePlayers.clear();
  }

  private updateRemotePlayerHeldBoxVisual(
    remote: RemotePlayerEntity,
    heldBox: HeldBoxState | null
  ) {
    const prevKey = remote.heldBox ? `${remote.heldBox.productId}:${remote.heldBox.count}` : 'none';
    const nextKey = heldBox ? `${heldBox.productId}:${heldBox.count}` : 'none';
    if (prevKey === nextKey) return;

    remote.heldBox = heldBox ? { ...heldBox } : null;
    while (remote.parts.heldBoxGroup.children.length > 0) {
      const child = remote.parts.heldBoxGroup.children[0];
      remote.parts.heldBoxGroup.remove(child);
      this.disposeEphemeralObject(child);
    }

    if (heldBox) {
      const boxMesh = this.modelFactory.createCrateMesh(heldBox.productId, heldBox.count);
      boxMesh.scale.setScalar(0.62);
      boxMesh.children.forEach((c) => {
        if (c instanceof THREE.Mesh && c.material instanceof THREE.MeshBasicMaterial && c.material.transparent) {
          c.visible = false;
        }
      });
      remote.parts.heldBoxGroup.add(boxMesh);
      remote.parts.leftArm.rotation.x = -0.7;
      remote.parts.rightArm.rotation.x = -0.7;
    } else {
      remote.parts.leftArm.rotation.x = 0;
      remote.parts.rightArm.rotation.x = 0;
    }
  }

  private updateRemotePlayers(delta: number) {
    this.remotePlayers.forEach((rem) => {
      const pos = rem.parts.group.position;
      const dx = rem.targetPos.x - pos.x;
      const dz = rem.targetPos.z - pos.z;
      const dist = Math.hypot(dx, dz);

      pos.x = THREE.MathUtils.damp(pos.x, rem.targetPos.x, 12, delta);
      pos.z = THREE.MathUtils.damp(pos.z, rem.targetPos.z, 12, delta);

      // Shortest-angle yaw damping
      let yawDiff = ((rem.targetYaw - rem.parts.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      rem.parts.group.rotation.y += yawDiff * Math.min(1, delta * 14);

      if (dist > 0.03) {
        rem.walkCycle += delta * 9;
        const swing = Math.sin(rem.walkCycle) * 0.52;
        rem.parts.leftLeg.rotation.x = swing;
        rem.parts.rightLeg.rotation.x = -swing;
        if (!rem.heldBox) {
          rem.parts.leftArm.rotation.x = -swing * 0.45;
          rem.parts.rightArm.rotation.x = swing * 0.45;
        }
      } else {
        rem.parts.leftLeg.rotation.x = THREE.MathUtils.damp(rem.parts.leftLeg.rotation.x, 0, 10, delta);
        rem.parts.rightLeg.rotation.x = THREE.MathUtils.damp(rem.parts.rightLeg.rotation.x, 0, 10, delta);
        if (!rem.heldBox) {
          rem.parts.leftArm.rotation.x = THREE.MathUtils.damp(rem.parts.leftArm.rotation.x, 0, 10, delta);
          rem.parts.rightArm.rotation.x = THREE.MathUtils.damp(rem.parts.rightArm.rotation.x, 0, 10, delta);
        }
      }
    });
  }

  private handleCoopStoreEvent(payload: StoreEventPayload) {
    const myId = this.coopClient.getPlayerId();
    const isSelf = payload.actorId === myId;
    const action = payload.action;

    this.balance = payload.balance;
    this.dayExpenses = payload.dayExpenses;
    this.dayRevenue = payload.dayRevenue;
    this.dayCustomersServed = payload.dayCustomersServed;
    this.dayItemsSold = payload.dayItemsSold;
    this.dayProductSales = { ...payload.dayProductSales };
    this.productSalesHudDirty = true;

    if (Array.isArray(payload.players)) {
      this.coopPlayersList = payload.players;
      this.syncRemotePlayersList(payload.players);
    }

    switch (action?.kind) {
      case 'order_box': {
        const c = action.crate;
        if (c && c.productId in PRODUCTS) {
          this.spawnCrate(c.productId, {
            id: c.id,
            count: c.count,
            x: c.x,
            y: c.y,
            z: c.z,
            rotY: c.rotY,
          });
          soundFX.playPop();
          this.showToast(
            isSelf
              ? `Kotak ${PRODUCTS[c.productId as ProductId].shortName} tiba di Area Gudang!`
              : `${payload.actorName} memesan ${PRODUCTS[c.productId as ProductId].shortName}!`
          );
        }
        break;
      }

      case 'pickup_crate': {
        const crateIdx = this.crates.findIndex((c) => c.id === action.crateId);
        if (crateIdx !== -1) {
          const crate = this.crates[crateIdx];
          this.scene.remove(crate.group);
          this.disposeEphemeralObject(crate.group);
          const intIdx = this.interactables.indexOf(crate.hitMesh);
          if (intIdx !== -1) this.interactables.splice(intIdx, 1);
          this.crates.splice(crateIdx, 1);
          this.productInstancesDirty = true;
          this.inventoryHudDirty = true;
        }
        if (isSelf && action.crate) {
          this.heldBox = {
            productId: action.crate.productId,
            count: action.crate.count,
            maxCount: action.crate.maxCount,
          };
          this.updateHeldBoxVisual();
          soundFX.playPickup();
          this.showToast(
            `Membawa kotak ${PRODUCTS[this.heldBox.productId].shortName} (${this.heldBox.count} pcs)`
          );
        }
        break;
      }

      case 'drop_crate': {
        const c = action.crate;
        if (c && c.productId in PRODUCTS) {
          this.spawnCrate(c.productId, {
            id: c.id,
            count: c.count,
            x: c.x,
            y: c.y,
            z: c.z,
            rotY: c.rotY,
          });
          const added = this.crates[this.crates.length - 1];
          if (added) this.refreshCrateVisual(added);
        }
        if (isSelf) {
          this.heldBox = null;
          this.updateHeldBoxVisual();
          soundFX.playPickup();
        }
        break;
      }

      case 'place_on_shelf': {
        const slot = this.findSlot(action.shelfIndex, action.slotIndex);
        if (slot && action.productId) {
          if (slot.productId && slot.productId !== action.productId) {
            while (slot.count > 0) this.removeOneItemFromSlot(slot);
          }
          const targetCount = Math.min(slot.maxCount, Number(action.slotCount) || slot.count + 1);
          if (slot.count < targetCount) {
            this.placeItemOnSlot(slot, action.productId, targetCount - slot.count);
          }
        }
        if (isSelf) {
          soundFX.playPop();
          this.heldBox = action.remainingHeld ? { ...action.remainingHeld } : null;
          if (!this.heldBox) {
            this.showToast('Semua barang dari kotak telah dipajang!');
          }
          this.updateHeldBoxVisual();
        }
        break;
      }

      case 'take_from_shelf': {
        const slot = this.findSlot(action.shelfIndex, action.slotIndex);
        if (slot) {
          const targetCount = Math.max(0, Number(action.slotCount) || 0);
          while (slot.count > targetCount) {
            this.removeOneItemFromSlot(slot);
          }
        }
        if (isSelf) {
          this.heldBox = action.nextHeld ? { ...action.nextHeld } : null;
          this.updateHeldBoxVisual();
          soundFX.playPickup();
          const def = PRODUCTS[action.productId as ProductId];
          if (def && this.heldBox) {
            this.showToast(`Mengambil ${def.shortName} ke kotak (${this.heldBox.count}/${this.heldBox.maxCount})`);
          }
        }
        break;
      }

      case 'set_price': {
        const pid = action.productId as ProductId;
        if (pid in PRODUCTS) {
          this.prices[pid] = action.newPrice;
          this.pricesHudDirty = true;
          this.shelfSlots.forEach((slot) => {
            if (slot.productId === pid) this.refreshSlotPriceTag(slot);
          });
          soundFX.playClick();
          this.showToast(
            isSelf
              ? `Harga ${PRODUCTS[pid].shortName} diubah ke ${formatRupiah(action.newPrice)}`
              : `${payload.actorName} ubah harga ${PRODUCTS[pid].shortName} → ${formatRupiah(action.newPrice)}`
          );
        }
        break;
      }

      case 'buy_shelf': {
        const cfg = SHELF_BAYS[action.bayIndex];
        if (cfg) {
          const installed = this.installShelfUnit(action.bayIndex, action.tier);
          const cBox = installed.collider;
          this.crates.forEach((crate) => {
            const cx = crate.group.position.x;
            const cz = crate.group.position.z;
            if (
              cx + 0.36 > cBox.minX &&
              cx - 0.36 < cBox.maxX &&
              cz + 0.36 > cBox.minZ &&
              cz - 0.36 < cBox.maxZ
            ) {
              const safe = this.findSafeCrateDropPositionFor(cx, cz);
              crate.group.position.set(safe.x, 0, safe.z);
            }
          });
          const def = getShelfCatalog(cfg.category)[action.tier as ShelfTier];
          soundFX.playCashRegister();
          this.showToast(
            isSelf
              ? `${def.name} (${def.badge}) dipasang di ${cfg.label}!`
              : `${payload.actorName} memasang ${def.name} di ${cfg.label}!`
          );
        }
        break;
      }

      case 'upgrade_shelf': {
        const bayIndex = Number(action.bayIndex);
        const targetTier = Number(action.targetTier) as ShelfTier;
        const existing = this.installedShelves.find((s) => s.bayIndex === bayIndex);
        const cfg = SHELF_BAYS[bayIndex];
        if (existing && cfg) {
          const savedSlots = existing.slots.map((s) => ({
            slotIndex: s.slotIndex,
            productId: s.productId,
            count: s.count,
          }));
          const customerSlotSnapshot = this.customers.map((cust) => ({
            cust,
            targetIdx:
              cust.targetShelfSlot?.shelfIndex === bayIndex ? cust.targetShelfSlot.slotIndex : null,
            visitedIdxList: Array.from(cust.visitedSlots)
              .filter((s) => s.shelfIndex === bayIndex)
              .map((s) => s.slotIndex),
          }));

          const upgraded = this.installShelfUnit(bayIndex, targetTier);
          savedSlots.forEach((saved) => {
            if (saved.productId && saved.count > 0) {
              const nextSlot = upgraded.slots.find((s) => s.slotIndex === saved.slotIndex);
              if (nextSlot) this.placeItemOnSlot(nextSlot, saved.productId, saved.count);
            }
          });
          customerSlotSnapshot.forEach(({ cust, targetIdx, visitedIdxList }) => {
            if (targetIdx !== null) {
              const mapped = upgraded.slots.find((s) => s.slotIndex === targetIdx);
              if (mapped) cust.targetShelfSlot = mapped;
            }
            visitedIdxList.forEach((vIdx) => {
              const mapped = upgraded.slots.find((s) => s.slotIndex === vIdx);
              if (mapped) cust.visitedSlots.add(mapped);
            });
          });
          const def = getShelfCatalog(cfg.category)[targetTier];
          soundFX.playCashRegister();
          this.showToast(
            isSelf
              ? `${cfg.label} di-upgrade ke ${def.name} (${def.badge})!`
              : `${payload.actorName} upgrade ${cfg.label} ke ${def.name}!`
          );
        }
        break;
      }

      case 'scan_item': {
        const item = this.beltItems[action.itemIndex];
        if (item && !item.scanned) {
          item.scanned = true;
          item.targetPos.set(action.targetX, action.targetY, action.targetZ);
          soundFX.playBeep();
          this.refreshPosScreen();
          if (this.beltItems.every((i) => i.scanned) && this.activeCustomer) {
            this.activeCustomer.phase = 'paying';
            const methodText =
              this.activeCustomer.paymentMethod === 'cash'
                ? 'Tunai — Klik Laci Kasir!'
                : 'Kartu — Klik Mesin EDC!';
            this.showToast(`Semua barang dipindai! Pelanggan bayar ${methodText}`);
          }
        }
        break;
      }

      case 'complete_checkout': {
        if (action.method === 'card') {
          soundFX.playCardApproved();
        } else {
          soundFX.playCashRegister();
        }
        this.cashDrawerBounce = 1;
        this.showToast(
          isSelf
            ? `Transaksi selesai! +${formatRupiah(action.total)}`
            : `${payload.actorName} selesaikan kasir +${formatRupiah(action.total)}`
        );

        this.beltItems.forEach((item) => {
          this.checkoutRig.group.remove(item.mesh);
          this.disposeEphemeralObject(item.mesh);
          const idx = this.interactables.indexOf(item.hitMesh);
          if (idx !== -1) this.interactables.splice(idx, 1);
        });
        this.beltItems = [];

        if (this.activeModal === 'cash_register' || this.activeModal === 'card_terminal') {
          this.activeModal = 'none';
        }

        if (this.activeCustomer) {
          const leavingCust = this.activeCustomer;
          this.showCustomerReaction(leavingCust, 'Terima kasih!', 'good', 0.04);
          leavingCust.phase = 'leaving';
          leavingCust.parts.statusMesh.visible = false;
          leavingCust.parts.patienceGroup.visible = false;
          leavingCust.waypoints = [
            new THREE.Vector3(1.8, 0, 2.2),
            this.doorInsidePos.clone(),
            this.doorOutsidePos.clone(),
          ];
          this.activeCustomer = null;
          if (this.coopClient.getRole() !== 'guest') {
            this.advanceCustomerQueue();
          }
        }
        this.refreshPosScreen();
        break;
      }

      case 'toggle_door': {
        this.isStoreClosing = Boolean(action.isStoreClosing);
        this.refreshDoorSign();
        soundFX.playDoorChime();
        this.showToast(
          this.isStoreClosing
            ? `${isSelf ? 'Papan' : `${payload.actorName} ubah papan`} ke TUTUP`
            : `${isSelf ? 'Papan' : `${payload.actorName} ubah papan`} ke BUKA`
        );
        break;
      }

      case 'toggle_fridge_door': {
        const bayIndex = Number(action.bayIndex);
        const isOpen = Boolean(action.isOpen);
        const shelf = this.installedShelves.find((s) => s.bayIndex === bayIndex);
        if (shelf && shelf.category === 'fridge') {
          shelf.doorOpen = isOpen;
          this.syncFridgeSlotVisibility(shelf);
          soundFX.playFridgeDoor(isOpen);
          this.raycastCooldown = 0;
        }
        break;
      }

      case 'toggle_timescale': {
        this.timeScale = action.timeScale === 3 ? 3 : 1;
        soundFX.playClick();
        this.showToast(
          this.timeScale === 3
            ? 'Kecepatan waktu 3x aktif!'
            : 'Kecepatan waktu kembali normal (1x).'
        );
        break;
      }

      case 'close_day': {
        this.isStoreClosing = true;
        this.refreshDoorSign();
        this.clearInputs();
        this.dayOperatingCost = action.operatingCost ?? this.dayOperatingCost;
        this.dayOperatingCostCharged = true;
        if (Array.isArray(action.salesHistory)) {
          this.salesHistory = action.salesHistory.map((r: DailySalesRecord) => ({
            ...r,
            productSales: { ...r.productSales },
          }));
        }
        this.daySummary = action.daySummary ?? null;
        this.activeModal = 'summary';
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        soundFX.playClick();
        break;
      }

      case 'next_day': {
        this.day = Number(action.day) || this.day + 1;
        this.minuteOfDay = 480;
        this.isStoreClosing = false;
        this.timeScale = 1;
        this.dayRevenue = 0;
        this.dayExpenses = 0;
        this.dayOperatingCost = 0;
        this.dayOperatingCostCharged = false;
        this.dayCustomersServed = 0;
        this.dayItemsSold = 0;
        this.dayProductSales = createEmptyProductCounts();
        this.daySummary = null;
        this.customerSpawnTimer = 3;
        this.activeModal = 'none';
        if (action.marketPrices) this.marketPrices = { ...action.marketPrices };
        if (action.wholesalePrices) this.wholesalePrices = { ...action.wholesalePrices };
        if (action.prices) this.prices = { ...action.prices };
        this.pricesHudDirty = true;
        this.shelfSlots.forEach((slot) => {
          if (slot.productId) this.refreshSlotPriceTag(slot);
        });
        this.updateDayLighting();
        this.refreshDoorSign();
        if (this.hasStarted) this.requestLock();
        soundFX.playDoorChime();
        this.showToast(`Hari ke-${this.day} dimulai bersama tim!`);
        break;
      }
    }

    if (this.coopClient.getRole() !== 'guest') {
      this.saveProgress();
    }
    this.hudDirty = true;
    this.emitHudState();
  }

  private handleCoopCustomerTook(payload: {
    shelfIndex: number;
    slotIndex: number;
    productId: ProductId | null;
    count: number;
  }) {
    const slot = this.findSlot(payload.shelfIndex, payload.slotIndex);
    if (!slot) return;
    while (slot.count > payload.count) {
      this.removeOneItemFromSlot(slot);
    }
    if (payload.count === 0) {
      slot.productId = null;
      this.refreshSlotPriceTag(slot);
    }
    this.hudDirty = true;
  }

  private buildCoopSimSnapshot(): CoopSimSnapshot {
    return {
      minuteOfDay: this.minuteOfDay,
      isStoreClosing: this.isStoreClosing,
      storeRating: this.storeRating,
      activeCustomerId: this.activeCustomer?.id ?? null,
      customers: this.customers.map((c) => ({
        id: c.id,
        name: c.name,
        shirtColor: c.shirtColor,
        hairColor: c.hairColor,
        phase: c.phase,
        x: Number(c.parts.group.position.x.toFixed(3)),
        y: Number(c.parts.group.position.y.toFixed(3)),
        z: Number(c.parts.group.position.z.toFixed(3)),
        rotY: Number(c.parts.group.rotation.y.toFixed(3)),
        paymentMethod: c.paymentMethod,
        cashGiven: c.cashGiven,
        queueIndex: c.queueIndex,
        basketProductIds: c.basket.map((b) => b.productId),
        patienceRemaining: Number(c.patienceRemaining.toFixed(2)),
        maxPatience: Number(c.maxPatience.toFixed(2)),
        reactionText: c.reactionTimer > 0 ? c.lastReactionText : undefined,
        reactionTone: c.reactionTimer > 0 ? c.lastReactionTone : undefined,
        reactionTimer: c.reactionTimer > 0 ? Number(c.reactionTimer.toFixed(2)) : undefined,
      })),
      beltItems: this.beltItems.map((b) => ({
        productId: b.productId,
        name: b.name,
        price: b.price,
        scanned: b.scanned,
        targetX: Number(b.targetPos.x.toFixed(3)),
        targetY: Number(b.targetPos.y.toFixed(3)),
        targetZ: Number(b.targetPos.z.toFixed(3)),
      })),
      daySummary: this.daySummary,
    };
  }

  private applyCoopSimSnapshot(snapshot: CoopSimSnapshot) {
    if (this.coopClient.getRole() !== 'guest') return;

    const prevMinute = Math.floor(this.minuteOfDay);
    const prevClosing = this.isStoreClosing;
    const prevRating = this.storeRating;
    const prevCustCount = this.customers.length;
    const prevActiveCustId = this.activeCustomer?.id ?? null;
    const prevBeltCount = this.beltItems.length;

    this.minuteOfDay = snapshot.minuteOfDay;
    if (this.isStoreClosing !== snapshot.isStoreClosing) {
      this.isStoreClosing = snapshot.isStoreClosing;
      this.refreshDoorSign();
    }
    this.storeRating = snapshot.storeRating;
    if (Math.floor(this.minuteOfDay) !== prevMinute || prevClosing !== this.isStoreClosing) {
      this.updateDayLighting();
    }

    this._incomingCustomerIds.clear();
    for (let i = 0; i < snapshot.customers.length; i++) {
      this._incomingCustomerIds.add(snapshot.customers[i].id);
    }
    for (let i = this.customers.length - 1; i >= 0; i--) {
      if (!this._incomingCustomerIds.has(this.customers[i].id)) {
        const rem = this.customers[i];
        this.scene.remove(rem.parts.group);
        rem.parts.reactionTexture.dispose();
        this.disposeEphemeralObject(rem.parts.group);
        this.customers.splice(i, 1);
      }
    }

    snapshot.customers.forEach((sc: CoopCustomerSnapshot) => {
      let cust = this.customers.find((c) => c.id === sc.id);
      if (!cust) {
        const parts = this.modelFactory.createCustomerModel(sc.shirtColor, sc.hairColor);
        parts.group.position.set(sc.x, sc.y, sc.z);
        parts.group.rotation.y = sc.rotY;
        this.scene.add(parts.group);
        cust = {
          id: sc.id,
          name: sc.name,
          shirtColor: sc.shirtColor,
          hairColor: sc.hairColor,
          parts,
          phase: sc.phase,
          waypoints: [],
          targetShelfSlot: null,
          visitedSlots: new Set(),
          sawOverpriced: false,
          sawAboveRecommended: false,
          bestPriceTone: null,
          desiredCount: sc.basketProductIds.length || 1,
          basket: sc.basketProductIds.map((pid) => ({
            productId: pid,
            price: this.prices[pid] ?? PRODUCTS[pid].basePrice,
          })),
          waitTimer: 0,
          walkCycle: 0,
          paymentMethod: sc.paymentMethod,
          cashGiven: sc.cashGiven,
          queueIndex: sc.queueIndex,
          reactionTimer: sc.reactionTimer ?? 0,
          maxPatience: sc.maxPatience,
          patienceRemaining: sc.patienceRemaining,
          patienceWarned: false,
          targetPos: new THREE.Vector3(sc.x, sc.y, sc.z),
          targetRotY: sc.rotY,
        };
        this.customers.push(cust);
      }

      cust.phase = sc.phase;
      cust.paymentMethod = sc.paymentMethod;
      cust.cashGiven = sc.cashGiven;
      cust.queueIndex = sc.queueIndex;
      cust.patienceRemaining = sc.patienceRemaining;
      cust.maxPatience = sc.maxPatience;
      cust.targetPos = cust.targetPos ?? new THREE.Vector3();
      cust.targetPos.set(sc.x, sc.y, sc.z);
      cust.targetRotY = sc.rotY;

      // Sync visible basket items
      const shouldHaveBasket =
        cust.phase !== 'at_register' && cust.phase !== 'paying' && cust.phase !== 'leaving';
      const targetBasketCount = shouldHaveBasket ? sc.basketProductIds.length : 0;
      if (cust.parts.basketItemsGroup.children.length !== targetBasketCount) {
        while (cust.parts.basketItemsGroup.children.length > 0) {
          cust.parts.basketItemsGroup.remove(cust.parts.basketItemsGroup.children[0]);
        }
        if (shouldHaveBasket) {
          sc.basketProductIds.forEach((pid, idx) => {
            if (pid in PRODUCTS) {
              const mini = this.modelFactory.createProductMesh(pid, 0.55);
              mini.position.set((idx - 1) * 0.08, 0, 0);
              cust!.parts.basketItemsGroup.add(mini);
            }
          });
        }
      }

      cust.parts.statusMesh.visible = cust.phase === 'at_register' || cust.phase === 'paying';

      if (sc.reactionText && sc.reactionTone && sc.reactionText !== cust.lastReactionText) {
        cust.lastReactionText = sc.reactionText;
        cust.lastReactionTone = sc.reactionTone;
        drawReactionBubbleCanvas(cust.parts.reactionCanvas, sc.reactionText, sc.reactionTone);
        cust.parts.reactionTexture.needsUpdate = true;
        cust.parts.reactionSprite.visible = true;
        cust.parts.reactionSprite.position.y = 2.0;
        (cust.parts.reactionSprite.material as THREE.SpriteMaterial).opacity = 1;
        cust.reactionTimer = sc.reactionTimer ?? 2.2;
      }
    });

    // Sync active customer & checkout conveyor belt items
    const nextActiveCust = snapshot.activeCustomerId
      ? this.customers.find((c) => c.id === snapshot.activeCustomerId) ?? null
      : null;
    const prevActiveId = this.activeCustomer?.id ?? null;
    this.activeCustomer = nextActiveCust;

    if (
      prevActiveId !== (nextActiveCust?.id ?? null) ||
      this.beltItems.length !== snapshot.beltItems.length
    ) {
      this.beltItems.forEach((item) => {
        this.checkoutRig.group.remove(item.mesh);
        this.disposeEphemeralObject(item.mesh);
        const idx = this.interactables.indexOf(item.hitMesh);
        if (idx !== -1) this.interactables.splice(idx, 1);
      });
      this.beltItems = snapshot.beltItems.map((bi, idx) => {
        const mesh = this.modelFactory.createProductMesh(bi.productId, 1.0);
        const spot = this.checkoutRig.itemSpots[idx % this.checkoutRig.itemSpots.length].clone();
        mesh.position.set(
          bi.scanned ? bi.targetX : spot.x,
          bi.scanned ? bi.targetY : spot.y,
          bi.scanned ? bi.targetZ : spot.z
        );
        const hitMesh = new THREE.Mesh(
          this.modelFactory.getCheckoutItemHitGeo(),
          this.modelFactory.getHiddenHitMat()
        );
        hitMesh.position.y = 0.14;
        hitMesh.userData = { interactType: 'checkout_item', checkoutItemIndex: idx };
        mesh.add(hitMesh);

        this.checkoutRig.group.add(mesh);
        mesh.updateMatrixWorld(true);
        this.interactables.push(hitMesh);
        return {
          productId: bi.productId,
          name: bi.name,
          price: bi.price,
          scanned: bi.scanned,
          mesh,
          hitMesh,
          targetPos: new THREE.Vector3(
            bi.scanned ? bi.targetX : spot.x,
            bi.scanned ? bi.targetY : spot.y,
            bi.scanned ? bi.targetZ : spot.z
          ),
        };
      });
      this.refreshPosScreen();
    } else {
      let changed = false;
      snapshot.beltItems.forEach((bi, idx) => {
        const localItem = this.beltItems[idx];
        if (localItem && localItem.scanned !== bi.scanned) {
          localItem.scanned = bi.scanned;
          localItem.targetPos.set(bi.targetX, bi.targetY, bi.targetZ);
          changed = true;
        }
      });
      if (changed) this.refreshPosScreen();
    }

    if (snapshot.daySummary && this.activeModal !== 'summary') {
      this.daySummary = snapshot.daySummary;
      this.activeModal = 'summary';
      this.clearInputs();
      if (document.pointerLockElement) document.exitPointerLock();
    }

    if (
      Math.floor(this.minuteOfDay) !== prevMinute ||
      prevClosing !== this.isStoreClosing ||
      prevRating !== this.storeRating ||
      prevCustCount !== this.customers.length ||
      prevActiveCustId !== (this.activeCustomer?.id ?? null) ||
      prevBeltCount !== this.beltItems.length ||
      Boolean(snapshot.daySummary)
    ) {
      this.hudDirty = true;
    }
  }

  private updateGuestCustomers(delta: number) {
    for (let i = 0; i < this.customers.length; i++) {
      const cust = this.customers[i];
      if (cust.reactionTimer > 0) {
        cust.reactionTimer -= delta;
        cust.parts.reactionSprite.position.y += delta * 0.1;
        if (cust.reactionTimer < 0.6) {
          (cust.parts.reactionSprite.material as THREE.SpriteMaterial).opacity = Math.max(
            0,
            cust.reactionTimer / 0.6
          );
        }
        if (cust.reactionTimer <= 0) {
          cust.parts.reactionSprite.visible = false;
        }
      }

      if (cust.targetPos) {
        const dx = cust.targetPos.x - cust.parts.group.position.x;
        const dz = cust.targetPos.z - cust.parts.group.position.z;
        const dist = Math.hypot(dx, dz);

        cust.parts.group.position.x = THREE.MathUtils.damp(
          cust.parts.group.position.x,
          cust.targetPos.x,
          10,
          delta
        );
        cust.parts.group.position.z = THREE.MathUtils.damp(
          cust.parts.group.position.z,
          cust.targetPos.z,
          10,
          delta
        );

        if (cust.targetRotY !== undefined) {
          let diff =
            ((cust.targetRotY - cust.parts.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
          if (diff < -Math.PI) diff += Math.PI * 2;
          cust.parts.group.rotation.y += diff * Math.min(1, delta * 12);
        }

        if (dist > 0.03) {
          cust.walkCycle += delta * 9;
          const swing = Math.sin(cust.walkCycle) * 0.52;
          cust.parts.leftLeg.rotation.x = swing;
          cust.parts.rightLeg.rotation.x = -swing;
          cust.parts.leftArm.rotation.x = -swing * 0.5;
          cust.parts.rightArm.rotation.x = swing * 0.35;
        } else {
          cust.parts.leftLeg.rotation.x = THREE.MathUtils.damp(cust.parts.leftLeg.rotation.x, 0, 10, delta);
          cust.parts.rightLeg.rotation.x = THREE.MathUtils.damp(cust.parts.rightLeg.rotation.x, 0, 10, delta);
          cust.parts.leftArm.rotation.x = THREE.MathUtils.damp(cust.parts.leftArm.rotation.x, 0, 10, delta);
          cust.parts.rightArm.rotation.x = THREE.MathUtils.damp(cust.parts.rightArm.rotation.x, 0, 10, delta);
        }
      }

      if (cust === this.activeCustomer && (cust.phase === 'at_register' || cust.phase === 'paying')) {
        cust.parts.statusMesh.rotation.y += delta * 2.5;
        this.updateCustomerPatienceVisual(cust);
      } else {
        cust.parts.patienceGroup.visible = false;
      }
    }
  }

  public showToast(msg: string) {
    this.toastMessage = msg;
    this.toastTimer = 3.0;
    this.hudDirty = true;
  }

  private onPointerLockChange() {
    const wasLocked = this.isPointerLocked;
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (wasLocked && !this.isPointerLocked && this.hasStarted && this.activeModal === 'none') {
      this.clearInputs();
      this.activeModal = 'paused';
      this.saveProgress();
    }
    this.hudDirty = true;
    this.emitHudState();
  }

  private onPointerLockError() {
    this.pointerLockSupported = false;
    this.isPointerLocked = false;
    this.hudDirty = true;
  }

  private onResize() {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    this.camera.fov = aspect < 0.85 ? 78 : 68;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    const { maxDpr } = this.getDprBounds();
    this.currentMaxDpr = Math.min(this.currentMaxDpr, maxDpr);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : this.currentMaxDpr);
    this.renderer.setSize(w, h, false);
  }

  private onKeyDown(e: KeyboardEvent) {
    this.keys[e.code] = true;

    if (!this.hasStarted) return;

    if (e.code === 'Escape' && this.activeModal !== 'none' && this.activeModal !== 'summary') {
      this.closeModal(true);
      return;
    }

    if (e.code === 'KeyP') {
      if (this.activeModal === 'paused') {
        this.closeModal(true);
      } else if (this.activeModal === 'none') {
        this.openPauseMenu();
      }
      return;
    }

    if (e.code === 'KeyF') {
      if (this.activeModal === 'none') {
        this.toggleTimeScale();
      }
      return;
    }

    if (e.code === 'KeyT') {
      if (this.activeModal === 'none' && this.isStoreClosing) {
        this.closeDayEarly();
      }
      return;
    }

    if (this.activeModal !== 'none') return;

    if (e.code === 'KeyE') {
      this.handleInteractSecondary();
    } else if (e.code === 'KeyR') {
      this.handleTakeFromShelf();
    } else if (e.code === 'KeyG' || e.code === 'KeyQ') {
      this.dropHeldBox();
    }
  }

  private onKeyUp(e: KeyboardEvent) {
    this.keys[e.code] = false;
  }

  private onMouseMove(e: MouseEvent) {
    if (!this.hasStarted || this.activeModal !== 'none') return;
    if (performance.now() - this.lastTouchTimestamp < 500) return;

    if (this.isPointerLocked) {
      const sensitivity = 0.0022;
      this.yaw -= e.movementX * sensitivity;
      this.pitch -= e.movementY * sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -1.35, 1.35);
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
      this.camera.rotation.set(this.pitch, this.yaw, 0);
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      const sensitivity = 0.004;
      this.yaw -= dx * sensitivity;
      this.pitch -= dy * sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -1.35, 1.35);
      this.targetYaw = this.yaw;
      this.targetPitch = this.pitch;
      this.camera.rotation.set(this.pitch, this.yaw, 0);
    }
  }

  private onMouseDown(e: MouseEvent) {
    if (!this.hasStarted || this.activeModal !== 'none') return;
    if (performance.now() - this.lastTouchTimestamp < 500) return;
    soundFX.unlock();

    if (e.button === 0) {
      if (!this.isPointerLocked && this.pointerLockSupported && !this.isTouchMode) {
        this.requestLock();
      }
      if (!this.isPointerLocked) {
        this.isDraggingLook = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
      }
      this.handlePrimaryAction();
    } else if (e.button === 2) {
      this.dropHeldBox();
    }
  }

  private onMouseUp() {
    this.isDraggingLook = false;
  }

  private onTouchStart(e: TouchEvent) {
    if (!this.hasStarted || this.activeModal !== 'none') return;
    this.lastTouchTimestamp = performance.now();
    soundFX.unlock();
    if (!this.isTouchMode) {
      this.isTouchMode = true;
      this.pointerLockSupported = false;
      this.hudDirty = true;
    }

    if (this.activeLookTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      this.activeLookTouchId = t.identifier;
      this.lastTouchX = t.clientX;
      this.lastTouchY = t.clientY;
      this.lookTouchStartX = t.clientX;
      this.lookTouchStartY = t.clientY;
      this.lookTouchStartTime = performance.now();
      this.lookTouchMoved = false;
    }
  }

  private onTouchMove(e: TouchEvent) {
    if (!this.hasStarted || this.activeModal !== 'none') return;
    this.lastTouchTimestamp = performance.now();

    if (this.activeLookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeLookTouchId) {
        const dx = THREE.MathUtils.clamp(t.clientX - this.lastTouchX, -120, 120);
        const dy = THREE.MathUtils.clamp(t.clientY - this.lastTouchY, -120, 120);
        this.lastTouchX = t.clientX;
        this.lastTouchY = t.clientY;

        if (
          !this.lookTouchMoved &&
          Math.hypot(t.clientX - this.lookTouchStartX, t.clientY - this.lookTouchStartY) > 10
        ) {
          this.lookTouchMoved = true;
        }

        const sensitivity = 0.0054;
        this.targetYaw -= dx * sensitivity;
        this.targetPitch = THREE.MathUtils.clamp(
          this.targetPitch - dy * sensitivity,
          -1.35,
          1.35
        );
        break;
      }
    }
  }

  private onTouchEnd(e: TouchEvent) {
    if (this.activeLookTouchId === null) return;
    this.lastTouchTimestamp = performance.now();

    let foundEnded = false;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeLookTouchId) {
        foundEnded = true;
        this.activeLookTouchId = null;
        this.raycastCooldown = 0;
        if (
          this.hasStarted &&
          this.activeModal === 'none' &&
          !this.lookTouchMoved &&
          performance.now() - this.lookTouchStartTime < 260
        ) {
          const rect = this.renderer.domElement.getBoundingClientRect();
          _tapNDC.x = ((t.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
          _tapNDC.y = -((t.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
          const tapped = this.raycastHoverTarget(_tapNDC, 4.4);
          if (tapped) {
            this.handlePrimaryAction(tapped);
          } else if (this.currentHover) {
            this.handlePrimaryAction(this.currentHover);
          }
        }
        break;
      }
    }
    if (!foundEnded) {
      let stillActive = false;
      for (let i = 0; i < e.touches.length; i++) {
        if (e.touches[i].identifier === this.activeLookTouchId) {
          stillActive = true;
          break;
        }
      }
      if (!stillActive) {
        this.activeLookTouchId = null;
        this.raycastCooldown = 0;
      }
    }
  }

  private handlePrimaryAction(targetOverride?: HoverTarget | null) {
    const target = targetOverride ?? this.currentHover;
    if (!target) return;

    switch (target.type) {
      case 'crate': {
        if (this.heldBox) {
          soundFX.playError();
          this.showToast('Tangan penuh! Tekan [G] atau Klik Kanan untuk taruh kotak.');
          return;
        }
        if (this.coopClient.isActiveCoop()) {
          if (target.crateId) {
            this.coopClient.sendAction({ kind: 'pickup_crate', crateId: target.crateId });
          }
          return;
        }
        const crateIdx = this.crates.findIndex((c) => c.id === target.crateId);
        if (crateIdx === -1) return;
        const crate = this.crates[crateIdx];
        this.heldBox = {
          productId: crate.productId,
          count: crate.count,
          maxCount: crate.maxCount,
        };
        // Remove crate from world
        this.scene.remove(crate.group);
        this.disposeEphemeralObject(crate.group);
        const intIdx = this.interactables.indexOf(crate.hitMesh);
        if (intIdx !== -1) this.interactables.splice(intIdx, 1);
        this.crates.splice(crateIdx, 1);
        this.productInstancesDirty = true;
        this.inventoryHudDirty = true;

        this.updateHeldBoxVisual();
        soundFX.playPickup();
        this.saveProgress();
        this.showToast(`Membawa kotak ${PRODUCTS[this.heldBox.productId].shortName} (${this.heldBox.count} pcs)`);
        this.hudDirty = true;
        break;
      }

      case 'shelf_slot': {
        if (!this.heldBox) {
          const slot = this.findSlot(target.shelfIndex, target.slotIndex);
          if (slot && slot.productId && slot.count > 0) {
            if (this.isTouchMode) {
              this.openPriceEditorForHover(target);
            } else {
              this.handleTakeFromShelf(target);
            }
          } else {
            this.showToast('Ambil kotak barang di Area Gudang terlebih dahulu!');
          }
          return;
        }
        const slot = this.findSlot(target.shelfIndex, target.slotIndex);
        if (!slot) return;
        const heldDef = PRODUCTS[this.heldBox.productId];
        if (!canPlaceProductInShelfCategory(this.heldBox.productId, slot.category)) {
          soundFX.playError();
          this.showToast(
            slot.category === 'fridge'
              ? `${heldDef.shortName} bukan minuman! Kulkas khusus semua jenis minuman.`
              : heldDef.category === 'fridge'
                ? `${heldDef.shortName} adalah minuman! Wajib ditaruh di Kulkas.`
                : slot.category === 'fruit'
                  ? `${heldDef.shortName} bukan buah! Taruh di Rak Umum.`
                  : `${heldDef.shortName} adalah buah! Taruh di Rak Buah.`
          );
          return;
        }
        if (slot.productId && slot.productId !== this.heldBox.productId && slot.count > 0) {
          soundFX.playError();
          this.showToast(`Slot ini sudah berisi ${PRODUCTS[slot.productId].shortName}!`);
          return;
        }
        if (slot.count >= slot.maxCount) {
          soundFX.playError();
          this.showToast(`Slot rak ini sudah penuh (maks ${slot.maxCount} pcs)!`);
          return;
        }

        if (this.coopClient.isActiveCoop()) {
          this.coopClient.sendAction({
            kind: 'place_on_shelf',
            shelfIndex: slot.shelfIndex,
            slotIndex: slot.slotIndex,
            productId: this.heldBox.productId,
          });
          return;
        }

        const ok = this.placeItemOnSlot(slot, this.heldBox.productId, 1);
        if (ok) {
          soundFX.playPop();
          this.heldBox.count -= 1;
          if (this.heldBox.count <= 0) {
            this.heldBox = null;
            this.showToast('Semua barang dari kotak telah dipajang!');
          }
          this.updateHeldBoxVisual();
          this.saveProgress();
          this.hudDirty = true;
        }
        break;
      }

      case 'price_tag': {
        this.openPriceEditorForHover(target);
        break;
      }

      case 'computer': {
        this.openComputerModal();
        break;
      }

      case 'checkout_item': {
        const idx = target.checkoutItemIndex;
        if (idx === undefined) return;
        const item = this.beltItems[idx];
        if (!item || item.scanned) return;
        const targetX = 0.22 + (idx % 3) * 0.16;
        const targetY = 0.935;
        const targetZ = -0.22 + Math.floor(idx / 3) * 0.12;
        if (this.coopClient.isActiveCoop()) {
          this.coopClient.sendAction({
            kind: 'scan_item',
            itemIndex: idx,
            targetX,
            targetY,
            targetZ,
          });
          return;
        }
        item.scanned = true;
        // Slide item across scanner toward bagging area on customer side (never covering cash drawer / EDC)
        item.targetPos.set(targetX, targetY, targetZ);
        soundFX.playBeep();
        this.refreshPosScreen();

        if (this.beltItems.every((i) => i.scanned) && this.activeCustomer) {
          this.activeCustomer.phase = 'paying';
          const methodText =
            this.activeCustomer.paymentMethod === 'cash'
              ? 'Tunai — Klik Laci Kasir!'
              : 'Kartu — Klik Mesin EDC!';
          this.showToast(`Semua barang dipindai! Pelanggan bayar ${methodText}`);
        }
        this.hudDirty = true;
        break;
      }

      case 'cash_drawer': {
        this.completeCheckoutPayment('cash');
        break;
      }

      case 'card_terminal': {
        this.completeCheckoutPayment('card');
        break;
      }

      case 'door_sign': {
        this.toggleDoorSign();
        break;
      }

      case 'fridge_door': {
        if (target.shelfIndex !== undefined) {
          this.toggleFridgeDoor(target.shelfIndex);
        }
        break;
      }
    }
  }

  private handleInteractSecondary() {
    if (!this.currentHover) return;
    if (this.currentHover.type === 'computer') {
      this.openComputerModal();
    } else if (
      this.currentHover.type === 'price_tag' ||
      this.currentHover.type === 'shelf_slot'
    ) {
      this.openPriceEditorForHover();
    } else if (this.currentHover.type === 'cash_drawer') {
      this.completeCheckoutPayment('cash');
    } else if (this.currentHover.type === 'card_terminal') {
      this.completeCheckoutPayment('card');
    } else if (this.currentHover.type === 'door_sign') {
      this.toggleDoorSign();
    } else if (this.currentHover.type === 'fridge_door' && this.currentHover.shelfIndex !== undefined) {
      this.toggleFridgeDoor(this.currentHover.shelfIndex);
    }
  }

  private syncFridgeSlotVisibility(shelf: InstalledShelfEntity) {
    if (shelf.category !== 'fridge') return;
    const isVisible = Boolean(shelf.doorOpen || (shelf.customerOpenTimer ?? 0) > 0);
    if (shelf.lastSlotVisible === isVisible) return;
    shelf.lastSlotVisible = isVisible;
    for (let i = 0; i < shelf.slots.length; i++) {
      shelf.slots[i].hitMesh.visible = isVisible;
    }
  }

  private toggleFridgeDoor(bayIndex: number) {
    const shelf = this.installedShelves.find((s) => s.bayIndex === bayIndex);
    if (!shelf || shelf.category !== 'fridge') return;
    const nextOpen = !shelf.doorOpen;
    if (this.coopClient.isActiveCoop()) {
      this.coopClient.sendAction({
        kind: 'toggle_fridge_door',
        bayIndex,
        isOpen: nextOpen,
      });
      return;
    }
    shelf.doorOpen = nextOpen;
    this.syncFridgeSlotVisibility(shelf);
    soundFX.playFridgeDoor(nextOpen);
    this.raycastCooldown = 0;
    this.hudDirty = true;
  }

  private updateFridgeDoors(delta: number) {
    for (let i = 0; i < this.installedShelves.length; i++) {
      const shelf = this.installedShelves[i];
      if (shelf.category !== 'fridge' || !shelf.doorPivot) continue;

      if ((shelf.customerOpenTimer ?? 0) > 0) {
        shelf.customerOpenTimer = Math.max(0, (shelf.customerOpenTimer ?? 0) - delta);
      }

      const effectiveOpen = Boolean(shelf.doorOpen || (shelf.customerOpenTimer ?? 0) > 0);
      this.syncFridgeSlotVisibility(shelf);

      const targetAngle = effectiveOpen ? -1.72 : 0;
      const curAngle = shelf.doorAngle ?? 0;
      if (Math.abs(curAngle - targetAngle) < 0.002) {
        if (curAngle !== targetAngle) {
          shelf.doorAngle = targetAngle;
          shelf.doorPivot.rotation.y = targetAngle;
          shelf.doorPivot.updateMatrixWorld(true);
        }
        continue;
      }

      const nextAngle = THREE.MathUtils.damp(curAngle, targetAngle, 11, delta);
      shelf.doorAngle = nextAngle;
      shelf.doorPivot.rotation.y = nextAngle;
      shelf.doorPivot.updateMatrixWorld(true);
    }
  }

  private openComputerModal() {
    soundFX.playClick();
    this.clearInputs();
    this.activeModal = 'computer';
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.hudDirty = true;
    this.emitHudState();
  }

  private openPriceEditorForHover(targetOverride?: HoverTarget | null) {
    const target = targetOverride ?? this.currentHover;
    const slot = this.findSlot(target?.shelfIndex, target?.slotIndex);
    if (!slot || !slot.productId) {
      this.showToast('Slot masih kosong — isi barang dulu untuk atur harga.');
      return;
    }
    soundFX.playClick();
    this.clearInputs();
    this.editingPriceProduct = slot.productId;
    this.activeModal = 'price';
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.hudDirty = true;
    this.emitHudState();
  }

  private handleTakeFromShelf(targetOverride?: HoverTarget | null) {
    const target = targetOverride ?? this.currentHover;
    if (!target || (target.type !== 'shelf_slot' && target.type !== 'price_tag')) return;

    const slot = this.findSlot(target.shelfIndex, target.slotIndex);
    if (!slot || !slot.productId || slot.count <= 0) {
      soundFX.playError();
      this.showToast('Slot rak ini kosong.');
      return;
    }

    const slotProductId = slot.productId;
    const def = PRODUCTS[slotProductId];

    if (this.heldBox) {
      if (this.heldBox.productId !== slotProductId) {
        soundFX.playError();
        this.showToast(`Kotak di tangan berisi ${PRODUCTS[this.heldBox.productId].shortName}, tidak cocok!`);
        return;
      }
      if (this.heldBox.count >= this.heldBox.maxCount) {
        soundFX.playError();
        this.showToast(`Kotak sudah penuh (maks ${this.heldBox.maxCount} pcs)!`);
        return;
      }
    }

    if (this.coopClient.isActiveCoop()) {
      this.coopClient.sendAction({
        kind: 'take_from_shelf',
        shelfIndex: slot.shelfIndex,
        slotIndex: slot.slotIndex,
      });
      return;
    }

    if (this.heldBox) {
      const taken = this.removeOneItemFromSlot(slot);
      if (!taken) return;
      this.heldBox.count += 1;
    } else {
      const taken = this.removeOneItemFromSlot(slot);
      if (!taken) return;
      this.heldBox = {
        productId: taken,
        count: 1,
        maxCount: def.itemsPerBox,
      };
    }

    this.updateHeldBoxVisual();
    soundFX.playPickup();
    this.saveProgress();

    if (slot.count === 0) {
      this.showToast(`Slot dikosongkan · ${def.shortName} masuk ke kotak (${this.heldBox.count}/${this.heldBox.maxCount})`);
    } else {
      this.showToast(`Mengambil 1 ${def.shortName} ke kotak (${this.heldBox.count}/${this.heldBox.maxCount})`);
    }
    this.hudDirty = true;
  }

  private findSafeCrateDropPosition(): { x: number; z: number } {
    return this.findSafeCrateDropPositionFor(this.playerPos.x, this.playerPos.z, this.yaw);
  }

  private findSafeCrateDropPositionFor(
    originX: number,
    originZ: number,
    facingYaw = 0
  ): { x: number; z: number } {
    const minX = -7.0;
    const maxX = 7.0;
    const minZ = -6.0;
    const maxZ = 6.0;
    const crateRadius = 0.4;

    const isClearOfFurniture = (x: number, z: number) =>
      x >= minX &&
      x <= maxX &&
      z >= minZ &&
      z <= maxZ &&
      !this.collidesWithAny(x, z, crateRadius);

    const isClearOfCrates = (x: number, z: number) =>
      !this.crates.some(
        (c) =>
          c.group.position.y < 0.2 &&
          Math.abs(c.group.position.x - x) < 0.58 &&
          Math.abs(c.group.position.z - z) < 0.52
      );

    const distances = [1.05, 0.78, 1.35, 1.8];
    const angleOffsets = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2.1, -2.1, Math.PI];

    // Pass 1: find spot clear of walls, furniture colliders, and existing floor crates
    for (const dist of distances) {
      for (const offset of angleOffsets) {
        const angle = facingYaw + offset;
        const cx = originX - Math.sin(angle) * dist;
        const cz = originZ - Math.cos(angle) * dist;
        if (isClearOfFurniture(cx, cz) && isClearOfCrates(cx, cz)) {
          return { x: cx, z: cz };
        }
      }
    }

    // Pass 2: if floor is crowded with crates, still guarantee no furniture/wall clipping
    for (const dist of [1.0, 0.72, 1.5]) {
      for (const offset of angleOffsets) {
        const angle = facingYaw + offset;
        const cx = originX - Math.sin(angle) * dist;
        const cz = originZ - Math.cos(angle) * dist;
        if (isClearOfFurniture(cx, cz)) {
          return { x: cx, z: cz };
        }
      }
    }

    // Final fallback: warehouse drop zone / player floor position
    if (isClearOfFurniture(this.playerPos.x, this.playerPos.z)) {
      return {
        x: THREE.MathUtils.clamp(this.playerPos.x, minX, maxX),
        z: THREE.MathUtils.clamp(this.playerPos.z, minZ, maxZ),
      };
    }
    return { x: -5.2, z: 4.1 };
  }

  private dropHeldBox() {
    if (!this.heldBox) return;
    // Place held box on a collision-free floor spot near the player
    const { x: dropX, z: dropZ } = this.findSafeCrateDropPosition();

    if (this.coopClient.isActiveCoop()) {
      this.coopClient.sendAction({
        kind: 'drop_crate',
        x: dropX,
        y: 0,
        z: dropZ,
        rotY: this.yaw,
        productId: this.heldBox.productId,
        count: this.heldBox.count,
        maxCount: this.heldBox.maxCount,
      });
      return;
    }

    const group = this.modelFactory.createCrateMesh(this.heldBox.productId, this.heldBox.count, true);
    group.position.set(dropX, 0, dropZ);
    group.rotation.y = this.yaw;

    const id = `crate_${this.nextCrateId++}`;
    const hitMesh = new THREE.Mesh(
      this.modelFactory.getCrateHitGeo(),
      this.modelFactory.getHiddenHitMat()
    );
    hitMesh.position.y = 0.21;
    hitMesh.userData = { interactType: 'crate', crateId: id };
    group.add(hitMesh);

    this.scene.add(group);
    group.updateMatrixWorld(true);
    this.interactables.push(hitMesh);

    this.crates.push({
      id,
      productId: this.heldBox.productId,
      count: this.heldBox.count,
      maxCount: this.heldBox.maxCount,
      group,
      hitMesh,
    });
    this.productInstancesDirty = true;
    this.inventoryHudDirty = true;

    this.heldBox = null;
    this.updateHeldBoxVisual();
    soundFX.playPickup();
    this.saveProgress();
    this.hudDirty = true;
  }

  private findSlot(shelfIndex?: number, slotIndex?: number): ShelfSlotRef | undefined {
    if (shelfIndex === undefined || slotIndex === undefined) return undefined;
    return this.shelfSlotLookup.get(shelfIndex * 32 + slotIndex);
  }

  private updatePlayerMovement(delta: number) {
    if (!this.hasStarted || this.activeModal !== 'none') {
      this.playerVelX = 0;
      this.playerVelZ = 0;
      return;
    }

    const keyZ =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const keyX =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

    const moveX = THREE.MathUtils.clamp(keyX + this.touchMoveX, -1, 1);
    const moveZ = THREE.MathUtils.clamp(keyZ + this.touchMoveZ, -1, 1);

    let targetVx = 0;
    let targetVz = 0;
    const rawMag = Math.hypot(moveX, moveZ);

    if (rawMag >= 0.02) {
      const inputMag = Math.min(1, rawMag);
      const baseSpeed = this.keys['ShiftLeft'] || this.keys['ShiftRight'] ? 5.2 : 3.8;
      const speed = baseSpeed * inputMag;

      _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

      _moveDir.set(0, 0, 0);
      _moveDir.addScaledVector(_forward, moveZ);
      _moveDir.addScaledVector(_right, moveX);
      if (_moveDir.lengthSq() > 0) _moveDir.normalize();

      targetVx = _moveDir.x * speed;
      targetVz = _moveDir.z * speed;
    }

    this.playerVelX = THREE.MathUtils.damp(this.playerVelX, targetVx, 24, delta);
    this.playerVelZ = THREE.MathUtils.damp(this.playerVelZ, targetVz, 24, delta);

    const actualSpeed = Math.hypot(this.playerVelX, this.playerVelZ);
    if (actualSpeed < 0.005 && targetVx === 0 && targetVz === 0) {
      this.playerVelX = 0;
      this.playerVelZ = 0;
      this.heldBoxAnchor.position.y = THREE.MathUtils.damp(this.heldBoxAnchor.position.y, -0.34, 10, delta);
      return;
    }

    const stepX = this.playerVelX * delta;
    const stepZ = this.playerVelZ * delta;

    // Axis-separated AABB collision resolution for smooth wall/shelf sliding
    const r = 0.38;
    const nextX = THREE.MathUtils.clamp(this.playerPos.x + stepX, -7.4 + r, 7.4 - r);
    if (!this.collidesWithAny(nextX, this.playerPos.z, r)) {
      this.playerPos.x = nextX;
    } else {
      this.playerVelX = 0;
    }

    const nextZ = THREE.MathUtils.clamp(this.playerPos.z + stepZ, -6.4 + r, 6.4 - r);
    if (!this.collidesWithAny(this.playerPos.x, nextZ, r)) {
      this.playerPos.z = nextZ;
    } else {
      this.playerVelZ = 0;
    }

    this.camera.position.copy(this.playerPos);

    // Subtle walk bob on held box
    if (this.heldBox) {
      const bobWeight = Math.min(1, actualSpeed / 3.8);
      if (bobWeight > 0.05) {
        this.heldBoxBobTime += delta * 9 * bobWeight;
        this.heldBoxAnchor.position.y = -0.34 + Math.sin(this.heldBoxBobTime) * 0.015 * bobWeight;
      } else {
        this.heldBoxAnchor.position.y = THREE.MathUtils.damp(this.heldBoxAnchor.position.y, -0.34, 10, delta);
      }
    }
  }

  private collidesWithAny(x: number, z: number, radius: number): boolean {
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (
        x + radius > c.minX &&
        x - radius < c.maxX &&
        z + radius > c.minZ &&
        z - radius < c.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  private updateRaycaster(delta: number) {
    if (!this.hasStarted || this.activeModal !== 'none') {
      if (this.currentHover !== null) {
        this.currentHover = null;
        this.hudDirty = true;
      }
      return;
    }

    if (this.isTouchMode && this.activeLookTouchId !== null && this.lookTouchMoved) {
      return;
    }
    this.raycastCooldown -= delta;
    if (this.raycastCooldown > 0) return;
    if (this.isTouchMode) {
      const moveSpeed = Math.hypot(this.playerVelX, this.playerVelZ);
      this.raycastCooldown = moveSpeed > 2.2 ? 0.18 : 0.1;
    } else {
      this.raycastCooldown = 0.045;
    }

    const nextHover = this.raycastHoverTarget(_centerNDC, 3.8);
    const prevKey = this.currentHover
      ? `${this.currentHover.type}:${this.currentHover.prompt}:${this.currentHover.secondaryPrompt}:${Boolean(this.currentHover.canTakeFromShelf)}:${Boolean(this.currentHover.fridgeDoorOpen)}`
      : '';
    const nextKey = nextHover
      ? `${nextHover.type}:${nextHover.prompt}:${nextHover.secondaryPrompt}:${Boolean(nextHover.canTakeFromShelf)}:${Boolean(nextHover.fridgeDoorOpen)}`
      : '';
    if (prevKey !== nextKey) {
      this.currentHover = nextHover;
      this.hudDirty = true;
    }
  }

  private raycastHoverTarget(ndc: THREE.Vector2, maxDist = 3.8): HoverTarget | null {
    this.raycaster.far = maxDist;
    this.raycaster.setFromCamera(ndc, this.camera);

    // Distance-cull interactables in O(N) arithmetic before running ray-triangle intersection
    _nearInteractables.length = 0;
    const camX = this.camera.position.x;
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;
    const maxDistSq = (maxDist + 1.5) * (maxDist + 1.5);
    for (let i = 0; i < this.interactables.length; i++) {
      const candidate = this.interactables[i];
      if (!candidate.visible) continue;
      const e = candidate.matrixWorld.elements;
      const dx = e[12] - camX;
      const dy = e[13] - camY;
      const dz = e[14] - camZ;
      if (dx * dx + dy * dy + dz * dz <= maxDistSq) {
        _nearInteractables.push(candidate);
      }
    }

    const hits = this.raycaster.intersectObjects(_nearInteractables, false);
    if (hits.length === 0) return null;

    const obj = hits[0].object;
    const data = obj.userData;

    if (data.interactType === 'crate') {
      const crate = this.crates.find((c) => c.id === data.crateId);
      if (crate) {
        const def = PRODUCTS[crate.productId];
        return {
          type: 'crate',
          crateId: crate.id,
          productId: crate.productId,
          prompt: this.isTouchMode
            ? `Ambil Kotak ${def.shortName} (${crate.count} pcs)`
            : `[Klik Kiri] Ambil Kotak ${def.shortName} (${crate.count} pcs)`,
        };
      }
    } else if (data.interactType === 'fridge_door') {
      const shelf = this.installedShelves.find((s) => s.bayIndex === data.shelfIndex);
      const isOpen = Boolean(shelf?.doorOpen);
      return {
        type: 'fridge_door',
        shelfIndex: data.shelfIndex,
        fridgeDoorOpen: isOpen,
        prompt: this.isTouchMode
          ? isOpen
            ? 'Tutup Pintu Kulkas'
            : 'Buka Pintu Kulkas (Wajib Semua Minuman)'
          : isOpen
            ? '[Klik Kiri / E] Tutup Pintu Kulkas'
            : '[Klik Kiri / E] Buka Pintu Kulkas (Wajib Minuman)',
      };
    } else if (data.interactType === 'shelf_slot') {
      const slot = this.findSlot(data.shelfIndex, data.slotIndex);
      if (slot) {
        const canTake = Boolean(
          slot.productId &&
            slot.count > 0 &&
            (!this.heldBox ||
              (this.heldBox.productId === slot.productId &&
                this.heldBox.count < this.heldBox.maxCount))
        );

        if (this.heldBox) {
          const heldDef = PRODUCTS[this.heldBox.productId];
          const categoryMismatch = !canPlaceProductInShelfCategory(
            this.heldBox.productId,
            slot.category
          );
          let secondaryPrompt: string | undefined;
          if (slot.productId) {
            if (canTake) {
              secondaryPrompt = this.isTouchMode
                ? 'Ambil ke Kotak / Ubah Harga'
                : '[R] Ambil dari Rak · [E] Ubah Harga';
            } else {
              secondaryPrompt = this.isTouchMode
                ? 'Ketuk tombol Harga untuk ubah'
                : '[E] Ubah Harga';
            }
          }
          return {
            type: 'shelf_slot',
            shelfIndex: slot.shelfIndex,
            slotIndex: slot.slotIndex,
            canTakeFromShelf: canTake,
            prompt: categoryMismatch
              ? slot.category === 'fridge'
                ? `Kulkas Khusus Minuman (${heldDef.shortName} ditolak)`
                : heldDef.category === 'fridge'
                  ? `Wajib Taruh di Kulkas (${heldDef.shortName} khusus Kulkas)`
                  : slot.category === 'fruit'
                    ? `Khusus Rak Buah (${heldDef.shortName} untuk Rak Umum)`
                    : `Khusus Rak Umum (${heldDef.shortName} untuk Rak Buah)`
              : this.isTouchMode
                ? `Taruh ${heldDef.shortName} (Sisa: ${this.heldBox.count})`
                : `[Klik Kiri] Taruh ${heldDef.shortName} ke ${slot.category === 'fridge' ? 'Kulkas' : 'Rak'} (Sisa Kotak: ${this.heldBox.count})`,
            secondaryPrompt,
          };
        } else if (slot.productId) {
          const def = PRODUCTS[slot.productId];
          return {
            type: 'shelf_slot',
            shelfIndex: slot.shelfIndex,
            slotIndex: slot.slotIndex,
            productId: slot.productId,
            canTakeFromShelf: canTake,
            prompt: `${def.shortName} · ${formatRupiah(this.prices[slot.productId])} (${slot.count}/${slot.maxCount})`,
            secondaryPrompt: this.isTouchMode
              ? 'Ketuk untuk Ubah Harga · atau Ambil ke Kotak'
              : '[Klik Kiri / R] Ambil ke Kotak · [E] Ubah Harga',
          };
        } else {
          return {
            type: 'shelf_slot',
            shelfIndex: slot.shelfIndex,
            slotIndex: slot.slotIndex,
            prompt:
              slot.category === 'fridge'
                ? 'Slot Kulkas Kosong (Khusus semua jenis minuman)'
                : 'Slot Rak Kosong (Ambil kotak barang untuk mengisi)',
          };
        }
      }
    } else if (data.interactType === 'price_tag') {
      const slot = this.findSlot(data.shelfIndex, data.slotIndex);
      if (slot) {
        if (slot.category === 'fridge') {
          const shelf = this.installedShelves.find((s) => s.bayIndex === slot.shelfIndex);
          if (shelf && !shelf.doorOpen && (shelf.customerOpenTimer ?? 0) <= 0) {
            return {
              type: 'fridge_door',
              shelfIndex: slot.shelfIndex,
              fridgeDoorOpen: false,
              prompt: this.isTouchMode
                ? 'Buka Pintu Kulkas (Wajib Semua Minuman)'
                : '[Klik Kiri / E] Buka Pintu Kulkas (Wajib Minuman)',
            };
          }
        }
        if (slot.productId) {
          const def = PRODUCTS[slot.productId];
          return {
            type: 'price_tag',
            shelfIndex: slot.shelfIndex,
            slotIndex: slot.slotIndex,
            productId: slot.productId,
            prompt: this.isTouchMode
              ? `Ubah Harga ${def.shortName} (${formatRupiah(this.prices[slot.productId])})`
              : `[Klik Kiri / E] Ubah Harga ${def.shortName} (${formatRupiah(this.prices[slot.productId])})`,
          };
        }
        if (this.heldBox) {
          const heldDef = PRODUCTS[this.heldBox.productId];
          const categoryMismatch = !canPlaceProductInShelfCategory(
            this.heldBox.productId,
            slot.category
          );
          return {
            type: 'shelf_slot',
            shelfIndex: slot.shelfIndex,
            slotIndex: slot.slotIndex,
            prompt: categoryMismatch
              ? slot.category === 'fridge'
                ? `Kulkas Khusus Minuman (${heldDef.shortName} ditolak)`
                : heldDef.category === 'fridge'
                  ? `Wajib Taruh di Kulkas (${heldDef.shortName} khusus Kulkas)`
                  : slot.category === 'fruit'
                    ? `Khusus Rak Buah (${heldDef.shortName} untuk Rak Umum)`
                    : `Khusus Rak Umum (${heldDef.shortName} untuk Rak Buah)`
              : this.isTouchMode
                ? `Taruh ${heldDef.shortName} (Sisa: ${this.heldBox.count})`
                : `[Klik Kiri] Taruh ${heldDef.shortName} ke ${slot.category === 'fridge' ? 'Kulkas' : 'Rak'} (Sisa Kotak: ${this.heldBox.count})`,
          };
        }
      }
    } else if (data.interactType === 'computer') {
      return {
        type: 'computer',
        prompt: this.isTouchMode
          ? 'Buka Komputer Grosir (Pesan Stok)'
          : '[Klik Kiri / E] Buka Komputer Grosir (Pesan Stok)',
      };
    } else if (data.interactType === 'checkout_item') {
      const idx = data.checkoutItemIndex as number;
      const bItem = this.beltItems[idx];
      if (bItem && !bItem.scanned) {
        return {
          type: 'checkout_item',
          checkoutItemIndex: idx,
          prompt: this.isTouchMode
            ? `Pindai ${bItem.name} (${formatRupiah(bItem.price)})`
            : `[Klik Kiri] Pindai ${bItem.name} (${formatRupiah(bItem.price)})`,
        };
      }
    } else if (data.interactType === 'cash_drawer') {
      if (this.activeCustomer && this.activeCustomer.phase === 'paying') {
        return {
          type: 'cash_drawer',
          prompt:
            this.activeCustomer.paymentMethod === 'cash'
              ? this.isTouchMode
                ? `Buka Laci Kasir (Tunai ${formatRupiah(this.activeCustomer.cashGiven)})`
                : `[Klik Kiri / E] Buka Laci Kasir (Tunai ${formatRupiah(this.activeCustomer.cashGiven)})`
              : 'Pelanggan membayar dengan Kartu (Gunakan Mesin EDC)',
        };
      }
      return {
        type: 'cash_drawer',
        prompt: 'Laci Kasir Tunai',
      };
    } else if (data.interactType === 'card_terminal') {
      if (this.activeCustomer && this.activeCustomer.phase === 'paying') {
        return {
          type: 'card_terminal',
          prompt:
            this.activeCustomer.paymentMethod === 'card'
              ? this.isTouchMode
                ? 'Proses Pembayaran Kartu'
                : '[Klik Kiri / E] Proses Pembayaran Kartu'
              : 'Pelanggan membayar Tunai (Klik Laci Kasir)',
        };
      }
      return {
        type: 'card_terminal',
        prompt: 'Mesin EDC Kartu',
      };
    } else if (data.interactType === 'door_sign') {
      if (this.minuteOfDay >= this.closeMinute) {
        return {
          type: 'door_sign',
          prompt: 'Toko Sudah Tutup (20:00) · Layani pelanggan tersisa',
        };
      }
      if (this.isStoreClosing) {
        return {
          type: 'door_sign',
          prompt: this.isTouchMode
            ? 'Balik Papan ke BUKA'
            : '[Klik Kiri / E] Balik Papan ke BUKA',
          secondaryPrompt:
            this.customers.length === 0 && !this.activeCustomer
              ? this.isTouchMode
                ? 'Ketuk Tutup Buku di kanan atas'
                : '[T] Tutup Buku Sekarang'
              : `Menunggu ${this.customers.length} pelanggan keluar`,
        };
      }
      return {
        type: 'door_sign',
        prompt: this.isTouchMode
          ? 'Balik Papan ke TUTUP (Berhenti Terima Pelanggan)'
          : '[Klik Kiri / E] Balik Papan ke TUTUP (Berhenti Terima Pelanggan)',
      };
    }

    return null;
  }

  private updateDayLighting() {
    if (!this.scene || !this.hemiLight || !this.keyLight) return;

    const m = THREE.MathUtils.clamp(this.minuteOfDay, 480, this.closeMinute);
    const isMobilePerf = this.isTouchMode;

    const frames = LIGHT_KEYFRAMES;

    let a = frames[0];
    let b = frames[frames.length - 1];
    let t = 0;

    for (let i = 0; i < frames.length - 1; i++) {
      if (m >= frames[i].minute && m <= frames[i + 1].minute) {
        a = frames[i];
        b = frames[i + 1];
        const span = Math.max(1, b.minute - a.minute);
        t = (m - a.minute) / span;
        break;
      }
    }

    // Smoothstep easing for gentle color transitions
    const s = t * t * (3 - 2 * t);

    this._tempColorA.setHex(a.sky);
    this._tempColorB.setHex(b.sky);
    this._skyColor.copy(this._tempColorA).lerp(this._tempColorB, s);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this._skyColor);
    }

    this._tempColorA.setHex(a.fog);
    this._tempColorB.setHex(b.fog);
    this._fogColor.copy(this._tempColorA).lerp(this._tempColorB, s);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this._fogColor);
    }

    const hasEnv = Boolean(this.scene.environment);
    const hasPointLights = Boolean(this.fillLight?.visible);
    const sunBoost = !hasEnv ? 1.18 : isMobilePerf ? 1.05 : 1.0;

    this._tempColorA.setHex(a.sunColor);
    this._tempColorB.setHex(b.sunColor);
    this.keyLight.color.copy(this._tempColorA).lerp(this._tempColorB, s);
    this.keyLight.intensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, s) * sunBoost;
    this.keyLight.position.set(
      THREE.MathUtils.lerp(a.sunPos[0], b.sunPos[0], s),
      THREE.MathUtils.lerp(a.sunPos[1], b.sunPos[1], s),
      THREE.MathUtils.lerp(a.sunPos[2], b.sunPos[2], s)
    );

    this._tempColorA.setHex(a.hemiSky);
    this._tempColorB.setHex(b.hemiSky);
    this.hemiLight.color.copy(this._tempColorA).lerp(this._tempColorB, s);

    this._tempColorA.setHex(a.hemiGround);
    this._tempColorB.setHex(b.hemiGround);
    this.hemiLight.groundColor.copy(this._tempColorA).lerp(this._tempColorB, s);

    const hA = isMobilePerf ? a.mobileHemiIntensity : a.hemiIntensity;
    const hB = isMobilePerf ? b.mobileHemiIntensity : b.hemiIntensity;
    const envComp = !hasEnv ? (!hasPointLights && m >= 1030 ? 0.48 : 0.36) : 0;
    this.hemiLight.intensity = THREE.MathUtils.lerp(hA, hB, s) + envComp;

    const pointVal = THREE.MathUtils.lerp(a.pointIntensity, b.pointIntensity, s);
    if (this.fillLight) this.fillLight.intensity = pointVal;
    if (this.checkoutLight) this.checkoutLight.intensity = pointVal;

    if (this.ceilingLedMat) {
      this.ceilingLedMat.emissiveIntensity = THREE.MathUtils.lerp(a.ledIntensity, b.ledIntensity, s);
    }

    this.scene.environmentIntensity = THREE.MathUtils.lerp(
      isMobilePerf ? Math.max(0.56, a.envIntensity) : a.envIntensity,
      isMobilePerf ? Math.max(0.56, b.envIntensity) : b.envIntensity,
      s
    );
    this.renderer.toneMappingExposure =
      THREE.MathUtils.lerp(a.exposure, b.exposure, s) *
      (this.fastShader && !this.isSoftwareGl ? 0.94 : 1.0);
  }

  private updateDayTime(delta: number) {
    if (!this.hasStarted || this.activeModal === 'summary') return;

    // 1 real second = 1 in-game minute (or 3x faster with timeScale = 3)
    if (!this.isStoreClosing) {
      const prevMinute = Math.floor(this.minuteOfDay);
      this.minuteOfDay += delta * 1.0 * this.timeScale;
      let minuteChanged = Math.floor(this.minuteOfDay) !== prevMinute;
      if (this.minuteOfDay >= this.closeMinute) {
        this.minuteOfDay = this.closeMinute;
        this.isStoreClosing = true;
        this.refreshDoorSign();
        this.saveProgress();
        this.showToast('Jam tutup (20:00)! Layani pelanggan tersisa untuk tutup buku.');
        minuteChanged = true;
      }
      if (minuteChanged) {
        this.updateDayLighting();
        if (this.clockHourHand && this.clockMinuteHand) {
          const hours = (this.minuteOfDay / 60) % 12;
          const mins = this.minuteOfDay % 60;
          this.clockHourHand.rotation.z = -(hours / 12) * Math.PI * 2;
          this.clockMinuteHand.rotation.z = -(mins / 60) * Math.PI * 2;
        }
        this.hudDirty = true;
      }
    }

    // Auto-close day when natural closing hour arrives and store is empty
    if (
      this.isStoreClosing &&
      this.minuteOfDay >= this.closeMinute &&
      this.customers.length === 0 &&
      !this.activeCustomer
    ) {
      if (this.coopClient.isActiveCoop()) {
        if (this.coopClient.getRole() === 'host') {
          this.coopClient.sendAction({ kind: 'close_day' });
        }
      } else {
        this.triggerEndOfDaySummary();
      }
    }
  }

  private triggerEndOfDaySummary() {
    if (this.activeModal === 'summary') return;
    this.clearInputs();
    this.activeModal = 'summary';

    if (!this.dayOperatingCostCharged) {
      const operatingCost = 55000 + this.installedShelves.length * 12000;
      this.dayOperatingCost = operatingCost;
      this.dayOperatingCostCharged = true;
      this.balance = Math.max(0, this.balance - operatingCost);
    }

    const netProfit = this.dayRevenue - this.dayExpenses - this.dayOperatingCost;
    const record: DailySalesRecord = {
      day: this.day,
      revenue: this.dayRevenue,
      expenses: this.dayExpenses,
      operatingCost: this.dayOperatingCost,
      netProfit,
      customersServed: this.dayCustomersServed,
      itemsSold: this.dayItemsSold,
      productSales: { ...this.dayProductSales },
    };

    const existingIdx = this.salesHistory.findIndex((r) => r.day === this.day);
    if (existingIdx >= 0) {
      this.salesHistory[existingIdx] = record;
    } else {
      this.salesHistory.push(record);
      this.salesHistory.sort((a, b) => a.day - b.day);
      if (this.salesHistory.length > 14) {
        this.salesHistory = this.salesHistory.slice(-14);
      }
    }
    this.salesHistoryDirty = true;
    this.saveProgress();

    this.daySummary = {
      day: this.day,
      revenue: this.dayRevenue,
      expenses: this.dayExpenses,
      operatingCost: this.dayOperatingCost,
      netProfit,
      customersServed: this.dayCustomersServed,
      itemsSold: this.dayItemsSold,
      endingBalance: this.balance,
      storeRating: Number(this.storeRating.toFixed(1)),
      productSales: { ...this.dayProductSales },
    };
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.hudDirty = true;
    this.emitHudState();
  }

  private showCustomerReaction(
    cust: CustomerEntity,
    text: string,
    tone: ReactionTone,
    ratingDelta: number
  ) {
    cust.lastReactionText = text;
    cust.lastReactionTone = tone;
    drawReactionBubbleCanvas(cust.parts.reactionCanvas, text, tone);
    cust.parts.reactionTexture.needsUpdate = true;
    cust.parts.reactionSprite.visible = true;
    cust.parts.reactionSprite.position.y = 2.0;
    (cust.parts.reactionSprite.material as THREE.SpriteMaterial).opacity = 1;
    cust.reactionTimer = 2.5;

    if (ratingDelta !== 0) {
      this.storeRating = THREE.MathUtils.clamp(
        Math.round((this.storeRating + ratingDelta) * 100) / 100,
        1.0,
        5.0
      );
      this.hudDirty = true;
    }
  }

  private updateCustomerSpawning(delta: number) {
    if (!this.hasStarted || this.isStoreClosing || this.activeModal === 'summary') return;

    const stockedSlots = this.shelfSlots.filter((s) => s.count > 0 && s.productId !== null);
    const activeNonLeaving = this.customers.filter((c) => c.phase !== 'leaving').length;

    // Rating directly drives maximum concurrent shoppers & spawn rate
    const maxCustomers = this.storeRating >= 4.3 ? 5 : this.storeRating >= 3.2 ? 4 : 3;

    if (stockedSlots.length === 0) {
      // Allow an occasional shopper to walk in and react "Barang habis!" if empty
      if (activeNonLeaving >= 1) return;
      this.customerSpawnTimer -= delta;
      if (this.customerSpawnTimer <= 0) {
        this.spawnCustomer(this.shelfSlots);
        this.customerSpawnTimer = 14;
      }
      return;
    }

    if (activeNonLeaving >= maxCustomers) return;

    this.customerSpawnTimer -= delta;
    if (this.customerSpawnTimer <= 0) {
      this.spawnCustomer(stockedSlots);
      // Higher rating + competitive prices bring customers significantly faster
      const ratingFactor = (5.0 - this.storeRating) * 2.1; // 0s at 5.0*, +8.4s at 1.0*
      this.customerSpawnTimer = Math.max(4.8, 5.5 + ratingFactor + Math.random() * 3.0);
    }
  }

  private getQueuePosition(index: number): THREE.Vector3 {
    if (index < 5) {
      return new THREE.Vector3(2.9, 0, 1.55 - index * 1.05);
    }
    const overflow = index - 5;
    return new THREE.Vector3(1.85, 0, -2.65 + (overflow % 5) * 1.05);
  }

  private getSlotCustomerStandPos(slot: ShelfSlotRef): THREE.Vector3 {
    const bay = SHELF_BAYS[slot.shelfIndex];
    const rotY = bay?.rotY ?? 0;
    slot.hitMesh.getWorldPosition(_worldPos);
    return new THREE.Vector3(
      _worldPos.x + Math.sin(rotY) * 0.92,
      0,
      _worldPos.z + Math.cos(rotY) * 0.92
    );
  }

  private getAisleBandZ(z: number): number {
    if (z < -4.2) return -4.9;
    if (z < -1.2) return -2.1;
    if (z < 1.3) return 0.9;
    return 2.55;
  }

  private buildAislePath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
    const path: THREE.Vector3[] = [];
    const fromRightBay = from.x > 3.5 && from.z < 1.0;
    const toRightBay = to.x > 3.5 && to.z < 1.0;
    const fromLeftProduce = from.x < -5.3 && from.z > -4.0 && from.z < 1.5;
    const toLeftProduce = to.x < -5.3 && to.z > -4.0 && to.z < 1.5;
    const fromFrontLeftFruit = from.x < -1.5 && from.z > 3.5;
    const toFrontLeftFruit = to.x < -1.5 && to.z > 3.5;
    const fromFrontRightFruit = from.x > 1.5 && from.z > 3.5;
    const toFrontRightFruit = to.x > 1.5 && to.z > 3.5;

    if (
      (fromRightBay && toRightBay) ||
      (fromLeftProduce && toLeftProduce) ||
      (fromFrontLeftFruit && toFrontLeftFruit) ||
      (fromFrontRightFruit && toFrontRightFruit)
    ) {
      path.push(to.clone());
      return path;
    }

    // Exit current special zone onto the central spine (-0.9, Z)
    let spineZ = this.getAisleBandZ(from.z);
    if (fromRightBay) {
      path.push(new THREE.Vector3(3.95, 0, -4.9));
      path.push(new THREE.Vector3(-0.9, 0, -4.9));
      spineZ = -4.9;
    } else if (fromLeftProduce) {
      path.push(new THREE.Vector3(-5.8, 0, -2.1));
      path.push(new THREE.Vector3(-0.9, 0, -2.1));
      spineZ = -2.1;
    } else if (fromFrontLeftFruit) {
      path.push(new THREE.Vector3(-1.5, 0, 4.6));
      path.push(new THREE.Vector3(-0.9, 0, 2.55));
      spineZ = 2.55;
    } else if (fromFrontRightFruit) {
      path.push(new THREE.Vector3(0.1, 0, 4.8));
      path.push(new THREE.Vector3(-0.9, 0, 2.55));
      spineZ = 2.55;
    }

    // Route along central spine to destination zone entry
    if (toRightBay) {
      if (path.length === 0) path.push(new THREE.Vector3(-0.9, 0, spineZ));
      if (spineZ !== -4.9) path.push(new THREE.Vector3(-0.9, 0, -4.9));
      path.push(new THREE.Vector3(3.95, 0, -4.9));
    } else if (toLeftProduce) {
      if (path.length === 0) path.push(new THREE.Vector3(-0.9, 0, spineZ));
      if (spineZ !== -2.1) path.push(new THREE.Vector3(-0.9, 0, -2.1));
      path.push(new THREE.Vector3(-5.8, 0, -2.1));
    } else if (toFrontLeftFruit) {
      if (path.length === 0) path.push(new THREE.Vector3(-0.9, 0, spineZ));
      if (spineZ !== 2.55) path.push(new THREE.Vector3(-0.9, 0, 2.55));
      path.push(new THREE.Vector3(-1.5, 0, 4.6));
    } else if (toFrontRightFruit) {
      if (path.length === 0) path.push(new THREE.Vector3(-0.9, 0, spineZ));
      if (spineZ !== 2.55) path.push(new THREE.Vector3(-0.9, 0, 2.55));
      path.push(new THREE.Vector3(0.1, 0, 4.8));
    } else {
      const toBand = this.getAisleBandZ(to.z);
      if (spineZ !== toBand || path.length > 0) {
        if (path.length === 0) path.push(new THREE.Vector3(-0.9, 0, spineZ));
        if (spineZ !== toBand) path.push(new THREE.Vector3(-0.9, 0, toBand));
      }
    }

    path.push(to.clone());
    return path;
  }

  private buildQueuePath(from: THREE.Vector3, qPos: THREE.Vector3): THREE.Vector3[] {
    const path: THREE.Vector3[] = [];
    if (from.x > 3.5 && from.z < 1.0) {
      path.push(new THREE.Vector3(3.95, 0, -4.9));
      path.push(new THREE.Vector3(-0.9, 0, -4.9));
      path.push(new THREE.Vector3(-0.9, 0, 1.1));
    } else if (from.x < -5.3 && from.z > -4.0 && from.z < 1.5) {
      path.push(new THREE.Vector3(-5.8, 0, -2.1));
      path.push(new THREE.Vector3(-0.9, 0, -2.1));
      path.push(new THREE.Vector3(-0.9, 0, 1.1));
    } else if (from.x < -1.5 && from.z > 3.5) {
      path.push(new THREE.Vector3(-1.5, 0, 4.6));
      path.push(new THREE.Vector3(-0.9, 0, 2.55));
    } else if (from.x > 1.5 && from.z > 3.5) {
      path.push(new THREE.Vector3(0.1, 0, 4.8));
      path.push(new THREE.Vector3(-0.9, 0, 2.55));
    } else if (from.z < -4.2) {
      path.push(new THREE.Vector3(-0.9, 0, -4.9));
      path.push(new THREE.Vector3(-0.9, 0, 1.1));
    } else if (from.z < -1.2) {
      path.push(new THREE.Vector3(-0.9, 0, -2.1));
      path.push(new THREE.Vector3(-0.9, 0, 1.1));
    } else if (from.x < -0.9 && from.z > 1.8) {
      path.push(new THREE.Vector3(-0.9, 0, 2.55));
    }
    path.push(new THREE.Vector3(1.45, 0, qPos.z));
    path.push(qPos.clone());
    return path;
  }

  private buildExitPath(from: THREE.Vector3): THREE.Vector3[] {
    const path: THREE.Vector3[] = [];
    if (from.x > 3.5 && from.z < 1.0) {
      path.push(new THREE.Vector3(3.95, 0, -4.9));
      path.push(new THREE.Vector3(-0.9, 0, -4.9));
      path.push(new THREE.Vector3(-0.9, 0, 2.2));
    } else if (from.x < -5.3 && from.z > -4.0 && from.z < 1.5) {
      path.push(new THREE.Vector3(-5.8, 0, -2.1));
      path.push(new THREE.Vector3(-0.9, 0, -2.1));
      path.push(new THREE.Vector3(-0.9, 0, 2.2));
    } else if (from.x < -1.5 && from.z > 3.5) {
      path.push(new THREE.Vector3(-1.3, 0, 4.8));
    } else if (from.x > 1.5 && from.z > 3.5) {
      path.push(new THREE.Vector3(0.4, 0, 4.85));
    } else if (from.x > 1.5 && from.z < 2.2) {
      path.push(new THREE.Vector3(1.6, 0, Math.min(2.2, Math.max(-2.6, from.z))));
      path.push(new THREE.Vector3(1.5, 0, 2.2));
    } else if (from.z < -4.2) {
      path.push(new THREE.Vector3(-0.9, 0, -4.9));
      path.push(new THREE.Vector3(-0.9, 0, 2.2));
    } else if (from.z < -1.2) {
      path.push(new THREE.Vector3(-0.9, 0, -2.1));
      path.push(new THREE.Vector3(-0.9, 0, 2.0));
    } else if (from.z < 2.2) {
      path.push(new THREE.Vector3(-0.9, 0, 2.3));
    }
    path.push(this.doorInsidePos.clone());
    path.push(this.doorOutsidePos.clone());
    return path;
  }

  private spawnCustomer(candidateSlots: ShelfSlotRef[]) {
    const shirt = SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)];
    const hair = HAIR_COLORS[Math.floor(Math.random() * HAIR_COLORS.length)];
    const parts = this.modelFactory.createCustomerModel(shirt, hair);
    parts.group.position.copy(this.doorOutsidePos);
    this.scene.add(parts.group);

    const targetSlot = candidateSlots[Math.floor(Math.random() * candidateSlots.length)];
    const shelfSpot = this.getSlotCustomerStandPos(targetSlot);

    const name = CUSTOMER_NAMES[Math.floor(Math.random() * CUSTOMER_NAMES.length)];
    const desiredCount = 1 + Math.floor(Math.random() * 3); // 1-3 items
    const maxPatience = 10 + Math.random() * 20; // Random 10s - 30s

    const waypoints: THREE.Vector3[] = [
      this.doorInsidePos.clone(),
      ...this.buildAislePath(this.doorInsidePos, shelfSpot),
    ];

    const cust: CustomerEntity = {
      id: `cust_${this.nextCustomerId++}`,
      name,
      shirtColor: shirt,
      hairColor: hair,
      parts,
      phase: 'browsing',
      waypoints,
      targetShelfSlot: targetSlot,
      visitedSlots: new Set([targetSlot]),
      sawOverpriced: false,
      sawAboveRecommended: false,
      bestPriceTone: null,
      desiredCount,
      basket: [],
      waitTimer: 0,
      walkCycle: 0,
      paymentMethod: Math.random() < 0.55 ? 'cash' : 'card',
      cashGiven: 0,
      queueIndex: -1,
      reactionTimer: 0,
      maxPatience,
      patienceRemaining: maxPatience,
      patienceWarned: false,
    };

    this.customers.push(cust);
    soundFX.playDoorChime();
  }

  private handleCustomerLostPatience(cust: CustomerEntity) {
    this.showCustomerReaction(cust, 'Kelamaan! Batal!', 'bad', -0.22);
    soundFX.playError();
    this.showToast(`${cust.name} kesal menunggu terlalu lama dan pergi!`);

    cust.parts.statusMesh.visible = false;
    cust.parts.patienceGroup.visible = false;
    cust.basket = [];
    while (cust.parts.basketItemsGroup.children.length > 0) {
      cust.parts.basketItemsGroup.remove(cust.parts.basketItemsGroup.children[0]);
    }

    if (cust === this.activeCustomer) {
      this.beltItems.forEach((item) => {
        this.checkoutRig.group.remove(item.mesh);
        this.disposeEphemeralObject(item.mesh);
        const idx = this.interactables.indexOf(item.hitMesh);
        if (idx !== -1) this.interactables.splice(idx, 1);
      });
      this.beltItems = [];
      if (this.activeModal === 'cash_register' || this.activeModal === 'card_terminal') {
        this.activeModal = 'none';
      }
      this.activeCustomer = null;
      this.refreshPosScreen();
    }

    cust.phase = 'leaving';
    cust.queueIndex = -1;
    cust.waypoints = this.buildExitPath(cust.parts.group.position);
    this.advanceCustomerQueue();
    this.saveProgress();
    this.hudDirty = true;
  }

  private updateCustomerPatienceVisual(cust: CustomerEntity) {
    const ratio = THREE.MathUtils.clamp(cust.patienceRemaining / cust.maxPatience, 0, 1);
    cust.parts.patienceGroup.visible = true;
    cust.parts.patienceGroup.quaternion.copy(this.camera.quaternion);
    cust.parts.patienceFillMesh.scale.x = Math.max(0.001, ratio);
    cust.parts.patienceFillMesh.position.x = -(1 - ratio) * 0.27;
    const targetHex = ratio > 0.5 ? 0x22c55e : ratio > 0.25 ? 0xf59e0b : 0xef4444;
    if (cust.parts.patienceFillMat.color.getHex() !== targetHex) {
      cust.parts.patienceFillMat.color.setHex(targetHex);
    }
  }

  private updateCustomers(delta: number) {
    for (let i = this.customers.length - 1; i >= 0; i--) {
      const cust = this.customers[i];

      // Animate floating reaction speech bubble above head
      if (cust.reactionTimer > 0) {
        cust.reactionTimer -= delta;
        cust.parts.reactionSprite.position.y += delta * 0.1;
        if (cust.reactionTimer < 0.6) {
          (cust.parts.reactionSprite.material as THREE.SpriteMaterial).opacity = Math.max(
            0,
            cust.reactionTimer / 0.6
          );
        }
        if (cust.reactionTimer <= 0) {
          cust.parts.reactionSprite.visible = false;
        }
      }

      // Only the front-most customer currently at the cash register counts down & displays patience.
      // Customers queued behind wait calmly without a patience bar until they reach the front.
      const isFrontCustomerAtRegister =
        (cust === this.activeCustomer &&
          (cust.phase === 'at_register' || cust.phase === 'paying')) ||
        (this.activeCustomer === null &&
          cust.phase === 'queuing' &&
          cust.queueIndex === 0 &&
          cust.waypoints.length === 0);

      if (isFrontCustomerAtRegister) {
        const isPausedForPaymentModal =
          cust === this.activeCustomer &&
          (this.activeModal === 'cash_register' || this.activeModal === 'card_terminal');
        if (!isPausedForPaymentModal) {
          cust.patienceRemaining -= delta;
        }
        this.updateCustomerPatienceVisual(cust);

        if (
          cust.patienceRemaining <= Math.min(4.5, cust.maxPatience * 0.35) &&
          !cust.patienceWarned &&
          cust.patienceRemaining > 0
        ) {
          cust.patienceWarned = true;
          this.showCustomerReaction(cust, 'Lama banget...', 'warn', 0);
        }

        if (cust.patienceRemaining <= 0) {
          this.handleCustomerLostPatience(cust);
          continue;
        }
      } else {
        cust.parts.patienceGroup.visible = false;
      }

      if (cust.waypoints.length > 0) {
        const target = cust.waypoints[0];
        _toTarget.subVectors(target, cust.parts.group.position);
        _toTarget.y = 0;
        const dist = _toTarget.length();

        if (dist < 0.12) {
          cust.parts.group.position.x = target.x;
          cust.parts.group.position.z = target.z;
          cust.waypoints.shift();
          this.onCustomerWaypointReached(cust);
        } else {
          _toTarget.normalize();

          // Prevent queuing customers from walking through the customer ahead of them
          let blockedAhead = false;
          if (cust.phase === 'queuing') {
            for (let j = 0; j < this.customers.length; j++) {
              const other = this.customers[j];
              if (other === cust || other.phase === 'leaving' || other.phase === 'browsing' || other.phase === 'picking') {
                continue;
              }
              _toOther.subVectors(other.parts.group.position, cust.parts.group.position);
              _toOther.y = 0;
              const dOther = _toOther.length();
              if (dOther > 0.01 && dOther < 0.78 && _toOther.dot(_toTarget) / dOther > 0.45) {
                blockedAhead = true;
                break;
              }
            }
          }

          if (blockedAhead) {
            cust.parts.leftLeg.rotation.x = THREE.MathUtils.damp(cust.parts.leftLeg.rotation.x, 0, 10, delta);
            cust.parts.rightLeg.rotation.x = THREE.MathUtils.damp(cust.parts.rightLeg.rotation.x, 0, 10, delta);
            cust.parts.leftArm.rotation.x = THREE.MathUtils.damp(cust.parts.leftArm.rotation.x, 0, 10, delta);
            cust.parts.rightArm.rotation.x = THREE.MathUtils.damp(cust.parts.rightArm.rotation.x, 0, 10, delta);
          } else {
            const speed = 1.85;
            cust.parts.group.position.addScaledVector(_toTarget, Math.min(dist, speed * delta));

            // Smooth facing direction
            const targetAngle = Math.atan2(_toTarget.x, _toTarget.z);
            cust.parts.group.rotation.y = targetAngle;

            // Articulated walk cycle
            cust.walkCycle += delta * 9;
            const swing = Math.sin(cust.walkCycle) * 0.55;
            cust.parts.leftLeg.rotation.x = swing;
            cust.parts.rightLeg.rotation.x = -swing;
            cust.parts.leftArm.rotation.x = -swing * 0.5;
            cust.parts.rightArm.rotation.x = swing * 0.35;
          }
        }
      } else {
        // Idle pose
        cust.parts.leftLeg.rotation.x = THREE.MathUtils.damp(cust.parts.leftLeg.rotation.x, 0, 10, delta);
        cust.parts.rightLeg.rotation.x = THREE.MathUtils.damp(cust.parts.rightLeg.rotation.x, 0, 10, delta);
        cust.parts.leftArm.rotation.x = THREE.MathUtils.damp(cust.parts.leftArm.rotation.x, 0, 10, delta);
        cust.parts.rightArm.rotation.x = THREE.MathUtils.damp(cust.parts.rightArm.rotation.x, 0, 10, delta);

        if (cust.phase === 'picking') {
          cust.waitTimer -= delta;
          if (cust.waitTimer <= 0) {
            this.performCustomerPick(cust);
          }
        } else if (cust.phase === 'leaving') {
          this.scene.remove(cust.parts.group);
          cust.parts.reactionTexture.dispose();
          this.disposeEphemeralObject(cust.parts.group);
          this.customers.splice(i, 1);
          this.hudDirty = true;
        } else if (cust.phase === 'at_register' || cust.phase === 'paying') {
          // Face the checkout counter (+Z)
          cust.parts.group.rotation.y = 0;
          cust.parts.statusMesh.rotation.y += delta * 2.5;
        } else if (cust.phase === 'queuing') {
          // Face forward toward the checkout line
          cust.parts.group.rotation.y = 0;
        }
      }
    }
  }

  private onCustomerWaypointReached(cust: CustomerEntity) {
    if (cust.waypoints.length > 0) return;

    if (cust.phase === 'browsing') {
      // Face the target shelf cleanly regardless of shelf rotation
      const bayRotY = cust.targetShelfSlot
        ? (SHELF_BAYS[cust.targetShelfSlot.shelfIndex]?.rotY ?? 0)
        : 0;
      cust.parts.group.rotation.y = bayRotY + Math.PI;
      cust.phase = 'picking';
      cust.waitTimer = cust.basket.length === 0 ? 1.05 : 0.75;
      if (cust.targetShelfSlot?.category === 'fridge') {
        const fridge = this.installedShelves.find(
          (s) => s.bayIndex === cust.targetShelfSlot?.shelfIndex
        );
        if (fridge) {
          fridge.customerOpenTimer = Math.max(fridge.customerOpenTimer ?? 0, cust.waitTimer + 0.55);
        }
      }
    } else if (cust.phase === 'queuing') {
      if (cust.queueIndex === 0 && !this.activeCustomer) {
        this.beginCheckoutForCustomer(cust);
      }
    }
  }

  private performCustomerPick(cust: CustomerEntity) {
    const slot = cust.targetShelfSlot;
    if (slot?.category === 'fridge') {
      const fridge = this.installedShelves.find((s) => s.bayIndex === slot.shelfIndex);
      if (fridge) {
        fridge.customerOpenTimer = Math.max(fridge.customerOpenTimer ?? 0, 0.75);
      }
    }

    if (slot && slot.productId && slot.count > 0) {
      const pid = slot.productId;
      const price = this.prices[pid];
      const recommended = this.marketPrices[pid] ?? PRODUCTS[pid].basePrice;
      const ratio = price / recommended;

      if (price > recommended && ratio > 1.35) {
        cust.sawOverpriced = true;
        cust.sawAboveRecommended = true;
        this.showCustomerReaction(cust, 'Terlalu mahal!', 'bad', 0);
      } else {
        const isAboveRecommended = price > recommended;
        const limitForSlot = isAboveRecommended ? 1 : cust.desiredCount;

        if (isAboveRecommended) {
          cust.sawAboveRecommended = true;
          cust.bestPriceTone = 'pricey';
          this.showCustomerReaction(cust, 'Melebihi rekomendasi!', 'warn', 0);
        } else if (!cust.sawAboveRecommended) {
          if (ratio <= 0.85) {
            cust.bestPriceTone = 'cheap';
          } else if (cust.bestPriceTone !== 'cheap') {
            cust.bestPriceTone = 'fair';
          }
        }

        let takenFromSlot = 0;
        while (
          cust.basket.length < cust.desiredCount &&
          takenFromSlot < limitForSlot &&
          slot.count > 0 &&
          slot.productId
        ) {
          const taken = this.removeOneItemFromSlot(slot);
          if (taken) {
            if (this.coopClient.getRole() === 'host') {
              this.coopClient.sendCustomerTook(slot.shelfIndex, slot.slotIndex);
            }
            takenFromSlot++;
            cust.basket.push({ productId: taken, price });
            const mini = this.modelFactory.createProductMesh(taken, 0.55);
            mini.position.set((cust.basket.length - 2) * 0.08, 0, 0);
            cust.parts.basketItemsGroup.add(mini);
          }
        }
      }
    }

    // If customer still wants more items, walk to another stocked shelf slot (up to 3 shelf stops)
    if (cust.basket.length < cust.desiredCount && cust.visitedSlots.size < 3) {
      const nextCandidates = this.shelfSlots.filter(
        (s) => s.count > 0 && s.productId !== null && !cust.visitedSlots.has(s)
      );
      if (nextCandidates.length > 0) {
        const nextSlot = nextCandidates[Math.floor(Math.random() * nextCandidates.length)];
        cust.visitedSlots.add(nextSlot);
        cust.targetShelfSlot = nextSlot;
        const nextSpot = this.getSlotCustomerStandPos(nextSlot);
        cust.phase = 'browsing';
        cust.waypoints = this.buildAislePath(cust.parts.group.position, nextSpot);
        return;
      }
    }

    if (cust.basket.length === 0) {
      if (cust.sawOverpriced || cust.sawAboveRecommended) {
        this.showCustomerReaction(cust, 'Melebihi rekomendasi!', 'bad', -0.2);
        this.showToast(`${cust.name} batal belanja karena harga melebihi rekomendasi!`);
      } else {
        this.showCustomerReaction(cust, 'Barang habis!', 'warn', -0.15);
      }
      cust.phase = 'leaving';
      cust.waypoints = this.buildExitPath(cust.parts.group.position);
      return;
    }

    // Show immediate price reaction above head (complaints strictly override cheap/fair)
    if (cust.sawOverpriced) {
      this.showCustomerReaction(cust, 'Terlalu mahal!', 'bad', -0.1);
      this.showToast(`${cust.name} mengeluh ada harga yang jauh di atas rekomendasi!`);
    } else if (cust.sawAboveRecommended) {
      this.showCustomerReaction(cust, 'Melebihi rekomendasi!', 'warn', -0.06);
      this.showToast(`${cust.name} mengeluh harga melebihi rekomendasi!`);
    } else if (cust.bestPriceTone === 'cheap') {
      this.showCustomerReaction(cust, 'Murah banget!', 'good', 0.1);
    } else {
      this.showCustomerReaction(cust, 'Harga pas!', 'good', 0.04);
    }

    // Walk to dynamic queue spot
    const queuingCount = this.customers.filter(
      (c) => c.phase === 'queuing' || c.phase === 'at_register' || c.phase === 'paying'
    ).length;
    cust.queueIndex = queuingCount;
    cust.phase = 'queuing';

    const qPos = this.getQueuePosition(cust.queueIndex);
    cust.waypoints = this.buildQueuePath(cust.parts.group.position, qPos);
  }

  private advanceCustomerQueue() {
    const queued = this.customers
      .filter((c) => c.phase === 'queuing')
      .sort((a, b) => a.queueIndex - b.queueIndex);

    queued.forEach((cust, idx) => {
      cust.queueIndex = idx;
      const qPos = this.getQueuePosition(idx);
      if (cust.parts.group.position.x > 1.35) {
        cust.waypoints = [qPos];
      } else {
        cust.waypoints = this.buildQueuePath(cust.parts.group.position, qPos);
      }
    });
  }

  private beginCheckoutForCustomer(cust: CustomerEntity) {
    this.activeCustomer = cust;
    cust.phase = 'at_register';
    cust.patienceRemaining = cust.maxPatience;
    cust.patienceWarned = false;
    cust.parts.statusMesh.visible = true;
    this.updateCustomerPatienceVisual(cust);

    const total = cust.basket.reduce((s, b) => s + b.price, 0);
    // Pick realistic Rupiah bill(s) tendered by customer >= total
    const billCandidates = [20000, 50000, 100000, 150000, 200000].filter((v) => v >= total);
    if (billCandidates.length > 0 && Math.random() < 0.85) {
      cust.cashGiven = billCandidates[0];
    } else {
      cust.cashGiven = Math.ceil(total / 10000) * 10000;
    }

    // Place items on conveyor belt!
    this.beltItems = cust.basket.map((item, idx) => {
      const def = PRODUCTS[item.productId];
      const mesh = this.modelFactory.createProductMesh(item.productId, 1.0);
      const spot = this.checkoutRig.itemSpots[idx % this.checkoutRig.itemSpots.length].clone();
      mesh.position.copy(spot);

      const hitMesh = new THREE.Mesh(
        this.modelFactory.getCheckoutItemHitGeo(),
        this.modelFactory.getHiddenHitMat()
      );
      hitMesh.position.y = 0.14;
      hitMesh.userData = { interactType: 'checkout_item', checkoutItemIndex: idx };
      mesh.add(hitMesh);

      this.checkoutRig.group.add(mesh);
      mesh.updateMatrixWorld(true);
      this.interactables.push(hitMesh);

      return {
        productId: item.productId,
        name: def.shortName,
        price: item.price,
        scanned: false,
        mesh,
        hitMesh,
        targetPos: spot.clone(),
      };
    });

    // Clear customer basket visual since items are now on the belt
    while (cust.parts.basketItemsGroup.children.length > 0) {
      cust.parts.basketItemsGroup.remove(cust.parts.basketItemsGroup.children[0]);
    }

    this.refreshPosScreen();
    this.hudDirty = true;
  }

  private updateCheckoutVisuals(delta: number) {
    if (this.beltItems.length === 0 && this.cashDrawerBounce <= 0) return;

    let hasUnscanned = false;
    for (let i = 0; i < this.beltItems.length; i++) {
      const item = this.beltItems[i];
      item.mesh.position.x = THREE.MathUtils.damp(item.mesh.position.x, item.targetPos.x, 10, delta);
      item.mesh.position.z = THREE.MathUtils.damp(item.mesh.position.z, item.targetPos.z, 10, delta);
      if (!item.scanned) hasUnscanned = true;
    }

    if (this.cashDrawerBounce > 0) {
      this.cashDrawerBounce = Math.max(0, this.cashDrawerBounce - delta * 4);
      this.checkoutRig.cashDrawerMesh.position.z =
        0.2 + Math.sin(this.cashDrawerBounce * Math.PI) * 0.18;
    }

    // Subtle conveyor scroll when items are being scanned
    if (hasUnscanned) {
      this.checkoutRig.conveyorTexture.offset.y -= delta * 0.15;
    }
  }

  private getCheckoutState(): CheckoutDisplayState {
    if (!this.activeCustomer) {
      return {
        active: false,
        customerName: '',
        items: [],
        scannedTotal: 0,
        totalAmount: 0,
        allScanned: false,
        paymentMethod: 'cash',
        cashGiven: 0,
      };
    }

    const items = this.beltItems.map((i) => ({
      productId: i.productId,
      name: i.name,
      price: i.price,
      scanned: i.scanned,
    }));
    const scannedTotal = items.filter((i) => i.scanned).reduce((acc, i) => acc + i.price, 0);
    const totalAmount = items.reduce((acc, i) => acc + i.price, 0);
    const allScanned = items.length > 0 && items.every((i) => i.scanned);

    return {
      active: true,
      customerName: this.activeCustomer.name,
      items,
      scannedTotal,
      totalAmount,
      allScanned,
      paymentMethod: this.activeCustomer.paymentMethod,
      cashGiven: this.activeCustomer.cashGiven,
      patienceRemaining: Math.max(0, this.activeCustomer.patienceRemaining),
      patienceMax: this.activeCustomer.maxPatience,
    };
  }

  private refreshPosScreen() {
    drawPosScreenCanvas(this.checkoutRig.posCanvas, this.getCheckoutState());
    this.checkoutRig.posTexture.needsUpdate = true;
  }

  private emitHudState() {
    if (this.inventoryHudDirty) {
      const shelfStockCounts = createEmptyProductCounts();
      for (let i = 0; i < this.shelfSlots.length; i++) {
        const s = this.shelfSlots[i];
        if (s.productId) {
          shelfStockCounts[s.productId] += s.count;
        }
      }

      const warehouseBoxCounts = createEmptyProductCounts();
      for (let i = 0; i < this.crates.length; i++) {
        warehouseBoxCounts[this.crates[i].productId] += 1;
      }

      const shelves: ShelfStatusHud[] = SHELF_BAYS.map((cfg) => {
        const installed = this.installedShelves.find((s) => s.bayIndex === cfg.index);
        let stockedItemCount = 0;
        if (installed) {
          for (let j = 0; j < installed.slots.length; j++) {
            stockedItemCount += installed.slots[j].count;
          }
        }
        return {
          bayIndex: cfg.index,
          category: cfg.category,
          label: cfg.label,
          tier: installed ? installed.tier : null,
          slotCount: installed ? installed.slots.length : 0,
          stockedItemCount,
        };
      });

      this.cachedShelfStockCounts = shelfStockCounts;
      this.cachedWarehouseBoxCounts = warehouseBoxCounts;
      this.cachedShelvesHud = shelves;
      this.inventoryHudDirty = false;
    }

    if (this.salesHistoryDirty) {
      this.cachedSalesHistory = this.salesHistory.map((rec) => ({
        ...rec,
        productSales: { ...rec.productSales },
      }));
      this.salesHistoryDirty = false;
    }

    if (this.pricesHudDirty) {
      this.cachedPricesHud = { ...this.prices };
      this.cachedMarketPricesHud = { ...this.marketPrices };
      this.cachedWholesalePricesHud = { ...this.wholesalePrices };
      this.pricesHudDirty = false;
    }

    if (this.productSalesHudDirty) {
      this.cachedDayProductSalesHud = { ...this.dayProductSales };
      this.productSalesHudDirty = false;
    }

    this.onHudUpdate({
      balance: this.balance,
      day: this.day,
      minuteOfDay: this.minuteOfDay,
      isStoreClosing: this.isStoreClosing,
      isPointerLocked: this.isPointerLocked,
      hasStarted: this.hasStarted,
      activeModal: this.activeModal,
      heldBox: this.heldBox ? { ...this.heldBox } : null,
      hoverTarget: this.currentHover ? { ...this.currentHover } : null,
      checkout: this.getCheckoutState(),
      prices: this.cachedPricesHud,
      marketPrices: this.cachedMarketPricesHud,
      wholesalePrices: this.cachedWholesalePricesHud,
      shelfStockCounts: this.cachedShelfStockCounts,
      warehouseBoxCounts: this.cachedWarehouseBoxCounts,
      dayProductSales: this.cachedDayProductSalesHud,
      salesHistory: this.cachedSalesHistory,
      toastMessage: this.toastMessage,
      daySummary: this.daySummary,
      editingPriceProduct: this.editingPriceProduct,
      dayRevenue: this.dayRevenue,
      dayExpenses: this.dayExpenses,
      storeRating: Number(this.storeRating.toFixed(1)),
      hasSavedProgress: this.hasSavedProgress,
      timeScale: this.timeScale,
      activeCustomersCount: this.customers.length,
      isTouchMode: this.isTouchMode,
      graphicsQuality: this.graphicsQuality,
      shelves: this.cachedShelvesHud,
      coop: {
        enabled: this.coopClient.isActiveCoop(),
        role: this.coopClient.getRole(),
        roomCode: this.coopClient.getRoomCode(),
        connected: this.coopConnected,
        playerId: this.coopClient.getPlayerId(),
        playerName: this.coopClient.getPlayerName(),
        players: this.coopPlayersList,
      },
      webglError: this.webglError,
    });
    this.hudDirty = false;
    this.lastHudEmitTime = performance.now();
  }

  private afterDraw(cb: () => void) {
    if (this.disposed || this.contextLost) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || gl.isContextLost()) return;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || this.contextLost) {
        if (sync) {
          try {
            gl.deleteSync(sync);
          } catch {
            // ignore
          }
        }
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextTick() {
    if (this.disposed || this.contextLost) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private updateAdaptiveResolution(_delta: number) {
    // Keep chosen resolution fixed during gameplay so touch devices never suffer
    // sudden clarity drops or WebGL backbuffer reallocation stalls.
  }

  private updateCameraLook(_delta: number) {
    if (!this.hasStarted || this.activeModal !== 'none') return;
    if (this.yaw === this.targetYaw && this.pitch === this.targetPitch) return;

    this.yaw = this.targetYaw;
    this.pitch = this.targetPitch;
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  private tick() {
    if (this.disposed || this.contextLost || !this.initialized) return;

    const now = performance.now();
    const delta = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    const isSimulationPaused =
      this.activeModal === 'summary' ||
      (!this.coopClient.isActiveCoop() && this.activeModal === 'paused');

    this.updateCameraLook(delta);
    this.updatePlayerMovement(delta);
    this.updateRaycaster(delta);

    const isCoop = this.coopClient.isActiveCoop();
    const isCoopGuest = isCoop && this.coopClient.getRole() === 'guest';

    if (isCoop && this.hasStarted) {
      this.coopClient.sendMove(
        this.playerPos.x,
        this.playerPos.y,
        this.playerPos.z,
        this.yaw
      );
      this.updateRemotePlayers(delta);
    }

    if (!isSimulationPaused) {
      if (isCoopGuest) {
        this.updateGuestCustomers(delta);
        this.updateCheckoutVisuals(delta);
        this.updateFridgeDoors(delta);
        if (this.clockHourHand && this.clockMinuteHand) {
          const hours = (this.minuteOfDay / 60) % 12;
          const mins = this.minuteOfDay % 60;
          this.clockHourHand.rotation.z = -(hours / 12) * Math.PI * 2;
          this.clockMinuteHand.rotation.z = -(mins / 60) * Math.PI * 2;
        }
      } else {
        this.updateDayTime(delta);
        this.updateCustomerSpawning(delta);
        this.updateCustomers(delta);
        this.updateCheckoutVisuals(delta);
        this.updateFridgeDoors(delta);
        if (isCoop && this.hasStarted) {
          this.coopSimEmitTimer += delta;
          if (this.coopSimEmitTimer >= 0.14) {
            this.coopSimEmitTimer = 0;
            this.coopClient.sendSimSnapshot(this.buildCoopSimSnapshot());
          }
        }
      }
      this.updateAdaptiveResolution(delta);
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= delta;
      if (this.toastTimer <= 0) {
        this.toastMessage = null;
        this.hudDirty = true;
      }
    }

    if (this.hasStarted && this.activeModal === 'none' && !isCoopGuest) {
      this.autoSaveAccumulator += delta;
      if (this.autoSaveAccumulator >= 15.0) {
        this.autoSaveAccumulator = 0;
        this.saveProgress();
      }
    }

    const isActivelySwipingCamera =
      this.isTouchMode && this.activeLookTouchId !== null && this.lookTouchMoved;
    this.hudSyncAccumulator += delta;
    const routineIntervalReady = now - this.lastHudEmitTime >= 120;
    if (
      (this.hudDirty && !isActivelySwipingCamera && (this.activeModal !== 'none' || routineIntervalReady)) ||
      (this.activeCustomer !== null && this.hudSyncAccumulator >= 0.5 && !isActivelySwipingCamera)
    ) {
      this.hudSyncAccumulator = 0;
      this.emitHudState();
    }

    if (this.productInstancesDirty) {
      this.rebuildProductInstances();
    }

    const isCoveringModal =
      !this.hasStarted ||
      this.activeModal === 'computer' ||
      this.activeModal === 'summary' ||
      this.activeModal === 'paused';
    const stateChanged =
      this.lastRenderModal !== this.activeModal || this.lastRenderStarted !== this.hasStarted;

    let shouldRender = true;
    if (isCoveringModal && !stateChanged) {
      this.modalRenderSkip = (this.modalRenderSkip + 1) % (this.isTouchMode ? 4 : 2);
      shouldRender = this.modalRenderSkip === 0;
    } else {
      this.modalRenderSkip = 0;
    }

    if (shouldRender) {
      this.modelFactory.flushPriceAtlas();
      this.renderer.render(this.scene, this.camera);
      this.lastRenderModal = this.activeModal;
      this.lastRenderStarted = this.hasStarted;
    }
    this.scheduleNextTick();
  }

  private disposeMaterialAndTextures(mat: THREE.Material) {
    if (mat.userData.shared) return;
    if (
      mat instanceof THREE.MeshStandardMaterial ||
      mat instanceof THREE.MeshLambertMaterial ||
      mat instanceof THREE.MeshBasicMaterial
    ) {
      mat.map?.dispose();
      if ('emissiveMap' in mat) mat.emissiveMap?.dispose();
      if ('roughnessMap' in mat) mat.roughnessMap?.dispose();
      if ('metalnessMap' in mat) mat.metalnessMap?.dispose();
      if ('normalMap' in mat) mat.normalMap?.dispose();
      mat.alphaMap?.dispose();
    }
    mat.dispose();
  }

  public dispose() {
    this.disposed = true;
    this.coopClient?.dispose();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    if (!this.initialized) return;

    if (this.hasStarted && this.coopClient.getRole() !== 'guest') {
      this.saveProgressSync();
    }
    this.cancelPendingSave();

    window.removeEventListener('resize', this.handleResizeBound);
    window.visualViewport?.removeEventListener('resize', this.handleResizeBound);
    document.removeEventListener('fullscreenchange', this.handleResizeBound);
    document.removeEventListener('webkitfullscreenchange', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    window.removeEventListener('mousemove', this.handleMouseMoveBound);
    window.removeEventListener('mouseup', this.handleMouseUpBound);
    window.removeEventListener('blur', this.handleBlurBound);
    window.removeEventListener('beforeunload', this.handleBeforeUnloadBound);
    document.removeEventListener('visibilitychange', this.handleVisibilityChangeBound);
    this.renderer.domElement.removeEventListener('mousedown', this.handleMouseDownBound);
    this.renderer.domElement.removeEventListener('touchstart', this.handleTouchStartBound);
    this.renderer.domElement.removeEventListener('touchmove', this.handleTouchMoveBound);
    this.renderer.domElement.removeEventListener('touchend', this.handleTouchEndBound);
    this.renderer.domElement.removeEventListener('touchcancel', this.handleTouchEndBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenuBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestoredBound);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChangeBound);
    document.removeEventListener('pointerlockerror', this.handlePointerLockErrorBound);

    this.scene.environment = null;
    this.envTexture?.dispose();
    this.envTexture = null;

    this.doorSignTexture?.dispose();
    this.checkoutRig?.posTexture?.dispose();
    this.checkoutRig?.conveyorTexture?.dispose();
    this.staticTextures.length = 0;

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.InstancedMesh) {
        obj.dispose();
      }
      if (obj instanceof THREE.Mesh) {
        if (!obj.geometry.userData.shared) {
          obj.geometry.dispose();
        }
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => this.disposeMaterialAndTextures(m));
        } else {
          this.disposeMaterialAndTextures(obj.material);
        }
      } else if (obj instanceof THREE.Sprite) {
        obj.material.map?.dispose();
        obj.material.dispose();
      }
    });

    this.productInstancedMeshes.forEach((mesh) => {
      this.scene.remove(mesh);
      mesh.dispose();
    });
    this.productInstancedMeshes.clear();
    this.productInstanceBuckets.clear();

    this.modelFactory.dispose();
    this.renderer.renderLists?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
