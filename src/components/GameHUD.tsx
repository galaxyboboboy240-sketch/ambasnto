import { memo, useState } from 'react';
import { Check, Copy, DoorClosed, FastForward, Maximize2, Minimize2, Music, Pause, Users, Volume2, VolumeX } from 'lucide-react';
import {
  GameHudState,
  PRODUCTS,
  formatGameTime,
  formatRupiah,
} from '../types/game';

interface GameHUDProps {
  hud: GameHudState;
  muted: boolean;
  musicEnabled: boolean;
  isFullscreen: boolean;
  canFullscreen: boolean;
  onToggleFullscreen: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onRequestLock: () => void;
  onOpenPause: () => void;
  onToggleTimeScale: () => void;
  onCloseDayEarly: () => void;
}

export const GameHUD = memo(function GameHUD({
  hud,
  muted,
  musicEnabled,
  isFullscreen,
  canFullscreen,
  onToggleFullscreen,
  onToggleMute,
  onToggleMusic,
  onRequestLock,
  onOpenPause,
  onToggleTimeScale,
  onCloseDayEarly,
}: GameHUDProps) {
  const [copiedCode, setCopiedCode] = useState(false);

  const isInteractive =
    hud.hoverTarget !== null &&
    hud.hoverTarget.type !== null &&
    hud.activeModal === 'none';

  const heldDef = hud.heldBox ? PRODUCTS[hud.heldBox.productId] : null;

  const handleCopyRoomCode = async () => {
    if (!hud.coop.roomCode) return;
    try {
      await navigator.clipboard.writeText(hud.coop.roomCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const renderCheckoutCard = (compactMobile: boolean) => {
    if (!hud.checkout.active) return null;
    return (
      <div
        className={`rounded-xl border border-stone-200/20 bg-stone-950/90 text-stone-100 shadow-lg ${
          compactMobile ? 'w-44 p-2.5 text-[11px]' : 'w-64 p-3.5'
        }`}
      >
        <div className="flex items-center justify-between text-[11px] sm:text-xs text-stone-400">
          <span className="truncate pr-1">Kasir · {hud.checkout.customerName}</span>
          <span className="font-medium text-amber-300 shrink-0">
            {hud.checkout.paymentMethod === 'cash' ? 'Tunai' : 'Kartu'}
          </span>
        </div>

        {hud.checkout.patienceMax !== undefined &&
          hud.checkout.patienceRemaining !== undefined && (() => {
            const ratio = Math.max(
              0,
              Math.min(1, hud.checkout.patienceRemaining / Math.max(1, hud.checkout.patienceMax))
            );
            const secs = Math.ceil(hud.checkout.patienceRemaining);
            const barColor =
              ratio > 0.5
                ? 'bg-emerald-500'
                : ratio > 0.25
                  ? 'bg-amber-400'
                  : 'bg-rose-500';
            const textColor =
              ratio > 0.5
                ? 'text-stone-400'
                : ratio > 0.25
                  ? 'text-amber-300'
                  : 'text-rose-400';
            return (
              <div className="mt-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className={textColor}>Kesabaran</span>
                  <span className={`font-mono-num font-semibold ${textColor}`}>{secs}d</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                  <div
                    className={`h-full ${barColor}`}
                    style={{ width: `${Math.round(ratio * 100)}%` }}
                  />
                </div>
              </div>
            );
          })()}

        <div
          className={`mt-1.5 space-y-1 border-y border-stone-800 py-1.5 ${
            compactMobile ? 'max-h-24 overflow-y-auto' : ''
          }`}
        >
          {hud.checkout.items.map((item, idx) => (
            <div
              key={idx}
              className={`flex items-center justify-between text-[11px] sm:text-xs ${
                item.scanned ? 'text-emerald-400' : 'text-stone-200'
              }`}
            >
              <span className="truncate pr-2">
                {item.scanned ? '✓ ' : '• '}
                {item.name}
              </span>
              <span className="font-mono-num shrink-0">
                {formatRupiah(item.price)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-1.5 flex items-baseline justify-between">
          <span className="text-[11px] sm:text-xs text-stone-400">Total</span>
          <span className="font-mono-num text-xs sm:text-sm font-bold text-emerald-400">
            {formatRupiah(hud.checkout.scannedTotal)}
          </span>
        </div>

        {hud.checkout.allScanned && hud.checkout.paymentMethod === 'cash' && (
          <div className="mt-1 flex items-baseline justify-between text-[11px] sm:text-xs">
            <span className="text-stone-400">Tunai</span>
            <span className="font-mono-num font-semibold text-sky-400">
              {formatRupiah(hud.checkout.cashGiven)}
            </span>
          </div>
        )}

        <div className="mt-1.5 text-[10px] sm:text-[11px] font-medium text-stone-300">
          {hud.checkout.allScanned
            ? hud.checkout.paymentMethod === 'cash'
              ? 'Ketuk Laci Kasir untuk kembalian'
              : 'Ketuk Mesin EDC untuk kartu'
            : 'Ketuk barang di kasir untuk pindai'}
        </div>
      </div>
    );
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between safe-hud-padding sm:p-5">
      {/* Top Row: Minimalist Store Stats (Left) & Controls (Right) */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <div className="flex flex-col items-start gap-2 min-w-0">
          <div className="pointer-events-auto rounded-xl border border-stone-200/20 bg-stone-950/85 px-2.5 py-1.5 sm:px-4 sm:py-3 text-stone-100 shadow-lg max-w-[54vw] sm:max-w-none">
            <div className="font-mono-num text-sm sm:text-xl font-bold tracking-tight text-emerald-400 truncate">
              {formatRupiah(hud.balance)}
            </div>
            <div className="mt-0.5 sm:mt-1 flex flex-wrap items-center gap-1 sm:gap-2 text-[10px] sm:text-xs font-medium text-stone-300">
              <span>Hari {hud.day}</span>
              <span aria-hidden="true" className="text-stone-500">·</span>
              <span className="font-mono-num text-stone-100">
                {formatGameTime(hud.minuteOfDay)}
              </span>
              <span aria-hidden="true" className="text-stone-500">·</span>
              <span className="font-mono-num text-amber-300">
                ★ {hud.storeRating.toFixed(1)}
              </span>
              {hud.isStoreClosing && (
                <>
                  <span aria-hidden="true" className="text-stone-500">·</span>
                  <span className="text-rose-400">
                    {hud.activeCustomersCount > 0
                      ? `Tutup (${hud.activeCustomersCount})`
                      : 'Tutup'}
                  </span>
                </>
              )}
            </div>
            {hud.coop.enabled && hud.coop.roomCode && (
              <div className="mt-1 flex flex-wrap items-center gap-1.5 border-t border-stone-800/90 pt-1 text-[10px] sm:text-[11px] text-stone-300">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    hud.coop.connected ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                <Users className="h-3 w-3 text-sky-400 shrink-0" />
                <span className="font-mono-num font-bold tracking-wider text-sky-300">
                  {hud.coop.roomCode}
                </span>
                <span className="text-stone-400">
                  ({hud.coop.players.length}/6)
                </span>
                <button
                  type="button"
                  onClick={handleCopyRoomCode}
                  title="Salin kode room"
                  className="inline-flex items-center gap-1 rounded border border-stone-700 bg-stone-900 px-1.5 py-0.5 text-[10px] font-medium text-stone-200 hover:bg-stone-800 whitespace-nowrap shrink-0"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-2.5 w-2.5 text-emerald-400" />
                      <span className="text-emerald-300">Salin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-2.5 w-2.5" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Mobile Held Box Badge tucked cleanly under top-left stats so bottom joystick is unobstructed */}
          {hud.isTouchMode && hud.heldBox && heldDef && (
            <div className="pointer-events-auto rounded-xl border border-amber-400/35 bg-stone-950/88 px-2.5 py-1.5 text-stone-100 shadow-lg max-w-[52vw]">
              <div className="flex items-center gap-2 text-[11px]">
                <span className="font-semibold text-amber-300 truncate">{heldDef.shortName}</span>
                <span className="font-mono-num text-stone-200 shrink-0">
                  {hud.heldBox.count}/{hud.heldBox.maxCount}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-2 shrink-0">
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1 sm:gap-2 max-w-[44vw] sm:max-w-none">
            {hud.hasStarted &&
              hud.activeModal === 'none' &&
              !hud.isPointerLocked &&
              !hud.isTouchMode && (
                <button
                  type="button"
                  onClick={onRequestLock}
                  className="hidden sm:inline-flex rounded-lg border border-stone-200/20 bg-stone-950/85 px-3.5 py-2 text-xs font-medium text-stone-200 transition-colors hover:bg-stone-900 hover:text-white whitespace-nowrap shrink-0"
                >
                  Klik layar untuk kunci kamera
                </button>
              )}
            {hud.isStoreClosing && hud.activeCustomersCount === 0 && (
              <button
                type="button"
                onClick={onCloseDayEarly}
                className="inline-flex h-8 sm:h-10 items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-600 px-2 sm:px-3.5 text-[11px] sm:text-xs font-semibold text-white shadow-lg transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0"
              >
                <DoorClosed className="h-3.5 w-3.5" />
                <span>Tutup Buku{!hud.isTouchMode ? ' [T]' : ''}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleTimeScale}
              aria-label="Ubah kecepatan waktu"
              className={`inline-flex h-8 sm:h-10 items-center gap-1 rounded-lg border px-2 sm:px-3 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                hud.timeScale === 3
                  ? 'border-amber-400/50 bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                  : 'border-stone-200/20 bg-stone-950/85 text-stone-200 hover:bg-stone-900 hover:text-white'
              }`}
            >
              <FastForward className="h-3.5 w-3.5" />
              <span className="font-mono-num">{hud.timeScale}x</span>
              {!hud.isTouchMode && (
                <span className="text-[10px] text-stone-400">[F]</span>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleMusic}
              aria-label={musicEnabled ? 'Matikan musik' : 'Nyalakan musik'}
              title={musicEnabled ? 'Matikan musik [M]' : 'Nyalakan musik [M]'}
              className={`inline-flex h-8 w-8 sm:h-10 sm:w-auto items-center justify-center gap-1.5 rounded-lg border sm:px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                musicEnabled && !muted
                  ? 'border-emerald-500/40 bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30'
                  : 'border-stone-200/20 bg-stone-950/85 text-stone-400 hover:bg-stone-900 hover:text-stone-200'
              }`}
            >
              <Music className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">{musicEnabled ? 'Musik' : 'Musik Off'}</span>
              {!hud.isTouchMode && (
                <span className="hidden sm:inline text-[10px] opacity-75">[M]</span>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
              title={muted ? 'Nyalakan semua suara' : 'Bisukan semua suara'}
              className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-stone-200/20 bg-stone-950/85 text-stone-200 transition-colors hover:bg-stone-900 hover:text-white"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Volume2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
            </button>
            {canFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                title={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh (sembunyikan bar browser)'}
                className={`flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-lg border transition-colors ${
                  isFullscreen
                    ? 'border-sky-400/50 bg-sky-500/20 text-sky-300 hover:bg-sky-500/30'
                    : 'border-stone-200/20 bg-stone-950/85 text-stone-200 hover:bg-stone-900 hover:text-white'
                }`}
              >
                {isFullscreen ? (
                  <Minimize2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenPause}
              aria-label="Menu jeda"
              className="inline-flex h-8 sm:h-10 items-center gap-1 rounded-lg border border-stone-200/20 bg-stone-950/85 px-2 sm:px-3.5 text-[11px] sm:text-xs font-semibold text-stone-200 transition-colors hover:bg-stone-900 hover:text-white whitespace-nowrap shrink-0"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Menu</span>
            </button>
          </div>

          {/* Mobile Checkout Mini Panel tucked cleanly under top-right buttons so bottom controls never collide */}
          {hud.isTouchMode && hud.checkout.active && (
            <div className="pointer-events-auto">{renderCheckoutCard(true)}</div>
          )}
        </div>
      </div>

      {/* Center Dynamic Crosshair */}
      {hud.hasStarted && hud.activeModal === 'none' && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <div
              className={`rounded-full ${
                isInteractive
                  ? 'h-3.5 w-3.5 bg-emerald-400 ring-4 ring-emerald-400/35'
                  : 'h-2 w-2 bg-white/90 ring-2 ring-black/40'
              }`}
            />
          </div>
        </div>
      )}

      {/* Toast Notification & Bottom HUD */}
      <div
        className={`flex flex-col items-center gap-2 sm:gap-3 ${
          hud.isTouchMode ? 'mb-1 sm:mb-2' : ''
        }`}
      >
        {hud.toastMessage && (
          <div className="max-w-[82vw] rounded-lg border border-emerald-500/30 bg-stone-950/90 px-3 py-1.5 sm:px-3.5 sm:py-2 text-center text-xs sm:text-sm font-medium text-emerald-300 shadow-lg">
            {hud.toastMessage}
          </div>
        )}

        {/* Bottom Row: Desktop Held Box + Action Prompt + Desktop Checkout Panel */}
        <div className="flex w-full items-end justify-between gap-2 sm:gap-4">
          <div className="hidden sm:block sm:min-w-[210px]">
            {!hud.isTouchMode && hud.heldBox && heldDef && (
              <div className="rounded-xl border border-amber-400/30 bg-stone-950/88 px-4 py-2.5 text-stone-100 shadow-lg">
                <div className="text-xs font-medium text-amber-300">Kotak Stok</div>
                <div className="mt-0.5 flex items-baseline justify-between gap-3">
                  <span className="font-display text-sm font-semibold truncate">
                    {heldDef.shortName}
                  </span>
                  <span className="font-mono-num text-xs text-stone-300 shrink-0">
                    {hud.heldBox.count}/{hud.heldBox.maxCount}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-stone-400">
                  [Klik Kiri] Taruh ke Rak · [G / Klik Kanan] Taruh Kotak
                </div>
              </div>
            )}
          </div>

          {/* Center Bottom Action Prompt */}
          <div className="flex flex-1 justify-center">
            {hud.hoverTarget && hud.activeModal === 'none' && (
              <div className="max-w-[46vw] sm:max-w-md rounded-xl border border-stone-200/20 bg-stone-950/90 px-2.5 py-1.5 sm:px-4 sm:py-2.5 text-center shadow-lg">
                <div className="text-[11px] sm:text-sm font-semibold text-white leading-tight">
                  {hud.hoverTarget.prompt}
                </div>
                {hud.hoverTarget.secondaryPrompt && (
                  <div className="mt-0.5 text-[10px] sm:text-xs text-stone-300 leading-tight">
                    {hud.hoverTarget.secondaryPrompt}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="hidden sm:flex sm:min-w-[240px] justify-end">
            {!hud.isTouchMode && renderCheckoutCard(false)}
          </div>
        </div>
      </div>
    </div>
  );
});
