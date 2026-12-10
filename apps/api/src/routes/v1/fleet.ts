import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { store } from '../../store/dataStore.js';

export const fleetRouter = Router();

fleetRouter.get('/vehicles', authenticate, (_req, res) => {
  res.json({ success: true, data: store.vehicles });
});

fleetRouter.post(
  '/vehicles',
  authenticate,
  requireRole('driver', 'official', 'emergency_coordinator', 'admin'),
  (req, res) => {
    const { registrationId, vehicleType, capacityUnits, maxWeightKg, currentLocation } = req.body ?? {};
    if (!registrationId || !vehicleType || !capacityUnits) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'registrationId, vehicleType, and capacityUnits are required' },
      });
      return;
    }

    const vehicle = {
      id: uuidv4(),
      registrationId: String(registrationId).trim(),
      vehicleType,
      capacityUnits: Number(capacityUnits),
      maxWeightKg: Number(maxWeightKg) || Number(capacityUnits) * 10,
      status: 'available' as const,
      driverId: req.user!.role === 'driver' ? req.user!.id : undefined,
      driverName: req.user!.role === 'driver' ? req.user!.fullName : undefined,
      currentLocation:
        currentLocation && typeof currentLocation.lat === 'number' && typeof currentLocation.lng === 'number'
          ? { lat: currentLocation.lat, lng: currentLocation.lng }
          : undefined,
      locationSimulated: false,
      isDemo: false,
    };
    store.vehicles.unshift(vehicle);
    store.addAuditLog(req.user!.id, 'VEHICLE_REGISTERED', 'vehicle', vehicle.id);
    const io = req.app.get('io');
    if (io) io.emit('vehicle:location', vehicle);
    res.status(201).json({ success: true, data: vehicle });
  }
);

fleetRouter.patch(
  '/vehicles/:id/location',
  authenticate,
  requireRole('driver', 'official', 'emergency_coordinator', 'admin'),
  (req, res) => {
    const vehicle = store.vehicles.find((v) => v.id === req.params.id);
    if (!vehicle) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Vehicle not found' } });
      return;
    }
    if (req.user!.role === 'driver' && vehicle.driverId !== req.user!.id) {
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Drivers can only share GPS for their assigned vehicle' },
      });
      return;
    }
    const { lat, lng, accuracyMeters } = req.body ?? {};
    if (typeof lat !== 'number' || typeof lng !== 'number' || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Valid lat/lng required' } });
      return;
    }

    vehicle.currentLocation = { lat, lng, accuracyMeters };
    vehicle.locationSimulated = false;
    store.persist();
    const io = req.app.get('io');
    if (io) io.emit('vehicle:location', vehicle);
    res.json({ success: true, data: vehicle });
  }
);

fleetRouter.patch(
  '/vehicles/:id/status',
  authenticate,
  requireRole('driver', 'official', 'emergency_coordinator', 'admin'),
  (req, res) => {
    const vehicle = store.vehicles.find((v) => v.id === req.params.id);
    if (!vehicle) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Vehicle not found' } });
      return;
    }
    if (req.user!.role === 'driver' && vehicle.driverId !== req.user!.id) {
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Drivers can only update their assigned vehicle' },
      });
      return;
    }
    const status = req.body?.status;
    if (status) {
      vehicle.status = status;
    }
    res.json({ success: true, data: vehicle });
  }
);

fleetRouter.get('/deliveries', authenticate, (req, res) => {
  // Drivers only see their own deliveries (IDOR protection)
  if (req.user!.role === 'driver') {
    const mine = store.deliveries.filter((d) => d.driverId === req.user!.id);
    res.json({ success: true, data: mine });
    return;
  }
  if (!['official', 'emergency_coordinator', 'supplier', 'admin'].includes(req.user!.role)) {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Not authorized to view fleet deliveries' } });
    return;
  }
  res.json({ success: true, data: store.deliveries });
});

fleetRouter.post(
  '/deliveries',
  authenticate,
  requireRole('official', 'emergency_coordinator', 'admin'),
  (req, res) => {
    const { supplyRequestId, supplierId, vehicleId, routeId, destinationLabel, items } = req.body ?? {};
    const vehicle = store.vehicles.find((v) => v.id === vehicleId);
    if (!vehicle) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Vehicle not found' } });
      return;
    }

    const now = new Date().toISOString();
    const delivery = {
      id: uuidv4(),
      supplyRequestId: supplyRequestId ?? store.supplyRequests[0]?.id ?? 'demo',
      supplierId: supplierId ?? store.suppliers[0]?.id ?? 'demo',
      vehicleId,
      driverId: vehicle.driverId,
      routeId: routeId ?? 'route-b-bypass',
      status: 'approved' as const,
      approvedBy: req.user!.id,
      items: Array.isArray(items) ? items : [{ category: 'water', quantity: 500, unit: 'units' }],
      destinationLabel: destinationLabel ?? 'Village A (DEMO DATA)',
      isDemo: false,
      createdAt: now,
      updatedAt: now,
    };
    vehicle.status = 'assigned';
    store.deliveries.unshift(delivery);
    store.addAuditLog(req.user!.id, 'DELIVERY_APPROVED_AND_CREATED', 'delivery', delivery.id);
    res.status(201).json({ success: true, data: delivery });
  }
);

fleetRouter.patch(
  '/deliveries/:id/status',
  authenticate,
  requireRole('driver', 'official', 'emergency_coordinator', 'admin'),
  (req, res) => {
    const delivery = store.deliveries.find((d) => d.id === req.params.id);
    if (!delivery) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Delivery not found' } });
      return;
    }
    if (req.user!.role === 'driver' && delivery.driverId !== req.user!.id) {
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Driver cannot update another driver delivery' },
      });
      return;
    }
    const status = req.body?.status;
    if (!status) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Status required' } });
      return;
    }
    delivery.status = status;
    delivery.updatedAt = new Date().toISOString();
    store.addAuditLog(req.user!.id, 'DELIVERY_STATUS_UPDATED', 'delivery', delivery.id, { status });
    res.json({ success: true, data: delivery });
  }
);
