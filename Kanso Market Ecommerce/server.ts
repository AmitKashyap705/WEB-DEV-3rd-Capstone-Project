import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { seedInitialData } from './src/server/db.ts';
import { authRouter } from './src/server/routes/auth.ts';
import { productsRouter } from './src/server/routes/products.ts';
import { ordersRouter } from './src/server/routes/orders.ts';
import { adminRouter } from './src/server/routes/admin.ts';

async function startServer() {
  seedInitialData();

  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Same-origin / configured APP_URL CORS check (no wildcard on authenticated routes)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const appUrl = process.env.APP_URL;
    if (origin && appUrl && origin === appUrl) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Health probe
  app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'healthy', timestamp: new Date().toISOString() });
  });

  // REST API routes
  app.use('/api', authRouter);
  app.use('/api', productsRouter);
  app.use('/api', ordersRouter);
  app.use('/api', adminRouter);

  // Unknown API endpoints return JSON 404 rather than falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, message: 'API endpoint not found.' });
  });

  // Error handler
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[server error]', err);
    res.status(500).json({ success: false, message: 'Internal server error.' });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Kanso Market server listening on http://localhost:${port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
