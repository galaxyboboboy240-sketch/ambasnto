import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ProductCategory = 'general' | 'fruit' | 'fridge';
type ProductId =
  | 'milk'
  | 'bread'
  | 'coffee'
  | 'juice'
  | 'cereal'
  | 'chips'
  | 'chocolate'
  | 'biscuit'
  | 'wafer'
  | 'crackers'
  | 'noodle_cup'
  | 'soda'
  | 'tea_bottle'
  | 'nuts'
  | 'popcorn'
  | 'rice'
  | 'cooking_oil'
  | 'sugar'
  | 'flour'
  | 'noodle_pack'
  | 'soy_sauce'
  | 'chili_sauce'
  | 'sardines'
  | 'cheese'
  | 'yogurt'
  | 'butter'
  | 'condensed_milk'
  | 'chocolate_spread'
  | 'ice_cream'
  | 'oats'
  | 'candy'
  | 'cassava_chips'
  | 'pudding'
  | 'honey'
  | 'coffee_milk'
  | 'marshmallow'
  | 'seaweed'
  | 'granola'
  | 'soy_milk'
  | 'tuna_can'
  | 'mayonnaise'
  | 'pasta'
  | 'donut_pack'
  | 'peanut_butter'
  | 'coconut_water'
  | 'mineral_water'
  | 'matcha_latte'
  | 'lychee_tea'
  | 'mango_juice'
  | 'isotonic_drink'
  | 'lemon_tea'
  | 'chocolate_milk'
  | 'strawberry_milk'
  | 'almond_milk'
  | 'apple_juice'
  | 'apple'
  | 'orange'
  | 'banana'
  | 'watermelon'
  | 'grape'
  | 'mango'
  | 'strawberry'
  | 'pineapple'
  | 'avocado'
  | 'papaya'
  | 'melon'
  | 'dragonfruit'
  | 'kiwi'
  | 'pear'
  | 'durian'
  | 'mangosteen'
  | 'rambutan'
  | 'salak'
  | 'guava'
  | 'lemon'
  | 'blueberry'
  | 'cherry'
  | 'pomegranate'
  | 'starfruit'
  | 'coconut'
  | 'lychee'
  | 'soursop'
  | 'longan'
  | 'passionfruit'
  | 'jackfruit';

type ShelfCategory = 'general' | 'fruit' | 'fridge';
type ShelfTier = 1 | 2 | 3;

const FRIDGE_DRINK_IDS = new Set<ProductId>([
  'milk',
  'juice',
  'soda',
  'tea_bottle',
  'coffee_milk',
  'soy_milk',
  'coconut_water',
  'mineral_water',
  'matcha_latte',
  'lychee_tea',
  'mango_juice',
  'isotonic_drink',
  'lemon_tea',
  'chocolate_milk',
  'strawberry_milk',
  'almond_milk',
  'apple_juice',
]);

interface ProductMeta {
  id: ProductId;
  category: ProductCategory;
  shortName: string;
  wholesaleBoxPrice: number;
  itemsPerBox: number;
  basePrice: number;
  minPrice: number;
  maxPrice: number;
}

const PRODUCT_META: Record<ProductId, ProductMeta> = {
  milk: { id: 'milk', category: 'fridge', shortName: 'Susu Segar', wholesaleBoxPrice: 90000, itemsPerBox: 6, basePrice: 16500, minPrice: 12500, maxPrice: 22500 },
  bread: { id: 'bread', category: 'general', shortName: 'Roti Tawar', wholesaleBoxPrice: 78000, itemsPerBox: 6, basePrice: 14500, minPrice: 11000, maxPrice: 19500 },
  coffee: { id: 'coffee', category: 'general', shortName: 'Kopi Arabika', wholesaleBoxPrice: 147000, itemsPerBox: 6, basePrice: 27000, minPrice: 21000, maxPrice: 36500 },
  juice: { id: 'juice', category: 'fridge', shortName: 'Jus Jeruk', wholesaleBoxPrice: 84000, itemsPerBox: 6, basePrice: 15500, minPrice: 11500, maxPrice: 21000 },
  cereal: { id: 'cereal', category: 'general', shortName: 'Sereal Madu', wholesaleBoxPrice: 123000, itemsPerBox: 6, basePrice: 22500, minPrice: 17000, maxPrice: 30500 },
  chips: { id: 'chips', category: 'general', shortName: 'Keripik BBQ', wholesaleBoxPrice: 75000, itemsPerBox: 6, basePrice: 13500, minPrice: 10500, maxPrice: 18500 },
  chocolate: { id: 'chocolate', category: 'general', shortName: 'Cokelat Susu', wholesaleBoxPrice: 99000, itemsPerBox: 6, basePrice: 18000, minPrice: 14000, maxPrice: 24500 },
  biscuit: { id: 'biscuit', category: 'general', shortName: 'Biskuit Krim', wholesaleBoxPrice: 63000, itemsPerBox: 6, basePrice: 11500, minPrice: 9000, maxPrice: 15500 },
  wafer: { id: 'wafer', category: 'general', shortName: 'Wafer Vanila', wholesaleBoxPrice: 69000, itemsPerBox: 6, basePrice: 12500, minPrice: 9500, maxPrice: 17000 },
  crackers: { id: 'crackers', category: 'general', shortName: 'Krekers Asin', wholesaleBoxPrice: 57000, itemsPerBox: 6, basePrice: 10500, minPrice: 8000, maxPrice: 14500 },
  noodle_cup: { id: 'noodle_cup', category: 'general', shortName: 'Mi Gelas', wholesaleBoxPrice: 48000, itemsPerBox: 6, basePrice: 8500, minPrice: 6500, maxPrice: 11500 },
  soda: { id: 'soda', category: 'fridge', shortName: 'Soda Lemon', wholesaleBoxPrice: 51000, itemsPerBox: 6, basePrice: 9500, minPrice: 7500, maxPrice: 13000 },
  tea_bottle: { id: 'tea_bottle', category: 'fridge', shortName: 'Teh Melati', wholesaleBoxPrice: 48000, itemsPerBox: 6, basePrice: 9000, minPrice: 7000, maxPrice: 12500 },
  nuts: { id: 'nuts', category: 'general', shortName: 'Kacang Gurih', wholesaleBoxPrice: 87000, itemsPerBox: 6, basePrice: 16000, minPrice: 12500, maxPrice: 21500 },
  popcorn: { id: 'popcorn', category: 'general', shortName: 'Popcorn Manis', wholesaleBoxPrice: 81000, itemsPerBox: 6, basePrice: 15000, minPrice: 11500, maxPrice: 20500 },
  rice: { id: 'rice', category: 'general', shortName: 'Beras 2kg', wholesaleBoxPrice: 156000, itemsPerBox: 6, basePrice: 28500, minPrice: 22000, maxPrice: 38000 },
  cooking_oil: { id: 'cooking_oil', category: 'general', shortName: 'Minyak 1L', wholesaleBoxPrice: 96000, itemsPerBox: 6, basePrice: 17500, minPrice: 13500, maxPrice: 23500 },
  sugar: { id: 'sugar', category: 'general', shortName: 'Gula 1kg', wholesaleBoxPrice: 90000, itemsPerBox: 6, basePrice: 16500, minPrice: 12500, maxPrice: 22000 },
  flour: { id: 'flour', category: 'general', shortName: 'Tepung 1kg', wholesaleBoxPrice: 69000, itemsPerBox: 6, basePrice: 12500, minPrice: 9500, maxPrice: 17000 },
  noodle_pack: { id: 'noodle_pack', category: 'general', shortName: 'Mi Goreng', wholesaleBoxPrice: 21000, itemsPerBox: 6, basePrice: 4000, minPrice: 3000, maxPrice: 5500 },
  soy_sauce: { id: 'soy_sauce', category: 'general', shortName: 'Kecap 275ml', wholesaleBoxPrice: 78000, itemsPerBox: 6, basePrice: 14500, minPrice: 11000, maxPrice: 19500 },
  chili_sauce: { id: 'chili_sauce', category: 'general', shortName: 'Saus Sambal', wholesaleBoxPrice: 75000, itemsPerBox: 6, basePrice: 14000, minPrice: 10500, maxPrice: 19000 },
  sardines: { id: 'sardines', category: 'general', shortName: 'Sarden Kaleng', wholesaleBoxPrice: 60000, itemsPerBox: 6, basePrice: 11000, minPrice: 8500, maxPrice: 15000 },
  cheese: { id: 'cheese', category: 'general', shortName: 'Keju Blok', wholesaleBoxPrice: 120000, itemsPerBox: 6, basePrice: 22000, minPrice: 17000, maxPrice: 29500 },
  yogurt: { id: 'yogurt', category: 'general', shortName: 'Yogurt Cup', wholesaleBoxPrice: 54000, itemsPerBox: 6, basePrice: 10000, minPrice: 7500, maxPrice: 13500 },
  butter: { id: 'butter', category: 'general', shortName: 'Mentega 200g', wholesaleBoxPrice: 102000, itemsPerBox: 6, basePrice: 18500, minPrice: 14500, maxPrice: 25000 },
  condensed_milk: { id: 'condensed_milk', category: 'general', shortName: 'SKM Kaleng', wholesaleBoxPrice: 69000, itemsPerBox: 6, basePrice: 12500, minPrice: 9500, maxPrice: 17000 },
  chocolate_spread: { id: 'chocolate_spread', category: 'general', shortName: 'Selai Cokelat', wholesaleBoxPrice: 135000, itemsPerBox: 6, basePrice: 24500, minPrice: 19000, maxPrice: 33000 },
  ice_cream: { id: 'ice_cream', category: 'general', shortName: 'Es Krim Cup', wholesaleBoxPrice: 57000, itemsPerBox: 6, basePrice: 10500, minPrice: 8000, maxPrice: 14500 },
  oats: { id: 'oats', category: 'general', shortName: 'Oatmeal 400g', wholesaleBoxPrice: 111000, itemsPerBox: 6, basePrice: 20500, minPrice: 16000, maxPrice: 27500 },
  candy: { id: 'candy', category: 'general', shortName: 'Permen Mint', wholesaleBoxPrice: 45000, itemsPerBox: 6, basePrice: 8500, minPrice: 6500, maxPrice: 11500 },
  cassava_chips: { id: 'cassava_chips', category: 'general', shortName: 'Keripik Balado', wholesaleBoxPrice: 63000, itemsPerBox: 6, basePrice: 11500, minPrice: 9000, maxPrice: 15500 },
  pudding: { id: 'pudding', category: 'general', shortName: 'Puding Instan', wholesaleBoxPrice: 54000, itemsPerBox: 6, basePrice: 10000, minPrice: 7500, maxPrice: 13500 },
  honey: { id: 'honey', category: 'general', shortName: 'Madu 250ml', wholesaleBoxPrice: 150000, itemsPerBox: 6, basePrice: 27500, minPrice: 21500, maxPrice: 37000 },
  coffee_milk: { id: 'coffee_milk', category: 'fridge', shortName: 'Kopi Susu', wholesaleBoxPrice: 51000, itemsPerBox: 6, basePrice: 9500, minPrice: 7500, maxPrice: 13000 },
  marshmallow: { id: 'marshmallow', category: 'general', shortName: 'Marshmallow', wholesaleBoxPrice: 54000, itemsPerBox: 6, basePrice: 10000, minPrice: 7500, maxPrice: 13500 },
  seaweed: { id: 'seaweed', category: 'general', shortName: 'Nori Panggang', wholesaleBoxPrice: 45000, itemsPerBox: 6, basePrice: 8500, minPrice: 6500, maxPrice: 11500 },
  granola: { id: 'granola', category: 'general', shortName: 'Granola 250g', wholesaleBoxPrice: 126000, itemsPerBox: 6, basePrice: 23000, minPrice: 18000, maxPrice: 31000 },
  soy_milk: { id: 'soy_milk', category: 'fridge', shortName: 'Susu Kedelai', wholesaleBoxPrice: 48000, itemsPerBox: 6, basePrice: 9000, minPrice: 7000, maxPrice: 12500 },
  tuna_can: { id: 'tuna_can', category: 'general', shortName: 'Tuna Kaleng', wholesaleBoxPrice: 96000, itemsPerBox: 6, basePrice: 17500, minPrice: 13500, maxPrice: 23500 },
  mayonnaise: { id: 'mayonnaise', category: 'general', shortName: 'Mayones 250ml', wholesaleBoxPrice: 84000, itemsPerBox: 6, basePrice: 15500, minPrice: 12000, maxPrice: 21000 },
  pasta: { id: 'pasta', category: 'general', shortName: 'Spaghetti 450g', wholesaleBoxPrice: 75000, itemsPerBox: 6, basePrice: 14000, minPrice: 10500, maxPrice: 19000 },
  donut_pack: { id: 'donut_pack', category: 'general', shortName: 'Donat Mini', wholesaleBoxPrice: 72000, itemsPerBox: 6, basePrice: 13000, minPrice: 10000, maxPrice: 17500 },
  peanut_butter: { id: 'peanut_butter', category: 'general', shortName: 'Selai Kacang', wholesaleBoxPrice: 114000, itemsPerBox: 6, basePrice: 21000, minPrice: 16000, maxPrice: 28500 },
  coconut_water: { id: 'coconut_water', category: 'fridge', shortName: 'Air Kelapa', wholesaleBoxPrice: 51000, itemsPerBox: 6, basePrice: 9500, minPrice: 7500, maxPrice: 13000 },
  mineral_water: { id: 'mineral_water', category: 'fridge', shortName: 'Air Mineral', wholesaleBoxPrice: 24000, itemsPerBox: 6, basePrice: 4500, minPrice: 3500, maxPrice: 6000 },
  matcha_latte: { id: 'matcha_latte', category: 'fridge', shortName: 'Matcha Latte', wholesaleBoxPrice: 66000, itemsPerBox: 6, basePrice: 12000, minPrice: 9500, maxPrice: 16500 },
  lychee_tea: { id: 'lychee_tea', category: 'fridge', shortName: 'Teh Leci', wholesaleBoxPrice: 51000, itemsPerBox: 6, basePrice: 9500, minPrice: 7500, maxPrice: 13000 },
  mango_juice: { id: 'mango_juice', category: 'fridge', shortName: 'Jus Mangga', wholesaleBoxPrice: 84000, itemsPerBox: 6, basePrice: 15500, minPrice: 11500, maxPrice: 21000 },
  isotonic_drink: { id: 'isotonic_drink', category: 'fridge', shortName: 'Isotonik Ion', wholesaleBoxPrice: 48000, itemsPerBox: 6, basePrice: 9000, minPrice: 7000, maxPrice: 12500 },
  lemon_tea: { id: 'lemon_tea', category: 'fridge', shortName: 'Teh Lemon', wholesaleBoxPrice: 51000, itemsPerBox: 6, basePrice: 9500, minPrice: 7500, maxPrice: 13000 },
  chocolate_milk: { id: 'chocolate_milk', category: 'fridge', shortName: 'Susu Cokelat', wholesaleBoxPrice: 93000, itemsPerBox: 6, basePrice: 17000, minPrice: 13000, maxPrice: 23000 },
  strawberry_milk: { id: 'strawberry_milk', category: 'fridge', shortName: 'Susu Stroberi', wholesaleBoxPrice: 93000, itemsPerBox: 6, basePrice: 17000, minPrice: 13000, maxPrice: 23000 },
  almond_milk: { id: 'almond_milk', category: 'fridge', shortName: 'Susu Almond', wholesaleBoxPrice: 126000, itemsPerBox: 6, basePrice: 23000, minPrice: 18000, maxPrice: 31000 },
  apple_juice: { id: 'apple_juice', category: 'fridge', shortName: 'Jus Apel', wholesaleBoxPrice: 87000, itemsPerBox: 6, basePrice: 16000, minPrice: 12000, maxPrice: 21500 },
  apple: { id: 'apple', category: 'fruit', shortName: 'Apel Merah', wholesaleBoxPrice: 72000, itemsPerBox: 6, basePrice: 12500, minPrice: 10500, maxPrice: 13500 },
  orange: { id: 'orange', category: 'fruit', shortName: 'Jeruk Manis', wholesaleBoxPrice: 66000, itemsPerBox: 6, basePrice: 11500, minPrice: 9500, maxPrice: 12500 },
  banana: { id: 'banana', category: 'fruit', shortName: 'Pisang Segar', wholesaleBoxPrice: 78000, itemsPerBox: 6, basePrice: 13500, minPrice: 11500, maxPrice: 14500 },
  watermelon: { id: 'watermelon', category: 'fruit', shortName: 'Semangka', wholesaleBoxPrice: 96000, itemsPerBox: 6, basePrice: 17000, minPrice: 14000, maxPrice: 18000 },
  grape: { id: 'grape', category: 'fruit', shortName: 'Anggur Ungu', wholesaleBoxPrice: 108000, itemsPerBox: 6, basePrice: 19000, minPrice: 16000, maxPrice: 20500 },
  mango: { id: 'mango', category: 'fruit', shortName: 'Mangga Harum', wholesaleBoxPrice: 84000, itemsPerBox: 6, basePrice: 14500, minPrice: 12000, maxPrice: 15500 },
  strawberry: { id: 'strawberry', category: 'fruit', shortName: 'Stroberi', wholesaleBoxPrice: 90000, itemsPerBox: 6, basePrice: 15500, minPrice: 13000, maxPrice: 17000 },
  pineapple: { id: 'pineapple', category: 'fruit', shortName: 'Nanas Madu', wholesaleBoxPrice: 69000, itemsPerBox: 6, basePrice: 12000, minPrice: 10000, maxPrice: 13000 },
  avocado: { id: 'avocado', category: 'fruit', shortName: 'Alpukat', wholesaleBoxPrice: 99000, itemsPerBox: 6, basePrice: 17500, minPrice: 14500, maxPrice: 18500 },
  papaya: { id: 'papaya', category: 'fruit', shortName: 'Pepaya', wholesaleBoxPrice: 57000, itemsPerBox: 6, basePrice: 10000, minPrice: 8000, maxPrice: 11000 },
  melon: { id: 'melon', category: 'fruit', shortName: 'Melon Madu', wholesaleBoxPrice: 102000, itemsPerBox: 6, basePrice: 18000, minPrice: 15000, maxPrice: 19000 },
  dragonfruit: { id: 'dragonfruit', category: 'fruit', shortName: 'Buah Naga', wholesaleBoxPrice: 84000, itemsPerBox: 6, basePrice: 14500, minPrice: 12000, maxPrice: 16000 },
  kiwi: { id: 'kiwi', category: 'fruit', shortName: 'Kiwi Hijau', wholesaleBoxPrice: 114000, itemsPerBox: 6, basePrice: 20000, minPrice: 16500, maxPrice: 21500 },
  pear: { id: 'pear', category: 'fruit', shortName: 'Pir Madu', wholesaleBoxPrice: 90000, itemsPerBox: 6, basePrice: 15500, minPrice: 13000, maxPrice: 17000 },
  durian: { id: 'durian', category: 'fruit', shortName: 'Durian', wholesaleBoxPrice: 138000, itemsPerBox: 6, basePrice: 24500, minPrice: 20500, maxPrice: 26000 },
  mangosteen: { id: 'mangosteen', category: 'fruit', shortName: 'Manggis', wholesaleBoxPrice: 93000, itemsPerBox: 6, basePrice: 16500, minPrice: 13500, maxPrice: 17500 },
  rambutan: { id: 'rambutan', category: 'fruit', shortName: 'Rambutan', wholesaleBoxPrice: 66000, itemsPerBox: 6, basePrice: 11500, minPrice: 9500, maxPrice: 12500 },
  salak: { id: 'salak', category: 'fruit', shortName: 'Salak Pondoh', wholesaleBoxPrice: 57000, itemsPerBox: 6, basePrice: 10000, minPrice: 8000, maxPrice: 11000 },
  guava: { id: 'guava', category: 'fruit', shortName: 'Jambu Kristal', wholesaleBoxPrice: 63000, itemsPerBox: 6, basePrice: 11000, minPrice: 9000, maxPrice: 12000 },
  lemon: { id: 'lemon', category: 'fruit', shortName: 'Lemon', wholesaleBoxPrice: 81000, itemsPerBox: 6, basePrice: 14000, minPrice: 11500, maxPrice: 15500 },
  blueberry: { id: 'blueberry', category: 'fruit', shortName: 'Blueberry', wholesaleBoxPrice: 120000, itemsPerBox: 6, basePrice: 21000, minPrice: 17500, maxPrice: 22500 },
  cherry: { id: 'cherry', category: 'fruit', shortName: 'Ceri Merah', wholesaleBoxPrice: 126000, itemsPerBox: 6, basePrice: 22000, minPrice: 18500, maxPrice: 23500 },
  pomegranate: { id: 'pomegranate', category: 'fruit', shortName: 'Delima', wholesaleBoxPrice: 102000, itemsPerBox: 6, basePrice: 18000, minPrice: 15000, maxPrice: 19500 },
  starfruit: { id: 'starfruit', category: 'fruit', shortName: 'Belimbing', wholesaleBoxPrice: 60000, itemsPerBox: 6, basePrice: 10500, minPrice: 8500, maxPrice: 11500 },
  coconut: { id: 'coconut', category: 'fruit', shortName: 'Kelapa Muda', wholesaleBoxPrice: 51000, itemsPerBox: 6, basePrice: 9000, minPrice: 7500, maxPrice: 10000 },
  lychee: { id: 'lychee', category: 'fruit', shortName: 'Leci Manis', wholesaleBoxPrice: 96000, itemsPerBox: 6, basePrice: 17000, minPrice: 14000, maxPrice: 18500 },
  soursop: { id: 'soursop', category: 'fruit', shortName: 'Sirsak', wholesaleBoxPrice: 75000, itemsPerBox: 6, basePrice: 13000, minPrice: 11000, maxPrice: 14500 },
  longan: { id: 'longan', category: 'fruit', shortName: 'Kelengkeng', wholesaleBoxPrice: 87000, itemsPerBox: 6, basePrice: 15000, minPrice: 12500, maxPrice: 16500 },
  passionfruit: { id: 'passionfruit', category: 'fruit', shortName: 'Markisa Ungu', wholesaleBoxPrice: 78000, itemsPerBox: 6, basePrice: 13500, minPrice: 11500, maxPrice: 15000 },
  jackfruit: { id: 'jackfruit', category: 'fruit', shortName: 'Nangka Madu', wholesaleBoxPrice: 105000, itemsPerBox: 6, basePrice: 18500, minPrice: 15500, maxPrice: 20000 },
};

function createEmptySalesCounts(): Record<ProductId, number> {
  const counts = {} as Record<ProductId, number>;
  for (const key of Object.keys(PRODUCT_META) as ProductId[]) {
    counts[key] = 0;
  }
  return counts;
}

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

const SHELF_BUY_PRICE: Record<ShelfCategory, Record<ShelfTier, number>> = {
  general: { 1: 180000, 2: 320000, 3: 480000 },
  fruit: { 1: 150000, 2: 240000, 3: 340000 },
  fridge: { 1: 220000, 2: 220000, 3: 220000 },
};

const SHELF_SLOT_COUNTS: Record<ShelfCategory, Record<ShelfTier, number>> = {
  general: { 1: 6, 2: 9, 3: 12 },
  fruit: { 1: 3, 2: 4, 3: 5 },
  fridge: { 1: 3, 2: 3, 3: 3 },
};

const PLAYER_COLORS = ['#2563eb', '#dc2626', '#d97706', '#7c3aed', '#0891b2', '#db2777'];
const MAX_PLAYERS_PER_ROOM = 6;

interface HeldBoxState {
  productId: ProductId;
  count: number;
  maxCount: number;
}

interface CoopPlayer {
  id: string;
  name: string;
  color: string;
  isHost: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  heldBox: HeldBoxState | null;
  ws: WebSocket;
}

interface CrateSnapshot {
  id: string;
  productId: ProductId;
  count: number;
  maxCount: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

interface ShelfSlotSnapshot {
  shelfIndex: number;
  slotIndex: number;
  productId: ProductId | null;
  count: number;
}

interface DailySalesRecord {
  day: number;
  revenue: number;
  expenses: number;
  operatingCost: number;
  netProfit: number;
  customersServed: number;
  itemsSold: number;
  productSales: Record<ProductId, number>;
}

interface StoreSnapshot {
  balance: number;
  day: number;
  minuteOfDay: number;
  isStoreClosing: boolean;
  storeRating: number;
  timeScale: 1 | 3;
  dayRevenue: number;
  dayExpenses: number;
  dayOperatingCost: number;
  dayOperatingCostCharged: boolean;
  dayCustomersServed: number;
  dayItemsSold: number;
  dayProductSales: Record<ProductId, number>;
  salesHistory: DailySalesRecord[];
  prices: Record<ProductId, number>;
  marketPrices: Record<ProductId, number>;
  wholesalePrices: Record<ProductId, number>;
  shelfTiers: (ShelfTier | null)[];
  shelfSlots: ShelfSlotSnapshot[];
  crates: CrateSnapshot[];
}

interface BeltItemSnapshot {
  productId: ProductId;
  name: string;
  price: number;
  scanned: boolean;
  targetX: number;
  targetY: number;
  targetZ: number;
}

interface SimSnapshot {
  minuteOfDay: number;
  isStoreClosing: boolean;
  storeRating: number;
  activeCustomerId: string | null;
  customers: unknown[];
  beltItems: BeltItemSnapshot[];
  daySummary: Record<string, unknown> | null;
}

interface RoomState {
  code: string;
  hostId: string;
  stateVersion: number;
  nextCrateSeq: number;
  players: Map<string, CoopPlayer>;
  store: StoreSnapshot;
  sim: SimSnapshot;
}

const rooms = new Map<string, RoomState>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return 'T' + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function serializePlayers(room: RoomState) {
  return Array.from(room.players.values()).map((p) => ({
    id: p.id,
    name: p.name,
    color: p.color,
    isHost: p.isHost,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    heldBox: p.heldBox,
  }));
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastToRoom(room: RoomState, payload: unknown, excludePlayerId?: string) {
  const raw = JSON.stringify(payload);
  room.players.forEach((player) => {
    if (excludePlayerId && player.id === excludePlayerId) return;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(raw);
    }
  });
}

function findOrCreateSlot(
  store: StoreSnapshot,
  shelfIndex: number,
  slotIndex: number
): ShelfSlotSnapshot | null {
  const bayMeta = SHELF_BAYS_META[shelfIndex];
  const tier = store.shelfTiers[shelfIndex];
  if (!bayMeta || !tier) return null;
  const maxSlots = SHELF_SLOT_COUNTS[bayMeta.category][tier];
  if (slotIndex < 0 || slotIndex >= maxSlots) return null;

  let slot = store.shelfSlots.find(
    (s) => s.shelfIndex === shelfIndex && s.slotIndex === slotIndex
  );
  if (!slot) {
    slot = { shelfIndex, slotIndex, productId: null, count: 0 };
    store.shelfSlots.push(slot);
  }
  return slot;
}

function sanitizeStoreSnapshot(raw: StoreSnapshot): StoreSnapshot {
  const crates = Array.isArray(raw.crates)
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

  const prices = { ...(raw.prices || {}) } as Record<ProductId, number>;
  const marketPrices = { ...(raw.marketPrices || {}) } as Record<ProductId, number>;
  const wholesalePrices = { ...(raw.wholesalePrices || {}) } as Record<ProductId, number>;
  const dayProductSales = { ...(raw.dayProductSales || {}) } as Record<ProductId, number>;
  for (const key of Object.keys(PRODUCT_META) as ProductId[]) {
    const meta = PRODUCT_META[key];
    prices[key] = Number.isFinite(prices[key])
      ? Math.max(meta.minPrice, Math.min(meta.maxPrice, prices[key]))
      : meta.basePrice;
    marketPrices[key] = Number.isFinite(marketPrices[key])
      ? Math.max(meta.minPrice, Math.min(meta.maxPrice, marketPrices[key]))
      : meta.basePrice;
    wholesalePrices[key] = Number.isFinite(wholesalePrices[key])
      ? Math.max(Math.round(meta.wholesaleBoxPrice * 0.9), wholesalePrices[key])
      : meta.wholesaleBoxPrice;
    if (!Number.isFinite(dayProductSales[key])) dayProductSales[key] = 0;
  }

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
    prices,
    marketPrices,
    wholesalePrices,
    dayProductSales,
    crates,
    shelfSlots: Array.isArray(raw.shelfSlots) ? raw.shelfSlots.map((s) => ({ ...s })) : [],
    shelfTiers,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyStoreAction(room: RoomState, player: CoopPlayer, action: any): { ok: true; resolvedAction: any } | { ok: false; reason: string } {
  const store = room.store;

  switch (action?.kind) {
    case 'order_box': {
      const pid = action.productId as ProductId;
      const meta = PRODUCT_META[pid];
      if (!meta) return { ok: false, reason: 'Produk tidak dikenal.' };
      const cost = store.wholesalePrices[pid] ?? meta.wholesaleBoxPrice;
      if (store.balance < cost) {
        return { ok: false, reason: 'Saldo tidak cukup untuk memesan stok ini!' };
      }
      store.balance -= cost;
      store.dayExpenses += cost;
      const crate: CrateSnapshot = {
        id: `crate_srv_${room.nextCrateSeq++}`,
        productId: pid,
        count: meta.itemsPerBox,
        maxCount: meta.itemsPerBox,
        x: Number(action.x) || -4.5,
        y: 0,
        z: Number(action.z) || 4.0,
        rotY: Number(action.rotY) || 0,
      };
      store.crates.push(crate);
      return { ok: true, resolvedAction: { ...action, crate } };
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
      return { ok: true, resolvedAction: { kind: 'pickup_crate', crateId, crate } };
    }

    case 'drop_crate': {
      if (!player.heldBox) {
        return { ok: false, reason: 'Tidak ada kotak di tangan.' };
      }
      const crate: CrateSnapshot = {
        id: `crate_srv_${room.nextCrateSeq++}`,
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
      return { ok: true, resolvedAction: { kind: 'drop_crate', crate } };
    }

    case 'place_on_shelf': {
      if (!player.heldBox || player.heldBox.count <= 0) {
        return { ok: false, reason: 'Tidak ada barang di tangan.' };
      }
      const shelfIndex = Number(action.shelfIndex);
      const slotIndex = Number(action.slotIndex);
      const bayMeta = SHELF_BAYS_META[shelfIndex];
      const slot = findOrCreateSlot(store, shelfIndex, slotIndex);
      if (!bayMeta || !slot) {
        return { ok: false, reason: 'Slot rak tidak ditemukan.' };
      }
      const pid = player.heldBox.productId;
      const meta = PRODUCT_META[pid];
      const canPlace =
        bayMeta.category === 'fridge'
          ? FRIDGE_DRINK_IDS.has(pid)
          : Boolean(meta && meta.category === bayMeta.category);
      if (!meta || !canPlace) {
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
        return { ok: false, reason: `Slot ini sudah berisi ${PRODUCT_META[slot.productId].shortName}!` };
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
      return {
        ok: true,
        resolvedAction: {
          kind: 'place_on_shelf',
          shelfIndex,
          slotIndex,
          productId: pid,
          slotCount: slot.count,
          remainingHeld: player.heldBox,
        },
      };
    }

    case 'take_from_shelf': {
      const shelfIndex = Number(action.shelfIndex);
      const slotIndex = Number(action.slotIndex);
      const slot = findOrCreateSlot(store, shelfIndex, slotIndex);
      if (!slot || !slot.productId || slot.count <= 0) {
        return { ok: false, reason: 'Slot rak ini sudah kosong.' };
      }
      const pid = slot.productId;
      const meta = PRODUCT_META[pid];
      if (player.heldBox) {
        if (player.heldBox.productId !== pid) {
          return { ok: false, reason: `Kotak di tangan berisi ${PRODUCT_META[player.heldBox.productId].shortName}!` };
        }
        if (player.heldBox.count >= player.heldBox.maxCount) {
          return { ok: false, reason: `Kotak sudah penuh (maks ${player.heldBox.maxCount} pcs)!` };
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
      return {
        ok: true,
        resolvedAction: {
          kind: 'take_from_shelf',
          shelfIndex,
          slotIndex,
          productId: pid,
          slotCount: slot.count,
          nextHeld: player.heldBox,
        },
      };
    }

    case 'set_price': {
      const pid = action.productId as ProductId;
      const meta = PRODUCT_META[pid];
      if (!meta) return { ok: false, reason: 'Produk tidak valid.' };
      const raw = Number(action.newPrice);
      const clamped = Math.max(meta.minPrice, Math.min(meta.maxPrice, Math.round(raw / 500) * 500));
      store.prices[pid] = clamped;
      return { ok: true, resolvedAction: { kind: 'set_price', productId: pid, newPrice: clamped } };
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
      const price = SHELF_BUY_PRICE[category][tier];
      if (store.balance < price) {
        return { ok: false, reason: 'Saldo tidak cukup untuk membeli rak ini!' };
      }
      store.balance -= price;
      store.dayExpenses += price;
      store.shelfTiers[emptyBay.index] = tier;
      return {
        ok: true,
        resolvedAction: { kind: 'buy_shelf', bayIndex: emptyBay.index, tier, category },
      };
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
      const cost = SHELF_BUY_PRICE[bayMeta.category][targetTier] - SHELF_BUY_PRICE[bayMeta.category][currentTier] + 20000;
      if (store.balance < cost) {
        return { ok: false, reason: 'Saldo tidak cukup untuk upgrade rak ini!' };
      }
      store.balance -= cost;
      store.dayExpenses += cost;
      store.shelfTiers[bayIndex] = targetTier;
      return {
        ok: true,
        resolvedAction: { kind: 'upgrade_shelf', bayIndex, targetTier, category: bayMeta.category },
      };
    }

    case 'scan_item': {
      const idx = Number(action.itemIndex);
      const item = room.sim.beltItems[idx];
      if (!item || item.scanned) {
        return { ok: false, reason: 'Barang sudah dipindai!' };
      }
      item.scanned = true;
      item.targetX = Number(action.targetX) || item.targetX;
      item.targetY = Number(action.targetY) || item.targetY;
      item.targetZ = Number(action.targetZ) || item.targetZ;
      return {
        ok: true,
        resolvedAction: {
          kind: 'scan_item',
          itemIndex: idx,
          targetX: item.targetX,
          targetY: item.targetY,
          targetZ: item.targetZ,
          allScanned: room.sim.beltItems.every((i) => i.scanned),
        },
      };
    }

    case 'complete_checkout': {
      if (!room.sim.activeCustomerId || room.sim.beltItems.length === 0) {
        return { ok: false, reason: 'Transaksi sudah diselesaikan pemain lain!' };
      }
      if (!room.sim.beltItems.every((i) => i.scanned)) {
        return { ok: false, reason: 'Pindai semua barang terlebih dahulu!' };
      }
      const method = action.method === 'card' ? 'card' : 'cash';
      const total = room.sim.beltItems.reduce((acc, i) => acc + i.price, 0);
      store.balance += total;
      store.dayRevenue += total;
      store.dayCustomersServed += 1;
      store.dayItemsSold += room.sim.beltItems.length;
      room.sim.beltItems.forEach((item) => {
        store.dayProductSales[item.productId] = (store.dayProductSales[item.productId] ?? 0) + 1;
      });
      const completedCustomerId = room.sim.activeCustomerId;
      room.sim.beltItems = [];
      room.sim.activeCustomerId = null;
      return {
        ok: true,
        resolvedAction: { kind: 'complete_checkout', method, total, completedCustomerId },
      };
    }

    case 'toggle_door': {
      store.isStoreClosing = !store.isStoreClosing;
      room.sim.isStoreClosing = store.isStoreClosing;
      return { ok: true, resolvedAction: { kind: 'toggle_door', isStoreClosing: store.isStoreClosing } };
    }

    case 'toggle_fridge_door': {
      const bayIndex = Number(action.bayIndex);
      const bayMeta = SHELF_BAYS_META[bayIndex];
      if (!bayMeta || bayMeta.category !== 'fridge' || !store.shelfTiers[bayIndex]) {
        return { ok: false, reason: 'Kulkas tidak ditemukan.' };
      }
      return {
        ok: true,
        resolvedAction: {
          kind: 'toggle_fridge_door',
          bayIndex,
          isOpen: Boolean(action.isOpen),
        },
      };
    }

    case 'toggle_timescale': {
      store.timeScale = store.timeScale === 1 ? 3 : 1;
      return { ok: true, resolvedAction: { kind: 'toggle_timescale', timeScale: store.timeScale } };
    }

    case 'close_day': {
      if (room.sim.customers.length > 0 || room.sim.activeCustomerId) {
        return { ok: false, reason: 'Layani atau tunggu pelanggan yang masih di toko keluar dahulu!' };
      }
      store.isStoreClosing = true;
      room.sim.isStoreClosing = true;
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
      room.sim.daySummary = summary;
      return {
        ok: true,
        resolvedAction: {
          kind: 'close_day',
          daySummary: summary,
          salesHistory: store.salesHistory,
          operatingCost: store.dayOperatingCost,
        },
      };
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
      store.dayProductSales = createEmptySalesCounts();
      if (action.nextMarketPrices) store.marketPrices = { ...action.nextMarketPrices };
      if (action.nextWholesalePrices) store.wholesalePrices = { ...action.nextWholesalePrices };
      if (action.nextPrices) store.prices = { ...action.nextPrices };
      room.sim.minuteOfDay = 480;
      room.sim.isStoreClosing = false;
      room.sim.daySummary = null;
      return {
        ok: true,
        resolvedAction: {
          kind: 'next_day',
          day: store.day,
          marketPrices: store.marketPrices,
          wholesalePrices: store.wholesalePrices,
          prices: store.prices,
        },
      };
    }

    default:
      return { ok: false, reason: 'Aksi tidak dikenal.' };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());
  app.use('/api', (_req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false, message: 'Room tidak ditemukan.' });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      playerCount: room.players.size,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      day: room.store.day,
    });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    let pathname = '';
    try {
      pathname = new URL(request.url || '/', 'http://localhost').pathname;
    } catch {
      socket.destroy();
      return;
    }
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    let currentRoom: RoomState | null = null;
    let currentPlayer: CoopPlayer | null = null;

    const cleanupPlayer = () => {
      if (!currentRoom || !currentPlayer) return;
      const room = currentRoom;
      const player = currentPlayer;
      currentRoom = null;
      currentPlayer = null;

      room.players.delete(player.id);

      // If disconnecting player held a box, drop it safely back onto the store floor so stock is never lost
      if (player.heldBox && player.heldBox.count > 0) {
        const droppedCrate: CrateSnapshot = {
          id: `crate_srv_${room.nextCrateSeq++}`,
          productId: player.heldBox.productId,
          count: player.heldBox.count,
          maxCount: player.heldBox.maxCount,
          x: Math.max(-6.2, Math.min(4.8, Number(player.x) || -4.5)),
          y: 0,
          z: Math.max(-5.2, Math.min(5.2, Number(player.z) || 4.0)),
          rotY: 0,
        };
        room.store.crates.push(droppedCrate);
        room.stateVersion += 1;
        broadcastToRoom(room, {
          type: 'store:event',
          stateVersion: room.stateVersion,
          actorId: player.id,
          actorName: player.name,
          action: { kind: 'drop_crate', crate: droppedCrate },
          balance: room.store.balance,
          dayExpenses: room.store.dayExpenses,
          dayRevenue: room.store.dayRevenue,
          dayCustomersServed: room.store.dayCustomersServed,
          dayItemsSold: room.store.dayItemsSold,
          dayProductSales: room.store.dayProductSales,
        });
      }

      if (room.players.size === 0) {
        rooms.delete(room.code);
        return;
      }

      let promotedHostId: string | null = null;
      if (room.hostId === player.id) {
        const nextHost = room.players.values().next().value as CoopPlayer | undefined;
        if (nextHost) {
          nextHost.isHost = true;
          room.hostId = nextHost.id;
          promotedHostId = nextHost.id;
        }
      }

      broadcastToRoom(room, {
        type: 'player:left',
        playerId: player.id,
        playerName: player.name,
        hostId: room.hostId,
        promotedHostId,
        players: serializePlayers(room),
      });
    };

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:create') {
        cleanupPlayer();
        const playerName = String(msg.playerName || 'Pemain 1').trim().slice(0, 18) || 'Pemain 1';
        const initialStore = sanitizeStoreSnapshot(msg.store as StoreSnapshot);
        const code = generateRoomCode();
        const playerId = generateId('p');
        const player: CoopPlayer = {
          id: playerId,
          name: playerName,
          color: PLAYER_COLORS[0],
          isHost: true,
          x: 0.4,
          y: 1.65,
          z: 3.8,
          yaw: 0,
          heldBox: null,
          ws,
        };

        const room: RoomState = {
          code,
          hostId: playerId,
          stateVersion: 1,
          nextCrateSeq: 1,
          players: new Map([[playerId, player]]),
          store: initialStore,
          sim: {
            minuteOfDay: initialStore.minuteOfDay,
            isStoreClosing: initialStore.isStoreClosing,
            storeRating: initialStore.storeRating,
            activeCustomerId: null,
            customers: [],
            beltItems: [],
            daySummary: null,
          },
        };
        rooms.set(code, room);
        currentRoom = room;
        currentPlayer = player;

        sendJson(ws, {
          type: 'room:joined',
          roomCode: code,
          playerId,
          isHost: true,
          hostId: code ? playerId : playerId,
          stateVersion: room.stateVersion,
          players: serializePlayers(room),
          store: room.store,
          sim: room.sim,
        });
        return;
      }

      if (type === 'room:join') {
        cleanupPlayer();
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const playerName = String(msg.playerName || 'Staf Toko').trim().slice(0, 18) || 'Staf Toko';
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: `Room "${code}" tidak ditemukan atau sudah tutup.` });
          return;
        }
        if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
          sendJson(ws, { type: 'room:error', message: `Room "${code}" sudah penuh (maks ${MAX_PLAYERS_PER_ROOM} pemain).` });
          return;
        }

        const usedColors = new Set(Array.from(room.players.values()).map((p) => p.color));
        const color = PLAYER_COLORS.find((c) => !usedColors.has(c)) ?? PLAYER_COLORS[room.players.size % PLAYER_COLORS.length];
        const playerId = generateId('p');
        const spawnOffset = (room.players.size % 4) * 0.65 - 0.8;
        const player: CoopPlayer = {
          id: playerId,
          name: playerName,
          color,
          isHost: false,
          x: 0.4 + spawnOffset,
          y: 1.65,
          z: 4.3,
          yaw: 0,
          heldBox: null,
          ws,
        };

        room.players.set(playerId, player);
        currentRoom = room;
        currentPlayer = player;

        sendJson(ws, {
          type: 'room:joined',
          roomCode: room.code,
          playerId,
          isHost: false,
          hostId: room.hostId,
          stateVersion: room.stateVersion,
          players: serializePlayers(room),
          store: room.store,
          sim: room.sim,
        });

        broadcastToRoom(
          room,
          {
            type: 'player:joined',
            player: {
              id: player.id,
              name: player.name,
              color: player.color,
              isHost: player.isHost,
              x: player.x,
              y: player.y,
              z: player.z,
              yaw: player.yaw,
              heldBox: player.heldBox,
            },
            players: serializePlayers(room),
          },
          playerId
        );
        return;
      }

      if (type === 'room:leave') {
        cleanupPlayer();
        return;
      }

      if (!currentRoom || !currentPlayer) return;

      if (type === 'player:move') {
        currentPlayer.x = Number(msg.x) || 0;
        currentPlayer.y = Number(msg.y) || 1.65;
        currentPlayer.z = Number(msg.z) || 0;
        currentPlayer.yaw = Number(msg.yaw) || 0;
        broadcastToRoom(
          currentRoom,
          {
            type: 'player:moved',
            playerId: currentPlayer.id,
            x: currentPlayer.x,
            y: currentPlayer.y,
            z: currentPlayer.z,
            yaw: currentPlayer.yaw,
            heldBox: currentPlayer.heldBox,
          },
          currentPlayer.id
        );
        return;
      }

      if (type === 'store:action') {
        const result = applyStoreAction(currentRoom, currentPlayer, msg.action);
        if (!result.ok) {
          sendJson(ws, { type: 'store:rejected', reason: result.reason });
          return;
        }
        currentRoom.stateVersion += 1;
        broadcastToRoom(currentRoom, {
          type: 'store:event',
          stateVersion: currentRoom.stateVersion,
          actorId: currentPlayer.id,
          actorName: currentPlayer.name,
          action: result.resolvedAction,
          balance: currentRoom.store.balance,
          dayExpenses: currentRoom.store.dayExpenses,
          dayRevenue: currentRoom.store.dayRevenue,
          dayCustomersServed: currentRoom.store.dayCustomersServed,
          dayItemsSold: currentRoom.store.dayItemsSold,
          dayProductSales: currentRoom.store.dayProductSales,
          players: serializePlayers(currentRoom),
        });
        return;
      }

      // Only the current room Host drives customer shelf picks & simulation snapshots
      if (type === 'sim:customer_took' && currentPlayer.isHost) {
        const shelfIndex = Number(msg.shelfIndex);
        const slotIndex = Number(msg.slotIndex);
        const slot = findOrCreateSlot(currentRoom.store, shelfIndex, slotIndex);
        if (slot && slot.productId && slot.count > 0) {
          slot.count -= 1;
          if (slot.count <= 0) {
            slot.count = 0;
            slot.productId = null;
          }
          broadcastToRoom(
            currentRoom,
            {
              type: 'sim:customer_took',
              shelfIndex,
              slotIndex,
              productId: slot.productId,
              count: slot.count,
            },
            currentPlayer.id
          );
        }
        return;
      }

      if (type === 'sim:snapshot' && currentPlayer.isHost) {
        const snap = msg.snapshot as SimSnapshot | undefined;
        if (!snap) return;
        currentRoom.sim = {
          minuteOfDay: Number(snap.minuteOfDay) || currentRoom.sim.minuteOfDay,
          isStoreClosing: Boolean(snap.isStoreClosing),
          storeRating: Number(snap.storeRating) || currentRoom.store.storeRating,
          activeCustomerId: snap.activeCustomerId ?? null,
          customers: Array.isArray(snap.customers) ? snap.customers : [],
          beltItems: Array.isArray(snap.beltItems) ? snap.beltItems : [],
          daySummary: snap.daySummary ?? null,
        };
        currentRoom.store.minuteOfDay = currentRoom.sim.minuteOfDay;
        currentRoom.store.isStoreClosing = currentRoom.sim.isStoreClosing;
        currentRoom.store.storeRating = currentRoom.sim.storeRating;

        broadcastToRoom(
          currentRoom,
          {
            type: 'sim:snapshot',
            snapshot: currentRoom.sim,
          },
          currentPlayer.id
        );
      }
    });

    ws.on('close', cleanupPlayer);
    ws.on('error', cleanupPlayer);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer, path: '/vite-hmr' },
        ws: { server: httpServer, path: '/vite-hmr' },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Toko Segar 3D server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
