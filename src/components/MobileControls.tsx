import { memo, useEffect, useRef } from 'react';
import { Hand, PackageMinus, PackagePlus, Tag } from 'lucide-react';
import { GameHudState, HoverTarget } from '../types/game';

interface MobileControlsProps {
  hud: GameHudState;
  onMove: (x: number, z: number) => void;
  onPrimaryAction: () => void;
  onSecondaryAction: () => void;
  onDropBox: () => void;
  onTakeFromShelf: () => void;
}

function getPrimaryActionLabel(target: HoverTarget | null, hud: GameHudState): string | null {
  if (!target) return null;
  switch (target.type) {
    case 'crate':
      return 'Ambil Kotak';
    case 'shelf_slot':
      if (hud.heldBox) return 'Taruh ke Rak';
      return target.productId ? 'Ubah Harga' : null;
    case 'price_tag':
      return 'Ubah Harga';
    case 'fridge_door':
      return target.fridgeDoorOpen ? 'Tutup Kulkas' : 'Buka Kulkas';
    case 'computer':
      return 'Buka PC';
    case 'checkout_item':
      return 'Pindai';
    case 'cash_drawer':
      return hud.checkout.active && hud.checkout.allScanned ? 'Buka Laci' : null;
    case 'card_terminal':
      return hud.checkout.active && hud.checkout.allScanned ? 'Proses EDC' : null;
    case 'door_sign':
      return hud.isStoreClosing ? 'Buka Toko' : 'Tutup Toko';
    default:
      return null;
  }
}

function areMobileHudPropsEqual(prev: MobileControlsProps, next: MobileControlsProps): boolean {
  if (
    prev.onMove !== next.onMove ||
    prev.onPrimaryAction !== next.onPrimaryAction ||
    prev.onSecondaryAction !== next.onSecondaryAction ||
    prev.onDropBox !== next.onDropBox ||
    prev.onTakeFromShelf !== next.onTakeFromShelf
  ) {
    return false;
  }
  const ph = prev.hud;
  const nh = next.hud;
  return (
    ph.isStoreClosing === nh.isStoreClosing &&
    ph.heldBox?.productId === nh.heldBox?.productId &&
    ph.heldBox?.count === nh.heldBox?.count &&
    ph.checkout.active === nh.checkout.active &&
    ph.checkout.allScanned === nh.checkout.allScanned &&
    ph.hoverTarget?.type === nh.hoverTarget?.type &&
    ph.hoverTarget?.productId === nh.hoverTarget?.productId &&
    ph.hoverTarget?.secondaryPrompt === nh.hoverTarget?.secondaryPrompt &&
    ph.hoverTarget?.canTakeFromShelf === nh.hoverTarget?.canTakeFromShelf &&
    ph.hoverTarget?.fridgeDoorOpen === nh.hoverTarget?.fridgeDoorOpen
  );
}

export const MobileControls = memo(function MobileControls({
  hud,
  onMove,
  onPrimaryAction,
  onSecondaryAction,
  onDropBox,
  onTakeFromShelf,
}: MobileControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const knobRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ cx: number; cy: number } | null>(null);
  const lastMoveRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const maxRadius = 38;

  useEffect(() => {
    return () => {
      onMove(0, 0);
    };
  }, [onMove]);

  const setKnobVisual = (x: number, y: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    }
  };

  const emitMoveIfChanged = (x: number, z: number) => {
    const prev = lastMoveRef.current;
    if (
      (x === 0 && z === 0 && (prev.x !== 0 || prev.z !== 0)) ||
      Math.abs(x - prev.x) > 0.005 ||
      Math.abs(z - prev.z) > 0.005
    ) {
      prev.x = x;
      prev.z = z;
      onMove(x, z);
    }
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    let center = centerRef.current;
    if (!center) {
      const el = padRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      center = { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 };
      centerRef.current = center;
    }
    let dx = clientX - center.cx;
    let dy = clientY - center.cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      const scale = maxRadius / dist;
      dx *= scale;
      dy *= scale;
    }

    setKnobVisual(dx, dy);

    const normX = dx / maxRadius;
    const normY = dy / maxRadius;
    const mag = Math.hypot(normX, normY);
    if (mag < 0.14) {
      emitMoveIfChanged(0, 0);
    } else {
      emitMoveIfChanged(normX, -normY);
    }
  };

  const resetJoystick = () => {
    pointerIdRef.current = null;
    centerRef.current = null;
    setKnobVisual(0, 0);
    emitMoveIfChanged(0, 0);
  };

  const primaryLabel = getPrimaryActionLabel(hud.hoverTarget, hud);
  const showSecondaryPrice =
    Boolean(hud.heldBox) &&
    hud.hoverTarget?.type === 'shelf_slot' &&
    Boolean(hud.hoverTarget.secondaryPrompt);
  const showTakeFromShelf = Boolean(hud.hoverTarget?.canTakeFromShelf);

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between safe-hud-padding safe-mobile-controls-bottom">
      {/* Left Thumb Analog Virtual Joystick */}
      <div className="pointer-events-auto flex flex-col items-start gap-2 pb-0.5">
        <div
          ref={padRef}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (pointerIdRef.current !== null) return;
            pointerIdRef.current = e.pointerId;
            const rect = e.currentTarget.getBoundingClientRect();
            centerRef.current = { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 };
            e.currentTarget.setPointerCapture(e.pointerId);
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            e.stopPropagation();
            updateJoystick(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            e.stopPropagation();
            resetJoystick();
          }}
          onPointerCancel={(e) => {
            if (pointerIdRef.current !== e.pointerId) return;
            resetJoystick();
          }}
          aria-label="Analog berjalan"
          className="touch-none-surface relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-full border border-stone-200/25 bg-stone-950/70 shadow-lg select-none"
        >
          <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-full border border-stone-200/15" />
          <div
            ref={knobRef}
            className="absolute h-10 w-10 sm:h-11 sm:w-11 rounded-full border border-emerald-300/60 bg-emerald-500/85 shadow-md will-change-transform"
          />
        </div>
      </div>

      {/* Right Thumb Contextual Action Buttons */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5 pb-[4.75rem]">
        {showSecondaryPrice && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSecondaryAction();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-200/25 bg-stone-900/90 px-3 py-1.5 text-xs font-semibold text-stone-100 shadow-lg active:scale-95 whitespace-nowrap shrink-0"
          >
            <Tag className="h-3.5 w-3.5 text-amber-300" />
            <span>Ubah Harga</span>
          </button>
        )}

        {showTakeFromShelf && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTakeFromShelf();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-600/90 px-3 py-1.5 text-xs font-semibold text-white shadow-lg active:scale-95 whitespace-nowrap shrink-0"
          >
            <PackagePlus className="h-3.5 w-3.5" />
            <span>Ambil ke Kotak</span>
          </button>
        )}

        {hud.heldBox && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDropBox();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-600/90 px-3 py-1.5 text-xs font-semibold text-white shadow-lg active:scale-95 whitespace-nowrap shrink-0"
          >
            <PackageMinus className="h-3.5 w-3.5" />
            <span>Taruh Kotak</span>
          </button>
        )}

        {primaryLabel && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPrimaryAction();
            }}
            className="inline-flex min-h-[46px] min-w-[114px] items-center justify-center gap-2 rounded-2xl border border-emerald-300/40 bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-xl active:scale-95 whitespace-nowrap shrink-0"
          >
            <Hand className="h-4 w-4" />
            <span>{primaryLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
}, areMobileHudPropsEqual);
