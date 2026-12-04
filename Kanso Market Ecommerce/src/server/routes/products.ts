import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.ts';
import {
  authenticate,
  optionalAuthenticate,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import type { ProductRow } from '../types.ts';

export const productsRouter = Router();

function isValidImageReference(val: string): boolean {
  if (!val) return false;
  if (val.startsWith('/src/assets/images/') || val.startsWith('schematic:')) {
    return true;
  }
  try {
    const u = new URL(val);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

const productSchema = z.object({
  sku: z.string().trim().min(3).max(32),
  name: z.string().trim().min(2).max(120),
  category: z.enum(['Lighting', 'Tableware', 'Workspace', 'Acoustics']),
  price: z.number().finite().positive().max(100000),
  stock: z.number().int().min(0).max(100000),
  description: z.string().trim().min(10).max(1500),
  materials: z.string().trim().min(2).max(160),
  dimensions: z.string().trim().min(2).max(120),
  imageUrl: z
    .string()
    .trim()
    .refine(isValidImageReference, { message: 'Image URL must be a valid asset path, schematic key, or http(s) URL.' }),
  featured: z.boolean().optional().default(false),
});

const productUpdateSchema = productSchema.partial().extend({
  active: z.boolean().optional(),
});

interface ProductWithVendor extends ProductRow {
  vendor_name: string;
  vendor_store_name: string | null;
}

function serializeProduct(row: ProductWithVendor) {
  return {
    id: row.id,
    sku: row.sku,
    vendorId: row.vendor_id,
    vendorName: row.vendor_store_name || row.vendor_name,
    name: row.name,
    category: row.category,
    price: row.price,
    stock: row.stock,
    description: row.description,
    materials: row.materials,
    dimensions: row.dimensions,
    imageUrl: row.image_url,
    featured: Boolean(row.featured),
    active: Boolean(row.active),
    createdAt: row.created_at,
  };
}

// GET /api/products (public catalog browsing + vendor my-products view)
productsRouter.get('/products', optionalAuthenticate, (req: AuthenticatedRequest, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const vendorId = typeof req.query.vendorId === 'string' ? req.query.vendorId.trim() : '';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
  const includeInactive = req.query.includeInactive === 'true';

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  const isPrivilegedOwner =
    includeInactive &&
    req.authUser &&
    (req.authUser.role === 'admin' || (req.authUser.role === 'vendor' && vendorId === req.authUser.id));

  if (!isPrivilegedOwner) {
    conditions.push('p.active = 1');
  }

  if (category && category !== 'All') {
    conditions.push('p.category = ?');
    params.push(category);
  }

  if (vendorId) {
    conditions.push('p.vendor_id = ?');
    params.push(vendorId);
  }

  if (search) {
    conditions.push('(LOWER(p.name) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(p.materials) LIKE ? OR LOWER(p.sku) LIKE ?)');
    const likeTerm = `%${search}%`;
    params.push(likeTerm, likeTerm, likeTerm, likeTerm);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let orderBy = 'ORDER BY p.featured DESC, p.created_at DESC';
  if (sort === 'price_asc') orderBy = 'ORDER BY p.price ASC';
  else if (sort === 'price_desc') orderBy = 'ORDER BY p.price DESC';
  else if (sort === 'newest') orderBy = 'ORDER BY p.created_at DESC';

  const rows = db
    .prepare(
      `SELECT p.*, u.full_name as vendor_name, u.store_name as vendor_store_name
       FROM products p
       JOIN users u ON u.id = p.vendor_id
       ${whereClause}
       ${orderBy}`
    )
    .all(...params) as unknown as ProductWithVendor[];

  res.json({
    success: true,
    data: rows.map(serializeProduct),
  });
});

// GET /api/products/:id
productsRouter.get('/products/:id', (req, res) => {
  const row = db
    .prepare(
      `SELECT p.*, u.full_name as vendor_name, u.store_name as vendor_store_name
       FROM products p
       JOIN users u ON u.id = p.vendor_id
       WHERE p.id = ?`
    )
    .get(req.params.id) as unknown as ProductWithVendor | undefined;

  if (!row) {
    res.status(404).json({ success: false, message: 'Product not found.' });
    return;
  }

  res.json({
    success: true,
    data: serializeProduct(row),
  });
});

// POST /api/products (Vendor or Admin)
productsRouter.post('/products', authenticate, requireRole('vendor', 'admin'), (req: AuthenticatedRequest, res) => {
  const parsed = productSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Invalid product payload',
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const data = parsed.data;
  const skuConflict = db.prepare('SELECT id FROM products WHERE LOWER(sku) = ?').get(data.sku.toLowerCase());
  if (skuConflict) {
    res.status(409).json({ success: false, message: `SKU '${data.sku}' is already registered.` });
    return;
  }

  const id = `prd_${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();
  const canFeature = req.authUser!.role === 'admin' && data.featured ? 1 : 0;

  db.prepare(
    `INSERT INTO products (
      id, sku, vendor_id, name, category, price, stock, description, materials, dimensions, image_url, featured, active, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(
    id,
    data.sku.toUpperCase(),
    req.authUser!.id,
    data.name,
    data.category,
    data.price,
    data.stock,
    data.description,
    data.materials,
    data.dimensions,
    data.imageUrl,
    canFeature,
    now
  );

  const created = db
    .prepare(
      `SELECT p.*, u.full_name as vendor_name, u.store_name as vendor_store_name
       FROM products p JOIN users u ON u.id = p.vendor_id WHERE p.id = ?`
    )
    .get(id) as unknown as ProductWithVendor;

  res.status(201).json({
    success: true,
    message: 'Product created successfully',
    data: serializeProduct(created),
  });
});

// PUT /api/products/:id (Owning Vendor or Admin)
productsRouter.put('/products/:id', authenticate, requireRole('vendor', 'admin'), (req: AuthenticatedRequest, res) => {
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id) as ProductRow | undefined;
  if (!existing) {
    res.status(404).json({ success: false, message: 'Product not found.' });
    return;
  }

  if (req.authUser!.role !== 'admin' && existing.vendor_id !== req.authUser!.id) {
    res.status(403).json({ success: false, message: 'You can only modify products belonging to your studio.' });
    return;
  }

  const parsed = productUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Invalid product update payload',
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const updates = parsed.data;
  if (updates.sku && updates.sku.toUpperCase() !== existing.sku) {
    const skuConflict = db
      .prepare('SELECT id FROM products WHERE LOWER(sku) = ? AND id != ?')
      .get(updates.sku.toLowerCase(), existing.id);
    if (skuConflict) {
      res.status(409).json({ success: false, message: `SKU '${updates.sku}' is already in use.` });
      return;
    }
  }

  db.prepare(
    `UPDATE products
     SET sku = ?, name = ?, category = ?, price = ?, stock = ?, description = ?,
         materials = ?, dimensions = ?, image_url = ?, featured = ?, active = ?
     WHERE id = ?`
  ).run(
    updates.sku ? updates.sku.toUpperCase() : existing.sku,
    updates.name ?? existing.name,
    updates.category ?? existing.category,
    updates.price ?? existing.price,
    updates.stock ?? existing.stock,
    updates.description ?? existing.description,
    updates.materials ?? existing.materials,
    updates.dimensions ?? existing.dimensions,
    updates.imageUrl ?? existing.image_url,
    req.authUser!.role === 'admin' && updates.featured !== undefined
      ? updates.featured
        ? 1
        : 0
      : existing.featured,
    updates.active !== undefined ? (updates.active ? 1 : 0) : existing.active,
    existing.id
  );

  const updated = db
    .prepare(
      `SELECT p.*, u.full_name as vendor_name, u.store_name as vendor_store_name
       FROM products p JOIN users u ON u.id = p.vendor_id WHERE p.id = ?`
    )
    .get(existing.id) as unknown as ProductWithVendor;

  res.json({
    success: true,
    message: 'Product updated successfully',
    data: serializeProduct(updated),
  });
});

// DELETE /api/products/:id (Owning Vendor or Admin)
productsRouter.delete('/products/:id', authenticate, requireRole('vendor', 'admin'), (req: AuthenticatedRequest, res) => {
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id) as ProductRow | undefined;
  if (!existing) {
    res.status(404).json({ success: false, message: 'Product not found.' });
    return;
  }

  if (req.authUser!.role !== 'admin' && existing.vendor_id !== req.authUser!.id) {
    res.status(403).json({ success: false, message: 'You can only remove products belonging to your studio.' });
    return;
  }

  const referencedInOrders = db
    .prepare('SELECT COUNT(*) as count FROM order_items WHERE product_id = ?')
    .get(existing.id) as { count: number };

  if (referencedInOrders.count > 0) {
    // Archive product instead of breaking historical order integrity
    db.prepare('UPDATE products SET active = 0, stock = 0 WHERE id = ?').run(existing.id);
    res.json({
      success: true,
      message: 'Product archived from catalog to preserve historical order records.',
    });
    return;
  }

  db.prepare('DELETE FROM products WHERE id = ?').run(existing.id);
  res.json({
    success: true,
    message: 'Product deleted permanently.',
  });
});
