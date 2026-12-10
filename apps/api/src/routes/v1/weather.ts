import { Router } from 'express';
import { fetchLiveWeather } from '../../services/weather.js';

export const weatherRouter = Router();

weatherRouter.get('/weather', async (req, res) => {
  const lat = req.query.lat ? Number(req.query.lat) : 17.2473;
  const lng = req.query.lng ? Number(req.query.lng) : 80.1514;
  if (Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Valid lat and lng coordinates required' },
    });
    return;
  }

  const weather = await fetchLiveWeather(lat, lng);
  res.json({ success: true, data: weather });
});
