import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  getCloudStateForUser,
  resetCloudDataForUser,
  syncBatchToCloudSql,
  upsertUser,
} from './src/db/repository.ts';
import type { SyncBatchPayload } from './src/types/disasterlink.ts';

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'DisasterLink',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/cloud/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : '';
      await upsertUser(uid, email, name);
      const state = await getCloudStateForUser(uid);
      res.json(state);
    } catch (error) {
      console.error('Failed to load cloud state:', error);
      res.status(500).json({ error: 'Unable to load cloud records right now.' });
    }
  });

  app.post('/api/cloud/reset', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : '';
      await upsertUser(uid, email, name);
      const state = await resetCloudDataForUser(uid);
      res.json({ reset: true, state });
    } catch (error) {
      console.error('Failed to reset cloud state:', error);
      res.status(500).json({ error: 'Unable to reset cloud records right now.' });
    }
  });

  app.post('/api/sync/batch', requireAuth, async (req: AuthRequest, res) => {
    const payload = req.body as SyncBatchPayload;
    if (!payload || !payload.deviceUserId) {
      res.status(400).json({ error: 'Invalid sync payload: missing deviceUserId' });
      return;
    }

    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : '';
      await upsertUser(uid, email, name);

      const response = await syncBatchToCloudSql(uid, payload);
      res.json(response);
    } catch (error) {
      console.error('Failed to synchronize batch:', error);
      res.status(500).json({ error: 'Cloud synchronization failed. Please try again later.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DisasterLink server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DisasterLink server:', err);
  process.exit(1);
});
