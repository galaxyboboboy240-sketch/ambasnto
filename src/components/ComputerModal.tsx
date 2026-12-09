import { useState } from 'react';
import {
  Apple,
  ArrowUpCircle,
  BarChart3,
  CheckCircle2,
  Layers,
  Minus,
  PackagePlus,
  Plus,
  ShoppingBag,
  Snowflake,
  Store,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  DailySalesRecord,
  FRIDGE_PRODUCT_LIST,
  FRUIT_PRODUCT_LIST,
  GENERAL_PRODUCT_LIST,
  PRODUCT_LIST,
  ProductDef,
  ProductId,
  ShelfCategory,
  ShelfStatusHud,
  ShelfTier,
  formatRupiah,
  getShelfCatalog,
  getShelfTiers,
  getShelfUpgradePrice,
} from '../types/game';
import { SalesAnalyticsPanel } from './SalesAnalyticsPanel';

interface ComputerModalProps {
  balance: number;
  day: number;
  dayRevenue: number;
  dayExpenses: number;
  prices: Record<ProductId, number>;
  marketPrices: Record<ProductId, number>;
  wholesalePrices: Record<ProductId, number>;
  shelfStock: Record<ProductId, number>;
  warehouseBoxes: Record<ProductId, number>;
  dayProductSales: Record<ProductId, number>;
  salesHistory: DailySalesRecord[];
  shelves: ShelfStatusHud[];
  onOrderBox: (productId: ProductId) => void;
  onChangePrice: (productId: ProductId, newPrice: number) => void;
  onBuyShelf: (tier: ShelfTier, category: ShelfCategory) => void;
  onUpgradeShelf: (bayIndex: number, targetTier: ShelfTier) => void;
  onClose: () => void;
}

export function ComputerModal({
  balance,
  day,
  dayRevenue,
  dayExpenses,
  prices,
  marketPrices,
  wholesalePrices,
  shelfStock,
  warehouseBoxes,
  dayProductSales,
  salesHistory,
  shelves,
  onOrderBox,
  onChangePrice,
  onBuyShelf,
  onUpgradeShelf,
  onClose,
}: ComputerModalProps) {
  const [activeTab, setActiveTab] = useState<'stock' | 'shelves' | 'analytics'>('stock');
  const [stockCategory, setStockCategory] = useState<ShelfCategory>('general');
  const [shelfCategory, setShelfCategory] = useState<ShelfCategory>('general');

  const totalEmptyBays = shelves.filter((s) => s.tier === null).length;

  const discountedCount = PRODUCT_LIST.filter(
    (p) => (wholesalePrices[p.id] ?? p.wholesaleBoxPrice) < p.wholesaleBoxPrice
  ).length;
  const hikedCount = PRODUCT_LIST.filter(
    (p) => (wholesalePrices[p.id] ?? p.wholesaleBoxPrice) > p.wholesaleBoxPrice
  ).length;
  const retailHikedCount = PRODUCT_LIST.filter(
    (p) => (marketPrices[p.id] ?? p.basePrice) > p.basePrice
  ).length;
  const retailDroppedCount = PRODUCT_LIST.filter(
    (p) => (marketPrices[p.id] ?? p.basePrice) < p.basePrice
  ).length;
  const overpricedCount = PRODUCT_LIST.filter(
    (p) => prices[p.id] > (marketPrices[p.id] ?? p.basePrice)
  ).length;

  const filteredProducts: ProductDef[] =
    stockCategory === 'fruit'
      ? FRUIT_PRODUCT_LIST
      : stockCategory === 'fridge'
        ? FRIDGE_PRODUCT_LIST
        : GENERAL_PRODUCT_LIST;

  const categoryShelves = shelves.filter((s) => s.category === shelfCategory);
  const categoryEmptyCount = categoryShelves.filter((s) => s.tier === null).length;
  const installedCategoryShelves = categoryShelves.filter(
    (s): s is ShelfStatusHud & { tier: ShelfTier } => s.tier !== null
  );
  const currentCatalog = getShelfCatalog(shelfCategory);
  const currentTiers = getShelfTiers(shelfCategory);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-950/75 p-3 sm:p-4 safe-overlay-bottom">
      <div className="flex max-h-[calc(100dvh-5.5rem)] sm:max-h-[92dvh] w-full max-w-3xl flex-col rounded-2xl border border-stone-700/70 bg-stone-900 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-800 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-bold text-white truncate">
              {activeTab === 'stock'
                ? 'Komputer Grosir · Pemesanan Stok'
                : activeTab === 'shelves'
                  ? 'Komputer Toko · Beli & Upgrade Rak'
                  : 'Komputer Toko · Analisis Penjualan'}
            </h2>
            <p className="text-[11px] sm:text-xs text-stone-400">
              {activeTab === 'stock'
                ? 'Kotak pesanan akan langsung dikirim ke Area Gudang di dekat pintu masuk.'
                : activeTab === 'shelves'
                  ? 'Pilih Rak Umum (6/9/12 slot), Rak Buah (3/4/5 slot), atau Kulkas (3 slot semua minuman).'
                  : 'Pantau produk paling laku dan tren pendapatan harian maupun mingguan.'}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right">
              <div className="text-[11px] text-stone-400">Saldo Toko</div>
              <div className="font-mono-num text-sm sm:text-base font-bold text-emerald-400">
                {formatRupiah(balance)}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup komputer"
              className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-300 transition-colors hover:bg-stone-700 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-stone-800 bg-stone-950/40 px-4 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('stock')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'stock'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'border border-stone-700/80 bg-stone-800/80 text-stone-300 hover:bg-stone-800 hover:text-white'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Pesan Stok</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('shelves')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'shelves'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'border border-stone-700/80 bg-stone-800/80 text-stone-300 hover:bg-stone-800 hover:text-white'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Beli & Upgrade Rak</span>
            {totalEmptyBays > 0 && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                  activeTab === 'shelves'
                    ? 'bg-emerald-800/80 text-emerald-100'
                    : 'bg-stone-700 text-emerald-400'
                }`}
              >
                +{totalEmptyBays} lokasi
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'analytics'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'border border-stone-700/80 bg-stone-800/80 text-stone-300 hover:bg-stone-800 hover:text-white'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Analisis Penjualan</span>
          </button>
        </div>

        {/* Content */}
        {activeTab === 'analytics' ? (
          <SalesAnalyticsPanel
            currentDay={day}
            dayRevenue={dayRevenue}
            dayExpenses={dayExpenses}
            dayProductSales={dayProductSales}
            salesHistory={salesHistory}
            onGoToStock={() => setActiveTab('stock')}
          />
        ) : activeTab === 'stock' ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* Stock Category Switcher + Daily Market Info */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800/80 bg-stone-900/80 px-4 py-2.5 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStockCategory('general')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    stockCategory === 'general'
                      ? 'bg-stone-100 text-stone-950'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  <Store className="h-3.5 w-3.5" />
                  <span>Produk Umum ({GENERAL_PRODUCT_LIST.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStockCategory('fridge')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    stockCategory === 'fridge'
                      ? 'bg-sky-400 text-stone-950'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  <Snowflake className="h-3.5 w-3.5" />
                  <span>Minuman Kulkas ({FRIDGE_PRODUCT_LIST.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStockCategory('fruit')}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    stockCategory === 'fruit'
                      ? 'bg-amber-400 text-stone-950'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  <Apple className="h-3.5 w-3.5" />
                  <span>Buah Segar ({FRUIT_PRODUCT_LIST.length})</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-1 font-medium text-sky-300">
                  <TrendingUp className="h-3 w-3" />
                  <span>{retailHikedCount} Pasar Naik</span>
                </span>
                {retailDroppedCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-stone-600 bg-stone-800 px-2 py-1 font-medium text-stone-300">
                    <TrendingDown className="h-3 w-3" />
                    <span>{retailDroppedCount} Pasar Turun</span>
                  </span>
                )}
                {overpricedCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-1 font-semibold text-rose-300">
                    <span>{overpricedCount} Melebihi Rekomendasi</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-medium text-emerald-300">
                  <TrendingDown className="h-3 w-3" />
                  <span>{discountedCount} Grosir Diskon</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 font-medium text-amber-300">
                  <TrendingUp className="h-3 w-3" />
                  <span>{hikedCount} Grosir Naik</span>
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-stone-800 px-4 sm:px-6">
              {filteredProducts.map((prod) => {
                const currentPrice = prices[prod.id];
                const todayMarketPrice = marketPrices[prod.id] ?? prod.basePrice;
                const retailDiffPct = Math.round(
                  ((todayMarketPrice - prod.basePrice) / prod.basePrice) * 100
                );
                const todayBoxPrice = wholesalePrices[prod.id] ?? prod.wholesaleBoxPrice;
                const diffPct = Math.round(
                  ((todayBoxPrice - prod.wholesaleBoxPrice) / prod.wholesaleBoxPrice) * 100
                );
                const unitCost = Math.round(todayBoxPrice / prod.itemsPerBox);
                const profitPerUnit = currentPrice - unitCost;
                const isOverRecommended = currentPrice > todayMarketPrice;
                const canAfford = balance >= todayBoxPrice;

                return (
                  <div
                    key={prod.id}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 py-4"
                  >
                    <div className="min-w-[180px] flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-block h-3 w-3 rounded-sm shrink-0"
                          style={{ backgroundColor: prod.primaryColor }}
                        />
                        <span className="font-display text-sm font-semibold text-white">
                          {prod.name}
                        </span>
                        {prod.category === 'fridge' ? (
                          <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/20 border border-sky-500/40 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                            <Snowflake className="h-2.5 w-2.5" />
                            <span>Wajib Kulkas</span>
                          </span>
                        ) : (
                          <span className="rounded bg-stone-800 px-1.5 py-0.5 text-[10px] font-medium text-stone-400">
                            {prod.category === 'fruit' ? 'Rak Buah' : 'Rak Umum'}
                          </span>
                        )}
                        {retailDiffPct > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-sky-500/20 border border-sky-500/40 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                            <TrendingUp className="h-2.5 w-2.5" />
                            PASAR +{retailDiffPct}%
                          </span>
                        )}
                        {retailDiffPct < 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-stone-700/80 border border-stone-600 px-1.5 py-0.5 text-[10px] font-bold text-stone-300">
                            <TrendingDown className="h-2.5 w-2.5" />
                            PASAR {retailDiffPct}%
                          </span>
                        )}
                        {diffPct < 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                            <TrendingDown className="h-2.5 w-2.5" />
                            GROSIR {diffPct}%
                          </span>
                        )}
                        {diffPct > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/20 border border-rose-500/40 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                            <TrendingUp className="h-2.5 w-2.5" />
                            GROSIR +{diffPct}%
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-400">
                        <span>
                          Isi {prod.itemsPerBox} {prod.category === 'fruit' ? 'buah' : 'pcs'}/kotak
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Modal{' '}
                          <strong className="font-mono-num text-stone-200">
                            {formatRupiah(unitCost)}
                          </strong>
                          /unit
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Rekomendasi{' '}
                          <strong className="font-mono-num text-sky-300">
                            {formatRupiah(todayMarketPrice)}
                          </strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Rak:{' '}
                          <strong className="font-mono-num text-stone-200">
                            {shelfStock[prod.id]}
                          </strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Gudang:{' '}
                          <strong className="font-mono-num text-stone-200">
                            {warehouseBoxes[prod.id]}
                          </strong>{' '}
                          kotak
                        </span>
                      </div>
                      {isOverRecommended && (
                        <div className="mt-1 text-[11px] font-medium text-rose-400">
                          Melebihi rekomendasi (+{formatRupiah(currentPrice - todayMarketPrice)}) · Pembeli akan mengeluh
                        </div>
                      )}
                    </div>

                    {/* Retail Price Quick Adjust + Order */}
                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
                      <div className="flex items-center gap-2">
                        <div className="text-left sm:text-right mr-1">
                          <div className="text-[11px] text-stone-400">Harga Jual</div>
                          <div
                            className={`font-mono-num text-xs ${
                              profitPerUnit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            Laba {formatRupiah(profitPerUnit)}/pcs
                          </div>
                          {currentPrice !== todayMarketPrice && (
                            <button
                              type="button"
                              onClick={() => onChangePrice(prod.id, todayMarketPrice)}
                              className="mt-0.5 text-[11px] font-semibold text-sky-400 hover:text-sky-300 underline underline-offset-2 whitespace-nowrap"
                            >
                              Pakai Rekomendasi
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onChangePrice(prod.id, currentPrice - 500)}
                          disabled={currentPrice <= prod.minPrice}
                          aria-label={`Kurangi harga ${prod.shortName}`}
                          className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700 disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span
                          className={`font-mono-num w-22 sm:w-24 text-center text-sm font-semibold ${
                            isOverRecommended ? 'text-rose-300' : 'text-white'
                          }`}
                        >
                          {formatRupiah(currentPrice)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onChangePrice(prod.id, currentPrice + 500)}
                          disabled={currentPrice >= prod.maxPrice}
                          aria-label={`Tambah harga ${prod.shortName}`}
                          className="flex h-11 w-11 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Order Button */}
                      <div className="flex flex-col items-end">
                        {diffPct !== 0 && (
                          <span className="font-mono-num mb-0.5 text-[10px] text-stone-400 line-through">
                            Normal {formatRupiah(prod.wholesaleBoxPrice)}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onOrderBox(prod.id)}
                          disabled={!canAfford}
                          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:bg-stone-800 disabled:text-stone-500 whitespace-nowrap shrink-0 ${
                            diffPct < 0
                              ? 'bg-emerald-600 hover:bg-emerald-500 ring-1 ring-emerald-400/50'
                              : diffPct > 0
                                ? 'bg-amber-600 hover:bg-amber-500'
                                : 'bg-emerald-600 hover:bg-emerald-500'
                          }`}
                        >
                          <PackagePlus className="h-4 w-4" />
                          <span>Pesan · {formatRupiah(todayBoxPrice)}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* Shelf Category Switcher: Rak Umum vs Rak Buah vs Kulkas */}
            <div className="flex flex-wrap items-center gap-2 border-b border-stone-800/80 bg-stone-900/80 px-4 py-2.5 sm:px-6">
              <button
                type="button"
                onClick={() => setShelfCategory('general')}
                className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  shelfCategory === 'general'
                    ? 'bg-stone-100 text-stone-950'
                    : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                <Store className="h-3.5 w-3.5" />
                <span>Rak Produk Umum (6 / 9 / 12 Slot)</span>
              </button>
              <button
                type="button"
                onClick={() => setShelfCategory('fruit')}
                className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  shelfCategory === 'fruit'
                    ? 'bg-amber-400 text-stone-950'
                    : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                <Apple className="h-3.5 w-3.5" />
                <span>Rak Buah-buahan (3 / 4 / 5 Slot)</span>
              </button>
              <button
                type="button"
                onClick={() => setShelfCategory('fridge')}
                className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  shelfCategory === 'fridge'
                    ? 'bg-sky-400 text-stone-950'
                    : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                }`}
              >
                <Snowflake className="h-3.5 w-3.5" />
                <span>Kulkas Minuman (3 Slot)</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 space-y-6">
              {/* Section 1: Buy New Shelf */}
              <section>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">
                      {shelfCategory === 'fruit'
                        ? 'Beli & Pasang Rak Buah Baru'
                        : shelfCategory === 'fridge'
                          ? 'Beli & Pasang Kulkas Minuman Baru'
                          : 'Beli & Pasang Rak Produk Umum Baru'}
                    </h3>
                    <p className="text-xs text-stone-400">
                      {categoryEmptyCount > 0
                        ? `Tersedia ${categoryEmptyCount} lokasi ekspansi ${
                            shelfCategory === 'fruit'
                              ? 'rak buah'
                              : shelfCategory === 'fridge'
                                ? 'kulkas'
                                : 'rak umum'
                          } kosong di area toko.`
                        : `Semua ${categoryShelves.length} lokasi ${
                            shelfCategory === 'fruit'
                              ? 'rak buah'
                              : shelfCategory === 'fridge'
                                ? 'kulkas'
                                : 'rak umum'
                          } sudah terisi.`}
                    </p>
                  </div>
                </div>

                <div
                  className={`grid grid-cols-1 gap-3 ${
                    currentTiers.length === 1 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
                  }`}
                >
                  {currentTiers.map((def) => {
                    const canAfford = balance >= def.buyPrice;
                    const disabled = categoryEmptyCount === 0 || !canAfford;

                    return (
                      <div
                        key={def.tier}
                        className="flex flex-col justify-between rounded-xl border border-stone-700/80 bg-stone-800/60 p-3.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="inline-block rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide text-white"
                              style={{ backgroundColor: def.accentHex }}
                            >
                              {def.badge}
                            </span>
                            <span className="font-mono-num text-xs font-semibold text-stone-300">
                              Maks {def.totalCapacity}{' '}
                              {shelfCategory === 'fruit'
                                ? 'buah'
                                : shelfCategory === 'fridge'
                                  ? 'minuman'
                                  : 'brg'}
                            </span>
                          </div>
                          <h4 className="font-display mt-2 text-sm font-bold text-white">
                            {def.name}
                          </h4>
                          <p className="mt-1 text-xs leading-relaxed text-stone-400">
                            {def.description}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-stone-700/60">
                          <div className="font-mono-num text-sm font-bold text-emerald-400 mb-2">
                            {formatRupiah(def.buyPrice)}
                          </div>
                          <button
                            type="button"
                            onClick={() => onBuyShelf(def.tier, shelfCategory)}
                            disabled={disabled}
                            className="w-full min-h-[42px] rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-stone-700/70 disabled:text-stone-500"
                          >
                            {categoryEmptyCount === 0
                              ? 'Lokasi Penuh'
                              : canAfford
                                ? 'Beli & Pasang'
                                : 'Saldo Kurang'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Section 2: Upgrade / Status Installed Shelves */}
              <section>
                <div className="mb-3">
                  <h3 className="font-display text-sm font-bold text-white">
                    {shelfCategory === 'fruit'
                      ? 'Upgrade Rak Buah Terpasang'
                      : shelfCategory === 'fridge'
                        ? 'Daftar Kulkas Terpasang'
                        : 'Upgrade Rak Umum Terpasang'}
                  </h3>
                  <p className="text-xs text-stone-400">
                    {shelfCategory === 'fridge'
                      ? 'Setiap kulkas memiliki 3 slot (6 minuman botol/kotak per slot). Klik pintu kulkas di toko untuk membuka/menutup.'
                      : 'Stok yang sudah dipajang tetap tersimpan aman saat rak di-upgrade.'}
                  </p>
                </div>

                <div className="divide-y divide-stone-800 rounded-xl border border-stone-800 bg-stone-950/40 px-3.5">
                  {installedCategoryShelves.map((shelf) => {
                    const currentDef = currentCatalog[shelf.tier];
                    const nextTiers = currentTiers.filter((t) => t.tier > shelf.tier);

                    return (
                      <div
                        key={shelf.bayIndex}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-3.5"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-semibold text-white">
                              {shelf.label}
                            </span>
                            <span
                              className="rounded-md px-2 py-0.5 text-[10px] font-bold text-white"
                              style={{ backgroundColor: currentDef.accentHex }}
                            >
                              {currentDef.shortName} · {currentDef.badge}
                            </span>
                          </div>
                          <div className="mt-1 text-xs text-stone-400">
                            Terisi{' '}
                            <strong className="font-mono-num text-stone-200">
                              {shelf.stockedItemCount}
                            </strong>{' '}
                            / {currentDef.totalCapacity}{' '}
                            {shelfCategory === 'fruit'
                              ? 'buah'
                              : shelfCategory === 'fridge'
                                ? 'minuman'
                                : 'barang'}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {nextTiers.length === 0 ? (
                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>
                                {shelfCategory === 'fridge' ? 'Unit Siap Pakai' : 'Kapasitas Maksimal'}
                              </span>
                            </span>
                          ) : (
                            nextTiers.map((target) => {
                              const upgradeCost = getShelfUpgradePrice(
                                shelf.tier,
                                target.tier,
                                shelfCategory
                              );
                              const canAfford = balance >= upgradeCost;

                              return (
                                <button
                                  key={target.tier}
                                  type="button"
                                  onClick={() => onUpgradeShelf(shelf.bayIndex, target.tier)}
                                  disabled={!canAfford}
                                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-600/90 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:border-stone-700 disabled:bg-stone-800 disabled:text-stone-500 whitespace-nowrap"
                                >
                                  <ArrowUpCircle className="h-3.5 w-3.5" />
                                  <span>
                                    {target.shortName} ({target.badge}) · {formatRupiah(upgradeCost)}
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-stone-800 px-4 py-3 sm:px-6 sm:py-3.5 text-xs text-stone-400">
          <span className="hidden sm:inline">Tekan ESC atau klik Tutup untuk kembali bermain</span>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto min-h-[44px] sm:min-h-0 rounded-lg border border-stone-700 bg-stone-800 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-700 whitespace-nowrap shrink-0"
          >
            Kembali ke Toko
          </button>
        </div>
      </div>
    </div>
  );
}
