import Peer, { DataConnection, util as peerUtil } from 'peerjs';
import {
  CoopPlayerInfo,
  CoopRole,
  CoopSimSnapshot,
  CoopStoreAction,
  CoopStoreSnapshot,
  HeldBoxState,
  ProductId,
} from '../types/game';
import { CoopRoomAuthority, generateRoomCode } from './coopAuthority';

export interface RoomJoinedPayload {
  roomCode: string;
  playerId: string;
  isHost: boolean;
  hostId: string;
  stateVersion: number;
  players: CoopPlayerInfo[];
  store: CoopStoreSnapshot;
  sim: CoopSimSnapshot;
}

export interface StoreEventPayload {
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
  players?: CoopPlayerInfo[];
}

export interface MultiplayerCallbacks {
  onJoined: (payload: RoomJoinedPayload) => void;
  onRoomError: (message: string) => void;
  onPlayerJoined: (player: CoopPlayerInfo, players: CoopPlayerInfo[]) => void;
  onPlayerLeft: (payload: {
    playerId: string;
    playerName: string;
    hostId: string;
    promotedHostId: string | null;
    players: CoopPlayerInfo[];
  }) => void;
  onPlayerMoved: (payload: {
    playerId: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    heldBox: HeldBoxState | null;
  }) => void;
  onStoreEvent: (payload: StoreEventPayload) => void;
  onStoreRejected: (reason: string) => void;
  onSimCustomerTook: (payload: {
    shelfIndex: number;
    slotIndex: number;
    productId: ProductId | null;
    count: number;
  }) => void;
  onSimSnapshot: (snapshot: CoopSimSnapshot) => void;
  onConnectionChange: (connected: boolean) => void;
}

type TransportMode = 'ws' | 'p2p';

const PEER_PREFIX = 'tokosegar3d-';
const EXTRA_STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];
const VOLATILE_BACKPRESSURE_LIMIT = 65536;

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private peer: Peer | null = null;
  private hostConnections = new Map<string, { playerId: string | null; conn: DataConnection }>();
  private guestConn: DataConnection | null = null;
  private authority: CoopRoomAuthority | null = null;
  private transportMode: TransportMode | null = null;
  private transportDetectPromise: Promise<TransportMode> | null = null;

  private callbacks: MultiplayerCallbacks;
  private role: CoopRole = 'solo';
  private roomCode: string | null = null;
  private playerId: string | null = null;
  private playerName = 'Pemain';
  private pendingCreateStore: CoopStoreSnapshot | null = null;
  private pendingJoinCode: string | null = null;
  private lastMoveSentAt = 0;
  private lastSentX = Number.NaN;
  private lastSentY = Number.NaN;
  private lastSentZ = Number.NaN;
  private lastSentYaw = Number.NaN;
  private manualDisconnect = false;
  private reconnectTimer: number | null = null;
  private connectTimeoutTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private lastPongAt = 0;
  private p2pReconnectAttempts = 0;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;

    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this.handleWindowUnload);
      window.addEventListener('beforeunload', this.handleWindowUnload);
    }
  }

  private handleWindowUnload = () => {
    if (this.isActiveCoop()) {
      this.leaveRoom();
    }
  };

  public getRole(): CoopRole {
    return this.role;
  }

  public getRoomCode(): string | null {
    return this.roomCode;
  }

  public getPlayerId(): string | null {
    return this.playerId;
  }

  public getPlayerName(): string {
    return this.playerName;
  }

  public isConnected(): boolean {
    if (this.transportMode === 'p2p') {
      if (this.role === 'host') {
        return this.peer !== null && !this.peer.destroyed;
      }
      if (this.role === 'guest') {
        return this.guestConn !== null && this.guestConn.open;
      }
      return false;
    }
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public isActiveCoop(): boolean {
    return this.role !== 'solo' && this.roomCode !== null;
  }

  private getConfiguredWsUrl(): string {
    const raw = (import.meta.env.VITE_WS_URL || '').trim();
    if (!raw) return '';

    let normalized = raw;
    if (normalized.startsWith('https://')) {
      normalized = 'wss://' + normalized.slice('https://'.length);
    } else if (normalized.startsWith('http://')) {
      normalized = 'ws://' + normalized.slice('http://'.length);
    } else if (!normalized.startsWith('wss://') && !normalized.startsWith('ws://')) {
      const isLocal = normalized.startsWith('localhost') || normalized.startsWith('127.0.0.1');
      normalized = `${isLocal ? 'ws' : 'wss'}://${normalized}`;
    }

    try {
      const url = new URL(normalized);
      if (!url.pathname || url.pathname === '/') {
        url.pathname = '/ws';
      }
      return url.toString();
    } catch {
      return normalized.endsWith('/ws') ? normalized : `${normalized.replace(/\/+$/, '')}/ws`;
    }
  }

  private getWsUrl(): string {
    const configured = this.getConfiguredWsUrl();
    if (configured) return configured;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  private async resolveTransport(): Promise<TransportMode> {
    if (this.transportMode) return this.transportMode;
    if (this.getConfiguredWsUrl()) {
      this.transportMode = 'ws';
      return 'ws';
    }
    if (this.transportDetectPromise) {
      return this.transportDetectPromise;
    }

    this.transportDetectPromise = (async () => {
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 900);
        const res = await fetch('/api/health', {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = (await res.json()) as { ok?: boolean };
          if (data && data.ok === true) {
            this.transportMode = 'ws';
            return 'ws';
          }
        }
      } catch {
        // Static hosting (e.g. Netlify) without Node backend
      }
      this.transportMode = 'p2p';
      return 'p2p';
    })();

    return this.transportDetectPromise;
  }

  // ==================== WEBSOCKET TRANSPORT ====================

  private connectSocket(onOpenPayload: () => void) {
    this.clearTimers();
    this.manualDisconnect = false;
    this.cleanupConnectionsOnly();

    const ws = new WebSocket(this.getWsUrl());
    this.ws = ws;

    ws.onopen = () => {
      this.callbacks.onConnectionChange(true);
      onOpenPayload();
    };

    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      this.handleIncomingServerMessage(msg);
    };

    ws.onclose = () => {
      this.callbacks.onConnectionChange(false);
      if (!this.manualDisconnect && this.roomCode && this.role !== 'solo') {
        const codeToRejoin = this.roomCode;
        this.reconnectTimer = window.setTimeout(() => {
          if (!this.manualDisconnect && codeToRejoin) {
            this.joinRoom(codeToRejoin, this.playerName);
          }
        }, 1800);
      }
    };

    ws.onerror = () => {
      if (!this.roomCode) {
        this.callbacks.onRoomError('Gagal menghubungi server multiplayer.');
      }
    };
  }

  private handleIncomingServerMessage(msg: Record<string, unknown>) {
    const type = String(msg.type || '');
    switch (type) {
      case 'room:joined': {
        const payload = msg as unknown as RoomJoinedPayload;
        this.roomCode = payload.roomCode;
        this.playerId = payload.playerId;
        this.role = payload.isHost ? 'host' : 'guest';
        this.pendingCreateStore = null;
        this.pendingJoinCode = null;
        this.p2pReconnectAttempts = 0;
        this.callbacks.onJoined(payload);
        break;
      }
      case 'room:error': {
        this.callbacks.onRoomError(String(msg.message || 'Gagal terhubung ke room.'));
        break;
      }
      case 'player:joined': {
        this.callbacks.onPlayerJoined(
          msg.player as CoopPlayerInfo,
          msg.players as CoopPlayerInfo[]
        );
        break;
      }
      case 'player:left': {
        const leftPayload = msg as unknown as {
          playerId: string;
          playerName: string;
          hostId: string;
          promotedHostId: string | null;
          players: CoopPlayerInfo[];
        };
        if (leftPayload.promotedHostId && leftPayload.promotedHostId === this.playerId) {
          this.role = 'host';
        }
        this.callbacks.onPlayerLeft(leftPayload);
        break;
      }
      case 'player:moved': {
        this.callbacks.onPlayerMoved(
          msg as unknown as {
            playerId: string;
            x: number;
            y: number;
            z: number;
            yaw: number;
            heldBox: HeldBoxState | null;
          }
        );
        break;
      }
      case 'store:event': {
        this.callbacks.onStoreEvent(msg as unknown as StoreEventPayload);
        break;
      }
      case 'store:rejected': {
        this.callbacks.onStoreRejected(String(msg.reason || 'Aksi ditolak server.'));
        break;
      }
      case 'sim:customer_took': {
        this.callbacks.onSimCustomerTook(
          msg as unknown as {
            shelfIndex: number;
            slotIndex: number;
            productId: ProductId | null;
            count: number;
          }
        );
        break;
      }
      case 'sim:snapshot': {
        if (msg.snapshot) {
          this.callbacks.onSimSnapshot(msg.snapshot as CoopSimSnapshot);
        }
        break;
      }
    }
  }

  // ==================== PEERJS WEBRTC P2P TRANSPORT (NETLIFY) ====================

  private createPeerInstance(peerId?: string): Peer {
    const defaultServers = (peerUtil?.defaultConfig?.iceServers ?? []) as RTCIceServer[];
    const options = {
      debug: 0,
      secure: window.location.protocol === 'https:',
      config: {
        ...peerUtil?.defaultConfig,
        iceServers: [...defaultServers, ...EXTRA_STUN_SERVERS],
      },
    };
    return peerId ? new Peer(peerId, options) : new Peer(options);
  }

  private isChannelCongested(conn: DataConnection): boolean {
    const dc = (conn as unknown as { dataChannel?: RTCDataChannel }).dataChannel;
    return dc !== undefined && dc.bufferedAmount > VOLATILE_BACKPRESSURE_LIMIT;
  }

  private sendPeerJson(conn: DataConnection, payload: unknown, volatile = false) {
    if (!conn.open) return;
    if (volatile && this.isChannelCongested(conn)) return;
    try {
      conn.send(payload);
    } catch {
      // Ignore send errors on closing channel
    }
  }

  private broadcastP2P(payload: unknown, excludePeerConnId?: string, volatile = false) {
    this.hostConnections.forEach((entry, connKey) => {
      if (excludePeerConnId && connKey === excludePeerConnId) return;
      if (entry.playerId && entry.conn.open) {
        this.sendPeerJson(entry.conn, payload, volatile);
      }
    });
  }

  private startHostP2P(playerName: string, store: CoopStoreSnapshot, attempt = 0) {
    this.clearTimers();
    this.manualDisconnect = false;
    this.cleanupConnectionsOnly();

    if (attempt >= 5) {
      this.callbacks.onRoomError('Gagal membuat kode room unik. Silakan coba lagi.');
      return;
    }

    const code = generateRoomCode();
    const peerId = `${PEER_PREFIX}${code}`;
    let opened = false;

    const peer = this.createPeerInstance(peerId);
    this.peer = peer;

    this.connectTimeoutTimer = window.setTimeout(() => {
      if (!opened && this.peer === peer) {
        this.cleanupConnectionsOnly();
        this.callbacks.onRoomError(
          'Koneksi ke server sinyal Co-op timeout. Periksa koneksi internetmu lalu coba lagi.'
        );
      }
    }, 12000);

    peer.on('open', () => {
      if (this.peer !== peer) return;
      opened = true;
      this.clearConnectTimeout();

      const authority = new CoopRoomAuthority(code, playerName, store);
      this.authority = authority;
      this.roomCode = code;
      this.playerId = authority.hostId;
      this.role = 'host';
      this.pendingCreateStore = null;

      this.callbacks.onConnectionChange(true);
      this.callbacks.onJoined({
        roomCode: code,
        playerId: authority.hostId,
        isHost: true,
        hostId: authority.hostId,
        stateVersion: authority.stateVersion,
        players: authority.getPlayers(),
        store: authority.store,
        sim: authority.sim,
      });
    });

    peer.on('connection', (conn) => {
      if (this.peer !== peer || !this.authority) {
        conn.close();
        return;
      }
      this.attachHostGuestConnection(conn);
    });

    peer.on('disconnected', () => {
      if (!this.manualDisconnect && this.peer === peer && !peer.destroyed) {
        try {
          peer.reconnect();
        } catch {
          // Ignore reconnect error
        }
      }
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      if (err.type === 'unavailable-id' && !opened) {
        this.cleanupConnectionsOnly();
        this.startHostP2P(playerName, store, attempt + 1);
        return;
      }
      if (!opened) {
        this.clearConnectTimeout();
        this.cleanupConnectionsOnly();
        this.callbacks.onRoomError(
          'Gagal membuka room Co-op Online. Pastikan koneksi internet aktif dan coba lagi.'
        );
      }
    });
  }

  private attachHostGuestConnection(conn: DataConnection) {
    const connKey = conn.connectionId || `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.hostConnections.set(connKey, { playerId: null, conn });

    const cleanupGuest = () => {
      const entry = this.hostConnections.get(connKey);
      if (!entry) return;
      this.hostConnections.delete(connKey);

      if (!entry.playerId || !this.authority) return;
      const removed = this.authority.removePlayer(entry.playerId);
      if (!removed.removedPlayer) return;

      if (removed.dropCrateEvent) {
        this.broadcastP2P({
          type: 'store:event',
          ...removed.dropCrateEvent,
        });
        this.callbacks.onStoreEvent(removed.dropCrateEvent);
      }

      const leftPayload = {
        playerId: removed.removedPlayer.id,
        playerName: removed.removedPlayer.name,
        hostId: this.authority.hostId,
        promotedHostId: null,
        players: removed.players,
      };
      this.broadcastP2P({ type: 'player:left', ...leftPayload });
      this.callbacks.onPlayerLeft(leftPayload);
    };

    const monitorIceState = () => {
      const pc = (conn as unknown as { peerConnection?: RTCPeerConnection }).peerConnection;
      if (!pc) return;
      pc.addEventListener('iceconnectionstatechange', () => {
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
          cleanupGuest();
        }
      });
    };

    conn.on('open', () => {
      monitorIceState();
    });

    conn.on('data', (raw) => {
      if (!this.authority || !raw || typeof raw !== 'object') return;
      const msg = raw as Record<string, unknown>;
      const type = String(msg.type || '');

      if (type === 'ping') {
        this.sendPeerJson(conn, { type: 'pong' });
        return;
      }

      if (type === 'room:join') {
        const guestName = String(msg.playerName || 'Staf Toko');
        const res = this.authority.addGuest(guestName);
        if (!res.ok) {
          this.sendPeerJson(conn, { type: 'room:error', message: res.reason });
          window.setTimeout(() => {
            try {
              conn.close();
            } catch {
              // Ignore
            }
          }, 150);
          return;
        }

        const entry = this.hostConnections.get(connKey);
        if (entry) entry.playerId = res.player.id;

        const players = this.authority.getPlayers();
        this.sendPeerJson(conn, {
          type: 'room:joined',
          roomCode: this.authority.code,
          playerId: res.player.id,
          isHost: false,
          hostId: this.authority.hostId,
          stateVersion: this.authority.stateVersion,
          players,
          store: this.authority.store,
          sim: this.authority.sim,
        });

        this.broadcastP2P(
          {
            type: 'player:joined',
            player: res.player,
            players,
          },
          connKey
        );
        this.callbacks.onPlayerJoined(res.player, players);
        return;
      }

      const entry = this.hostConnections.get(connKey);
      const guestId = entry?.playerId;
      if (!guestId) return;

      if (type === 'room:leave') {
        cleanupGuest();
        try {
          conn.close();
        } catch {
          // Ignore
        }
        return;
      }

      if (type === 'player:move') {
        const updated = this.authority.updatePlayerMove(
          guestId,
          Number(msg.x) || 0,
          Number(msg.y) || 1.65,
          Number(msg.z) || 0,
          Number(msg.yaw) || 0
        );
        if (!updated) return;
        const movePayload = {
          playerId: updated.id,
          x: updated.x,
          y: updated.y,
          z: updated.z,
          yaw: updated.yaw,
          heldBox: updated.heldBox,
        };
        this.broadcastP2P({ type: 'player:moved', ...movePayload }, connKey, true);
        this.callbacks.onPlayerMoved(movePayload);
        return;
      }

      if (type === 'store:action') {
        const res = this.authority.applyAction(guestId, msg.action as CoopStoreAction);
        if (!res.ok) {
          this.sendPeerJson(conn, { type: 'store:rejected', reason: res.reason });
          return;
        }
        this.broadcastP2P({ type: 'store:event', ...res.event });
        this.callbacks.onStoreEvent(res.event);
      }
    });

    conn.on('close', cleanupGuest);
    conn.on('error', cleanupGuest);
  }

  private startGuestP2P(roomCode: string, playerName: string) {
    this.clearTimers();
    this.manualDisconnect = false;
    this.cleanupConnectionsOnly();

    const cleanCode = roomCode.trim().toUpperCase();
    const targetPeerId = `${PEER_PREFIX}${cleanCode}`;
    let joined = false;

    const peer = this.createPeerInstance();
    this.peer = peer;

    this.connectTimeoutTimer = window.setTimeout(() => {
      if (!joined && this.peer === peer) {
        this.cleanupConnectionsOnly();
        this.callbacks.onRoomError(
          `Tidak dapat terhubung ke room "${cleanCode}". Pastikan Host masih aktif di dalam toko.`
        );
      }
    }, 14000);

    peer.on('open', () => {
      if (this.peer !== peer) return;
      const conn = peer.connect(targetPeerId, {
        reliable: true,
        serialization: 'json',
      });
      this.guestConn = conn;

      conn.on('open', () => {
        if (this.guestConn !== conn) return;
        this.lastPongAt = Date.now();
        this.sendPeerJson(conn, {
          type: 'room:join',
          roomCode: cleanCode,
          playerName,
        });

        this.heartbeatTimer = window.setInterval(() => {
          if (this.guestConn !== conn || !conn.open) return;
          if (Date.now() - this.lastPongAt > 12000) {
            try {
              conn.close();
            } catch {
              // Ignore
            }
            return;
          }
          this.sendPeerJson(conn, { type: 'ping' }, true);
        }, 4000);

        const pc = (conn as unknown as { peerConnection?: RTCPeerConnection }).peerConnection;
        if (pc) {
          pc.addEventListener('iceconnectionstatechange', () => {
            if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
              try {
                conn.close();
              } catch {
                // Ignore
              }
            }
          });
        }
      });

      conn.on('data', (raw) => {
        if (!raw || typeof raw !== 'object') return;
        const msg = raw as Record<string, unknown>;
        this.lastPongAt = Date.now();
        if (msg.type === 'pong') return;

        if (msg.type === 'room:joined') {
          joined = true;
          this.clearConnectTimeout();
          this.callbacks.onConnectionChange(true);
        } else if (msg.type === 'room:error') {
          joined = true;
          this.clearConnectTimeout();
          this.manualDisconnect = true;
        }
        this.handleIncomingServerMessage(msg);
      });

      conn.on('close', () => {
        if (this.guestConn !== conn) return;
        this.clearHeartbeat();
        this.callbacks.onConnectionChange(false);

        if (!joined && !this.manualDisconnect) {
          this.clearConnectTimeout();
          this.cleanupConnectionsOnly();
          this.callbacks.onRoomError(
            `Koneksi ke room "${cleanCode}" terputus sebelum masuk.`
          );
          return;
        }

        if (!this.manualDisconnect && this.roomCode && this.role === 'guest') {
          if (this.p2pReconnectAttempts >= 4) {
            this.callbacks.onRoomError('Koneksi ke Host room terputus.');
            return;
          }
          this.p2pReconnectAttempts += 1;
          const codeToRejoin = this.roomCode;
          this.reconnectTimer = window.setTimeout(() => {
            if (!this.manualDisconnect && codeToRejoin) {
              this.startGuestP2P(codeToRejoin, this.playerName);
            }
          }, 1800);
        }
      });

      conn.on('error', () => {
        if (!joined && this.guestConn === conn) {
          this.clearConnectTimeout();
          this.cleanupConnectionsOnly();
          this.callbacks.onRoomError(`Gagal menghubungi room "${cleanCode}".`);
        }
      });
    });

    peer.on('error', (err) => {
      if (this.peer !== peer) return;
      if (err.type === 'peer-unavailable') {
        this.clearConnectTimeout();
        this.cleanupConnectionsOnly();
        this.callbacks.onRoomError(
          `Room "${cleanCode}" tidak ditemukan atau Host sudah tutup.`
        );
        return;
      }
      if (!joined) {
        this.clearConnectTimeout();
        this.cleanupConnectionsOnly();
        this.callbacks.onRoomError(
          `Gagal terhubung ke room "${cleanCode}". Periksa kode dan jaringanmu.`
        );
      }
    });
  }

  // ==================== SHARED LIFECYCLE & ACTIONS ====================

  private clearReconnectTimer() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private clearConnectTimeout() {
    if (this.connectTimeoutTimer !== null) {
      window.clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
  }

  private clearHeartbeat() {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private clearTimers() {
    this.clearReconnectTimer();
    this.clearConnectTimeout();
    this.clearHeartbeat();
  }

  private cleanupConnectionsOnly() {
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }

    this.hostConnections.forEach((entry) => {
      try {
        entry.conn.close();
      } catch {
        // Ignore
      }
    });
    this.hostConnections.clear();

    if (this.guestConn) {
      try {
        this.guestConn.close();
      } catch {
        // Ignore
      }
      this.guestConn = null;
    }

    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Ignore
      }
      this.peer = null;
    }
    this.lastSentX = Number.NaN;
    this.lastSentY = Number.NaN;
    this.lastSentZ = Number.NaN;
    this.lastSentYaw = Number.NaN;
  }

  public createRoom(playerName: string, store: CoopStoreSnapshot) {
    this.playerName = playerName.trim() || 'Bos Toko';
    this.pendingCreateStore = store;
    this.pendingJoinCode = null;
    this.p2pReconnectAttempts = 0;

    void this.resolveTransport().then((mode) => {
      if (mode === 'ws') {
        this.connectSocket(() => {
          this.sendRaw({
            type: 'room:create',
            playerName: this.playerName,
            store: this.pendingCreateStore,
          });
        });
      } else {
        this.startHostP2P(this.playerName, store);
      }
    });
  }

  public joinRoom(roomCode: string, playerName: string) {
    this.playerName = playerName.trim() || 'Staf Toko';
    this.pendingJoinCode = roomCode.trim().toUpperCase();
    this.pendingCreateStore = null;
    this.p2pReconnectAttempts = 0;

    void this.resolveTransport().then((mode) => {
      if (mode === 'ws') {
        this.connectSocket(() => {
          this.sendRaw({
            type: 'room:join',
            roomCode: this.pendingJoinCode,
            playerName: this.playerName,
          });
        });
      } else {
        this.startGuestP2P(this.pendingJoinCode || roomCode, this.playerName);
      }
    });
  }

  public leaveRoom() {
    this.manualDisconnect = true;
    this.clearTimers();

    if (this.transportMode === 'ws' && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendRaw({ type: 'room:leave' });
    } else if (this.transportMode === 'p2p' && this.role === 'guest' && this.guestConn?.open) {
      this.sendPeerJson(this.guestConn, { type: 'room:leave' });
    }

    this.cleanupConnectionsOnly();
    this.authority = null;
    this.role = 'solo';
    this.roomCode = null;
    this.playerId = null;
    this.callbacks.onConnectionChange(false);
  }

  public sendMove(x: number, y: number, z: number, yaw: number) {
    if (!this.isConnected() || this.role === 'solo') return;
    const now = performance.now();
    if (now - this.lastMoveSentAt < 55) return; // ~18 Hz

    const nx = Number(x.toFixed(3));
    const ny = Number(y.toFixed(3));
    const nz = Number(z.toFixed(3));
    const nyaw = Number(yaw.toFixed(3));
    if (
      Math.abs(nx - this.lastSentX) < 0.002 &&
      Math.abs(ny - this.lastSentY) < 0.002 &&
      Math.abs(nz - this.lastSentZ) < 0.002 &&
      Math.abs(nyaw - this.lastSentYaw) < 0.002
    ) {
      return;
    }
    this.lastMoveSentAt = now;
    this.lastSentX = nx;
    this.lastSentY = ny;
    this.lastSentZ = nz;
    this.lastSentYaw = nyaw;

    if (this.transportMode === 'p2p') {
      if (this.role === 'host' && this.authority && this.playerId) {
        const updated = this.authority.updatePlayerMove(this.playerId, nx, ny, nz, nyaw);
        if (!updated) return;
        this.broadcastP2P(
          {
            type: 'player:moved',
            playerId: updated.id,
            x: updated.x,
            y: updated.y,
            z: updated.z,
            yaw: updated.yaw,
            heldBox: updated.heldBox,
          },
          undefined,
          true
        );
      } else if (this.role === 'guest' && this.guestConn?.open) {
        this.sendPeerJson(
          this.guestConn,
          { type: 'player:move', x: nx, y: ny, z: nz, yaw: nyaw },
          true
        );
      }
      return;
    }

    this.sendRaw({
      type: 'player:move',
      x: nx,
      y: ny,
      z: nz,
      yaw: nyaw,
    });
  }

  public sendAction(action: CoopStoreAction): boolean {
    if (!this.isConnected() || this.role === 'solo') return false;

    if (this.transportMode === 'p2p') {
      if (this.role === 'host' && this.authority && this.playerId) {
        const res = this.authority.applyAction(this.playerId, action);
        if (!res.ok) {
          queueMicrotask(() => this.callbacks.onStoreRejected(res.reason));
          return true;
        }
        this.broadcastP2P({ type: 'store:event', ...res.event });
        queueMicrotask(() => this.callbacks.onStoreEvent(res.event));
        return true;
      }
      if (this.role === 'guest' && this.guestConn?.open) {
        this.sendPeerJson(this.guestConn, { type: 'store:action', action });
        return true;
      }
      return false;
    }

    this.sendRaw({ type: 'store:action', action });
    return true;
  }

  public sendCustomerTook(shelfIndex: number, slotIndex: number) {
    if (!this.isConnected() || this.role !== 'host') return;

    if (this.transportMode === 'p2p' && this.authority) {
      const updated = this.authority.applyCustomerTook(shelfIndex, slotIndex);
      if (!updated) return;
      this.broadcastP2P({
        type: 'sim:customer_took',
        shelfIndex,
        slotIndex,
        productId: updated.productId,
        count: updated.count,
      });
      return;
    }

    this.sendRaw({ type: 'sim:customer_took', shelfIndex, slotIndex });
  }

  public sendSimSnapshot(snapshot: CoopSimSnapshot) {
    if (!this.isConnected() || this.role !== 'host') return;

    if (this.transportMode === 'p2p' && this.authority) {
      this.authority.updateSimSnapshot(snapshot);
      this.broadcastP2P({ type: 'sim:snapshot', snapshot }, undefined, true);
      return;
    }

    this.sendRaw({ type: 'sim:snapshot', snapshot });
  }

  public dispose() {
    this.leaveRoom();
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this.handleWindowUnload);
      window.removeEventListener('beforeunload', this.handleWindowUnload);
    }
  }

  private sendRaw(payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }
}
