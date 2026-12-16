import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  VerificationError,
  runVerificationPipeline,
  type VerifyRequestPayload,
} from './src/server/verificationEngine';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function createServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
    const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
    const firebaseConfigured = fs.existsSync(firebaseConfigPath);

    res.json({
      status: 'ok',
      geminiConfigured,
      firebaseConfigured,
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/verify', async (req, res) => {
    try {
      const body = (req.body ?? {}) as VerifyRequestPayload;
      const report = await runVerificationPipeline(body);
      res.json({ report });
    } catch (err) {
      if (err instanceof VerificationError) {
        res.status(err.status).json({
          error: {
            code: err.code,
            message: err.message,
          },
        });
        return;
      }
      res.status(500).json({
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: err instanceof Error ? err.message : 'Unexpected server error.',
        },
      });
    }
  });

  app.post('/api/verify/stream', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (data: unknown) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      }
    };

    try {
      const body = (req.body ?? {}) as VerifyRequestPayload;
      const report = await runVerificationPipeline(body, (progressEvent) => {
        sendEvent(progressEvent);
      });
      sendEvent({ type: 'complete', report });
      res.end();
    } catch (err) {
      if (err instanceof VerificationError) {
        sendEvent({
          type: 'error',
          error: { code: err.code, message: err.message },
        });
      } else {
        sendEvent({
          type: 'error',
          error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: err instanceof Error ? err.message : 'Unexpected verification failure.',
          },
        });
      }
      res.end();
    }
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
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`TruthLens AI server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
