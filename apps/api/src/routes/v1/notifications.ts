import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { store } from '../../store/dataStore.js';

export const notificationsRouter = Router();

notificationsRouter.get('/notifications', authenticate, (req, res) => {
  const mine = store.notifications.filter((n) => n.userId === req.user!.id);
  res.json({ success: true, data: mine });
});

notificationsRouter.patch('/notifications/:id/read', authenticate, (req, res) => {
  const notif = store.notifications.find(
    (n) => n.id === req.params.id && n.userId === req.user!.id
  );
  if (!notif) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Notification not found' } });
    return;
  }
  notif.read = true;
  res.json({ success: true, data: notif });
});
