import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.ts';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import type { OrderItemRow, OrderRow, OrderStatus, ProductRow } from '../types.ts';

export const ordersRouter = Router();

const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1)
    .max(25),
  shippingName: z.string().trim().min(2).max(100),
  shippingPhone: z.string().trim().min(6).max(30),
  shippingAddress: z.string().trim().min(5).max(240),
  postalCode: z.string().trim().min(3).max(20),
  paymentMethod: z.enum(['Cash on Delivery', 'Studio Invoice']).default('Cash on Delivery'),
});

const updateStatusSchema = z.object({
  status: z.enum(['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled']),
});

function hydrateOrders(orders: OrderRow[], restrictVendorId?: string) {
  const itemStmt = restrictVendorId
    ? db.prepare('SELECT * FROM order_items WHERE order_id = ? AND vendor_id = ?')
    : db.prepare('SELECT * FROM order_items WHERE order_id = ?');

  return orders.map((order) => {
    const items = (
      restrictVendorId ? itemStmt.all(order.id, restrictVendorId) : itemStmt.all(order.id)
    ) as unknown as OrderItemRow[];

    const vendorSubtotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);

    return {
      id: order.id,
      orderNumber: order.order_number,
      customerId: order.customer_id,
      totalAmount: restrictVendorId ? vendorSubtotal : order.total_amount,
      status: order.status,
      paymentMethod: order.payment_method,
      shippingName: order.shipping_name,
      shippingPhone: order.shipping_phone,
      shippingAddress: order.shipping_address,
      postalCode: order.postal_code,
      createdAt: order.created_at,
      updatedAt: order.updated_at,
      items: items.map((item) => ({
        id: item.id,
        productId: item.product_id,
        vendorId: item.vendor_id,
        productName: item.product_name,
        unitPrice: item.unit_price,
        quantity: item.quantity,
      })),
    };
  });
}

// POST /api/orders (Authenticated Customer/Vendor/Admin placing an order)
ordersRouter.post('/orders', authenticate, (req: AuthenticatedRequest, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Invalid order details',
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const { items, shippingName, shippingPhone, shippingAddress, postalCode, paymentMethod } = parsed.data;
  const now = new Date().toISOString();
  const orderId = `ord_${crypto.randomUUID().slice(0, 10)}`;

  // Deduplicate repeated productIds in cart payload
  const consolidated = new Map<string, number>();
  for (const entry of items) {
    consolidated.set(entry.productId, (consolidated.get(entry.productId) ?? 0) + entry.quantity);
  }

  let orderNumber = '';
  let totalAmount = 0;

  try {
    db.exec('BEGIN IMMEDIATE');

    const countRow = db.prepare('SELECT COUNT(*) as count FROM orders').get() as { count: number };
    orderNumber = `ORD-${1001 + countRow.count}`;

    const lineItems: {
      id: string;
      productId: string;
      vendorId: string;
      productName: string;
      unitPrice: number;
      quantity: number;
    }[] = [];

    for (const [productId, quantity] of consolidated.entries()) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as ProductRow | undefined;
      if (!product || product.active !== 1) {
        db.exec('ROLLBACK');
        res.status(404).json({ success: false, message: `Product '${productId}' is unavailable.` });
        return;
      }

      if (product.stock < quantity) {
        db.exec('ROLLBACK');
        res.status(409).json({
          success: false,
          message: `Insufficient stock for '${product.name}' (${product.stock} available).`,
        });
        return;
      }

      db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(quantity, product.id);
      totalAmount += product.price * quantity;
      lineItems.push({
        id: crypto.randomUUID(),
        productId: product.id,
        vendorId: product.vendor_id,
        productName: product.name,
        unitPrice: product.price,
        quantity,
      });
    }

    totalAmount = Math.round(totalAmount * 100) / 100;

    db.prepare(
      `INSERT INTO orders (
        id, order_number, customer_id, total_amount, status, payment_method,
        shipping_name, shipping_phone, shipping_address, postal_code, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'Pending', ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      orderId,
      orderNumber,
      req.authUser!.id,
      totalAmount,
      paymentMethod,
      shippingName,
      shippingPhone,
      shippingAddress,
      postalCode,
      now,
      now
    );

    const insertItem = db.prepare(
      `INSERT INTO order_items (id, order_id, product_id, vendor_id, product_name, unit_price, quantity)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const item of lineItems) {
      insertItem.run(item.id, orderId, item.productId, item.vendorId, item.productName, item.unitPrice, item.quantity);
    }

    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure
    }
    throw err;
  }

  const createdOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as unknown as OrderRow;
  const [hydrated] = hydrateOrders([createdOrder]);

  res.status(201).json({
    success: true,
    message: 'Order placed successfully',
    data: hydrated,
  });
});

// GET /api/orders/my-orders (Authenticated user's personal orders)
ordersRouter.get('/orders/my-orders', authenticate, (req: AuthenticatedRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC')
    .all(req.authUser!.id) as unknown as OrderRow[];

  res.json({
    success: true,
    data: hydrateOrders(rows),
  });
});

// GET /api/orders/vendor-orders (Vendor fulfillment queue)
ordersRouter.get('/orders/vendor-orders', authenticate, requireRole('vendor', 'admin'), (req: AuthenticatedRequest, res) => {
  if (req.authUser!.role === 'admin') {
    const allOrders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all() as unknown as OrderRow[];
    res.json({ success: true, data: hydrateOrders(allOrders) });
    return;
  }

  const rows = db
    .prepare(
      `SELECT DISTINCT o.*
       FROM orders o
       JOIN order_items oi ON oi.order_id = o.id
       WHERE oi.vendor_id = ?
       ORDER BY o.created_at DESC`
    )
    .all(req.authUser!.id) as unknown as OrderRow[];

  res.json({
    success: true,
    data: hydrateOrders(rows, req.authUser!.id),
  });
});

// GET /api/orders (Admin platform-wide order log)
ordersRouter.get('/orders', authenticate, requireRole('admin'), (_req, res) => {
  const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all() as unknown as OrderRow[];
  res.json({
    success: true,
    data: hydrateOrders(rows),
  });
});

// PATCH /api/orders/:id/status (Customer can cancel Pending; Vendor can advance own orders; Admin can manage any)
ordersRouter.patch('/orders/:id/status', authenticate, (req: AuthenticatedRequest, res) => {
  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: 'Invalid order status.' });
    return;
  }

  const nextStatus: OrderStatus = parsed.data.status;
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id) as unknown as OrderRow | undefined;

  if (!order) {
    res.status(404).json({ success: false, message: 'Order not found.' });
    return;
  }

  const user = req.authUser!;
  if (user.role === 'customer') {
    if (order.customer_id !== user.id) {
      res.status(403).json({ success: false, message: 'Access denied.' });
      return;
    }
    if (order.status !== 'Pending' || nextStatus !== 'Cancelled') {
      res.status(403).json({
        success: false,
        message: 'Customers can only cancel orders while status is Pending.',
      });
      return;
    }
  } else if (user.role === 'vendor') {
    const ownsItem = db
      .prepare('SELECT 1 FROM order_items WHERE order_id = ? AND vendor_id = ? LIMIT 1')
      .get(order.id, user.id);
    if (!ownsItem) {
      res.status(403).json({ success: false, message: 'You do not fulfill items in this order.' });
      return;
    }
  }

  if (order.status === 'Cancelled' && nextStatus !== 'Cancelled') {
    res.status(409).json({ success: false, message: 'Cancelled orders cannot be reopened.' });
    return;
  }

  const now = new Date().toISOString();

  try {
    db.exec('BEGIN IMMEDIATE');
    if (nextStatus === 'Cancelled' && order.status !== 'Cancelled') {
      // Restore stock atomically
      const items = db.prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?').all(order.id) as unknown as {
        product_id: string;
        quantity: number;
      }[];
      const restockStmt = db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?');
      for (const item of items) {
        restockStmt.run(item.quantity, item.product_id);
      }
    }

    db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, now, order.id);
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) as unknown as OrderRow;
  const [hydrated] = hydrateOrders([updated], user.role === 'vendor' ? user.id : undefined);

  res.json({
    success: true,
    message: `Order ${order.order_number} updated to ${nextStatus}`,
    data: hydrated,
  });
});
