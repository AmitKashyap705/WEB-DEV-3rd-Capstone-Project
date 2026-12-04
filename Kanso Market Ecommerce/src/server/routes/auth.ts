import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { db } from '../db.ts';
import { authenticate, signAuthToken, type AuthenticatedRequest } from '../middleware/auth.ts';
import type { UserRow } from '../types.ts';

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(100),
  fullName: z.string().trim().min(2).max(80),
  role: z.enum(['customer', 'vendor']).default('customer'),
  storeName: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  shippingAddress: z.string().trim().max(240).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  storeName: z.string().trim().max(80).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  shippingAddress: z.string().trim().max(240).optional().nullable(),
});

const adminClaimSchema = z.object({
  email: z.string().trim().email().max(120),
  fullName: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(100),
});

const adminLoginSchema = z.object({
  email: z.string().trim().email().optional(),
  password: z.string().min(1),
});

function sanitizeUser(row: UserRow) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    status: row.status,
    storeName: row.store_name,
    phone: row.phone,
    shippingAddress: row.shipping_address,
    createdAt: row.created_at,
  };
}

function constantTimeCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// POST /api/users/register
authRouter.post('/users/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const { email, password, fullName, role, storeName, phone, shippingAddress } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  if (role === 'vendor' && (!storeName || storeName.trim().length < 2)) {
    res.status(400).json({
      success: false,
      message: 'Store name is required when registering as a Vendor.',
    });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    return;
  }

  const id = `usr_${crypto.randomUUID().slice(0, 12)}`;
  const passwordHash = bcrypt.hashSync(password, 10);
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO users (id, email, password_hash, full_name, role, status, store_name, phone, shipping_address, created_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`
  ).run(
    id,
    normalizedEmail,
    passwordHash,
    fullName,
    role,
    role === 'vendor' ? storeName?.trim() || null : null,
    phone || null,
    shippingAddress || null,
    now
  );

  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRow;
  const token = signAuthToken({
    sub: created.id,
    email: created.email,
    role: created.role,
    fullName: created.full_name,
  });

  res.status(201).json({
    success: true,
    message: 'Account registered successfully',
    data: {
      token,
      user: sanitizeUser(created),
    },
  });
});

// POST /api/users/login
authRouter.post('/users/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: 'Valid email and password are required.' });
    return;
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail) as UserRow | undefined;

  if (!user || !bcrypt.compareSync(parsed.data.password, user.password_hash)) {
    res.status(401).json({ success: false, message: 'Invalid email or password.' });
    return;
  }

  if (user.status !== 'active') {
    res.status(403).json({ success: false, message: 'Account is suspended.' });
    return;
  }

  const token = signAuthToken({
    sub: user.id,
    email: user.email,
    role: user.role,
    fullName: user.full_name,
  });

  res.json({
    success: true,
    message: 'Signed in successfully',
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
});

// GET /api/users/profile
authRouter.get('/users/profile', authenticate, (req: AuthenticatedRequest, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.authUser!.id) as UserRow | undefined;
  if (!user) {
    res.status(404).json({ success: false, message: 'Profile not found.' });
    return;
  }
  res.json({
    success: true,
    data: sanitizeUser(user),
  });
});

// PUT /api/users/profile
authRouter.put('/users/profile', authenticate, (req: AuthenticatedRequest, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const { fullName, storeName, phone, shippingAddress } = parsed.data;
  const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.authUser!.id) as UserRow | undefined;
  if (!current) {
    res.status(404).json({ success: false, message: 'User not found.' });
    return;
  }

  const resolvedStoreName = current.role === 'vendor' ? (storeName ?? current.store_name) : null;

  db.prepare(
    `UPDATE users SET full_name = ?, store_name = ?, phone = ?, shipping_address = ? WHERE id = ?`
  ).run(fullName, resolvedStoreName, phone ?? null, shippingAddress ?? null, current.id);

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(current.id) as unknown as UserRow;
  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: sanitizeUser(updated),
  });
});

// GET /api/admin/claim-status
authRouter.get('/admin/claim-status', (_req, res) => {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const configuredViaEnv = envPasscode.length > 0;
  const adminCount = (db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'admin'").get() as { count: number }).count;

  res.json({
    success: true,
    data: {
      configuredViaEnv,
      claimed: configuredViaEnv || adminCount > 0,
    },
  });
});

// POST /api/admin/claim (one-time bootstrap when ADMIN_PASSCODE is unset and no admin exists)
authRouter.post('/admin/claim', (req, res) => {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    res.status(403).json({
      success: false,
      message: 'Admin access is configured via server environment passcode.',
    });
    return;
  }

  const parsed = adminClaimSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      message: 'Valid email, full name, and password (min 8 characters) are required.',
      errors: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  const passwordHash = bcrypt.hashSync(parsed.data.password, 10);
  const now = new Date().toISOString();
  const id = `usr_admin_${crypto.randomUUID().slice(0, 8)}`;

  try {
    db.exec('BEGIN IMMEDIATE');
    const adminCount = (db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'admin'").get() as { count: number }).count;
    if (adminCount > 0) {
      db.exec('ROLLBACK');
      res.status(409).json({ success: false, message: 'Admin account has already been claimed.' });
      return;
    }

    const emailConflict = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (emailConflict) {
      db.exec('ROLLBACK');
      res.status(409).json({ success: false, message: 'Email is already registered to another account.' });
      return;
    }

    db.prepare(
      `INSERT INTO users (id, email, password_hash, full_name, role, status, store_name, phone, shipping_address, created_at)
       VALUES (?, ?, ?, ?, 'admin', 'active', 'Kanso Governance', NULL, NULL, ?)`
    ).run(id, normalizedEmail, passwordHash, parsed.data.fullName, now);
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback failure
    }
    throw err;
  }

  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as unknown as UserRow;
  const token = signAuthToken({
    sub: created.id,
    email: created.email,
    role: 'admin',
    fullName: created.full_name,
  });

  res.status(201).json({
    success: true,
    message: 'Admin governance account claimed and activated',
    data: {
      token,
      user: sanitizeUser(created),
    },
  });
});

// POST /api/admin/login
authRouter.post('/admin/login', (req, res) => {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: 'Admin credentials are required.' });
    return;
  }

  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

  if (envPasscode.length > 0) {
    if (!constantTimeCompare(parsed.data.password, envPasscode)) {
      res.status(401).json({ success: false, message: 'Invalid admin passcode.' });
      return;
    }

    const envAdminId = 'usr_env_admin';
    const existingEnvAdmin = db.prepare('SELECT * FROM users WHERE id = ?').get(envAdminId) as UserRow | undefined;
    if (!existingEnvAdmin) {
      const now = new Date().toISOString();
      const nonLoginHash = bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 10);
      db.prepare(
        `INSERT INTO users (id, email, password_hash, full_name, role, status, store_name, phone, shipping_address, created_at)
         VALUES (?, 'admin@kanso-market.internal', ?, 'Platform Administrator', 'admin', 'active', 'Kanso Governance', NULL, NULL, ?)`
      ).run(envAdminId, nonLoginHash, now);
    }

    const adminUser = db.prepare('SELECT * FROM users WHERE id = ?').get(envAdminId) as unknown as UserRow;
    const token = signAuthToken({
      sub: adminUser.id,
      email: adminUser.email,
      role: 'admin',
      fullName: adminUser.full_name,
    });

    res.json({
      success: true,
      message: 'Admin authenticated via environment passcode',
      data: {
        token,
        user: sanitizeUser(adminUser),
      },
    });
    return;
  }

  // Fallback to claimed admin account in DB
  if (!parsed.data.email) {
    res.status(400).json({ success: false, message: 'Admin email and password are required.' });
    return;
  }

  const adminUser = db
    .prepare("SELECT * FROM users WHERE email = ? AND role = 'admin'")
    .get(parsed.data.email.toLowerCase()) as UserRow | undefined;

  if (!adminUser || !bcrypt.compareSync(parsed.data.password, adminUser.password_hash)) {
    res.status(401).json({ success: false, message: 'Invalid admin credentials.' });
    return;
  }

  const token = signAuthToken({
    sub: adminUser.id,
    email: adminUser.email,
    role: 'admin',
    fullName: adminUser.full_name,
  });

  res.json({
    success: true,
    message: 'Admin authenticated successfully',
    data: {
      token,
      user: sanitizeUser(adminUser),
    },
  });
});
