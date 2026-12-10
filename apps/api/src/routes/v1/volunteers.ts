import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { authenticate } from '../../middleware/auth.js';
import { store } from '../../store/dataStore.js';
import { haversineDistanceKm } from '../../services/logistics.js';

export const volunteersRouter = Router();

volunteersRouter.get('/volunteers', authenticate, (req, res) => {
  const lat = req.query.lat ? Number(req.query.lat) : undefined;
  const lng = req.query.lng ? Number(req.query.lng) : undefined;
  const availableOnly = req.query.available === 'true';

  let list = [...store.volunteers];
  if (availableOnly) {
    list = list.filter((v) => v.available);
  }
  if (lat !== undefined && lng !== undefined && !Number.isNaN(lat) && !Number.isNaN(lng)) {
    list = list.sort((a, b) => {
      const dA = a.coordinates ? haversineDistanceKm({ lat, lng }, a.coordinates) : 9999;
      const dB = b.coordinates ? haversineDistanceKm({ lat, lng }, b.coordinates) : 9999;
      return dA - dB;
    });
  }

  res.json({ success: true, data: list });
});

volunteersRouter.post('/volunteers', authenticate, (req, res) => {
  const existing = store.volunteers.find((v) => v.userId === req.user!.id);
  if (existing) {
    existing.serviceArea = req.body.serviceArea ?? existing.serviceArea;
    existing.skills = Array.isArray(req.body.skills) ? req.body.skills : existing.skills;
    existing.available = typeof req.body.available === 'boolean' ? req.body.available : existing.available;
    res.json({ success: true, data: existing });
    return;
  }

  const vol = {
    id: uuidv4(),
    userId: req.user!.id,
    fullName: req.user!.fullName,
    verified: false,
    serviceArea: typeof req.body.serviceArea === 'string' ? req.body.serviceArea : 'Local Area',
    skills: Array.isArray(req.body.skills) ? req.body.skills : ['General community assistance'],
    available: true,
    preferredCategories: Array.isArray(req.body.preferredCategories)
      ? req.body.preferredCategories
      : ['flood'],
    isDemo: false,
  };
  store.volunteers.push(vol);
  res.status(201).json({ success: true, data: vol });
});
