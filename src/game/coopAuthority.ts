import {
  CoopCrateSnapshot,
  CoopPlayerInfo,
  CoopShelfSlotSnapshot,
  CoopSimSnapshot,
  CoopStoreAction,
  CoopStoreSnapshot,
  DailySalesRecord,
  PRODUCTS,
  ProductId,
  SHELF_CATALOG,
  FRUIT_SHELF_CATALOG,
  FRIDGE_CATALOG,
  ShelfCategory,
  ShelfTier,
  canPlaceProductInShelfCategory,
  createEmptyProductCounts,
} from '../types/game';

const PLAYER_COLORS = ['#2563eb', '#dc2626', '#d97706', '#7c3aed', '#0891b2', '#db2777'];
export const MAX_PLAYERS_PER_ROOM = 6;

const SHELF_BAYS_META: { index: number; category: ShelfCategory }[] = [
  { index: 0, category: 'general' },
  { index: 1, category: 'general' },
  { index: 2, category: 'general' },
  { index: 3, category: 'general' },
  { index: 4, category: 'general' },
  { index: 5, category: 'general' },
  { index: 6, category: 'fruit' },
  { index: 7, category: 'fruit' },
  { index: 8, category: 'fruit' },
  { index: 9, category: 'fridge' },
  { index: 10, category: 'fridge' },
  { index: 11, category: 'fridge' },
];

const STARTER_TIERS: (ShelfTier | null)[] = [1, 1, 1, null, null, null, 1, null, null, 1, null, null];

function getShelfBuyPrice(category: ShelfCategory, tier: ShelfTier): number {
  if (category === 'fruit') return FRUIT_SHELF_CATALOG[tier].buyPrice;
  if (category === 'fridge') return FRIDGE_CATALOG[tier].buyPrice;
  return SHELF_CATALOG[tier].buyPrice;
}

function getShelfSlotCount(category: ShelfCategory, tier: ShelfTier): number {
  if (category === 'fruit') return FRUIT_SHELF_CATALOG[tier].slotCount;
  if (category === 'fridge') return FRIDGE_CATALOG[tier].slotCount;
  return SHELF_CATALOG[tier].slotCount;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeStoreSnapshot(raw: CoopStoreSnapshot): CoopStoreSnapshot {
  const crates: CoopCrateSnapshot[] = Array.isArray(raw.crates)
    ? raw.crates.map((c, idx) => ({
        id: c.id || generateId(`crate_${idx}`),
        productId: c.productId,
        count: Math.max(1, Math.floor(c.count || 1)),
        maxCount: Math.max(1, Math.floor(c.maxCount || 6)),
        x: Number(c.x) || 0,
        y: Number(c.y) || 0,
        z: Number(c.z) || 0,
        rotY: Number(c.rotY) || 0,
      }))
    : [];

  const shelfTiers: (ShelfTier | null)[] = Array.isArray(raw.shelfTiers)
    ? SHELF_BAYS_META.map((_, i) => {
        if (i >= raw.shelfTiers.length) return STARTER_TIERS[i];
        const t = raw.shelfTiers[i];
        return t === 1 || t === 2 || t === 3 ? t : null;
      })
    : [...STARTER_TIERS];

  return {
    ...raw,
    balance: Math.max(0, Math.round(raw.balance || 0)),
    day: Math.max(1, Math.floor(raw.day || 1)),
    minuteOfDay: Math.max(480, Math.min(1200, Number(raw.minuteOfDay) || 480)),
    timeScale: raw.timeScale === 3 ? 3 : 1,
    crates,
    shelfSlots: Array.isArray(raw.shelfSlots) ? raw.shelfSlots.map((s) => ({ ...s })) : [],
    shelfTiers,
  };
}

export interface AuthorityStoreEvent {
  stateVersion: number;
  actorId: string;
  actorName: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  action: any;
  balance: number;
  dayExpenses: number;
  dayRevenue: number;
  dayCustomersServed: number;
  dayItemsSold: number;
  dayProductSales: Record<ProductId, number>;
  players: CoopPlayerInfo[];
}

export class CoopRoomAuthority {
  public readonly code: string;
  public readonly hostId: string;
  public stateVersion = 1;
  private nextCrateSeq = 1;
  private players = new Map<string, CoopPlayerInfo>();
  public store: CoopStoreSnapshot;
  public sim: CoopSimSnapshot;

  constructor(code: string, hostName: string, initialStore: CoopStoreSnapshot) {
    this.code = code;
    this.hostId = generateId('p');
    this.store = sanitizeStoreSnapshot(initialStore);
    this.sim = {
      minuteOfDay: this.store.minuteOfDay,
      isStoreClosing: this.store.isStoreClosing,
      storeRating: this.store.storeRating,
      activeCustomerId: null,
      customers: [],
      beltItems: [],
      daySummary: null,
    };

    this.players.set(this.hostId, {
      id: this.hostId,
      name: hostName.trim().slice(0, 18) || 'Bos Toko',
      color: PLAYER_COLORS[0],
      isHost: true,
      x: 0.4,
      y: 1.65,
      z: 3.8,
      yaw: 0,
      heldBox: null,
    });
  }

  public getPlayers(): CoopPlayerInfo[] {
    return Array.from(this.players.values()).map((p) => ({
      ...p,
      heldBox: p.heldBox ? { ...p.heldBox } : null,
    }));
  }

  public getPlayer(playerId: string): CoopPlayerInfo | undefined {
    return this.players.get(playerId);
  }

  public addGuest(
    guestName: string
  ): { ok: true; player: CoopPlayerInfo } | { ok: false; reason: string } {
    if (this.players.size >= MAX_PLAYERS_PER_ROOM) {
      return {
        ok: false,
        reason: `Room "${this.code}" sudah penuh (maks ${MAX_PLAYERS_PER_ROOM} pemain).`,
      };
    }

    const usedColors = new Set(Array.from(this.players.values()).map((p) => p.color));
    const color =
      PLAYER_COLORS.find((c) => !usedColors.has(c)) ??
      PLAYER_COLORS[this.players.size % PLAYER_COLORS.length];
    const playerId = generateId('p');
    const spawnOffset = (this.players.size % 4) * 0.65 - 0.8;
    const player: CoopPlayerInfo = {
      id: playerId,
      name: guestName.trim().slice(0, 18) || 'Staf Toko',
      color,
      isHost: false,
      x: 0.4 + spawnOffset,
      y: 1.65,
      z: 4.3,
      yaw: 0,
      heldBox: null,
    };
    this.players.set(playerId, player);
    return { ok: true, player };
  }

  public removePlayer(playerId: string): {
    removedPlayer: CoopPlayerInfo | null;
    dropCrateEvent: AuthorityStoreEvent | null;
    players: CoopPlayerInfo[];
  } {
    const player = this.players.get(playerId);
    if (!player) {
      return { removedPlayer: null, dropCrateEvent: null, players: this.getPlayers() };
    }
    this.players.delete(playerId);

    let dropCrateEvent: AuthorityStoreEvent | null = null;
    if (player.heldBox && player.heldBox.count > 0) {
      const droppedCrate: CoopCrateSnapshot = {
        id: `crate_p2p_${this.nextCrateSeq++}`,
        productId: player.heldBox.productId,
        count: player.heldBox.count,
        maxCount: player.heldBox.maxCount,
        x: Math.max(-6.2, Math.min(4.8, Number(player.x) || -4.5)),
        y: 0,
        z: Math.max(-5.2, Math.min(5.2, Number(player.z) || 4.0)),
        rotY: 0,
      };
      this.store.crates.push(droppedCrate);
      this.stateVersion += 1;
      dropCrateEvent = this.buildEventPayload(player.id, player.name, {
        kind: 'drop_crate',
        crate: droppedCrate,
      });
    }

    return {
      removedPlayer: player,
      dropCrateEvent,
      players: this.getPlayers(),
    };
  }

  public updatePlayerMove(
    playerId: string,
    x: number,
    y: number,
    z: number,
    yaw: number
  ): CoopPlayerInfo | null {
    const player = this.players.get(playerId);
    if (!player) return null;
    player.x = Number(x) || 0;
    player.y = Number(y) || 1.65;
    player.z = Number(z) || 0;
    player.yaw = Number(yaw) || 0;
    return player;
  }

  public applyCustomerTook(
    shelfIndex: number,
    slotIndex: number
  ): { productId: ProductId | null; count: number } | null {
    const slot = this.findOrCreateSlot(shelfIndex, slotIndex);
    if (!slot || !slot.productId || slot.count <= 0) return null;
    slot.count -= 1;
    if (slot.count <= 0) {
      slot.count = 0;
      slot.productId = null;
    }
    return { productId: slot.productId, count: slot.count };
  }

  public updateSimSnapshot(snap: CoopSimSnapshot) {
    this.sim = {
      minuteOfDay: Number(snap.minuteOfDay) || this.sim.minuteOfDay,
      isStoreClosing: Boolean(snap.isStoreClosing),
      storeRating: Number(snap.storeRating) || this.store.storeRating,
      activeCustomerId: snap.activeCustomerId ?? null,
      customers: Array.isArray(snap.customers) ? snap.customers : [],
      beltItems: Array.isArray(snap.beltItems) ? snap.beltItems : [],
      daySummary: snap.daySummary ?? null,
    };
    this.store.minuteOfDay = this.sim.minuteOfDay;
    this.store.isStoreClosing = this.sim.isStoreClosing;
    this.store.storeRating = this.sim.storeRating;
  }

  private findOrCreateSlot(shelfIndex: number, slotIndex: number): CoopShelfSlotSnapshot | null {
    const bayMeta = SHELF_BAYS_META[shelfIndex];
    const tier = this.store.shelfTiers[shelfIndex];
    if (!bayMeta || !tier) return null;
    const maxSlots = getShelfSlotCount(bayMeta.category, tier);
    if (slotIndex < 0 || slotIndex >= maxSlots) return null;

    let slot = this.store.shelfSlots.find(
      (s) => s.shelfIndex === shelfIndex && s.slotIndex === slotIndex
    );
    if (!slot) {
      slot = { shelfIndex, slotIndex, productId: null, count: 0 };
      this.store.shelfSlots.push(slot);
    }
    return slot;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private buildEventPayload(actorId: string, actorName: string, action: any): AuthorityStoreEvent {
    return {
      stateVersion: this.stateVersion,
      actorId,
      actorName,
      action,
      balance: this.store.balance,
      dayExpenses: this.store.dayExpenses,
      dayRevenue: this.store.dayRevenue,
      dayCustomersServed: this.store.dayCustomersServed,
      dayItemsSold: this.store.dayItemsSold,
      dayProductSales: { ...this.store.dayProductSales },
      players: this.getPlayers(),
    };
  }

  public applyAction(
    actorId: string,
    action: CoopStoreAction
  ): { ok: true; event: AuthorityStoreEvent } | { ok: false; reason: string } {
    const player = this.players.get(actorId);
    if (!player) {
      return { ok: false, reason: 'Pemain tidak ditemukan di room.' };
    }

    const store = this.store;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let resolvedAction: any = null;

    switch (action?.kind) {
      case 'order_box': {
        const pid = action.productId;
        const meta = PRODUCTS[pid];
        if (!meta) return { ok: false, reason: 'Produk tidak dikenal.' };
        const cost = store.wholesalePrices[pid] ?? meta.wholesaleBoxPrice;
        if (store.balance < cost) {
          return { ok: false, reason: 'Saldo tidak cukup untuk memesan stok ini!' };
        }
        store.balance -= cost;
        store.dayExpenses += cost;
        const crate: CoopCrateSnapshot = {
          id: `crate_p2p_${this.nextCrateSeq++}`,
          productId: pid,
          count: meta.itemsPerBox,
          maxCount: meta.itemsPerBox,
          x: Number(action.x) || -4.5,
          y: 0,
          z: Number(action.z) || 4.0,
          rotY: Number(action.rotY) || 0,
        };
        store.crates.push(crate);
        resolvedAction = { ...action, crate };
        break;
      }

      case 'pickup_crate': {
        if (player.heldBox) {
          return { ok: false, reason: 'Tangan kamu sedang membawa kotak!' };
        }
        const crateId = String(action.crateId || '');
        const idx = store.crates.findIndex((c) => c.id === crateId);
        if (idx === -1) {
          return { ok: false, reason: 'Kotak sudah diambil pemain lain!' };
        }
        const [crate] = store.crates.splice(idx, 1);
        player.heldBox = {
          productId: crate.productId,
          count: crate.count,
          maxCount: crate.maxCount,
        };
        resolvedAction = { kind: 'pickup_crate', crateId, crate };
        break;
      }

      case 'drop_crate': {
        if (!player.heldBox) {
          return { ok: false, reason: 'Tidak ada kotak di tangan.' };
        }
        const crate: CoopCrateSnapshot = {
          id: `crate_p2p_${this.nextCrateSeq++}`,
          productId: player.heldBox.productId,
          count: player.heldBox.count,
          maxCount: player.heldBox.maxCount,
          x: Number(action.x) || player.x,
          y: 0,
          z: Number(action.z) || player.z,
          rotY: Number(action.rotY) || 0,
        };
        player.heldBox = null;
        store.crates.push(crate);
        resolvedAction = { kind: 'drop_crate', crate };
        break;
      }

      case 'place_on_shelf': {
        if (!player.heldBox || player.heldBox.count <= 0) {
          return { ok: false, reason: 'Tidak ada barang di tangan.' };
        }
        const shelfIndex = Number(action.shelfIndex);
        const slotIndex = Number(action.slotIndex);
        const bayMeta = SHELF_BAYS_META[shelfIndex];
        const slot = this.findOrCreateSlot(shelfIndex, slotIndex);
        if (!bayMeta || !slot) {
          return { ok: false, reason: 'Slot rak tidak ditemukan.' };
        }
        const pid = player.heldBox.productId;
        const meta = PRODUCTS[pid];
        if (!meta || !canPlaceProductInShelfCategory(pid, bayMeta.category)) {
          return {
            ok: false,
            reason:
              bayMeta.category === 'fridge'
                ? `${meta?.shortName ?? 'Barang'} bukan minuman! Kulkas khusus semua jenis minuman.`
                : meta?.category === 'fridge'
                  ? `${meta.shortName} adalah minuman! Wajib ditaruh di Kulkas.`
                  : bayMeta.category === 'fruit'
                    ? `${meta?.shortName ?? 'Barang'} bukan buah! Taruh di Rak Umum.`
                    : `${meta?.shortName ?? 'Buah'} harus ditaruh di Rak Buah.`,
          };
        }
        if (slot.productId && slot.productId !== pid && slot.count > 0) {
          return { ok: false, reason: `Slot ini sudah berisi ${PRODUCTS[slot.productId].shortName}!` };
        }
        if (slot.count >= 6) {
          return { ok: false, reason: 'Slot rak ini sudah penuh (maks 6 pcs)!' };
        }
        slot.productId = pid;
        slot.count += 1;
        player.heldBox.count -= 1;
        if (player.heldBox.count <= 0) {
          player.heldBox = null;
        }
        resolvedAction = {
          kind: 'place_on_shelf',
          shelfIndex,
          slotIndex,
          productId: pid,
          slotCount: slot.count,
          remainingHeld: player.heldBox ? { ...player.heldBox } : null,
        };
        break;
      }

      case 'take_from_shelf': {
        const shelfIndex = Number(action.shelfIndex);
        const slotIndex = Number(action.slotIndex);
        const slot = this.findOrCreateSlot(shelfIndex, slotIndex);
        if (!slot || !slot.productId || slot.count <= 0) {
          return { ok: false, reason: 'Slot rak ini sudah kosong.' };
        }
        const pid = slot.productId;
        const meta = PRODUCTS[pid];
        if (player.heldBox) {
          if (player.heldBox.productId !== pid) {
            return {
              ok: false,
              reason: `Kotak di tangan berisi ${PRODUCTS[player.heldBox.productId].shortName}!`,
            };
          }
          if (player.heldBox.count >= player.heldBox.maxCount) {
            return {
              ok: false,
              reason: `Kotak sudah penuh (maks ${player.heldBox.maxCount} pcs)!`,
            };
          }
          player.heldBox.count += 1;
        } else {
          player.heldBox = {
            productId: pid,
            count: 1,
            maxCount: meta.itemsPerBox,
          };
        }
        slot.count -= 1;
        if (slot.count <= 0) {
          slot.count = 0;
          slot.productId = null;
        }
        resolvedAction = {
          kind: 'take_from_shelf',
          shelfIndex,
          slotIndex,
          productId: pid,
          slotCount: slot.count,
          nextHeld: player.heldBox ? { ...player.heldBox } : null,
        };
        break;
      }

      case 'set_price': {
        const pid = action.productId;
        const meta = PRODUCTS[pid];
        if (!meta) return { ok: false, reason: 'Produk tidak valid.' };
        const raw = Number(action.newPrice);
        const clamped = Math.max(meta.minPrice, Math.min(meta.maxPrice, Math.round(raw / 500) * 500));
        store.prices[pid] = clamped;
        resolvedAction = { kind: 'set_price', productId: pid, newPrice: clamped };
        break;
      }

      case 'buy_shelf': {
        const category: ShelfCategory =
          action.category === 'fruit'
            ? 'fruit'
            : action.category === 'fridge'
              ? 'fridge'
              : 'general';
        const tier = Number(action.tier) as ShelfTier;
        if (tier !== 1 && tier !== 2 && tier !== 3) {
          return { ok: false, reason: 'Tipe rak tidak valid.' };
        }
        if (category === 'fridge' && tier !== 1) {
          return { ok: false, reason: 'Tipe kulkas tidak valid.' };
        }
        const emptyBay = SHELF_BAYS_META.find(
          (b) => b.category === category && store.shelfTiers[b.index] === null
        );
        if (!emptyBay) {
          return { ok: false, reason: 'Semua lokasi rak sudah terisi!' };
        }
        const price = getShelfBuyPrice(category, tier);
        if (store.balance < price) {
          return { ok: false, reason: 'Saldo tidak cukup untuk membeli rak ini!' };
        }
        store.balance -= price;
        store.dayExpenses += price;
        store.shelfTiers[emptyBay.index] = tier;
        resolvedAction = { kind: 'buy_shelf', bayIndex: emptyBay.index, tier, category };
        break;
      }

      case 'upgrade_shelf': {
        const bayIndex = Number(action.bayIndex);
        const targetTier = Number(action.targetTier) as ShelfTier;
        const bayMeta = SHELF_BAYS_META[bayIndex];
        const currentTier = store.shelfTiers[bayIndex];
        if (
          !bayMeta ||
          bayMeta.category === 'fridge' ||
          !currentTier ||
          (targetTier !== 2 && targetTier !== 3) ||
          targetTier <= currentTier
        ) {
          return { ok: false, reason: 'Rak tidak dapat di-upgrade.' };
        }
        const cost =
          getShelfBuyPrice(bayMeta.category, targetTier) -
          getShelfBuyPrice(bayMeta.category, currentTier) +
          20000;
        if (store.balance < cost) {
          return { ok: false, reason: 'Saldo tidak cukup untuk upgrade rak ini!' };
        }
        store.balance -= cost;
        store.dayExpenses += cost;
        store.shelfTiers[bayIndex] = targetTier;
        resolvedAction = { kind: 'upgrade_shelf', bayIndex, targetTier, category: bayMeta.category };
        break;
      }

      case 'scan_item': {
        const idx = Number(action.itemIndex);
        const item = this.sim.beltItems[idx];
        if (!item || item.scanned) {
          return { ok: false, reason: 'Barang sudah dipindai!' };
        }
        item.scanned = true;
        item.targetX = Number(action.targetX) || item.targetX;
        item.targetY = Number(action.targetY) || item.targetY;
        item.targetZ = Number(action.targetZ) || item.targetZ;
        resolvedAction = {
          kind: 'scan_item',
          itemIndex: idx,
          targetX: item.targetX,
          targetY: item.targetY,
          targetZ: item.targetZ,
          allScanned: this.sim.beltItems.every((i) => i.scanned),
        };
        break;
      }

      case 'complete_checkout': {
        if (!this.sim.activeCustomerId || this.sim.beltItems.length === 0) {
          return { ok: false, reason: 'Transaksi sudah diselesaikan pemain lain!' };
        }
        if (!this.sim.beltItems.every((i) => i.scanned)) {
          return { ok: false, reason: 'Pindai semua barang terlebih dahulu!' };
        }
        const method = action.method === 'card' ? 'card' : 'cash';
        const total = this.sim.beltItems.reduce((acc, i) => acc + i.price, 0);
        store.balance += total;
        store.dayRevenue += total;
        store.dayCustomersServed += 1;
        store.dayItemsSold += this.sim.beltItems.length;
        this.sim.beltItems.forEach((item) => {
          store.dayProductSales[item.productId] =
            (store.dayProductSales[item.productId] ?? 0) + 1;
        });
        const completedCustomerId = this.sim.activeCustomerId;
        this.sim.beltItems = [];
        this.sim.activeCustomerId = null;
        resolvedAction = { kind: 'complete_checkout', method, total, completedCustomerId };
        break;
      }

      case 'toggle_door': {
        store.isStoreClosing = !store.isStoreClosing;
        this.sim.isStoreClosing = store.isStoreClosing;
        resolvedAction = { kind: 'toggle_door', isStoreClosing: store.isStoreClosing };
        break;
      }

      case 'toggle_fridge_door': {
        const bayIndex = Number(action.bayIndex);
        const bayMeta = SHELF_BAYS_META[bayIndex];
        if (!bayMeta || bayMeta.category !== 'fridge' || !store.shelfTiers[bayIndex]) {
          return { ok: false, reason: 'Kulkas tidak ditemukan.' };
        }
        resolvedAction = {
          kind: 'toggle_fridge_door',
          bayIndex,
          isOpen: Boolean(action.isOpen),
        };
        break;
      }

      case 'toggle_timescale': {
        store.timeScale = store.timeScale === 1 ? 3 : 1;
        resolvedAction = { kind: 'toggle_timescale', timeScale: store.timeScale };
        break;
      }

      case 'close_day': {
        if (this.sim.customers.length > 0 || this.sim.activeCustomerId) {
          return { ok: false, reason: 'Layani atau tunggu pelanggan yang masih di toko keluar dahulu!' };
        }
        store.isStoreClosing = true;
        this.sim.isStoreClosing = true;
        const installedCount = store.shelfTiers.filter((t) => t !== null).length;
        if (!store.dayOperatingCostCharged) {
          const opCost = 55000 + installedCount * 12000;
          store.dayOperatingCost = opCost;
          store.dayOperatingCostCharged = true;
          store.balance = Math.max(0, store.balance - opCost);
        }
        const netProfit = store.dayRevenue - store.dayExpenses - store.dayOperatingCost;
        const summary = {
          day: store.day,
          revenue: store.dayRevenue,
          expenses: store.dayExpenses,
          operatingCost: store.dayOperatingCost,
          netProfit,
          customersServed: store.dayCustomersServed,
          itemsSold: store.dayItemsSold,
          endingBalance: store.balance,
          storeRating: Number(store.storeRating.toFixed(1)),
          productSales: { ...store.dayProductSales },
        };
        const record: DailySalesRecord = {
          day: store.day,
          revenue: store.dayRevenue,
          expenses: store.dayExpenses,
          operatingCost: store.dayOperatingCost,
          netProfit,
          customersServed: store.dayCustomersServed,
          itemsSold: store.dayItemsSold,
          productSales: { ...store.dayProductSales },
        };
        const existingIdx = store.salesHistory.findIndex((r) => r.day === store.day);
        if (existingIdx !== -1) {
          store.salesHistory[existingIdx] = record;
        } else {
          store.salesHistory = [...store.salesHistory, record].slice(-14);
        }
        this.sim.daySummary = summary;
        resolvedAction = {
          kind: 'close_day',
          daySummary: summary,
          salesHistory: store.salesHistory,
          operatingCost: store.dayOperatingCost,
        };
        break;
      }

      case 'next_day': {
        store.day += 1;
        store.minuteOfDay = 480;
        store.isStoreClosing = false;
        store.timeScale = 1;
        store.dayRevenue = 0;
        store.dayExpenses = 0;
        store.dayOperatingCost = 0;
        store.dayOperatingCostCharged = false;
        store.dayCustomersServed = 0;
        store.dayItemsSold = 0;
        store.dayProductSales = createEmptyProductCounts();
        if (action.nextMarketPrices) store.marketPrices = { ...action.nextMarketPrices };
        if (action.nextWholesalePrices) store.wholesalePrices = { ...action.nextWholesalePrices };
        if (action.nextPrices) store.prices = { ...action.nextPrices };
        this.sim.minuteOfDay = 480;
        this.sim.isStoreClosing = false;
        this.sim.daySummary = null;
        resolvedAction = {
          kind: 'next_day',
          day: store.day,
          marketPrices: store.marketPrices,
          wholesalePrices: store.wholesalePrices,
          prices: store.prices,
        };
        break;
      }

      default:
        return { ok: false, reason: 'Aksi tidak dikenal.' };
    }

    this.stateVersion += 1;
    return {
      ok: true,
      event: this.buildEventPayload(player.id, player.name, resolvedAction),
    };
  }
}
