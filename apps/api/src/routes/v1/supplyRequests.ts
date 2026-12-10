import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { createSupplyRequestSchema } from '@resqswarm/validation';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { store } from '../../store/dataStore.js';
import { allocateResources, computePriorityScore } from '../../services/logistics.js';

export const supplyRequestsRouter = Router();

supplyRequestsRouter.get('/supply-requests', authenticate, (_req, res) => {
  res.json({ success: true, data: store.supplyRequests });
});

supplyRequestsRouter.post(
  '/supply-requests',
  authenticate,
  requireRole('village_officer', 'emergency_coordinator', 'official', 'admin'),
  (req, res) => {
    const parsed = createSupplyRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid supply request', details: parsed.error.flatten() },
      });
      return;
    }

    const { score, level } = computePriorityScore({
      affectedPopulation: parsed.data.affectedPopulation,
      waterRequired: parsed.data.waterRequired,
      foodRequired: parsed.data.foodRequired,
      medicalRequired: parsed.data.medicalRequired,
      vulnerableCount: parsed.data.vulnerablePopulationCount,
    });

    const sr = {
      id: uuidv4(),
      incidentId: parsed.data.incidentId,
      requestedBy: req.user!.id,
      villageName: parsed.data.villageName,
      coordinates: parsed.data.coordinates,
      affectedPopulation: parsed.data.affectedPopulation,
      priorityScore: score,
      priorityLevel: level,
      waterRequired: parsed.data.waterRequired,
      foodRequired: parsed.data.foodRequired,
      medicalRequired: parsed.data.medicalRequired,
      status: 'pending' as const,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };
    store.supplyRequests.unshift(sr);
    store.addAuditLog(req.user!.id, 'SUPPLY_REQUEST_CREATED', 'supply_request', sr.id);
    res.status(201).json({ success: true, data: sr });
  }
);

supplyRequestsRouter.post(
  '/resource-allocations/compute',
  authenticate,
  requireRole('official', 'emergency_coordinator', 'village_officer', 'admin'),
  (req, res) => {
    const pendingRequests = store.supplyRequests.filter((r) => r.status === 'pending' || r.status === 'allocated');
    const summary = allocateResources(pendingRequests, store.suppliers, store.products);
    store.allocations = summary.recommendations;
    store.addAuditLog(req.user!.id, 'RESOURCE_ALLOCATION_COMPUTED', 'resource_allocation', undefined, {
      recommendationCount: summary.recommendations.length,
    });
    res.json({ success: true, data: summary });
  }
);

supplyRequestsRouter.get('/resource-allocations', authenticate, (_req, res) => {
  const summary = allocateResources(store.supplyRequests, store.suppliers, store.products);
  res.json({ success: true, data: summary });
});
