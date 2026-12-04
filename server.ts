import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createApiRouter } from './server/routes.ts';
import type { ApiErrorPayload } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function createServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers compatible with iframe previews and Cloud Run
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
    next();
  });

  app.use(express.json({ limit: '32kb' }));

  // Handle malformed JSON request bodies cleanly
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError) {
      const payload: ApiErrorPayload = {
        error: {
          code: 'INVALID_JSON',
          message: 'Malformed JSON request body.',
          retryable: false,
        },
      };
      res.status(400).json(payload);
      return;
    }
    next(err);
  });

  app.use('/api', createApiRouter());

  // Catch unmatched /api/* routes with structured JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    const payload: ApiErrorPayload = {
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found.',
        retryable: false,
      },
    };
    res.status(404).json(payload);
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

const isDirectEntry =
  process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectEntry) {
  const port = Number(process.env.PORT) || 3000;
  createServer()
    .then((app) => {
      app.listen(port, '0.0.0.0', () => {
        console.log(`Fraud Shield server listening on http://0.0.0.0:${port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start Fraud Shield server:', err);
      process.exit(1);
    });
}
