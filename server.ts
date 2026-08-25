import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { SlidingWindowLimiter } from './src/rateLimiter/SlidingWindowLimiter';

const app = express();

const PORT = process.env.PORT
  ? parseInt(process.env.PORT, 10)
  : 3000;

const RATE_LIMIT_MAX = process.env.RATE_LIMIT
  ? parseInt(process.env.RATE_LIMIT, 10)
  : 10;

const WINDOW_MS = process.env.WINDOW_MS
  ? parseInt(process.env.WINDOW_MS, 10)
  : 60000;

let totalRequests = 0;
let totalBlocked = 0;

const serverLimiter = new SlidingWindowLimiter({
  maxRequests: RATE_LIMIT_MAX,
  windowSeconds: WINDOW_MS / 1000,
});

app.use(express.json());

app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();

  totalRequests++;

  res.on('finish', () => {
    const duration = Date.now() - start;

    console.log(
      `${req.method} ${req.originalUrl || req.url} ${res.statusCode} ${duration}ms`
    );
  });

  next();
});

app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    uptime: Math.floor(process.uptime()),
  });
});

app.get('/api/status', (req: Request, res: Response) => {
  res.json({
    success: true,
    server: 'running',
    uptime: Math.floor(process.uptime()),
    requests: totalRequests,
    blocked: totalBlocked,
  });
});

app.all('/api/rate-limit-test', (req: Request, res: Response) => {
  const clientKey =
    (req.headers['x-api-key'] as string) ||
    req.ip ||
    'default_client';

  const allowed = serverLimiter.allow(clientKey);
  const remaining = serverLimiter.getRemainingTokens(clientKey);

  res.setHeader(
    'X-RateLimit-Limit',
    RATE_LIMIT_MAX.toString()
  );

  res.setHeader(
    'X-RateLimit-Remaining',
    remaining.toString()
  );

  if (!allowed) {
    totalBlocked++;

    return res.status(429).json({
      success: false,
      message: 'Too many requests',
    });
  }

  res.json({
    success: true,
    message: 'Request allowed successfully',
    key: clientKey,
    remaining,
  });
});

app.all('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: 'API route not found',
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
      },
      appType: 'spa',
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');

    app.use(express.static(distPath));

    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.use(
    (
      err: any,
      req: Request,
      res: Response,
      next: NextFunction
    ) => {
      console.error('Unhandled Server Error:', err);

      const statusCode = err.status || 500;

      res.status(statusCode).json({
        success: false,
        message:
          statusCode === 500
            ? 'Something went wrong'
            : err.message || 'Invalid request',
      });
    }
  );

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  const gracefulShutdown = (signal: string) => {
    console.log(
      `\nReceived ${signal}. Shutting down gracefully...`
    );

    server.close(() => {
      console.log('HTTP server closed successfully.');
      process.exit(0);
    });

    setTimeout(() => {
      console.error(
        'Could not close connections in time, forcefully shutting down'
      );

      process.exit(1);
    }, 5000);
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

startServer();