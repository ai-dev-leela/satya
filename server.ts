import express from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import apiRouter from './server/routes.ts';
import { uploadsDir } from './server/services/imageService.ts';
import { seedDemoData } from './server/services/seedService.ts';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Serve uploaded images safely
  app.use('/uploads', express.static(uploadsDir));

  // Mount API routes
  app.use('/api', apiRouter);

  // Seed initial campus data once if database is empty
  await seedDemoData(false);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Lost & Found Detective running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
