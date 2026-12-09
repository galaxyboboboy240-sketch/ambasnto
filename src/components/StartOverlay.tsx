import { useEffect, useState } from 'react';
import { Loader2, Maximize2, Minimize2, Play, UserPlus, Users } from 'lucide-react';
import { formatRupiah } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

interface StartOverlayProps {
  hasSavedProgress: boolean;
  savedDay: number;
  savedBalance: number;
  isTouchMode: boolean;
  initialRoomCode?: string;
  isFullscreen: boolean;
  canFullscreen: boolean;
  onToggleFullscreen: () => void;
  onStart: () => void;
  onHostCoop: (playerName: string) => Promise<{ ok: boolean; error?: string }>;
  onJoinCoop: (roomCode: string, playerName: string) => Promise<{ ok: boolean; error?: string }>;
}

const NAME_STORAGE_KEY = 'toko_segar_coop_player_name';

export function StartOverlay({
  hasSavedProgress,
  savedDay,
  savedBalance,
  isTouchMode,
  initialRoomCode = '',
  isFullscreen,
  canFullscreen,
  onToggleFullscreen,
  onStart,
  onHostCoop,
  onJoinCoop,
}: StartOverlayProps) {
  const [mode, setMode] = useState<'solo' | 'coop'>(() =>
    initialRoomCode.trim().length > 0 ? 'coop' : 'solo'
  );
  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem(NAME_STORAGE_KEY) || 'Pemain';
    } catch {
      return 'Pemain';
    }
  });
  const [roomCode, setRoomCode] = useState(() => initialRoomCode.trim().toUpperCase());
  const [busyAction, setBusyAction] = useState<'host' | 'join' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (initialRoomCode.trim().length > 0) {
      setMode('coop');
      setRoomCode(initialRoomCode.trim().toUpperCase());
    }
  }, [initialRoomCode]);

  const persistName = (name: string) => {
    try {
      localStorage.setItem(NAME_STORAGE_KEY, name.trim() || 'Pemain');
    } catch {
      // Ignore storage errors
    }
  };

  const handleHost = async () => {
    if (busyAction) return;
    setErrorMessage(null);
    setBusyAction('host');
    const finalName = playerName.trim() || 'Bos Toko';
    persistName(finalName);
    const res = await onHostCoop(finalName);
    if (!res.ok) {
      setErrorMessage(res.error || 'Gagal membuat room Co-op.');
      setBusyAction(null);
    }
  };

  const handleJoin = async () => {
    if (busyAction) return;
    setErrorMessage(null);
    const cleanCode = roomCode.trim().toUpperCase();
    if (cleanCode.length < 4) {
      setErrorMessage('Masukkan kode room dari temanmu (contoh: AB12C).');
      return;
    }
    setBusyAction('join');
    const finalName = playerName.trim() || 'Staf Toko';
    persistName(finalName);
    const res = await onJoinCoop(cleanCode, finalName);
    if (!res.ok) {
      setErrorMessage(res.error || 'Gagal bergabung ke room Co-op.');
      setBusyAction(null);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/80 p-3.5 sm:p-6 safe-overlay-bottom">
      <div className="max-h-[calc(100dvh-5.5rem)] sm:max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-stone-700/60 bg-stone-900 p-4 sm:p-8 text-stone-100 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-xs font-semibold tracking-wide text-emerald-400">
              SIMULASI SUPERMARKET FIRST-PERSON 3D
            </div>
            <h1 className="font-display mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Toko Segar 3D
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton compact />
            {canFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-800 px-3 py-1.5 text-xs font-semibold text-stone-200 transition-colors hover:bg-stone-700 hover:text-white whitespace-nowrap shrink-0"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5 text-sky-400" />
                    <span>Keluar Penuh</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Layar Penuh</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
        <p className="mt-2 text-xs sm:text-sm leading-relaxed text-stone-300">
          Kelola stok rak, atur harga jual, pindai belanjaan pelanggan di kasir, atau buka toko bareng teman secara real-time di mode Co-op Online.
        </p>

        {/* Mode Switcher */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-stone-800 bg-stone-950/70 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('solo');
              setErrorMessage(null);
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'solo'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-stone-400 hover:bg-stone-800/80 hover:text-stone-200'
            }`}
          >
            <Play className="h-3.5 w-3.5" />
            <span>Main Solo</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('coop');
              setErrorMessage(null);
            }}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              mode === 'coop'
                ? 'bg-sky-600 text-white shadow'
                : 'text-stone-400 hover:bg-stone-800/80 hover:text-stone-200'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Co-op Online</span>
          </button>
        </div>

        {mode === 'solo' ? (
          <>
            {isTouchMode ? (
              <div className="mt-4 grid grid-cols-2 gap-3 border-y border-stone-800 py-4 text-sm">
                <div>
                  <div className="font-semibold text-white">Analog Kiri</div>
                  <div className="text-xs text-stone-400">Berjalan di dalam toko</div>
                </div>
                <div>
                  <div className="font-semibold text-white">Geser Layar</div>
                  <div className="text-xs text-stone-400">Lihat sekeliling</div>
                </div>
                <div>
                  <div className="font-semibold text-white">Ketuk Objek / Tombol</div>
                  <div className="text-xs text-stone-400">Ambil, isi rak, pindai kasir</div>
                </div>
                <div>
                  <div className="font-semibold text-white">Tombol Menu</div>
                  <div className="text-xs text-stone-400">Jeda, tutup buku & reset</div>
                </div>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-3 border-y border-stone-800 py-4 text-sm">
                <div>
                  <div className="font-semibold text-white">W A S D</div>
                  <div className="text-xs text-stone-400">Berjalan di dalam toko</div>
                </div>
                <div>
                  <div className="font-semibold text-white">Mouse</div>
                  <div className="text-xs text-stone-400">Melihat sekeliling</div>
                </div>
                <div>
                  <div className="font-semibold text-white">Klik Kiri / R</div>
                  <div className="text-xs text-stone-400">Ambil kotak, isi/ambil rak, pindai kasir</div>
                </div>
                <div>
                  <div className="font-semibold text-white">Tombol E</div>
                  <div className="text-xs text-stone-400">Buka komputer atau ubah harga rak</div>
                </div>
                <div>
                  <div className="font-semibold text-white">G / Klik Kanan</div>
                  <div className="text-xs text-stone-400">Taruh kotak ke lantai</div>
                </div>
                <div>
                  <div className="font-semibold text-white">P / ESC</div>
                  <div className="text-xs text-stone-400">Buka menu jeda & reset toko</div>
                </div>
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-stone-400">
                {hasSavedProgress ? (
                  <span>
                    Progres tersimpan: Hari ke-{savedDay} ·{' '}
                    <span className="font-mono-num font-semibold text-emerald-400">
                      {formatRupiah(savedBalance)}
                    </span>
                  </span>
                ) : (
                  <span>
                    Modal awal:{' '}
                    <span className="font-mono-num font-semibold text-emerald-400">
                      Rp 500.000
                    </span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onStart}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{hasSavedProgress ? 'Lanjutkan Main' : 'Mulai Main'}</span>
              </button>
            </div>
          </>
        ) : (
          <div className="mt-4 space-y-4 border-t border-stone-800 pt-4">
            <div>
              <label
                htmlFor="coop-player-name"
                className="block text-xs font-semibold text-stone-300"
              >
                Nama Karakter Kamu
              </label>
              <input
                id="coop-player-name"
                type="text"
                maxLength={18}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Masukkan nama..."
                className="mt-1.5 w-full rounded-xl border border-stone-700 bg-stone-950 px-3.5 py-2.5 text-sm text-white placeholder:text-stone-500 focus:border-sky-500 focus:outline-none"
              />
            </div>

            {errorMessage && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-200">
                {errorMessage}
              </div>
            )}

            {/* Host Room Section */}
            <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-white">
                    Buka Room Toko Sendiri (Host)
                  </div>
                  <div className="mt-0.5 text-xs text-stone-400">
                    {hasSavedProgress
                      ? `Pakai progres Hari ke-${savedDay} (${formatRupiah(savedBalance)}) · maks 6 pemain`
                      : 'Mulai toko baru bersama hingga 6 teman'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleHost}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {busyAction === 'host' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Users className="h-4 w-4" />
                  )}
                  <span>{busyAction === 'host' ? 'Membuat...' : 'Buat Room'}</span>
                </button>
              </div>
            </div>

            {/* Join Room Section */}
            <div className="rounded-xl border border-stone-800 bg-stone-950/60 p-4">
              <div className="text-sm font-semibold text-white">
                Gabung ke Room Teman
              </div>
              <div className="mt-0.5 text-xs text-stone-400">
                Masukkan kode 5 huruf/angka dari Host toko.
              </div>
              <div className="mt-3 flex items-stretch gap-2">
                <input
                  type="text"
                  maxLength={8}
                  value={roomCode}
                  onChange={(e) => {
                    setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                    setErrorMessage(null);
                  }}
                  placeholder="KODE ROOM (cth: K7M2P)"
                  className="font-mono-num min-w-0 flex-1 rounded-xl border border-stone-700 bg-stone-900 px-3.5 py-2.5 text-sm font-bold uppercase tracking-widest text-sky-300 placeholder:font-sans placeholder:tracking-normal placeholder:font-normal placeholder:text-stone-500 focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={handleJoin}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {busyAction === 'join' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  <span>{busyAction === 'join' ? 'Masuk...' : 'Gabung'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
