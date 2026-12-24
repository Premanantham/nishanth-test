import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { getUploadDir, initDb } from './db.js';
import { seedDemoData } from './seed.js';
import authRoutes from './routes/auth.js';
import recipesRoutes from './routes/recipes.js';
import sharesRoutes from './routes/shares.js';
import systemRoutes from './routes/system.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(__dirname, '../../client/dist');

export function createApp({ dbPath = null, seed = true } = {}) {
  initDb(dbPath);
  if (seed && String(process.env.SEED_DEMO_DATA || 'true').toLowerCase() !== 'false') {
    seedDemoData();
  }

  const app = express();
  app.disable('x-powered-by');

  const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
          return cb(null, true);
        }
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '10mb' }));

  // Safe security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Serve uploaded recipe images safely
  const uploadDir = getUploadDir();
  fs.mkdirSync(uploadDir, { recursive: true });
  app.use('/uploads', express.static(uploadDir, { maxAge: '1d', fallthrough: false }));

  // REST API routes
  app.use('/api', systemRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/recipes', recipesRoutes);
  app.use('/api/shares', sharesRoutes);

  // Serve built React SPA in production
  if (fs.existsSync(CLIENT_DIST)) {
    app.use(express.static(CLIENT_DIST));
    app.get(/^(?!\/api|\/uploads).*/, (_req, res) => {
      res.sendFile(path.join(CLIENT_DIST, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        name: 'CookbookCloud API',
        status: 'running',
        docs: 'Run the Vite frontend in client/ or build client/dist to serve the UI here.',
      });
    });
  }

  // Error handler
  app.use((err, _req, res, _next) => {
    if (err.code === 'ENOENT' && _req.path.startsWith('/uploads/')) {
      return res.status(404).json({ error: 'Image not found.' });
    }
    const status = err.status || 500;
    return res.status(status).json({ error: err.message || 'Internal server error' });
  });

  return app;
}

const isEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isEntry) {
  const port = Number(process.env.PORT || 4000);
  const app = createApp();
  app.listen(port, () => {
    console.log(`CookbookCloud server listening on http://localhost:${port}`);
  });
}
