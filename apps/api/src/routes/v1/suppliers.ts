import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { createSupplierProductSchema, reserveStockSchema } from '@resqswarm/validation';
import { authenticate, optionalAuth, requireRole } from '../../middleware/auth.js';
import { store } from '../../store/dataStore.js';
import { haversineDistanceKm } from '../../services/logistics.js';

export const suppliersRouter = Router();

suppliersRouter.get('/suppliers', optionalAuth, (req, res) => {
  const lat = req.query.lat ? Number(req.query.lat) : undefined;
  const lng = req.query.lng ? Number(req.query.lng) : undefined;

  let items = store.suppliers.map((s) => ({
    ...s,
    distanceKm:
      lat !== undefined && lng !== undefined && !Number.isNaN(lat) && !Number.isNaN(lng)
        ? haversineDistanceKm({ lat, lng }, s.coordinates)
        : undefined,
    products: store.products.filter((p) => p.supplierId === s.id),
  }));

  if (lat !== undefined && lng !== undefined) {
    items = items.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
  }

  res.json({ success: true, data: items });
});

suppliersRouter.post(
  '/suppliers',
  authenticate,
  requireRole('supplier', 'shop_owner', 'official', 'admin'),
  (req, res) => {
    const { businessName, category, locationLabel, coordinates, deliveryCapable, serviceRadiusKm } = req.body ?? {};
    if (!businessName || !category || !locationLabel || !coordinates?.lat || !coordinates?.lng) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'businessName, category, locationLabel, and coordinates (lat, lng) are required' },
      });
      return;
    }

    const sup = {
      id: uuidv4(),
      ownerId: req.user!.id,
      businessName: String(businessName).trim(),
      category: String(category).trim(),
      verified: ['official', 'admin'].includes(req.user!.role),
      locationLabel: String(locationLabel).trim(),
      coordinates: { lat: Number(coordinates.lat), lng: Number(coordinates.lng) },
      operatingStatus: 'open' as const,
      deliveryCapable: Boolean(deliveryCapable),
      serviceRadiusKm: Number(serviceRadiusKm) || 25,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };

    store.suppliers.unshift(sup);
    store.addAuditLog(req.user!.id, 'SUPPLIER_REGISTERED', 'supplier', sup.id);
    const io = req.app.get('io');
    if (io) io.emit('inventory:updated', { supplierId: sup.id });
    res.status(201).json({ success: true, data: sup });
  }
);

suppliersRouter.get('/inventory', optionalAuth, (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  let items = [...store.products];
  if (category && category !== 'all') {
    items = items.filter((p) => p.category === category);
  }
  res.json({ success: true, data: items });
});

suppliersRouter.post(
  '/suppliers/:id/products',
  authenticate,
  requireRole('supplier', 'shop_owner', 'official', 'admin'),
  (req, res) => {
    const supplier = store.suppliers.find((s) => s.id === req.params.id);
    if (!supplier) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Supplier not found' } });
      return;
    }
    if (
      supplier.ownerId !== req.user!.id &&
      !['official', 'admin'].includes(req.user!.role)
    ) {
      res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Not supplier owner' } });
      return;
    }

    const parsed = createSupplierProductSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid product data', details: parsed.error.flatten() },
      });
      return;
    }

    const prod = {
      id: uuidv4(),
      supplierId: supplier.id,
      supplierName: supplier.businessName,
      name: parsed.data.name,
      category: parsed.data.category,
      description: parsed.data.description,
      availableQuantity: parsed.data.availableQuantity,
      reservedQuantity: 0,
      unit: parsed.data.unit,
      price: parsed.data.price,
      trustLevel: 'supplier_reported' as const,
      status:
        parsed.data.availableQuantity === 0
          ? ('out_of_stock' as const)
          : parsed.data.availableQuantity < 25
          ? ('low_stock' as const)
          : ('available' as const),
      isDemo: false,
      updatedAt: new Date().toISOString(),
    };

    store.products.push(prod);
    store.persist();
    const io = req.app.get('io');
    if (io) io.emit('inventory:updated', prod);
    res.status(201).json({ success: true, data: prod });
  }
);

suppliersRouter.patch(
  '/inventory/:productId',
  authenticate,
  requireRole('supplier', 'shop_owner', 'official', 'admin'),
  (req, res) => {
    const product = store.products.find((p) => p.id === req.params.productId);
    if (!product) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Product not found' } });
      return;
    }
    const qty = Number(req.body?.availableQuantity);
    if (Number.isNaN(qty) || qty < 0) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Valid non-negative quantity required' } });
      return;
    }
    product.availableQuantity = qty;
    product.status = qty === 0 ? 'out_of_stock' : qty < 25 ? 'low_stock' : 'available';
    product.updatedAt = new Date().toISOString();
    store.persist();
    const io = req.app.get('io');
    if (io) io.emit('inventory:updated', product);
    res.json({ success: true, data: product });
  }
);

suppliersRouter.post(
  '/inventory/reservations',
  authenticate,
  requireRole('official', 'emergency_coordinator', 'supplier', 'admin'),
  async (req, res) => {
    const parsed = reserveStockSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid reservation request', details: parsed.error.flatten() },
      });
      return;
    }

    try {
      const reservation = await store.reserveStock({
        productId: parsed.data.productId,
        supplyRequestId: parsed.data.supplyRequestId,
        quantity: parsed.data.quantity,
        reservedBy: req.user!.id,
      });
      res.status(201).json({ success: true, data: reservation });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Stock reservation failed';
      res.status(409).json({
        success: false,
        error: { code: 'INSUFFICIENT_STOCK', message },
      });
    }
  }
);
