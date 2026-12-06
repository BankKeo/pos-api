/**
 * Realistic demo data for a neighbourhood specialty coffee shop.
 *
 * The main seed script (`prisma/seed.ts`) consumes these definitions and writes
 * them to the database. Keeping the data here makes it easy to tweak the demo
 * catalogue without touching the seeding logic.
 */

export type TaxTypeSeed = 'PERCENTAGE' | 'FIXED';
export type DiscountTypeSeed = 'PERCENTAGE' | 'FIXED';
export type PaymentMethodSeed = 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'QR_PAYMENT' | 'OTHER';

export interface CategorySeed {
  name: string;
  code: string;
  description: string;
  parentCode?: string;
}

export interface BrandSeed {
  name: string;
  code: string;
  description: string;
}

export interface TaxSeed {
  name: string;
  code: string;
  rate: string;
  type: TaxTypeSeed;
  description: string;
  isInclusive?: boolean;
}

export interface ProductSeed {
  name: string;
  sku: string;
  barcode?: string;
  description: string;
  categoryCode: string;
  brandCode?: string;
  unitCode: string;
  taxCode?: string;
  costPrice: string;
  sellingPrice: string;
  isTrackInventory?: boolean;
  openingStock?: { main: number; back: number };
}

export interface CustomerSeed {
  code: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  city?: string;
  country?: string;
  notes?: string;
  isWalkIn?: boolean;
}

export interface SupplierSeed {
  code: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  country: string;
  notes: string;
}

export interface DemoUserSeed {
  email: string;
  username: string;
  name: string;
  phone: string;
  roleCode: 'MANAGER' | 'CASHIER' | 'STOCK_KEEPER';
}

export interface DiscountSeed {
  name: string;
  code: string;
  type: DiscountTypeSeed;
  value: string;
  minPurchaseAmount: string;
  maxDiscountAmount?: string;
  description: string;
}

export interface ExpenseCategorySeed {
  name: string;
  code: string;
  description: string;
}

export interface ExpenseSeed {
  number: string;
  categoryCode: string;
  paymentMethod: PaymentMethodSeed;
  daysAgo: number;
  description: string;
  referenceNumber?: string;
  amount: string;
}

export const categories: CategorySeed[] = [
  {
    name: 'Coffee',
    code: 'COFFEE',
    description: 'All espresso, brewed and iced coffee drinks',
  },
  {
    name: 'Espresso Drinks',
    code: 'ESPRESSO_DRINKS',
    description: 'Hand-pulled espresso and milk drinks',
    parentCode: 'COFFEE',
  },
  {
    name: 'Brewed Coffee',
    code: 'BREWED_COFFEE',
    description: 'Batch brew, pour over and press coffee',
    parentCode: 'COFFEE',
  },
  {
    name: 'Iced Coffee',
    code: 'ICED_COFFEE',
    description: 'Cold brew and iced espresso drinks',
    parentCode: 'COFFEE',
  },
  {
    name: 'Tea & Matcha',
    code: 'TEA',
    description: 'Loose leaf tea, chai and matcha drinks',
  },
  {
    name: 'Hot Tea',
    code: 'HOT_TEA',
    description: 'Hot tea, chai and matcha lattes',
    parentCode: 'TEA',
  },
  {
    name: 'Iced Tea',
    code: 'ICED_TEA',
    description: 'Iced tea and fresh lemonade',
    parentCode: 'TEA',
  },
  {
    name: 'Bakery',
    code: 'BAKERY',
    description: 'Fresh pastries and baked goods from the morning batch',
  },
  {
    name: 'Food',
    code: 'FOOD',
    description: 'Breakfast and lunch plates made to order',
  },
  {
    name: 'Retail Beans',
    code: 'RETAIL_BEANS',
    description: 'Whole bean coffee bags to take home',
  },
  {
    name: 'Merchandise',
    code: 'MERCHANDISE',
    description: 'Cups, tumblers and branded goods',
  },
];

export const brands: BrandSeed[] = [
  {
    name: 'House Roast Co.',
    code: 'HOUSE_ROAST',
    description: 'Our everyday house blend, roasted locally every Monday',
  },
  {
    name: 'Single Origin',
    code: 'SINGLE_ORIGIN',
    description: 'Small-lot single origin coffees',
  },
  {
    name: 'Seasonal Reserve',
    code: 'SEASONAL_RESERVE',
    description: 'Limited seasonal releases from rotating farms',
  },
  {
    name: 'Bean & Brew',
    code: 'BEAN_AND_BREW',
    description: 'Bean & Brew branded merchandise and house goods',
  },
];

export const taxes: TaxSeed[] = [
  {
    name: 'San Francisco Sales Tax',
    code: 'SF_SALES_TAX',
    rate: '8.2500',
    type: 'PERCENTAGE',
    description: '8.25% combined state and local sales tax',
  },
  {
    name: 'Grocery (Zero Rated)',
    code: 'GROCERY_ZERO',
    rate: '0.0000',
    type: 'PERCENTAGE',
    description: 'Zero-rated packaged grocery items such as whole bean coffee',
  },
];

const productDefinitions: Omit<ProductSeed, 'barcode'>[] = [
  // Espresso drinks
  {
    name: 'Single Espresso',
    sku: 'ESP-001',
    description: 'One ounce of our house espresso blend',
    categoryCode: 'ESPRESSO_DRINKS',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '0.65',
    sellingPrice: '2.50',
  },
  {
    name: 'Double Espresso',
    sku: 'ESP-002',
    description: 'Two ounces of rich house espresso',
    categoryCode: 'ESPRESSO_DRINKS',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '0.90',
    sellingPrice: '3.00',
  },
  {
    name: 'Americano',
    sku: 'ESP-003',
    description: 'Espresso topped with hot water',
    categoryCode: 'ESPRESSO_DRINKS',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '0.75',
    sellingPrice: '3.25',
  },
  {
    name: 'Caffè Latte',
    sku: 'ESP-004',
    description: 'Double espresso with steamed whole milk',
    categoryCode: 'ESPRESSO_DRINKS',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.15',
    sellingPrice: '4.75',
  },
  {
    name: 'Cappuccino',
    sku: 'ESP-005',
    description: 'Double espresso with velvety microfoam',
    categoryCode: 'ESPRESSO_DRINKS',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.05',
    sellingPrice: '4.50',
  },
  {
    name: 'Flat White',
    sku: 'ESP-006',
    description: 'Ristretto shots with silky steamed milk',
    categoryCode: 'ESPRESSO_DRINKS',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.20',
    sellingPrice: '4.75',
  },
  {
    name: 'Café Mocha',
    sku: 'ESP-007',
    description: 'Espresso, steamed milk and dark chocolate',
    categoryCode: 'ESPRESSO_DRINKS',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.45',
    sellingPrice: '5.25',
  },
  {
    name: 'Caramel Macchiato',
    sku: 'ESP-008',
    description: 'Vanilla, steamed milk, espresso and caramel drizzle',
    categoryCode: 'ESPRESSO_DRINKS',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.50',
    sellingPrice: '5.25',
  },
  {
    name: 'Cortado',
    sku: 'ESP-009',
    description: 'Equal parts espresso and warm milk',
    categoryCode: 'ESPRESSO_DRINKS',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.00',
    sellingPrice: '4.25',
  },
  {
    name: 'Caramel Latte',
    sku: 'ESP-010',
    description: 'Latte with house-made caramel sauce',
    categoryCode: 'ESPRESSO_DRINKS',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.55',
    sellingPrice: '5.50',
  },
  {
    name: 'Vanilla Latte',
    sku: 'ESP-011',
    description: 'Latte with Madagascar vanilla syrup',
    categoryCode: 'ESPRESSO_DRINKS',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.55',
    sellingPrice: '5.50',
  },

  // Brewed coffee
  {
    name: 'Drip Coffee',
    sku: 'BRW-001',
    description: 'Fresh batch brew, house blend',
    categoryCode: 'BREWED_COFFEE',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '0.55',
    sellingPrice: '2.95',
  },
  {
    name: 'Pour Over',
    sku: 'BRW-002',
    description: 'Hand-poured single origin, brewed to order',
    categoryCode: 'BREWED_COFFEE',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.10',
    sellingPrice: '4.25',
  },
  {
    name: 'French Press',
    sku: 'BRW-003',
    description: 'Full-bodied immersion brew, serves one',
    categoryCode: 'BREWED_COFFEE',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.20',
    sellingPrice: '4.50',
  },

  // Iced coffee
  {
    name: 'Cold Brew',
    sku: 'ICD-001',
    description: 'Slow-steeped for 18 hours, served over ice',
    categoryCode: 'ICED_COFFEE',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.05',
    sellingPrice: '4.75',
  },
  {
    name: 'Nitro Cold Brew',
    sku: 'ICD-002',
    description: 'Cold brew charged with nitrogen for a creamy finish',
    categoryCode: 'ICED_COFFEE',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.30',
    sellingPrice: '5.25',
  },
  {
    name: 'Iced Latte',
    sku: 'ICD-003',
    description: 'Double espresso, cold milk and ice',
    categoryCode: 'ICED_COFFEE',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.25',
    sellingPrice: '4.95',
  },
  {
    name: 'Iced Americano',
    sku: 'ICD-004',
    description: 'Espresso and cold water over ice',
    categoryCode: 'ICED_COFFEE',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '0.85',
    sellingPrice: '3.75',
  },
  {
    name: 'Affogato',
    sku: 'ICD-005',
    description: 'Vanilla gelato drowned in a double espresso',
    categoryCode: 'ICED_COFFEE',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.85',
    sellingPrice: '5.50',
  },

  // Tea
  {
    name: 'Hot Tea',
    sku: 'TEA-001',
    description: 'Loose leaf tea, choice of black, green or herbal',
    categoryCode: 'HOT_TEA',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '0.45',
    sellingPrice: '3.25',
  },
  {
    name: 'Chai Latte',
    sku: 'TEA-002',
    description: 'Spiced black tea concentrate with steamed milk',
    categoryCode: 'HOT_TEA',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.15',
    sellingPrice: '4.75',
  },
  {
    name: 'Matcha Latte',
    sku: 'TEA-003',
    description: 'Ceremonial grade matcha whisked with steamed milk',
    categoryCode: 'HOT_TEA',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.60',
    sellingPrice: '5.25',
  },
  {
    name: 'Iced Tea',
    sku: 'TEA-004',
    description: 'Fresh-brewed black tea over ice with lemon',
    categoryCode: 'ICED_TEA',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '0.55',
    sellingPrice: '3.50',
  },
  {
    name: 'Fresh Lemonade',
    sku: 'TEA-005',
    description: 'House-squeezed lemonade with mint',
    categoryCode: 'ICED_TEA',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '0.90',
    sellingPrice: '3.95',
  },

  // Bakery
  {
    name: 'Butter Croissant',
    sku: 'BAK-001',
    description: 'Laminated 72-hour butter croissant',
    categoryCode: 'BAKERY',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.35',
    sellingPrice: '3.75',
  },
  {
    name: 'Almond Croissant',
    sku: 'BAK-002',
    description: 'Butter croissant filled with almond frangipane',
    categoryCode: 'BAKERY',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.65',
    sellingPrice: '4.25',
  },
  {
    name: 'Blueberry Muffin',
    sku: 'BAK-003',
    description: 'Baked daily with wild blueberries and streusel',
    categoryCode: 'BAKERY',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.20',
    sellingPrice: '3.50',
  },
  {
    name: 'Chocolate Chip Cookie',
    sku: 'BAK-004',
    description: 'Brown butter cookie with dark chocolate chunks',
    categoryCode: 'BAKERY',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '0.85',
    sellingPrice: '2.95',
  },
  {
    name: 'Banana Bread Slice',
    sku: 'BAK-005',
    description: 'Toasted walnut banana bread',
    categoryCode: 'BAKERY',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.40',
    sellingPrice: '4.25',
  },
  {
    name: 'Cinnamon Roll',
    sku: 'BAK-006',
    description: 'Overnight-proofed roll with cream cheese glaze',
    categoryCode: 'BAKERY',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.55',
    sellingPrice: '4.50',
  },
  {
    name: 'Bagel with Cream Cheese',
    sku: 'BAK-007',
    description: 'Everything bagel, toasted, with whipped cream cheese',
    categoryCode: 'BAKERY',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '1.45',
    sellingPrice: '4.25',
  },

  // Food
  {
    name: 'Avocado Toast',
    sku: 'FOD-001',
    description: 'Sourdough, smashed avocado, chili flakes and lemon',
    categoryCode: 'FOOD',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '2.85',
    sellingPrice: '8.50',
  },
  {
    name: 'Breakfast Sandwich',
    sku: 'FOD-002',
    description: 'English muffin, egg, cheddar and bacon',
    categoryCode: 'FOOD',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '3.10',
    sellingPrice: '8.95',
  },
  {
    name: 'Turkey Club',
    sku: 'FOD-003',
    description: 'Roast turkey, bacon, lettuce and tomato on sourdough',
    categoryCode: 'FOOD',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '3.85',
    sellingPrice: '10.50',
  },
  {
    name: 'Caprese Panini',
    sku: 'FOD-004',
    description: 'Fresh mozzarella, tomato, basil and balsamic',
    categoryCode: 'FOOD',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '3.55',
    sellingPrice: '9.95',
  },

  // Retail beans
  {
    name: 'House Blend Whole Bean 12oz',
    sku: 'RTL-001',
    description: 'Chocolate, hazelnut and citrus. Roasted weekly.',
    categoryCode: 'RETAIL_BEANS',
    brandCode: 'HOUSE_ROAST',
    unitCode: 'PCS',
    taxCode: 'GROCERY_ZERO',
    costPrice: '7.25',
    sellingPrice: '14.95',
    openingStock: { main: 36, back: 24 },
  },
  {
    name: 'Ethiopia Yirgacheffe 12oz',
    sku: 'RTL-002',
    description: 'Floral, bergamot and stone fruit. Washed process.',
    categoryCode: 'RETAIL_BEANS',
    brandCode: 'SINGLE_ORIGIN',
    unitCode: 'PCS',
    taxCode: 'GROCERY_ZERO',
    costPrice: '9.80',
    sellingPrice: '18.95',
    openingStock: { main: 28, back: 24 },
  },
  {
    name: 'Colombia Huila 12oz',
    sku: 'RTL-003',
    description: 'Caramel, red apple and cocoa. Honey process.',
    categoryCode: 'RETAIL_BEANS',
    brandCode: 'SINGLE_ORIGIN',
    unitCode: 'PCS',
    taxCode: 'GROCERY_ZERO',
    costPrice: '9.20',
    sellingPrice: '17.95',
    openingStock: { main: 30, back: 24 },
  },
  {
    name: 'Decaf House Blend 12oz',
    sku: 'RTL-004',
    description: 'Swiss water decaf with the same house blend profile.',
    categoryCode: 'RETAIL_BEANS',
    brandCode: 'HOUSE_ROAST',
    unitCode: 'PCS',
    taxCode: 'GROCERY_ZERO',
    costPrice: '7.85',
    sellingPrice: '15.95',
    openingStock: { main: 24, back: 12 },
  },
  {
    name: 'Drip Coffee Box (5 pack)',
    sku: 'RTL-005',
    description: 'Five single-serve pour over filter bags.',
    categoryCode: 'RETAIL_BEANS',
    brandCode: 'SEASONAL_RESERVE',
    unitCode: 'PCS',
    taxCode: 'GROCERY_ZERO',
    costPrice: '6.20',
    sellingPrice: '12.95',
    openingStock: { main: 20, back: 12 },
  },

  // Merchandise
  {
    name: 'Ceramic Logo Mug',
    sku: 'MRC-001',
    description: '12oz stoneware mug in matte cream',
    categoryCode: 'MERCHANDISE',
    brandCode: 'BEAN_AND_BREW',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '6.50',
    sellingPrice: '16.00',
    openingStock: { main: 18, back: 12 },
  },
  {
    name: 'Insulated Tumbler',
    sku: 'MRC-002',
    description: '16oz double-wall stainless tumbler',
    categoryCode: 'MERCHANDISE',
    brandCode: 'BEAN_AND_BREW',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '9.75',
    sellingPrice: '24.00',
    openingStock: { main: 12, back: 8 },
  },
  {
    name: 'Canvas Tote Bag',
    sku: 'MRC-003',
    description: 'Heavyweight cotton tote with screen-printed logo',
    categoryCode: 'MERCHANDISE',
    brandCode: 'BEAN_AND_BREW',
    unitCode: 'PCS',
    taxCode: 'SF_SALES_TAX',
    costPrice: '6.00',
    sellingPrice: '18.00',
    openingStock: { main: 15, back: 10 },
  },
];

export const products: ProductSeed[] = productDefinitions.map((product, index) => ({
  ...product,
  barcode: `8500000${String(index + 1).padStart(5, '0')}`,
}));

export const customers: CustomerSeed[] = [
  {
    code: 'CUST-WALKIN',
    name: 'Walk-in Customer',
    notes: 'Default anonymous customer for counter orders',
    isWalkIn: true,
  },
  {
    code: 'CUST-0001',
    name: 'Emma Thompson',
    phone: '+1 (415) 555-0101',
    email: 'emma.thompson@example.com',
    address: '88 Pine Street',
    city: 'San Francisco',
    country: 'United States',
    notes: 'Oat milk latte, extra hot. Rewards member since 2023.',
  },
  {
    code: 'CUST-0002',
    name: 'Liam Chen',
    phone: '+1 (415) 555-0102',
    email: 'liam.chen@example.com',
    address: '412 Clement Street',
    city: 'San Francisco',
    country: 'United States',
    notes: 'Usually orders a pour over and a butter croissant.',
  },
  {
    code: 'CUST-0003',
    name: 'Sofia Martinez',
    phone: '+1 (415) 555-0103',
    email: 'sofia.martinez@example.com',
    address: '1200 Folsom Street',
    city: 'San Francisco',
    country: 'United States',
  },
  {
    code: 'CUST-0004',
    name: 'Noah Williams',
    phone: '+1 (415) 555-0104',
    email: 'noah.williams@example.com',
    address: '77 Hayes Street',
    city: 'San Francisco',
    country: 'United States',
  },
  {
    code: 'CUST-0005',
    name: 'Olivia Brown',
    phone: '+1 (415) 555-0105',
    email: 'olivia.brown@example.com',
    address: '901 Valencia Street',
    city: 'San Francisco',
    country: 'United States',
  },
  {
    code: 'CUST-0006',
    name: 'Ethan Davis',
    phone: '+1 (415) 555-0106',
    email: 'ethan.davis@example.com',
    address: '345 Divisadero Street',
    city: 'San Francisco',
    country: 'United States',
  },
  {
    code: 'CUST-0007',
    name: 'Ava Patel',
    phone: '+1 (415) 555-0107',
    email: 'ava.patel@example.com',
    address: '2200 Fillmore Street',
    city: 'San Francisco',
    country: 'United States',
    notes: 'Dairy allergy — always use oat milk.',
  },
  {
    code: 'CUST-0008',
    name: 'Mason Garcia',
    phone: '+1 (415) 555-0108',
    email: 'mason.garcia@example.com',
    address: '1601 Union Street',
    city: 'San Francisco',
    country: 'United States',
  },
  {
    code: 'CUST-0009',
    name: 'Isabella Rossi',
    phone: '+1 (415) 555-0109',
    email: 'isabella.rossi@example.com',
    address: '600 Columbus Avenue',
    city: 'San Francisco',
    country: 'United States',
  },
  {
    code: 'CUST-0010',
    name: 'Lucas Nguyen',
    phone: '+1 (415) 555-0110',
    email: 'lucas.nguyen@example.com',
    address: '1450 Irving Street',
    city: 'San Francisco',
    country: 'United States',
  },
  {
    code: 'CUST-0011',
    name: 'Mia Johnson',
    phone: '+1 (415) 555-0111',
    email: 'mia.johnson@example.com',
    address: '3200 Balboa Street',
    city: 'San Francisco',
    country: 'United States',
  },
  {
    code: 'CUST-0012',
    name: 'Oliver Smith',
    phone: '+1 (415) 555-0112',
    email: 'oliver.smith@example.com',
    address: '810 Pacific Avenue',
    city: 'San Francisco',
    country: 'United States',
  },
  {
    code: 'CUST-0013',
    name: 'Charlotte Lee',
    phone: '+1 (415) 555-0113',
    email: 'charlotte.lee@example.com',
    address: '512 Hyde Street',
    city: 'San Francisco',
    country: 'United States',
  },
  {
    code: 'CUST-0014',
    name: 'Henry Wilson',
    phone: '+1 (415) 555-0114',
    email: 'henry.wilson@example.com',
    address: '1980 Sutter Street',
    city: 'San Francisco',
    country: 'United States',
  },
  {
    code: 'CUST-0015',
    name: 'Amelia Clark',
    phone: '+1 (415) 555-0115',
    email: 'amelia.clark@example.com',
    address: '455 Larkin Street',
    city: 'San Francisco',
    country: 'United States',
  },
];

export const suppliers: SupplierSeed[] = [
  {
    code: 'SUP-0001',
    name: 'Golden Bean Roastery',
    contactPerson: 'Marcus Reed',
    phone: '+1 (510) 555-0121',
    email: 'orders@goldenbeanroastery.com',
    address: '1550 Embarcadero',
    city: 'Oakland',
    country: 'United States',
    notes: 'Primary coffee roaster. Deliveries Tuesday and Friday mornings.',
  },
  {
    code: 'SUP-0002',
    name: 'Highland Dairy Co.',
    contactPerson: 'Priya Shah',
    phone: '+1 (415) 555-0122',
    email: 'wholesale@highlanddairy.com',
    address: '2900 Alemany Boulevard',
    city: 'San Francisco',
    country: 'United States',
    notes: 'Organic whole milk, oat milk and heavy cream. Daily delivery.',
  },
  {
    code: 'SUP-0003',
    name: 'Sunrise Bakery Supply',
    contactPerson: 'Daniel Kim',
    phone: '+1 (415) 555-0123',
    email: 'sales@sunrisebakery.example',
    address: '78 Bluxome Street',
    city: 'San Francisco',
    country: 'United States',
    notes: 'Flour, butter and pastry packaging.',
  },
  {
    code: 'SUP-0004',
    name: 'EcoPack Supplies',
    contactPerson: 'Grace Liu',
    phone: '+1 (650) 555-0124',
    email: 'hello@ecopacksupplies.com',
    address: '410 Saginaw Drive',
    city: 'Redwood City',
    country: 'United States',
    notes: 'Compostable cups, lids, sleeves and takeaway boxes.',
  },
  {
    code: 'SUP-0005',
    name: 'BrewTech Equipment',
    contactPerson: 'Victor Alvarez',
    phone: '+1 (415) 555-0125',
    email: 'service@brewtechequipment.com',
    address: '1355 Market Street',
    city: 'San Francisco',
    country: 'United States',
    notes: 'Espresso machine and grinder maintenance contract.',
  },
];

export const demoUsers: DemoUserSeed[] = [
  {
    email: 'manager@beanandbrew.local',
    username: 'manager',
    name: 'Morgan Reyes',
    phone: '+1 (415) 555-0201',
    roleCode: 'MANAGER',
  },
  {
    email: 'cashier@beanandbrew.local',
    username: 'cashier',
    name: 'Jamie Patel',
    phone: '+1 (415) 555-0202',
    roleCode: 'CASHIER',
  },
  {
    email: 'cashier2@beanandbrew.local',
    username: 'cashier2',
    name: 'Taylor Nguyen',
    phone: '+1 (415) 555-0203',
    roleCode: 'CASHIER',
  },
  {
    email: 'barista@beanandbrew.local',
    username: 'barista',
    name: 'Alex Rivera',
    phone: '+1 (415) 555-0204',
    roleCode: 'CASHIER',
  },
  {
    email: 'stock@beanandbrew.local',
    username: 'stock',
    name: 'Jordan Kim',
    phone: '+1 (415) 555-0205',
    roleCode: 'STOCK_KEEPER',
  },
];

export const discounts: DiscountSeed[] = [
  {
    name: 'Welcome 10%',
    code: 'WELCOME10',
    type: 'PERCENTAGE',
    value: '10.0000',
    minPurchaseAmount: '0.00',
    maxDiscountAmount: '5.00',
    description: '10% off a first order, capped at $5',
  },
  {
    name: 'Student 15%',
    code: 'STUDENT15',
    type: 'PERCENTAGE',
    value: '15.0000',
    minPurchaseAmount: '5.00',
    maxDiscountAmount: '4.00',
    description: '15% off for students with a valid ID',
  },
  {
    name: 'Happy Hour 20%',
    code: 'HAPPY_HOUR',
    type: 'PERCENTAGE',
    value: '20.0000',
    minPurchaseAmount: '8.00',
    maxDiscountAmount: '6.00',
    description: '20% off pastries and drip coffee after 2pm',
  },
  {
    name: 'Cookie Dollar Off',
    code: 'COOKIE1',
    type: 'FIXED',
    value: '1.0000',
    minPurchaseAmount: '3.00',
    description: '$1 off when a bakery item is added to a drink order',
  },
];

export const expenseCategories: ExpenseCategorySeed[] = [
  { name: 'Rent', code: 'RENT', description: 'Store lease and common area charges' },
  { name: 'Payroll', code: 'PAYROLL', description: 'Wages, payroll taxes and benefits' },
  { name: 'Utilities', code: 'UTILITIES', description: 'Electricity, water, gas and internet' },
  { name: 'Supplies', code: 'SUPPLIES', description: 'Packaging, cleaning and small wares' },
  {
    name: 'Marketing',
    code: 'MARKETING',
    description: 'Advertising, events and community sponsorships',
  },
  {
    name: 'Maintenance',
    code: 'MAINTENANCE',
    description: 'Equipment repair and building maintenance',
  },
  { name: 'Payment Fees', code: 'PAYMENT_FEES', description: 'Card processing and banking fees' },
  {
    name: 'Insurance',
    code: 'INSURANCE',
    description: 'General liability and workers compensation',
  },
];

export const expenses: ExpenseSeed[] = [
  {
    number: 'EXP-SEED-0001',
    categoryCode: 'RENT',
    paymentMethod: 'BANK_TRANSFER',
    daysAgo: 12,
    description: 'December store rent — 214 Market Street',
    referenceNumber: 'LEASE-DEC-2026',
    amount: '4200.00',
  },
  {
    number: 'EXP-SEED-0002',
    categoryCode: 'PAYROLL',
    paymentMethod: 'BANK_TRANSFER',
    daysAgo: 9,
    description: 'Biweekly payroll — hourly staff',
    referenceNumber: 'PR-2026-23',
    amount: '6840.50',
  },
  {
    number: 'EXP-SEED-0003',
    categoryCode: 'UTILITIES',
    paymentMethod: 'BANK_TRANSFER',
    daysAgo: 8,
    description: 'PG&E electricity and gas',
    referenceNumber: 'PGE-88412',
    amount: '386.42',
  },
  {
    number: 'EXP-SEED-0004',
    categoryCode: 'SUPPLIES',
    paymentMethod: 'CARD',
    daysAgo: 7,
    description: 'Compostable cups, lids and sleeves',
    referenceNumber: 'ECO-7781',
    amount: '318.75',
  },
  {
    number: 'EXP-SEED-0005',
    categoryCode: 'MARKETING',
    paymentMethod: 'CARD',
    daysAgo: 6,
    description: 'Instagram ads for holiday blend launch',
    referenceNumber: 'META-2210',
    amount: '250.00',
  },
  {
    number: 'EXP-SEED-0006',
    categoryCode: 'MAINTENANCE',
    paymentMethod: 'CARD',
    daysAgo: 5,
    description: 'Espresso machine group head service',
    referenceNumber: 'BT-SVC-1042',
    amount: '185.00',
  },
  {
    number: 'EXP-SEED-0007',
    categoryCode: 'PAYMENT_FEES',
    paymentMethod: 'BANK_TRANSFER',
    daysAgo: 4,
    description: 'November card processing fees',
    referenceNumber: 'STRIPE-NOV',
    amount: '96.45',
  },
  {
    number: 'EXP-SEED-0008',
    categoryCode: 'SUPPLIES',
    paymentMethod: 'CASH',
    daysAgo: 3,
    description: 'Milk run and emergency pastry boxes',
    amount: '84.20',
  },
  {
    number: 'EXP-SEED-0009',
    categoryCode: 'INSURANCE',
    paymentMethod: 'BANK_TRANSFER',
    daysAgo: 2,
    description: 'Monthly general liability premium',
    referenceNumber: 'INS-55201',
    amount: '210.00',
  },
  {
    number: 'EXP-SEED-0010',
    categoryCode: 'UTILITIES',
    paymentMethod: 'CARD',
    daysAgo: 1,
    description: 'Business internet and phone',
    referenceNumber: 'ISP-4410',
    amount: '129.99',
  },
];
