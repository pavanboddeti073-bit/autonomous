import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { authRouter } from './routes/v1/auth.js';
import { communityRouter } from './routes/v1/community.js';
import { incidentsRouter } from './routes/v1/incidents.js';
import { volunteersRouter } from './routes/v1/volunteers.js';
import { chatRouter } from './routes/v1/chat.js';
import { suppliersRouter } from './routes/v1/suppliers.js';
import { supplyRequestsRouter } from './routes/v1/supplyRequests.js';
import { fleetRouter } from './routes/v1/fleet.js';
import { routesRouter } from './routes/v1/routes.js';
import { aiRouter } from './routes/v1/ai.js';
import { notificationsRouter } from './routes/v1/notifications.js';
import { analyticsRouter } from './routes/v1/analytics.js';
import { adminRouter } from './routes/v1/admin.js';
import { weatherRouter } from './routes/v1/weather.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  if (env.NODE_ENV !== 'test') {
    app.use(
      rateLimit({
        windowMs: 60 * 1000,
        max: 240,
        standardHeaders: true,
        legacyHeaders: false,
      })
    );
  }

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'resqswarm-api',
      persistenceMode: env.isSupabaseConfigured ? 'supabase-postgres' : 'local-demo-store',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        service: 'resqswarm-api',
        persistenceMode: env.isSupabaseConfigured ? 'supabase-postgres' : 'local-demo-store',
      },
    });
  });

  const v1 = express.Router();
  v1.use(authRouter);
  v1.use(communityRouter);
  v1.use(incidentsRouter);
  v1.use(volunteersRouter);
  v1.use(chatRouter);
  v1.use(suppliersRouter);
  v1.use(supplyRequestsRouter);
  v1.use(fleetRouter);
  v1.use(routesRouter);
  v1.use(aiRouter);
  v1.use(notificationsRouter);
  v1.use(analyticsRouter);
  v1.use(weatherRouter);
  v1.use(adminRouter);

  app.use('/api/v1', v1);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Endpoint not found' },
    });
  });

  return app;
}
