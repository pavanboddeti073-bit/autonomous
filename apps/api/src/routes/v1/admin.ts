import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/auth.js';
import { store } from '../../store/dataStore.js';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole('admin', 'official'));

adminRouter.get('/admin/users', (_req, res) => {
  const users = Array.from(store.users.values()).map(({ passwordHash: _, ...u }) => u);
  res.json({ success: true, data: users });
});

adminRouter.get('/admin/role-verifications', (_req, res) => {
  res.json({ success: true, data: store.roleVerifications });
});

adminRouter.post('/admin/role-verifications/:id/decide', requireRole('admin'), (req, res) => {
  const rv = store.roleVerifications.find((r) => r.id === req.params.id);
  if (!rv) {
    res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Verification request not found' } });
    return;
  }
  const decision = req.body?.decision === 'verified' ? 'verified' : 'rejected';
  rv.status = decision;
  rv.reviewedBy = req.user!.id;
  rv.reviewNote = req.body?.note;

  const user = store.users.get(rv.userId);
  if (user && decision === 'verified') {
    user.role = rv.requestedRole;
    user.verificationStatus = 'verified';
    user.updatedAt = new Date().toISOString();
  } else if (user) {
    user.verificationStatus = 'rejected';
  }

  store.addAuditLog(req.user!.id, 'ROLE_VERIFICATION_DECIDED', 'role_verification', rv.id, {
    decision,
    requestedRole: rv.requestedRole,
  });

  res.json({ success: true, data: rv });
});

adminRouter.get('/admin/audit-logs', (_req, res) => {
  res.json({ success: true, data: store.auditLogs.slice(0, 200) });
});
