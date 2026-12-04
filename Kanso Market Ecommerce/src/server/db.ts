import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

const resolvedDbPath = process.env.DB_PATH
  ? path.resolve(process.cwd(), process.env.DB_PATH)
  : path.resolve(process.cwd(), 'data', 'kanso_market.db');

fs.mkdirSync(path.dirname(resolvedDbPath), { recursive: true });

export const db = new DatabaseSync(resolvedDbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('customer', 'vendor', 'admin')),
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'suspended')),
    store_name TEXT,
    phone TEXT,
    shipping_address TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    sku TEXT UNIQUE NOT NULL,
    vendor_id TEXT NOT NULL REFERENCES users(id),
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL CHECK(price >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0),
    description TEXT NOT NULL,
    materials TEXT NOT NULL,
    dimensions TEXT NOT NULL,
    image_url TEXT NOT NULL,
    featured INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT UNIQUE NOT NULL,
    customer_id TEXT NOT NULL REFERENCES users(id),
    total_amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled')),
    payment_method TEXT NOT NULL DEFAULT 'Cash on Delivery',
    shipping_name TEXT NOT NULL,
    shipping_phone TEXT NOT NULL,
    shipping_address TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES products(id),
    vendor_id TEXT NOT NULL REFERENCES users(id),
    product_name TEXT NOT NULL,
    unit_price REAL NOT NULL,
    quantity INTEGER NOT NULL CHECK(quantity > 0)
  );
`);

export function seedInitialData(): void {
  const existingProducts = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
  if (existingProducts.count > 0) {
    return;
  }

  const now = new Date().toISOString();
  const demoVendorPasswordHash = bcrypt.hashSync('VendorDemo2026!', 10);
  const demoCustomerPasswordHash = bcrypt.hashSync('CustomerDemo2026!', 10);

  const vendor1Id = 'usr_vendor_lindqvist';
  const vendor2Id = 'usr_vendor_kuroda';
  const customer1Id = 'usr_customer_maya';

  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, email, password_hash, full_name, role, status, store_name, phone, shipping_address, created_at)
    VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)
  `);

  insertUser.run(
    vendor1Id,
    'sora@atelier-kanso.example',
    demoVendorPasswordHash,
    'Sora Lindqvist',
    'vendor',
    'Atelier Lindqvist',
    '+1 (415) 555-0148',
    '420 Design District Way, San Francisco, CA',
    now
  );

  insertUser.run(
    vendor2Id,
    'kenji@kuroda-craft.example',
    demoVendorPasswordHash,
    'Kenji Kuroda',
    'vendor',
    'Kuroda Craft Studio',
    '+1 (206) 555-0192',
    '118 Ballard Wharf Rd, Seattle, WA',
    now
  );

  insertUser.run(
    customer1Id,
    'maya@studio.example',
    demoCustomerPasswordHash,
    'Maya Lin',
    'customer',
    null,
    '+1 (212) 555-0174',
    '88 Mercer Street, Apt 4B, New York, NY',
    now
  );

  const products = [
    {
      id: 'prd_cantilever_brass_lamp',
      sku: 'KNS-LMP-01',
      vendor_id: vendor1Id,
      name: 'Nero Brass Task Lamp',
      category: 'Lighting',
      price: 285.0,
      stock: 18,
      description:
        'Counterbalanced articulated desk lamp milled from solid brushed brass with a matte charcoal spun-aluminum shade and stepless rotary dimmer.',
      materials: 'Brushed Solid Brass, Anodized Aluminum',
      dimensions: '420 × 180 × 460 mm',
      image_url: '/src/assets/images/product_brass_desk_lamp_1796373694840.jpg',
      featured: 1,
    },
    {
      id: 'prd_fluted_stoneware_carafe',
      sku: 'KNS-TBL-02',
      vendor_id: vendor2Id,
      name: 'Fluted Stoneware Carafe Set',
      category: 'Tableware',
      price: 94.0,
      stock: 26,
      description:
        'Wheel-thrown stoneware water carafe paired with a nesting tumbler and natural Portuguese cork stopper, finished in speckled mineral glaze.',
      materials: 'High-Fire Stoneware, Natural Cork',
      dimensions: '115 × 115 × 245 mm (950 ml)',
      image_url: '/src/assets/images/product_ceramic_carafe_1796373694960.jpg',
      featured: 1,
    },
    {
      id: 'prd_walnut_monitor_riser',
      sku: 'KNS-WRK-03',
      vendor_id: vendor1Id,
      name: 'Trestle Walnut Desk Shelf',
      category: 'Workspace',
      price: 240.0,
      stock: 14,
      description:
        'Precision-milled American black walnut platform supported by bead-blasted 6061 aluminum trestle legs with concealed cable routing.',
      materials: 'Oiled American Walnut, 6061 Aluminum',
      dimensions: '920 × 235 × 112 mm',
      image_url: '/src/assets/images/product_walnut_monitor_stand_1796373695685.jpg',
      featured: 1,
    },
    {
      id: 'prd_cnc_analog_clock',
      sku: 'KNS-WRK-04',
      vendor_id: vendor1Id,
      name: 'Monolith Aluminum Desk Clock',
      category: 'Workspace',
      price: 165.0,
      stock: 22,
      description:
        'CNC-machined from a solid billet of brushed aluminum featuring a sweep silent quartz movement, slate dial, and diamond-cut brass hands.',
      materials: 'CNC Billet Aluminum, Mineral Glass, Brass',
      dimensions: '98 × 98 × 52 mm',
      image_url: '/src/assets/images/product_analog_studio_clock_1796373695789.jpg',
      featured: 1,
    },
    {
      id: 'prd_arkha_acoustic_speaker',
      sku: 'KNS-AUD-05',
      vendor_id: vendor2Id,
      name: 'Arkha Oak Acoustic Monitor',
      category: 'Acoustics',
      price: 420.0,
      stock: 9,
      description:
        'Warm near-field wireless studio speaker housed in bent solid white oak with acoustic-grade oatmeal wool grille and tactile walnut remote.',
      materials: 'White Oak, Woven Acoustic Wool, Class-D Amp',
      dimensions: '310 × 175 × 190 mm',
      image_url: '/src/assets/images/product_modular_acoustic_speaker_1796373696471.jpg',
      featured: 1,
    },
    {
      id: 'prd_cantilever_studio_arm',
      sku: 'KNS-LMP-06',
      vendor_id: vendor1Id,
      name: 'Kanso Studio Cantilever Lamp',
      category: 'Lighting',
      price: 360.0,
      stock: 11,
      description:
        'Full-reach architectural drafting lamp with internal tension linkage, CRI 97+ warm-neutral LED array, and weighted brushed steel base.',
      materials: 'Brushed Stainless Steel, Optical Diffuser',
      dimensions: '680 × 210 × 540 mm',
      image_url: '/src/assets/images/hero_architectural_studio_1796373694892.jpg',
      featured: 0,
    },
    {
      id: 'prd_drafting_tray_blueprint',
      sku: 'KNS-WRK-07',
      vendor_id: vendor2Id,
      name: 'Milled Graphite Pen & Valet Tray',
      category: 'Workspace',
      price: 78.0,
      stock: 32,
      description:
        'Machined matte-anodized architectural instrument tray with precision-chamfered channels for calipers, fountain pens, and studio keys.',
      materials: 'Hard-Anodized 6061 Aluminum, Cork Base',
      dimensions: '240 × 110 × 18 mm',
      image_url: 'schematic:valet-tray',
      featured: 0,
    },
    {
      id: 'prd_acoustic_baffle_panel',
      sku: 'KNS-AUD-08',
      vendor_id: vendor2Id,
      name: 'Modular Felt Isolation Pad Set',
      category: 'Acoustics',
      price: 118.0,
      stock: 16,
      description:
        'Pair of high-density compressed merino wool and steel isolation plinths engineered to decouple desktop monitors from resonant timber surfaces.',
      materials: 'Compressed Merino Felt, Powder-Coated Steel',
      dimensions: '220 × 165 × 24 mm (Pair)',
      image_url: 'schematic:isolation-pad',
      featured: 0,
    },
  ];

  const insertProduct = db.prepare(`
    INSERT INTO products (
      id, sku, vendor_id, name, category, price, stock, description, materials, dimensions, image_url, featured, active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  for (const p of products) {
    insertProduct.run(
      p.id,
      p.sku,
      p.vendor_id,
      p.name,
      p.category,
      p.price,
      p.stock,
      p.description,
      p.materials,
      p.dimensions,
      p.image_url,
      p.featured,
      now
    );
  }

  // Seed two historical orders for realistic customer & vendor workflows
  const order1Id = 'ord_seed_1001';
  const order2Id = 'ord_seed_1002';

  const insertOrder = db.prepare(`
    INSERT INTO orders (
      id, order_number, customer_id, total_amount, status, payment_method,
      shipping_name, shipping_phone, shipping_address, postal_code, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertOrderItem = db.prepare(`
    INSERT INTO order_items (id, order_id, product_id, vendor_id, product_name, unit_price, quantity)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertOrder.run(
    order1Id,
    'ORD-1001',
    customer1Id,
    450.0,
    'Shipped',
    'Cash on Delivery',
    'Maya Lin',
    '+1 (212) 555-0174',
    '88 Mercer Street, Apt 4B, New York, NY',
    '10012',
    now,
    now
  );
  insertOrderItem.run(crypto.randomUUID(), order1Id, 'prd_cantilever_brass_lamp', vendor1Id, 'Nero Brass Task Lamp', 285.0, 1);
  insertOrderItem.run(crypto.randomUUID(), order1Id, 'prd_cnc_analog_clock', vendor1Id, 'Monolith Aluminum Desk Clock', 165.0, 1);

  insertOrder.run(
    order2Id,
    'ORD-1002',
    customer1Id,
    94.0,
    'Pending',
    'Cash on Delivery',
    'Maya Lin',
    '+1 (212) 555-0174',
    '88 Mercer Street, Apt 4B, New York, NY',
    '10012',
    now,
    now
  );
  insertOrderItem.run(crypto.randomUUID(), order2Id, 'prd_fluted_stoneware_carafe', vendor2Id, 'Fluted Stoneware Carafe Set', 94.0, 1);
}
