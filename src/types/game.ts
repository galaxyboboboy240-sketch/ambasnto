export type ProductCategory = 'general' | 'fruit' | 'fridge';

export type ProductId =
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

export interface ProductDef {
  id: ProductId;
  category: ProductCategory;
  fridgeDrink?: boolean;
  name: string;
  shortName: string;
  unitLabel: string;
  wholesaleBoxPrice: number; // Cost per box
  itemsPerBox: number;
  basePrice: number; // Recommended retail price per unit
  minPrice: number;
  maxPrice: number;
  primaryColor: string;
  accentColor: string;
  labelBg: string;
}

export const PRODUCTS: Record<ProductId, ProductDef> = {
  milk: {
    id: 'milk',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Susu Segar UHT',
    shortName: 'Susu Segar',
    unitLabel: '1L',
    wholesaleBoxPrice: 90000,
    itemsPerBox: 6,
    basePrice: 16500,
    minPrice: 12500,
    maxPrice: 22500,
    primaryColor: '#2563eb',
    accentColor: '#dbeafe',
    labelBg: '#eff6ff',
  },
  bread: {
    id: 'bread',
    category: 'general',
    name: 'Roti Tawar Gandum',
    shortName: 'Roti Tawar',
    unitLabel: '400g',
    wholesaleBoxPrice: 78000,
    itemsPerBox: 6,
    basePrice: 14500,
    minPrice: 11000,
    maxPrice: 19500,
    primaryColor: '#d97706',
    accentColor: '#fef3c7',
    labelBg: '#fffbeb',
  },
  coffee: {
    id: 'coffee',
    category: 'general',
    name: 'Kopi Arabika Bubuk',
    shortName: 'Kopi Arabika',
    unitLabel: '200g',
    wholesaleBoxPrice: 147000,
    itemsPerBox: 6,
    basePrice: 27000,
    minPrice: 21000,
    maxPrice: 36500,
    primaryColor: '#78350f',
    accentColor: '#fde68a',
    labelBg: '#fefce8',
  },
  juice: {
    id: 'juice',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Jus Jeruk Murni',
    shortName: 'Jus Jeruk',
    unitLabel: '500ml',
    wholesaleBoxPrice: 84000,
    itemsPerBox: 6,
    basePrice: 15500,
    minPrice: 11500,
    maxPrice: 21000,
    primaryColor: '#ea580c',
    accentColor: '#ffedd5',
    labelBg: '#fff7ed',
  },
  cereal: {
    id: 'cereal',
    category: 'general',
    name: 'Sereal Sarapan Madu',
    shortName: 'Sereal Madu',
    unitLabel: '350g',
    wholesaleBoxPrice: 123000,
    itemsPerBox: 6,
    basePrice: 22500,
    minPrice: 17000,
    maxPrice: 30500,
    primaryColor: '#059669',
    accentColor: '#d1fae5',
    labelBg: '#ecfdf5',
  },
  chips: {
    id: 'chips',
    category: 'general',
    name: 'Keripik Kentang BBQ',
    shortName: 'Keripik BBQ',
    unitLabel: '120g',
    wholesaleBoxPrice: 75000,
    itemsPerBox: 6,
    basePrice: 13500,
    minPrice: 10500,
    maxPrice: 18500,
    primaryColor: '#b91c1c',
    accentColor: '#fecaca',
    labelBg: '#fef2f2',
  },
  chocolate: {
    id: 'chocolate',
    category: 'general',
    name: 'Cokelat Batang Susu',
    shortName: 'Cokelat Susu',
    unitLabel: '90g',
    wholesaleBoxPrice: 99000,
    itemsPerBox: 6,
    basePrice: 18000,
    minPrice: 14000,
    maxPrice: 24500,
    primaryColor: '#6b21a8',
    accentColor: '#e9d5ff',
    labelBg: '#faf5ff',
  },
  biscuit: {
    id: 'biscuit',
    category: 'general',
    name: 'Biskuit Krim Cokelat',
    shortName: 'Biskuit Krim',
    unitLabel: '160g',
    wholesaleBoxPrice: 63000,
    itemsPerBox: 6,
    basePrice: 11500,
    minPrice: 9000,
    maxPrice: 15500,
    primaryColor: '#1d4ed8',
    accentColor: '#bfdbfe',
    labelBg: '#eff6ff',
  },
  wafer: {
    id: 'wafer',
    category: 'general',
    name: 'Wafer Krim Vanila',
    shortName: 'Wafer Vanila',
    unitLabel: '140g',
    wholesaleBoxPrice: 69000,
    itemsPerBox: 6,
    basePrice: 12500,
    minPrice: 9500,
    maxPrice: 17000,
    primaryColor: '#0284c7',
    accentColor: '#bae6fd',
    labelBg: '#f0f9ff',
  },
  crackers: {
    id: 'crackers',
    category: 'general',
    name: 'Biskuit Krekers Asin',
    shortName: 'Krekers Asin',
    unitLabel: '180g',
    wholesaleBoxPrice: 57000,
    itemsPerBox: 6,
    basePrice: 10500,
    minPrice: 8000,
    maxPrice: 14500,
    primaryColor: '#be123c',
    accentColor: '#fecdd3',
    labelBg: '#fff1f2',
  },
  noodle_cup: {
    id: 'noodle_cup',
    category: 'general',
    name: 'Mi Gelas Kuah Pedas',
    shortName: 'Mi Gelas',
    unitLabel: '75g',
    wholesaleBoxPrice: 48000,
    itemsPerBox: 6,
    basePrice: 8500,
    minPrice: 6500,
    maxPrice: 11500,
    primaryColor: '#e11d48',
    accentColor: '#ffe4e6',
    labelBg: '#fff1f2',
  },
  soda: {
    id: 'soda',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Minuman Soda Lemon',
    shortName: 'Soda Lemon',
    unitLabel: '330ml',
    wholesaleBoxPrice: 51000,
    itemsPerBox: 6,
    basePrice: 9500,
    minPrice: 7500,
    maxPrice: 13000,
    primaryColor: '#0d9488',
    accentColor: '#ccfbf1',
    labelBg: '#f0fdfa',
  },
  tea_bottle: {
    id: 'tea_bottle',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Teh Melati Dingin',
    shortName: 'Teh Melati',
    unitLabel: '350ml',
    wholesaleBoxPrice: 48000,
    itemsPerBox: 6,
    basePrice: 9000,
    minPrice: 7000,
    maxPrice: 12500,
    primaryColor: '#65a30d',
    accentColor: '#ecfccb',
    labelBg: '#f7fee7',
  },
  nuts: {
    id: 'nuts',
    category: 'general',
    name: 'Kacang Panggang Gurih',
    shortName: 'Kacang Gurih',
    unitLabel: '130g',
    wholesaleBoxPrice: 87000,
    itemsPerBox: 6,
    basePrice: 16000,
    minPrice: 12500,
    maxPrice: 21500,
    primaryColor: '#b45309',
    accentColor: '#fde68a',
    labelBg: '#fffbeb',
  },
  popcorn: {
    id: 'popcorn',
    category: 'general',
    name: 'Popcorn Karamel Manis',
    shortName: 'Popcorn Manis',
    unitLabel: '110g',
    wholesaleBoxPrice: 81000,
    itemsPerBox: 6,
    basePrice: 15000,
    minPrice: 11500,
    maxPrice: 20500,
    primaryColor: '#c2410c',
    accentColor: '#fed7aa',
    labelBg: '#fff7ed',
  },
  rice: {
    id: 'rice',
    category: 'general',
    name: 'Beras Pulen Premium',
    shortName: 'Beras 2kg',
    unitLabel: '2kg',
    wholesaleBoxPrice: 156000,
    itemsPerBox: 6,
    basePrice: 28500,
    minPrice: 22000,
    maxPrice: 38000,
    primaryColor: '#15803d',
    accentColor: '#dcfce7',
    labelBg: '#f0fdf4',
  },
  cooking_oil: {
    id: 'cooking_oil',
    category: 'general',
    name: 'Minyak Goreng Sawit',
    shortName: 'Minyak 1L',
    unitLabel: '1L',
    wholesaleBoxPrice: 96000,
    itemsPerBox: 6,
    basePrice: 17500,
    minPrice: 13500,
    maxPrice: 23500,
    primaryColor: '#ca8a04',
    accentColor: '#fef08a',
    labelBg: '#fefce8',
  },
  sugar: {
    id: 'sugar',
    category: 'general',
    name: 'Gula Pasir Putih',
    shortName: 'Gula 1kg',
    unitLabel: '1kg',
    wholesaleBoxPrice: 90000,
    itemsPerBox: 6,
    basePrice: 16500,
    minPrice: 12500,
    maxPrice: 22000,
    primaryColor: '#0284c7',
    accentColor: '#e0f2fe',
    labelBg: '#f0f9ff',
  },
  flour: {
    id: 'flour',
    category: 'general',
    name: 'Tepung Terigu Serbaguna',
    shortName: 'Tepung 1kg',
    unitLabel: '1kg',
    wholesaleBoxPrice: 69000,
    itemsPerBox: 6,
    basePrice: 12500,
    minPrice: 9500,
    maxPrice: 17000,
    primaryColor: '#2563eb',
    accentColor: '#dbeafe',
    labelBg: '#eff6ff',
  },
  noodle_pack: {
    id: 'noodle_pack',
    category: 'general',
    name: 'Mi Instan Goreng',
    shortName: 'Mi Goreng',
    unitLabel: '85g',
    wholesaleBoxPrice: 21000,
    itemsPerBox: 6,
    basePrice: 4000,
    minPrice: 3000,
    maxPrice: 5500,
    primaryColor: '#dc2626',
    accentColor: '#fee2e2',
    labelBg: '#fef2f2',
  },
  soy_sauce: {
    id: 'soy_sauce',
    category: 'general',
    name: 'Kecap Manis Botol',
    shortName: 'Kecap 275ml',
    unitLabel: '275ml',
    wholesaleBoxPrice: 78000,
    itemsPerBox: 6,
    basePrice: 14500,
    minPrice: 11000,
    maxPrice: 19500,
    primaryColor: '#451a03',
    accentColor: '#fde68a',
    labelBg: '#fffbeb',
  },
  chili_sauce: {
    id: 'chili_sauce',
    category: 'general',
    name: 'Saus Sambal Pedas',
    shortName: 'Saus Sambal',
    unitLabel: '335ml',
    wholesaleBoxPrice: 75000,
    itemsPerBox: 6,
    basePrice: 14000,
    minPrice: 10500,
    maxPrice: 19000,
    primaryColor: '#b91c1c',
    accentColor: '#fecaca',
    labelBg: '#fef2f2',
  },
  sardines: {
    id: 'sardines',
    category: 'general',
    name: 'Sarden Saus Tomat',
    shortName: 'Sarden Kaleng',
    unitLabel: '155g',
    wholesaleBoxPrice: 60000,
    itemsPerBox: 6,
    basePrice: 11000,
    minPrice: 8500,
    maxPrice: 15000,
    primaryColor: '#991b1b',
    accentColor: '#fecaca',
    labelBg: '#fef2f2',
  },
  cheese: {
    id: 'cheese',
    category: 'general',
    name: 'Keju Cheddar Blok',
    shortName: 'Keju Blok',
    unitLabel: '165g',
    wholesaleBoxPrice: 120000,
    itemsPerBox: 6,
    basePrice: 22000,
    minPrice: 17000,
    maxPrice: 29500,
    primaryColor: '#d97706',
    accentColor: '#fef3c7',
    labelBg: '#fffbeb',
  },
  yogurt: {
    id: 'yogurt',
    category: 'general',
    name: 'Yogurt Stroberi Segar',
    shortName: 'Yogurt Cup',
    unitLabel: '180ml',
    wholesaleBoxPrice: 54000,
    itemsPerBox: 6,
    basePrice: 10000,
    minPrice: 7500,
    maxPrice: 13500,
    primaryColor: '#db2777',
    accentColor: '#fce7f3',
    labelBg: '#fdf2f8',
  },
  butter: {
    id: 'butter',
    category: 'general',
    name: 'Mentega Asin Kemasan',
    shortName: 'Mentega 200g',
    unitLabel: '200g',
    wholesaleBoxPrice: 102000,
    itemsPerBox: 6,
    basePrice: 18500,
    minPrice: 14500,
    maxPrice: 25000,
    primaryColor: '#eab308',
    accentColor: '#fef9c3',
    labelBg: '#fefce8',
  },
  condensed_milk: {
    id: 'condensed_milk',
    category: 'general',
    name: 'Susu Kental Manis',
    shortName: 'SKM Kaleng',
    unitLabel: '370g',
    wholesaleBoxPrice: 69000,
    itemsPerBox: 6,
    basePrice: 12500,
    minPrice: 9500,
    maxPrice: 17000,
    primaryColor: '#0369a1',
    accentColor: '#e0f2fe',
    labelBg: '#f0f9ff',
  },
  chocolate_spread: {
    id: 'chocolate_spread',
    category: 'general',
    name: 'Selai Cokelat Hazelnut',
    shortName: 'Selai Cokelat',
    unitLabel: '250g',
    wholesaleBoxPrice: 135000,
    itemsPerBox: 6,
    basePrice: 24500,
    minPrice: 19000,
    maxPrice: 33000,
    primaryColor: '#78350f',
    accentColor: '#fef3c7',
    labelBg: '#fffbeb',
  },
  ice_cream: {
    id: 'ice_cream',
    category: 'general',
    name: 'Es Krim Vanila Cup',
    shortName: 'Es Krim Cup',
    unitLabel: '150ml',
    wholesaleBoxPrice: 57000,
    itemsPerBox: 6,
    basePrice: 10500,
    minPrice: 8000,
    maxPrice: 14500,
    primaryColor: '#0891b2',
    accentColor: '#cffafe',
    labelBg: '#ecfeff',
  },
  oats: {
    id: 'oats',
    category: 'general',
    name: 'Oatmeal Sarapan Sehat',
    shortName: 'Oatmeal 400g',
    unitLabel: '400g',
    wholesaleBoxPrice: 111000,
    itemsPerBox: 6,
    basePrice: 20500,
    minPrice: 16000,
    maxPrice: 27500,
    primaryColor: '#0f766e',
    accentColor: '#ccfbf1',
    labelBg: '#f0fdfa',
  },
  candy: {
    id: 'candy',
    category: 'general',
    name: 'Permen Mint Segar',
    shortName: 'Permen Mint',
    unitLabel: '120g',
    wholesaleBoxPrice: 45000,
    itemsPerBox: 6,
    basePrice: 8500,
    minPrice: 6500,
    maxPrice: 11500,
    primaryColor: '#059669',
    accentColor: '#d1fae5',
    labelBg: '#ecfdf5',
  },
  cassava_chips: {
    id: 'cassava_chips',
    category: 'general',
    name: 'Keripik Singkong Balado',
    shortName: 'Keripik Balado',
    unitLabel: '150g',
    wholesaleBoxPrice: 63000,
    itemsPerBox: 6,
    basePrice: 11500,
    minPrice: 9000,
    maxPrice: 15500,
    primaryColor: '#e11d48',
    accentColor: '#ffe4e6',
    labelBg: '#fff1f2',
  },
  pudding: {
    id: 'pudding',
    category: 'general',
    name: 'Puding Cokelat Instan',
    shortName: 'Puding Instan',
    unitLabel: '145g',
    wholesaleBoxPrice: 54000,
    itemsPerBox: 6,
    basePrice: 10000,
    minPrice: 7500,
    maxPrice: 13500,
    primaryColor: '#9333ea',
    accentColor: '#f3e8ff',
    labelBg: '#faf5ff',
  },
  honey: {
    id: 'honey',
    category: 'general',
    name: 'Madu Hutan Murni',
    shortName: 'Madu 250ml',
    unitLabel: '250ml',
    wholesaleBoxPrice: 150000,
    itemsPerBox: 6,
    basePrice: 27500,
    minPrice: 21500,
    maxPrice: 37000,
    primaryColor: '#b45309',
    accentColor: '#fde68a',
    labelBg: '#fffbeb',
  },
  coffee_milk: {
    id: 'coffee_milk',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Kopi Susu Botol Dingin',
    shortName: 'Kopi Susu',
    unitLabel: '250ml',
    wholesaleBoxPrice: 51000,
    itemsPerBox: 6,
    basePrice: 9500,
    minPrice: 7500,
    maxPrice: 13000,
    primaryColor: '#57534e',
    accentColor: '#e7e5e4',
    labelBg: '#f5f5f4',
  },
  marshmallow: {
    id: 'marshmallow',
    category: 'general',
    name: 'Marshmallow Stroberi Manis',
    shortName: 'Marshmallow',
    unitLabel: '80g',
    wholesaleBoxPrice: 54000,
    itemsPerBox: 6,
    basePrice: 10000,
    minPrice: 7500,
    maxPrice: 13500,
    primaryColor: '#ec4899',
    accentColor: '#fbcfe8',
    labelBg: '#fdf2f8',
  },
  seaweed: {
    id: 'seaweed',
    category: 'general',
    name: 'Rumput Laut Panggang Crispy',
    shortName: 'Nori Panggang',
    unitLabel: '30g',
    wholesaleBoxPrice: 45000,
    itemsPerBox: 6,
    basePrice: 8500,
    minPrice: 6500,
    maxPrice: 11500,
    primaryColor: '#166534',
    accentColor: '#dcfce7',
    labelBg: '#f0fdf4',
  },
  granola: {
    id: 'granola',
    category: 'general',
    name: 'Granola Kismis Panggang',
    shortName: 'Granola 250g',
    unitLabel: '250g',
    wholesaleBoxPrice: 126000,
    itemsPerBox: 6,
    basePrice: 23000,
    minPrice: 18000,
    maxPrice: 31000,
    primaryColor: '#92400e',
    accentColor: '#fef3c7',
    labelBg: '#fffbeb',
  },
  soy_milk: {
    id: 'soy_milk',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Susu Kedelai Murni',
    shortName: 'Susu Kedelai',
    unitLabel: '300ml',
    wholesaleBoxPrice: 48000,
    itemsPerBox: 6,
    basePrice: 9000,
    minPrice: 7000,
    maxPrice: 12500,
    primaryColor: '#65a30d',
    accentColor: '#ecfccb',
    labelBg: '#f7fee7',
  },
  tuna_can: {
    id: 'tuna_can',
    category: 'general',
    name: 'Tuna Kaleng Pedas',
    shortName: 'Tuna Kaleng',
    unitLabel: '185g',
    wholesaleBoxPrice: 96000,
    itemsPerBox: 6,
    basePrice: 17500,
    minPrice: 13500,
    maxPrice: 23500,
    primaryColor: '#0f766e',
    accentColor: '#ccfbf1',
    labelBg: '#f0fdfa',
  },
  mayonnaise: {
    id: 'mayonnaise',
    category: 'general',
    name: 'Mayones Creamy Botol',
    shortName: 'Mayones 250ml',
    unitLabel: '250ml',
    wholesaleBoxPrice: 84000,
    itemsPerBox: 6,
    basePrice: 15500,
    minPrice: 12000,
    maxPrice: 21000,
    primaryColor: '#ca8a04',
    accentColor: '#fef9c3',
    labelBg: '#fefce8',
  },
  pasta: {
    id: 'pasta',
    category: 'general',
    name: 'Spaghetti Pasta Italia',
    shortName: 'Spaghetti 450g',
    unitLabel: '450g',
    wholesaleBoxPrice: 75000,
    itemsPerBox: 6,
    basePrice: 14000,
    minPrice: 10500,
    maxPrice: 19000,
    primaryColor: '#b45309',
    accentColor: '#ffedd5',
    labelBg: '#fff7ed',
  },
  donut_pack: {
    id: 'donut_pack',
    category: 'general',
    name: 'Donat Cokelat Mini',
    shortName: 'Donat Mini',
    unitLabel: '180g',
    wholesaleBoxPrice: 72000,
    itemsPerBox: 6,
    basePrice: 13000,
    minPrice: 10000,
    maxPrice: 17500,
    primaryColor: '#be185d',
    accentColor: '#fce7f3',
    labelBg: '#fdf2f8',
  },
  peanut_butter: {
    id: 'peanut_butter',
    category: 'general',
    name: 'Selai Kacang Creamy',
    shortName: 'Selai Kacang',
    unitLabel: '250g',
    wholesaleBoxPrice: 114000,
    itemsPerBox: 6,
    basePrice: 21000,
    minPrice: 16000,
    maxPrice: 28500,
    primaryColor: '#a16207',
    accentColor: '#fef3c7',
    labelBg: '#fffbeb',
  },
  coconut_water: {
    id: 'coconut_water',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Air Kelapa Segar Kaleng',
    shortName: 'Air Kelapa',
    unitLabel: '330ml',
    wholesaleBoxPrice: 51000,
    itemsPerBox: 6,
    basePrice: 9500,
    minPrice: 7500,
    maxPrice: 13000,
    primaryColor: '#0284c7',
    accentColor: '#e0f2fe',
    labelBg: '#f0f9ff',
  },
  mineral_water: {
    id: 'mineral_water',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Air Mineral Pegunungan',
    shortName: 'Air Mineral',
    unitLabel: '600ml',
    wholesaleBoxPrice: 24000,
    itemsPerBox: 6,
    basePrice: 4500,
    minPrice: 3500,
    maxPrice: 6000,
    primaryColor: '#0284c7',
    accentColor: '#e0f2fe',
    labelBg: '#f0f9ff',
  },
  matcha_latte: {
    id: 'matcha_latte',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Matcha Latte Dingin',
    shortName: 'Matcha Latte',
    unitLabel: '300ml',
    wholesaleBoxPrice: 66000,
    itemsPerBox: 6,
    basePrice: 12000,
    minPrice: 9500,
    maxPrice: 16500,
    primaryColor: '#15803d',
    accentColor: '#dcfce7',
    labelBg: '#f0fdf4',
  },
  lychee_tea: {
    id: 'lychee_tea',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Teh Leci Segar',
    shortName: 'Teh Leci',
    unitLabel: '350ml',
    wholesaleBoxPrice: 51000,
    itemsPerBox: 6,
    basePrice: 9500,
    minPrice: 7500,
    maxPrice: 13000,
    primaryColor: '#e11d48',
    accentColor: '#ffe4e6',
    labelBg: '#fff1f2',
  },
  mango_juice: {
    id: 'mango_juice',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Jus Mangga Harum',
    shortName: 'Jus Mangga',
    unitLabel: '500ml',
    wholesaleBoxPrice: 84000,
    itemsPerBox: 6,
    basePrice: 15500,
    minPrice: 11500,
    maxPrice: 21000,
    primaryColor: '#f59e0b',
    accentColor: '#fef3c7',
    labelBg: '#fffbeb',
  },
  isotonic_drink: {
    id: 'isotonic_drink',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Minuman Isotonik Ion',
    shortName: 'Isotonik Ion',
    unitLabel: '500ml',
    wholesaleBoxPrice: 48000,
    itemsPerBox: 6,
    basePrice: 9000,
    minPrice: 7000,
    maxPrice: 12500,
    primaryColor: '#0ea5e9',
    accentColor: '#bae6fd',
    labelBg: '#f0f9ff',
  },
  lemon_tea: {
    id: 'lemon_tea',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Teh Lemon Es',
    shortName: 'Teh Lemon',
    unitLabel: '350ml',
    wholesaleBoxPrice: 51000,
    itemsPerBox: 6,
    basePrice: 9500,
    minPrice: 7500,
    maxPrice: 13000,
    primaryColor: '#ca8a04',
    accentColor: '#fef9c3',
    labelBg: '#fefce8',
  },
  chocolate_milk: {
    id: 'chocolate_milk',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Susu Cokelat UHT',
    shortName: 'Susu Cokelat',
    unitLabel: '1L',
    wholesaleBoxPrice: 93000,
    itemsPerBox: 6,
    basePrice: 17000,
    minPrice: 13000,
    maxPrice: 23000,
    primaryColor: '#78350f',
    accentColor: '#fde68a',
    labelBg: '#fffbeb',
  },
  strawberry_milk: {
    id: 'strawberry_milk',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Susu Stroberi Segar',
    shortName: 'Susu Stroberi',
    unitLabel: '1L',
    wholesaleBoxPrice: 93000,
    itemsPerBox: 6,
    basePrice: 17000,
    minPrice: 13000,
    maxPrice: 23000,
    primaryColor: '#db2777',
    accentColor: '#fce7f3',
    labelBg: '#fdf2f8',
  },
  almond_milk: {
    id: 'almond_milk',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Susu Almond Panggang',
    shortName: 'Susu Almond',
    unitLabel: '1L',
    wholesaleBoxPrice: 126000,
    itemsPerBox: 6,
    basePrice: 23000,
    minPrice: 18000,
    maxPrice: 31000,
    primaryColor: '#b45309',
    accentColor: '#ffedd5',
    labelBg: '#fff7ed',
  },
  apple_juice: {
    id: 'apple_juice',
    category: 'fridge',
    fridgeDrink: true,
    name: 'Jus Apel Kemasan',
    shortName: 'Jus Apel',
    unitLabel: '1L',
    wholesaleBoxPrice: 87000,
    itemsPerBox: 6,
    basePrice: 16000,
    minPrice: 12000,
    maxPrice: 21500,
    primaryColor: '#65a30d',
    accentColor: '#ecfccb',
    labelBg: '#f7fee7',
  },
  apple: {
    id: 'apple',
    category: 'fruit',
    name: 'Apel Merah Segar',
    shortName: 'Apel Merah',
    unitLabel: '1 kg',
    wholesaleBoxPrice: 72000,
    itemsPerBox: 6,
    basePrice: 12500,
    minPrice: 10500,
    maxPrice: 13500,
    primaryColor: '#dc2626',
    accentColor: '#fee2e2',
    labelBg: '#fef2f2',
  },
  orange: {
    id: 'orange',
    category: 'fruit',
    name: 'Jeruk Manis Navel',
    shortName: 'Jeruk Manis',
    unitLabel: '1 kg',
    wholesaleBoxPrice: 66000,
    itemsPerBox: 6,
    basePrice: 11500,
    minPrice: 9500,
    maxPrice: 12500,
    primaryColor: '#ea580c',
    accentColor: '#ffedd5',
    labelBg: '#fff7ed',
  },
  banana: {
    id: 'banana',
    category: 'fruit',
    name: 'Pisang Cavendish',
    shortName: 'Pisang Segar',
    unitLabel: '1 sisir',
    wholesaleBoxPrice: 78000,
    itemsPerBox: 6,
    basePrice: 13500,
    minPrice: 11500,
    maxPrice: 14500,
    primaryColor: '#ca8a04',
    accentColor: '#fef9c3',
    labelBg: '#fefce8',
  },
  watermelon: {
    id: 'watermelon',
    category: 'fruit',
    name: 'Semangka Merah',
    shortName: 'Semangka',
    unitLabel: '1 buah',
    wholesaleBoxPrice: 96000,
    itemsPerBox: 6,
    basePrice: 17000,
    minPrice: 14000,
    maxPrice: 18000,
    primaryColor: '#16a34a',
    accentColor: '#dcfce7',
    labelBg: '#f0fdf4',
  },
  grape: {
    id: 'grape',
    category: 'fruit',
    name: 'Anggur Ungu Manis',
    shortName: 'Anggur Ungu',
    unitLabel: '500g',
    wholesaleBoxPrice: 108000,
    itemsPerBox: 6,
    basePrice: 19000,
    minPrice: 16000,
    maxPrice: 20500,
    primaryColor: '#7e22ce',
    accentColor: '#f3e8ff',
    labelBg: '#faf5ff',
  },
  mango: {
    id: 'mango',
    category: 'fruit',
    name: 'Mangga Harum Manis',
    shortName: 'Mangga Harum',
    unitLabel: '1 kg',
    wholesaleBoxPrice: 84000,
    itemsPerBox: 6,
    basePrice: 14500,
    minPrice: 12000,
    maxPrice: 15500,
    primaryColor: '#eab308',
    accentColor: '#fef9c3',
    labelBg: '#fefce8',
  },
  strawberry: {
    id: 'strawberry',
    category: 'fruit',
    name: 'Stroberi Segar',
    shortName: 'Stroberi',
    unitLabel: '250g',
    wholesaleBoxPrice: 90000,
    itemsPerBox: 6,
    basePrice: 15500,
    minPrice: 13000,
    maxPrice: 17000,
    primaryColor: '#e11d48',
    accentColor: '#ffe4e6',
    labelBg: '#fff1f2',
  },
  pineapple: {
    id: 'pineapple',
    category: 'fruit',
    name: 'Nanas Madu Subang',
    shortName: 'Nanas Madu',
    unitLabel: '1 buah',
    wholesaleBoxPrice: 69000,
    itemsPerBox: 6,
    basePrice: 12000,
    minPrice: 10000,
    maxPrice: 13000,
    primaryColor: '#d97706',
    accentColor: '#fef3c7',
    labelBg: '#fffbeb',
  },
  avocado: {
    id: 'avocado',
    category: 'fruit',
    name: 'Alpukat Mentega',
    shortName: 'Alpukat',
    unitLabel: '1 kg',
    wholesaleBoxPrice: 99000,
    itemsPerBox: 6,
    basePrice: 17500,
    minPrice: 14500,
    maxPrice: 18500,
    primaryColor: '#3f6212',
    accentColor: '#ecfccb',
    labelBg: '#f7fee7',
  },
  papaya: {
    id: 'papaya',
    category: 'fruit',
    name: 'Pepaya California',
    shortName: 'Pepaya',
    unitLabel: '1 buah',
    wholesaleBoxPrice: 57000,
    itemsPerBox: 6,
    basePrice: 10000,
    minPrice: 8000,
    maxPrice: 11000,
    primaryColor: '#ea580c',
    accentColor: '#ffedd5',
    labelBg: '#fff7ed',
  },
  melon: {
    id: 'melon',
    category: 'fruit',
    name: 'Melon Madu Hijau',
    shortName: 'Melon Madu',
    unitLabel: '1 buah',
    wholesaleBoxPrice: 102000,
    itemsPerBox: 6,
    basePrice: 18000,
    minPrice: 15000,
    maxPrice: 19000,
    primaryColor: '#65a30d',
    accentColor: '#ecfccb',
    labelBg: '#f7fee7',
  },
  dragonfruit: {
    id: 'dragonfruit',
    category: 'fruit',
    name: 'Buah Naga Merah',
    shortName: 'Buah Naga',
    unitLabel: '1 kg',
    wholesaleBoxPrice: 84000,
    itemsPerBox: 6,
    basePrice: 14500,
    minPrice: 12000,
    maxPrice: 16000,
    primaryColor: '#be185d',
    accentColor: '#fce7f3',
    labelBg: '#fdf2f8',
  },
  kiwi: {
    id: 'kiwi',
    category: 'fruit',
    name: 'Kiwi Hijau Segar',
    shortName: 'Kiwi Hijau',
    unitLabel: '500g',
    wholesaleBoxPrice: 114000,
    itemsPerBox: 6,
    basePrice: 20000,
    minPrice: 16500,
    maxPrice: 21500,
    primaryColor: '#854d0e',
    accentColor: '#fef3c7',
    labelBg: '#fefce8',
  },
  pear: {
    id: 'pear',
    category: 'fruit',
    name: 'Pir Madu Segar',
    shortName: 'Pir Madu',
    unitLabel: '1 kg',
    wholesaleBoxPrice: 90000,
    itemsPerBox: 6,
    basePrice: 15500,
    minPrice: 13000,
    maxPrice: 17000,
    primaryColor: '#84cc16',
    accentColor: '#ecfccb',
    labelBg: '#f7fee7',
  },
  durian: {
    id: 'durian',
    category: 'fruit',
    name: 'Durian Monthong',
    shortName: 'Durian',
    unitLabel: '1 buah',
    wholesaleBoxPrice: 138000,
    itemsPerBox: 6,
    basePrice: 24500,
    minPrice: 20500,
    maxPrice: 26000,
    primaryColor: '#a16207',
    accentColor: '#fef08a',
    labelBg: '#fefce8',
  },
  mangosteen: {
    id: 'mangosteen',
    category: 'fruit',
    name: 'Manggis Segar',
    shortName: 'Manggis',
    unitLabel: '500g',
    wholesaleBoxPrice: 93000,
    itemsPerBox: 6,
    basePrice: 16500,
    minPrice: 13500,
    maxPrice: 17500,
    primaryColor: '#581c87',
    accentColor: '#f3e8ff',
    labelBg: '#faf5ff',
  },
  rambutan: {
    id: 'rambutan',
    category: 'fruit',
    name: 'Rambutan Binjai',
    shortName: 'Rambutan',
    unitLabel: '1 kg',
    wholesaleBoxPrice: 66000,
    itemsPerBox: 6,
    basePrice: 11500,
    minPrice: 9500,
    maxPrice: 12500,
    primaryColor: '#dc2626',
    accentColor: '#fee2e2',
    labelBg: '#fef2f2',
  },
  salak: {
    id: 'salak',
    category: 'fruit',
    name: 'Salak Pondoh',
    shortName: 'Salak Pondoh',
    unitLabel: '1 kg',
    wholesaleBoxPrice: 57000,
    itemsPerBox: 6,
    basePrice: 10000,
    minPrice: 8000,
    maxPrice: 11000,
    primaryColor: '#78350f',
    accentColor: '#fef3c7',
    labelBg: '#fffbeb',
  },
  guava: {
    id: 'guava',
    category: 'fruit',
    name: 'Jambu Kristal',
    shortName: 'Jambu Kristal',
    unitLabel: '1 kg',
    wholesaleBoxPrice: 63000,
    itemsPerBox: 6,
    basePrice: 11000,
    minPrice: 9000,
    maxPrice: 12000,
    primaryColor: '#22c55e',
    accentColor: '#dcfce7',
    labelBg: '#f0fdf4',
  },
  lemon: {
    id: 'lemon',
    category: 'fruit',
    name: 'Lemon Kuning Impor',
    shortName: 'Lemon',
    unitLabel: '500g',
    wholesaleBoxPrice: 81000,
    itemsPerBox: 6,
    basePrice: 14000,
    minPrice: 11500,
    maxPrice: 15500,
    primaryColor: '#eab308',
    accentColor: '#fef9c3',
    labelBg: '#fefce8',
  },
  blueberry: {
    id: 'blueberry',
    category: 'fruit',
    name: 'Blueberry Segar',
    shortName: 'Blueberry',
    unitLabel: '125g',
    wholesaleBoxPrice: 120000,
    itemsPerBox: 6,
    basePrice: 21000,
    minPrice: 17500,
    maxPrice: 22500,
    primaryColor: '#1d4ed8',
    accentColor: '#dbeafe',
    labelBg: '#eff6ff',
  },
  cherry: {
    id: 'cherry',
    category: 'fruit',
    name: 'Ceri Merah Manis',
    shortName: 'Ceri Merah',
    unitLabel: '250g',
    wholesaleBoxPrice: 126000,
    itemsPerBox: 6,
    basePrice: 22000,
    minPrice: 18500,
    maxPrice: 23500,
    primaryColor: '#be123c',
    accentColor: '#ffe4e6',
    labelBg: '#fff1f2',
  },
  pomegranate: {
    id: 'pomegranate',
    category: 'fruit',
    name: 'Delima Merah',
    shortName: 'Delima',
    unitLabel: '1 buah',
    wholesaleBoxPrice: 102000,
    itemsPerBox: 6,
    basePrice: 18000,
    minPrice: 15000,
    maxPrice: 19500,
    primaryColor: '#9f1239',
    accentColor: '#ffe4e6',
    labelBg: '#fff1f2',
  },
  starfruit: {
    id: 'starfruit',
    category: 'fruit',
    name: 'Belimbing Madu',
    shortName: 'Belimbing',
    unitLabel: '1 kg',
    wholesaleBoxPrice: 60000,
    itemsPerBox: 6,
    basePrice: 10500,
    minPrice: 8500,
    maxPrice: 11500,
    primaryColor: '#ca8a04',
    accentColor: '#fef08a',
    labelBg: '#fefce8',
  },
  coconut: {
    id: 'coconut',
    category: 'fruit',
    name: 'Kelapa Muda Segar',
    shortName: 'Kelapa Muda',
    unitLabel: '1 buah',
    wholesaleBoxPrice: 51000,
    itemsPerBox: 6,
    basePrice: 9000,
    minPrice: 7500,
    maxPrice: 10000,
    primaryColor: '#15803d',
    accentColor: '#dcfce7',
    labelBg: '#f0fdf4',
  },
  lychee: {
    id: 'lychee',
    category: 'fruit',
    name: 'Leci Manis Segar',
    shortName: 'Leci Manis',
    unitLabel: '500g',
    wholesaleBoxPrice: 96000,
    itemsPerBox: 6,
    basePrice: 17000,
    minPrice: 14000,
    maxPrice: 18500,
    primaryColor: '#e11d48',
    accentColor: '#ffe4e6',
    labelBg: '#fff1f2',
  },
  soursop: {
    id: 'soursop',
    category: 'fruit',
    name: 'Sirsak Segar',
    shortName: 'Sirsak',
    unitLabel: '1 buah',
    wholesaleBoxPrice: 75000,
    itemsPerBox: 6,
    basePrice: 13000,
    minPrice: 11000,
    maxPrice: 14500,
    primaryColor: '#15803d',
    accentColor: '#dcfce7',
    labelBg: '#f0fdf4',
  },
  longan: {
    id: 'longan',
    category: 'fruit',
    name: 'Kelengkeng Manis',
    shortName: 'Kelengkeng',
    unitLabel: '500g',
    wholesaleBoxPrice: 87000,
    itemsPerBox: 6,
    basePrice: 15000,
    minPrice: 12500,
    maxPrice: 16500,
    primaryColor: '#b45309',
    accentColor: '#fef3c7',
    labelBg: '#fffbeb',
  },
  passionfruit: {
    id: 'passionfruit',
    category: 'fruit',
    name: 'Markisa Ungu',
    shortName: 'Markisa Ungu',
    unitLabel: '500g',
    wholesaleBoxPrice: 78000,
    itemsPerBox: 6,
    basePrice: 13500,
    minPrice: 11500,
    maxPrice: 15000,
    primaryColor: '#6d28d9',
    accentColor: '#ede9fe',
    labelBg: '#f5f3ff',
  },
  jackfruit: {
    id: 'jackfruit',
    category: 'fruit',
    name: 'Nangka Madu Segar',
    shortName: 'Nangka Madu',
    unitLabel: '1 buah',
    wholesaleBoxPrice: 105000,
    itemsPerBox: 6,
    basePrice: 18500,
    minPrice: 15500,
    maxPrice: 20000,
    primaryColor: '#65a30d',
    accentColor: '#ecfccb',
    labelBg: '#f7fee7',
  },
};

export const PRODUCT_LIST: ProductDef[] = Object.values(PRODUCTS);
export const GENERAL_PRODUCT_LIST: ProductDef[] = PRODUCT_LIST.filter(
  (p) => p.category === 'general'
);
export const FRUIT_PRODUCT_LIST: ProductDef[] = PRODUCT_LIST.filter(
  (p) => p.category === 'fruit'
);
export const FRIDGE_PRODUCT_LIST: ProductDef[] = PRODUCT_LIST.filter(
  (p) => p.category === 'fridge'
);

export function createInitialPrices(): Record<ProductId, number> {
  const result = {} as Record<ProductId, number>;
  for (let i = 0; i < PRODUCT_LIST.length; i++) {
    const p = PRODUCT_LIST[i];
    result[p.id] = p.basePrice;
  }
  return result;
}

export function createInitialWholesalePrices(): Record<ProductId, number> {
  const result = {} as Record<ProductId, number>;
  for (let i = 0; i < PRODUCT_LIST.length; i++) {
    const p = PRODUCT_LIST[i];
    result[p.id] = p.wholesaleBoxPrice;
  }
  return result;
}

export function createEmptyProductCounts(): Record<ProductId, number> {
  const result = {} as Record<ProductId, number>;
  for (let i = 0; i < PRODUCT_LIST.length; i++) {
    result[PRODUCT_LIST[i].id] = 0;
  }
  return result;
}

export type ShelfCategory = 'general' | 'fruit' | 'fridge';
export type ShelfTier = 1 | 2 | 3;

export function canPlaceProductInShelfCategory(
  productId: ProductId,
  category: ShelfCategory
): boolean {
  const def = PRODUCTS[productId];
  if (!def) return false;
  return def.category === category;
}

export interface ShelfCatalogDef {
  category: ShelfCategory;
  tier: ShelfTier;
  name: string;
  shortName: string;
  badge: string;
  description: string;
  slotCount: number;
  itemsPerSlot: number;
  totalCapacity: number;
  buyPrice: number;
  accentHex: string;
}

export const SHELF_CATALOG: Record<ShelfTier, ShelfCatalogDef> = {
  1: {
    category: 'general',
    tier: 1,
    name: 'Rak Gondola Standar',
    shortName: 'Rak Standar',
    badge: '6 SLOT',
    description: '2 tingkat display aktif · 6 barang per slot',
    slotCount: 6,
    itemsPerSlot: 6,
    totalCapacity: 36,
    buyPrice: 180000,
    accentHex: '#15803d',
  },
  2: {
    category: 'general',
    tier: 2,
    name: 'Rak Minimarket Pro',
    shortName: 'Rak Pro',
    badge: '9 SLOT',
    description: '3 tingkat display penuh · 6 barang per slot',
    slotCount: 9,
    itemsPerSlot: 6,
    totalCapacity: 54,
    buyPrice: 320000,
    accentHex: '#0f766e',
  },
  3: {
    category: 'general',
    tier: 3,
    name: 'Rak Supermarket Jumbo',
    shortName: 'Rak Jumbo',
    badge: '12 SLOT',
    description: '4 tingkat LED premium · 6 barang per slot',
    slotCount: 12,
    itemsPerSlot: 6,
    totalCapacity: 72,
    buyPrice: 480000,
    accentHex: '#b45309',
  },
};

export const FRUIT_SHELF_CATALOG: Record<ShelfTier, ShelfCatalogDef> = {
  1: {
    category: 'fruit',
    tier: 1,
    name: 'Rak Buah Kayu Standar',
    shortName: 'Buah Standar',
    badge: '3 SLOT',
    description: '3 peti kayu segar · 6 buah per slot',
    slotCount: 3,
    itemsPerSlot: 6,
    totalCapacity: 18,
    buyPrice: 150000,
    accentHex: '#15803d',
  },
  2: {
    category: 'fruit',
    tier: 2,
    name: 'Rak Buah Segar Pro',
    shortName: 'Buah Pro',
    badge: '4 SLOT',
    description: '4 peti kayu kanopi teal · 6 buah per slot',
    slotCount: 4,
    itemsPerSlot: 6,
    totalCapacity: 24,
    buyPrice: 240000,
    accentHex: '#0f766e',
  },
  3: {
    category: 'fruit',
    tier: 3,
    name: 'Rak Buah Pasar Jumbo',
    shortName: 'Buah Jumbo',
    badge: '5 SLOT',
    description: '5 peti kayu LED premium · 6 buah per slot',
    slotCount: 5,
    itemsPerSlot: 6,
    totalCapacity: 30,
    buyPrice: 340000,
    accentHex: '#b45309',
  },
};

const FRIDGE_BASE_DEF: ShelfCatalogDef = {
  category: 'fridge',
  tier: 1,
  name: 'Kulkas Minuman Kaca',
  shortName: 'Kulkas Kaca',
  badge: '3 SLOT',
  description: 'Wajib untuk semua jenis minuman · 3 rak × 6 minuman',
  slotCount: 3,
  itemsPerSlot: 6,
  totalCapacity: 18,
  buyPrice: 220000,
  accentHex: '#0284c7',
};

export const FRIDGE_CATALOG: Record<ShelfTier, ShelfCatalogDef> = {
  1: FRIDGE_BASE_DEF,
  2: FRIDGE_BASE_DEF,
  3: FRIDGE_BASE_DEF,
};

export const SHELF_TIERS: ShelfCatalogDef[] = [
  SHELF_CATALOG[1],
  SHELF_CATALOG[2],
  SHELF_CATALOG[3],
];

export const FRUIT_SHELF_TIERS: ShelfCatalogDef[] = [
  FRUIT_SHELF_CATALOG[1],
  FRUIT_SHELF_CATALOG[2],
  FRUIT_SHELF_CATALOG[3],
];

export const FRIDGE_TIERS: ShelfCatalogDef[] = [FRIDGE_CATALOG[1]];

export function getShelfCatalog(category: ShelfCategory): Record<ShelfTier, ShelfCatalogDef> {
  if (category === 'fruit') return FRUIT_SHELF_CATALOG;
  if (category === 'fridge') return FRIDGE_CATALOG;
  return SHELF_CATALOG;
}

export function getShelfTiers(category: ShelfCategory): ShelfCatalogDef[] {
  if (category === 'fruit') return FRUIT_SHELF_TIERS;
  if (category === 'fridge') return FRIDGE_TIERS;
  return SHELF_TIERS;
}

export function getShelfUpgradePrice(
  currentTier: ShelfTier,
  targetTier: ShelfTier,
  category: ShelfCategory = 'general'
): number {
  if (category === 'fridge' || targetTier <= currentTier) return 0;
  const catalog = getShelfCatalog(category);
  return catalog[targetTier].buyPrice - catalog[currentTier].buyPrice + 20000;
}

export interface ShelfStatusHud {
  bayIndex: number;
  category: ShelfCategory;
  label: string;
  tier: ShelfTier | null;
  slotCount: number;
  stockedItemCount: number;
}

export type InteractionType =
  | 'crate'
  | 'shelf_slot'
  | 'price_tag'
  | 'fridge_door'
  | 'checkout_item'
  | 'cash_drawer'
  | 'card_terminal'
  | 'computer'
  | 'door_sign'
  | null;

export interface HoverTarget {
  type: InteractionType;
  prompt: string;
  secondaryPrompt?: string;
  productId?: ProductId;
  shelfIndex?: number;
  slotIndex?: number;
  crateId?: string;
  checkoutItemIndex?: number;
  canTakeFromShelf?: boolean;
  fridgeDoorOpen?: boolean;
}

export interface HeldBoxState {
  productId: ProductId;
  count: number;
  maxCount: number;
}

export interface CheckoutDisplayState {
  active: boolean;
  customerName: string;
  items: {
    productId: ProductId;
    name: string;
    price: number;
    scanned: boolean;
  }[];
  scannedTotal: number;
  totalAmount: number;
  allScanned: boolean;
  paymentMethod: 'cash' | 'card';
  cashGiven: number;
  patienceRemaining?: number;
  patienceMax?: number;
}

export interface DailySalesRecord {
  day: number;
  revenue: number;
  expenses: number;
  operatingCost: number;
  netProfit: number;
  customersServed: number;
  itemsSold: number;
  productSales: Record<ProductId, number>;
}

export interface DaySummaryData {
  day: number;
  revenue: number;
  expenses: number;
  operatingCost: number;
  netProfit: number;
  customersServed: number;
  itemsSold: number;
  endingBalance: number;
  storeRating: number;
  productSales: Record<ProductId, number>;
}

export type CoopRole = 'solo' | 'host' | 'guest';

export interface CoopPlayerInfo {
  id: string;
  name: string;
  color: string;
  isHost: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  heldBox: HeldBoxState | null;
}

export interface CoopStateHud {
  enabled: boolean;
  role: CoopRole;
  roomCode: string | null;
  connected: boolean;
  playerId: string | null;
  playerName: string;
  players: CoopPlayerInfo[];
}

export interface CoopCrateSnapshot {
  id: string;
  productId: ProductId;
  count: number;
  maxCount: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
}

export interface CoopShelfSlotSnapshot {
  shelfIndex: number;
  slotIndex: number;
  productId: ProductId | null;
  count: number;
}

export interface CoopCustomerSnapshot {
  id: string;
  name: string;
  shirtColor: number;
  hairColor: number;
  phase: 'entering' | 'browsing' | 'picking' | 'queuing' | 'at_register' | 'paying' | 'leaving';
  x: number;
  y: number;
  z: number;
  rotY: number;
  paymentMethod: 'cash' | 'card';
  cashGiven: number;
  queueIndex: number;
  basketProductIds: ProductId[];
  patienceRemaining: number;
  maxPatience: number;
  reactionText?: string;
  reactionTone?: 'good' | 'warn' | 'bad';
  reactionTimer?: number;
}

export interface CoopBeltItemSnapshot {
  productId: ProductId;
  name: string;
  price: number;
  scanned: boolean;
  targetX: number;
  targetY: number;
  targetZ: number;
}

export interface CoopSimSnapshot {
  minuteOfDay: number;
  isStoreClosing: boolean;
  storeRating: number;
  activeCustomerId: string | null;
  customers: CoopCustomerSnapshot[];
  beltItems: CoopBeltItemSnapshot[];
  daySummary: DaySummaryData | null;
}

export interface CoopStoreSnapshot {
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
  shelfSlots: CoopShelfSlotSnapshot[];
  crates: CoopCrateSnapshot[];
}

export type CoopStoreAction =
  | { kind: 'order_box'; productId: ProductId; x: number; y: number; z: number; rotY: number }
  | { kind: 'pickup_crate'; crateId: string }
  | { kind: 'drop_crate'; x: number; y: number; z: number; rotY: number; productId: ProductId; count: number; maxCount: number }
  | { kind: 'place_on_shelf'; shelfIndex: number; slotIndex: number; productId: ProductId }
  | { kind: 'take_from_shelf'; shelfIndex: number; slotIndex: number }
  | { kind: 'set_price'; productId: ProductId; newPrice: number }
  | { kind: 'buy_shelf'; tier: ShelfTier; category: ShelfCategory }
  | { kind: 'upgrade_shelf'; bayIndex: number; targetTier: ShelfTier }
  | { kind: 'scan_item'; itemIndex: number; targetX: number; targetY: number; targetZ: number }
  | { kind: 'complete_checkout'; method: 'cash' | 'card' }
  | { kind: 'toggle_door' }
  | { kind: 'toggle_fridge_door'; bayIndex: number; isOpen: boolean }
  | { kind: 'toggle_timescale' }
  | { kind: 'close_day' }
  | { kind: 'next_day'; nextMarketPrices: Record<ProductId, number>; nextWholesalePrices: Record<ProductId, number>; nextPrices: Record<ProductId, number> };

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameHudState {
  balance: number;
  day: number;
  minuteOfDay: number; // 480 (08:00) to 1200 (20:00)
  isStoreClosing: boolean;
  isPointerLocked: boolean;
  hasStarted: boolean;
  activeModal:
    | 'none'
    | 'computer'
    | 'price'
    | 'summary'
    | 'cash_register'
    | 'card_terminal'
    | 'paused';
  heldBox: HeldBoxState | null;
  hoverTarget: HoverTarget | null;
  checkout: CheckoutDisplayState;
  prices: Record<ProductId, number>;
  marketPrices: Record<ProductId, number>;
  wholesalePrices: Record<ProductId, number>;
  shelfStockCounts: Record<ProductId, number>;
  warehouseBoxCounts: Record<ProductId, number>;
  dayProductSales: Record<ProductId, number>;
  salesHistory: DailySalesRecord[];
  toastMessage: string | null;
  daySummary: DaySummaryData | null;
  editingPriceProduct: ProductId | null;
  dayRevenue: number;
  dayExpenses: number;
  storeRating: number;
  hasSavedProgress: boolean;
  timeScale: 1 | 3;
  activeCustomersCount: number;
  isTouchMode: boolean;
  graphicsQuality: GraphicsQuality;
  shelves: ShelfStatusHud[];
  coop: CoopStateHud;
  webglError?: string | null;
}

export interface SavedStoreState {
  version: 1;
  fruitBalanceVersion?: number;
  balance: number;
  day: number;
  minuteOfDay: number;
  isStoreClosing: boolean;
  storeRating: number;
  dayRevenue: number;
  dayExpenses: number;
  dayOperatingCost?: number;
  dayOperatingCostCharged?: boolean;
  dayCustomersServed: number;
  dayItemsSold: number;
  dayProductSales?: Record<ProductId, number>;
  salesHistory?: DailySalesRecord[];
  prices: Record<ProductId, number>;
  marketPrices?: Record<ProductId, number>;
  wholesalePrices?: Record<ProductId, number>;
  shelfTiers?: (ShelfTier | null)[];
  shelfSlots: {
    shelfIndex: number;
    slotIndex: number;
    productId: ProductId | null;
    count: number;
  }[];
  crates: {
    productId: ProductId;
    count: number;
    x: number;
    y: number;
    z: number;
    rotY: number;
  }[];
  heldBox: HeldBoxState | null;
}

export function formatRupiah(amount: number): string {
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}

export function formatGameTime(minuteOfDay: number): string {
  const clamped = Math.max(0, Math.min(1439, Math.floor(minuteOfDay)));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}
