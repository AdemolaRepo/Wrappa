import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import synthesizeHandler from './api/synthesize';
import feedbackHandler from './api/feedback';
import shareLinkedInHandler from './api/share/linkedin';
import canvaExportHandler from './api/canva/export';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Mount the exact same serverless handlers used on Vercel so dev & production stay 100% aligned
  app.all('/api/synthesize', (req, res) => {
    void synthesizeHandler(req, res);
  });

  app.all('/api/feedback', (req, res) => {
    void feedbackHandler(req, res);
  });

  app.all('/api/share/linkedin', (req, res) => {
    void shareLinkedInHandler(req, res);
  });

  app.all('/api/canva/export', (req, res) => {
    void canvaExportHandler(req, res);
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WRAPPA server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start WRAPPA server:', err);
  process.exit(1);
});
