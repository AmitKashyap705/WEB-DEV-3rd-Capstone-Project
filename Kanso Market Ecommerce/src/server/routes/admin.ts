import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.ts';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import type { UserRow } from '../types.ts';

export const adminRouter = Router();

adminRouter.use('/admin', authenticate, requireRole('admin'));

const updateUserSchema = z.object({
  role: z.enum(['customer', 'vendor', 'admin']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
});

const moderateProductSchema = z.object({
  featured: z.boolean().optional(),
  active: z.boolean().optional(),
});

// GET /api/admin/overview
adminRouter.get('/admin/overview', (_req, res) => {
  const userCounts = db
    .prepare(
      `SELECT
         COUNT(*) as totalUsers,
         SUM(CASE WHEN role = 'vendor' THEN 1 ELSE 0 END) as totalVendors,
         SUM(CASE WHEN role = 'customer' THEN 1 ELSE 0 END) as totalCustomers
       FROM users`
    )
    .get() as { totalUsers: number; totalVendors: number; totalCustomers: number };

  const productCounts = db
    .prepare(
      `SELECT
         COUNT(*) as totalProducts,
         SUM(CASE WHEN active = 1 THEN 1 ELSE 0 END) as activeProducts,
         SUM(stock) as totalUnitsInStock
       FROM products`
    )
    .get() as { totalProducts: number; activeProducts: number; totalUnitsInStock: number };

  const orderMetrics = db
    .prepare(
      `SELECT
         COUNT(*) as totalOrders,
         COALESCE(SUM(CASE WHEN status != 'Cancelled' THEN total_amount ELSE 0 END), 0) as grossMerchandiseValue,
         SUM(CASE WHEN status = 'Pending' THEN 1 ELSE 0 END) as pendingOrders
       FROM orders`
    )
    .get() as { totalOrders: number; grossMerchandiseValue: number; pendingOrders: number };

  res.json({
    success: true,
    data: {
      totalUsers: userCounts.totalUsers ?? 0,
      totalVendors: userCounts.totalVendors ?? 0,
      totalCustomers: userCounts.totalCustomers ?? 0,
      totalProducts: productCounts.totalProducts ?? 0,
      activeProducts: productCounts.activeProducts ?? 0,
      totalUnitsInStock: productCounts.totalUnitsInStock ?? 0,
      totalOrders: orderMetrics.totalOrders ?? 0,
      grossMerchandiseValue: Math.round((orderMetrics.grossMerchandiseValue ?? 0) * 100) / 100,
      pendingOrders: orderMetrics.pendingOrders ?? 0,
    },
  });
});

// GET /api/admin/users
adminRouter.get('/admin/users', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, email, full_name, role, status, store_name, phone, shipping_address, created_at
       FROM users
       ORDER BY created_at DESC`
    )
    .all() as unknown as Omit<UserRow, 'password_hash'>[];

  res.json({
    success: true,
    data: rows.map((u) => ({
      id: u.id,
      email: u.email,
      fullName: u.full_name,
      role: u.role,
      status: u.status,
      storeName: u.store_name,
      phone: u.phone,
      shippingAddress: u.shipping_address,
      createdAt: u.created_at,
    })),
  });
});

// PATCH /api/admin/users/:id
adminRouter.patch('/admin/users/:id', (req: AuthenticatedRequest, res) => {
  const parsed = updateUserSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: 'Invalid user update payload.' });
    return;
  }

  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id) as UserRow | undefined;
  if (!target) {
    res.status(404).json({ success: false, message: 'User not found.' });
    return;
  }

  if (target.id === req.authUser!.id && parsed.data.status === 'suspended') {
    res.status(400).json({ success: false, message: 'You cannot suspend your own active admin account.' });
    return;
  }

  const nextRole = parsed.data.role ?? target.role;
  const nextStatus = parsed.data.status ?? target.status;

  db.prepare('UPDATE users SET role = ?, status = ? WHERE id = ?').run(nextRole, nextStatus, target.id);

  res.json({
    success: true,
    message: `Updated ${target.full_name} (${nextRole}, ${nextStatus})`,
  });
});

// PATCH /api/admin/products/:id/moderate
adminRouter.patch('/admin/products/:id/moderate', (req, res) => {
  const parsed = moderateProductSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: 'Invalid moderation payload.' });
    return;
  }

  const product = db.prepare('SELECT id, featured, active FROM products WHERE id = ?').get(req.params.id) as
    | { id: string; featured: number; active: number }
    | undefined;

  if (!product) {
    res.status(404).json({ success: false, message: 'Product not found.' });
    return;
  }

  const nextFeatured = parsed.data.featured !== undefined ? (parsed.data.featured ? 1 : 0) : product.featured;
  const nextActive = parsed.data.active !== undefined ? (parsed.data.active ? 1 : 0) : product.active;

  db.prepare('UPDATE products SET featured = ?, active = ? WHERE id = ?').run(nextFeatured, nextActive, product.id);

  res.json({
    success: true,
    message: 'Product governance state updated',
  });
});
