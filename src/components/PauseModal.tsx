import { useState } from 'react';
import { Check, Copy, DoorClosed, Link2, LogOut, Maximize2, Minimize2, Monitor, Music, Play, RotateCcw, Users, X } from 'lucide-react';
import { CoopStateHud, GraphicsQuality, formatGameTime, formatRupiah } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';

interface PauseModalProps {
  day: number;
  minuteOfDay: number;
  balance: number;
  storeRating: number;
  activeCustomersCount: number;
  musicEnabled: boolean;
  graphicsQuality: GraphicsQuality;
  isFullscreen: boolean;
  canFullscreen: boolean;
  coop: CoopStateHud;
  onToggleMusic: () => void;
  onToggleFullscreen: () => void;
  onChangeGraphicsQuality: (quality: GraphicsQuality) => void;
  onResume: () => void;
  onCloseDayEarly: () => void;
  onResetStore: () => void;
  onLeaveCoop: () => void;
}

const QUALITY_OPTIONS: { id: GraphicsQuality; label: string; hint: string }[] = [
  { id: 'low', label: 'Ringan', hint: 'FPS tinggi, hemat baterai' },
  { id: 'medium', label: 'Seimbang', hint: 'Tajam & lancar di HP' },
  { id: 'high', label: 'Tajam HD', hint: 'Bayangan & refleksi penuh' },
];

export function PauseModal({
  day,
  minuteOfDay,
  balance,
  storeRating,
  activeCustomersCount,
  musicEnabled,
  graphicsQuality,
  isFullscreen,
  canFullscreen,
  coop,
  onToggleMusic,
  onToggleFullscreen,
  onChangeGraphicsQuality,
  onResume,
  onCloseDayEarly,
  onResetStore,
  onLeaveCoop,
}: PauseModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const handleCopy = async (kind: 'code' | 'link') => {
    if (!coop.roomCode) return;
    const text =
      kind === 'code'
        ? coop.roomCode
        : `${window.location.origin}${window.location.pathname}?room=${coop.roomCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const activeQualityHint = QUALITY_OPTIONS.find((q) => q.id === graphicsQuality)?.hint;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/80 p-3 sm:p-4 safe-overlay-bottom">
      <div className="max-h-[calc(100dvh-5.5rem)] sm:max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-stone-700/70 bg-stone-900 p-5 sm:p-7 text-stone-100 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className={`text-xs font-semibold ${coop.enabled ? 'text-sky-400' : 'text-emerald-400'}`}>
              {coop.enabled
                ? `ROOM CO-OP · ${coop.role === 'host' ? 'HOST TOKO' : 'STAF TOKO'}`
                : 'PROGRES TERSIMPAN OTOMATIS'}
            </div>
            <h2 className="font-display mt-1 text-2xl font-bold text-white">
              Menu Jeda
            </h2>
          </div>
          <button
            type="button"
            onClick={onResume}
            aria-label="Tutup menu jeda"
            className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-2.5 border-y border-stone-800 py-4 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-stone-400">Hari & Jam</span>
            <span className="font-mono-num font-semibold text-white">
              Hari ke-{day} · {formatGameTime(minuteOfDay)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-400">Saldo Toko</span>
            <span className="font-mono-num font-semibold text-emerald-400">
              {formatRupiah(balance)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-stone-400">Rating Toko</span>
            <span className="font-mono-num font-semibold text-amber-300">
              ★ {storeRating.toFixed(1)} / 5.0
            </span>
          </div>
        </div>

        {coop.enabled && coop.roomCode && (
          <div className="mt-4 rounded-xl border border-sky-500/30 bg-stone-950/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-sky-400" />
                <span className="text-xs font-semibold text-stone-300">Kode Room:</span>
                <span className="font-mono-num text-sm font-bold tracking-widest text-sky-300">
                  {coop.roomCode}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopy('code')}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1 text-xs font-medium text-stone-200 hover:bg-stone-700 whitespace-nowrap shrink-0"
                >
                  {copiedType === 'code' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedType === 'code' ? 'Disalin' : 'Kode'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('link')}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-stone-700 bg-stone-800 px-2.5 py-1 text-xs font-medium text-stone-200 hover:bg-stone-700 whitespace-nowrap shrink-0"
                >
                  {copiedType === 'link' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedType === 'link' ? 'Link Disalin' : 'Link'}</span>
                </button>
              </div>
            </div>

            <div className="mt-3 space-y-1.5 border-t border-stone-800 pt-2.5">
              {coop.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between text-xs text-stone-200"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="truncate font-medium">
                      {p.name}
                      {p.id === coop.playerId ? ' (Kamu)' : ''}
                    </span>
                  </div>
                  <span
                    className={`font-medium shrink-0 ${
                      p.isHost ? 'text-amber-300' : 'text-stone-400'
                    }`}
                  >
                    {p.isHost ? 'Host' : 'Staf'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 rounded-xl border border-stone-800 bg-stone-950/60 p-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-stone-200">
              <Monitor className="h-3.5 w-3.5 text-emerald-400" />
              <span>Kualitas Grafis</span>
            </span>
            {activeQualityHint && (
              <span className="text-[11px] text-stone-400">{activeQualityHint}</span>
            )}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {QUALITY_OPTIONS.map((opt) => {
              const active = graphicsQuality === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeGraphicsQuality(opt.id)}
                  className={`min-h-[38px] rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-emerald-500/60 bg-emerald-600/20 text-emerald-300'
                      : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Lanjutkan Main</span>
          </button>

          <button
            type="button"
            onClick={onToggleMusic}
            className={`flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
              musicEnabled
                ? 'border-emerald-500/40 bg-emerald-600/15 text-emerald-300 hover:bg-emerald-600/25'
                : 'border-stone-700 bg-stone-800 text-stone-300 hover:bg-stone-700'
            }`}
          >
            <Music className="h-4 w-4" />
            <span>{musicEnabled ? 'Musik Latar: Aktif (Matikan)' : 'Musik Latar: Mati (Nyalakan)'}</span>
          </button>

          {canFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-stone-700 bg-stone-800 px-5 py-2.5 text-sm font-semibold text-stone-100 transition-colors hover:bg-stone-700 whitespace-nowrap shrink-0"
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-4 w-4 text-sky-400" />
                  <span>Keluar Mode Layar Penuh</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4 text-emerald-400" />
                  <span>Mode Layar Penuh (Sembunyikan Link)</span>
                </>
              )}
            </button>
          )}

          <PWAInstallButton />

          {activeCustomersCount === 0 && (
            <button
              type="button"
              onClick={onCloseDayEarly}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-stone-700 bg-stone-800 px-5 py-2.5 text-sm font-semibold text-stone-100 transition-colors hover:bg-stone-700 whitespace-nowrap shrink-0"
            >
              <DoorClosed className="h-4 w-4" />
              <span>Tutup Buku Hari Ini</span>
            </button>
          )}

          {coop.enabled ? (
            <button
              type="button"
              onClick={onLeaveCoop}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-950/40 px-5 py-2.5 text-sm font-semibold text-rose-300 transition-colors hover:bg-rose-950/70 hover:text-rose-200 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4" />
              <span>Keluar Room Co-op</span>
            </button>
          ) : !confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-rose-950/40 px-5 py-2.5 text-sm font-semibold text-rose-300 transition-colors hover:bg-rose-950/70 hover:text-rose-200 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset Toko</span>
            </button>
          ) : (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-4">
              <div className="text-xs font-medium text-rose-200">
                Hapus semua progres dan mulai ulang dari Hari ke-1 dengan modal Rp 500.000?
              </div>
              <div className="mt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-stone-700 bg-stone-800 px-3.5 py-2 text-xs font-medium text-stone-200 hover:bg-stone-700 whitespace-nowrap shrink-0"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={onResetStore}
                  className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap shrink-0"
                >
                  Ya, Reset Toko
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 text-center text-xs text-stone-500">
          Tekan P atau ESC untuk membuka/menutup menu jeda
        </div>
      </div>
    </div>
  );
}
