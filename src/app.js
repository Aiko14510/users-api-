import cookieParser from 'cookie-parser';
import express from 'express';
import { errorHandler } from './middleware/error-handler.js';
import { notFoundHandler } from './middleware/not-found.js';
import { requestId } from './middleware/request-id.js';
import { requestLogger } from './middleware/request-logger.js';
import { requireJson } from './middleware/require-json.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createUsersRouter } from './routes/users.routes.js';

export function createApp(container) {
  const app = express();

  app.set('trust proxy', container.security.trustProxy);
  app.use(requestId);
  app.use(requestLogger);
  app.use(container.securityHeaders);
  app.use(container.corsPolicy);
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', container.apiRateLimit);
  app.use('/api', requireJson);

  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  app.use('/api/v1/auth', createAuthRouter(container));
  app.use('/api/v1/users', createUsersRouter(container));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
