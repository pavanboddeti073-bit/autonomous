import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { store } from '../../store/dataStore.js';
import { allocateResources } from '../../services/logistics.js';

export const analyticsRouter = Router();

analyticsRouter.get(
  '/analytics',
  authenticate,
  requireRole('official', 'emergency_coordinator', 'village_officer', 'admin'),
  (_req, res) => {
    const alloc = allocateResources(store.supplyRequests, store.suppliers, store.products);

    const totalDemand =
      alloc.totalsByCategory.water.totalDemand +
      alloc.totalsByCategory.food.totalDemand +
      alloc.totalsByCategory.medical.totalDemand;

    const totalAvailableStock = store.products.reduce((s, p) => s + p.availableQuantity, 0);
    const totalReservedStock = store.products.reduce((s, p) => s + p.reservedQuantity, 0);
    const totalUnmetDemand =
      alloc.totalsByCategory.water.unmetDemand +
      alloc.totalsByCategory.food.unmetDemand +
      alloc.totalsByCategory.medical.unmetDemand;

    res.json({
      success: true,
      data: {
        totalIncidents: store.incidents.length,
        verifiedIncidents: store.incidents.filter((i) => i.status === 'verified').length,
        openRequests: store.supplyRequests.filter((r) => r.status !== 'fulfilled').length,
        completedRequests: store.supplyRequests.filter((r) => r.status === 'fulfilled').length,
        totalDemand,
        totalAvailableStock,
        totalReservedStock,
        totalUnmetDemand,
        activeSuppliers: store.suppliers.filter((s) => s.operatingStatus !== 'closed').length,
        availableVehicles: store.vehicles.filter((v) => v.status === 'available').length,
        deliveriesInProgress: store.deliveries.filter((d) =>
          ['approved', 'loading', 'in_transit'].includes(d.status)
        ).length,
        completedDeliveries: store.deliveries.filter((d) => d.status === 'delivered').length,
        containsDemoData: true,
        totalsByCategory: alloc.totalsByCategory,
      },
    });
  }
);
