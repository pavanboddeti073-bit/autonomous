import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { evaluateRoutesSchema } from '@resqswarm/validation';
import { authenticate, optionalAuth, requireRole } from '../../middleware/auth.js';
import { store } from '../../store/dataStore.js';
import { evaluateRoutes } from '../../services/logistics.js';

export const routesRouter = Router();

routesRouter.get('/road-conditions', optionalAuth, (_req, res) => {
  res.json({ success: true, data: store.roadConditions });
});

routesRouter.post(
  '/road-conditions',
  authenticate,
  requireRole('official', 'emergency_coordinator', 'volunteer', 'driver', 'admin'),
  (req, res) => {
    const { segmentName, status, hazardType, coordinates } = req.body ?? {};
    if (!segmentName || !status || !coordinates) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'segmentName, status, and coordinates are required' },
      });
      return;
    }
    const rc = {
      id: uuidv4(),
      segmentName,
      status,
      verified: ['official', 'emergency_coordinator', 'admin'].includes(req.user!.role),
      hazardType,
      coordinates,
      reportedAt: new Date().toISOString(),
      freshnessMinutes: 0,
      isDemo: false,
    };
    store.roadConditions.unshift(rc);
    res.status(201).json({ success: true, data: rc });
  }
);

routesRouter.post('/routes/evaluate', authenticate, (req, res) => {
  const parsed = evaluateRoutesSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid route evaluation input', details: parsed.error.flatten() },
    });
    return;
  }

  const candidates = evaluateRoutes({
    ...parsed.data,
    roadConditions: store.roadConditions,
  });

  res.json({ success: true, data: { candidates, roadConditionsUsed: store.roadConditions } });
});
