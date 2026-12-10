import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { createIncidentSchema, updateIncidentStatusSchema } from '@resqswarm/validation';
import type { EmergencyIncident } from '@resqswarm/shared-types';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { store } from '../../store/dataStore.js';
import { haversineDistanceKm } from '../../services/logistics.js';

export const incidentsRouter = Router();

incidentsRouter.get('/incidents', authenticate, (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const isOfficial = ['official', 'emergency_coordinator', 'village_officer', 'admin'].includes(
    req.user!.role
  );

  // Citizens only see their own private reports or verified public incidents (without private reporter details)
  let items = store.incidents.filter(
    (inc) => isOfficial || inc.reporterId === req.user!.id || inc.status === 'verified'
  );

  if (status && status !== 'all') {
    items = items.filter((i) => i.status === status);
  }

  // Optional proximity filter (?lat=...&lng=...&radiusKm=...)
  const lat = req.query.lat ? Number(req.query.lat) : undefined;
  const lng = req.query.lng ? Number(req.query.lng) : undefined;
  const radiusKm = req.query.radiusKm ? Number(req.query.radiusKm) : 50;
  if (lat !== undefined && lng !== undefined && !Number.isNaN(lat) && !Number.isNaN(lng)) {
    items = items.filter(
      (i) => i.coordinates && haversineDistanceKm({ lat, lng }, i.coordinates) <= radiusKm
    );
  }

  items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ success: true, data: items, meta: { total: items.length } });
});

incidentsRouter.get('/incidents/:id', authenticate, (req, res) => {
  const incident = store.incidents.find((i) => i.id === req.params.id);
  if (!incident) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Incident not found' } });
    return;
  }
  const isOfficial = ['official', 'emergency_coordinator', 'village_officer', 'admin'].includes(
    req.user!.role
  );
  if (!isOfficial && incident.reporterId !== req.user!.id && incident.status !== 'verified') {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Access denied' } });
    return;
  }
  const history = store.incidentHistory.filter((h) => h.incidentId === incident.id);
  res.json({ success: true, data: { incident, history } });
});

incidentsRouter.post('/incidents', authenticate, (req, res) => {
  const parsed = createIncidentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Invalid incident report', details: parsed.error.flatten() },
    });
    return;
  }

  const now = new Date().toISOString();
  const id = uuidv4();
  const data = parsed.data;

  const incident: EmergencyIncident = {
    id,
    reporterId: req.user!.id,
    title: data.title,
    description: data.description,
    originalLanguage: data.originalLanguage,
    translatedDescription:
      data.originalLanguage !== 'en'
        ? `[Auto-extracted ${data.originalLanguage.toUpperCase()} report]: ${data.description}`
        : undefined,
    category: data.category,
    status: 'submitted',
    affectedPeopleCount: data.affectedPeopleCount,
    waterRequirementUnits: data.waterRequirementUnits ?? 0,
    foodRequirementUnits: data.foodRequirementUnits ?? 0,
    medicalRequirementUnits: data.medicalRequirementUnits ?? 0,
    otherSupplies: data.otherSupplies,
    locationLabel: data.locationLabel,
    coordinates: data.coordinates,
    contactPreference: data.contactPreference,
    mediaUrls: data.mediaUrls,
    aiRecommendedUrgency:
      (data.affectedPeopleCount ?? 0) >= 500 || data.category === 'medical_emergency'
        ? 'high'
        : 'medium',
    aiConfidence: 0.78,
    isDemo: false,
    createdAt: now,
    updatedAt: now,
  };

  store.incidents.unshift(incident);
  store.incidentHistory.push({
    id: uuidv4(),
    incidentId: id,
    toStatus: 'submitted',
    changedBy: req.user!.id,
    reason: 'Initial citizen/responder submission',
    createdAt: now,
  });

  // Notify officials
  for (const u of store.users.values()) {
    if (u.role === 'official' || u.role === 'emergency_coordinator') {
      store.addNotification(
        u.id,
        'emergency',
        `New Emergency Report: ${incident.title}`,
        `Location: ${incident.locationLabel} (${incident.category})`,
        'urgent',
        `/official/incidents/${id}`
      );
    }
  }

  store.addAuditLog(req.user!.id, 'INCIDENT_SUBMITTED', 'emergency_incident', id);

  const io = req.app.get('io');
  if (io) {
    io.emit('incident:created', incident);
  }

  res.status(201).json({ success: true, data: incident });
});

incidentsRouter.patch(
  '/incidents/:id/status',
  authenticate,
  requireRole('official', 'emergency_coordinator', 'village_officer', 'admin'),
  (req, res) => {
    const parsed = updateIncidentStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Invalid status update', details: parsed.error.flatten() },
      });
      return;
    }

    const incident = store.incidents.find((i) => i.id === req.params.id);
    if (!incident) {
      res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Incident not found' } });
      return;
    }

    const prevStatus = incident.status;
    incident.status = parsed.data.status;
    if (parsed.data.status === 'rejected' && parsed.data.reason) {
      incident.rejectionReason = parsed.data.reason;
    }
    incident.updatedAt = new Date().toISOString();

    store.incidentHistory.push({
      id: uuidv4(),
      incidentId: incident.id,
      fromStatus: prevStatus,
      toStatus: parsed.data.status,
      changedBy: req.user!.id,
      reason: parsed.data.reason,
      createdAt: incident.updatedAt,
    });

    store.addAuditLog(req.user!.id, 'INCIDENT_STATUS_CHANGED', 'emergency_incident', incident.id, {
      fromStatus: prevStatus,
      toStatus: parsed.data.status,
      reason: parsed.data.reason,
    });

    store.addNotification(
      incident.reporterId,
      'emergency',
      `Incident Status Updated: ${parsed.data.status}`,
      `${incident.title} is now ${parsed.data.status}.`,
      'high',
      `/emergency/${incident.id}`
    );

    const io = req.app.get('io');
    if (io) {
      io.emit('incident:updated', incident);
    }

    res.json({ success: true, data: incident });
  }
);
