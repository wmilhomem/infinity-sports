import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SERVER_CONFIG } from './server/config/env.js';
import { createApiRouter } from './server/routes/api.js';
import { createRateLimiter } from './server/middleware/rateLimit.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as unknown as { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    }),
  );

  app.use('/api', createRateLimiter({ windowMs: 60_000, max: 600 }));
  app.use('/api', createApiRouter());

  if (SERVER_CONFIG.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: number; statusCode?: number })?.status ??
      (err as { statusCode?: number })?.statusCode;
    if (status === 400 || (err as { type?: string })?.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Corpo da requisicao JSON invalido.' });
      return;
    }
    if (status === 413) {
      res.status(413).json({ error: 'Corpo da requisicao excede o limite permitido.' });
      return;
    }
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Erro interno do servidor.' });
  });

  app.listen(SERVER_CONFIG.port, '0.0.0.0', () => {
    console.log(`${SERVER_CONFIG.brandName} server running on http://0.0.0.0:${SERVER_CONFIG.port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
